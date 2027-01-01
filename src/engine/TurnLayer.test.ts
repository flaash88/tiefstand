import { expect, it } from "vitest";
import type { ArtProvider, PixelImage } from "../contracts";
import { createEventBus } from "../core/eventBus";
import { TurnLayer } from "./TurnLayer";

type Parts = ConstructorParameters<typeof TurnLayer>;
const image: PixelImage = { width: 16, height: 32, data: new Uint8ClampedArray(16 * 32 * 4) };

function door(frames = 3) {
  const events = createEventBus();
  const state = { tick: 0 };
  const log: string[] = [];
  const picture = { setOrigin: () => picture, setTexture: (name: string) => (log.push(name), picture), destroy: () => void log.push("fort") };
  const scene = { add: { image: () => picture }, events: { once: () => undefined }, textures: { exists: () => true } };
  const session = { events, state, world: { isWet: () => false } };
  const art: Pick<ArtProvider, "drawTurn"> = { drawTurn: (from) => (from === "waymark" ? [] : Array.from({ length: frames }, () => image)) };
  const under = { changes: 5, covers: (x: number) => x === 1 };
  const layer = new TurnLayer(scene as unknown as Parts[0], { put: (thing: unknown) => thing } as unknown as Parts[1], session as unknown as Parts[2], art as Parts[3], under);
  const covers = (x: number, y: number) => layer.covers(x, y, {} as Parameters<TurnLayer["covers"]>[2]);
  const turn = (from: string) => events.emit({ name: "tileTurned", payload: { player: "a", x: 4, y: 7, from, to: `${from}-open` } });
  return { layer, state, log, covers, turn };
}

it("solange die Tür schwingt, bleiben ihre beiden Kacheln leer, danach stehen sie wieder da", () => {
  const { layer, state, log, covers, turn } = door();
  turn("door");
  expect([covers(4, 7), covers(4, 6), covers(4, 5), covers(3, 7)]).toEqual([true, true, false, false]);
  const during = layer.changes;
  state.tick = 8;
  layer.update();
  expect(covers(4, 7)).toBe(true);
  state.tick = 9;
  layer.update();
  expect(covers(4, 7)).toBe(false);
  expect(log.at(-1)).toBe("fort");
  // Daran merken die Kacheln, dass sie neu zeichnen müssen.
  expect(layer.changes).toBeGreaterThan(during);
});

it("was keine Zwischenbilder hat, wechselt sofort, und was darunter schon verdeckt war, bleibt es", () => {
  const { layer, covers, turn } = door();
  turn("waymark");
  expect(covers(4, 7)).toBe(false);
  expect(covers(1, 7)).toBe(true);
  expect(layer.changes).toBe(5);
});
