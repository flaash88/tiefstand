import { describe, expect, it } from "vitest";
import loot from "../content/beute.json";
import rewards from "../content/kalkruecken-belohnungen.json";
import { MINUTES_PER_DAY, type MapFile, type TilePos } from "../src/contracts";
import { loadContent } from "../src/engine/content";
import { formats, isRecord, mapFormat, requireContent } from "./content-format";

const root = "../content/";
const files = import.meta.glob("../content/**/*.json", { eager: true, import: "default" });
const paths = Object.keys(files);
const mapPaths = paths.filter((path) => path.startsWith(`${root}karten/`));
const content = loadContent();

function ids(entries: readonly { readonly id: string }[], label: string): Set<string> {
  const values = entries.map(({ id }) => id);
  const unique = new Set(values);
  requireContent(values.length === unique.size, `${label}: doppelte Kennung`);
  return unique;
}

function ref(options: ReadonlySet<string>, key: string, context: string): void {
  requireContent(options.has(key), `${context}: unbekannte Kennung „${key}“`);
}

describe("Inhaltsformate", () => {
  it("hat für jede Inhaltsdatei ein Format und lädt alle erwarteten Dateien", () => {
    const nonMaps = paths.filter((path) => !mapPaths.includes(path)).map((path) => path.slice(root.length));
    expect(nonMaps.toSorted()).toEqual(Object.keys(formats).toSorted());
    expect(mapPaths).toContain(`${root}karten/${content.map.id}.json`);
  });

  it.each(paths)("%s entspricht seinem Format", (path) => {
    const format = mapPaths.includes(path) ? mapFormat : formats[path.slice(root.length)];
    if (!format) throw new Error(`Kein Format für ${path}`);
    expect(() => format(files[path], path)).not.toThrow();
  });
});

describe("Inhaltsverweise", () => {
  const tiles = new Map(content.tiles.map((tile) => [tile.id, tile]));
  const tileIds = ids(content.tiles, "Kacheln");
  const itemIds = ids(content.items, "Gegenstände");
  const speciesById = new Map((content.species ?? []).map((entry) => [entry.id, entry]));
  const recipeIds = ids(content.recipes, "Rezepte");
  const benches = content.items.flatMap(item => item.kind === "fixture" && item.bench ? [item.bench] : []);
  const stationIds = ids([...(content.stations ?? []), ...benches.map(b => ({ id: b.station }))], "Werkplätze");
  const questIds = ids(content.quests, "Quests");
  const decisionIds = ids(content.decisions, "Entscheidungen");
  const voiceIds = ids(content.texts.voices, "Stimmen");
  const dialogIds = ids(content.texts.dialogs, "Dialoge");
  const messageIds = ids(content.texts.messages, "Funk");
  const mapEntries = mapPaths.map((path) => ({ path, map: files[path] as MapFile }));
  const allObjects = mapEntries.flatMap(({ map }) => map.objects);
  const decisionOptions = new Map(content.decisions.map((decision) => [decision.id, new Set(decision.options)]));
  const links = {
    item: itemIds, recipe: recipeIds, quest: questIds, decision: decisionIds, voice: voiceIds, speaker: voiceIds,
    dialog: dialogIds, message: messageIds, boss: ids(content.bosses ?? [], "Bosse"), object: new Set(allObjects.map(({ id }) => id)),
    pickup: new Set(allObjects.filter(({ kind }) => kind === "pickup").map(({ id }) => id)),
    sluice: new Set(allObjects.filter(({ kind }) => kind === "sluice").map(({ id }) => id)),
  };

  const isSolid = (map: MapFile, x: number, y: number) => {
    const tile = map.legend[map.rows[y]?.charAt(x) ?? ""];
    return tile !== undefined && tiles.get(tile)?.solid === true;
  };

  function checkEntrance(map: MapFile, { x, y }: TilePos, context: string): void {
    requireContent(x < (map.rows[0]?.length ?? 0) && y < map.rows.length, `${context}: Zugang außerhalb der Karte`);
    requireContent(!isSolid(map, x, y), `${context}: Zugang liegt in einer festen Kachel`);
  }

  function checkStoryLinks(value: unknown, path: string): void {
    if (Array.isArray(value)) {
      value.forEach((entry: unknown, i) => checkStoryLinks(entry, `${path}[${i}]`));
    } else if (isRecord(value)) {
      for (const [key, names] of Object.entries(links)) {
        const name = value[key];
        if (typeof name === "string") ref(names, name, `${path}.${key}`);
      }
      if (typeof value.decision === "string" && typeof value.option === "string") {
        ref(decisionOptions.get(value.decision) ?? new Set<string>(), value.option, path);
      }
      for (const [key, entry] of Object.entries(value)) checkStoryLinks(entry, `${path}.${key}`);
    }
  }

  it("löst Kacheln, Rezepte und Gegenstände auf", () => {
    for (const tile of content.tiles) {
      if (tile.whenDry !== undefined) ref(tileIds, tile.whenDry, tile.id);
      for (const { item } of tile.mining?.drops ?? []) ref(itemIds, item, tile.id);
      if (tile.carries !== undefined) ref(tileIds, tile.carries, tile.id);
      if (tile.turnsTo !== undefined) {
        ref(tileIds, tile.turnsTo, tile.id);
        // Nach ein paar Mal Benutzen steht wieder dasselbe da, sonst bliebe eine Tür für immer offen.
        const turned = new Set([tile.id]);
        for (let next = tile.turnsTo; !turned.has(next); next = tiles.get(next)?.turnsTo ?? next) turned.add(next);
        requireContent([...turned].some((id) => tiles.get(id)?.turnsTo === tile.id), `${tile.id}: lässt sich nicht zurückstellen`);
      }
    }
    for (const item of content.items) {
      if (item.kind === "placeable") for (const tile of [item.places, item.mirrored ?? item.places]) ref(tileIds, tile, item.id);
    }
    for (const bench of benches) {
      for (const { cost } of bench.upgrades) for (const { item } of cost) ref(itemIds, item, bench.station);
    }
    ids([...content.recipes, ...(content.upgrades ?? [])], "Rezepte und Verbesserungen");
    for (const upgrade of content.upgrades ?? []) {
      ref(itemIds, upgrade.item, upgrade.id);
      ref(stationIds, upgrade.needs, upgrade.id);
      for (const { item } of upgrade.cost) ref(itemIds, item, upgrade.id);
    }
    const lessons = new Map<string, number>();
    for (const { id, learnedBy: way, needs, level } of content.recipes) {
      if (!way) continue;
      if ("item" in way) ref(itemIds, way.item, id);
      if (way.by === "blueprint") requireContent(allObjects.some(o => o.kind === "blueprint" && o.id === way.object), id);
      const key = way.by === "station" ? (needs ?? "workbench") + "/" + (level ?? 1)
        : way.by === "blueprint" ? way.object : way.item;
      const total = (lessons.get(key) ?? 0) + 1;
      requireContent(total <= (way.by === "material" ? 3 : 6), key + ": zu viele neue Rezepte");
      lessons.set(key, total);
    }
    for (const recipe of content.recipes) {
      for (const { item } of [...recipe.cost, recipe.result]) ref(itemIds, item, recipe.id);
      if (recipe.needs !== undefined) {
        ref(stationIds, recipe.needs, recipe.id);
        requireContent(recipe.station === "harbor", `${recipe.id}: Werkplatz liegt im Hafen`);
      }
    }
    for (const station of content.stations ?? []) {
      for (const { item } of station.cost) ref(itemIds, item, station.id);
    }
    const { air, time } = content.tuning;
    expect(air.warningSeconds).toBeLessThan(air.baseSeconds);
    expect(time.startMinuteOfDay).toBeLessThan(MINUTES_PER_DAY);
    expect(time.firstEvening?.until ?? MINUTES_PER_DAY).toBeGreaterThan(time.startMinuteOfDay);
  });

  it("verbindet Bosse mit ihren Angriffen, ihrer Entscheidung und dem, was sie zum Heimweg brauchen", () => {
    const bosses = content.bosses ?? [];
    expect(ids(bosses, "Bosse").size).toBeGreaterThan(0);
    for (const { id, attacks, sections, rocks, fates } of bosses) {
      for (const { pattern, crustHits, isClosed, bumps, dazedSeconds } of sections) {
        for (const name of pattern) requireContent(Object.hasOwn(attacks, name), `${id}: unbekannter Angriff „${name}“`);
        requireContent(crustHits === undefined || crustHits === 3, `${id}: Bosskrusten brechen nach drei schweren Treffern`);
        requireContent((bumps === undefined) === (dazedSeconds === undefined), `${id}: bumps und dazedSeconds gehören zusammen`);
        requireContent(!isClosed || bumps !== undefined, `${id}: Ein geschlossener Abschnitt braucht einen Weg, ihn zu öffnen`);
      }
      for (const attack of Object.values(attacks)) requireContent(attack.from < attack.to && (attack.rocks === undefined || rocks !== undefined), `${id}: Angriff ohne Reichweite oder Steine`);
      ref(decisionIds, fates.decision, id);
      for (const fate of [fates.slay, fates.release]) {
        requireContent(decisionOptions.get(fates.decision)?.has(fate.option) === true, `${id}: unbekannte Auswahl „${fate.option}“`);
        checkStoryLinks(fate.effects, id);
      }
      ref(tileIds, fates.release.needs.tile, id);
    }
    for (const object of allObjects) if (object.kind === "boss") ref(new Set(bosses.map(({ id }) => id)), object.boss, object.id);
  });

  it("verbindet Waffen und Gestrandete mit ihren Kampfwerten und Beutestücken", () => {
    const species = content.species ?? [];
    expect(species.length).toBeGreaterThan(0);
    ids(species, "Gestrandete");
    const materials = ids(content.items.filter(({ kind }) => kind === "material"), "Material");
    for (const enemy of species) {
      for (const { item } of [...enemy.drops, ...(enemy.bonus ?? [])]) ref(materials, item, enemy.id);
      requireContent(enemy.behavior === "scuttle" || (enemy.attack.speed ?? 0) > 0, `${enemy.id}: Angriffstempo fehlt`);
    }
    for (const item of content.items) {
      if (item.kind !== "weapon") continue;
      const { light, heavy } = item;
      const attackKind = item.slot === "melee" ? "strike" : "shot";
      requireContent(light.kind === attackKind && heavy.kind === attackKind, `${item.id}: Angriff passt nicht zum Waffenplatz`);
      requireContent(heavy.windupSeconds > light.windupSeconds, `${item.id}: schwerer Schlag holt nicht länger aus`);
      for (const attack of [light, heavy]) {
        if (attack.kind === "shot") {
          requireContent(attack.cycleSeconds >= attack.windupSeconds + 2 * attack.reach / attack.speed,
            `${item.id}: der Takt lässt dem Wurf keine Zeit für Hin- und Rückflug`);
        }
      }
    }
  });

  it("prüft die Beutetabelle und die vorgemerkten Preise für F16", () => {
    const materials = new Set(loot.materials);
    const inGameMaterials = new Set(content.items.filter(({ kind }) => kind === "material").map(({ id }) => id));
    const encounterIds = ids(loot.encounters, "Beutetabelle");
    ids(loot.prices, "Preise für Beute");
    expect(materials.size).toBe(5);
    expect(materials.size).toBe(loot.materials.length);
    expect(loot.rules).toEqual({
      bonusFor: ["weakness", "rescue"], bonusLimitPerEncounter: 1, rememberBonusOnReload: true,
      freeLootForSecondFirstCraft: true, maxEncountersPerItem: 3,
    });
    expect(loot.returnsStolenOnly.every((id) => !encounterIds.has(id))).toBe(true);
    const firstStage = loot.encounters.filter(({ stage }) => stage === 1);
    expect(firstStage.map(({ id }) => id).toSorted()).toEqual([...(content.species ?? [])].map(({ id }) => id).toSorted());
    for (const { id, drop, bonus } of loot.encounters) {
      ref(materials, drop, id);
      ref(materials, bonus.drop, id);
    }
    for (const { id, drop, bonus } of firstStage) {
      ref(inGameMaterials, drop, id);
      ref(inGameMaterials, bonus.drop, id);
      const uses = loot.prices.filter(({ availability }) => availability !== "later");
      requireContent(uses.some(({ cost }) => cost.some(({ item, count }) => item === drop && count === 1)),
        `${id}: Erstes Beutestück braucht ein Rezept`);
    }
    for (const { id, availability, cost } of loot.prices) {
      const animalCost = cost.filter(({ item }) => materials.has(item)).reduce((sum, { count }) => sum + count, 0);
      requireContent(animalCost > 0 && animalCost <= loot.rules.maxEncountersPerItem, `${id}: Preis verlangt zu viele Begegnungen`);
      if (availability !== "later") for (const { item } of cost) ref(inGameMaterials, item, id);
    }
    expect(loot.firstUpgrade).toMatchObject({ regionalMaterialCount: 3, lootCount: 1 });
    for (const [id, material] of Object.entries(loot.firstUpgrade.lootByEquipment)) ref(materials, material, id);
  });

  it.each(mapEntries)("hat gültige Kartenfelder und Objekte in $path", ({ path, map }) => {
    const width = map.rows[0]?.length ?? 0;
    const height = map.rows.length;
    expect(path).toBe(`${root}karten/${map.id}.json`);
    expect(map.startSurfaceY).toBeLessThan(height);
    expect(map.startSurfaceY + (map.y ?? 0)).toBeGreaterThanOrEqual(0);
    expect(map.objects.length).toBeGreaterThanOrEqual((map.y ?? 0) === 0 ? 1 : 0);
    for (const [sign, tile] of Object.entries(map.legend)) {
      expect(sign).toHaveLength(1);
      expect([" ", "."]).not.toContain(sign);
      ref(tileIds, tile, `${map.id}.legend.${sign}`);
    }
    const signs = new Set([" ", ".", ...Object.keys(map.legend)]);
    map.rows.forEach((row, y) => {
      expect(row, `${map.id}, Zeile ${y}`).toHaveLength(width);
      for (const sign of new Set(row)) ref(signs, sign, `${map.id}, Zeile ${y}`);
    });

    const solid = (x: number, y: number) => isSolid(map, x, y);
    ids(map.objects, map.id);
    requireContent(map.objects.filter(({ kind }) => kind === "spawn").length === Number(map.id === content.map.id), `${map.id}: Startpunkt gehört in den Hauptabschnitt`);
    for (const object of map.objects) {
      const { id, kind, x, y } = object;
      const floor = kind === "harbor" ? y + object.height : y + 1;
      requireContent(x + (kind === "harbor" ? object.width : 1) <= width, `${id}: außerhalb der Karte`);
      requireContent(floor < height, `${id}: Boden außerhalb der Karte`);
      requireContent(!solid(x, y), `${id}: steht in einer festen Kachel`);
      if (kind === "harbor") {
        for (let column = x; column < x + object.width; column++) {
          requireContent(solid(column, floor), `${id}: kein Boden bei x=${column}`);
        }
      } else if (kind === "stranded") {
        const animal = speciesById.get(object.species);
        if (!animal) throw new Error(`${id}: unbekannte Art „${object.species}“`);
        if (animal.behavior === "cling") requireContent(solid(x, y - 1), `${id}: keine Decke`);
        else requireContent(solid(x, floor), `${id}: kein fester Boden`);
      } else {
        requireContent(solid(x, floor), `${id}: kein fester Boden`);
      }
      if (kind === "spawn") {
        requireContent(object.when === undefined, `${id}: Startpunkt darf keine Bedingungen haben`);
        requireContent(y + 1 >= content.tuning.player.height, `${id}: Startpunkt zu hoch`);
        for (let dy = 1; dy < content.tuning.player.height; dy++) requireContent(!solid(x, y - dy), `${id}: kein Platz über dem Startpunkt`);
      }
      if (kind === "sluice") {
        requireContent(object.lowersToY > map.startSurfaceY && object.lowersToY < height, `${id}: Zielpegel außerhalb des zulässigen Bereichs`);
      }
      if (object.entrance) checkEntrance(map, object.entrance, id);
      checkStoryLinks(object, id);
    }
  });

  it("gibt jedem Questschritt eine Richtung oder eine Wartezeit, ohne unbekannte Orte zu verraten", () => {
    const { map, quests } = content;
    const mapWidth = map.rows[0]?.length ?? 0;
    const objectIds = new Set(map.objects.map(({ id }) => id));
    for (const quest of quests) {
      const start = quest.start?.on;
      const seenAtStart = start?.on === "objectUsed" ? start.object : undefined;
      for (const { id, target, waitsFor } of quest.steps) {
        const context = `${quest.id}.${id}`;
        expect(target ?? waitsFor, `${context}: Ziel oder Wartezeit fehlt`).toBeDefined();
        if (target?.to === "object") {
          ref(objectIds, target.object, context);
          // Der Schritt „umsetzen“ nennt ausdrücklich das leere Becken am öffentlichen Hafen.
          const namedHarborBasin = quest.id === "herr-direktor" && id === "umsetzen" && target.object === "direktor-hafenbecken";
          requireContent(target.object === seenAtStart || namedHarborBasin, `${context}: unbekannter Ort braucht eine Gegend`);
        } else if (target?.to === "area") {
          const { x, y, width, height, entrance } = target;
          requireContent(x + width <= mapWidth && y + height <= map.rows.length, `${context}: Gegend liegt außerhalb der Karte`);
          requireContent(width * height > 1, `${context}: Gegend verrät das genaue Feld`);
          if (entrance) checkEntrance(map, entrance, context);
        }
      }
    }
  });

  it("verbindet Quests, Entscheidungen, Dialoge und Funksprüche", () => {
    expect(questIds.size).toBeGreaterThan(0);
    for (const quest of content.quests) {
      ids(quest.steps, quest.id);
      checkStoryLinks(quest, quest.id);
    }
    for (const { id, options } of content.decisions) requireContent(new Set(options).size === options.length, `${id}: doppelte Auswahl`);
    for (const dialog of content.texts.dialogs) {
      const nodes = ids(dialog.nodes, dialog.id);
      checkStoryLinks(dialog, dialog.id);
      for (const node of dialog.nodes) {
        const context = `${dialog.id}.${node.id}`;
        if (node.next !== undefined) ref(nodes, node.next, context);
        if (!node.choices) continue;
        requireContent(node.next === undefined, `${context}: next und choices schließen sich aus`);
        requireContent(node.choices.some(({ when }) => when === undefined), `${context}: eine Antwort ohne Bedingung fehlt`);
        ids(node.choices, context);
        for (const { next } of node.choices) if (next !== undefined) ref(nodes, next, context);
      }
    }
    for (const message of content.texts.messages) {
      if (message.repeats) requireContent(message.start?.on !== undefined, `${message.id}: wiederholter Funk braucht ein Ereignis`);
      checkStoryLinks(message, message.id);
    }
  });

  it("ordnet Texte ihren Gegenständen und Questschritten zu", () => {
    const rewardIds = [...rewards.outcomes.flatMap(({ piece, device }) => [piece.item, device.id]), rewards.memento.id];
    expect(Object.keys(content.texts.items).toSorted()).toEqual([...itemIds].toSorted());
    for (const id of rewardIds) ref(itemIds, id, "Belohnungen");
    for (const id of Object.keys(content.texts.quests)) ref(questIds, id, "Questtexte");
    for (const quest of content.quests) {
      const text = content.texts.quests[quest.id];
      // M3 liefert den Text zu Herr Direktor. Sobald er vorhanden ist, gilt dieselbe Prüfung.
      if (text === undefined && quest.id === "herr-direktor") continue;
      expect({ quest: quest.id, steps: Object.keys(text?.steps ?? {}).toSorted() }).toEqual({ quest: quest.id, steps: quest.steps.map(({ id }) => id).toSorted() });
    }
  });
});
