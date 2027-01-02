import { TILE_SIZE, type TileId, type Vec2 } from "../../contracts";
import { FOAM, WATER } from "../stilprobe/palette";
import { type Canvas, clamp, type Color, hash, mix, noise, pick, type Ramp, smooth } from "../stilprobe/pixels";
import { brinkAt, glintAt, isCoral, isWood } from "../stilprobe/terrain";
import type { PatchGround } from "./patchGround";

/**
 * Die Kalkhöhlen. Ihr Fels ist rund, liegt in Bändern und bricht nicht. Was sich abbauen lässt, sitzt als Ader darin: in der Mitte dicht
 * und kantig, nach außen läuft sie in Rissen aus. So erkennt man es an der Form, auch ohne Farbe.
 *
 * Gemalt wird hell, wie im Schein einer Lampe. Das Dunkel liegt als eigenes Bild darüber, siehe `TerrainBlock.shade`.
 */
export const CAVE_STONE: TileId = "cave-stone";
export const VEIN: TileId = "calcite-vein";
export const isCaveStone = (id: TileId | null): boolean => id === CAVE_STONE || id === VEIN;

/** Kalkspat ist blauviolett. Das gibt es im Riff sonst nirgends: Korallen sind rosa, Algen grün, Bernstein gehört dem Menschen und kaltes Weiß der Gefahr. */
export const SPAR: Ramp = [0x1f1f3a, 0x30326c, 0x4a50a2, 0x6f78cc, 0x9fa6e6, 0xcfd1f4];
/** Darin schimmert es je nach Fläche ins Blaugrüne, wie Öl auf Wasser. */
const SHEEN: Ramp = [0x1b2a3c, 0x2b4a68, 0x427a98, 0x6eaebd, 0xa4d2d4, 0xd0e8e2];
/** Schatten im Kalk ist hier kühl, damit der warme Schein der Lampe etwas zu wärmen hat. */
const STONE: Ramp = [0x1d2029, 0x343640, 0x57555a, 0x847e76, 0xb3a994, 0xd8ccb0, 0xf4ecd6];

/** Weiter als so reicht keine Ader aus ihrem Feld heraus, siehe `veinAt`. */
const VEIN_REACH = 2.1;
/** Abstand der Kristalle, in Bildpunkten. */
const GRID = 7.5;

/** Was von der Decke hängt (`way` -1) und was vom Boden heraufwächst. Zwei ungleiche Reihen übereinander, dann sieht man kein Raster. `tip`: je größer, desto stumpfer. */
const DRIPSTONES = [
  { way: -1, width: 31, longest: 54, chance: 0.5, tip: 1.2 },
  { way: -1, width: 11, longest: 24, chance: 0.42, tip: 1.2 },
  { way: 1, width: 43, longest: 30, chance: 0.5, tip: 2.4 },
  { way: 1, width: 17, longest: 11, chance: 0.36, tip: 2.6 },
] as const;

const STONES: ReadonlySet<TileId | null> = new Set([CAVE_STONE, VEIN, "rock", "limestone"]);

type TileAt = (column: number, row: number) => TileId | null;

/** Felder ringsum, je weiter weg, desto weniger zählen sie. Mit ihren Nachbarn reichen sie fünf Felder weit, mehr kennt ein Block nicht sicher. */
const AROUND = Array.from({ length: 81 }, (_, i) => {
  const [dx, dy] = [(i % 9) - 4, Math.floor(i / 9) - 4];
  const away = Math.hypot(dx, dy);
  return { dx, dy, away, weight: Math.exp(-away / 1.5) };
});
/** So viel zählt Fels, den man nicht sieht, weil er nirgends an Luft grenzt. */
const HIDDEN = 0.06;
/** Gewöhnlicher Kalk liegt auch in Höhlen herum, darum zählt er weniger als der Fels des Riffs. */
const LOOSE_LIME = 0.2;
/** `share`: wie sehr ein Feld zur Höhle gehört, 0 bis 1. `away`: Felder bis zum nächsten Höhlenfels. */
function surveyAt(tileAt: TileAt, column: number, row: number): { readonly share: number; readonly away: number } {
  let [own, other, nearest] = [0, 0, Infinity];
  const isStone = (x: number, y: number) => STONES.has(tileAt(x, y));
  for (const { dx, dy, away, weight } of AROUND) {
    const [x, y] = [column + dx, row + dy];
    const id = tileAt(x, y);
    if (!STONES.has(id)) continue;
    const seen = isStone(x, y - 1) && isStone(x, y + 1) && isStone(x - 1, y) && isStone(x + 1, y) ? weight * HIDDEN : weight;
    if (isCaveStone(id)) {
      own += seen;
      nearest = Math.min(nearest, away);
    } else other += id === "limestone" ? seen * LOOSE_LIME : seen;
  }
  // Es zählt, welcher Fels überwiegt. So endet das Dunkel an der eigenen Wand und reicht nicht in den Gang darüber, und ein
  // einzelnes Stück Kalk darin ändert nichts.
  return { share: own > 0 ? clamp((own / (own + other) - 0.3) / 0.35) : 0, away: nearest };
}

/** Wie sehr ein Feld zur Höhle gehört, 0 bis 1. Auch die Nacht fragt danach: Wo nie Licht hinkommt, wird es abends nicht dunkler. */
export const caveShare = (tileAt: TileAt, column: number, row: number): number => surveyAt(tileAt, column, row).share;

interface SparCell {
  /** `crystal`: ein Kristall. `socket`: der dunkle Rand, in dem er steckt. `crack`: ein feiner Riss, der zum nächsten führt. */
  readonly part: "crystal" | "socket" | "crack";
  readonly level: number;
  readonly isSheen: boolean;
}

/** Bänder aus Kalk, leicht gewellt, jedes etwas anders hell. */
function bandAt(x: number, y: number): number {
  const lie = y + (noise(x / 46, y / 90, 2001) - 0.5) * 26 + (noise(x / 13, y / 20, 2002) - 0.5) * 5;
  const layer = Math.floor(lie / 7);
  const within = lie / 7 - layer;
  return (hash(layer, 0, 2003) - 0.5) * 0.2 + (within < 0.16 ? -0.13 : within > 0.84 ? 0.07 : 0);
}

/** Was von den Kalkhöhlen in einen Block fällt. Koordinaten sind Bildpunkte im Block, Muster hängen an der Welt. */
export class Cave {
  private readonly veins: readonly Vec2[];
  private readonly shares = new Map<number, readonly [number, number]>();

  constructor(private readonly ground: PatchGround) {
    this.veins = [...ground.tiles()].filter(({ id }) => id === VEIN).map(({ x, y }) => ({ x: x + TILE_SIZE / 2, y: y + TILE_SIZE / 2 }));
  }

  /** Wie sehr eine Stelle zur Höhle gehört, 0 bis 1. */
  shareAt(x: number, y: number): number {
    return this.blend(x, y, 0);
  }

  /** Im Inneren des Felsens läuft das Dunkel weiter aus, sonst läge zwischen zwei Gängen ein heller Fleck. */
  private nearAt(x: number, y: number): number {
    return this.blend(x, y, 1);
  }

  private blend(x: number, y: number, kind: 0 | 1): number {
    const { frame } = this.ground;
    const [u, v] = [(x + frame.left) / TILE_SIZE - 0.5, (y + frame.top) / TILE_SIZE - 0.5];
    const [column, row] = [Math.floor(u), Math.floor(v)];
    const upper = this.sharesOf(column, row)[kind] * (1 - u + column) + this.sharesOf(column + 1, row)[kind] * (u - column);
    const lower = this.sharesOf(column, row + 1)[kind] * (1 - u + column) + this.sharesOf(column + 1, row + 1)[kind] * (u - column);
    return upper + (lower - upper) * (v - row);
  }

  private sharesOf(column: number, row: number): readonly [share: number, near: number] {
    const key = row * 4096 + column;
    const known = this.shares.get(key);
    if (known) return known;
    const { share, away } = surveyAt((x, y) => this.ground.tile(x, y), column, row);
    const shares = [share, 1 - clamp((away - 2) / 3)] as const;
    this.shares.set(key, shares);
    return shares;
  }

  /** Gehört der Fels an dieser Stelle zur Höhle? Franst er in die Luft oder in eine Leiter aus, zählt das Feld, an dem er hängt. */
  isOwnStone(x: number, y: number, frayed: TileId | null): boolean {
    if (STONES.has(frayed)) return isCaveStone(frayed);
    const { ground } = this;
    const id = [[0, 0], [0, 6], [0, -6], [6, 0], [-6, 0], [6, 6], [-6, 6], [6, -6], [-6, -6]].map(([dx = 0, dy = 0]) => ground.tileAt(x + dx, y + dy)).find((tile) => STONES.has(tile));
    return isCaveStone(id ?? null);
  }

  /** Abstand zur nächsten Ader, 0 mitten in ihr, rund 0,7 am Rand ihres Felds. */
  private veinAt(x: number, y: number): number {
    let nearest = Infinity;
    for (const vein of this.veins) {
      // Quadrat mit weichen Ecken. Nebeneinander liegende Felder gehen ohne Naht ineinander über.
      const [ax, ay] = [Math.max(0, Math.abs(x + 0.5 - vein.x) - 3) / 7, Math.max(0, Math.abs(y + 0.5 - vein.y) - 3) / 7];
      if (ax < nearest && ay < nearest) nearest = Math.min(nearest, Math.sqrt(ax * ax + ay * ay));
    }
    return nearest;
  }

  /**
   * Was an dieser Stelle vom Spat zu sehen ist, `null` für gewöhnlichen Fels. Kantige Kristalle stecken einzeln im Kalk, in der Mitte
   * des Felds groß und dicht, nach außen kleiner, am Ende bleibt nur ein Riss.
   */
  private sparAt(x: number, y: number, far: number): SparCell | null {
    if (far > VEIN_REACH) return null;
    const { left, top } = this.ground.frame;
    const [wx, wy] = [x + left, y + top];
    const [column, row] = [Math.floor(wx / GRID), Math.floor(wy / GRID)];
    let best: { readonly gap: number; readonly u: number; readonly v: number; readonly size: number; readonly id: number } | null = null;
    for (let j = row - 1; j <= row + 1; j++) {
      for (let i = column - 1; i <= column + 1; i++) {
        const [cx, cy] = [(i + 0.2 + 0.6 * hash(i, j, 2011)) * GRID, (j + 0.2 + 0.6 * hash(i, j, 2012)) * GRID];
        const reach = this.veinAt(cx - left, cy - top);
        const size = (2.3 + hash(i, j, 2013) * 2.5) * (reach < 0.6 ? 1 : 1 - (reach - 0.6) / 1.3);
        if (size < 1.2) continue;
        // Alle liegen ungefähr gleich schräg, wie gewachsen.
        const turn = -0.75 + (hash(i, j, 2014) - 0.5) * 0.9;
        const [dx, dy] = [wx - cx, wy - cy];
        const [u, v] = [dx * Math.cos(turn) + dy * Math.sin(turn), dy * Math.cos(turn) - dx * Math.sin(turn)];
        // Ein längliches Sechseck: gerade Seiten, stumpfe Enden.
        const gap = Math.max(Math.abs(v) * 1.35, Math.abs(u) * 0.72 + Math.abs(v) * 0.6) - size;
        if (!best || gap < best.gap) best = { gap, u, v, size, id: hash(i, j, 2019) };
      }
    }
    if (best && best.gap <= 0) {
      // Drei Flächen: die obere hell, die vordere mittel, die untere dunkel.
      const { u, v, size, id } = best;
      const face = v < -size * 0.16 ? (u > size * 0.5 ? 0.5 : 0.74) : u > size * 0.55 ? 0.2 : 0.38;
      return { part: "crystal", level: face + (id - 0.5) * 0.12 + (v < -size * 0.42 && u < 0 ? 0.16 : 0), isSheen: id > 0.7 };
    }
    if (best && best.gap < 1.15) return { part: "socket", level: 0.14, isSheen: false };
    const bent = (noise(wx / 8, wy / 8, 2015) - 0.5) * 8;
    const isCrack = Math.abs(noise((wx * 0.75 + wy * 0.66 + bent) / 13, (wy * 0.75 - wx * 0.66 + bent) / 7, 2017) - 0.5) < 0.035 * (VEIN_REACH - far);
    return isCrack ? { part: "crack", level: 0.42 - far * 0.08, isSheen: false } : null;
  }

  /** Fels und Adern an einem Bildpunkt. `stone`: So sähe gewöhnlicher Fels hier aus, `null`, wo der Fels zur Höhle gehört. */
  paintStone(canvas: Canvas, shade: Canvas, x: number, y: number, stone: Color | null, isWet: boolean): void {
    const { ground } = this;
    const { left, top } = ground.frame;
    const [wx, wy] = [x + left, y + top];
    // Auf einem Riffblock, den jemand danebensetzt, wächst kein Spat.
    const far = this.veins.length > 0 && !isCoral(ground.tileAt(x, y)) ? this.veinAt(x, y) : Infinity;
    const spar = this.sparAt(x, y, far);
    const depth = ground.depth(x, y);
    const normal = ground.normal(x, y);
    // Wie überall im Riff: Stufen und Absprungkanten sind durchgehend hell, auf langem, flachem Boden nur mancher Stein,
    // hier etwas öfter, weil sonst nichts den Boden zeigt.
    const isTop = depth < 4.6 && !ground.isSolid(x, y - 1 - Math.round(depth - 1)) && normal.y < -0.35;
    const brink = isTop ? brinkAt(ground, x, y) : 0;
    const tread = isTop ? Math.max(brink, 0.7 * glintAt(wx, wy), 0.64 * glintAt(wx + 211, wy)) : 0;
    const isTread = tread > 0.12 && depth < 1.7;
    let color = stone ?? this.stoneAt(wx, wy, depth, normal, tread, isWet);
    if (spar) {
      // Die Trittkante läuft über die Ader weiter, sonst bräche der Boden dort ab.
      color = spar.part === "socket" ? pick(STONE, isTread ? 0.6 : spar.level, wx, wy, 0.1) : pick(spar.isSheen ? SHEEN : SPAR, isTread ? Math.max(0.74, spar.level + 0.16) : spar.level, wx, wy, 0.05);
      // Warmes Licht und Wasser fressen Blau. Ohne das sähe der Spat in der Lampe nach Koralle aus.
      if (isWet && spar.part !== "socket") color = mix(color, 0x3f74ff, 0.24);
    } else color = mix(color, SPAR[2] ?? 0, smooth(VEIN_REACH, 0.3, far) * 0.4);
    canvas.set(x, y, color);
    const isShining = spar?.part === "crystal" || spar?.part === "crack";
    // Kanten bleiben zu erkennen, Adern schimmern, tief im Stein ist nichts zu sehen.
    const shown = isShining && !isTread ? 0.46 : isTread ? (isWet ? 0.62 : 0.5) + 0.22 * tread : isTop && depth < 1.7 ? 0.5 : 0.08 + 0.26 * Math.exp(-depth / 3);
    this.darken(shade, x, y, shown, isShining ? 0x14162c : isWet ? 0x06222e : 0x0f141e, smooth(5, 14, depth) * this.nearAt(x, y));
  }

  private stoneAt(wx: number, wy: number, depth: number, normal: Vec2, tread: number, isWet: boolean): Color {
    const facing = clamp(-normal.y * 0.8 - normal.x * 0.3);
    const surface = Math.exp(-depth / 13);
    const under = normal.y > 0.3 ? 0.12 : 0;
    let level = 0.06 + surface * (0.46 + 0.24 * facing - under) + bandAt(wx, wy) * (0.15 + 0.95 * surface);
    if (tread > 0.12 && depth < 1.7) level = Math.max(0.4, 0.44 + 0.46 * tread + (noise(wx / 5, wy / 5, 2031) - 0.5) * 0.24);
    else if (tread > 0.12) level = 0.22 - 0.18 * tread;
    else if (normal.y < -0.5 && depth < 1.7) level = 0.56;
    // Rundum eine helle Kante: Hier hört die Luft auf.
    else if (depth < 1.6) level = 0.66 - clamp(normal.y) * 0.1;
    const stone = pick(STONE, level, wx, wy, 0.22);
    // Tief drinnen ist auch nasser Fels nur dunkel.
    // Die Trittkante fängt unter Wasser mehr Licht als der Fels darunter.
    if (isWet) return mix(stone, mix(WATER[2] ?? 0, WATER[6] ?? 0, surface), tread > 0.12 && depth < 1.7 ? 0.24 : 0.42);
    // Nasser Stein glänzt noch, lange nachdem das Wasser weg ist.
    return depth < 5 && facing > 0.25 && noise(wx / 3, wy / 8, 2032) > 0.74 ? mix(stone, FOAM, 0.3) : stone;
  }

  /** Die Rückwand liegt weiter weg: kühl, kaum Zeichnung, große runde Nischen. Sonst hielte man sie für Fels, auf dem man steht. */
  paintWall(canvas: Canvas, shade: Canvas, x: number, y: number, isWet: boolean): void {
    const share = this.shareAt(x, y);
    if (share <= 0) return;
    const { left, top } = this.ground.frame;
    const [wx, wy] = [x + left, y + top];
    const niche = noise(wx / 34, wy / 26, 2021);
    const column = Math.abs(Math.sin((wx + noise(wx / 30, wy / 40, 2022) * 34) / 13));
    const far = smooth(0.5, 0.72, niche);
    const level = 0.2 + bandAt(wx * 0.7, wy * 0.8 + 300) * 0.3 - far * 0.14 + (column < 0.14 ? 0.03 : 0) + smooth(0.5, 0.46, niche) * smooth(0.42, 0.46, niche) * 0.1;
    const stone = this.dripstoneAt(x, y) ?? mix(pick(STONE, level, wx, wy, 0.3), 0x2f4a62, 0.42);
    canvas.wash(x, y, mix(isWet ? mix(stone, WATER[2] ?? 0, 0.55) : stone, 0x0a141c, 0.14), share);
    // Davor steht die Figur. Mehr Dunkel nähme auch ihr die Kante, darum ist die Wand selbst schon gedämpft.
    this.darken(shade, x, y, 0.75, isWet ? 0x06222e : 0x0f141e);
  }

  /** Zapfen von der Decke und Kegel vom Boden, an der Rückwand. Keiner gleicht dem anderen, und unten sind sie stumpfer als oben. */
  private dripstoneAt(x: number, y: number): Color | null {
    const { left, top } = this.ground.frame;
    const [wx, wy] = [x + left + 0.5, y + top];
    for (const { way, width, longest, chance, tip } of DRIPSTONES) {
      const cell = Math.floor(wx / width);
      const own = (seed: number) => hash(cell, way, seed);
      if (own(2041) > chance) continue;
      const half = width * (0.13 + 0.24 * own(2042));
      // Ein wenig verbogen, und mit Wülsten, wo das Wasser einmal anders lief.
      const bend = (noise(wy / 17, cell, 2045) - 0.5) * 3;
      const bulge = 1 + 0.22 * (noise(wy / 3.5, cell, 2046) - 0.5);
      const side = (wx - bend - (cell + 0.4 + 0.2 * own(2043)) * width) / (half * bulge);
      if (Math.abs(side) >= 1) continue;
      const length = longest * (0.16 + 0.84 * own(2044) ** 1.5) * (1 - Math.abs(side) ** tip);
      if (!this.hangsAt(x, y, way, length)) continue;
      const level = 0.49 - side * 0.17 + (Math.abs(side + 0.45) < 0.3 ? 0.12 : 0) + (bulge - 1) * 0.5;
      return mix(pick(STONE, level, x + left, wy, 0.2), 0x2f4a62, 0.24);
    }
    return null;
  }

  /** Liegt auf dieser Strecke Fels? Was jemand gebaut hat, trägt keine Tropfsteine. */
  private hangsAt(x: number, y: number, way: number, length: number): boolean {
    const { ground } = this;
    // Ein Feld ist 16 Bildpunkte dick, darum genügt jeder achte.
    for (let step = Math.min(8, length); ; step = Math.min(step + 8, length)) {
      const at = y + way * step;
      if (ground.isSolid(x, at) && STONES.has(ground.tileAt(x, at) ?? ground.tileAt(x, at + way * 6))) return true;
      if (step >= length) return false;
    }
  }

  /** So hell ist Holz in der Höhle mindestens gemalt. Das Dunkel liegt schon darüber, zweimal wäre zu viel. */
  woodLightAt(x: number, y: number, least: number): number {
    return Math.max(this.ground.lightAt(x, y), least * this.shareAt(x, y));
  }

  /** `shown`: So viel bleibt ohne jedes Licht zu sehen. */
  private darken(shade: Canvas, x: number, y: number, shown: number, dark: Color, near = 0): void {
    const { ground } = this;
    if (isWood(ground.tileAt(x, y))) {
      // Ein Steg ist nicht tief im Fels. Die Kante, auf der man steht, bleibt ganz frei.
      if (!isWood(ground.tileAt(x, y - 1))) return;
      [shown, near] = [0.68, 0];
    }
    const light = smooth(0.04, 0.55, ground.lightAt(x, y));
    shade.wash(x, y, dark, (1 - shown) * (1 - light) * Math.max(near, this.shareAt(x, y)), 24);
  }
}
