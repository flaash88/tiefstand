import type { GameContent, MapFile } from "../contracts";
import type { SaveSlotId, SaveSlots } from "../contracts/modules";
import { joinSections } from "../core/sections";
import { SKY_ROWS } from "./content";
import type { SaveStorage } from "./saves";

/** So viele Abschnitte liegen links und rechts vom Riff, damit die Welt rund 1200 Felder breit wird, siehe SPIELBUCH.md, Abschnitt 6. */
const [WEST, EAST] = [6, 5];
const HEIGHT = 300;
/** Jeder dritte Abschnitt ist ein Graben, der bis weit hinunter zum Meer offen ist. */
const TRENCH_EVERY = 3;

/**
 * Durch diese Reihen ist das Meer unter allen Nachbarn des Riffs hindurch verbunden, auch noch nach dem Absenken. Es kommt vom
 * Kartenrand: Ragen dazwischen Inseln heraus, bliebe es dahinter trocken, und später blieben dort Seen stehen.
 */
const TUNNEL = [32, 34] as const;

/** Zeigt diese Adresse die große Karte zum Messen? Sie fängt bei jedem Öffnen neu an. */
export const isTestWorld = (search: string) => new URLSearchParams(search).has("testkarte");

/** `?testkarte` in der Adresse: das Riff in einer Welt, so groß wie die fertige. Die Schleuse ist umsonst, damit man gleich messen kann. */
export function withTestWorld(content: GameContent, search: string): GameContent {
  if (!isTestWorld(search)) return content;
  const reef = content.map.sections?.[0] ?? content.map;
  const map = joinSections(
    [{ ...reef, objects: reef.objects.map((object) => (object.kind === "sluice" ? { ...object, repairCost: [] } : object)) }, ...around(reef)],
    SKY_ROWS,
  );
  return { ...content, map };
}

function around(reef: MapFile): MapFile[] {
  const width = reef.rows[0]?.length ?? 0;
  const depth = reef.rows.length;
  return Array.from({ length: WEST + 1 + EAST }, (_, i) => i - WEST).flatMap((at) => {
    const x = at * width;
    const isTrench = at !== 0 && at % TRENCH_EVERY === 0;
    const deep: MapFile = {
      ...reef,
      id: `tiefe${at}`,
      objects: [],
      x,
      y: depth,
      startSurfaceY: reef.startSurfaceY - depth,
      rows: caves(x, depth, width, HEIGHT - depth, isTrench),
    };
    if (at === 0) return [deep];
    const rows = (isTrench ? caves(x, 0, width, depth, true) : reef.rows).map((row, y) => (y >= TUNNEL[0] && y <= TUNNEL[1] ? ".".repeat(width) : row));
    // Die Kopien haben kein Handrad zum Füllen. Öffne dort den Beckenboden zum Meer.
    if (!isTrench) for (const object of reef.objects) {
      if (object.kind !== "wheel") continue;
      const { x: column, y, height } = object.basin;
      const floor = rows[y + height];
      if (floor) rows[y + height] = floor.slice(0, column) + "." + floor.slice(column + 1);
    }
    return [{ ...reef, id: `riff${at}`, objects: [], x, rows }, deep];
  });
}

/**
 * Beginnt das Spiel auf der Testkarte. Lädt sich die Seite selbst neu, etwa für die Rückkehr zu einer Sicherung, geht es dort
 * weiter. Sonst fängt es frisch an, und auch die Sicherungen vom letzten Mal sind weg.
 */
export async function playTestWorld(slots: SaveSlots, resumed: SaveSlotId | null): Promise<void> {
  if (resumed !== null && (await slots.play(resumed)) === null) return;
  await slots.remove(1);
  await slots.playNew(1);
}

/** Speicher, der mit der Seite verschwindet. */
export function createMemoryStorage(): SaveStorage {
  const kept = new Map<string, string>();
  return {
    get length() {
      return kept.size;
    },
    key: (i) => [...kept.keys()][i] ?? null,
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
    removeItem: (key) => void kept.delete(key),
  };
}

/** Gewundene Gänge im Fels, im Graben dazu eine Schlucht in der Mitte. */
function caves(left: number, top: number, width: number, height: number, isTrench: boolean): string[] {
  return Array.from({ length: height }, (_, row) =>
    Array.from({ length: width }, (__, column) => {
      const [x, y] = [left + column, top + row];
      const half = 34 - y * 0.1 + 5 * smoothNoise(0, y / 7);
      if (isTrench && y < HEIGHT - 6 && Math.abs(column - width / 2) < half) return ".";
      if (top === 0 && y < 14) return ".";
      const isCave = top > 0 && row > 5 && row < height - 4 && Math.abs(smoothNoise(x / 19, y / 11) - 0.5) < 0.05;
      if (isCave) return ".";
      return smoothNoise(x / 5 + 90, y / 5) > 0.72 ? "K" : "#";
    }).join(""),
  );
}

/** Weicher Zufall aus der Stelle allein, damit die Karte bei jedem Messen dieselbe ist. */
function smoothNoise(x: number, y: number): number {
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const [across, down] = [ease(x - column), ease(y - row)];
  const upper = grain(column, row) * (1 - across) + grain(column + 1, row) * across;
  const lower = grain(column, row + 1) * (1 - across) + grain(column + 1, row + 1) * across;
  return upper * (1 - down) + lower * down;
}

const ease = (t: number) => t * t * (3 - 2 * t);

function grain(x: number, y: number): number {
  const mixed = Math.imul(Math.imul(x, 374761393) + Math.imul(y, 668265263), 1274126177);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 2 ** 32;
}
