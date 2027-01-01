import type { Area, BossArena, MapFile, MapObject, MapZone, TileId, TilePos } from "../contracts";

const OPEN = ".";
/** Ab hier vergibt Unicode nichts, dort ist Platz für Zeichen, die sich zwei Abschnitte streitig machen. */
const SPARE_SIGNS = 0xe000;

interface Placed {
  readonly map: MapFile;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/**
 * Setzt die Abschnitte zu einer Karte zusammen. Der erste gibt ihr Kennung und Namen, er behält seine Koordinaten für immer.
 * Über den Abschnitten ist Himmel, mindestens `skyRows` Reihen über Reihe 0. Unter ihnen setzt sich ihre unterste Reihe fort.
 */
export function joinSections(sections: readonly MapFile[], skyRows: number): MapFile {
  const [base] = sections;
  if (!base) throw new Error("Eine Karte braucht mindestens einen Abschnitt");
  const placed = sections.map(place);
  refuseOverlaps(placed);
  const left = Math.min(...placed.map((section) => section.left));
  const top = Math.min(-skyRows, ...placed.map((section) => section.top));
  const bottom = Math.max(...placed.map((section) => section.bottom));

  const { legend, translate } = mergeLegends(sections);
  const strips = stripsOf(placed).map((covering) => ({ ...covering, rowsOf: new Map(covering.sections.map((section) => [section, section.map.rows.map((row) => translate(section.map, row))])) }));
  const rows = Array.from({ length: bottom - top }, (_, i) => {
    const y = top + i;
    return strips
      .map(({ from, to, sections: covering, rowsOf }) => {
        const above = covering.findLast((section) => section.top <= y);
        if (!above) return OPEN.repeat(to - from);
        return rowsOf.get(above)?.[Math.min(y, above.bottom - 1) - above.top]?.slice(from - above.left, to - above.left);
      })
      .join("");
  });

  const saltY = shared(placed, "Salzschichten", ({ saltY: salt, y = 0 }) => salt !== undefined ? salt + y : undefined);
  const zones = placed.flatMap(({ map }) => (map.zones ?? []).map((zone): MapZone => ({ ...zone, ...shift(map, zone) })));
  const [workbench] = placed.flatMap(({ map }) => (map.workbench ? [shift(map, map.workbench)] : []));
  return {
    id: base.id,
    name: base.name,
    stage: base.stage,
    startSurfaceY: shared(placed, "Meeresspiegel", ({ startSurfaceY, y = 0 }) => startSurfaceY + y) ?? 0,
    ...(saltY !== undefined && { saltY }),
    legend,
    rows,
    objects: onlyOnce(placed.flatMap(({ map }) => map.objects.map((object) => moved(map, object)))),
    ...(zones.length > 0 && { zones }),
    ...(workbench && { workbench }),
    x: left,
    y: top,
    sections,
  };
}

function place(map: MapFile): Placed {
  const { id, x = 0, y = 0, rows } = map;
  const width = rows[0]?.length ?? 0;
  rows.forEach((row, i) => {
    if (row.length !== width) throw new Error(`Karte ${id}: Zeile ${i} ist ${row.length} statt ${width} Zeichen lang`);
  });
  return { map, left: x, top: y, right: x + width, bottom: y + rows.length };
}

function refuseOverlaps(placed: readonly Placed[]): void {
  placed.forEach((a, i) => {
    for (const b of placed.slice(i + 1)) {
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) {
        throw new Error(`Die Abschnitte ${a.map.id} und ${b.map.id} überschneiden sich`);
      }
    }
  });
}

/** Senkrechte Streifen, in denen überall dieselben Abschnitte übereinanderstehen, von oben nach unten. */
function stripsOf(placed: readonly Placed[]) {
  const edges = [...new Set(placed.flatMap(({ left, right }) => [left, right]))].toSorted((a, b) => a - b);
  return edges.slice(1).map((to, i) => {
    const from = edges[i] ?? to;
    const sections = placed.filter(({ left, right }) => left <= from && right >= to).toSorted((a, b) => a.top - b.top);
    if (sections.length === 0) throw new Error(`Zwischen den Abschnitten klafft ab x=${from} eine Lücke`);
    return { from, to, sections };
  });
}

function mergeLegends(sections: readonly MapFile[]) {
  const legend: Record<string, TileId> = {};
  const signs = new Map<TileId, string>();
  let spare = SPARE_SIGNS;
  for (const { legend: own } of sections) {
    for (const [sign, tile] of Object.entries(own)) {
      if (signs.has(tile)) continue;
      const free = sign in legend ? String.fromCharCode(spare++) : sign;
      legend[free] = tile;
      signs.set(tile, free);
    }
  }
  const translate = ({ legend: own }: MapFile, row: string) => Array.from(row, (sign) => signs.get(own[sign] ?? "") ?? sign).join("");
  return { legend, translate };
}

/** Ein Wert, in dem sich alle einig sein müssen, die ihn nennen. */
function shared(placed: readonly Placed[], name: string, valueOf: (map: MapFile) => number | undefined): number | undefined {
  const values = placed.flatMap(({ map }) => valueOf(map) ?? []);
  const different = placed.find(({ map }) => (valueOf(map) ?? values[0]) !== values[0]);
  if (different) throw new Error(`${name} passen nicht zusammen: ${different.map.id} liegt bei y=${valueOf(different.map)} statt ${values[0]}`);
  return values[0];
}

const shift = ({ x = 0, y = 0 }: MapFile, at: TilePos): TilePos => ({ x: at.x + x, y: at.y + y });

function moved(map: MapFile, object: MapObject): MapObject {
  const at = { ...shift(map, object), ...(object.entrance && { entrance: shift(map, object.entrance) }) };
  if (object.kind === "boss") return { ...object, ...at, ...movedArena(map, object) };
  if (object.kind === "wheel") return { ...object, ...at, basin: { ...object.basin, ...shift(map, object.basin) } };
  if (object.kind !== "sluice") return { ...object, ...at };
  const { y = 0 } = map;
  return { ...object, ...at, lowersToY: object.lowersToY + y, ...(object.saltY !== undefined && { saltY: object.saltY + y }) };
}

function movedArena(map: MapFile, { arena, floor, outside, pillars, basin, building, homeX, grazing }: BossArena): Omit<BossArena, "boss"> {
  const { x = 0 } = map;
  const area = (field: Area): Area => ({ ...field, ...shift(map, field) });
  return {
    arena: area(arena),
    floor: { from: floor.from + x, to: floor.to + x },
    outside: shift(map, outside),
    building: area(building),
    homeX: homeX + x,
    ...(pillars && { pillars: pillars.map((pillar) => pillar + x) }),
    ...(basin && { basin: area(basin) }),
    ...(grazing && { grazing: grazing.map((at) => shift(map, at)) }),
  };
}

function onlyOnce(objects: readonly MapObject[]): readonly MapObject[] {
  const known = new Set<string>();
  for (const { id } of objects) {
    if (known.has(id)) throw new Error(`Das Objekt ${id} gibt es in zwei Abschnitten`);
    known.add(id);
  }
  return objects;
}
