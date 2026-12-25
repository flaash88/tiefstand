import type { LandscapeArt, PixelImage, SurfaceArt, TerrainPatch } from "../../contracts";
import { cutBlock, type CutBlock, cutRows, type Cutout } from "./cutout";

/** Malt, ohne das Spiel aufzuhalten. */
export interface Painter {
  /** So viele Aufträge laufen wirklich gleichzeitig. */
  readonly parallel: number;
  block(patch: TerrainPatch): Promise<CutBlock | null>;
  /** `null`: Auf der Ebene ist nichts zu sehen. */
  layer(id: string): Promise<Cutout | null>;
  scenery(id: string): Promise<readonly PixelImage[]>;
  surface(): Promise<SurfaceArt>;
}

type Brush = Pick<LandscapeArt, "drawBlock" | "drawLayer" | "drawScenery" | "drawSurface">;

type Job =
  | { readonly kind: "block"; readonly patch: TerrainPatch }
  | { readonly kind: "layer" | "scenery"; readonly id: string }
  | { readonly kind: "surface" };

interface Request {
  readonly ticket: number;
  readonly job: Job;
}
type Reply = { readonly ticket: number } & ({ readonly result: unknown } | { readonly error: string });

/** Was hier von einem `Worker` gebraucht wird. */
export interface PaintWorker extends EventTarget {
  postMessage(message: unknown, transfer: Transferable[]): void;
  terminate(): void;
}

/** Die Gegenseite im Worker. */
export interface PaintScope extends EventTarget {
  postMessage(message: unknown, transfer: Transferable[]): void;
}

function perform(art: Brush, job: Job): unknown {
  switch (job.kind) {
    case "block": {
      const block = art.drawBlock(job.patch);
      return block && cutBlock(block);
    }
    case "layer":
      return cutRows(art.drawLayer(job.id));
    case "scenery":
      return art.drawScenery(job.id);
    case "surface":
      return art.drawSurface();
  }
}

export function servePainter(scope: PaintScope, art: Brush): void {
  scope.addEventListener("message", (event) => {
    const { ticket, job } = (event as MessageEvent<Request>).data;
    let reply: Reply;
    try {
      reply = { ticket, result: perform(art, job) };
    } catch (error) {
      reply = { ticket, error: error instanceof Error ? error.message : String(error) };
    }
    scope.postMessage(reply, []);
  });
}

interface Desk {
  readonly worker: PaintWorker;
  readonly open: Map<number, { readonly job: Job; readonly resolve: (result: unknown) => void; readonly reject: (error: Error) => void }>;
}

export function createPainter(art: Brush, workers: readonly PaintWorker[]): Painter {
  const desks = new Set<Desk>();
  let tickets = 0;

  /** Notfalls hier, aber in einem eigenen Durchlauf, damit dazwischen Bilder erscheinen. */
  const paintHere = (job: Job) =>
    new Promise<unknown>((resolve, reject) => {
      setTimeout(() => {
        try {
          resolve(perform(art, job));
        } catch (error) {
          reject(error);
        }
      });
    });

  const paint = (job: Job): Promise<unknown> => {
    const desk = [...desks].toSorted((a, b) => a.open.size - b.open.size)[0];
    if (!desk) return paintHere(job);
    const ticket = tickets++;
    return new Promise((resolve, reject) => {
      desk.open.set(ticket, { job, resolve, reject });
      desk.worker.postMessage({ ticket, job } satisfies Request, []);
    });
  };

  for (const worker of workers) {
    const desk: Desk = { worker, open: new Map() };
    desks.add(desk);
    worker.addEventListener("message", (event) => {
      const { data } = event as MessageEvent<Reply>;
      const order = desk.open.get(data.ticket);
      desk.open.delete(data.ticket);
      if ("error" in data) order?.reject(new Error(data.error));
      else order?.resolve(data.result);
    });
    worker.addEventListener("error", (event) => {
      if (!desks.delete(desk)) return;
      console.warn("Ein Maler im Hintergrund ist ausgefallen, die anderen übernehmen", (event as ErrorEvent).message);
      worker.terminate();
      for (const { job, resolve, reject } of desk.open.values()) paint(job).then(resolve, reject);
    });
  }

  return {
    get parallel() {
      return Math.max(1, desks.size);
    },
    // Die Antwort passt zum Auftrag, das weiß nur der Worker.
    block: (patch) => paint({ kind: "block", patch }) as Promise<CutBlock | null>,
    layer: (id) => paint({ kind: "layer", id }) as Promise<Cutout | null>,
    scenery: (id) => paint({ kind: "scenery", id }) as Promise<readonly PixelImage[]>,
    surface: () => paint({ kind: "surface" }) as Promise<SurfaceArt>,
  };
}
