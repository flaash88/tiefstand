import { MAP_SIGN_KINDS, MAX_MAP_SIGN_TEXT, type GameHandle, type MapSign, type MapSignKind, type TilePos, type Vec2 } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import type { Calm } from "./calm";
import type { Chalk } from "./chalk";
import { createChartHand, type Deed } from "./chartHand";
import { createRegions, type Region } from "./bearing";
import { INK_BLOCK, inkBlock, noiseAt, SEA_LINE, waveAt } from "./chartInk";
import { paintBoat, paintHouse, paintMark, paintPaper, paintSign, pictureOf, pictureSize } from "./chartPictures";
import { dryRows, drawnArea, FIRST_ZOOM, goalText, keepNear, levelLines, marksOf, nextZoom, onSheet, originOf, placeWords, seaAt, signAt, startAt, startZoom, tileAt, zoomAt, type Frame, type Run, type Wording } from "./chartView";
import type { Compass } from "./compass";
import { button, dropFocus, el, keepConfirmKeys, keepFocusIn, onTap, setText } from "./dom";
import { wholePixels } from "./lettering";
import { createWheel } from "./mouse";
import type { Box } from "./place";
import { createQuestChoice } from "./quests";
import type { Waterline } from "../core/waterline";
import { clockText, levelAt, metersText, ownPlayer } from "./views";

const LEVELS_KEY = "tiefstand.karte.pegel";
/** So groß ist ein Bildpunkt der Karte, in CSS-Bildpunkten. Er rastet auf ganze Bildpunkte des Geräts ein. */
const DOT = 2;
/** So schnell schieben Tasten das Blatt, in Bildpunkten der Karte pro Sekunde. */
const PAN = 320;
/** So weit neben einem Zeichen trifft man es noch, in Bildpunkten der Karte. */
const SIGN_REACH = 11;
/** So lange darf Tinte je Bild brauchen. Der Rest kommt im nächsten, das sieht aus wie Zeichnen. */
const INK_MS = 7;
/** So lange zieht Neues ein. */
const FADE_MS = 650;
const NOTE_MS = 3500;
/** So lange darf es dauern, bis ein umgesetztes Zeichen auch in der Welt dort steht. Danach gilt, was sie sagt. */
const LANDING_MS = 1000;
const MAX_FRAME_SECONDS = 0.05;

/** So viele Felder vor dem Pegelhaus liegt das Boot. */
const BOAT_AT = 8;
/** So weit reicht der Name der Karte herunter, in Bildpunkten der Karte. */
const TITLE_BOTTOM = 48;

/** Abstand der hellen Striche, wo das Meer weichen wird, in Bildpunkten der Karte. */
const HATCH = 6;

const SEA = `rgb(${SEA_LINE.join(" ")})`;
const PEN = "#c9700f";
const CHALK = "#fffaf0";

const WAYS: Readonly<Record<string, Vec2>> = {
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
};
/** Tasten der Figur und der anderen Fenster. Auf der Karte tun sie nichts. */
const RESTING = /^(?:Key[A-Z]|Digit\d|Numpad\d|Shift(?:Left|Right)|Space)$/;

export interface ChartWindow {
  readonly node: HTMLElement;
  isOpen(): boolean;
  toggle(): void;
  close(): void;
  /** Mehr Zeichen nimmt die Karte nicht an. */
  refuse(): void;
  /** Einmal pro Bild. */
  update(): void;
  /** Liefert, ob die Karte die Taste genommen hat. */
  handleKey(event: KeyboardEvent): boolean;
  destroy(): void;
}

interface Inked {
  readonly canvas: HTMLCanvasElement;
  readonly open: Uint8Array;
  readonly mark: string;
  /** Seit wann dieses Bild steht. Neues zieht langsam ein, über dem, was vorher da war. */
  readonly since: number;
  readonly before: HTMLCanvasElement | null;
}
interface Layer {
  readonly zoom: Frame["zoom"];
  readonly blocks: Map<string, Inked>;
}

/** Block mit allem, wovon sein Bild abhängt. `known` ist der Teil davon, den jemand gesehen haben muss. */
interface Plan {
  readonly key: string;
  readonly column: number;
  readonly row: number;
  readonly mark: string;
  readonly known: string;
}

/**
 * Die Karte füllt den Bildschirm. Allein steht das Spiel solange still, im Koop läuft es weiter.
 * Gezeichnet ist nur, was jemand gesehen hat, und benannt nur, was man selbst weiß.
 */
export function createChart(game: GameHandle, calm: Pick<Calm, "isOn">, compass: Compass, chalk: Chalk, onToggle: (isOpen: boolean) => void): ChartWindow {
  const { content, localPlayer } = game;
  const home = content.map.objects.find((object) => object.kind === "harbor");
  const regionOf = createRegions(game);
  const listeners = new AbortController();
  const { signal } = listeners;

  /* ---- Aufbau ---- */

  const canvas = el("canvas", "pixels");
  canvas.setAttribute("aria-hidden", "true");
  const paper = document.createElement("canvas");
  const names: Readonly<Record<string, string>> = texts.chart.names;
  const when = el("p", "chart-when");
  const labels = el("div", "chart-labels");
  const input = el("input");
  input.type = "text";
  input.maxLength = MAX_MAP_SIGN_TEXT;
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", texts.chart.word);
  const word = el("div", "chart-word framed hidden", el("strong", "", texts.chart.word), input, el("small", "", el("kbd", "", "Enter"), texts.chart.wordDone));
  const note = el("p", "chart-note framed hidden");
  note.setAttribute("role", "status");
  const sheet = el("div", "sheet", canvas, el("h2", "chart-title", names[content.map.id] ?? content.map.name), when, labels, word, note);
  const desk = el("div", "chart-desk", sheet);

  const choice = createQuestChoice(game, compass);
  const signs = MAP_SIGN_KINDS.map((id, index) => {
    const picture = el("canvas", "pixels");
    paintSign(picture, id);
    const node = button("sign-choice", texts.chart.kinds[id], el("kbd", "", String(index + 1)), picture);
    onTap(node, () => choose(id));
    return { id, node };
  });
  const levels = el("div", "chart-levels");
  const levelSwitch = button("levels-switch", texts.chart.levels, texts.chart.levels, el("kbd", "", texts.chart.levelsKey));
  onTap(levelSwitch, () => showLevels(!areLevelsShown));
  const chalkSwitch = button("levels-switch", texts.chalk.name, texts.chalk.name, el("kbd", "", texts.chalk.key));
  onTap(chalkSwitch, wipe);
  const chalkLevel = el("div", "chart-levels");
  const chalkPart = el("div", "chart-chalk", chalkSwitch, chalkLevel);
  const rail = el(
    "aside",
    "chart-rail framed",
    el("h3", "", texts.chart.compass),
    el("div", "chart-quests", choice.node),
    el("h3", "", texts.chart.signs),
    el("div", "sign-choices", ...signs.map(({ node }) => node)),
    levelSwitch,
    levels,
    chalkPart,
  );
  const closeLabel = el("span", "", texts.chart.keys.close);
  const closeButton = button("chart-close", texts.chart.keys.close, el("kbd", "", texts.bag.closeKey), closeLabel);
  // Esc legt erst weg, was in der Hand ist. Der Knopf daneben sagt und tut dasselbe.
  onTap(closeButton, () => {
    if (!hand.putAway()) close();
    isDirty = true;
  });
  const hints = el("div", "");
  const foot = el("footer", "chart-foot", hints, closeButton);
  const node = el("section", "chart hidden", desk, rail, foot);
  node.setAttribute("role", "dialog");
  node.setAttribute("aria-label", texts.chart.open);
  keepConfirmKeys(node);

  /* ---- Zustand ---- */

  let isShown = false;
  let frame: Frame = { center: { x: 0, y: 0 }, zoom: FIRST_ZOOM, width: 1, height: 1 };
  /** CSS-Bildpunkte je Bildpunkt der Karte. */
  let dot = DOT;
  let isDirty = true;
  let areLevelsShown = readLevels();
  /** Zuletzt mit Tasten bedient. Dann steht in der Mitte ein Kreuz, dort landet das Zeichen. */
  let byKeys = false;
  let hover: Vec2 | null = null;
  const hand = createChartHand((at) => signAt(signsNow(), frame, at, SIGN_REACH));
  let drag: { readonly id: number; readonly center: Vec2 } | null = null;
  /** Eben umgesetzt. Bis die Welt es weiß, steht das Zeichen schon am neuen Platz. */
  let landed: { readonly from: TilePos; readonly to: TilePos; readonly until: number } | null = null;
  const held = new Set<string>();
  /** Hier soll gleich ein Wort stehen. Im Koop dauert es einen Moment, bis das Zeichen da ist. */
  let wanted: TilePos | null = null;
  let naming: MapSign | null = null;
  let noteUntil = 0;
  let last = 0;

  /** Jemand hat selbst näher oder weiter gestellt. Dann bleibt es dabei. */
  let isOwnZoom = false;
  let layer: Layer = { zoom: FIRST_ZOOM, blocks: new Map() };
  /** Das Bild im vorigen Maßstab, bis das neue fertig ist. */
  let stale: Layer | null = null;
  let plans: readonly Plan[] = [];
  let plannedFor: readonly unknown[] = [];
  let area: Box | null = null;
  /** So sah jeder Block aus, als ihn zuletzt jemand auf der Karte hatte. Nur was neu ist, zieht langsam ein. */
  const known = new Map<string, string>();
  let drawnFor: readonly unknown[] = [];

  const count = countChanges();
  const words = new Map<string, { readonly node: HTMLElement; readonly width: number; readonly height: number }>();

  function showLevels(next: boolean): void {
    areLevelsShown = next;
    try {
      localStorage.setItem(LEVELS_KEY, next ? "an" : "aus");
    } catch {}
    isDirty = true;
  }
  function wipe(): void {
    chalk.toggle();
    isDirty = true;
  }
  function choose(id: MapSignKind): void {
    finishWord(true);
    hand.take(id);
    isDirty = true;
  }

  const useKeys = (next: boolean) => {
    if (byKeys === next) return;
    byKeys = next;
    node.dataset.hand = next ? "keys" : "mouse";
    isDirty = true;
  };
  node.dataset.hand = "mouse";

  const figure = (): Vec2 => ownPlayer(game).position;
  const signsNow = () => game.state.chart?.signs ?? [];
  const isInWorld = ({ x, y }: TilePos) => x >= (game.world.left ?? 0) && y >= (game.world.top ?? 0) && x < game.world.width && y < game.world.height;

  /* ---- Öffnen, Schließen, Größe ---- */

  /** Misst das Blatt. Nur beim Öffnen und wenn sich das Fenster ändert. */
  const measure = () => {
    dot = wholePixels(DOT, window.devicePixelRatio);
    const width = Math.max(200, Math.floor(desk.clientWidth / dot));
    const height = Math.max(150, Math.floor(desk.clientHeight / dot));
    if (width !== frame.width || height !== frame.height || paper.width !== width) {
      frame = { ...frame, width, height };
      paintPaper(paper, width, height);
      canvas.width = width;
      canvas.height = height;
    }
    sheet.style.width = canvas.style.width = `${width * dot}px`;
    sheet.style.height = canvas.style.height = `${height * dot}px`;
    isDirty = true;
  };
  function open(): void {
    if (isShown) return;
    // Erst melden, dann anhalten: Sonst hielte das Pausenmenü die Pause für seine eigene.
    isShown = true;
    onToggle(true);
    game.setPaused(true);
    node.classList.remove("hidden");
    plannedFor = [];
    replan();
    measure();
    const start = isOwnZoom ? frame.zoom : startZoom(area, frame);
    if (start !== frame.zoom) layer = { zoom: start, blocks: new Map() };
    const next = { ...frame, zoom: start };
    frame = { ...next, center: startAt(area, figure(), next) };
    last = performance.now();
    hover = null;
    isDirty = true;
  }
  function close(): void {
    if (!isShown) return;
    finishWord(true);
    wanted = null;
    drag = landed = null;
    hand.putAway();
    held.clear();
    node.classList.add("hidden");
    note.classList.add("hidden");
    dropFocus();
    game.setPaused(false);
    isShown = false;
    stale = null;
    onToggle(false);
  }
  window.addEventListener("resize", () => isShown && measure(), { signal });

  const goTo = (center: Vec2) => {
    frame = { ...frame, center: keepNear(center, area, figure()) };
    isDirty = true;
  };
  const zoom = (direction: 1 | -1, at: Vec2 = { x: frame.width / 2, y: frame.height / 2 }) => {
    const next = nextZoom(frame.zoom, direction);
    if (next === frame.zoom) return;
    isOwnZoom = true;
    if (layer.blocks.size > 0) stale = layer;
    layer = { zoom: next, blocks: new Map() };
    frame = zoomAt(frame, next, at);
    goTo(frame.center);
  };

  /* ---- Zeichen ---- */

  const centerOf = (): Vec2 => ({ x: frame.width / 2, y: frame.height / 2 });
  /** Worauf man gerade zeigt: mit der Maus, sonst das Kreuz in der Mitte. */
  const aimed = () => (byKeys ? centerOf() : hover);
  const signOn = (at: TilePos) => signsNow().find((sign) => isSameTile(sign, at));
  /** Wohin ein gezogenes Zeichen käme. `null`, wo es nicht hinkann. */
  const landing = (sign: MapSign, by: Vec2): TilePos | null => {
    const { x, y } = onSheet(frame, { x: sign.x + 0.5, y: sign.y + 0.5 });
    const tile = tileAt(frame, { x: x + by.x, y: y + by.y });
    const other = signOn(tile);
    return isInWorld(tile) && (!other || isSameTile(other, sign)) ? tile : null;
  };
  const act = (deed: Deed | null) => {
    isDirty = true;
    if (!deed) return;
    if (deed.does === "name") return startWord(deed.sign);
    if (deed.does === "set") {
      const tile = tileAt(frame, deed.at);
      if (!isInWorld(tile)) return;
      // Wer gleich noch eines setzt, will dazwischen nichts tippen.
      wanted = deed.isMore ? null : tile;
      game.dispatch({ type: "setMapSign", at: tile, kind: deed.kind, text: signOn(tile)?.text ?? "" });
      return;
    }
    const { sign } = deed;
    const from = { x: sign.x, y: sign.y };
    const to = deed.does === "move" ? landing(sign, deed.by) : null;
    // Hat der andere das Zeichen inzwischen gelöscht, kommt es nicht zurück.
    if (deed.does === "move" && (!to || isSameTile(to, from) || !signOn(from))) return;
    game.dispatch({ type: "removeMapSign", at: from });
    if (!to) return;
    game.dispatch({ type: "setMapSign", at: to, kind: sign.kind, text: sign.text });
    landed = { from, to, until: performance.now() + LANDING_MS };
  };
  function startWord(sign: MapSign): void {
    finishWord(true);
    wanted = null;
    naming = sign;
    input.value = sign.text;
    word.classList.remove("hidden");
    isDirty = true;
    held.clear();
    input.focus({ preventScroll: true });
    input.select();
  }
  function finishWord(isKept: boolean): void {
    if (!naming) return;
    const { x, y, text } = naming;
    const now = signsNow().find((sign) => isSameTile(sign, { x, y }));
    naming = null;
    word.classList.add("hidden");
    input.blur();
    isDirty = true;
    const next = input.value.trim();
    // Hat der andere das Zeichen inzwischen gelöscht, kommt es nicht zurück.
    if (isKept && now && next !== text) game.dispatch({ type: "setMapSign", at: { x, y }, kind: now.kind, text: next });
  }
  input.addEventListener("keydown", (event) => {
    // Was hier getippt wird, ist Text und steuert nichts.
    event.stopPropagation();
    if (event.isComposing) return;
    if (event.key === "Enter" || event.key === "Escape") finishWord(event.key === "Enter");
    else if (event.key !== "Tab") return;
    event.preventDefault();
  });

  /* ---- Maus ---- */

  const pointOf = ({ clientX, clientY }: MouseEvent): Vec2 => {
    const { left, top } = canvas.getBoundingClientRect();
    return { x: (clientX - left) / dot, y: (clientY - top) / dot };
  };
  canvas.addEventListener("pointerdown", (event) => {
    // Sonst verlöre das Feld den Fokus, bevor das Wort steht.
    event.preventDefault();
    useKeys(false);
    if (naming) return finishWord(true);
    if (event.button === 2) return act(hand.rightClick(pointOf(event)));
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    hand.press({ x: event.clientX, y: event.clientY }, pointOf(event));
    drag = { id: event.pointerId, center: frame.center };
  });
  canvas.addEventListener("pointermove", (event) => {
    const at = pointOf(event);
    if (hover?.x !== at.x || hover.y !== at.y) useKeys(false);
    hover = at;
    isDirty = true;
    if (drag?.id !== event.pointerId) return;
    const way = hand.drag({ x: event.clientX, y: event.clientY }, at);
    if (way) goTo({ x: drag.center.x - way.x / dot / frame.zoom, y: drag.center.y - way.y / dot / frame.zoom });
  });
  canvas.addEventListener("pointerup", (event) => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    act(hand.release(pointOf(event), event.shiftKey));
  });
  canvas.addEventListener("pointercancel", () => {
    drag = null;
    hand.drop();
    isDirty = true;
  });
  canvas.addEventListener("pointerleave", () => {
    hover = null;
    isDirty = true;
  });
  const wheel = createWheel(() => performance.now());
  canvas.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || naming || drag) return;
      const direction = wheel(event);
      if (direction !== 0) zoom(direction > 0 ? -1 : 1, pointOf(event));
    },
    { passive: true },
  );
  window.addEventListener("keyup", ({ code }) => held.delete(code), { signal });
  window.addEventListener("blur", () => held.clear(), { signal });

  /* ---- Tinte ---- */

  /** Welche Blöcke es gibt und wovon jeder abhängt. Rechnet nur, wenn sich etwas geändert hat. */
  function replan(): void {
    const { state } = game;
    const seen = state.chart?.seen ?? {};
    const surface = Math.round(state.water.surfaceY * frame.zoom);
    const ground = [seen, count.of("tiles", state.tileChanges), count.of("pools", state.water.pools), surface];
    if (ground.length === plannedFor.length && ground.every((part, i) => part === plannedFor[i])) return;
    if (seen !== plannedFor[0]) area = drawnArea({ seen }, (x, y) => game.world.isSeen?.(x, y) ?? false);
    plannedFor = ground;
    const wantedBlocks = new Map<string, Plan>();
    for (const key of Object.keys(seen)) {
      const [column = 0, row = 0] = key.split(",").map(Number);
      // Die Tinte läuft ein Stück über den Block hinaus, darum gehören die Nachbarn dazu.
      for (let y = row - 1; y <= row + 1; y++) {
        for (let x = column - 1; x <= column + 1; x++) {
          const at = `${x},${y}`;
          if (wantedBlocks.has(at)) continue;
          let around = "";
          for (let j = y - 1; j <= y + 1; j++) for (let i = x - 1; i <= x + 1; i++) around += `${seen[`${i},${j}`] ?? "-"};`;
          wantedBlocks.set(at, { key: at, column: x, row: y, known: around, mark: `${ground.slice(1).join(" ")} ${around}` });
        }
      }
    }
    plans = [...wantedBlocks.values()];
    isDirty = true;
  }

  const isVisible = ({ column, row }: Plan) => {
    const { x, y } = onSheet(frame, { x: column * INK_BLOCK, y: row * INK_BLOCK });
    const size = INK_BLOCK * frame.zoom;
    return x < frame.width && y < frame.height && x + size > 0 && y + size > 0;
  };
  /** Zeichnet, was fehlt oder sich geändert hat, von der Mitte nach außen und nie länger als `INK_MS`. */
  const ink = (now: number) => {
    const middle = { x: frame.center.x / INK_BLOCK - 0.5, y: frame.center.y / INK_BLOCK - 0.5 };
    const gap = ({ column, row }: Plan) => Math.hypot(column - middle.x, row - middle.y);
    const missing = plans.filter((plan) => layer.blocks.get(plan.key)?.mark !== plan.mark && isVisible(plan)).toSorted((a, b) => gap(a) - gap(b));
    const terrain = { world: game.world, tiles: content.tiles, surfaceY: game.state.water.surfaceY };
    let done = 0;
    for (const { key, column, row, mark, known: around } of missing) {
      if (done > 0 && performance.now() - now > INK_MS) break;
      done++;
      const { size, data, open: free } = inkBlock(terrain, column, row, frame.zoom);
      const picture = document.createElement("canvas");
      picture.width = picture.height = size;
      picture.getContext("2d")?.putImageData(new ImageData(data, size, size), 0, 0);
      const isNew = known.get(key) !== around && !calm.isOn();
      known.set(key, around);
      layer.blocks.set(key, { canvas: picture, open: free, mark, since: isNew ? now : -Infinity, before: isNew ? (layer.blocks.get(key)?.canvas ?? null) : null });
    }
    if (done === missing.length) stale = null;
    if (done > 0) isDirty = true;
  };

  /* ---- Zeichnen ---- */

  const context = canvas.getContext("2d");
  /** Hat dort jemand offenen Raum gesehen? In Bildpunkten der Welt. */
  const isOpenAt = (px: number, py: number) => {
    const size = INK_BLOCK * frame.zoom;
    const [column, row] = [Math.floor(px / size), Math.floor(py / size)];
    const block = layer.blocks.get(`${column},${row}`);
    return block?.open[(py - row * size) * size + px - column * size] === 1;
  };
  const origin = () => originOf(frame);

  function drawBlocks(target: CanvasRenderingContext2D, now: number): void {
    const from = origin();
    const size = INK_BLOCK * frame.zoom;
    for (const plan of plans) {
      if (!isVisible(plan)) continue;
      const [x, y] = [from.x + plan.column * size, from.y + plan.row * size];
      const block = layer.blocks.get(plan.key);
      if (!block) {
        const older = stale?.blocks.get(plan.key);
        if (older) target.drawImage(older.canvas, x, y, size, size);
        continue;
      }
      const part = Math.min(1, (now - block.since) / FADE_MS);
      if (part < 1) {
        if (block.before) target.drawImage(block.before, x, y);
        target.globalAlpha = part;
        isDirty = true;
      }
      target.drawImage(block.canvas, x, y);
      target.globalAlpha = 1;
    }
  }

  /** Eine Wasserlinie über alles, was dort offen und gesehen ist. Liefert, wo ein Wort darüber Platz hat. */
  function drawLevel(target: CanvasRenderingContext2D, surfaceY: number, isNow: boolean): Vec2 | null {
    const from = origin();
    const level = Math.round(surfaceY * frame.zoom);
    if (from.y + level < 0 || from.y + level >= frame.height) return null;
    const isSea = isNow ? seaAt(game) : () => true;
    let free = 0;
    let place: Vec2 | null = null;
    for (let x = 0; x < frame.width; x++) {
      const px = x - from.x;
      const py = level + waveAt(px);
      const isFree = isOpenAt(px, py) && isSea((px + 0.5) / frame.zoom);
      free = isFree && isOpenAt(px, py - 9) ? free + 1 : 0;
      if (free === 28 && !place) place = { x: x - 27, y: from.y + level };
      if (!isFree) continue;
      if (isNow) {
        target.fillStyle = SEA;
        target.fillRect(x, from.y + py, 1, 2);
        if (((px % 23) + 23) % 23 < 13) {
          target.fillStyle = "rgb(240 244 226 / 0.8)";
          target.fillRect(x, from.y + py + 3, 1, 1);
        }
      } else if (((px % 9) + 9) % 9 < 6) {
        target.fillStyle = "#26686f";
        target.fillRect(x, from.y + py, 1, 1);
      }
    }
    return place;
  }

  /** Je Block einmal gemalt: Punkt für Punkt in jedem Bild wäre auf großen Bildschirmen zu teuer. */
  const hatched = { line: null as Waterline | null, dry: new Map() as ReturnType<typeof dryRows>, blocks: new Map<string, { readonly open: Uint8Array; readonly canvas: HTMLCanvasElement }>() };
  function hatchOf(key: string, runs: readonly Run[], rooms: Uint8Array): HTMLCanvasElement {
    const ready = hatched.blocks.get(key);
    if (ready?.open === rooms) return ready.canvas;
    const { zoom: scale } = frame;
    const size = INK_BLOCK * scale;
    const [column = 0, row = 0] = key.split(",").map(Number);
    const picture = el("canvas");
    picture.width = picture.height = size;
    const pen = picture.getContext("2d");
    if (pen) pen.fillStyle = "rgb(246 240 220 / 0.5)";
    for (const { left, right, y } of runs) {
      const [start, end, top] = [(left - column * INK_BLOCK) * scale, (right - column * INK_BLOCK) * scale, (y - row * INK_BLOCK) * scale];
      for (let py = top; py < top + scale; py++) {
        for (let px = start; px < end; px++) {
          // Schräg wie die Schraffur im Fels, nur in die andere Richtung, und über die Blöcke hinweg durchgehend.
          const slant = (column - row) * size + px - py;
          if (slant % HATCH === 0 && rooms[py * size + px] === 1) pen?.fillRect(px, py, 1, 1);
        }
      }
    }
    hatched.blocks.set(key, { open: rooms, canvas: picture });
    return picture;
  }
  /** Eddas Strich: Was danach trocken liegt, ist hell gestrichelt, die Linie selbst ist Kreide. Liefert, wo ein Wort darüber Platz hat. */
  function drawChalk(target: CanvasRenderingContext2D, line: Waterline): Vec2 | null {
    if (line !== hatched.line) {
      hatched.line = line;
      hatched.dry = dryRows(game.state.chart?.seen ?? {}, line.dries);
      hatched.blocks.clear();
    }
    const from = origin();
    const { zoom: scale } = frame;
    for (const plan of plans) {
      const runs = hatched.dry.get(plan.key);
      const block = layer.blocks.get(plan.key);
      if (runs && block && isVisible(plan)) target.drawImage(hatchOf(plan.key, runs, block.open), from.x + plan.column * INK_BLOCK * scale, from.y + plan.row * INK_BLOCK * scale);
    }
    let place: Vec2 | null = null;
    let longest = 0;
    for (const { left, right, y } of line.marks) {
      const top = from.y + y * scale;
      const [start, end] = [Math.max(left * scale, -from.x), Math.min(right * scale, frame.width - from.x)];
      if (top < 0 || top >= frame.height || end <= start) continue;
      if (end - start > longest) {
        longest = end - start;
        place = { x: from.x + start, y: top };
      }
      for (let px = start; px < end; px++) {
        if (((px % 12) + 12) % 12 > 8) continue;
        const row = top + Math.round((noiseAt(px, y * 7, 14) - 0.5) * 2);
        target.fillStyle = "rgb(31 45 54 / 0.7)";
        target.fillRect(from.x + px, row + 2, 1, 1);
        target.fillStyle = CHALK;
        target.fillRect(from.x + px, row, 1, 2);
      }
    }
    return place;
  }

  /** Mit dem Stift umkreist, anderthalbmal herum. */
  function drawRegion(target: CanvasRenderingContext2D, { x, y, reachX, reachY }: Region): Box {
    const middle = onSheet(frame, { x, y });
    const [rx, ry] = [reachX * frame.zoom, reachY * frame.zoom];
    target.fillStyle = PEN;
    const step = 1 / Math.max(rx, ry);
    for (const [turn, from, to] of [[0, 0, Math.PI * 2.12], [1, 0.5, Math.PI * 1.35]] as const) {
      for (let angle = from; angle < to; angle += step) {
        const wide = 1 + angle * 0.012 + (noiseAt(angle * 40, turn * 50, 12) - 0.5) * 0.1 + turn * 0.05;
        target.fillRect(Math.round(middle.x + Math.cos(angle - 1.2) * rx * wide), Math.round(middle.y + Math.sin(angle - 1.2) * ry * wide), 2, 2);
      }
    }
    return { left: middle.x - rx, right: middle.x + rx, top: middle.y - ry, bottom: middle.y + ry };
  }

  /** Der Pegel am linken Rand, ein Strich je Meter. Liefert, wo Zahlen hingehören. */
  function drawStaff(target: CanvasRenderingContext2D): readonly { readonly text: string; readonly y: number; readonly isSea: boolean }[] {
    const { world } = game;
    const { surfaceY } = game.state.water;
    const [top, bottom] = [TITLE_BOTTOM + 8, frame.height - 14];
    const sea = onSheet(frame, { x: 0, y: surfaceY }).y;
    const found: { text: string; y: number; isSea: boolean }[] = [];
    target.fillStyle = "rgb(70 128 134 / 0.75)";
    const after = chalk.line();
    const isNearChalk = (y: number) => after !== null && Math.abs(y - onSheet(frame, { x: 0, y: after.surfaceY }).y) <= 9;
    const floor = Math.min(bottom, onSheet(frame, { x: 0, y: world.height }).y);
    if (floor > Math.max(top, sea)) target.fillRect(4, Math.max(top, sea), 5, floor - Math.max(top, sea));
    for (let row = world.height; row >= (world.top ?? 0); row--) {
      const meters = levelAt(game.content, row);
      const y = onSheet(frame, { x: 0, y: row }).y;
      if (y < top || y > bottom) continue;
      const isTen = meters % 10 === 0;
      if (frame.zoom < 4 && meters % 5 !== 0) continue;
      target.fillStyle = isTen ? "rgb(31 45 54 / 0.9)" : "rgb(31 45 54 / 0.45)";
      target.fillRect(10, y, isTen ? 12 : meters % 5 === 0 ? 8 : 5, 1);
      if (isTen && Math.abs(y - sea) > 9 && !isNearChalk(y)) found.push({ text: texts.chart.meters.replace("{meters}", String(meters)), y, isSea: false });
    }
    if (sea >= top && sea <= bottom) {
      target.fillStyle = SEA;
      target.fillRect(3, Math.round(sea), 26, 2);
      found.push({ text: texts.chart.sea, y: Math.round(sea) + 1, isSea: true });
    }
    const later = after && Math.round(onSheet(frame, { x: 0, y: after.surfaceY }).y);
    if (later !== null && later >= top && later <= bottom && later - sea > 9) {
      target.fillStyle = SEA;
      target.fillRect(3, later, 26, 3);
      target.fillStyle = CHALK;
      target.fillRect(4, later + 1, 24, 1);
      found.push({ text: texts.chalk.after, y: later + 2, isSea: true });
    }
    return found;
  }

  /* ---- Wörter ---- */

  const usedWords = new Set<string>();
  /** Jedes Wort ist echter Text. Gemessen wird nur, wenn es neu ist. */
  const wordFor = (id: string, text: string, className: string) => {
    const name = `${id}|${className}|${text}`;
    usedWords.add(name);
    const existing = words.get(name);
    if (existing) return existing;
    const target = el("span", className, text);
    labels.append(target);
    const entry = { node: target, width: target.offsetWidth / dot, height: target.offsetHeight / dot };
    words.set(name, entry);
    return entry;
  };
  const putWord = (target: HTMLElement, { x, y }: Vec2) => {
    target.style.transform = `translate(${Math.round(x) * dot}px, ${Math.round(y) * dot}px)`;
  };

  function draw(now: number): void {
    if (!context) return;
    isDirty = false;
    usedWords.clear();
    context.globalAlpha = 1;
    context.imageSmoothingEnabled = false;
    context.drawImage(paper, 0, 0);
    drawBlocks(context, now);
    if (home && game.world.isSeen?.(Math.floor(home.x + home.width / 2), home.y + home.height - 1)) {
      const floor = onSheet(frame, { x: home.x + home.width / 2, y: home.y + home.height });
      paintHouse(context, floor.x, floor.y, home.width * frame.zoom);
    }
    // Das Boot liegt am Steg, bis das Meer zum ersten Mal sinkt.
    if (home && (game.state.water.former ?? []).length === 0 && game.world.isSeen?.(home.x - BOAT_AT, Math.floor(content.map.startSurfaceY) - 1)) {
      const at = onSheet(frame, { x: home.x - BOAT_AT, y: content.map.startSurfaceY });
      paintBoat(context, at.x, at.y);
    }

    const taken: Box[] = [{ left: 0, top: 0, right: 44, bottom: frame.height }, { left: 0, top: 0, right: 150, bottom: TITLE_BOTTOM }];
    for (const { surfaceY, name, isNow } of levelLines(game)) {
      if (!isNow && !areLevelsShown) continue;
      const at = drawLevel(context, surfaceY, isNow);
      if (!at || isNow) continue;
      const { node: target, width, height } = wordFor(`level ${surfaceY}`, name, "of-sea");
      const place = { x: Math.max(46, at.x), y: at.y - height - 2 };
      putWord(target, place);
      taken.push({ left: place.x, top: place.y, right: place.x + width, bottom: place.y + height });
    }
    const line = chalk.line();
    const chalked = line && drawChalk(context, line);
    if (chalked) {
      const { node: target, width, height } = wordFor("chalk", texts.chalk.name, "of-chalk");
      const place = { x: Math.max(46, chalked.x + 4), y: chalked.y - height - 2 };
      putWord(target, place);
      taken.push({ left: place.x, top: place.y, right: place.x + width, bottom: place.y + height });
    }
    for (const { text, y, isSea } of drawStaff(context)) {
      const { node: target, height } = wordFor(`staff ${text}`, text, isSea ? "of-sea" : "of-staff");
      putWord(target, { x: isSea ? 32 : 25, y: y - height / 2 });
    }

    const chosen = compass.isOn() ? compass.chosen() : null;
    const region = chosen === null ? null : regionOf(chosen, ownPlayer(game));
    const wordings: (Wording & { readonly node: HTMLElement })[] = [];
    if (region) {
      const around = drawRegion(context, region);
      wordings.push({ box: { ...around, bottom: around.bottom + 4 }, isBelow: true, ...wordFor("quest", chosen === null ? "" : goalText(game, chosen), "of-quest") });
    }

    const aim = aimed();
    const doing = hand.doing(aim);
    const pointed = doing === "sign" && !naming && aim ? signAt(signsNow(), frame, aim, SIGN_REACH) : null;
    const carried = hand.carried();
    if (landed && (landed.until < now || signOn(landed.to))) landed = null;
    for (const mark of marksOf(game)) {
      const isCompanion = mark.kind === "figure" && mark.id !== `figure ${localPlayer}`;
      const rows = pictureOf(mark.kind, isCompanion);
      const { width, height } = pictureSize(rows);
      const isLanding = landed !== null && mark.id === `sign ${landed.from.x},${landed.from.y}`;
      const { x, y } = onSheet(frame, isLanding && landed ? { x: landed.to.x + 0.5, y: landed.to.y + 0.5 } : mark.at);
      if (x < -width || y < -height || x > frame.width + width || y > frame.height + height) continue;
      if (pointed && mark.id === `sign ${pointed.x},${pointed.y}`) {
        context.fillStyle = "rgb(201 112 15 / 0.28)";
        context.fillRect(Math.round(x - width / 2) - 4, Math.round(y - height / 2) - 4, width + 8, height + 8);
      }
      // Was gerade an der Maus hängt, bleibt am alten Platz nur blass stehen.
      context.globalAlpha = carried && mark.id === `sign ${carried.sign.x},${carried.sign.y}` ? 0.3 : 1;
      paintMark(context, rows, x, y);
      context.globalAlpha = 1;
      const box = { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 };
      // Ragt das Bild nur noch herein, wäre sein Wort abgeschnitten.
      if (!mark.text || x < 0 || y < 0 || x > frame.width || y > frame.height) taken.push(box);
      else wordings.push({ box, ...wordFor(mark.id, mark.text, mark.kind === "figure" ? "of-figure" : "") });
    }
    for (const [i, at] of placeWords(wordings, frame, taken).entries()) {
      const target = wordings[i]?.node;
      target?.classList.toggle("hidden", at === null);
      if (target && at) putWord(target, at);
    }
    for (const [name, { node: target }] of words) {
      if (usedWords.has(name)) continue;
      target.remove();
      words.delete(name);
    }

    // Nur was jemand gewählt oder gegriffen hat, hängt an der Maus: gewählt blass, gegriffen kräftig.
    const kind = carried?.sign.kind ?? (doing === "held" ? hand.kind() : null);
    const tile = carried ? landing(carried.sign, carried.by) : aim && tileAt(frame, aim);
    if (kind && tile && !naming && isInWorld(tile)) {
      const { x, y } = onSheet(frame, { x: tile.x + 0.5, y: tile.y + 0.5 });
      context.globalAlpha = carried ? 1 : 0.5;
      paintMark(context, pictureOf(kind), x, y);
      context.globalAlpha = 1;
    }
    if (byKeys) {
      const [x, y] = [Math.round(frame.width / 2), Math.round(frame.height / 2)];
      context.fillStyle = PEN;
      for (const [dx, dy, w, h] of [[-20, -1, 7, 2], [13, -1, 7, 2], [-1, -20, 2, 7], [-1, 13, 2, 7]] as const) context.fillRect(x + dx, y + dy, w, h);
    }
    if (naming) placeWordBox(naming);
    canvas.dataset.doing = doing;
    showHints(byKeys ? texts.chart.keys.letters[doing] : texts.chart.keys.mouse[doing]);
  }

  /** Das Feld für das Wort steht neben dem Zeichen und immer ganz auf dem Blatt. */
  function placeWordBox(sign: MapSign): void {
    const { x, y } = onSheet(frame, { x: sign.x + 0.5, y: sign.y + 0.5 });
    const [width, height] = [word.offsetWidth, word.offsetHeight];
    const [right, sheetWidth, sheetHeight] = [x * dot + 28, frame.width * dot, frame.height * dot];
    const left = right + width + 12 < sheetWidth ? right : x * dot - 28 - width;
    const top = Math.max(12, Math.min(sheetHeight - height - 12, y * dot - height / 2));
    word.style.transform = `translate(${Math.round(Math.max(12, left))}px, ${Math.round(top)}px)`;
  }

  let hinted: readonly Hint[] = [];
  const showHints = (next: readonly Hint[]) => {
    if (next === hinted) return;
    hinted = next;
    hints.replaceChildren(...next.map(({ key, does }) => el("span", "", el("kbd", "", key), does)));
  };

  let railFor: readonly unknown[] = [];
  const updateRail = () => {
    choice.update();
    const leaving = texts.chart.keys[hand.kind() === null ? "close" : "putAway"];
    setText(closeLabel, leaving);
    if (closeButton.getAttribute("aria-label") !== leaving) closeButton.setAttribute("aria-label", leaving);
    for (const { id, node: option } of signs) option.setAttribute("aria-pressed", String(id === hand.kind()));
    const { water, clock } = game.state;
    setText(when, texts.chart.when.replace("{day}", String(clock.day)).replace("{time}", clockText(clock.minuteOfDay)));
    const drawn = chalk.drawn();
    const now = [water.former, Math.round(water.surfaceY * 10), areLevelsShown, drawn?.surfaceY, chalk.isWiped()];
    if (now.every((part, i) => part === railFor[i]) && railFor.length > 0) return;
    railFor = now;
    levelSwitch.setAttribute("aria-pressed", String(areLevelsShown));
    levels.classList.toggle("off", !areLevelsShown);
    const lines = levelLines(game);
    chalkPart.classList.toggle("hidden", drawn === null);
    chalkSwitch.setAttribute("aria-pressed", String(!chalk.isWiped()));
    if (drawn) {
      const below = el("p", "is-chalk", el("i"), el("span", "", texts.chalk.after), el("b", "", metersText(levelAt(game.content, drawn.surfaceY))));
      chalkLevel.replaceChildren(chalk.isWiped() ? el("small", "", texts.chalk.wiped) : below);
    }
    levels.replaceChildren(
      ...lines.map(({ name, level, isNow }) => el("p", isNow ? "now" : "", el("i"), el("span", "", name), el("b", "", level))),
      ...(lines.length === 1 ? [el("small", "", texts.chart.noLevels)] : []),
    );
  };

  const stopListening = [
    // Der Blick gehört jetzt dem Meer.
    game.events.on("sluiceOpened", close),
    game.events.on("playerBlackedOut", ({ player }) => player === localPlayer && close()),
  ];

  return {
    node,
    isOpen: () => isShown,
    toggle: () => (isShown ? close() : open()),
    close,
    refuse() {
      wanted = null;
      note.textContent = texts.chart.full;
      note.classList.remove("hidden");
      noteUntil = performance.now() + NOTE_MS;
    },
    update() {
      if (!isShown) return;
      const now = performance.now();
      const seconds = Math.min(MAX_FRAME_SECONDS, (now - last) / 1000);
      last = now;
      if (noteUntil < now) note.classList.add("hidden");
      if (wanted) {
        const { x, y } = wanted;
        const sign = signsNow().find((entry) => isSameTile(entry, { x, y }));
        if (sign) startWord(sign);
      }
      if (held.size > 0) {
        const way = [...held].reduce((sum, code) => ({ x: sum.x + (WAYS[code]?.x ?? 0), y: sum.y + (WAYS[code]?.y ?? 0) }), { x: 0, y: 0 });
        const step = (PAN * seconds) / frame.zoom;
        if (way.x !== 0 || way.y !== 0) goTo({ x: frame.center.x + way.x * step, y: frame.center.y + way.y * step });
      }
      replan();
      ink(now);
      const shown = [game.state, compass.isOn(), compass.chosen(), chalk.line()];
      if (isDirty || shown.some((part, i) => part !== drawnFor[i])) {
        drawnFor = shown;
        updateRail();
        draw(now);
      }
    },
    handleKey(event) {
      if (!isShown) return false;
      const { code, key, repeat, shiftKey } = event;
      if (code === "Escape" || code === "KeyM") {
        // Esc legt erst weg, was in der Hand ist.
        if (!repeat && !(code === "Escape" && hand.putAway())) close();
        drag = null;
        isDirty = true;
        return true;
      }
      if (code === "Tab") return keepFocusIn(node, shiftKey);
      if (WAYS[code]) {
        useKeys(true);
        held.add(code);
        return true;
      }
      if (key === "+" || key === "-") {
        zoom(key === "+" ? 1 : -1);
        return true;
      }
      const index = Number(/^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1]) - 1;
      const picked = MAP_SIGN_KINDS[index];
      if (repeat) return RESTING.test(code) || code === "Enter";
      if (picked) {
        choose(picked);
        // Ohne Maus auf dem Blatt zeigt das Kreuz in der Mitte, wohin das Zeichen kommt.
        if (!aimed()) useKeys(true);
      }
      else if (code === "KeyP") showLevels(!areLevelsShown);
      else if (code === "KeyX" && chalk.drawn()) wipe();
      else if (code === "Space") goTo(figure());
      else if (code === "KeyE" || code === "Enter") {
        // Wer noch nirgends hinzeigt, bekommt erst das Kreuz zu sehen.
        const at = aimed();
        if (!at) useKeys(true);
        else if (!hand.isPressed()) act(hand.click(at, shiftKey));
      } else if (code === "Delete" || code === "Backspace") {
        const at = aimed();
        if (at && !hand.isPressed()) act(hand.rightClick(at));
      } else return RESTING.test(code);
      return true;
    },
    destroy() {
      listeners.abort();
      for (const stop of stopListening) stop();
    },
  };
}

const isSameTile = (a: TilePos, b: TilePos) => a.x === b.x && a.y === b.y;

interface Hint {
  readonly key: string;
  readonly does: string;
}

function readLevels(): boolean {
  try {
    return localStorage.getItem(LEVELS_KEY) !== "aus";
  } catch {
    return true;
  }
}

/** Zählt, wie oft sich ein Teil des Zustands geändert hat. So passt er in einen kurzen Schlüssel. */
function countChanges() {
  const parts = new Map<string, { readonly value: unknown; readonly times: number }>();
  return {
    of(name: string, value: unknown): number {
      const known = parts.get(name);
      if (known && known.value === value) return known.times;
      const times = (known?.times ?? 0) + 1;
      parts.set(name, { value, times });
      return times;
    },
  };
}
