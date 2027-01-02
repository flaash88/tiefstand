import type { TileId, Vec2, WorldView } from "../contracts";

/** Was man an einer Stelle von der Welt hört. Alles von 0 bis 1, außer der Seite. */
export interface Surroundings {
  readonly isSubmerged: boolean;
  /** Wellen in der Nähe. */
  readonly waves: number;
  /** Woher sie kommen, -1 ist links, 1 ist rechts. */
  readonly wavesSide: number;
  readonly wind: number;
  /** Fels ringsum: Schritte hallen, es tropft. */
  readonly enclosed: number;
  /** Die Kalkhöhlen ringsum: groß und glatt, dort steht jeder Ton lange. Auch unter Wasser. */
  readonly cavern: number;
}

/** So weit hört man die Wellen, in Feldern. */
const EAR_X = 16;
const EAR_Y = 13;
/** Mit so viel Entfernung sind Wellen halb so laut. */
const HALF_AS_LOUD = 4;
/** Summe aller Wellen, wenn man mitten im offenen Meer den Kopf herausstreckt. */
const OPEN_SEA = 8;
const CAVERN: ReadonlySet<TileId> = new Set(["cave-stone", "calcite-vein"]);
/** So weit weg darf die nächste Wand sein, in Feldern. */
const WALL_REACH = 12;
const AROUND = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;
/** In den Gängen sind zwei, drei Seiten offen. So viele Wände genügen. */
const WALLS = 4;

/** In diese Richtungen muss der Himmel frei sein, damit einen der Wind erreicht. Schritte in x je Feld nach oben. */
const SKYWARD = [-1, -0.5, 0, 0.5, 1];
/** Liegt der Meeresspiegel so weit unter einem, bläst es am stärksten. */
const HIGH_ABOVE_SEA = 20;
const CALM_WIND = 0.35;
/** Ein Luftzug kommt auch in die tiefste Höhle. Ganz still ist es nirgends. */
const DRAUGHT = 0.22;

function seesSky(world: WorldView, { x, y }: Vec2, slope: number): boolean {
  for (let row = Math.floor(y) - 1; row >= 0; row--) {
    const column = Math.floor(x + slope * (y - row));
    // Neben der Karte ist offenes Meer, kein Fels.
    if (column < 0 || column >= world.width) return true;
    if (world.isSolid(column, row)) return false;
  }
  return true;
}

function cavernAt(world: WorldView, column: number, row: number): number {
  const walls = AROUND.filter(([dx, dy]) => {
    for (let step = 1; step <= WALL_REACH; step++) {
      const [x, y] = [column + dx * step, row + dy * step];
      if (world.isSolid(x, y)) return CAVERN.has(world.tileAt(x, y) ?? "");
    }
    return false;
  });
  return Math.min(1, walls.length / WALLS);
}

export function listen(world: WorldView, ear: Vec2, surfaceY: number): Surroundings {
  const column = Math.floor(ear.x);
  const row = Math.floor(ear.y);
  let sum = 0;
  let side = 0;
  for (let dy = -EAR_Y; dy <= EAR_Y; dy++) {
    for (let dx = -EAR_X; dx <= EAR_X; dx++) {
      const [x, y] = [column + dx, row + dy];
      // Wellen gibt es nur, wo Wasser an Luft grenzt.
      if (!world.isWet(x, y) || world.isWet(x, y - 1) || world.isSolid(x, y - 1) || world.isSolid(x, y)) continue;
      const loudness = 1 / (1 + (dx * dx + dy * dy) / HALF_AS_LOUD ** 2);
      sum += loudness;
      side += loudness * (dx / EAR_X);
    }
  }
  const open = SKYWARD.filter((slope) => seesSky(world, ear, slope)).length / SKYWARD.length;
  const isSubmerged = world.isWet(column, row);
  const height = Math.min(1, Math.max(0, surfaceY - ear.y) / HIGH_ABOVE_SEA);
  return {
    isSubmerged,
    waves: Math.sqrt(Math.min(1, sum / OPEN_SEA)),
    // Ganz auf einem Ohr wäre unangenehm.
    wavesSide: sum === 0 ? 0 : Math.max(-0.7, Math.min(0.7, (side / sum) * 1.6)),
    wind: isSubmerged ? 0 : Math.max(DRAUGHT, open * (CALM_WIND + (1 - CALM_WIND) * height)),
    enclosed: isSubmerged ? 0 : 1 - open,
    cavern: cavernAt(world, column, row) * (1 - open),
  };
}
