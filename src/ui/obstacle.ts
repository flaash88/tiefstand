import type { BuildProblem, GameHandle, PlayerFocus, PlayerState, SpeciesDef, TilePos, Vec2 } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { spawnPoint } from "../core/objects";
import { el, replay, setText } from "./dom";
import { dropUnder, figureOnScreen, liftOver, overlaps, snap, toScreen, type Box, type ScreenPoint } from "./place";

/** Abstand zum Feld und zum Bildrand, in CSS-Bildpunkten. */
const GAP = 10;
const MARGIN = 8;
/** Erst wenn man kurz auf einem Feld bleibt, steht der Grund da. Ohne Maus wählt das Spiel, dann dauert es bei jedem Sprung länger. */
const WAIT_MS = 140;
const WAIT_UNAIMED_MS = 450;
/** So weit reicht die Zeichnung eines Tiers über seine Füße hinaus, mit Scheren und Warnlicht, in Feldern. Das Trefferfeld ist viel kleiner. */
const DRAWN = { side: 2.5, up: 3.4 };
/** So weit hängt es von der Decke herab. */
const HANGS = 2.6;

export interface Obstacle {
  readonly at: TilePos;
  readonly reason: BuildProblem | "yourself" | "waking";
}

type Scene = Pick<GameHandle, "content" | "state" | "localPlayer">;

/** Warum das Bauteil hier nicht geht. `null`: Es geht, oder ein Klick täte hier etwas anderes. */
export function obstacleAt({ content, state, localPlayer }: Scene, { buildPreview, aimedObject }: Pick<PlayerFocus, "buildPreview" | "aimedObject">): Obstacle | null {
  if (!buildPreview?.problem || aimedObject) return null;
  const { at, problem } = buildPreview;
  if (problem !== "someoneThere") return { at, reason: problem };
  const { width, height } = content.tuning.player;
  const stands = ({ x, y }: Vec2) => at.x + 1 > x - width / 2 && at.x < x + width / 2 && at.y + 1 > y - height && at.y < y;
  const here = state.players.filter(({ position, presence }) => presence !== "gone" && stands(position));
  if (here.some(({ id }) => id === localPlayer)) return { at, reason: "yourself" };
  return { at, reason: here.length === 0 && stands(spawnPoint(content.map)) ? "waking" : problem };
}

/** Der Platz, den ein Tier am Bildschirm braucht. Er ist in jeder Haltung gleich, sonst spränge der Satz mit ihr. */
export function drawnAround({ x, y, tile }: ScreenPoint, { behavior, height }: Pick<SpeciesDef, "behavior" | "height">): Box {
  const down = behavior === "cling" ? HANGS - height : 0;
  return { left: x - DRAWN.side * tile, right: x + DRAWN.side * tile, top: y - DRAWN.up * tile, bottom: y + down * tile };
}

const kept = (value: number, from: number, to: number) => Math.max(from, Math.min(to, value));

/** Platz für den Satz: neben dem Feld, von der Figur weg, sonst dort, wo noch nichts steht. Das Feld selbst bleibt frei. */
export function besideTile(tile: Box, { width, height }: { readonly width: number; readonly height: number }, figure: Vec2, room: Box, taken: readonly (Box | null)[]): Box {
  const [middleX, middleY] = [(tile.left + tile.right) / 2, (tile.top + tile.bottom) / 2];
  const at = (left: number, top: number): Box => ({ left, top, right: left + width, bottom: top + height });
  const beside = kept(middleY - height / 2, room.top, room.bottom - height);
  const centered = kept(middleX - width / 2, room.left, room.right - width);
  const right = at(tile.right + GAP, beside);
  const left = at(tile.left - GAP - width, beside);
  const above = at(centered, tile.top - GAP - height);
  const below = at(centered, tile.bottom + GAP);
  const places = [
    ...(middleX >= figure.x ? [right, left] : [left, right]),
    at(centered, above.top - liftOver(above, taken)),
    at(centered, below.top + dropUnder(below, taken)),
  ];
  const fits = places.filter((place) => place.left >= room.left && place.right <= room.right && place.top >= room.top && place.bottom <= room.bottom);
  const free = fits.find((place) => !taken.some((other) => other !== null && overlaps(place, other)));
  return free ?? fits[0] ?? at(centered, kept(tile.top - GAP - height, room.top, room.bottom - height));
}

export interface ObstacleSign {
  readonly node: HTMLElement;
  /** Jemand hat trotzdem gedrückt: Der Satz steht sofort da und schüttelt den Kopf. */
  insist(): void;
  /** Wo er gerade steht. */
  box(): Box | null;
  update(player: PlayerState, focus: PlayerFocus, isHidden: boolean): void;
}

/** Warum sich hier nichts bauen lässt, gleich neben dem durchgestrichenen Bauteil. */
export function createObstacleSign(game: GameHandle, inTheWay: () => readonly (Box | null)[], locate?: LocateWorld): ObstacleSign {
  const line = el("p", "obstacle framed");
  line.setAttribute("role", "status");
  const node = el("div", "beside hidden", line);
  let since: number | null = null;
  let isAsked = false;
  let box: Box | null = null;

  const hide = () => {
    since = null;
    isAsked = false;
    box = null;
    node.classList.add("hidden");
  };

  const animals = (): (Box | null)[] =>
    (game.state.actors ?? []).map((actor) => {
      const species = actor.kind === "stranded" ? game.content.species?.find(({ id }) => id === actor.species) : undefined;
      const feet = species && toScreen(locate, actor.position);
      return species && feet ? drawnAround(feet, species) : null;
    });

  return {
    node,
    box: () => box,
    insist() {
      isAsked = true;
      replay(line, "refuses");
    },
    update(player, focus, isHidden) {
      const obstacle = isHidden ? null : obstacleAt(game, focus);
      const corner = obstacle && toScreen(locate, obstacle.at);
      if (!obstacle || !corner) {
        hide();
        return;
      }
      const now = performance.now();
      since ??= now;
      const wait = player.control.lastInput.aim ? WAIT_MS : WAIT_UNAIMED_MS;
      if (!isAsked && box === null && now - since < wait) return;
      setText(line, texts.obstacles[obstacle.reason]);
      node.classList.remove("hidden");
      const tile: Box = { left: corner.x, top: corner.y, right: corner.x + corner.tile * (focus.buildPreview?.width ?? 1), bottom: corner.y + corner.tile };
      const { height } = game.content.tuning.player;
      const figure = figureOnScreen(locate, player, height);
      const [halfWidth, halfHeight] = [corner.tile / 2, (height * corner.tile) / 2];
      const body: Box = { left: figure.x - halfWidth, right: figure.x + halfWidth, top: figure.y - halfHeight, bottom: figure.y + halfHeight };
      const room: Box = { left: MARGIN, top: MARGIN, right: window.innerWidth - MARGIN, bottom: window.innerHeight - MARGIN };
      box = besideTile(tile, { width: line.offsetWidth, height: line.offsetHeight }, figure, room, [body, ...animals(), ...inTheWay()]);
      node.style.transform = `translate(${snap(box.left)}px, ${snap(box.top)}px)`;
    },
  };
}
