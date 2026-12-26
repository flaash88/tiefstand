import { describe, expect, it } from "vitest";
import funk from "../../content/texte/funk.json";
import spielwerte from "../../content/spielwerte.json";
import { mixAt } from "../audio/lowering";
import type { RadioMessage } from "../contracts";
import { createQueue, planOf } from "./onair";

const messages = funk.messages as readonly RadioMessage[];
const byId = (id: string) => {
  const message = messages.find((candidate) => candidate.id === id);
  if (!message) throw new Error(`Diesen Spruch gibt es nicht: ${id}`);
  return message;
};
const delayOf = (id: string) => byId(id).delaySeconds ?? 0;
const { loweringSeconds } = spielwerte.water;
const FRAME_MS = 1000 / 60;

/** Sekunde, in der jeder Spruch zu reden beginnt. `arrivals`: wann er ankommt. */
function begins(arrivals: readonly (readonly [string, number])[], seconds: number) {
  const queue = createQueue();
  const begun: Record<string, number> = {};
  for (let frame = 0; frame < seconds * 60; frame++) {
    for (const [id, at] of arrivals) if (Math.ceil(at * 60) === frame) queue.receive(byId(id));
    const playing = queue.advance(FRAME_MS);
    if (playing) begun[playing.message.id] ??= frame / 60;
    queue.finish();
  }
  return begun;
}

/** Repariert bei 0, geöffnet nach `openedAt` Sekunden. */
const lowered = (openedAt: number) => {
  const sinks = openedAt + delayOf("veit-meer-sinkt");
  const settled = openedAt + loweringSeconds;
  const begun = begins(
    [
      ["veit-hoert-schleuse", delayOf("veit-hoert-schleuse")],
      ["veit-meer-sinkt", sinks],
      ["veit-stiefel", sinks + delayOf("veit-stiefel")],
      ["veit-weg", settled + delayOf("veit-weg")],
    ],
    settled + 45,
  );
  return { begun, sinks, settled };
};

describe("Reihenfolge im Funk", () => {
  it("spielt Sprüche nacheinander, mit einer kurzen Stille dazwischen", () => {
    const begun = begins([["veit-meer-sinkt", 0], ["veit-stiefel", 0]], 40);
    const first = planOf(byId("veit-meer-sinkt")).endsAt / 1000;
    expect(begun["veit-meer-sinkt"]).toBeLessThan(0.1);
    expect(begun["veit-stiefel"]).toBeGreaterThan(first + 0.5);
    expect(begun["veit-stiefel"]).toBeLessThan(first + 1);
  });

  it.each([0.7, 1.5, 2, 4, 6, 10, 30])("wer %s s nach dem Reparieren öffnet, hört die Stimme trotzdem zur rechten Zeit", (openedAt) => {
    const { begun, sinks, settled } = lowered(openedAt);
    expect((begun["veit-meer-sinkt"] ?? Infinity) - sinks).toBeLessThan(1);
    // Aus den Stiefeln rinnt es, solange das Meer noch sinkt.
    expect(begun["veit-stiefel"]).toBeLessThan(settled);
    // „Still ist das“ steht da, solange es still ist.
    const still = (begun["veit-weg"] ?? Infinity) - settled;
    const read = still + (planOf(byId("veit-weg")).lines[1]?.from ?? Infinity) / 1000;
    expect(still - delayOf("veit-weg")).toBeLessThan(1);
    expect(mixAt({ share: null, since: read }).calm).toBeLessThan(0.3);
  });

  it("weiterfunken zeigt erst den ganzen Spruch, dann den nächsten", () => {
    const queue = createQueue();
    queue.receive(byId("veit-stiefel"));
    queue.receive(byId("veit-weg"));
    queue.advance(FRAME_MS);
    queue.hurry();
    expect(queue.current()?.elapsed).toBe(planOf(byId("veit-stiefel")).typedAt);
    expect(queue.finish()).toBe(false);
    queue.hurry();
    expect(queue.finish()).toBe(true);
    expect(queue.unheard()).toEqual(["veit-weg"]);
  });

  it("wer der Stimme gegenübersteht, hört nichts Wartendes mehr von ihr", () => {
    const queue = createQueue();
    for (const id of ["veit-stiefel", "veit-weg"]) queue.receive(byId(id));
    queue.advance(FRAME_MS);
    queue.keepOnly(({ voice }) => voice !== "veit");
    expect(queue.unheard()).toEqual(["veit-stiefel"]);
  });
});
