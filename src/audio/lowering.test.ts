import { describe, expect, it } from "vitest";
import { planOf } from "../ui/onair";
import type { RadioMessage } from "../contracts";
import funk from "../../content/texte/funk.json";
import spielwerte from "../../content/spielwerte.json";
import { backgroundOf, CUES, cuesBetween, isDay, type LoweringTime, mixAt } from "./lowering";

const { loweringSeconds } = spielwerte.water;
const still: LoweringTime = { share: null, since: Infinity };
const sinking = (share: number): LoweringTime => ({ share, since: Infinity });
const settled = (since: number): LoweringTime => ({ share: null, since });
const delayOf = (id: string) => funk.messages.find((message) => message.id === id)?.delaySeconds ?? Number.NaN;

describe("Absenken als Partitur", () => {
  it("ändert nichts, solange das Meer steht", () => {
    expect(mixAt(still)).toEqual({ flow: 0, rumble: 0, calm: 1, dripping: 0 });
    expect(mixAt(settled(200))).toEqual({ flow: 0, rumble: 0, calm: 1, dripping: 0 });
  });

  it("nach dem Schlag hält das Meer den Atem an, erst dann zieht es", () => {
    const breath = mixAt(sinking(0.1));
    expect(breath.flow).toBe(0);
    expect(breath.calm).toBeLessThan(0.3);
    expect(mixAt(sinking(0.5)).flow).toBe(1);
    expect(mixAt(sinking(0.5)).rumble).toBe(1);
  });

  it("springt nirgends, auch nicht, wenn das Meer zur Ruhe kommt", () => {
    const times = [...Array.from({ length: 401 }, (_, i) => sinking(i / 400)), ...Array.from({ length: 2000 }, (_, i) => settled(i / 20))];
    let before = mixAt(sinking(0));
    for (const time of times.slice(1)) {
      const now = mixAt(time);
      for (const key of ["flow", "rumble", "calm", "dripping"] as const) expect(Math.abs(now[key] - before[key])).toBeLessThan(0.05);
      before = now;
    }
  });

  it("wenn die Stimme sagt, wie still es ist, ist es still", () => {
    const now = mixAt(settled(delayOf("veit-weg")));
    expect(now.flow + now.rumble).toBe(0);
    expect(now.calm).toBeLessThan(0.3);
    // Und keine Möwe redet dazwischen.
    const calls = CUES.flatMap(({ at }) => ("since" in at && at.since > 0 ? [at.since] : []));
    const last = (funk.messages as readonly RadioMessage[]).find(({ id }) => id === "veit-weg");
    const until = delayOf("veit-weg") + (last ? planOf(last).endsAt : Number.NaN) / 1000;
    expect(until).toBeGreaterThan(20);
    expect(calls.filter((at) => at > delayOf("veit-weg") - 2 && at < until)).toEqual([]);
  });

  it("spielt jeden Klang genau einmal und in der richtigen Reihenfolge", () => {
    const heard: string[] = [];
    let before: LoweringTime | null = null;
    const step = (time: LoweringTime) => {
      for (const { sound } of cuesBetween(before, time)) heard.push(sound);
      before = time;
    };
    step(still);
    for (let tick = 0; tick < loweringSeconds * 10; tick++) step(sinking(tick / (loweringSeconds * 10)));
    for (let tick = 0; tick < 400; tick++) step(settled(tick / 10));
    expect(heard).toEqual(CUES.map(({ sound }) => sound));
    // Bei der nächsten Schleuse beginnt es von vorn, ohne dass vorher etwas nachklappert.
    expect(cuesBetween(settled(500), sinking(0))).toEqual([]);
    expect(cuesBetween(sinking(0.1), sinking(0.2)).map(({ sound }) => sound)).toEqual(["groan"]);
  });

  it("holt nichts nach, wenn jemand mitten im Absenken lädt", () => {
    expect(cuesBetween(null, sinking(0.9))).toEqual([]);
    expect(cuesBetween(sinking(0.9), sinking(0.91))).toEqual([]);
    expect(cuesBetween(null, still)).toEqual([]);
  });

  it("nachts rufen keine Möwen", () => {
    expect([isDay(4 * 60), isDay(12 * 60), isDay(23 * 60)]).toEqual([false, true, false]);
    expect(CUES.filter(({ sound }) => sound === "gull").every(({ onlyByDay }) => onlyByDay)).toBe(true);
  });
});

describe("Hinter der Stimme", () => {
  it("hört man beim Absenken auch sein Meer gehen, sonst nichts", () => {
    const started = funk.messages.filter(({ start }) => start.on.on === "waterLoweringStarted").map(({ id }) => id);
    expect(started.length).toBeGreaterThan(0);
    for (const id of started) expect(backgroundOf(id)?.sound).toBe("gurgle");
    const known = funk.messages.filter(({ id }) => backgroundOf(id)).map(({ id }) => id);
    expect(known).toEqual(["veit-meer-sinkt", "veit-stiefel"]);
    expect(backgroundOf(undefined)).toBeNull();
  });
});
