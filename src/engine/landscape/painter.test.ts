import { describe, expect, it, vi } from "vitest";
import type { PixelImage, SpeciesDef, TerrainPatch } from "../../contracts";
import { createPainter, servePainter, type Brush, type PaintScope, type PaintWorker } from "./painter";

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
const art: Brush = {
  drawBlock: ({ column }) => {
    if (column === 99) throw new Error("kaputt");
    return column === 0 ? null : { back: null, front: image(column) };
  },
  drawLayer: () => image(200),
  drawScenery: () => [image(1), image(2)],
  drawSurface: () => ({ frames: [image(3)], framesPerSecond: 4, line: 1 }),
  drawStranded: () => [image(5), image(6)],
  drawDanger: () => [image(7)],
};

/** Ein Worker im selben Speicher. Nachrichten kommen wie im Browser erst später an. */
function fakeWorker(jobs: number[] = [], brush = art) {
  // Wie im Browser kommt nur an, was sich kopieren lässt.
  const send = (to: EventTarget) => (sent: unknown) => {
    const data: unknown = structuredClone(sent);
    queueMicrotask(() => to.dispatchEvent(new MessageEvent("message", { data })));
  };
  const outside = new EventTarget();
  const inside: PaintScope = Object.assign(new EventTarget(), { postMessage: send(outside) });
  servePainter(inside, brush);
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

  it("malt auch Gestrandete mit ihrem Leuchten", async () => {
    const painter = createPainter(art, [fakeWorker()]);
    const { frames, danger } = await painter.stranded({ id: "krabbe" } as SpeciesDef, { phase: "idle", moving: false, crust: "none", wet: false, clinging: false, hurt: false, rescued: false });
    expect([...frames, ...danger].map(({ data }) => data[0])).toEqual([5, 6, 7]);
  });

  it("schickt auch die Umrisse einer Art, die noch niemand gemalt hat", async () => {
    const { drawStranded: _, ...without } = art;
    const painter = createPainter(without, [fakeWorker([], without)]);
    const def = { id: "neu", behavior: "roll", width: 1, height: 1 } as SpeciesDef;
    const { frames, danger } = await painter.stranded(def, { phase: "attack", moving: false, crust: "whole", wet: false, clinging: false, hurt: false, rescued: false });
    expect([frames.length > 0, danger.length]).toEqual([true, frames.length]);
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

  /** Ein Worker, der erst malt, wenn der Test es sagt. */
  function slowWorker() {
    const outside = new EventTarget();
    const waiting: { readonly ticket: number; readonly job: { readonly id?: string } }[] = [];
    const answer = async () => {
      const next = waiting.shift();
      if (next) outside.dispatchEvent(new MessageEvent("message", { data: { ticket: next.ticket, result: null } }));
      await Promise.resolve();
      return next?.job.id;
    };
    const worker: PaintWorker = Object.assign(outside, { postMessage: (data: unknown) => void waiting.push(data as (typeof waiting)[number]), terminate: () => {} });
    return { worker, waiting, answer };
  }

  it("zieht Dringendes allem vor, was Zeit hat", async () => {
    const { worker, waiting, answer } = slowWorker();
    const painter = createPainter(art, [worker]);
    for (const id of ["nacht", "nebel"]) void painter.layer(id, "later");
    for (const id of ["himmel", "riff", "meer"]) void painter.layer(id);
    const order: unknown[] = [];
    while (waiting.length > 0) order.push(await answer());
    // Was schon läuft, läuft zu Ende.
    expect(order).toEqual(["nacht", "himmel", "riff", "meer", "nebel"]);
  });

  it("legt einem Worker Dringendes schon bereit, aber nichts, was Zeit hat", () => {
    const [first, second] = [slowWorker(), slowWorker()];
    const painter = createPainter(art, [first.worker, second.worker]);
    for (const id of ["a", "b", "c", "d"]) void painter.layer(id, "later");
    expect([first.waiting.length, second.waiting.length]).toEqual([1, 1]);
    for (const id of ["e", "f", "g"]) void painter.layer(id);
    expect([first.waiting.length, second.waiting.length]).toEqual([2, 2]);
  });

  it("hält auch ohne Worker die Reihenfolge ein und behält Aufträge eines ausgefallenen", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { worker } = slowWorker();
    const painter = createPainter(art, [worker]);
    const order: string[] = [];
    const jobs = [
      ...["spaet-1", "spaet-2"].map((id) => painter.layer(id, "later").then(() => order.push(id))),
      ...["gleich-1", "gleich-2"].map((id) => painter.layer(id).then(() => order.push(id))),
    ];
    worker.dispatchEvent(new Event("error"));
    await Promise.all(jobs);
    expect(order.toSorted()).toEqual(["gleich-1", "gleich-2", "spaet-1", "spaet-2"]);
    expect(order.at(-1)).toBe("spaet-2");
    warn.mockRestore();
  });
});
