import type { Vec2 } from "../../contracts";
import { createArrival, WHITE, whiteout, type Arrival } from "../../art/opening/arrival";
import { createClock, createReceiver } from "../../art/opening/closeups";
import { createRoom } from "../../art/opening/room";
import { TEARS_AT, type Scene, type View } from "../../art/opening/scene";
import { createSea, createVoyage } from "../../art/opening/voyage";
import { createSurface } from "./surface";

/** Wo die Fläche liegt, in echten Bildschirmpunkten. */
export interface Frame {
  readonly width: number;
  readonly height: number;
  /** So viele Bildschirmpunkte breit ist ein Bildpunkt der Welt. */
  readonly zoom: number;
  /** Wo der Nullpunkt der Welt liegt. `null`, solange das Spiel noch nichts davon weiß. */
  readonly world: Vec2 | null;
}

export type FilmOrder =
  | { readonly kind: "frame"; readonly frame: Frame }
  | { readonly kind: "run"; readonly isRunning: boolean }
  /** Die echte Welt ist gezeichnet, der Nebel darf aufreißen. */
  | { readonly kind: "worldReady" }
  | { readonly kind: "stop" };

/** Diese Spalte steht beim Start in der Mitte des Bilds, oben beginnt es mit der Welt. Gilt nur, bis das Spiel es genau sagt. */
const GUESS = 872;
const FROM_DARK = 0.9;
/** Überblendung im Raster, wie im Entwurf: vom Fenster aufs Meer. */
const DISSOLVE = { from: 29.6, to: 30.5 } as const;
/** Bricht das Bild kurz ein, läuft der Film langsamer weiter, statt zu springen. */
const LONGEST_STEP = 0.1;
export const OPENING_SECONDS = 47.9;

/** Welche Einstellung wann zu sehen ist. */
const SHOTS = [
  { until: 9, scene: "room" },
  { until: 11.6, scene: "clock" },
  { until: 18.1, scene: "receiver" },
  { until: DISSOLVE.to, scene: "room" },
  { until: 38.02, scene: "voyage" },
] as const;

/** Die Eröffnung auf einer Zeichenfläche. Läuft im Worker, damit das Laden der Welt sie nicht aufhält. */
export function createFilm(canvas: OffscreenCanvas, tell: (seconds: number) => void) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Die Eröffnung braucht eine Zeichenfläche");
  const over = new OffscreenCanvas(1, 1);
  const overContext = over.getContext("2d");
  const sea = createSea();
  const scenes: Readonly<Record<(typeof SHOTS)[number]["scene"], Scene>> = { room: createRoom(), clock: createClock(), receiver: createReceiver(), voyage: createVoyage(sea) };
  const arrival: Arrival = createArrival(sea);

  let frame: Frame | null = null;
  let isRunning = false;
  let isWorldReady = false;
  let isStopped = false;
  let seconds = 0;
  let before: number | null = null;

  /** Sechzehn Raster, jedes lässt ein paar Punkte mehr durch. */
  let grids: readonly (CanvasPattern | null)[] = [];
  const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function drawGrids(zoom: number): void {
    grids = Array.from({ length: 17 }, (_, level) => {
      const tile = new OffscreenCanvas(4 * zoom, 4 * zoom);
      const pen = tile.getContext("2d");
      if (!pen) return null;
      for (const [i, rank] of ORDER.entries()) if (rank < level) pen.fillRect((i % 4) * zoom, Math.floor(i / 4) * zoom, zoom, zoom);
      return context?.createPattern(tile, "repeat") ?? null;
    });
  }

  function place(next: Frame): void {
    if (canvas.width !== next.width || canvas.height !== next.height) {
      for (const each of [canvas, over]) [each.width, each.height] = [next.width, next.height];
    }
    if (frame?.zoom !== next.zoom) drawGrids(next.zoom);
    frame = next;
    paint();
    // Auch ohne Fokus soll man erfahren, dass das erste Bild steht.
    tell(seconds);
  }

  function paint(): void {
    if (!frame || !context) return;
    const { width, height, zoom } = frame;
    const view: View = { width: width / zoom, height: height / zoom };
    const surface = createSurface(context, zoom);
    context.globalCompositeOperation = "source-over";
    context.clearRect(0, 0, width, height);
    const shot = SHOTS.find(({ until }) => seconds < until);
    if (shot) scenes[shot.scene].paint(surface, seconds, view);
    else {
      const origin = frame.world ? { x: -frame.world.x / zoom, y: -frame.world.y / zoom } : { x: GUESS - view.width / 2, y: 0 };
      arrival.paint(surface, seconds, view, origin);
    }
    if (overContext && seconds >= DISSOLVE.from && seconds < DISSOLVE.to) {
      const share = (seconds - DISSOLVE.from) / (DISSOLVE.to - DISSOLVE.from);
      overContext.globalCompositeOperation = "source-over";
      overContext.clearRect(0, 0, width, height);
      scenes.voyage.paint(createSurface(overContext, zoom), seconds, view);
      overContext.globalCompositeOperation = "destination-in";
      overContext.globalAlpha = 1;
      overContext.fillStyle = grids[Math.round(share * 16)] ?? "transparent";
      overContext.fillRect(0, 0, width, height);
      context.globalAlpha = 1;
      context.globalCompositeOperation = "source-over";
      context.drawImage(over, 0, 0);
    }
    surface.rect(0, 0, view.width, view.height, WHITE, whiteout(seconds));
    surface.rect(0, 0, view.width, view.height, 0x08131b, 1 - Math.min(1, seconds / FROM_DARK));
  }

  function step(now: number): void {
    if (isStopped) return;
    if (isRunning && frame) {
      const passed = before === null ? 0 : Math.min(LONGEST_STEP, (now - before) / 1000);
      // Ohne Welt bliebe hinter dem Nebel nur eine Farbe. Dann wartet er.
      const latest = isWorldReady ? OPENING_SECONDS : TEARS_AT;
      seconds = Math.max(seconds, Math.min(latest, seconds + passed));
      paint();
      tell(seconds);
    }
    before = isRunning ? now : null;
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);

  return (order: FilmOrder): void => {
    if (order.kind === "frame") place(order.frame);
    else if (order.kind === "run") isRunning = order.isRunning;
    else if (order.kind === "worldReady") isWorldReady = true;
    else isStopped = true;
  };
}
