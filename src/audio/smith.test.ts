import { describe, expect, it } from "vitest";
import { TICKS_PER_SECOND, type GameEvent, type GameEventMap, type GameState } from "../contracts";
import { momentOf } from "../art/forging/smithing";
import { playForge } from "../art/forging/testForge";
import { createEventBus } from "../core/eventBus";
import { createSmithEars, QUENCH_AFTER, SHOWN_AFTER } from "./smith";
import { SMITH_SOUNDS } from "./smithSounds";
import { SOUND_NAMES } from "./sounds";

function forge() {
  const events = createEventBus();
  let state = { tick: 0, players: [{ id: "a", position: { x: 4, y: 4 } }, { id: "b", position: { x: 9, y: 4 } }] } as unknown as GameState;
  const heard: { readonly name: string; readonly x: number; readonly pitch: number; readonly at: number; cutAt: number | null }[] = [];
  const clock = () => state.tick / TICKS_PER_SECOND;
  const ears = createSmithEars({ events, get state() { return state; } }, (name, { x }, how) => {
    const entry: (typeof heard)[number] = { name, x, pitch: how?.pitch ?? 1, at: clock(), cutAt: null };
    heard.push(entry);
    return { cut: () => void (entry.cutAt ??= clock()) };
  });
  const emit = <K extends keyof GameEventMap>(name: K, payload: unknown) => events.emit({ name, payload } as unknown as GameEvent);
  const patch = (id: string, next: object) => (state = { ...state, players: state.players.map((player) => (player.id === id ? { ...player, ...next } : player)) });
  return {
    heard,
    ears,
    emit,
    patch,
    names: () => heard.map(({ name }) => name),
    strike: (result: string, player = "a") => emit("workStruck", { player, result, left: 1 }),
    /** Der Ton war weg: Die Zeit läuft, niemand hört hin. */
    skip: (seconds: number) => (state = { ...state, tick: state.tick + seconds * TICKS_PER_SECOND }),
    /** So viele Sekunden. `handiwork` gibt den Zustand zu jeder Zeit an. */
    wait(seconds: number, handiwork?: (since: number) => object) {
      for (let tick = 0; tick < seconds * TICKS_PER_SECOND; tick++) {
        state = { ...state, tick: state.tick + 1 };
        if (handiwork) patch("a", { handiwork: handiwork(tick / TICKS_PER_SECOND) });
        ears.update();
      }
    },
  };
}
const heating = () => ({ phase: "heating", momentInSeconds: null, blows: [] });

describe("Schmieden klingt", () => {
  it("gute Schläge klettern, ein schlechter scheppert und fängt wieder unten an", () => {
    const f = forge();
    f.emit("workStarted", { player: "a", placed: "e" });
    for (const result of ["good", "good", "good", "late", "good"]) f.strike(result);
    expect(f.names()).toEqual(["smith-good", "smith-good", "smith-good", "smith-bad", "smith-good"]);
    const [one = 0, two = 0, three = 0, , again] = f.heard.map(({ pitch }) => pitch);
    expect([one, again]).toEqual([1, 1]);
    expect(one < two && two < three).toBe(true);
    for (let i = 0; i < 20; i++) f.strike("good");
    expect(Math.max(...f.heard.map(({ pitch }) => pitch))).toBe(2);
  });

  it("ganz bei der Sache ist nur, wer selbst schmiedet, bis das fertige Stück zu hören war", () => {
    const f = forge();
    const isBusy = () => f.ears.isAbsorbed("a");
    expect(isBusy()).toBe(false);
    // Auch nach dem Laden mittendrin, da beginnt nichts neu.
    f.wait(0.5, heating);
    expect([isBusy(), f.ears.isAbsorbed("b")]).toEqual([true, false]);
    f.emit("workFinished", { player: "a", isFine: true });
    f.patch("a", { handiwork: null });
    f.wait(SHOWN_AFTER - 0.1);
    expect([isBusy(), f.names().includes("smith-fine")]).toEqual([true, false]);
    f.wait(0.2);
    expect([isBusy(), f.names().includes("smith-fine")]).toEqual([false, true]);
  });

  it("wer aufhört, hört das Meer wieder", () => {
    const f = forge();
    f.emit("workStarted", { player: "a", placed: "e" });
    f.wait(0.5, heating);
    f.emit("workStopped", { player: "a" });
    expect(f.ears.isAbsorbed("a")).toBe(false);
  });

  it("zu früh klingt anders als zu spät", () => {
    const f = forge();
    f.strike("early");
    f.strike("late");
    expect(f.heard[0]?.pitch).not.toBe(f.heard[1]?.pitch);
  });

  it("beim Erhitzen geht der Balg, einmal je Sekunde", () => {
    const f = forge();
    f.emit("workStarted", { player: "a", placed: "e" });
    f.wait(3, heating);
    expect(f.names()).toEqual(["smith-breath", "smith-breath", "smith-breath"]);
  });

  it("vor jedem richtigen Moment schwillt es einmal an und reißt genau dort ab", () => {
    const f = forge();
    f.emit("workStarted", { player: "a", placed: "e" });
    f.wait(1.5, (since) => ({ phase: "working", blows: [], momentInSeconds: 1.2 - since }));
    f.strike("late");
    f.wait(1.5, (since) => ({ phase: "working", blows: [], momentInSeconds: 1.2 - since }));
    const swells = f.heard.filter(({ name }) => name === "smith-swell");
    expect(swells).toHaveLength(2);
    const loudest = Math.max(...SMITH_SOUNDS["smith-swell"].parts.map(({ at = 0 }) => at)) + 0.42;
    expect(Math.abs((swells[0]?.at ?? 0) + loudest - 1.2)).toBeLessThan(0.05);
  });

  it("am Ende zischt es, dann klingt das Stück, und nur ein gut gelungenes strahlt", () => {
    for (const [isFine, last] of [[true, "smith-fine"], [false, "smith-done"]] as const) {
      const f = forge();
      f.emit("workStarted", { player: "a", placed: "e" });
      f.strike("good");
      f.emit("workFinished", { player: "a", work: {}, isFine });
      f.wait(5);
      expect(f.names()).toEqual(["smith-good", "smith-quench", last]);
      const [, quench, shown] = f.heard.map(({ at }) => at);
      expect(quench).toBeCloseTo(QUENCH_AFTER, 1);
      expect(shown).toBeCloseTo(SHOWN_AFTER, 1);
    }
  });

  it("zischt, wenn das Eisen ins Wasser taucht, und klingt, wenn sie es ansieht", () => {
    const last = playForge("boat-hook").at(-1);
    const at = (sinceBlow: number) => last && momentOf({ ...last, sinceBlows: [sinceBlow] });
    expect(at(QUENCH_AFTER)?.phase).toBe("quench");
    expect(Math.abs((at(QUENCH_AFTER)?.along ?? 0) - 0.3)).toBeLessThan(0.06);
    expect(at(SHOWN_AFTER)?.phase).toBe("show");
  });

  it("wer gleich weitergeht, hört trotzdem, ob es gelungen ist, nur das Abschrecken entfällt", () => {
    for (const [isFine, last] of [[true, "smith-fine"], [false, "smith-done"]] as const) {
      const f = forge();
      f.emit("workStarted", { player: "a", placed: "e" });
      f.emit("workFinished", { player: "a", work: {}, isFine });
      f.patch("a", { position: { x: 5, y: 4 } });
      f.wait(5);
      expect(f.names()).toEqual([last]);
      expect(f.heard[0]?.at).toBeLessThan(1);
    }
  });

  it("das Anschwellen hört auf, sobald sein Moment nicht mehr kommt", () => {
    const working = (since: number) => ({ phase: "working", blows: [], momentInSeconds: 1.2 - since });
    for (const end of ["workStruck", "workCooled", "workStopped"] as const) {
      const f = forge();
      f.emit("workStarted", { player: "a", placed: "e" });
      f.wait(1, working);
      expect(f.heard.map(({ name, cutAt }) => [name, cutAt])).toEqual([["smith-swell", null]]);
      f.emit(end, { player: "a", result: "early", left: 1, reason: "left" });
      expect(f.heard[0]?.cutAt, `nach ${end}`).toBeCloseTo(1, 1);
    }
  });

  it("nach dem Laden mitten in der Arbeit gehen Balg und Anschwellen gleich wieder", () => {
    const f = forge();
    f.wait(0.5, heating);
    f.wait(1, (since) => ({ phase: "working", blows: [], momentInSeconds: 1.2 - since }));
    expect(f.names()).toEqual(["smith-breath", "smith-swell"]);
    expect(f.ears.isAtWork("a")).toBe(true);
    // Lädt man kurz vor dem richtigen Moment, käme der Höhepunkt zu spät. Dann lieber keiner.
    const late = forge();
    late.wait(0.2, (since) => ({ phase: "working", blows: [], momentInSeconds: 0.2 - since }));
    expect(late.names()).toEqual([]);
  });

  it("nach dem Laden klettert die Leiter weiter, wo sie war", () => {
    const pitchAfter = (blows: readonly string[]) => {
      const f = forge();
      f.wait(0.1, () => ({ phase: "working", momentInSeconds: 1, blows }));
      f.strike("good");
      return f.heard.at(-1)?.pitch;
    };
    expect(pitchAfter([])).toBe(1);
    expect(pitchAfter(["good", "late"])).toBe(1);
    expect(pitchAfter(["late", "good", "good", "good"])).toBeCloseTo(2 ** (7 / 12));
  });

  it("wer gleich das nächste Stück anfängt, hört vorher noch das letzte", () => {
    const f = forge();
    f.emit("workStarted", { player: "a", placed: "e" });
    f.emit("workFinished", { player: "a", work: {}, isFine: true });
    f.wait(2);
    f.emit("workStarted", { player: "a", placed: "e" });
    expect(f.names()).toEqual(["smith-quench", "smith-fine"]);
    expect(f.ears.isAtWork("a")).toBe(true);
  });

  it("holt nichts nach, wenn der Ton lange weg war", () => {
    const f = forge();
    f.emit("workStarted", { player: "a", placed: "e" });
    f.emit("workFinished", { player: "a", work: {}, isFine: true });
    f.skip(20);
    f.wait(1);
    expect(f.names()).toEqual([]);
    expect(f.ears.isAtWork("a")).toBe(false);
  });

  it("gilt als Handarbeit bis zum Ende des Rechenschritts, in dem es fertig wird", () => {
    const f = forge();
    expect(f.ears.isAtWork("a")).toBe(false);
    f.emit("workStarted", { player: "a", placed: "e" });
    expect([f.ears.isAtWork("a"), f.ears.isAtWork("b")]).toEqual([true, false]);
    f.emit("workFinished", { player: "a", work: {}, isFine: true });
    expect(f.ears.isAtWork("a")).toBe(true);
    f.wait(0.1);
    expect(f.ears.isAtWork("a")).toBe(false);
    f.emit("workStarted", { player: "a", placed: "e" });
    f.emit("workStopped", { player: "a", reason: "left" });
    expect(f.ears.isAtWork("a")).toBe(false);
  });

  it("wer zuschaut, hört es dort, wo geschmiedet wird, und jeder hat seine eigene Leiter", () => {
    const f = forge();
    for (const player of ["a", "b"]) f.emit("workStarted", { player, placed: "e" });
    f.strike("good");
    f.strike("good");
    f.strike("good", "b");
    expect(f.heard.map(({ x, pitch }) => [x, pitch > 1])).toEqual([[4, false], [4, true], [9, false]]);
  });

  it("nach dem Ende ist Ruhe, und jeder Klang ist im Spiel", () => {
    const f = forge();
    f.ears.destroy();
    f.strike("good");
    expect(f.heard).toEqual([]);
    for (const name of Object.keys(SMITH_SOUNDS)) expect(SOUND_NAMES).toContain(name);
  });
});
