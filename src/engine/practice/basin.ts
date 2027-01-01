import type { MapObject } from "../../contracts";
import type { Bout, RoomFile } from "./practiceRoom";

const WIDTH = 104;
const HEIGHT = 36;
/** Reihe, auf der man am Hafen steht, und Meeresspiegel eine Reihe tiefer. */
const LAND = 11;
const SEA = 12;
const LOW = 27;
const BASIN = { x: 40, y: LAND, width: 8, height: 5 };

/** Höhe des Bodens je Spalte: in der Mitte der Hafen, zu beiden Seiten breite Stufen bis zum Grund. */
const ground = (x: number) => {
  const away = Math.max(30 - x, x - 61, 0);
  return away === 0 ? LAND : Math.min(LAND + 3 + Math.floor(away / 9) * 4, 30);
};
/** In jeder Stufe eine Mulde, in der beim Absenken Wasser stehen bleibt. */
const isPit = (x: number, y: number) => {
  const away = Math.max(30 - x, x - 61, 0);
  return away > 0 && away % 9 >= 3 && away % 9 <= 6 && y < ground(x) + 2;
};
const isInBasin = (x: number, y: number) => x >= BASIN.x && x < BASIN.x + BASIN.width && y < BASIN.y + BASIN.height;
const signAt = (x: number, y: number) => {
  if (x === BASIN.x + BASIN.width - 1 && isInBasin(x, y) && y >= BASIN.y) return "H";
  if (y < ground(x) || isInBasin(x, y) || isPit(x, y)) return ".";
  return (x * 7 + y * 13) % 11 === 0 ? "K" : "#";
};

const once = [{ is: "sluiceOpened", sluice: "tor" }] as const;
const spot = (id: string, species: string, x: number): MapObject => ({ id, kind: "stranded", species, x, y: ground(x) - 1, when: once });
const objectsOf = (): readonly MapObject[] => [
  { id: "start", kind: "spawn", x: 36, y: LAND - 1 },
  { id: "tor", kind: "sluice", x: 32, y: LAND - 1, repairCost: [], lowersToY: LOW },
  { id: "rad", kind: "wheel", x: 38, y: LAND - 1, basin: BASIN, seconds: 5 },
  spot("krabbe-1", "salt-crab", 19),
  spot("krabbe-2", "salt-crab", 72),
  spot("igel-1", "lime-urchin", 10),
  spot("igel-2", "lime-urchin", 81),
];
const bout: Bout = { id: "becken", name: "Becken", gear: ["boat-hook", "salt-hammer", "bucket"], actors: [] };

/** `?kampf&becken`: gibt es nur beim Entwickeln, im veröffentlichten Spiel nicht. */
export function wantsBasin(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.has("kampf") && params.has("becken");
}

/** Karger Raum mit Handrad, Schleuse und Mulden, bis Eddas Becken seinen Platz am Hafen hat (K13). */
export function basinRoom(room: RoomFile): RoomFile {
  const rows = Array.from({ length: HEIGHT }, (_, y) => Array.from({ length: WIDTH }, (__, x) => signAt(x, y)).join(""));
  return {
    ...room,
    pool: { surfaceY: HEIGHT - 1, cells: [] },
    bouts: [bout],
    map: {
      ...room.map,
      startSurfaceY: SEA,
      legend: { ...room.map.legend, H: "ladder" },
      rows,
      objects: objectsOf(),
      zones: [{ id: "becken", kind: "core", keepsWater: true, x: BASIN.x - 1, y: BASIN.y, width: BASIN.width + 2, height: BASIN.height + 1 }],
    },
  };
}
