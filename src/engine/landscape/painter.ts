import type { ArtProvider, LandscapeArt, PixelImage, SpeciesDef, StrandedLook, SurfaceArt, TerrainPatch } from "../../contracts";
import { drawStranded, type StrandedImages } from "../fight/strandedPictures";
import { cutBlock, type CutBlock, cutRows, type Cutout } from "./cutout";

/** `later`: Davon ist noch nichts zu sehen, alles andere geht vor. */
export type Urgency = "now" | "later";

/** Malt, ohne das Spiel aufzuhalten. */
export interface Painter {
  /** So viele Aufträge laufen wirklich gleichzeitig. */
  readonly parallel: number;
  block(patch: TerrainPatch): Promise<CutBlock | null>;
  /** `null`: Auf der Ebene ist nichts zu sehen. */
  layer(id: string, urgency?: Urgency): Promise<Cutout | null>;
  scenery(id: string, urgency?: Urgency): Promise<readonly PixelImage[]>;
  surface(): Promise<SurfaceArt>;
  /** Ein Zustand eines Gestrandeten. Hat immer Zeit. */
  stranded(def: SpeciesDef, look: StrandedLook): Promise<StrandedImages>;
}

export type Brush = Pick<LandscapeArt, "drawBlock" | "drawLayer" | "drawScenery" | "drawSurface"> & Pick<ArtProvider, "drawStranded" | "drawDanger">;

/** `null`: Die Grafik malt keine Landschaft, dann gibt es für die Helfer nichts zu tun. */
export const brushOf = ({ landscape, drawStranded: stranded, drawDanger }: ArtProvider): Brush | null =>
  landscape ? { ...landscape, ...(stranded && { drawStranded: stranded }), ...(drawDanger && { drawDanger }) } : null;

type Job =
  | { readonly kind: "block"; readonly patch: TerrainPatch }
  | { readonly kind: "layer" | "scenery"; readonly id: string }
  | { readonly kind: "surface" }
  | { readonly kind: "stranded"; readonly def: SpeciesDef; readonly look: StrandedLook };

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
    case "stranded":
      return drawStranded(art, job.def, job.look);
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

interface Order {
  readonly job: Job;
  readonly urgency: Urgency;
  readonly resolve: (result: unknown) => void;
  readonly reject: (error: unknown) => void;
}

interface Desk {
  readonly worker: PaintWorker;
  readonly open: Map<number, Order>;
}

/**
 * So viele Aufträge liegen höchstens bei einem Worker. Der zweite wartet dort schon, damit nach dem ersten keine Pause
 * entsteht. Was Zeit hat, bekommt nur, wer sonst nichts tut: Einmal abgeschickt, lässt sich nichts mehr vorziehen.
 */
const AT_DESK: Readonly<Record<Urgency, number>> = { now: 2, later: 1 };

export function createPainter(art: Brush, workers: readonly PaintWorker[]): Painter {
  const desks = new Set<Desk>();
  let tickets = 0;

  const waiting: Record<Urgency, Order[]> = { now: [], later: [] };
  let isPaintingHere = false;

  /** Notfalls hier, aber jedes in einem eigenen Durchlauf, damit dazwischen Bilder erscheinen. */
  const paintHere = () => {
    if (isPaintingHere) return;
    isPaintingHere = true;
    setTimeout(() => {
      isPaintingHere = false;
      const order = waiting.now.shift() ?? waiting.later.shift();
      if (!order) return;
      try {
        order.resolve(perform(art, order.job));
      } catch (error) {
        order.reject(error);
      }
      handOut();
    });
  };

  /** Verteilt, was wartet, an die Worker mit der wenigsten Arbeit. */
  const handOut = () => {
    for (const urgency of ["now", "later"] as const) {
      while (waiting[urgency].length > 0) {
        const desk = [...desks].toSorted((a, b) => a.open.size - b.open.size)[0];
        if (!desk) return paintHere();
        if (desk.open.size >= AT_DESK[urgency]) break;
        const order = waiting[urgency].shift();
        if (!order) break;
        const ticket = tickets++;
        desk.open.set(ticket, order);
        desk.worker.postMessage({ ticket, job: order.job } satisfies Request, []);
      }
    }
  };

  const paint = (job: Job, urgency: Urgency = "now") =>
    new Promise<unknown>((resolve, reject) => {
      waiting[urgency].push({ job, urgency, resolve, reject });
      handOut();
    });

  for (const worker of workers) {
    const desk: Desk = { worker, open: new Map() };
    desks.add(desk);
    worker.addEventListener("message", (event) => {
      const { data } = event as MessageEvent<Reply>;
      const order = desk.open.get(data.ticket);
      desk.open.delete(data.ticket);
      if ("error" in data) order?.reject(new Error(data.error));
      else order?.resolve(data.result);
      handOut();
    });
    worker.addEventListener("error", (event) => {
      if (!desks.delete(desk)) return;
      console.warn("Ein Maler im Hintergrund ist ausgefallen, die anderen übernehmen", (event as ErrorEvent).message);
      worker.terminate();
      for (const order of [...desk.open.values()].toReversed()) waiting[order.urgency].unshift(order);
      handOut();
    });
  }

  return {
    get parallel() {
      return Math.max(1, desks.size);
    },
    // Die Antwort passt zum Auftrag, das weiß nur der Worker.
    block: (patch) => paint({ kind: "block", patch }) as Promise<CutBlock | null>,
    layer: (id, urgency) => paint({ kind: "layer", id }, urgency) as Promise<Cutout | null>,
    scenery: (id, urgency) => paint({ kind: "scenery", id }, urgency) as Promise<readonly PixelImage[]>,
    surface: () => paint({ kind: "surface" }) as Promise<SurfaceArt>,
    stranded: (def, look) => paint({ kind: "stranded", def, look }, "later") as Promise<StrandedImages>,
  };
}
