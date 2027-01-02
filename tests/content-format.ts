type Check = (value: unknown, path: string) => void;

export function requireContent(valid: boolean, message: string): void {
  if (!valid) throw new Error(message);
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function record(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${path}: Objekt erwartet`);
  return value;
}

function shape(required: Record<string, Check>, optional: Record<string, Check> = {}): Check {
  return (value, path) => {
    const fields = record(value, path);
    for (const [name, check] of Object.entries(required)) check(fields[name], `${path}.${name}`);
    for (const [name, field] of Object.entries(fields)) {
      if (Object.hasOwn(required, name)) continue;
      const check = Object.hasOwn(optional, name) ? optional[name] : undefined;
      if (!check) throw new Error(`${path}.${name}: unbekanntes Feld`);
      check(field, `${path}.${name}`);
    }
  };
}

function list(check: Check, min = 0): Check {
  return (value, path) => {
    if (!Array.isArray(value) || value.length < min) throw new Error(`${path}: Liste mit mindestens ${min} Einträgen erwartet`);
    value.forEach((entry: unknown, index) => check(entry, `${path}[${index}]`));
  };
}

function dictionary(check: Check): Check {
  return (value, path) => {
    for (const [key, entry] of Object.entries(record(value, path))) check(entry, `${path}.${key}`);
  };
}

function oneOf(...options: readonly string[]): Check {
  return (value, path) => {
    requireContent(typeof value === "string" && options.includes(value), `${path}: ${options.join(" oder ")} erwartet`);
  };
}

function tagged(tag: string, variants: Record<string, Record<string, Check>>, required: Record<string, Check> = {},
  optional: Record<string, Check> = {}, variantOptions: Record<string, Record<string, Check>> = {}): Check {
  return (value, path) => {
    const key = record(value, path)[tag];
    if (typeof key !== "string" || !Object.hasOwn(variants, key)) throw new Error(`${path}.${tag}: unbekannter Typ ${String(key)}`);
    shape({ [tag]: oneOf(key), ...required, ...variants[key] }, { ...optional, ...variantOptions[key] })(value, path);
  };
}

function numberIn(min: number, max: number, integer = false): Check {
  return (value, path) => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
      throw new Error(`${path}: ${integer ? "ganze Zahl" : "Zahl"} zwischen ${min} und ${max} erwartet`);
    }
  };
}

const checkText: Check = (value, path) => {
  requireContent(typeof value === "string" && value.trim().length > 0, `${path}: Text erwartet`);
};
const checkId: Check = (value, path) => {
  requireContent(typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), `${path}: Kennung erwartet`);
};
const bool: Check = (value, path) => {
  requireContent(typeof value === "boolean", `${path}: Wahrheitswert erwartet`);
};
const row: Check = (value, path) => {
  requireContent(typeof value === "string" && value.length > 0, `${path}: Kartenzeile erwartet`);
};
const speaker: Check = (value, path) => {
  if (value !== null) checkId(value, path);
};
const zeroOrMore = numberIn(0, Infinity);
const positive = numberIn(Number.MIN_VALUE, Infinity);
const whole = numberIn(0, Infinity, true);
const count = numberIn(1, Infinity, true);
const ratio = numberIn(0, 1);
const hour = numberIn(0, 23, true);
const lines = list(checkText);
const stackFields = { item: checkId, count };
const stack = shape(stackFields);
const tilePosition = shape({ x: whole, y: whole });
const behavior = oneOf("scuttle", "cling", "roll");

const trigger = tagged("on", {
  gameStart: {}, hour: { hour }, itemCollected: { item: checkId }, itemCrafted: { recipe: checkId },
  objectUsed: { object: checkId }, sluiceRepaired: { sluice: checkId }, waterLoweringStarted: { sluice: checkId },
  waterLoweringFinished: { sluice: checkId }, voiceFound: { voice: checkId }, messageReceived: { message: checkId }, dialogEnded: { dialog: checkId },
  radioTuned: { radio: checkId, frequency: count }, strandedSettled: {},
}, {}, {}, { strandedSettled: { behavior, outcome: oneOf("defeated", "rescued") } });

function condition(value: unknown, path: string): void {
  conditionCheck(value, path);
}
const conditions = list(condition);
const conditionCheck = tagged("is", {
  decided: { decision: checkId }, quest: { quest: checkId, status: oneOf("active", "done", "missed") }, sluiceRepaired: { sluice: checkId },
  sluiceOpened: { sluice: checkId }, stationBuilt: { station: checkId }, basin: { wheel: checkId, stands: oneOf("full", "empty") }, collected: { pickup: checkId }, voiceFound: { voice: checkId }, messageReceived: { message: checkId },
  dialogEnded: { dialog: checkId }, bossLost: { boss: checkId, times: count }, hasItems: stackFields, playersAtLeast: { count }, bossSettled: { boss: checkId }, not: { condition }, any: { conditions },
}, {}, {}, { decided: { option: checkId }, bossLost: { section: zeroOrMore } });

const cueFields = shape({}, { on: trigger, when: conditions });
const cue: Check = (value, path) => {
  cueFields(value, path);
  const fields = record(value, path);
  requireContent(fields.on !== undefined || fields.when !== undefined, `${path}: on oder when erwartet`);
};

const effects = list(tagged("do", {
  decide: { decision: checkId, option: checkId }, giveItems: stackFields, takeItems: stackFields,
  startQuest: { quest: checkId }, startDialog: { dialog: checkId }, sendMessage: { message: checkId },
}));
const choices = list(shape({ id: checkId, text: checkText }, { when: conditions, effects, next: checkId }), 1);
const nodes = list(shape({ id: checkId, speaker, lines }, { next: checkId, choices, needsAll: bool, mood: oneOf("laughing", "silent") }), 1);
const area = shape({ x: whole, y: whole, width: count, height: count });
const objects = list(tagged("kind", {
  blueprint: { look: checkId }, spawn: {}, radio: {}, harbor: { width: count, height: count }, sluice: { repairCost: list(stack), lowersToY: whole },
  voice: { voice: checkId }, stranded: { species: checkId }, boss: {
    boss: checkId, arena: area, floor: shape({ from: whole, to: whole }), outside: tilePosition, building: area, homeX: zeroOrMore,
  }, pickup: { contents: stack }, prop: { look: checkId, usable: bool }, bed: {}, wheel: { basin: area, seconds: positive },
}, { id: checkId, x: whole, y: whole }, { when: conditions, entrance: tilePosition }, { pickup: { forEach: bool }, sluice: { isLast: bool }, boss: { pillars: list(zeroOrMore), basin: area, grazing: list(tilePosition, 1) } }));

const questTarget = tagged("to", {
  object: { object: checkId },
  area: { x: whole, y: whole, width: count, height: count },
}, {}, {}, { area: { entrance: tilePosition } });
const questWait = shape({ on: oneOf("hour"), hour });

const zones = list(tagged("kind", {
  core: {}, work: { tiles: list(checkId, 1) }, basin: {},
}, { id: checkId, x: whole, y: whole, width: count, height: count }, {}, { core: { keepsWater: bool } }));

export const mapFormat = shape({
  id: checkId, name: checkText, stage: count, startSurfaceY: numberIn(-Infinity, Infinity, true), legend: dictionary(checkId), rows: list(row, 1), objects,
}, { zones, workbench: tilePosition, x: numberIn(-Infinity, Infinity, true), y: numberIn(-Infinity, Infinity, true) });

const attack = tagged("kind", {
  strike: { activeSeconds: positive, recoverSeconds: zeroOrMore },
  shot: { speed: positive, cycleSeconds: positive },
}, { windupSeconds: positive, damage: positive, reach: positive, knockback: zeroOrMore }, {}, {
  strike: { around: bool, pulls: bool, breaksCrust: bool, knocksDown: bool, wide: bool, counters: shape({}, { wetThrowFactor: positive }) },
  shot: { close: shape({ within: positive, factor: ratio }), leashSeconds: positive },
});
const gadgetUse = tagged("kind", {
  pour: { charges: count, windupSeconds: positive, recoverSeconds: zeroOrMore, fillSeconds: positive, reach: positive, width: positive },
  clamp: { holdSeconds: positive, ropeLength: positive, descendSpeed: positive },
  wedge: { reach: positive, raiseSeconds: positive },
});
const foodBoost = shape({ seconds: positive }, { airBonusSeconds: positive, damageFactor: positive });
const species = shape({
  id: checkId, behavior, width: positive, height: positive, health: count, speed: positive, sight: positive,
  hide: oneOf("shell", "soft"), weakness: oneOf("back", "down"), drops: list(stack, 1),
  attack: shape({
    damage: positive, reach: zeroOrMore, announceSeconds: numberIn(0.4, Infinity),
    attackSeconds: positive, openSeconds: positive, pauseSeconds: positive, knockback: zeroOrMore,
  }, { speed: positive, breaksGuard: bool }),
}, {
  bonus: list(stack, 1), marks: list(checkId, 1), crustHits: count, wetSpeedFactor: ratio,
  wetFlight: shape({ seconds: positive, snapAfterSeconds: zeroOrMore }),
  wetAttack: shape({}, {
    damage: positive, reach: zeroOrMore, announceSeconds: numberIn(0.4, Infinity),
    attackSeconds: positive, openSeconds: positive, pauseSeconds: positive, knockback: zeroOrMore,
  }),
});
const bossAttack = shape({
  damage: positive, announceSeconds: numberIn(0.7, Infinity), attackSeconds: positive, recoverSeconds: positive, knockback: zeroOrMore,
  from: numberIn(-Infinity, Infinity), to: positive, height: positive,
}, { breaksGuard: bool, speed: positive, rocks: count });
const bossSection = shape({
  health: count, width: positive, height: positive, speed: positive, pattern: list(checkId, 1), pauseSeconds: positive,
}, { wetSpeedFactor: ratio, crustHits: count, softHeight: positive, isClosed: bool, bumps: count, dazedSeconds: positive, shoves: bool });
const boss = shape({
  id: checkId, behavior: oneOf("limeback"), wakesWithin: positive, wakeSeconds: positive, openAfterAttacks: count, openSeconds: positive,
  restSeconds: positive, sharedHealthFactor: positive, attacks: dictionary(bossAttack), sections: list(bossSection, 1),
  fates: shape({
    decision: checkId, slay: shape({ option: checkId, effects }),
    release: shape({ option: checkId, effects, needs: shape({ tile: checkId, count }), walkSpeed: positive }),
  }),
}, { rocks: shape({ damage: positive, fallSeconds: positive, width: positive, spread: positive }) });
const difficulty = shape({ damageFactor: positive, airFactor: positive, loses: oneOf("nothing", "gathered", "materials") });
const combat = shape({
  health: count, harborHealPerSecond: positive, restHealPerSecond: positive, graceSeconds: positive,
  dodge: shape({ distance: positive, seconds: positive, cooldownSeconds: positive }),
  crust: shape({ damageFactor: ratio, brokenSeconds: positive, wetSeconds: positive }),
  weakSpotFactor: positive, upgradeFactor: positive, steadySeconds: positive, downSeconds: positive,
  attackers: count, returnDays: count,
  quietRadius: shape({ restPlace: positive, upgradedRestPlace: positive }),
  eating: shape({ cooldownSeconds: positive, healSeconds: positive, speedFactor: ratio }),
  difficulties: shape({ gentle: difficulty, normal: difficulty, harsh: difficulty }),
});

/** Beschriftungen dürfen verschachtelt sein. Die UI prüft die benötigten Schlüssel beim Kompilieren. */
function uiText(value: unknown, path: string): void {
  if (Array.isArray(value)) {
    list(uiText)(value, path);
  } else if (isRecord(value)) {
    dictionary(uiText)(value, path);
  } else {
    checkText(value, path);
  }
}

const bonus = shape({}, {
  damageFactor: positive, reach: count, heavySoonerSeconds: positive, shotSpeedFactor: positive, miningSpeedFactor: positive,
});
const learnedBy = tagged("by", {
  station: {}, material: { item: checkId }, loot: { item: checkId }, blueprint: { object: checkId, place: checkId },
});
const bench = shape({
  station: checkId, width: count, upgrades: list(shape({ cost: list(stack, 1) })),
}, { needsFire: bool });
const forge = shape({
  heatSeconds: positive, coolSeconds: positive, beatSeconds: positive, windowSeconds: positive, blows: count, fineBlows: count,
});
const upgrade = shape({
  id: checkId, item: checkId, step: numberIn(1, 2, true), needs: checkId, cost: list(stack, 1), gives: bonus,
}, { level: count, handiwork: oneOf("forge") });

export const formats: Readonly<Record<string, Check>> = {
  "kacheln.json": shape({ tiles: list(shape({ id: checkId, solid: bool, climbable: bool }, {
    mining: shape({ seconds: positive, power: zeroOrMore, drops: list(stack) }), whenDry: checkId, growth: bool, regrowDays: count, holdsWater: bool, oneWay: bool,
    stands: bool, carries: checkId, turnsTo: checkId, light: positive,
  }), 1) }),
  "gegenstaende.json": shape({ items: list(tagged("kind", {
    material: {}, tool: {}, bag: { slots: count },
    clothing: { slot: oneOf("light"), protectionPercent: numberIn(0, 0), effect: shape({ light: positive }) },
    placeable: { places: checkId },
    fixture: { sets: oneOf("restPlace", "pump", "storage", "tiltStep", "lureStone", "memento", "station") },
    weapon: { slot: oneOf("melee", "ranged"), light: attack, heavy: attack },
    gadget: { use: gadgetUse }, food: { heals: positive, eatSeconds: positive },
  }, { id: checkId }, { stack: count, isImportant: bool, fine: shape({ gives: bonus, refineCost: list(stack, 1) }) }, { tool: { miningPower: zeroOrMore, airBonusSeconds: zeroOrMore, fits: shape({ weapon: checkId, throwFactor: positive }) }, placeable: { mirrored: checkId }, fixture: {
    bench, takeSeconds: positive, tilt: shape({ fields: numberIn(1, 3, true), steepness: ratio }), lure: shape({ pushSpeed: positive, hearing: positive, seconds: positive }),
  }, food: { boost: foodBoost } }), 1) }),
  "rezepte.json": shape({
    recipes: list(shape({ id: checkId, station: oneOf("anywhere", "harbor"), cost: list(stack), result: stack }, {
      needs: checkId, level: count, learnedBy, handiwork: oneOf("forge"), group: oneOf("tool", "diving", "weapon", "building", "furniture", "food", "clothing"),
    })),
  }, { upgrades: list(upgrade), stations: list(shape({ id: checkId, cost: list(stack, 1) })) }),
  "gegner.json": shape({ species: list(species) }),
  "kleidung.json": shape({
    station: oneOf("sewing-table"),
    pieces: list(tagged("slot", {
      head: { effect: shape({ saltStormSightTiles: count }) },
      chest: { effect: shape({ jellyfishAndMorayAirSavedSeconds: positive }) },
      legs: { effect: shape({ climbSpeedFactor: positive }) },
      feet: { effect: shape({ hearingRangeFactor: numberIn(0, 1) }) },
    }, { id: checkId, protectionPercent: numberIn(1, 10, true), cost: list(stack, 1) }), 4),
  }),
  "beute.json": shape({
    materials: list(checkId, 1),
    rules: shape({
      bonusFor: list(oneOf("weakness", "rescue"), 1), bonusLimitPerEncounter: count, rememberBonusOnReload: bool,
      freeLootForSecondFirstCraft: bool, maxEncountersPerItem: count,
    }),
    encounters: list(shape({
      id: checkId, stage: count, drop: checkId, bonus: shape({ trigger: checkId, drop: checkId }),
    }), 1),
    returnsStolenOnly: list(checkId),
    prices: list(shape({ id: checkId, availability: oneOf("f16", "after-playtest", "later"), cost: list(stack, 1) }, {
      station: oneOf("harbor"), oncePerPlayer: bool,
    }), 1),
    firstUpgrade: shape({ regionalMaterialCount: count, lootCount: count, lootByEquipment: dictionary(checkId) }),
  }),
  "bosse.json": shape({ bosses: list(boss) }),
  "kalkruecken-belohnungen.json": shape({
    boss: checkId, upgrades: list(checkId, 1),
    outcomes: list(shape({
      option: checkId, piece: stack, effect: checkId,
      device: shape({ id: checkId, station: oneOf("harbor"), cost: list(stack, 1) }),
    }), 2),
    memento: shape({ id: checkId, station: oneOf("harbor"), cost: list(stack, 1) }),
    laterTrade: shape({ afterNextSluice: bool, anyLoot: count }),
  }),
  "spielwerte.json": shape({
    player: shape({
      width: positive, height: positive, runSpeed: positive, climbSpeed: positive, swimSpeed: positive, jumpHeight: positive,
      jumpGraceSeconds: zeroOrMore, jumpBufferSeconds: zeroOrMore, gravity: positive, maxFallSpeed: positive,
      waterGravityFactor: ratio, reach: positive,
    }, { buildReach: positive }),
    air: shape({ baseSeconds: positive, warningSeconds: zeroOrMore, refillSeconds: positive }),
    water: shape({ loweringSeconds: positive }, { zeroY: whole }),
    time: shape({ dayLengthSeconds: positive, startMinuteOfDay: zeroOrMore }, {
      firstEvening: shape({ until: positive, seconds: positive }),
      sleep: shape({ morning: positive, evening: positive, dutyEnds: positive, fallAsleepSeconds: positive }),
    }),
  }, {
    stationReach: positive, handiwork: shape({ forge }),
    combat, bag: shape({ slots: count, storageSlots: count, stacks: shape({}, { material: count, placeable: count, fixture: count, food: count }) }),
  }),
  "quests.json": shape({ quests: list(shape({
    id: checkId, steps: list(shape({ id: checkId, done: cue }, { effects, target: questTarget, waitsFor: questWait }), 1),
  }, { start: cue, onDone: effects, missed: shape({ cue }, { effects }) })) }),
  "entscheidungen.json": shape({ decisions: list(shape({ id: checkId, options: list(checkId, 1) })) }),
  "texte/gegenstaende.json": shape({ items: dictionary(shape({ name: checkText, description: checkText })) }),
  "texte/quests.json": shape({ quests: dictionary(shape({ title: checkText, steps: dictionary(checkText) })) }),
  "texte/stimmen.json": shape({ voices: list(shape({ id: checkId, unknownName: checkText, name: checkText })) }),
  "texte/dialoge.json": shape({ dialogs: list(shape({ id: checkId, nodes }, { start: cue, repeats: bool })) }),
  "texte/funk.json": shape({ messages: list(shape({ id: checkId, voice: checkId, delaySeconds: zeroOrMore, noise: ratio, lines }, { start: cue, repeats: bool })) }),
  "texte/skala.json": shape({ home: count, from: count, to: count, scraps: list(shape({ frequency: count, text: checkText })) }),
  "texte/oberflaeche.json": dictionary(uiText),
};
