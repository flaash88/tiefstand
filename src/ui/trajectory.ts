import type { PlayerFocus, Vec2 } from "../contracts";
import type { LocateWorld } from "../contracts/modules";
import { snap, toScreen } from "./place";

/** Abstand der Punkte, in Feldern. */
const GAP = 0.42;
/** Die ersten Punkte lägen auf der Figur. */
const START = 0.7;
const MOST = 60;

/** Gleichmäßig verteilte Punkte entlang der Bahn. Der letzte ist immer das Ziel. */
export function dotsAlong(path: readonly Vec2[], gap = GAP, start = START): readonly Vec2[] {
  const dots: Vec2[] = [];
  let next = start;
  let passed = 0;
  for (const [at, to] of path.entries()) {
    const from = path[at - 1];
    if (!from) continue;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const count = length > 0 ? Math.floor((passed + length - next) / gap) + 1 : 0;
    for (let index = 0; index < count && dots.length < MOST; index++, next += gap) {
      const share = (next - passed) / length;
      dots.push({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
    }
    passed += length;
  }
  const end = path.at(-1);
  if (!end || path.length < 2) return [];
  const isClose = (dot: Vec2 | undefined) => dot !== undefined && Math.hypot(dot.x - end.x, dot.y - end.y) < gap / 2;
  return isClose(dots.at(-1)) ? [...dots.slice(0, -1), end] : [...dots, end];
}

const SVG = "http://www.w3.org/2000/svg";

const square = ({ x, y }: Vec2, size: number) => `M${snap(x - size / 2)} ${snap(y - size / 2)}h${size}v${size}h${-size}z`;

/** Ein offenes Kreuz am Ziel, wie der Mauszeiger. */
const target = ({ x, y }: Vec2, size: number) =>
  ([[-2, 0], [2, 0], [0, -2], [0, 2]] as const).map(([dx, dy]) => square({ x: x + dx * size, y: y + dy * size }, size)).join("");

export interface Trajectory {
  readonly node: SVGSVGElement;
  update(focus: PlayerFocus): void;
}

/** Feine Linie, wohin Eimer oder Harpune fliegen. Helle Punkte mit dunklem Rand, damit man sie vor allem sieht. */
export function createTrajectory(locate?: LocateWorld): Trajectory {
  const node = document.createElementNS(SVG, "svg");
  node.setAttribute("class", "trajectory hidden");
  node.setAttribute("aria-hidden", "true");
  const [edge, line] = [document.createElementNS(SVG, "path"), document.createElementNS(SVG, "path")];
  edge.setAttribute("class", "edge");
  node.append(edge, line);

  return {
    node,
    update({ trajectory }) {
      const dots = trajectory ? dotsAlong(trajectory) : [];
      const places = dots.flatMap((dot) => toScreen(locate, dot) ?? []);
      node.classList.toggle("hidden", places.length === 0);
      const end = places.at(-1);
      if (!end) return;
      const draw = (size: number) => places.slice(0, -1).map((at) => square(at, size)).join("") + target(end, size);
      const shape = draw(4);
      edge.setAttribute("d", shape);
      line.setAttribute("d", shape);
    },
  };
}
