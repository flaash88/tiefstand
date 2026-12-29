import { describe, expect, it } from "vitest";
import { createQueue, planOf, seaMessagesOf } from "../ui/onair";
import type { RadioMessage } from "../contracts";
import funk from "../../content/texte/funk.json";
import spielwerte from "../../content/spielwerte.json";
import { backgroundOf, CUES, cuesBetween, isDay, type LoweringTime, mixAt } from "./lowering";
import { partsOf, type SoundName } from "./sounds";

const { loweringSeconds } = spielwerte.water;
const still: LoweringTime = { share: null, since: Infinity };
const sinking = (share: number): LoweringTime => ({ share, since: Infinity });
const settled = (since: number): LoweringTime => ({ share: null, since });
const lengthOf = (name: SoundName) => Math.max(...partsOf(name).map(({ at = 0, seconds }) => at + seconds));
const delayOf = (id: string) => funk.messages.find((message) => message.id === id)?.delaySeconds ?? Number.NaN;

describe("Absenken als Partitur", () => {
  it("ändert nichts, solange das Meer steht", () => {
    expect(mixAt(still)).toEqual({ flow: 0, rumble: 0, calm: 1, dripping: 0 });
    expect(mixAt(settled(200))).toEqual({ flow: 0, rumble: 0, calm: 1, dripping: 0 });
  });

  it("nach dem Schlag hält das Meer den Atem an, erst dann zieht es", () => {
    const breath = mixAt(sinking(0.1));
    expect(breath.flow).toBe(0);
    expect(breath.calm).toBeLessThan(0.1);
    expect(breath.rumble).toBe(0);
    // Das Tosen wächst lange, statt gleich voll da zu sein.
    const growing = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7].map((share) => mixAt(sinking(share)).flow);
    expect(growing).toEqual(growing.toSorted((a, b) => a - b));
    expect(new Set(growing).size).toBe(growing.length);
    expect(mixAt(sinking(0.72))).toMatchObject({ flow: 1, rumble: 1 });
    expect(mixAt(sinking(0.96)).flow).toBe(0);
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

  it("nach dem Gurgeln ist es mindestens vier Sekunden wirklich still, dann erst spricht jemand", () => {
    const messages = funk.messages as readonly RadioMessage[];
    const queue = createQueue(seaMessagesOf(messages));
    const received = new Map([
      ["veit-meer-sinkt", delayOf("veit-meer-sinkt")],
      ["veit-stiefel", delayOf("veit-meer-sinkt") + delayOf("veit-stiefel")],
      ["veit-weg", loweringSeconds + delayOf("veit-weg")],
    ]);
    const step = 0.05;
    /** Sekunden nach dem Absenken, in denen weder Funk noch ein Klang noch die Umgebung zu hören ist. */
    const silent: number[] = [];
    for (let time = 0; time < loweringSeconds + 20; time += step) {
      for (const message of messages) {
        const at = received.get(message.id);
        if (at !== undefined && at >= time && at < time + step) queue.receive(message);
      }
      queue.finish();
      // Rauschen und Stimme gibt es nur, solange noch Text dazukommt. Danach steht er still da.
      const { elapsed = 0, typedAt = 0 } = queue.advance(step * 1000, false) ?? {};
      const isOnAir = elapsed > 0 && elapsed < typedAt;
      const since = time - loweringSeconds;
      if (since < 0) continue;
      const isCued = CUES.some(({ at, sound, pitch }) => "since" in at && since >= at.since && since < at.since + lengthOf(sound) / pitch);
      const { flow, rumble, calm, dripping } = mixAt(settled(since));
      // Ein Viertel der Stärke sind 12 dB.
      if (!isOnAir && !isCued && flow + rumble + dripping === 0 && calm < 0.25) silent.push(since);
    }
    const gurgle = CUES.find(({ sound }) => sound === "gurgle");
    const gurgled = gurgle && "since" in gurgle.at ? gurgle.at.since + lengthOf("gurgle") / gurgle.pitch : Number.NaN;
    const runs = silent.filter((since) => since > gurgled).reduce<number[]>((all, since, index, later) => {
      if (index === 0 || since - (later[index - 1] ?? 0) > step * 1.5) all.push(0);
      else all[all.length - 1] = (all.at(-1) ?? 0) + step;
      return all;
    }, []);
    // Eine halbe Sekunde Luft, weil kein Klang schlagartig verstummt.
    expect(runs[0]).toBeGreaterThan(4.5);
    // Und das Gurgeln kommt erst, wenn der Funk vorher verstummt ist.
    const before = messages.find(({ id }) => id === "veit-stiefel");
    const until = (received.get("veit-stiefel") ?? Number.NaN) + (before ? planOf(before).typedAt : Number.NaN) / 1000 - loweringSeconds;
    expect(gurgle && "since" in gurgle.at ? gurgle.at.since : 0).toBeGreaterThan(until);
  });

  it("wenn die Stimme sagt, wie still es ist, ist es still", () => {
    const now = mixAt(settled(delayOf("veit-weg")));
    expect(now.flow + now.rumble).toBe(0);
    expect(now.calm).toBeLessThan(0.1);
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
    // Über das Gurgeln darf man einmal lachen.
    expect(heard.filter((sound) => sound === "gurgle")).toHaveLength(1);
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
    for (const id of started) expect(backgroundOf(id)?.sound).toBe("slosh");
    const known = funk.messages.filter(({ id }) => backgroundOf(id)).map(({ id }) => id);
    expect(known).toEqual(["veit-meer-sinkt", "veit-stiefel"]);
    expect(backgroundOf(undefined)).toBeNull();
  });
});
