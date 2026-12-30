import { BLOCK_TILES, TILE_SIZE, type GameState, type MapObject, type Moment, type ObjectCondition, type PixelImage, type SceneryDef } from "../contracts";
import { art } from "../art";
import { allHold } from "../core/conditions";
import { isPresent } from "../core/objects";
import { createSoloSession } from "../core/soloSession";
import { afterLowering } from "../core/water";
import { createWorld, type World } from "../core/world";
import { loadContent } from "../engine/content";
import { placeLayer, type Rect, surfaceRuns } from "../engine/landscape/backdrop";
import { createPainter } from "../engine/landscape/painter";
import { isSceneryShown, placeScenery } from "../engine/landscape/scenery";
import { patchAt, readTerrain, type Terrain } from "../engine/landscape/terrain";
import { el, pixelArt } from "./dom";

/** Hoch wie am ersten Tag, oder gesunken wie nach der ersten Schleuse. */
export type Tide = "high" | "low";

/** Kurz nach 19 Uhr: Der Pegeldienst ist eben vorbei, im Haus brennt Licht. */
const EVENING = 19 * 60 + 25;
/** Mehr Welt zeigt auch das Spiel nie auf einmal. Breiter als so reichen Himmel und Ferne nicht ohne Naht. */
const MAX_ROWS = 25;
const MAX_COLUMNS = 54;
/** Wo Haus und Wasserlinie im Bild stehen, als Anteil. Links davon ist Platz für Titel und Spielstände. */
const HOUSE_AT = 0.71;
const SHORE_AT = 0.62;
/** Möwen, Rauch und Wasserkante brauchen nicht mehr. */
const FRAME_MS = 110;
const SINK_MS = 2600;
/** Beim Sinken blendet der Himmel über so viele Bildpunkte zur alten Wasserlinie hin aus, sonst bliebe sie als Kante stehen. */
const SKY_FADE = 96;
/** Das Raster der Farbstufen wiederholt sich nach so vielen Zeilen. */
const DITHER_ROWS = 4;
/** So groß sind auch die Bilder, die das Spiel vom eigenen Hafen macht. */
const PORTRAIT = { width: 384, height: 216 };
const MAX_WORKERS = 2;

export interface HarborView extends Rect {
  /** Kantenlänge eines Bildpunkts der Welt in CSS-Bildpunkten. */
  readonly pixel: number;
}

/** Welcher Teil der Karte ins Fenster passt. Ein Bildpunkt der Welt deckt immer eine ganze Zahl echter Bildpunkte. */
export function harborView(cssWidth: number, cssHeight: number, density: number, houseX: number, shoreY: number): HarborView {
  const zoom = Math.max(1, Math.ceil((cssHeight * density) / (MAX_ROWS * TILE_SIZE) - 1e-6), Math.ceil((cssWidth * density) / (MAX_COLUMNS * TILE_SIZE) - 1e-6));
  const pixel = zoom / density;
  const width = Math.ceil(cssWidth / pixel - 1e-6);
  const height = Math.ceil(cssHeight / pixel - 1e-6);
  return { width, height, pixel, x: Math.round(houseX * TILE_SIZE - width * HOUSE_AT), y: Math.round(shoreY * TILE_SIZE - height * SHORE_AT) };
}

/** Kommt langsam in Gang und läuft sanft aus, wie im Spiel. */
const eased = (progress: number) => progress * progress * (3 - 2 * progress);

interface Reef {
  readonly state: GameState;
  readonly world: World;
  readonly terrain: Terrain;
  readonly moment: Moment;
}

interface Sprite {
  readonly def: SceneryDef;
  readonly frames: readonly HTMLCanvasElement[];
}

/** Fertig gemalte Ansicht: drei Flächen, dazwischen bewegt sich, was lebt. */
interface Picture {
  readonly behind: HTMLCanvasElement;
  readonly behindTerrain: readonly Sprite[];
  readonly terrain: HTMLCanvasElement;
  readonly before: readonly Sprite[];
  /** Wasser und Abendlicht liegen über allem. */
  readonly light: HTMLCanvasElement;
}

export interface Harbor {
  readonly node: HTMLElement;
  /** So hoch soll das Meer stehen. Beim ersten Mal steht es gleich dort, danach sinkt oder steigt es. */
  show(tide: Tide): void;
  /** Das Haus allein, für einen Spielstand, von dem es noch kein eigenes Bild gibt. */
  portrait(tide: Tide): Promise<HTMLCanvasElement | null>;
  destroy(): void;
}

/**
 * Das Pegelhaus im Abendlicht, gemalt mit denselben Routinen wie das Spiel. Hier läuft kein Spiel: Es ist ein Bild, in dem sich
 * ein paar Dinge bewegen. Gemalt wird im Hintergrund, bis dahin sieht man nur die Farbe der Seite.
 */
export function createHarbor(onTide: (sunk: number) => void): Harbor {
  const screen = el("canvas", "harbor");
  screen.setAttribute("aria-hidden", "true");
  const { landscape } = art;
  if (!landscape) return { node: screen, show: () => {}, portrait: async () => null, destroy: () => {} };
  const { layers, layerAlpha } = landscape;

  const content = loadContent();
  const { map } = content;
  const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const harbor = map.objects.find(({ kind }) => kind === "harbor");
  const houseX = harbor?.kind === "harbor" ? harbor.x + harbor.width / 2 : 0;
  const startY = map.startSurfaceY * TILE_SIZE;
  const scenery = landscape.scenery(map);

  const workers = Array.from(
    { length: Math.min(MAX_WORKERS, Math.max(1, navigator.hardwareConcurrency - 1)) },
    () => new Worker(new URL("../painter.worker.ts", import.meta.url), { type: "module" }),
  );
  const painter = createPainter(landscape, workers);

  const known = new Map<string, Promise<unknown>>();
  /** Jedes Teil wird nur einmal gemalt, auch wenn sich das Fenster ändert. */
  function once<T>(key: string, make: () => Promise<T>): Promise<T> {
    const made = (known.get(key) as Promise<T> | undefined) ?? make();
    known.set(key, made);
    return made;
  }

  const worldOf = createWorld(map, content.tiles);
  const worlds: Partial<Record<Tide, Reef>> = {};
  function worldAt(tide: Tide): Reef {
    return (worlds[tide] ??= describe(tide));
  }
  function describe(tide: Tide): Reef {
    const start = createSoloSession(content, { seed: 0 }).state;
    const state = tide === "high" ? start : opened(start);
    const world = worldOf(state);
    return { state, world, terrain: readTerrain(world, state.water, map.startSurfaceY), moment: { dryness: tide === "low" ? 1 : 0, minuteOfDay: EVENING } };
  }
  function opened(state: GameState): GameState {
    const sluice = map.objects.find(({ kind }) => kind === "sluice");
    if (sluice?.kind !== "sluice") return state;
    const { id, lowersToY } = sluice;
    const lowering = { sluice: id, fromY: state.water.surfaceY, toY: lowersToY, elapsedSeconds: 0, durationSeconds: 1 };
    const progress = { ...state.progress, repairedSluices: [id], openedSluices: [id] };
    return afterLowering(content, worldOf, { ...state, progress, water: { ...state.water, lowering } });
  }

  let view = harborView(window.innerWidth, window.innerHeight, window.devicePixelRatio, houseX, map.startSurfaceY);
  const context = screen.getContext("2d");

  function surface(): { readonly canvas: HTMLCanvasElement; readonly pen: CanvasRenderingContext2D } {
    const canvas = el("canvas");
    canvas.width = view.width;
    canvas.height = view.height;
    const pen = canvas.getContext("2d");
    if (!pen) throw new Error("Dieser Browser kann keine 2D-Grafik zeichnen");
    pen.translate(-view.x, -view.y);
    return { canvas, pen };
  }

  async function paint(tide: Tide): Promise<Picture> {
    const { state, world, terrain, moment } = worldAt(tide);
    const { x, y, width, height } = view;
    const [behind, front, light] = [surface(), surface(), surface()];
    const seaY = state.water.surfaceY * TILE_SIZE;
    const colors = art.atmosphere(moment);

    const shownLayers = layers.filter(({ id }) => layerAlpha(id, moment) > 0);
    const size = BLOCK_TILES * TILE_SIZE;
    const spots: { readonly column: number; readonly row: number }[] = [];
    for (let row = Math.max(0, Math.floor(y / size)); row * size < Math.min(y + height, world.height * TILE_SIZE); row++) {
      for (let column = Math.floor(x / size); column * size < x + width; column++) spots.push({ column, row });
    }
    const isNear = (def: SceneryDef) => {
      const { x: at, y: feet } = placeScenery(def, state.water.surfaceY, 0);
      return (at + 16) * TILE_SIZE > x && (at - 16) * TILE_SIZE < x + width && (feet - 12) * TILE_SIZE < y + height && feet * TILE_SIZE > y;
    };
    const props = scenery.filter((def) => isNear(def) && allHold(state, def.when, null) && isSceneryShown(def, state.water.surfaceY, world));

    const [sky, blocks, sprites] = await Promise.all([
      Promise.all(shownLayers.map(async (def) => ({ def, cut: await once(`layer-${def.id}`, () => painter.layer(def.id)) }))),
      Promise.all(spots.map(async ({ column, row }) => ({ column, row, block: await once(`block-${tide}-${column}-${row}`, () => painter.block(patchAt(terrain, column, row))) }))),
      Promise.all(props.map(async (def): Promise<Sprite> => ({ def, frames: await once(`scenery-${def.id}`, async () => (await painter.scenery(def.id)).map(sheet)) }))),
    ]);

    const putLayer = (pen: CanvasRenderingContext2D, { def, cut }: (typeof sky)[number]) => {
      if (!cut) return;
      const { image } = cut;
      const place = placeLayer({ ...def, offsetY: def.offsetY + cut.y }, image.height, view, seaY, startY, 0);
      if (!place) return;
      const [top, bottom] = [Math.round(place.y), Math.round(place.y + place.height)];
      if (bottom <= top) return;
      const picture = sheet(image);
      const isSky = def.visible !== "belowSea" && hasFullTop(image);
      const from = ((Math.round(place.tileX) % image.width) + image.width) % image.width;
      pen.globalAlpha = layerAlpha(def.id, moment);
      for (let left = x - from; left < x + width; left += image.width) {
        pen.drawImage(picture, 0, Math.round(place.tileY), image.width, bottom - top, left, top, image.width, bottom - top);
        if (!isSky) continue;
        // Höher als die Karte kommt das Spiel nie, dort hören die Ebenen auf. Hier geht der Himmel weiter.
        for (let above = top - DITHER_ROWS; above > y - DITHER_ROWS; above -= DITHER_ROWS) {
          pen.drawImage(picture, 0, 0, image.width, DITHER_ROWS, left, above, image.width, DITHER_ROWS);
        }
      }
      pen.globalAlpha = 1;
    };
    const putObjects = (pen: CanvasRenderingContext2D, place: "behindTerrain" | "behindFigures") => {
      for (const object of map.objects) {
        if (!isPresent(state, object) || landscape?.placeOf(object) !== place) continue;
        const image = art.drawObject(object, conditionOf(state, object));
        if (image) pen.drawImage(sheet(image), Math.round((object.x + 0.5) * TILE_SIZE - image.width / 2), (object.y + 1) * TILE_SIZE - image.height);
      }
    };
    const rows = { behindTerrain: sprites.filter(({ def }) => def.place === "behindTerrain"), before: sprites.filter(({ def }) => def.place !== "behindTerrain") };

    behind.pen.fillStyle = css(colors.sky);
    behind.pen.fillRect(x, y, width, height);
    behind.pen.fillStyle = css(colors.water);
    behind.pen.fillRect(x, seaY, width, Math.max(0, y + height - seaY));
    for (const layer of sky) if (!layer.def.inFront) putLayer(behind.pen, layer);
    for (const side of ["back", "front"] as const) {
      const { pen } = side === "back" ? behind : front;
      for (const { column, row, block } of blocks) {
        const cut = block?.[side];
        if (cut) pen.drawImage(sheet(cut.image), column * size + cut.x, row * size + cut.y);
      }
    }
    for (const sprite of rows.behindTerrain) if (!isAlive(sprite)) putSprite(behind.pen, sprite, state, 0);
    putObjects(behind.pen, "behindTerrain");
    for (const sprite of rows.before) if (!isAlive(sprite)) putSprite(front.pen, sprite, state, 0);
    putObjects(front.pen, "behindFigures");

    light.pen.globalAlpha = colors.waterAlpha;
    light.pen.fillStyle = css(colors.water);
    light.pen.fillRect(x, seaY, width, Math.max(0, y + height - seaY));
    light.pen.globalAlpha = 1;
    for (const layer of sky) if (layer.def.inFront) putLayer(light.pen, layer);

    return { behind: behind.canvas, behindTerrain: rows.behindTerrain.filter(isAlive), terrain: front.canvas, before: rows.before.filter(isAlive), light: light.canvas };
  }

  /** Die Wasserkante, dort wo Meer an Luft grenzt. `surfaceY`: Beim Sinken liegt sie dazwischen. */
  const waves = once("surface", async () => {
    const drawn = await painter.surface();
    return { ...drawn, frames: drawn.frames.map(sheet) };
  });
  function putSurface(pen: CanvasRenderingContext2D, edge: Awaited<typeof waves>, tide: Tide, surfaceY: number, seconds: number): void {
    const { world, state } = worldAt(tide);
    const frame = edge.frames[Math.floor(seconds * edge.framesPerSecond) % edge.frames.length];
    if (!frame) return;
    const area = {
      left: Math.max(0, Math.floor(view.x / TILE_SIZE)),
      right: Math.min(world.width - 1, Math.ceil((view.x + view.width) / TILE_SIZE)),
      top: 0,
      bottom: world.height - 1,
    };
    for (const { left, right, y } of surfaceRuns(area, world, { ...state.water, surfaceY })) {
      for (let x = left * TILE_SIZE; x < right * TILE_SIZE; ) {
        const from = x % frame.width;
        const length = Math.min(frame.width - from, right * TILE_SIZE - x);
        pen.drawImage(frame, from, 0, length, frame.height, x, Math.round(y * TILE_SIZE) - edge.line, length, frame.height);
        x += length;
      }
    }
  }

  function draw(pen: CanvasRenderingContext2D, tide: Tide, picture: Picture, seconds: number): void {
    const { state } = worldAt(tide);
    pen.drawImage(picture.behind, view.x, view.y);
    for (const sprite of picture.behindTerrain) putSprite(pen, sprite, state, seconds);
    pen.drawImage(picture.terrain, view.x, view.y);
    for (const sprite of picture.before) putSprite(pen, sprite, state, seconds);
    pen.drawImage(picture.light, view.x, view.y);
  }

  const pictures: Partial<Record<Tide, Picture>> = {};
  let edge: Awaited<typeof waves> | null = null;
  let wanted: Tide | null = null;
  /** 0: das Meer steht hoch, 1: es ist gesunken. */
  let sunk: number | null = null;
  let round = 0;
  let frame = 0;
  let drawnAt = -Infinity;
  let last = performance.now();
  let isGone = false;

  async function prepare(tide: Tide): Promise<void> {
    if (pictures[tide]) return;
    const asked = round;
    const [picture, foam] = await Promise.all([once(`picture-${tide}-${round}`, () => paint(tide)), waves]);
    if (isGone || asked !== round) return;
    pictures[tide] = picture;
    edge = foam;
    drawnAt = -Infinity;
  }

  async function portrait(tide: Tide): Promise<HTMLCanvasElement | null> {
    const asked = round;
    await prepare(tide);
    if (isGone) return null;
    // Hat sich inzwischen das Fenster geändert, ist das Gemalte hinfällig, und es geht von vorn los.
    if (asked !== round) return portrait(tide);
    const picture = pictures[tide];
    if (!picture) return null;
    const small = el("canvas");
    Object.assign(small, PORTRAIT);
    const pen = small.getContext("2d");
    pen?.translate(PORTRAIT.width / 2 - houseX * TILE_SIZE, 0);
    if (pen) draw(pen, tide, picture, 0);
    return small;
  }

  const update = (now: number) => {
    frame = requestAnimationFrame(update);
    const passed = now - last;
    last = now;
    if (!context || !edge || !wanted || !pictures[wanted]) return;
    const goal = wanted === "low" ? 1 : 0;
    const isMoving = sunk !== null && sunk !== goal && pictures.high !== undefined && pictures.low !== undefined;
    if (!isMoving && now - drawnAt < (isStill ? Infinity : FRAME_MS)) return;
    if (!isMoving || isStill) sunk = goal;
    else sunk = goal > (sunk ?? goal) ? Math.min(goal, (sunk ?? 0) + passed / SINK_MS) : Math.max(goal, (sunk ?? 1) - passed / SINK_MS);
    drawnAt = now;
    onTide(eased(sunk));
    const seconds = isStill ? 0 : now / 1000;
    const { high, low } = pictures;
    context.setTransform(1, 0, 0, 1, -view.x, -view.y);
    if (sunk === 0 && high) {
      draw(context, "high", high, seconds);
      putSurface(context, edge, "high", worldAt("high").state.water.surfaceY, seconds);
    } else if (sunk === 1 && low) {
      draw(context, "low", low, seconds);
      putSurface(context, edge, "low", worldAt("low").state.water.surfaceY, seconds);
    } else if (high && low) {
      // Unter der Wasserlinie die Welt von vorher, darüber die danach. Der Himmel blendet, sonst liefe eine Kante hindurch.
      const [from, to] = [worldAt("high").state.water.surfaceY, worldAt("low").state.water.surfaceY];
      const surfaceY = from + (to - from) * eased(sunk);
      const seaY = Math.round(surfaceY * TILE_SIZE);
      const before = (mixed ??= surface());
      draw(before.pen, "high", high, seconds);
      draw(context, "low", low, seconds);
      const [above, below] = [Math.round(from * TILE_SIZE) - view.y, seaY - view.y];
      const fade = Math.round(SKY_FADE * Math.min(1, sunk * 8));
      for (let row = 0; row < above; row += row < above - fade ? above - fade : DITHER_ROWS) {
        const rows = row < above - fade ? above - fade : Math.min(DITHER_ROWS, above - row);
        context.globalAlpha = (1 - eased(sunk)) * (row < above - fade ? 1 : (above - row) / fade);
        context.drawImage(before.canvas, 0, row, view.width, rows, view.x, view.y + row, view.width, rows);
      }
      context.globalAlpha = 1;
      if (below < view.height) context.drawImage(before.canvas, 0, below, view.width, view.height - below, view.x, seaY, view.width, view.height - below);
      putSurface(context, edge, "high", surfaceY, seconds);
    }
    screen.classList.add("ready");
  };
  /** Zwischenbild beim Sinken. */
  let mixed: ReturnType<typeof surface> | null = null;

  function fit(): void {
    round++;
    view = harborView(window.innerWidth, window.innerHeight, window.devicePixelRatio, houseX, map.startSurfaceY);
    delete pictures.high;
    delete pictures.low;
    mixed = null;
    screen.width = view.width;
    screen.height = view.height;
    screen.style.width = `${view.width * view.pixel}px`;
    screen.style.height = `${view.height * view.pixel}px`;
    screen.classList.remove("ready");
    for (const key of known.keys()) if (key.startsWith("picture-")) known.delete(key);
    if (wanted) void prepare(wanted).catch(reportMissing);
  }
  fit();
  window.addEventListener("resize", fit);
  frame = requestAnimationFrame(update);

  return {
    node: screen,
    show(tide) {
      wanted = tide;
      void prepare(tide).catch(reportMissing);
    },
    portrait: (tide) =>
      portrait(tide).catch((error: unknown) => {
        reportMissing(error);
        return null;
      }),
    destroy() {
      isGone = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", fit);
      for (const worker of workers) worker.terminate();
    },
  };
}

const sheet = (image: PixelImage) => pixelArt(image, 1);
/** Himmel und Abendrot füllen die ganze oberste Zeile, Sonne und Nebel nicht. */
const hasFullTop = ({ width, data }: PixelImage) => Array.from({ length: width }, (_, x) => data[x * 4 + 3] ?? 0).every((alpha) => alpha > 0);
const conditionOf = ({ progress }: GameState, { id }: MapObject): ObjectCondition => (progress.openedSluices.includes(id) ? "opened" : "default");
const isAlive = ({ def, frames }: Sprite) => frames.length > 1 || def.sway !== undefined;

function putSprite(pen: CanvasRenderingContext2D, { def, frames }: Sprite, { water }: GameState, seconds: number): void {
  const frame = frames[Math.floor(seconds * (def.framesPerSecond ?? 0)) % frames.length];
  if (!frame) return;
  const { x, y } = placeScenery(def, water.surfaceY, seconds);
  pen.drawImage(frame, Math.round(x * TILE_SIZE - frame.width / 2), Math.round(y * TILE_SIZE - frame.height));
}

const css = (color: number) => `#${color.toString(16).padStart(6, "0")}`;

/** Ohne Bild bleibt der Startbildschirm trotzdem benutzbar. */
const reportMissing = (error: unknown) => console.error("Das Bild vom Hafen fehlt", error);
