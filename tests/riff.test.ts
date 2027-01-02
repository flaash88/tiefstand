import { describe, expect, it } from "vitest";
import arenaMap from "../content/karten/riff-arena.json";
import { MINUTES_PER_DAY, STEP_SECONDS, type GameContent, type GameState, type InputFrame, type MapFile, type MapObject, type PickupObject } from "../src/contracts";
import { visibleChoices } from "../src/core/dialogs";
import { isHeadUnderWater, overlapsSolid } from "../src/core/movement";
import { isInReach, isPresent } from "../src/core/objects";
import { joinSections } from "../src/core/sections";
import { readSave, writeSave } from "../src/core/saves";
import { SOLO_PLAYER } from "../src/core/soloSession";
import { isClinging, isCrusted, speciesOf, strandedOf } from "../src/core/stranded";
import { testGame } from "../src/core/testGame";
import { loadContent } from "../src/engine/content";
import { requireContent } from "./content-format";

const reef = loadContent();
const { player: tuning, air, water, time } = reef.tuning;

function object(id: string): MapObject {
  const match = reef.map.objects.find((candidate) => candidate.id === id);
  if (!match) throw new Error(`Fundort fehlt im Riff: ${id}`);
  return match;
}

const gate = object("riffschleuse");
if (gate.kind !== "sluice") throw new Error("riffschleuse muss eine Schleuse sein");
const repairCost = gate.repairCost;
const finalSurface = gate.lowersToY;
const bracket = reef.recipes.find(({ id }) => id === "sluice-bracket");
if (!bracket) throw new Error("Rezept für die Schleusenhalterung fehlt");

const repairCounts: Record<string, number> = {};
for (const { item, count } of repairCost) repairCounts[item] = (repairCounts[item] ?? 0) + count;
const neededBrackets = Math.ceil((repairCounts[bracket.result.item] ?? 0) / bracket.result.count);
const rawCosts = { ...repairCounts };
delete rawCosts[bracket.result.item];
for (const { item, count } of bracket.cost) rawCosts[item] = (rawCosts[item] ?? 0) + neededBrackets * count;

type ReefGame = ReturnType<typeof testGame>;

function at(game: ReefGame, id: string): void {
  const { x, y } = object(id);
  game.patchPlayer("a", { position: { x: x + 0.5, y: y + 1 }, velocity: { x: 0, y: 0 }, pose: "idle" });
}

function use(game: ReefGame, id: string): void {
  at(game, id);
  expect(game.focus().nearbyObject).toBe(id);
  game.press("a", { interact: true });
  expect(game.heard("objectUsed").at(-1)?.object).toBe(id);
}

function consent(game: ReefGame): void {
  game.command("a", { type: "repairSluice", sluice: gate.id });
  game.command("a", { type: "setSluiceConsent", sluice: gate.id, consent: true });
  expect(game.rejections()).toEqual([]);
  expect(game.state().water.lowering?.sluice).toBe(gate.id);
}

function openEarly(game: ReefGame): void {
  game.give("a", repairCounts);
  at(game, gate.id);
  consent(game);
  at(game, "start");
}

function finishLowering(game: ReefGame): void {
  at(game, "start");
  game.run(water.loweringSeconds + 2 * STEP_SECONDS);
  expect(game.state().water.lowering).toBeNull();
  expect(game.state().water.surfaceY).toBe(finalSurface);
}

function follow(
  game: ReefGame,
  label: string,
  input: Partial<InputFrame> | (() => Partial<InputFrame>),
  arrived: () => boolean,
  seconds = 12,
): void {
  for (let elapsed = 0; elapsed < Math.ceil(seconds / STEP_SECONDS); elapsed++) {
    if (arrived()) return;
    game.step({ a: typeof input === "function" ? input() : input });
  }
  throw new Error(`${label}: Ziel nicht erreicht, zuletzt ${JSON.stringify(game.player().position)}`);
}

const xOf = (game: ReefGame) => game.player().position.x;
const yOf = (game: ReefGame) => game.player().position.y;
const shaftX = 61;
const tunnelFloor = gate.y + 1;
const ribX = 54;

function downShaft(game: ReefGame): void {
  follow(game, "Leiter im Hafen", { moveX: 1 }, () => xOf(game) >= shaftX + 0.35);
  expect(xOf(game)).toBeLessThan(shaftX + 1);
  follow(game, "Gang unter dem Hafen", { moveY: 1 }, () => yOf(game) >= tunnelFloor - 0.02);
}

function openShortcut(game: ReefGame): void {
  follow(game, "Kalkrippe vom Hafenschacht", { moveX: -1 }, () => xOf(game) <= ribX + 1.65);
  for (const y of [21, 22]) {
    follow(
      game,
      "Kalkrippe abbauen",
      { mine: true, aim: { x: ribX + 0.5, y: y + 0.5 } },
      () => game.world().tileAt(ribX, y) === null,
    );
    game.step();
  }
}

function toGate(game: ReefGame): void {
  follow(game, "Schleuse vom Gang aus", { moveX: -1 }, () => game.focus().nearbyObject === gate.id);
}

function outerToGate(game: ReefGame): void {
  follow(game, "Über den äußeren Riffhang", { moveX: -1 }, () => xOf(game) <= gate.x + 0.65);
  follow(game, "Am äußeren Riffhang zur Schleuse tauchen", { moveY: 1 }, () => game.focus().nearbyObject === gate.id);
}

function upShaft(game: ReefGame): void {
  follow(game, "Leiter vom Gang aus", { moveX: 1 }, () => xOf(game) >= shaftX + 0.35);
  follow(game, "Luft am Hafen", { moveY: -1 }, () => yOf(game) <= object("start").y + 1.05);
}

/** Auf den trockenen Riffstufen genügt ein Sprung, wenn die nächste Kante den Lauf stoppt. */
function climbSteps(game: ReefGame, target: number): void {
  const direction = Math.sign(target - xOf(game));
  let previousX = xOf(game);
  let jump = false;
  follow(game, "Östliche Riffstufen", () => {
    const currentX = xOf(game);
    jump = !jump && Math.abs(currentX - previousX) < 0.001;
    previousX = currentX;
    return { moveX: direction, jump };
  }, () => (target - xOf(game)) * direction <= 0);
}

function enterEastGrotto(game: ReefGame): void {
  follow(game, "Westseite des Hafenschachts", { moveX: 1 }, () => xOf(game) >= 60.1);
  game.step({ a: { moveX: 1, jump: true } });
  follow(game, "Jenseits des Hafenschachts", { moveX: 1 }, () => xOf(game) >= 65);
  expect(yOf(game)).toBeLessThan(12);
  climbSteps(game, 92.4);
  follow(game, "Leiter in die Grotte", { moveY: 1 }, () => yOf(game) > 26.9);
}

const airReserve = 8;
const wrongTurn = 8;
const underwater = (game: ReefGame) => isHeadUnderWater(game.player(), game.world(), tuning);

function measureAir(game: ReefGame) {
  const capacity = game.player().maxAirSeconds;
  let minimum = game.player().airSeconds;
  const step: ReefGame["step"] = (...args) => {
    game.step(...args);
    minimum = Math.min(minimum, game.player().airSeconds);
  };
  return {
    ...game,
    step,
    waitUnderwater(seconds: number) {
      requireContent(underwater(game), "Die Umwegprobe muss unter Wasser beginnen");
      for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) step();
    },
    get minimum() { return minimum; },
    capacity,
  };
}

function isReachable(game: ReefGame, content: GameContent, target: MapObject): boolean {
  return isInReach(content, game.world(), game.player(), target);
}

/** Vom Hafen außen um den westlichen Hang. Start und Ziel kommen aus der Karte. */
function pastBasin(game: ReefGame): void {
  if (game.state().water.surfaceY === finalSurface) {
    follow(game, "Am Boot", { moveX: -1 }, () => xOf(game) <= 40.55);
    game.step({ a: { jump: true } });
    follow(game, "Am Becken hoch", { moveY: -1 }, () => yOf(game) <= 11.1);
    game.step({ a: { jump: true, moveX: -1 } });
  }
}

function westToPickup(game: ReefGame, content: GameContent, target: PickupObject): void {
  pastBasin(game);
  const underKeel = isUnderKeel(target);
  const column = underKeel ? keelWallX : target.x + 0.6;
  follow(game, `Riffhang zu ${target.id}`, { moveX: -1 }, () => xOf(game) <= column || isReachable(game, content, target), 20);
  if (underKeel) {
    follow(game, "Westlich um die Kielkante tauchen", { moveY: 1 }, () => yOf(game) >= keel.y - 0.2);
    follow(game, "Unter der Kielkante zum Fund", { moveX: 1 }, () => isReachable(game, content, target));
  } else {
    follow(game, `Tauchgang zu ${target.id}`, { moveY: 1 }, () => isReachable(game, content, target));
  }
}

const keel = object("kielbogen");
const keelWallX = keel.x - 1.55;
const isUnderKeel = (target: PickupObject) => target.y >= keel.y - 1 && Math.abs(target.x - keel.x) <= 3;

function upOutside(game: ReefGame, target?: PickupObject): void {
  if (target && isUnderKeel(target)) {
    follow(game, "Unter der Kielkante zurück nach Westen", { moveX: -1 }, () => xOf(game) <= keelWallX);
  }
  follow(game, "Zurück an die Wasseroberfläche", { moveY: -1 }, () => !underwater(game));
}

function collectAtReach(game: ReefGame, target: PickupObject): void {
  game.step({ a: { interact: true, aim: { x: target.x + 0.5, y: target.y + 0.5 } } });
  game.step();
  const collected = target.forEach ? game.player().finds ?? [] : game.state().progress.collectedPickups;
  requireContent(collected.includes(target.id), `${target.id}: Aufheben war nicht möglich`);
}

function provePickup(content: GameContent, target: PickupObject, opened: readonly string[]): number {
  const game = testGame(content);
  for (const id of opened) {
    const sluice = content.map.objects.find((candidate) => candidate.kind === "sluice" && candidate.id === id);
    if (sluice?.kind !== "sluice") throw new Error(`Schleuse fehlt: ${id}`);
    game.give("a", Object.fromEntries(sluice.repairCost.map(({ item, count }) => [item, count])));
    at(game, id);
    game.command("a", { type: "repairSluice", sluice: id });
    game.command("a", { type: "setSluiceConsent", sluice: id, consent: true });
    at(game, "start");
    game.run(water.loweringSeconds + 2 * STEP_SECONDS);
    requireContent(game.state().water.surfaceY === sluice.lowersToY, `${id}: Zielpegel wurde nicht erreicht`);
  }
  const phase = opened.at(-1) ?? "vor dem Absenken";
  requireContent(isPresent(game.state(), target), `${target.id} fehlt im Abschnitt ${phase}`);
  game.dress("a", { "air-pouch": 1 });
  game.run(air.refillSeconds);
  const trip = measureAir(game);
  // Für Funde an neuen Stellen kommt der dortige Weg hinzu. Die Suche prüft ihn mit Spielereingaben.
  requireContent(target.x < object("start").x, `${target.id}: Tauchroute für den Fund ergänzen`);
  westToPickup(trip, content, target);
  collectAtReach(trip, target);
  upOutside(trip, target);
  requireContent(trip.minimum >= airReserve, `${target.id} (${phase}): nur ${trip.minimum.toFixed(2)} s Restluft`);
  return game.counts()[target.contents.item] ?? 0;
}

const stages = reef.map.objects.filter((entry) => entry.kind === "sluice").toSorted((a, b) => a.lowersToY - b.lowersToY);
const waterPhases = Array.from({ length: stages.length + 1 }, (_, index) => stages.slice(0, index).map(({ id }) => id));

describe("K10: Funde bleiben nach dem Absenken erreichbar", () => {
  it("prüft jede als Fund platzierte Waffe und jedes gefundene Hilfsmittel an allen Pegeln des Riffs", () => {
    const equipment = new Set(reef.items.filter(({ kind }) => kind === "weapon" || kind === "gadget").map(({ id }) => id));
    const pickups = reef.map.objects.filter((entry): entry is PickupObject => entry.kind === "pickup" && equipment.has(entry.contents.item));
    expect(waterPhases[0]).toEqual([]);
    for (const opened of waterPhases) {
      for (const pickup of pickups) {
        requireContent(provePickup(reef, pickup, opened) === pickup.contents.count, `${pickup.id}: falscher Ertrag`);
      }
    }
  });

  it("der Fund am Kielbogen liegt zuerst im Wasser und nach der Schleuse frei", () => {
    const game = testGame(reef);
    const target = object("ruderblatt-kielbogen");
    expect(game.world().isWet(target.x, target.y)).toBe(true);
    openEarly(game);
    finishLowering(game);
    expect(game.world().isWet(target.x, target.y)).toBe(false);
  });

  it("gibt das Ruderblatt jeder Figur genau einmal", () => {
    const game = testGame(reef, ["a", "b"]);
    const target = object("ruderblatt-kielbogen");
    const position = { x: target.x + 0.5, y: target.y + 1 };
    for (const id of ["a", "b"]) {
      game.patchPlayer(id, { position });
      game.press(id, { interact: true, aim: position });
      game.press(id, { interact: true, aim: position });
      expect(game.counts(id)["oar-blade"]).toBe(1);
      expect(game.player(id).finds).toEqual([target.id]);
    }
  });

  it("erreicht und hebt einen Probefund an einer bestehenden Fundstelle nass und trocken auf", () => {
    const cache = object("wrackblech-west");
    if (cache.kind !== "pickup") throw new Error("Probefund fehlt");
    // Nur im Test wird eine fertige Waffe in den vorhandenen Fund gelegt.
    const target = { ...cache, contents: { item: "boat-hook", count: 1 } };
    const content = { ...reef, map: { ...reef.map, objects: reef.map.objects.map((entry) => entry.id === target.id ? target : entry) } };
    expect(waterPhases.map((opened) => provePickup(content, target, opened))).toEqual(waterPhases.map(() => 1));
    const lost = { ...target, when: [{ is: "not", condition: { is: "sluiceOpened", sluice: gate.id } }] } as const;
    expect(() => provePickup(content, lost, [gate.id])).toThrow(`${target.id} fehlt im Abschnitt ${gate.id}`);
  });
});

const kits = [
  { name: "einfache Ausrüstung", items: {}, food: false },
  { name: "Lufttasche", items: { "air-pouch": 1 }, food: false },
  { name: "Lufttasche und Algensuppe", items: { "air-pouch": 1, "algae-soup": 1 }, food: true },
] as const;
const reefTrips = [
  { name: "Schleuse am Riffhang", main: true, shortcut: null, out: outerToGate, back: upOutside },
  { name: "Schleuse durch den vorbereiteten Hafenschacht", main: true, shortcut: "prepared", out: (game: ReefGame) => { downShaft(game); toGate(game); }, back: upOutside },
  { name: "Kalkrippe und Schleuse in einem Tauchgang", main: true, shortcut: "sameDive", out: (game: ReefGame) => {
    downShaft(game);
    openShortcut(game);
    toGate(game);
    const mined = game.heard("tileMined");
    requireContent(mined.length === 2 && [21, 22].every((y) => mined.some((tile) => tile.x === ribX && tile.y === y)), "Beide Kacheln der Kalkrippe müssen beim Tauchgang abgebaut werden");
    requireContent(game.focus().nearbyObject === gate.id, "Die Schleuse muss nach der Kalkrippe erreichbar sein");
    game.step({ a: { interact: true, aim: { x: gate.x + 0.5, y: gate.y + 0.5 } } });
    requireContent(game.heard("objectUsed").at(-1)?.object === gate.id, "Die Schleuse muss sich im selben Tauchgang benutzen lassen");
    requireContent(game.heard("playerLeftWater").length === 0, "Vor der Schleuse darf die Figur noch nicht auftauchen");
  }, back: upOutside },
  { name: "Fund am Kielbogen", main: false, shortcut: null, out: (game: ReefGame) => {
    const target = object("treibholz-kielbogen");
    if (target.kind !== "pickup") throw new Error("Fund am Kielbogen fehlt");
    westToPickup(game, reef, target);
    collectAtReach(game, target);
  }, back: (game: ReefGame) => {
    const target = object("treibholz-kielbogen");
    if (target.kind !== "pickup") throw new Error("Fund am Kielbogen fehlt");
    upOutside(game, target);
  } },
  { name: "Fund in der Lotnische", main: false, shortcut: null, out: (game: ReefGame) => {
    const target = object("segel-lotnische");
    if (target.kind !== "pickup") throw new Error("Fund in der Lotnische fehlt");
    downShaft(game);
    follow(game, "Vom Schacht zur Lotnische", { moveX: 1 }, () => isReachable(game, reef, target));
    collectAtReach(game, target);
  }, back: (game: ReefGame) => {
    follow(game, "Von der Lotnische zurück zur Leiter", { moveX: -1 }, () => xOf(game) <= shaftX + 0.6);
    upShaft(game);
  } },
] as const;

describe("K10: Luftreserve auf den Riffwegen", () => {
  it.each(reefTrips.flatMap((route) => kits.map((kit) => ({ route, kit }))))("$route.name mit $kit.name", ({ route, kit }) => {
    const probes = [0, wrongTurn].map((delay) => {
      const game = testGame(reef);
      game.dress("a", { ...(route.shortcut !== null && { pickaxe: 1 }), ...kit.items });
      game.step();
      if (kit.food) {
        const soup = reef.items.find(({ id }) => id === "algae-soup");
        if (soup?.kind !== "food") throw new Error("Algensuppe fehlt");
        game.command("a", { type: "eat", item: soup.id });
        game.run(soup.eatSeconds + 2 * STEP_SECONDS);
      }
      game.run(air.refillSeconds);
      let minimum = game.player().airSeconds;
      if (route.shortcut === "prepared") {
        // Die Rippe lässt sich beim ersten Tauchgang öffnen. Danach oben volltanken und erst dann weiter.
        const preparation = measureAir(game);
        downShaft(preparation);
        openShortcut(preparation);
        preparation.waitUnderwater(delay);
        upShaft(preparation);
        minimum = preparation.minimum;
        game.run(air.refillSeconds);
      }
      const trip = measureAir(game);
      route.out(trip);
      trip.waitUnderwater(delay);
      route.back(trip);
      expect(game.heard("airDepleted")).toEqual([]);
      expect(underwater(game)).toBe(false);
      return { minimum: Math.min(minimum, trip.minimum), capacity: trip.capacity };
    });
    const [usual, delayed] = probes;
    if (!usual || !delayed) throw new Error("Luftproben fehlen");
    const min = Math.min(usual.minimum, delayed.minimum);
    requireContent(min >= airReserve, `${route.name}, ${kit.name}: niedrigste Luftreserve ${min.toFixed(2)} s, erwartet mindestens ${airReserve} s`);
    const fraction = (usual.capacity - usual.minimum) / usual.capacity;
    requireContent(fraction <= (route.main ? 0.6 : 0.9), `${route.name}: ${(fraction * 100).toFixed(1)} % Luft auf regulärer Strecke verbraucht`);
    if (import.meta.env.VITE_TIEFSTAND_STRECKEN === "1") {
      console.warn(`${route.name} · ${kit.name} · ${usual.minimum.toFixed(2)} s, mit Umweg ${delayed.minimum.toFixed(2)} s`);
    }
  });
});

describe("Wege und Luft im Riff", () => {
  it.each(["Riffhang", "Hafenschacht"] as const)("kommt nass über %s zur Schleuse und zurück an die Luft", (route) => {
    const game = testGame(reef);
    if (route === "Hafenschacht") {
      game.give("a", { pickaxe: 1 });
      downShaft(game);
      openShortcut(game);
      toGate(game);
    } else {
      outerToGate(game);
    }
    expect(game.focus().nearbyObject).toBe(gate.id);
    const arrived = game.player().airSeconds;
    expect(arrived).toBeGreaterThan(air.warningSeconds);
    if (route === "Hafenschacht") upShaft(game);
    else follow(game, "Luft am äußeren Riffhang", { moveY: -1 }, () => game.player().airSeconds > arrived);
    expect(game.heard("airDepleted")).toEqual([]);
    expect(game.player().airSeconds).toBeGreaterThan(0);
    game.run(air.refillSeconds);
    expect(game.player().airSeconds).toBe(air.baseSeconds);
  });

  it("sperrt den kurzen Gang ohne Spitzhacke und bietet zwei Stücke losen Kalk an", () => {
    const game = testGame(reef);
    downShaft(game);
    expect(game.world().isWet(ribX + 1, 22)).toBe(true);
    for (const id of ["kalk-an-der-rippe-ost", "kalk-an-der-rippe-west"]) use(game, id);
    expect(game.counts()).toEqual({ limestone: 2 });
    const aim = { x: ribX + 0.5, y: 22.5 };
    game.run(2, { a: { moveX: -1, aim, mine: true } });
    expect(xOf(game)).toBeGreaterThan(ribX + 1);
    expect(game.world().tileAt(ribX, 22)).toBe("brittle-limestone");
    game.give("a", { pickaxe: 1 });
    openShortcut(game);
    toGate(game);
    expect(game.focus().nearbyObject).toBe(gate.id);
  });

  it("geht nach dem Absenken trocken durch den Gang und wieder zum Hafen", () => {
    const game = testGame(reef);
    openEarly(game);
    finishLowering(game);
    game.give("a", { pickaxe: 1 });
    downShaft(game);
    openShortcut(game);
    toGate(game);
    upShaft(game);
    expect(game.heard("playerEnteredWater")).toEqual([]);
    expect(game.player().airSeconds).toBe(air.baseSeconds);
  });
});

it("erreicht den Vorplatz der Arena trocken vom Hafen und kommt zurück", () => {
  const map = joinSections([reef.map, arenaMap as unknown as MapFile], 0);
  const wholeReef = { ...reef, map };
  const boss = map.objects.find(({ id }) => id === "kalkruecken");
  const camp = map.objects.find(({ id }) => id === "kalkruecken-rastpaket");
  if (boss?.kind !== "boss" || !camp) throw new Error("Arena oder Vorplatz fehlt");
  const game = testGame(wholeReef);
  openEarly(game);
  finishLowering(game);
  enterEastGrotto(game);
  follow(game, "Leiter aus der Grotte", { moveY: -1 }, () => yOf(game) <= 23);
  climbSteps(game, camp.x + 0.5);
  expect(isReachable(game, wholeReef, camp)).toBe(true);
  expect(game.world().isWet(camp.x, camp.y)).toBe(false);
  expect(game.state().bosses?.find(({ id }) => id === boss.id)?.mode).toBe("waiting");
  climbSteps(game, 97.5);
  expect(game.heard("airDepleted")).toEqual([]);
});

const caches = ["wrackblech-west", "wrackblech-ost"] as const;

function mineLimestone(game: ReefGame, target: number, cache: PickupObject): void {
  const limestone = reef.tiles.find(({ id }) => id === "limestone");
  if (!limestone?.mining) throw new Error("Kalk muss mit der Hand abbaubar sein");
  const side = Math.sign(cache.x - object("start").x);
  const { width, height } = game.world();
  for (let y = height - 2; y >= Math.ceil(tuning.height); y--) {
    for (let x = 1; x < width - 1; x++) {
      if ((game.counts().limestone ?? 0) >= target) return;
      if (Math.sign(x - object("start").x) !== side || game.world().tileAt(x, y) !== limestone.id) continue;
      const clearance = Array.from({ length: Math.ceil(tuning.height) }, (_, i) => y - i - 1);
      if (clearance.some((row) => game.world().isSolid(x, row))) continue;

      game.patchPlayer("a", { position: { x: x + 0.5, y }, velocity: { x: 0, y: 0 }, pose: "idle" });
      game.step({ a: { moveY: 1 } });
      const aim = game.focus().targetTile;
      if (aim?.x === x && aim.y === y) game.run(limestone.mining.seconds + STEP_SECONDS, { a: { moveY: 1, mine: true } });
    }
  }
  requireContent((game.counts().limestone ?? 0) >= target, `${cache.id}: zu wenig erreichbarer Kalk`);
}

function gather(game: ReefGame, cacheId: (typeof caches)[number], dry: boolean): void {
  const cache = object(cacheId);
  if (cache.kind !== "pickup") throw new Error(`Kein Materialfund: ${cache.id}`);
  if (dry && cacheId === "wrackblech-ost") {
    enterEastGrotto(game);
    climbSteps(game, cache.x + 0.6);
  } else if (dry) {
    pastBasin(game);
    follow(game, "Über dem Wrackblech", { moveX: -1 }, () => xOf(game) <= cache.x + 0.55);
    follow(game, "Wrackblech am trockenen Riffhang", {}, () => game.focus().nearbyObject === cache.id);
  } else {
    at(game, cache.id);
  }
  expect(game.focus().nearbyObject).toBe(cache.id);
  game.press("a", { interact: true });
  mineLimestone(game, rawCosts.limestone ?? 0, cache);
  for (const [item, count] of Object.entries(rawCosts)) {
    requireContent((game.counts()[item] ?? 0) >= count, `${cache.id}: zu wenig ${item}`);
  }
  expect(game.heard("airDepleted")).toEqual([]);
}

describe("Pflichtmaterial und Fortschritt", () => {
  const stocks = caches.flatMap((cache) => (["nass", "im Absenken", "trocken"] as const).map((phase) => ({ cache, phase })));

  it.each(stocks)("hat bei $cache genug Material ($phase)", ({ cache, phase }) => {
    const game = testGame(reef);
    if (phase !== "nass") openEarly(game);
    if (phase === "im Absenken") game.run(water.loweringSeconds / 2);
    if (phase === "trocken") finishLowering(game);
    expect(game.counts()).toEqual({});
    gather(game, cache, phase === "trocken");
  });

  it("öffnet mit tatsächlich gefundener und abgebauter Ausbeute und findet Veit trocken", () => {
    const game = testGame(reef);
    expect(game.counts()).toEqual({});
    const cache = object("wrackblech-west");
    if (cache.kind !== "pickup") throw new Error("Wrackblech-Fund fehlt");
    follow(game, "Westlich an Eddas Becken vorbei", { moveX: -1 }, () => xOf(game) <= cache.x + 0.55);
    follow(game, "Wrackblech am Riffhang", { moveY: 1 }, () => game.focus().nearbyObject === cache.id);
    game.press("a", { interact: true });
    expect(game.counts()[cache.contents.item]).toBe(cache.contents.count);
    mineLimestone(game, rawCosts.limestone ?? 0, cache);
    at(game, "start");
    for (let i = 0; i < neededBrackets; i++) game.command("a", { type: "craft", recipe: "sluice-bracket" });
    outerToGate(game);
    consent(game);
    game.run(water.loweringSeconds + 1);
    expect(game.state().water.surfaceY).toBe(finalSurface);
    expect(strandedOf(game.state())).toHaveLength(4);
    at(game, "start");
    const voice = object("fundort-veit");
    const stone = object("warmer-stein");
    expect(isPresent(game.state(), voice) && isPresent(game.state(), stone)).toBe(true);
    expect(Math.hypot(voice.x - stone.x, voice.y - stone.y)).toBeLessThan(4);
    expect(game.world().isWet(voice.x, voice.y)).toBe(false);
    enterEastGrotto(game);
    climbSteps(game, voice.x + 0.6);
    expect(game.focus().nearbyObject).toBe(voice.id);
    use(game, voice.id);
    endDialogs(game);
    use(game, voice.id);
    endDialogs(game);
    expect(game.state().progress.foundVoices).toContain("veit");
    expect(game.state().progress.endedDialogs).toContain("veit-handschuh");
    expect(status(game, loweringQuest)).toMatchObject({ status: "done", step: null });
    expect(game.heard("airDepleted")).toEqual([]);
    expect(game.heard("attackSwung")).toEqual([]);
    expect(game.heard("playerHurt")).toEqual([]);
  });
});

describe("K8: Gestrandete nach der ersten Schleuse", () => {
  it("hat vor dem Absenken keine und danach vier auf trockenem Grund mit Wasser in Reichweite", () => {
    const game = testGame(reef);
    game.run(1);
    expect(strandedOf(game.state())).toEqual([]);
    openEarly(game);
    at(game, gate.id);
    game.run(water.loweringSeconds + 2 * STEP_SECONDS);
    game.run(1);

    const actors = strandedOf(game.state());
    expect(actors.map(({ species }) => species).toSorted()).toEqual(["lime-urchin", "lime-urchin", "salt-crab", "spitting-star"]);
    const world = game.world();
    const voice = object("fundort-veit");
    for (const actor of actors) {
      const species = speciesOf(reef, actor);
      if (!species) throw new Error(`Art ${actor.species} fehlt`);
      const { x, y } = actor.position;
      requireContent(!overlapsSolid(actor.position, world, species), `${actor.id} steckt im Fels`);
      requireContent(!world.isUnderWater(x, y - species.height / 2), `${actor.id} steckt im Wasser`);
      requireContent(Math.hypot(x - voice.x, y - voice.y) > species.sight, `${actor.id} steht zu nah an Veit`);
      if (species.behavior === "cling") {
        requireContent(isClinging(actor, species, world), `${actor.id} hängt nicht an einer Decke`);
        requireContent(!world.isUnderWater(x, y + 1), `${actor.id} spuckt direkt ins Wasser`);
      }
      if (!isCrusted(actor)) continue;
      const neighbors = Array.from({ length: 81 }, (_, index) => Math.floor(x) + index - 40);
      const wet = neighbors.some((tx) => {
        for (let ty = world.top; ty < world.height; ty++) {
          if (Math.hypot(tx + 0.5 - x, ty + 0.5 - y) <= 40 && world.isWet(tx, ty)) return true;
        }
        return false;
      });
      requireContent(wet, `${actor.id} hat kein Wasser im Umkreis von 40 Feldern`);
    }
    expect(game.heard("strandedAnnounced")).toEqual([]);
    expect(game.heard("playerHurt")).toEqual([]);
  });

  it("weicht die erste Kruste mit dem Schwall aus dem Restsee auf", () => {
    const game = testGame(reef);
    openEarly(game);
    at(game, gate.id);
    game.run(water.loweringSeconds + 1);
    const crab = strandedOf(game.state()).find(({ species }) => species === "salt-crab");
    if (!crab) throw new Error("Die erste Salzkrabbe fehlt");
    expect(isCrusted(crab)).toBe(true);
    expect(game.world().isWet(73, 17)).toBe(true);
    expect(game.world().isWet(71, 18)).toBe(false);
    game.patchPlayer("a", { position: { x: 71.4, y: 19 }, velocity: { x: 0, y: 0 } });
    game.run(1, { a: { mine: true, aim: { x: 72.5, y: 17.5 } } });
    expect(game.heard("tileMined")).toContainEqual({ player: "a", x: 72, y: 17, tile: "limestone" });
    expect(game.heard("waterSpilled")).toContainEqual({ at: { x: 72, y: 17 }, cells: expect.any(Number) });
    expect(game.heard("crustChanged")).toContainEqual(expect.objectContaining({ actor: crab.id, change: "dissolved" }));
    expect(game.heard("attackSwung")).toEqual([]);
  });
});

const director = "herr-direktor";
const chess = "ein-zug-pro-tag";
const repairQuest = "riffschleuse-reparieren";
const loweringQuest = "riffschleuse-absenken";
const status = (game: ReefGame, id: string) => game.state().progress.quests.find(({ quest }) => quest === id);

function chessMove(game: ReefGame, choice: "bauer" | "springer"): void {
  use(game, "schachbrett");
  const running = game.state().dialogs[0];
  expect(running?.dialog).toBe("schachbrett");
  if (!running) throw new Error("Schachdialog ist nicht offen");
  game.command("a", { type: "chooseInDialog", dialog: running.dialog, node: running.node, choice });
  const reply = game.state().dialogs[0];
  if (!reply) throw new Error("Antwort am Brett fehlt");
  game.command("a", { type: "advanceDialog", dialog: reply.dialog, node: reply.node });
  expect(game.state().dialogs).toEqual([]);
  expect(status(game, chess)?.step).toBe("abwarten");
}

/** Beendet die Gespräche, die bei der Questbenutzung aufgehen. Die letzte sichtbare Antwort führt weiter. */
function endDialogs(game: ReefGame): void {
  for (let i = 0; i < 20; i++) {
    const running = game.state().dialogs[0];
    if (!running) return;
    const { dialog, node } = running;
    const choice = visibleChoices(reef, game.state(), running).at(-1);
    game.command("a", choice
      ? { type: "chooseInDialog", dialog, node, choice: choice.id }
      : { type: "advanceDialog", dialog, node });
  }
  throw new Error("Das Gespräch endet nicht");
}

describe("Die Aufgabe am Funk und an der Schleuse", () => {
  it("führt vom Funkgerät über die Reparatur bis in die Gegend von Veit", () => {
    const game = testGame(reef);
    game.step();
    expect(status(game, repairQuest)?.step).toBe("funkgeraet");
    use(game, "funkgeraet");
    expect(status(game, repairQuest)?.step).toBe("funkgeraet");
    endDialogs(game);
    game.runUntil(() => status(game, repairQuest)?.step === "reparieren");

    game.give("a", repairCounts);
    at(game, gate.id);
    game.command("a", { type: "repairSluice", sluice: gate.id });
    expect(status(game, repairQuest)?.status).toBe("done");
    expect(status(game, loweringQuest)?.step).toBe("absenken");
    game.command("a", { type: "setSluiceConsent", sluice: gate.id, consent: true });
    expect(status(game, loweringQuest)?.step).toBe("veit-suchen");
    expect(reef.quests.find(({ id }) => id === loweringQuest)?.steps.at(-1)?.target?.to).toBe("area");
  });

  it("holt den Suchschritt mit einem alten Spielstand nach bereits geöffneter Schleuse nach", () => {
    const game = testGame(reef);
    openEarly(game);
    finishLowering(game);
    const old = {
      ...game.state(),
      players: [{ ...game.player(), id: SOLO_PLAYER }],
      progress: { ...game.state().progress, quests: [{ quest: repairQuest, status: "done", step: null }] },
    } satisfies GameState;
    const restored = readSave(writeSave(old, "2026-01-01T00:00:00.000Z"), reef);
    if (!("state" in restored)) throw new Error(`Spielstand ist ${restored.problem}`);
    const resumed = testGame(reef, [SOLO_PLAYER]);
    resumed.patch(restored.state);
    resumed.step();
    expect(status(resumed, loweringQuest)?.step).toBe("veit-suchen");
  });
});

const questCases = [
  ["vorher", "bauer"],
  ["währenddessen", "springer"],
  ["danach", "bauer"],
] as const;

const chessWait = reef.quests.find(({ id }) => id === chess)?.steps.find(({ id }) => id === "abwarten")?.waitsFor;

describe("Frühes Öffnen der Schleuse", () => {
  it.each(questCases)("beendet beide Quests, wenn sie %s begonnen werden", (phase, choice) => {
    const game = testGame(reef);
    if (phase !== "vorher") openEarly(game);
    if (phase === "danach") finishLowering(game);

    use(game, "direktor-riffbecken");
    endDialogs(game);
    chessMove(game, choice);
    expect(status(game, director)?.step).toBe(phase === "vorher" ? "pegel-abwarten" : "bergen");
    if (phase === "vorher") openEarly(game);
    expect(status(game, director)?.step).toBe("bergen");

    // Auch nach Wiederherstellen des Zwischenstands bleiben der Funk und beide Questschritte erreichbar.
    const restored = JSON.parse(JSON.stringify(game.state())) as GameState;
    const resumed = testGame(reef);
    resumed.patch(restored);
    finishLowering(resumed);
    const pool = object("direktor-riffbecken");
    expect(resumed.world().isWet(pool.x, pool.y)).toBe(true);
    use(resumed, pool.id);
    endDialogs(resumed);
    expect(status(resumed, director)?.step).toBe("umsetzen");
    use(resumed, "direktor-hafenbecken");
    endDialogs(resumed);
    expect(status(resumed, director)).toMatchObject({ status: "done", step: null });
    expect(isPresent(resumed.state(), object("direktor-im-hafen"))).toBe(true);

    use(resumed, "direktor-im-hafen");
    resumed.command("a", { type: "chooseInDialog", dialog: "direktor-im-hafen", node: "becken", choice: "beleidigen" });
    expect(resumed.state().progress.decisions["direktor-beleidigt"]).toBe("ja");
    endDialogs(resumed);

    const message = reef.texts.messages.find(({ id }) => id === `gegenzug-auf-${choice}`);
    if (!message) throw new Error("Gegenzug fehlt in den Funksprüchen");
    expect(chessWait).toEqual({ on: "hour", hour: 19 });
    expect(message.start?.on).toEqual(chessWait);
    const from = resumed.state().clock.minuteOfDay;
    resumed.run(secondsUntilDusk(from) + minuteSeconds(19 * 60 - Math.max(from, dusk.until)) + message.delaySeconds + 1);
    expect(resumed.state().progress.receivedMessages).toContain(message.id);
    expect(status(resumed, chess)).toMatchObject({ status: "done", step: null });
    expect(isPresent(resumed.state(), object("schachbrett-nach-gegenzug"))).toBe(true);
  });
});

const minuteSeconds = (minutes: number) => minutes * time.dayLengthSeconds / MINUTES_PER_DAY;
/** Bis dahin läuft die Uhr am ersten Abend langsamer. */
const dusk = time.firstEvening ?? { until: time.startMinuteOfDay, seconds: 0 };
const secondsUntilDusk = (from: number) => dusk.seconds * Math.max(0, dusk.until - from) / (dusk.until - time.startMinuteOfDay || 1);

describe("Bauen und den Rückweg freihalten", () => {
  const aimAt = (x: number, y: number) => ({ x: x + 0.5, y: y + 0.5 });

  it("holt aus der selbst gebauten Plankenwand je einen Steg zurück und macht den Ausgang frei", () => {
    // Wo die Wand steht, steht sonst das Bett.
    const game = testGame({ ...reef, map: { ...reef.map, objects: reef.map.objects.filter(({ kind }) => kind !== "bed") } });
    game.patch({ placed: [] }); // Hier steht sonst auch die Startwerkbank.
    use(game, "kiste");
    use(game, "holz-44-13");
    at(game, "start");
    for (let i = 0; i < 3; i++) game.command("a", { type: "craft", recipe: "plank-platform" });
    expect(game.counts()["plank-platform"]).toBe(6);
    game.command("a", { type: "selectPlaceable", item: "plank-platform" });
    game.patchPlayer("a", { position: { x: 52.5, y: 8 } });

    for (const [x, y] of [[51, 7], [53, 7], [51, 6], [53, 6], [51, 5], [52, 5]] as const) {
      game.step({ a: { build: true, aim: aimAt(x, y) } });
      expect(game.world().tileAt(x, y)).toBe("planks");
    }

    game.run(0.5, { a: { moveX: 1 } });
    expect(xOf(game)).toBeLessThan(53);
    expect(game.counts()["plank-platform"]).toBeUndefined();

    const mining = reef.tiles.find(({ id }) => id === "planks")?.mining;
    if (!mining) throw new Error("Gebaute Planken haben keinen Abbau");
    for (const [index, y] of [7, 6].entries()) {
      game.run(mining.seconds + STEP_SECONDS, { a: { mine: true, aim: aimAt(53, y) } });
      expect(game.world().tileAt(53, y)).toBeNull();
      expect(game.counts()["plank-platform"]).toBe(index + 1);
    }

    game.run(0.5, { a: { moveX: 1 } });
    expect(xOf(game)).toBeGreaterThan(54);
  });

  it("reicht beim Bauen sechs Felder weit, nicht weiter", () => {
    const game = testGame(reef);
    game.give("a", { "plank-platform": 2 });
    game.command("a", { type: "selectPlaceable", item: "plank-platform" });
    game.patchPlayer("a", { position: { x: 54.5, y: 8 } });
    game.step({ a: { aim: aimAt(61, 7) } });
    expect(game.focus().buildPreview?.problem).toBe("tooFar");
    game.step({ a: { build: true, aim: aimAt(60, 7) } });
    expect(game.world().tileAt(60, 7)).toBe("planks");
  });

  it("lässt das feste Hafendeck selbst mit der Spitzhacke stehen", () => {
    const game = testGame(reef);
    game.give("a", { pickaxe: 1 });
    const spawn = object("start");
    const deck = { x: spawn.x, y: spawn.y + 1 };
    const installed = reef.tiles.find(({ id }) => id === "harbor-deck");
    expect(installed).toMatchObject({ solid: true });
    expect(installed?.mining).toBeUndefined();
    game.run(1, { a: { mine: true, aim: aimAt(deck.x, deck.y) } });
    expect(game.world().tileAt(deck.x, deck.y)).toBe("harbor-deck");
    expect(game.heard("tileMined")).toEqual([]);
  });
});

describe("Kleine Veränderung im Pegelhaus", () => {
  const stool = object("hocker");
  const untilMorning = dusk.seconds + minuteSeconds(24 * 60 - dusk.until + 6 * 60);
  const loaded = (state: GameState) => {
    const result = readSave(writeSave(state, "2026-01-01T00:00:00.000Z"), reef);
    if ("problem" in result) throw new Error(`Spielstand nicht lesbar: ${result.problem}`);
    return result.state;
  };

  it("kommt erst am nächsten Morgen, bleibt und übersteht das Laden", { timeout: 20000 }, () => {
    const game = testGame(reef, [SOLO_PLAYER]);
    const { x, y } = object("funkgeraet");
    game.patchPlayer(SOLO_PLAYER, { position: { x: x + 0.5, y: y + 1 } });
    game.command(SOLO_PLAYER, { type: "tuneRadio", radio: "funkgeraet", frequency: 1284 });
    expect(game.rejections()).toEqual([]);

    game.run(untilMorning - 1);
    expect(isPresent(game.state(), stool)).toBe(false);
    expect(isPresent(loaded(game.state()), stool)).toBe(false);

    game.run(2);
    expect(game.state().progress.receivedMessages).toContain("schwimmkurs-morgen");
    expect(isPresent(game.state(), stool)).toBe(true);
    expect(isPresent(loaded(game.state()), stool)).toBe(true);

    game.run(time.dayLengthSeconds);
    expect(isPresent(game.state(), stool)).toBe(true);
  });

  it("bleibt aus, wenn niemand den Sender gefunden hat", () => {
    const game = testGame(reef);
    game.run(untilMorning + 2);
    expect(isPresent(game.state(), stool)).toBe(false);
  });
});

describe("Herr Direktor erinnert sich", () => {
  it.each(["gruessen", "weiter", "beleidigen"])("speichert die Bemerkung nur bei der passenden Wahl: %s", choice => {
    const game = testGame(reef, [SOLO_PLAYER]);
    const talk = (answer: string) => {
      const { x, y } = object("direktor-riffbecken");
      game.patchPlayer(SOLO_PLAYER, { position: { x: x + 0.5, y: y + 1 } });
      game.press(SOLO_PLAYER, { interact: true });
      game.command(SOLO_PLAYER, { type: "chooseInDialog", dialog: "direktor-nass", node: "becken", choice: answer });
      const reply = game.state().dialogs[0];
      if (reply) game.command(SOLO_PLAYER, { type: "advanceDialog", dialog: reply.dialog, node: reply.node });
      expect(game.rejections()).toEqual([]);
    };
    talk(choice);
    expect(game.state().progress.decisions["direktor-beleidigt"]).toBe(choice === "beleidigen" ? "ja" : undefined);
    talk("beleidigen");
    talk("gruessen");
    const loaded = readSave(writeSave(game.state(), "2027-01-01T10:00:00.000Z"), reef);
    if (!("state" in loaded)) throw new Error(loaded.problem);
    expect(loaded.state.progress.decisions["direktor-beleidigt"]).toBe("ja");
    expect(loaded.state.progress.memories?.filter(m => m.decision === "direktor-beleidigt")).toHaveLength(1);
  });
});
