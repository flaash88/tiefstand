import type { Bout, RoomFile } from "./practiceRoom";

const WIDTH = 76;
const HEIGHT = 26;
/** Hier beginnen Boden und Decke der Arena. */
const FLOOR = 16;
const CEILING = 4;
const LEFT = 10;
const RIGHT = 62;

const isRock = (x: number, y: number) => y >= FLOOR || (x >= RIGHT && x < RIGHT + 4 && y >= CEILING) || (x >= LEFT && x < RIGHT && y >= CEILING - 2 && y < CEILING);
const rows = Array.from({ length: HEIGHT }, (_, y) => Array.from({ length: WIDTH }, (__, x) => (!isRock(x, y) ? "." : y >= FLOOR && (x * 7 + y * 13) % 11 === 0 ? "K" : "#")).join(""));
const bout: Bout = { id: "arena", name: "Arena", gear: ["boat-hook", "salt-hammer", "bucket"], actors: [] };

/** `?kampf&arena`: gibt es nur beim Entwickeln, im veröffentlichten Spiel nicht. */
export function wantsArena(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.has("kampf") && params.has("arena");
}

/** Karger Raum für den Kalkrücken, damit man seinen Kampf prüfen kann, bevor es im Riff einen Ort dafür gibt (K9). */
export function arenaRoom(room: RoomFile): RoomFile {
  const y = FLOOR - 1;
  const arena = { x: LEFT, y: CEILING, width: RIGHT - LEFT, height: FLOOR - CEILING };
  return {
    ...room,
    pool: { surfaceY: HEIGHT - 1, cells: [] },
    bouts: [bout],
    map: {
      ...room.map,
      startSurfaceY: 20,
      rows,
      objects: [
        { id: "start", kind: "spawn", x: 5, y },
        {
          id: "boss-1",
          kind: "boss",
          boss: "limeback",
          x: 40,
          y,
          arena,
          floor: { from: 12, to: 61 },
          outside: { x: 7, y },
          pillars: [20, 27, 34, 48, 55],
          basin: { x: 11, y: FLOOR - 3, width: 3, height: 2 },
          building: { x: 40, y: 9, width: 18, height: 7 },
          homeX: 58,
          grazing: [22, 31, 46].map((x) => ({ x, y })),
        },
      ],
      zones: [{ id: "arena", kind: "work", ...arena, tiles: ["planks", "ladder", "plank-platform"] }],
    },
  };
}
