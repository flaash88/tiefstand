import { describe, expect, it, vi } from "vitest";
import type { LandscapeArt, PixelImage, TerrainPatch } from "../../contracts";
import { createPainter, servePainter, type PaintScope, type PaintWorker } from "./painter";

const image = (red: number): PixelImage => ({ width: 1, height: 1, data: new Uint8ClampedArray([red, 0, 0, 255]) });
const patch = (column: number): TerrainPatch => ({
  column,
  row: 0,
  startSurfaceY: 0,
  tiles: [],
  waterAbove: new Float32Array(1),
  sun: new Float32Array(1),
  ambient: new Float32Array(1),
});
const art: Pick<LandscapeArt, "drawBlock" | "drawLayer" | "drawScenery" | "drawSurface"> = {
  drawBlock: ({ column }) => {
    if (column === 99) throw new Error("kaputt");
    return column === 0 ? null : { back: null, front: image(column) };
  },
  drawLayer: () => image(200),
  drawScenery: () => [image(1), image(2)],
  drawSurface: () => ({ frames: [image(3)], framesPerSecond: 4, line: 1 }),
};

/** Ein Worker im selben Speicher. Nachrichten kommen wie im Browser erst später an. */
function fakeWorker(jobs: number[] = []) {
  const send = (to: EventTarget) => (data: unknown) => void queueMicrotask(() => to.dispatchEvent(new MessageEvent("message", { data })));
  const outside = new EventTarget();
  const inside: PaintScope = Object.assign(new EventTarget(), { postMessage: send(outside) });
  servePainter(inside, art);
  const postMessage = (data: unknown) => {
    jobs.push(1);
    send(inside)(data);
  };
  return Object.assign(outside, { postMessage, terminate: () => {} }) satisfies PaintWorker;
}

describe("Malen nebenher", () => {
  it("liefert zu jedem Auftrag das richtige Ergebnis", async () => {
    const painter = createPainter(art, [fakeWorker(), fakeWorker()]);
    const [one, none, layer, scenery, surface] = await Promise.all([
      painter.block(patch(7)),
      painter.block(patch(0)),
      painter.layer("himmel"),
      painter.scenery("haus"),
      painter.surface(),
    ]);
    expect(one?.front?.image.data[0]).toBe(7);
    expect(none).toBe(null);
    expect(layer?.image.data[0]).toBe(200);
    expect(scenery.map(({ data }) => data[0])).toEqual([1, 2]);
    expect(surface).toMatchObject({ framesPerSecond: 4, line: 1 });
  });

  it("verteilt die Arbeit auf alle Worker", async () => {
    const [first, second]: number[][] = [[], []];
    const painter = createPainter(art, [fakeWorker(first), fakeWorker(second)]);
    await Promise.all([1, 2, 3, 4].map((column) => painter.block(patch(column))));
    expect([first?.length, second?.length]).toEqual([2, 2]);
  });

  it("meldet Fehler beim Malen und macht danach weiter", async () => {
    const painter = createPainter(art, [fakeWorker()]);
    await expect(painter.block(patch(99))).rejects.toThrow("kaputt");
    expect((await painter.block(patch(5)))?.front?.image.data[0]).toBe(5);
  });

  it("malt selbst weiter, wenn ein Worker nicht startet", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broken: PaintWorker = Object.assign(new EventTarget(), { postMessage: () => {}, terminate: () => {} });
    const painter = createPainter(art, [broken]);
    const waiting = painter.block(patch(4));
    broken.dispatchEvent(new Event("error"));
    expect((await waiting)?.front?.image.data[0]).toBe(4);
    expect((await painter.block(patch(6)))?.front?.image.data[0]).toBe(6);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
