import { STEP_SECONDS, type BossState, type GameEventMap, type GameHandle, type ObjectId, type Vec2 } from "../contracts";
import { sectionOf, setupOf } from "../core/bossState";
import { peacefulBosses, type PeacefulBoss } from "../core/peaceful";
import type { World } from "../core/world";
import type { BossSound } from "./bossSounds";
import { toolOf, type Ears } from "./fight";
import type { SoundName } from "./sounds";
import type { Placement, Sounding } from "./stage";

/**
 * Was man von einem Boss hört, im Meer wie im Kampf. Wie `fight.ts` kennt es weder Tongerät noch Uhr des Browsers.
 * Zwei Dinge sollen auch mit geschlossenen Augen klar sein: Wo er ist, und ob man gerade hin darf.
 */
export interface BossEars {
  /** Jedes Bild einmal, solange das Spiel läuft. */
  update(): void;
  /** Gleich greift er an, und die eigene Figur steht mit drin. Oder über ihr löst sich ein Stein. */
  isWarned(): boolean;
  stop(): void;
}

type Game = Pick<GameHandle, "content" | "events" | "localPlayer" | "state" | "world">;

/** Bis hierher trägt sein Atem, in Feldern. Das ist weit außerhalb des Bilds: Man hört ihn, bevor man ihn sieht. */
export const CARRIES = 48;
/** So laut ist der Atem in der Mitte zwischen hier und dort. Nahe dran macht der Abstand allein die Lautstärke. */
const FROM_AFAR = 0.42;
/** Der Schläfer atmet langsam, in Sekunden je Zug. */
const SLEEPS = 5.2;
const MUNCHES = 3.4;
/** Alle so viele Felder setzt ein Bein auf. */
const STRIDE = 0.8;
/** Ohne Haus ist er leicht und schnell. */
const LIGHT_STRIDE = 0.55;
/** Alle so viele Sekunden rumpelt der rollende Rumpf einmal herum. Kürzer als der Klang, damit es nicht abreißt. */
const ROLLS = 0.24;
/** Alle so viele Sekunden schnauft er, solange er offen liegt. */
const PANTS = 0.95;
const RESTS = 1.7;
const WHIMPERS = 1.9;
const SIGHS = 2.8;
/** Ankündigungen hört man in der ganzen Arena gleich gut. */
const CLEAR = 0.8;
/** Vom Beginn des Angriffs, bis die Schere unten ist, in Sekunden. */
const LANDS = 0.09;
/** So weit vor seiner Mitte schlägt sie auf, in Feldern. */
const REACH = 5.5;
/** So nah neben einem fällt ein Stein, der einen angeht, in Feldern. */
const OVERHEAD = 2;
/** So hoch über dem Boden löst er sich ungefähr. Gemeldet wird, wo er aufschlägt. */
const CEILING = 6;
const HEAVY = { gain: 1.25, pitch: 0.84 } as const;
const LIGHT = { gain: 1, pitch: 1 } as const;
const WARNINGS: Readonly<Record<string, BossSound>> = { hammer: "warn-hammer", sweep: "warn-sweep", roll: "warn-roll", pinch: "warn-pinch" };

const ticks = (seconds: number) => Math.round(seconds / STEP_SECONDS);

interface Warning {
  readonly sounding: Sounding;
  /** Nach einer Pause neu begonnen und darum zu lang für den Rest der Ankündigung. */
  readonly isLate: boolean;
}

export function createBossEars(game: Game, ears: Ears): BossEars {
  const { content, events } = game;
  const warnings = new Map<ObjectId, Warning>();
  const heardAt = new Map<string, number>();
  /** Wo er zuletzt war, und wie weit er seit dem letzten Schritt gegangen ist. */
  const walked = new Map<ObjectId, { readonly x: number; readonly way: number }>();
  let seenTick = -1;

  const bosses = (): readonly BossState[] => game.state.bosses ?? [];
  const find = (id: ObjectId) => bosses().find((boss) => boss.id === id);
  const own = () => game.state.players.find(({ id }) => id === game.localPlayer);
  /** Er ist groß. Der Klang kommt aus seiner Mitte, nicht von den Füßen. */
  const middle = ({ x, y }: Vec2, up = 2): Vec2 => ({ x, y: y - up });
  const ahead = ({ position, facing }: BossState, fields: number): Vec2 => ({ x: position.x + (facing === "left" ? -fields : fields), y: position.y });

  const isDue = (key: string, seconds: number): boolean => {
    const { tick } = game.state;
    const last = heardAt.get(key) ?? -Infinity;
    // Ein neu geladener Stand kann in der Zeit zurückspringen.
    if (tick >= last && tick - last < ticks(seconds)) return false;
    heardAt.set(key, tick);
    return true;
  };
  /** Beginnt eine Wiederholung von vorn: Das nächste Mal klingt es erst nach einer vollen Runde. */
  const hold = (key: string) => void heardAt.set(key, game.state.tick);
  const say = (name: SoundName, place: Vec2, placement?: Placement & { readonly atLeast?: number }) => ears.at(name, place, placement);

  const announce = (boss: BossState, isLate = false) => {
    const name = WARNINGS[boss.action.attack ?? ""];
    callOff(boss.id);
    // Auch wer hinter einer Säule steht, muss es hören. Wer draußen zuschaut, hört es von dort.
    const sounding = name && say(name, middle(boss.position), boss.hunts.includes(game.localPlayer) ? { atLeast: CLEAR } : undefined);
    if (sounding) warnings.set(boss.id, { sounding, isLate });
  };
  const callOff = (id: ObjectId) => {
    warnings.get(id)?.sounding.cut();
    warnings.delete(id);
  };

  const strike = ({ boss: id, attack, at }: GameEventMap["bossAttacked"]) => {
    if (warnings.get(id)?.isLate) callOff(id);
    else warnings.delete(id);
    const boss = find(id);
    if (attack === "sweep") say("boss-swipe", middle(at, 1), { atLeast: 0.5 });
    else if (attack === "pinch") say("boss-snap", boss ? middle(ahead(boss, 2.5), 0.5) : at, { delay: LANDS / 2 });
    else if (attack === "hammer") say("boss-slam", boss ? ahead(boss, REACH) : at, { delay: LANDS, atLeast: 0.6 });
    // Er rollt sofort los, nicht erst mit der nächsten Umdrehung.
    else if (attack === "roll") heardAt.delete(`${id}-roll`);
  };

  const hit = ({ boss: id, at, weapon, heavy, crusted, weakSpot, glanced, isLast }: GameEventMap["bossHit"]) => {
    const { gain, pitch } = heavy ? HEAVY : LIGHT;
    const bite = `bite-${toolOf(weapon)}` as const;
    const boss = find(id);
    const isBare = boss?.wreckX !== undefined;
    // Getroffen wird sein Rand auf der eigenen Seite, nicht seine Mitte.
    const me = own();
    const half = boss ? (sectionOfBoss(boss)?.width ?? 0) / 2 : 0;
    const place = middle({ x: me ? Math.max(at.x - half, Math.min(at.x + half, me.position.x)) : at.x, y: at.y }, 1);
    if (glanced) {
      say(bite, place, { gain: gain * 0.3, pitch: pitch * 0.7 });
      say("blow-hull", place, { gain, pitch });
      return;
    }
    if (crusted) {
      say(bite, place, { gain: gain * 0.2, pitch: pitch * 0.6 });
      say("blow-crust", place, { gain: gain * 1.3, pitch: pitch * 0.75 });
      say("salt-dust", place, { gain });
      return;
    }
    say(bite, place, { gain, pitch });
    if (!isBare) say("blow-shell", place, { gain, pitch: pitch * 0.85 });
    say("blow-soft", place, { gain: isBare ? gain : gain * 0.75, pitch: isBare ? pitch : pitch * 0.85 });
    if (heavy) say("heavy-blow", place, { gain: isLast ? 0.6 : 1 });
    // Am Ende gibt es nichts zu feiern, und der Bruch davor ist laut genug.
    if (isLast && !isBare) say("last", place, { gain: boss && sectionOfBoss(boss)?.isClosed ? 0.5 : gain });
    else if (weakSpot) say("weak", place, { pitch });
  };
  const sectionOfBoss = (boss: BossState) => {
    const def = setupOf(content, boss.id)?.def;
    return def && sectionOf(def, boss);
  };

  const listeners = [
    events.on("bossWoke", ({ boss: id, at, section }) => {
      if (find(id)?.wreckX !== undefined) say("boss-whimper", middle(at, 1), { atLeast: 0.6 });
      // Hat er schon einmal gekniet, kennt man das Aufstehen. Dann ist es nur noch die Hälfte.
      else say("boss-wake", middle(at), { atLeast: section === 0 ? 0.9 : 0.6 });
    }),
    events.on("bossAnnounced", ({ boss: id }) => {
      const boss = find(id);
      if (boss) announce(boss);
    }),
    events.on("bossAttacked", strike),
    events.on("bossOpened", ({ boss: id, at }) => {
      hold(`${id}-pant`);
      say(find(id)?.wreckX === undefined ? "boss-pant" : "boss-whimper", middle(at, 1), { atLeast: 0.7 });
    }),
    events.on("bossBumped", ({ at, side, on }) => {
      const place = middle({ x: at.x + side * 3, y: at.y });
      say("boss-bump", place, { gain: on === "pillar" ? 1 : 0.7, atLeast: on === "pillar" ? 0.8 : 0.4 });
      if (on === "pillar") say("pillar-break", place, { delay: 0.05, atLeast: 0.7 });
    }),
    events.on("rockLoosened", ({ at, pillar }) => say("rock-loose", middle(at, CEILING), { pitch: pillar === undefined ? 1 : 0.7, gain: 1.2, atLeast: 0.35 })),
    events.on("rockLanded", ({ at, pillar }) => {
      say("rock-land", at, pillar === undefined ? {} : { gain: 1.3, pitch: 0.7 });
    }),
    events.on("bossHit", hit),
    events.on("bossCrustChanged", ({ at, change }) => {
      say(`crust-${change}`, middle(at), { pitch: 0.8 });
      if (change === "broken") say("crust-burst", middle(at), { pitch: 0.8 });
    }),
    events.on("bossSoaked", ({ boss: id, at }) => {
      say("splash", middle(at, 1), { gain: 0.5, pitch: 1.1 });
      const boss = find(id);
      if (boss?.wreckX === undefined || boss.mode === "settled") return;
      hold(`${id}-voice`);
      say("boss-sigh", middle(at, 1), { delay: 0.15, atLeast: 0.5 });
    }),
    events.on("bossDried", ({ at }) => say("tick", middle(at, 1))),
    events.on("bossSectionEnded", ({ boss: id, at, section }) => {
      callOff(id);
      hold(`${id}-pant`);
      hold(`${id}-voice`);
      const isClosed = setupOf(content, id)?.def.sections[section]?.isClosed === true;
      if (isClosed) say("boss-burst", middle(at), { atLeast: 0.9 });
      else if (find(id)?.wreckX === undefined) say("boss-kneel", middle(at), { atLeast: 0.85 });
      else say("boss-whimper", middle(at, 1), { delay: 0.3, pitch: 0.85, atLeast: 0.6 });
    }),
    events.on("bossFateChosen", ({ at, fate }) => say(fate === "slay" ? "boss-gone" : "boss-house", middle(at, 1), { atLeast: 0.8 })),
    events.on("bossSettled", ({ at, fate }) => {
      if (fate === "slay") return;
      say("splash", at, { gain: 0.9, pitch: 0.75 });
      say("boss-sigh", middle(at, 1), { delay: 0.5, pitch: 1.08, atLeast: 0.6 });
    }),
    // In der Pause steht die Ankündigung still. Danach muss man sie noch einmal hören, sonst käme der Angriff ohne Ton.
    events.on("gamePaused", () => [...warnings.keys()].forEach(callOff)),
    events.on("gameResumed", () => {
      for (const boss of bosses()) if (isAnnouncing(boss)) announce(boss, true);
    }),
  ];
  const isAnnouncing = ({ mode, action }: BossState) => mode === "fighting" && action.phase === "announce";

  /** Von weitem wird der Atem gleichmäßig leiser, statt nach dem ersten Bild zu verschwinden. */
  const fromAfar = (place: Vec2): number => {
    const me = own();
    if (!me) return 0;
    return Math.max(0, FROM_AFAR * (1 - Math.hypot(place.x - me.position.x, place.y - me.position.y) / CARRIES));
  };
  const breathe = (id: ObjectId, place: Vec2) => {
    const atLeast = fromAfar(place);
    if (atLeast > 0 && isDue(`${id}-breath`, SLEEPS)) say("boss-breath", middle(place, 1), { atLeast });
  };

  /** Beine, nach Weg statt nach Zeit. So passt es zu jedem Tempo. */
  const steps = (id: ObjectId, { x, y }: Vec2, isLight: boolean, gain: number) => {
    const last = walked.get(id);
    const moved = last === undefined ? 0 : Math.abs(x - last.x);
    const stride = isLight ? LIGHT_STRIDE : STRIDE;
    // Wer versetzt wird, geht nicht.
    let way = (last?.way ?? 0) + (moved > 1 ? 0 : moved);
    if (way >= stride) {
      way %= stride;
      if (isLight) say("scuttle", { x, y }, { gain: gain * 0.8, pitch: 0.75 });
      else say("boss-step", { x, y }, { gain, atLeast: gain * fromAfar({ x, y }) });
    }
    walked.set(id, { x, way });
  };

  const calm = ({ id, position, pose }: PeacefulBoss) => {
    if (pose === "asleep") breathe(id, position);
    else if (pose === "graze" && fromAfar(position) > 0 && isDue(`${id}-munch`, MUNCHES)) say("boss-munch", middle(position, 1));
    steps(id, position, false, pose === "wander" ? 0.7 : 0);
  };

  const rough = (boss: BossState) => {
    const { id, mode, action, position, wreckX, wetSeconds } = boss;
    const isBare = wreckX !== undefined;
    const isRolling = mode === "fighting" && action.phase === "attack" && action.attack === "roll";
    const { width = 0 } = sectionOfBoss(boss) ?? {};
    const voice = middle(position, isBare ? 1 : 2);
    if (mode === "waiting") {
      if (!isBare) breathe(id, position);
      else if (isDue(`${id}-voice`, WHIMPERS * 1.6)) say("boss-whimper", voice, { gain: 0.8 });
    } else if (isRolling) {
      if (isDue(`${id}-roll`, ROLLS)) say("boss-rumble", { x: position.x, y: position.y - width / 4 }, { atLeast: 0.45 });
    } else if (mode === "fighting" && (action.phase === "open" || action.phase === "dazed")) {
      if (isDue(`${id}-pant`, PANTS)) say(isBare ? "boss-whimper" : "boss-pant", voice, { atLeast: 0.5 });
    } else if (mode === "resting" || mode === "yielded") {
      if (isBare ? isDue(`${id}-voice`, mode === "yielded" ? WHIMPERS * 2 : WHIMPERS) : isDue(`${id}-pant`, RESTS)) say(isBare ? "boss-whimper" : "boss-pant", voice, { gain: 0.8, pitch: isBare ? 0.92 : 0.86 });
    } else if (isBare && mode === "fighting" && action.phase === "idle") {
      // Im Wasser wird er ruhig. Das hört man, bevor man es an ihm sieht.
      if (wetSeconds > 0 ? isDue(`${id}-voice`, SIGHS) : isDue(`${id}-voice`, WHIMPERS)) say(wetSeconds > 0 ? "boss-sigh" : "boss-whimper", voice, { gain: 0.7 });
    }
    if (!isRolling) steps(id, position, isBare && mode !== "leading", mode === "leading" ? 0.6 : 1);
  };

  return {
    update() {
      for (const id of warnings.keys()) {
        const boss = find(id);
        if (!boss || !isAnnouncing(boss)) callOff(id);
      }
      const { state, world } = game;
      // Zwischen zwei Rechenschritten steht alles still.
      if (state.tick === seenTick) return;
      seenTick = state.tick;
      // Es ist dieselbe Welt, der Vertrag zeigt nur weniger von ihr. Gefragt wird allein, wo es nass ist.
      for (const boss of peacefulBosses(content, state, world as World)) calm(boss);
      for (const boss of bosses()) if (boss.mode !== "settled") rough(boss);
    },
    isWarned: () => {
      const me = own();
      return bosses().some((boss) => (isAnnouncing(boss) && boss.hunts.includes(game.localPlayer)) || (me !== undefined && boss.rocks.some(({ x }) => Math.abs(x - me.position.x) < OVERHEAD)));
    },
    stop() {
      for (const stop of listeners) stop();
    },
  };
}
