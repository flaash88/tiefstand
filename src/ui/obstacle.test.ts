import { describe, expect, it } from "vitest";
import { TILE_SIZE, type BuildProblem, type PlayerState } from "../contracts";
import { drawDanger, drawStranded } from "../art/combat/stranded";
import texts from "../../content/texte/oberflaeche.json";
import { createSoloSession } from "../core/soloSession";
import { spawnPoint } from "../core/objects";
import { loadContent } from "../engine/content";
import { besideTile, drawnAround, obstacleAt } from "./obstacle";

const box = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });
const room = box(0, 0, 1000, 700);
const size = { width: 120, height: 30 };
const overlaps = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

describe("Grund neben der Bauvorschau", () => {
  const tile = box(500, 300, 48, 48);

  it("steht auf der Seite, auf der die Figur nicht steht", () => {
    expect(besideTile(tile, size, { x: 400, y: 324 }, room, []).left).toBeGreaterThan(tile.right);
    expect(besideTile(tile, size, { x: 640, y: 324 }, room, []).right).toBeLessThan(tile.left);
  });

  it("wechselt die Seite, wenn dort der Rand oder ein Fenster ist", () => {
    const atEdge = box(930, 300, 48, 48);
    expect(besideTile(atEdge, size, { x: 800, y: 324 }, room, []).right).toBeLessThan(atEdge.left);
    const window = box(560, 0, 440, 700);
    expect(besideTile(tile, size, { x: 300, y: 324 }, room, [window]).right).toBeLessThan(tile.left);
  });

  it("weicht nach oben aus, wenn links und rechts etwas steht, und deckt das Feld nie zu", () => {
    const taken = [box(300, 280, 195, 90), box(552, 280, 300, 90)];
    const placed = besideTile(tile, size, { x: 400, y: 324 }, room, taken);
    expect(taken.some((other) => overlaps(placed, other))).toBe(false);
    expect(overlaps(placed, tile)).toBe(false);
  });

  it("bleibt ganz im Bild, auch wenn nirgends Platz ist", () => {
    const placed = besideTile(box(960, 10, 48, 48), size, { x: 900, y: 40 }, room, [room]);
    expect(placed.left).toBeGreaterThanOrEqual(room.left);
    expect(placed.right).toBeLessThanOrEqual(room.right);
    expect(placed.top).toBeGreaterThanOrEqual(room.top);
  });
});

describe("Wer im Weg steht", () => {
  const content = loadContent();
  const { state } = createSoloSession(content, { seed: 1 });
  const game = { content, state, localPlayer: state.players[0]?.id ?? "" };
  const start = spawnPoint(content.map);
  const at = { x: Math.floor(start.x), y: Math.floor(start.y - 0.5) };
  const refused = (problem: BuildProblem | null, where = at) => ({ buildPreview: { at: where, item: "plank-platform", problem }, aimedObject: null });
  const moved = (position: PlayerState["position"]) => ({ ...game, state: { ...state, players: state.players.map((player) => ({ ...player, position })) } });

  it("sagt nichts, solange es geht oder ein Klick etwas anderes täte", () => {
    expect(obstacleAt(game, refused(null))).toBeNull();
    expect(obstacleAt(game, { buildPreview: null, aimedObject: null })).toBeNull();
    expect(obstacleAt(game, { ...refused("tooFar"), aimedObject: "radio" })).toBeNull();
  });

  it("unterscheidet einen selbst, den Platz zum Aufwachen und jemand anderen", () => {
    expect(obstacleAt(moved(start), refused("someoneThere"))?.reason).toBe("yourself");
    const away = moved({ x: start.x + 8, y: start.y });
    expect(obstacleAt(away, refused("someoneThere"))?.reason).toBe("waking");
    expect(obstacleAt(away, refused("someoneThere", { x: at.x + 3, y: at.y }))?.reason).toBe("someoneThere");
  });

  it("hat für jeden Grund einen kurzen Satz", () => {
    const problems: Readonly<Record<BuildProblem, true>> = { tooFar: true, blocked: true, occupied: true, someoneThere: true, enemyNear: true, protected: true, wet: true, noSupport: true };
    for (const problem of Object.keys(problems) as BuildProblem[]) {
      const found = obstacleAt(moved({ x: 0, y: 0 }), refused(problem, { x: 5, y: 5 }));
      const text = found && texts.obstacles[found.reason];
      expect(text).toMatch(/^.{4,28}$/);
    }
  });
});

describe("Platz um ein Tier", () => {
  const species = (loadContent().species ?? []).flatMap((def) => (def.behavior === "cling" ? [true, false] : [false]).map((clinging) => ({ name: `${def.id}${clinging ? " an der Decke" : ""}`, def, clinging })));

  it.each(species)("$name: verdeckt kein Bild von ihm, auch nicht beim Drohen", ({ def, clinging }) => {
    const around = drawnAround({ x: 0, y: 0, tile: TILE_SIZE }, def);
    const covered: string[] = [];
    for (const phase of ["idle", "announce", "attack", "open", "down"] as const) {
      const look = { phase, moving: true, crust: "whole", wet: false, clinging, hurt: false, rescued: false } as const;
      for (const { width, height, data } of [...drawStranded(def, look), ...drawDanger(def, look)]) {
        const top = clinging ? -def.height * TILE_SIZE : -height;
        for (let i = 3; i < data.length; i += 4) {
          if ((data[i] ?? 0) < 200) continue;
          const [x, y] = [((i >> 2) % width) - width / 2, Math.floor((i >> 2) / width) + top];
          if (x < around.left || x + 1 > around.right || y < around.top || y + 1 > around.bottom) covered.push(`${phase}: ${x}, ${y}`);
        }
      }
    }
    expect(covered).toEqual([]);
  });
});
