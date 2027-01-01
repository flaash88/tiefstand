import { describe, expect, it } from "vitest";
import funk from "../../content/texte/funk.json";
import spielwerte from "../../content/spielwerte.json";
import { mixAt } from "../audio/lowering";
import type { RadioMessage } from "../contracts";
import { testGame } from "../core/testGame";
import { loadContent } from "../engine/content";
import { createQueue, isSeaOnAir, isStillTrue, planOf, seaMessagesOf } from "./onair";

const content = loadContent();
const messages = funk.messages as readonly RadioMessage[];
const byId = (id: string) => {
  const message = messages.find((candidate) => candidate.id === id);
  if (!message) throw new Error(`Diesen Spruch gibt es nicht: ${id}`);
  return message;
};
const delayOf = (id: string) => byId(id).delaySeconds ?? 0;
const { loweringSeconds } = spielwerte.water;
const FRAME_MS = 1000 / 60;

const sea = seaMessagesOf(messages);

/**
 * Öffnet die Schleuse zur Uhrzeit `minute`, `repairedFor` Sekunden nach dem Reparieren, und hört zu. Karte, Uhr und
 * Funk sind echt. Liefert zu jedem Spruch, wann er beginnt, in Sekunden ab dem Öffnen. Zu den Zeiten `hurried` drückt jemand
 * am Funkgerät weiter.
 */
function openAt(minute: number, repairedFor: number, hurried: readonly number[] = []) {
  const g = testGame(content);
  const [lead, total] = [Math.max(repairedFor, 1) + 14, loweringSeconds + 80];
  const start = minute - (lead / content.tuning.time.dayLengthSeconds) * 1440;
  // Am ersten Abend geht die Uhr langsamer, die Abstände hier gelten für jeden anderen Tag.
  g.patch({ clock: { day: 2, minuteOfDay: start } });
  const queue = createQueue(sea);
  const begun: Record<string, number> = {};
  const later = <T,>(list: readonly T[], item: T) => [...list, item];
  let known = 0;
  let hasStarted = false;
  for (let tick = 0; tick < (lead + total) * 60; tick++) {
    const at = tick / 60 - lead;
    const { progress } = g.state();
    if (tick === Math.round((lead - repairedFor) * 60)) {
      g.patch({ progress: { ...progress, repairedSluices: later(progress.repairedSluices, "riffschleuse"), pendingMessages: later(progress.pendingMessages, { message: "veit-hoert-schleuse", atTick: g.state().tick + 60 }) } });
    }
    if (tick === lead * 60) g.patch({ progress: { ...g.state().progress, openedSluices: ["riffschleuse"] } });
    g.step();
    g.patchPlayer("a", { airSeconds: 30 });
    if (at >= 0 && !hasStarted && g.state().water.lowering) {
      hasStarted = true;
      queue.keepOnly((message) => isStillTrue(g.state(), message));
    }
    const received = g.heard("radioMessageReceived");
    for (const { message } of received.slice(known)) queue.receive(byId(message));
    known = received.length;
    if (hurried.some((press) => tick === Math.round((lead + press) * 60))) queue.hurry();
    const playing = queue.advance(FRAME_MS, isSeaOnAir(g.state(), sea));
    if (playing) begun[playing.message.id] ??= at;
    queue.finish();
  }
  return { begun, log: g.state().progress.receivedMessages };
}

function expectInTime(begun: Readonly<Record<string, number>>) {
  expect(begun["veit-meer-sinkt"]).toBeLessThan(delayOf("veit-meer-sinkt") + 1);
  // Aus den Stiefeln rinnt es, solange das Meer noch sinkt.
  expect(begun["veit-stiefel"]).toBeLessThan(loweringSeconds);
  // „Still ist das“ steht da, solange es still ist.
  const still = (begun["veit-weg"] ?? Infinity) - loweringSeconds;
  expect(still).toBeLessThan(delayOf("veit-weg") + 1);
  expect(mixAt({ share: null, since: still + (planOf(byId("veit-weg")).lines[1]?.from ?? Infinity) / 1000 }).calm).toBeLessThan(0.3);
}

describe("Reihenfolge im Funk", () => {
  it("kennt alle Sprüche zum Absenken, auch die nur folgen", () => {
    expect([...sea].toSorted()).toEqual(["veit-meer-sinkt", "veit-stiefel", "veit-weg"]);
  });

  it("spielt Sprüche nacheinander, mit einer kurzen Stille dazwischen", () => {
    const queue = createQueue(new Set());
    for (const id of ["veit-stiefel", "veit-weg"]) queue.receive(byId(id));
    let at = 0;
    for (; queue.advance(FRAME_MS, false)?.message.id !== "veit-weg"; at += FRAME_MS) queue.finish();
    expect(at - planOf(byId("veit-stiefel")).endsAt).toBeGreaterThan(500);
    expect(at - planOf(byId("veit-stiefel")).endsAt).toBeLessThan(1000);
  });

  it.each([0.7, 2, 4, 6, 10])("wer %s s nach dem Reparieren öffnet, hört die Stimme trotzdem zur rechten Zeit", (repairedFor) => {
    const { begun } = openAt(12 * 60, repairedFor);
    expectInTime(begun);
    expect(begun["veit-weg"]).toBeGreaterThan(loweringSeconds);
  });

  // Ein Tag dauert zwölf Minuten. Von kurz vor 19 Uhr bis lang nach dem Absenken trifft der Pegeldienst jede Stelle.
  it.each(["17:30", "17:50", "18:00", "18:10", "18:20", "18:28", "18:35", "18:45", "18:50", "18:58", "19:05"])("der Pegeldienst redet nicht hinein, wenn man um %s öffnet", (time) => {
    const [hour = 0, minute = 0] = time.split(":").map(Number);
    const { begun, log } = openAt(hour * 60 + minute, 10);
    expectInTime(begun);
    const service = Object.entries(begun).filter(([id]) => id.startsWith("pegeldienst"));
    // Er steht immer zum Nachlesen da. Zu hören ist er davor oder danach, und danach nur mit dem neuen Pegel.
    expect(log.some((id) => id.startsWith("pegeldienst"))).toBe(true);
    expect(service.length).toBe(time === "19:05" ? 0 : 1);
    expect(service.filter(([id, at]) => at > 0 && id === "pegeldienst-stufe-fuenf")).toEqual([]);
    const quietFrom = (begun["veit-weg"] ?? Infinity) + planOf(byId("veit-weg")).endsAt / 1000;
    for (const [, at] of service) expect(at < 0 || at > quietFrom).toBe(true);
  });

  it.each([
    ["im ersten Spruch", [6, 6.5]],
    ["im zweiten Spruch", [15, 15.5]],
    ["einmal je Spruch", [7, 16]],
    ["zwischen den Sprüchen", [13.4, 13.6]],
  ])("wer beim Absenken zweimal weiterdrückt, bringt nichts durcheinander: %s", (_when, hurried) => {
    // Um 18:28 wartet auch der Pegeldienst noch.
    const { begun } = openAt(18 * 60 + 28, 10, hurried);
    const patient = openAt(18 * 60 + 28, 10).begun;
    const inOrder = (times: Readonly<Record<string, number>>) => Object.keys(times).toSorted((a, b) => (times[a] ?? 0) - (times[b] ?? 0));
    expect(inOrder(begun)).toEqual(inOrder(patient));
    expectInTime(begun);
    // Schneller lesen holt keinen Spruch vor seine Zeit: Die Stille nach dem Absenken bleibt.
    expect(begun["veit-weg"]).toBeGreaterThanOrEqual(loweringSeconds + delayOf("veit-weg") - 0.1);
  });

  it("sagt niemandem denselben Satz zweimal hintereinander, nur weil er ungeduldig funkt", () => {
    const queue = createQueue(sea);
    for (const id of ["veit-wartet", "veit-wartet", "veit-leiter", "veit-leiter"]) queue.receive(byId(id));
    expect(queue.unheard()).toEqual(["veit-wartet", "veit-leiter"]);
    queue.advance(1000, false);
    queue.receive(byId("veit-wartet"));
    expect(queue.unheard()).toEqual(["veit-wartet", "veit-leiter"]);
    // Ist er vorbei, darf er wiederkommen.
    while (!queue.finish()) queue.hurry();
    queue.receive(byId("veit-wartet"));
    expect(queue.unheard()).toEqual(["veit-leiter", "veit-wartet"]);
  });

  it("weiterfunken zeigt erst den ganzen Spruch, dann den nächsten", () => {
    const queue = createQueue(sea);
    queue.receive(byId("veit-stiefel"));
    queue.receive(byId("veit-weg"));
    queue.advance(FRAME_MS, false);
    queue.hurry();
    expect(queue.current()?.elapsed).toBe(planOf(byId("veit-stiefel")).typedAt);
    expect(queue.finish()).toBe(false);
    queue.hurry();
    expect(queue.finish()).toBe(true);
    expect(queue.unheard()).toEqual(["veit-weg"]);
  });

  it("wer der Stimme gegenübersteht, hört nichts Wartendes mehr von ihr", () => {
    const queue = createQueue(sea);
    for (const id of ["veit-stiefel", "veit-weg"]) queue.receive(byId(id));
    queue.advance(FRAME_MS, false);
    queue.keepOnly(({ voice }) => voice !== "veit");
    expect(queue.unheard()).toEqual(["veit-stiefel"]);
  });
});
