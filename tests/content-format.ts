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
const lines = list(checkText);
const stackFields = { item: checkId, count };
const stack = shape(stackFields);

const trigger = tagged("on", {
  gameStart: {}, hour: { hour: numberIn(0, 23, true) }, itemCollected: { item: checkId }, itemCrafted: { recipe: checkId },
  objectUsed: { object: checkId }, sluiceRepaired: { sluice: checkId }, waterLoweringStarted: { sluice: checkId },
  waterLoweringFinished: { sluice: checkId }, voiceFound: { voice: checkId }, messageReceived: { message: checkId }, dialogEnded: { dialog: checkId },
});

function condition(value: unknown, path: string): void {
  conditionCheck(value, path);
}
const conditions = list(condition);
const conditionCheck = tagged("is", {
  decided: { decision: checkId }, quest: { quest: checkId, status: oneOf("active", "done", "missed") }, sluiceRepaired: { sluice: checkId },
  sluiceOpened: { sluice: checkId }, collected: { pickup: checkId }, voiceFound: { voice: checkId }, messageReceived: { message: checkId },
  dialogEnded: { dialog: checkId }, hasItems: stackFields, playersAtLeast: { count }, not: { condition }, any: { conditions },
}, {}, {}, { decided: { option: checkId } });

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
const nodes = list(shape({ id: checkId, speaker, lines }, { next: checkId, choices, needsAll: bool }), 1);
const objects = list(tagged("kind", {
  spawn: {}, radio: {}, harbor: { width: count, height: count }, sluice: { repairCost: list(stack), lowersToY: whole },
  voice: { voice: checkId }, pickup: { contents: stack }, prop: { look: checkId, usable: bool },
}, { id: checkId, x: whole, y: whole }, { when: conditions }), 1);

export const mapFormat = shape({
  id: checkId, name: checkText, stage: count, startSurfaceY: whole, legend: dictionary(checkId), rows: list(row, 1), objects,
});

const actionLabel = shape({ label: checkText, key: checkText });
const uiTabs = shape({ carried: checkText, craft: checkText, build: checkText });
const uiFormat = shape({
  hud: shape({ air: checkText, level: checkText, bag: checkText }),
  actions: shape({ jump: actionLabel, mine: actionLabel, build: actionLabel, interact: actionLabel }),
  objects: shape({ pickup: checkText, radio: checkText, sluice: checkText, voice: checkText, prop: checkText, harbor: checkText, spawn: checkText }),
  bag: shape({
    close: checkText, tabs: uiTabs, keys: uiTabs, nothingCarried: checkText, nothingToBuild: checkText,
    make: checkText, owned: checkText, harborOnly: checkText, take: checkText, putAway: checkText,
  }),
  dialog: shape({ next: checkText, nextKey: checkText }),
  notes: shape({
    missingItems: checkText, wrongPlace: checkText, alreadyDone: checkText, notReady: checkText, away: checkText,
    unknownId: checkText, notImplemented: checkText, tooHard: checkText, usedUp: checkText,
  }),
  rotate: shape({ title: checkText, text: checkText, hint: checkText }),
});

export const formats: Readonly<Record<string, Check>> = {
  "kacheln.json": shape({ tiles: list(shape({ id: checkId, solid: bool, climbable: bool }, {
    mining: shape({ seconds: positive, power: zeroOrMore, drops: list(stack) }), whenDry: checkId,
  }), 1) }),
  "gegenstaende.json": shape({ items: list(tagged("kind", {
    material: {}, tool: {}, placeable: { places: checkId },
  }, { id: checkId }, {}, { tool: { miningPower: zeroOrMore, airBonusSeconds: zeroOrMore } }), 1) }),
  "rezepte.json": shape({ recipes: list(shape({ id: checkId, station: oneOf("anywhere", "harbor"), cost: list(stack), result: stack })) }),
  "spielwerte.json": shape({
    player: shape({
      width: positive, height: positive, runSpeed: positive, climbSpeed: positive, swimSpeed: positive, jumpHeight: positive,
      jumpGraceSeconds: zeroOrMore, jumpBufferSeconds: zeroOrMore, gravity: positive, maxFallSpeed: positive,
      waterGravityFactor: ratio, reach: positive,
    }),
    air: shape({ baseSeconds: positive, warningSeconds: zeroOrMore, refillSeconds: positive }),
    water: shape({ loweringSeconds: positive }),
    time: shape({ dayLengthSeconds: positive, startMinuteOfDay: zeroOrMore }),
  }),
  "quests.json": shape({ quests: list(shape({
    id: checkId, steps: list(shape({ id: checkId, done: cue }, { effects }), 1),
  }, { start: cue, onDone: effects, missed: shape({ cue }, { effects }) })) }),
  "entscheidungen.json": shape({ decisions: list(shape({ id: checkId, options: list(checkId, 1) })) }),
  "texte/gegenstaende.json": shape({ items: dictionary(shape({ name: checkText, description: checkText })) }),
  "texte/quests.json": shape({ quests: dictionary(shape({ title: checkText, steps: dictionary(checkText) })) }),
  "texte/stimmen.json": shape({ voices: list(shape({ id: checkId, unknownName: checkText, name: checkText })) }),
  "texte/dialoge.json": shape({ dialogs: list(shape({ id: checkId, nodes }, { start: cue, repeats: bool })) }),
  "texte/funk.json": shape({ messages: list(shape({ id: checkId, voice: checkId, delaySeconds: zeroOrMore, noise: ratio, lines }, { start: cue, repeats: bool })) }),
  "texte/oberflaeche.json": uiFormat,
};
