import { describe, expect, it } from "vitest";
import texts from "../../content/texte/oberflaeche.json";
import type { BossState } from "../contracts";
import { loadContent } from "../engine/content";
import { ADVICE_AFTER, adviceLine, wakingLine, type Waking } from "./waking";

const { home, bundle, night } = texts.waking.air;
const always = [...texts.waking.air.always, ...home];
const DAY: Waking = { cause: "air", hasBundle: false, minuteOfDay: 12 * 60, isHome: true };

/** So oft hintereinander ohnmächtig, gemerkt wird wie im Spiel. */
function wakeUp(waking: Waking, times: number): string[] {
  let told: string[] = [];
  return Array.from({ length: times }, (_, index) => {
    const line = wakingLine(waking, told, index * 37);
    told = [...told.filter((other) => other !== line), line];
    return line;
  });
}

describe("Aufwachen nach der Ohnmacht", () => {
  it("kennt für jede Ursache eigene Sätze", () => {
    const { air, health } = texts.waking;
    expect(Object.values(air).flat().filter((line) => Object.values(health).flat().includes(line))).toEqual([]);
    expect(wakingLine({ ...DAY, cause: "health", hasBundle: true }, [], 0)).toBe(health.bundle[0]);
  });

  it.each(["air", "health"] as const)("kennt rund 20 verschiedene, kurze Sätze: %s", (cause) => {
    const all: string[] = Object.values(texts.waking[cause]).flat();
    expect(new Set(all).size).toBe(20);
    expect(all.filter((line) => line.length > 70)).toEqual([]);
  });

  it("sagt beim ersten Verlust am klarsten, dass die Funde noch unten liegen", () => {
    expect(wakingLine({ ...DAY, hasBundle: true }, always, 5)).toBe(bundle[0]);
  });

  it("spricht nur von Funden, wenn welche liegen geblieben sind, und nur nachts von der Nacht", () => {
    expect(new Set(wakeUp(DAY, always.length))).toEqual(new Set(always));
    expect(wakeUp(DAY, 40).every((line) => always.includes(line))).toBe(true);
    for (const minuteOfDay of [23 * 60, 2 * 60]) expect(night).toContain(wakingLine({ ...DAY, minuteOfDay }, [], 3));
  });

  it("redet am Rastplatz nicht vom Haus", () => {
    expect(wakeUp({ ...DAY, isHome: false }, 40).some((line) => home.includes(line))).toBe(false);
  });

  it("wiederholt keinen, bevor alle passenden dran waren, und nie einen zweimal hintereinander", () => {
    const heard = wakeUp({ cause: "air", hasBundle: true, minuteOfDay: 0, isHome: true }, 60);
    expect(new Set(heard.slice(0, 20)).size).toBe(20);
    expect(heard.some((line, index) => line === heard[index - 1])).toBe(false);
  });
});

describe("Aufwachen nach einer Niederlage", () => {
  const boss = (losses: number, lost = false): BossState => ({
    id: "ort", boss: "limeback", mode: "waiting", section: 0, health: 1, position: { x: 0, y: 0 }, facing: "left", moving: 0,
    action: { phase: "idle", elapsedSeconds: 0 }, hunts: [], attacks: 0, pauseSeconds: 0, wetSeconds: 0, crust: null, pillars: [], bumps: 0, rocks: [],
    losses, ...(lost && { lost: { fromStart: false } }), votes: {},
  });
  const advice = texts.bossAdvice.limeback;

  it("schickt nach jeder dritten zu jemandem, der Rat weiß", () => {
    const heard = [1, 2, 3, 4, 5, 6].map((losses) => adviceLine([boss(losses - 1)], [boss(losses)]));
    expect(heard).toEqual([undefined, undefined, advice, undefined, undefined, advice]);
  });

  it("zählt auch, wenn die Niederlage erst im nächsten Schritt verbucht wird", () => {
    expect(adviceLine([boss(2)], [boss(2, true)])).toBe(advice);
  });

  it("schweigt, wenn die Ohnmacht nichts mit dem Boss zu tun hatte", () => {
    expect(adviceLine([boss(3)], [boss(3)])).toBeUndefined();
    expect(adviceLine(undefined, undefined)).toBeUndefined();
  });

  it("passt zu dem Gespräch, auf das es hinweist", () => {
    const { dialogs } = loadContent().texts;
    const times = dialogs.flatMap(({ start }) => start?.when ?? []).flatMap((condition) => (condition.is === "bossLost" ? [condition.times] : []));
    expect(times).toEqual([ADVICE_AFTER]);
  });
});
