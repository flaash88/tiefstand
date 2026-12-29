import type { MapFile, MapZone, TileId, TilePos } from "../contracts";

export const isInZone = ({ x, y, width, height }: MapZone, at: TilePos) => at.x >= x && at.y >= y && at.x < x + width && at.y < y + height;

/** Darf hier jemand diese Kachel bauen oder abbauen? Fester Kern nie, auf der Arbeitsfläche nur, was die Aufgabe braucht. */
export const mayChange = ({ zones = [] }: MapFile, at: TilePos, tile: TileId): boolean =>
  zones.every((zone) => zone.kind === "basin" || !isInZone(zone, at) || (zone.kind === "work" && zone.tiles.includes(tile)));

/** Gehört das Feld zu einer Stelle, an der man nicht frei bauen darf? */
export const isReserved = ({ zones = [] }: MapFile, at: TilePos): boolean => zones.some((zone) => zone.kind !== "basin" && isInZone(zone, at));

/** Läuft das Feld beim Absenken in jedem Fall leer? */
export const alwaysDrains = ({ zones = [] }: MapFile, at: TilePos): boolean =>
  zones.some((zone) => zone.kind === "core" && !zone.keepsWater && isInZone(zone, at));
