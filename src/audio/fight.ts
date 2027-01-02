import { STEP_SECONDS, type ActorId, type GameHandle, type ItemId, type PlayerId, type PlayerState, type SpeciesBehavior, type SpeciesId, type StrandedState, type Vec2 } from "../contracts";
import { weaponOf } from "../core/pieces";
import type { FightSound } from "./fightSounds";
import { materialOf, type SoundName } from "./sounds";
import type { Placement, Sounding } from "./stage";

/**
 * Was man vom Kampf hört. Übersetzt Ereignisse und Zustand in Klänge und kennt weder Tongerät noch Uhr des Browsers:
 * Wie oft etwas kommt, zählt es in Rechenschritten.
 */

/** Wohin die Klänge gehen. */
export interface Ears {
  /** An einer Stelle der Welt. `atLeast`: Leiser wird es auch von fern nicht. */
  at(name: SoundName, place: Vec2, placement?: Placement & { readonly atLeast?: number }): Sounding | null;
  /** Ganz nah, am eigenen Ohr. */
  own(name: SoundName, placement?: Placement): Sounding | null;
}

export interface Fight {
  /** Jedes Bild einmal, solange das Spiel läuft. `isSubmerged`: die eigenen Ohren. */
  update(isSubmerged: boolean): void;
  /** Gleich greift jemand den eigenen Spieler an. Solange macht alles andere Platz. */
  isWarned(): boolean;
  stop(): void;
}

type Game = Pick<GameHandle, "content" | "events" | "localPlayer" | "state" | "world">;
type Tool = "hook" | "hammer" | "harpoon" | "oar";

const TOOLS: Readonly<Record<ItemId, Tool>> = { "boat-hook": "hook", "salt-hammer": "hammer", harpoon: "harpoon", "oar-blade": "oar" };
/** Eine Waffe, die noch niemand kennt, klingt nach Haken. */
export const toolOf = (weapon: ItemId): Tool => TOOLS[weapon] ?? "hook";
const WARNINGS: Readonly<Record<SpeciesBehavior, FightSound>> = { scuttle: "warn-crab", cling: "warn-star", roll: "warn-urchin" };

/** Ein schwerer Schlag ist lauter und tiefer. */
const HEAVY = { gain: 1.25, pitch: 0.84 } as const;
const LIGHT = { gain: 1, pitch: 1 } as const;
/** Wer es auf einen selbst abgesehen hat, den hört man auch vom anderen Bildrand gut. */
const AIMED_AT_ME = 0.6;
/** Auf der Kruste klingt das Eisen kaum noch und tiefer. Den Ton macht das Salz. */
const ON_CRUST = { gain: 0.2, pitch: 0.6 } as const;
const DULL = { gain: 1.3, pitch: 0.75 } as const;
/** Auch unter einer Schale sitzt ein weiches Tier. Liegt sie frei, hört man es mit. */
const UNDER_SHELL = 0.75;
/** Der letzte Treffer hat selbst einen tiefen Schlag. Zwei davon übereinander wären nur laut. */
const HEAVY_WITH_LAST = 0.6;
/** So lange nach dem leichten Ausholen spannt es sich für den schweren. */
const HOLDS = 0.06;
const STRAIN_PITCH: Readonly<Record<Tool, number>> = { hook: 1.15, hammer: 0.72, harpoon: 1, oar: 1 };
/** Nach dem Abfangen: Ihr Holz zuerst, einen Wimpernschlag später der Gegenschlag. Zugleich wäre es nur ein lauter Brei. In Sekunden. */
const COUNTERS_AFTER = 0.075;
/** Ins Leere gehoben, statt getroffen zu haben. */
const SPILLED = { gain: 0.7, pitch: 0.85 } as const;
/** So weit von der Harpunenspitze liegt das Feld, in dem sie steckt. */
const TIP = 0.25;
/** So viele Rechenschritte hat ein Seestern, um sich von der Decke zu lösen. Sinkt er dann noch nicht, lag er schon. */
const LETS_GO = 6;
/** So weit hört man Beine und Stacheln, in Feldern. Weiter weg nähmen sie nur Wichtigerem den Platz. */
const FOOTFALL = 13;
/** Alle so viele Sekunden trippelt eine Krabbe in vollem Lauf, dreht sich ein Igel weiter, nimmt man einen Schluck. */
const SCUTTLE = 0.15;
const ROLL = 0.2;
const SIP = 0.42;
const MOVING = 0.4;
/** Alle so viele Sekunden läuft beim Abseilen ein Stück Leine durch die Hände. */
const ROPE_RUNS = 0.21;
/** So lange vor dem Ende rutscht die Klemme hörbar. Dann zittert sie auch. */
const CLAMP_SLIPS = 1;
/** Zu dem Klang des Igels an der Wand federt der Keil. Beides voll wäre ein Brei. */
const CRASH_ON_WEDGE = 0.45;
/** Ein Igel geht auf vielen Stacheln: tiefer und leiser als eine Krabbe. */
const ON_SPINES = { gain: 0.7, pitch: 0.7 } as const;
/** Darunter hört man das Leben am Atem, als Anteil. Dieselbe Schwelle wie bei `healthLow`. */
export const LOW_HEALTH = 0.25;
/** Abstand der Atemzüge an der Schwelle und kurz vor dem Ende, in Sekunden. */
const WHEEZE = [2.7, 1.6] as const;

const ticks = (seconds: number) => Math.round(seconds / STEP_SECONDS);

/** 0: genug Leben. Steigt ab einem Viertel bis 1. */
export function weaknessOf({ fighter, blackout }: PlayerState): number {
  if (!fighter || blackout || fighter.health <= 0) return 0;
  return Math.max(0, 1 - fighter.health / (fighter.maxHealth * LOW_HEALTH));
}

interface Warning {
  /** Kündigen zwei Gleiche im selben Augenblick an, ist es ein einziger Klang für beide. */
  readonly sounding: Sounding;
  readonly name: FightSound;
  /** Nach einer Pause neu begonnen und darum zu lang für den Rest der Ankündigung. */
  readonly isLate: boolean;
}

export function createFight(game: Game, ears: Ears): Fight {
  const { content, events } = game;
  const warnings = new Map<ActorId, Warning>();
  /** Wo jemand zuletzt war. Das eigene Laufen steht nicht in `velocity`, dort stehen nur Stöße. */
  let lastSeen = new Map<ActorId, { readonly position: Vec2; readonly tick: number }>();
  /** Wer sich gerade von der Decke löst. Der Aufschlag kommt erst, wenn er unten ist. */
  const falling = new Map<ActorId, { readonly since: number; readonly hasSunk: boolean }>();
  /** Wer gerade den Eimer füllt. */
  const filling = new Map<PlayerId, Sounding | null>();
  /** Wer zuletzt in Fels geschlagen hat, hat das schon gehört und braucht keinen Fehlschlag dazu. */
  const inRock = new Set<PlayerId>();
  /** Wann jemand zuletzt zu hören war, in Rechenschritten. */
  const heardAt = new Map<string, number>();
  const strained = new Set<PlayerId>();
  const sips = new Map<PlayerId, number>();
  /** An welcher Leine es schon ächzt. */
  const slipping = new Map<ActorId, Sounding | null>();
  /** Wer gerade an einem Keil abgeprallt ist, und wann. */
  const bounced = new Map<ActorId, number>();

  const stranded = () => (game.state.actors ?? []).filter((actor): actor is StrandedState => actor.kind === "stranded");
  const speciesOf = (id: SpeciesId) => content.species?.find((species) => species.id === id);
  const playerOf = (id: PlayerId) => game.state.players.find((player) => player.id === id);
  const handOf = ({ position }: PlayerState): Vec2 => ({ x: position.x, y: position.y - content.tuning.player.height / 2 });

  /** Fängt diese Waffe schwer ab, statt zuzuschlagen? */
  const isGuard = (id: ItemId): boolean => {
    const item = content.items.find((other) => other.id === id);
    return item?.kind === "weapon" && item.heavy.kind === "strike" && item.heavy.counters !== undefined;
  };

  const byPlayer = (id: PlayerId, name: SoundName, placement?: Placement): Sounding | null => {
    const player = playerOf(id);
    return player ? ears.at(name, handOf(player), placement) : null;
  };

  const announce = ({ id, species, position, action }: Pick<StrandedState, "id" | "species" | "position" | "action">, isLate = false) => {
    const behavior = speciesOf(species)?.behavior;
    if (!behavior) return;
    callOff(id);
    const name = WARNINGS[behavior];
    const sounding = ears.at(name, position, action.target === game.localPlayer ? { atLeast: AIMED_AT_ME } : undefined) ?? [...warnings.values()].findLast((other) => other.name === name)?.sounding;
    if (sounding) warnings.set(id, { sounding, name, isLate });
  };
  /** Der Angriff kommt nicht mehr, also warnt auch nichts mehr davor. Es sei denn, derselbe Klang warnt noch vor einem anderen. */
  const callOff = (id: ActorId) => {
    const warning = warnings.get(id);
    warnings.delete(id);
    if (warning && ![...warnings.values()].some(({ sounding }) => sounding === warning.sounding)) warning.sounding.cut();
  };
  /** Woraus ist, worin die Harpune steckt? Gemeldet wird nur der Ort ihrer Spitze, knapp davor. */
  const materialAt = ({ x, y }: Vec2) => {
    // Jedes Mal neu lesen: Nach dem Abbauen oder Bauen gilt eine neue Ansicht der Welt.
    const { world } = game;
    const spots = [[0, 0], [TIP, 0], [-TIP, 0], [0, TIP], [0, -TIP]].map(([dx = 0, dy = 0]) => [Math.floor(x + dx), Math.floor(y + dy)] as const);
    const [column, row] = spots.find((spot) => world.isSolid(...spot)) ?? spots[0]!;
    return materialOf(world.tileAt(column, row));
  };

  /** So oft und nicht öfter. */
  const isDue = (key: string, seconds: number): boolean => {
    const { tick } = game.state;
    const last = heardAt.get(key) ?? -Infinity;
    // Ein neu geladener Stand kann in der Zeit zurückspringen.
    if (tick >= last && tick - last < ticks(seconds)) return false;
    heardAt.set(key, tick);
    return true;
  };

  const listeners = [
    events.on("attackWoundUp", ({ player, weapon }) => {
      strained.delete(player);
      byPlayer(player, `raise-${toolOf(weapon)}`);
    }),
    events.on("attackSwung", ({ player, weapon, heavy }) => {
      inRock.delete(player);
      if (heavy && isGuard(weapon)) return void byPlayer(player, "guard-oar");
      byPlayer(player, `swing-${toolOf(weapon)}`, heavy ? HEAVY : LIGHT);
    }),
    events.on("attackMissed", ({ player, weapon, heavy }) => {
      if (heavy && isGuard(weapon)) {
        byPlayer(player, "counter-oar", SPILLED);
        byPlayer(player, "miss-oar", { ...HEAVY, delay: 0.14 });
      } else if (!inRock.has(player)) byPlayer(player, `miss-${toolOf(weapon)}`, heavy ? HEAVY : LIGHT);
    }),
    // Der Klang der Belohnung. Auch wenn der Angreifer zu weit weg ist, hört man, dass es gehalten hat.
    events.on("attackCaught", ({ player }) => {
      byPlayer(player, "caught-oar");
      byPlayer(player, "counter-oar", { delay: 0.02 });
    }),
    events.on("groundStruck", ({ player, weapon, heavy, at, tile }) => {
      inRock.add(player);
      const { gain, pitch } = heavy ? HEAVY : LIGHT;
      ears.at(`bite-${toolOf(weapon)}`, at, { gain: 0.8 * gain, pitch });
      ears.at(`hit-${materialOf(tile)}`, at, { gain: 0.7 * gain, pitch: 0.9 * pitch });
    }),
    events.on("strandedHit", ({ at, species, weapon, heavy, damage, crusted, weakSpot, isLast, isCounter }) => {
      const { gain, pitch } = heavy ? HEAVY : LIGHT;
      const after = isCounter ? { delay: COUNTERS_AFTER } : {};
      const bite = `bite-${toolOf(weapon)}` as const;
      // Der Haken zieht einen Nassen nur mit. Das tut ihm nichts, also klingt auch nichts nach Treffer.
      if (damage === 0 && !crusted) {
        ears.at(bite, at, { gain: 0.5, pitch: 0.9 });
        return;
      }
      if (crusted) {
        ears.at(bite, at, { ...after, gain: gain * ON_CRUST.gain, pitch: pitch * ON_CRUST.pitch });
        ears.at("blow-crust", at, { ...after, gain: gain * DULL.gain, pitch: pitch * DULL.pitch });
        ears.at("salt-dust", at, { ...after, gain });
      } else {
        const hide = speciesOf(species)?.hide ?? "shell";
        ears.at(bite, at, { ...after, gain, pitch });
        ears.at(`blow-${hide}`, at, { ...after, gain, pitch });
        if (hide === "shell") ears.at("blow-soft", at, { ...after, gain: gain * UNDER_SHELL, pitch });
      }
      if (heavy) ears.at("heavy-blow", at, { ...after, gain: isLast ? HEAVY_WITH_LAST : 1 });
      if (weakSpot && !crusted) ears.at("weak", at, { ...after, pitch });
      if (isLast) ears.at("last", at, { ...after, gain });
    }),
    events.on("crustChanged", ({ at, change }) => {
      ears.at(`crust-${change}`, at);
      if (change === "broken") ears.at("crust-burst", at);
    }),
    events.on("projectileLanded", ({ projectile, at, on }) => {
      if (on === "water") ears.at("splash", at, { gain: 0.35, pitch: 1.5 });
      else if (projectile === "spit") ears.at("spit", at);
      else if (on === "ground") {
        ears.at("bite-harpoon", at, { gain: 0.9 });
        ears.at(`hit-${materialAt(at)}`, at, { gain: 0.5, pitch: 1.1 });
      }
    }),

    events.on("strandedAnnounced", ({ actor, at }) => {
      const found = stranded().find(({ id }) => id === actor);
      if (found) announce({ ...found, position: at });
    }),
    events.on("strandedAttacked", ({ actor, species, at }) => {
      if (warnings.get(actor)?.isLate) callOff(actor);
      else warnings.delete(actor);
      const behavior = speciesOf(species)?.behavior;
      if (behavior === "scuttle") ears.at("snap-crab", at);
      if (behavior === "cling") ears.at("spit-star", at);
    }),
    events.on("strandedSoaked", ({ at }) => ears.at("splash", at, { gain: 0.3, pitch: 1.35 })),
    events.on("strandedDried", ({ at }) => ears.at("tick", at)),
    events.on("strandedDowned", ({ actor, species, at }) => {
      callOff(actor);
      if (speciesOf(species)?.behavior === "cling") falling.set(actor, { since: game.state.tick, hasSunk: false });
      else ears.at("topple", at);
    }),
    events.on("strandedCrashed", ({ actor, at }) => ears.at("crash", at, bounced.get(actor) === game.state.tick ? { gain: CRASH_ON_WEDGE } : undefined)),
    events.on("strandedSettled", ({ actor, outcome, at }) => {
      callOff(actor);
      falling.delete(actor);
      ears.at(outcome === "rescued" ? "rescued" : "defeated", at, { delay: outcome === "rescued" ? 0 : 0.12 });
    }),

    events.on("playerDodged", ({ player }) => byPlayer(player, "dodge")),
    events.on("playerHurt", ({ player, damage }) => {
      if (damage <= 0) return;
      if (player === game.localPlayer) ears.own("hurt", { direct: "world" });
      else byPlayer(player, "hurt", { gain: 0.6 });
    }),
    events.on("foodEaten", ({ player }) => byPlayer(player, "eaten")),
    events.on("waterPoured", ({ at }) => ears.at("pour", at)),
    // Voll. Der Klang dazu läuft schon und darf ausklingen.
    events.on("gadgetFilled", ({ player }) => void filling.delete(player)),
    events.on("gadgetEmpty", ({ player }) => byPlayer(player, "empty")),

    events.on("clampSet", ({ at }) => ears.at("clamp-bite", at)),
    events.on("clampLoosened", ({ at }) => ears.at("clamp-free", at)),
    events.on("wedgeSet", ({ x, y }) => ears.at("wedge-set", { x: x + 0.5, y: y + 0.5 })),
    events.on("wedgeFolded", ({ actor, at }) => {
      bounced.clear();
      bounced.set(actor, game.state.tick);
      ears.at("wedge-bounce", at);
    }),
    events.on("wedgeRaised", ({ player }) => byPlayer(player, "wedge-raise")),

    // In der Pause steht die Ankündigung still. Danach muss man sie noch einmal hören, sonst käme der Angriff ohne Ton.
    events.on("gamePaused", () => [...warnings.keys()].forEach(callOff)),
    events.on("gameResumed", () => {
      for (const actor of stranded()) if (actor.action.phase === "announce") announce(actor, true);
    }),
  ];

  /** Nicht jeder Abbruch meldet sich: Ein Guss lässt den Igel gleich aufgehen, und im Übungsraum sind plötzlich andere da. */
  const checkWarnings = () => {
    const announcing = new Set(stranded().flatMap(({ id, action }) => (action.phase === "announce" ? [id] : [])));
    for (const id of warnings.keys()) if (!announcing.has(id)) callOff(id);
  };

  /** Wer von der Decke fällt, schlägt auf, sobald er nicht mehr sinkt. */
  const land = ({ id, position }: StrandedState, sunk: number) => {
    const fall = falling.get(id);
    if (!fall) return;
    if (sunk > 0) falling.set(id, { ...fall, hasSunk: true });
    else if (fall.hasSunk || game.state.tick - fall.since > LETS_GO) {
      falling.delete(id);
      ears.at("topple", position, { pitch: 0.8 });
    }
  };

  /** Beine und Stacheln, solange sie sich bewegen, und der Aufschlag von oben. */
  const footfalls = () => {
    const own = playerOf(game.localPlayer);
    const { tick } = game.state;
    const seen: typeof lastSeen = new Map();
    for (const actor of stranded()) {
      const { id, species, action, velocity, position, isRescued } = actor;
      const last = lastSeen.get(id);
      // Zwischen zwei Rechenschritten steht alles still, auch wenn es rennt.
      if (last?.tick === tick) {
        seen.set(id, last);
        continue;
      }
      seen.set(id, { position, tick });
      if (!last || tick < last.tick) continue;
      land(actor, position.y - last.position.y);
      const def = speciesOf(species);
      if (!own || !def || isRescued || Math.hypot(position.x - own.position.x, position.y - own.position.y) > FOOTFALL) continue;
      // Wer gestoßen oder gezogen wird, läuft nicht.
      const speed = velocity.x === 0 ? Math.abs(position.x - last.position.x) / ((tick - last.tick) * STEP_SECONDS) : 0;
      if (speed < MOVING) continue;
      if (action.phase === "attack") {
        if (def.behavior === "roll" && isDue(id, ROLL)) ears.at("roll", position);
      } else if (def.behavior !== "cling" && action.phase === "idle" && isDue(id, SCUTTLE * Math.min(3, def.speed / speed))) ears.at("scuttle", position, def.behavior === "roll" ? ON_SPINES : undefined);
    }
    lastSeen = seen;
    for (const id of falling.keys()) if (!seen.has(id)) falling.delete(id);
  };

  /** Was man an der Figur hört, ohne dass es ein Ereignis dafür gibt. */
  const efforts = (player: PlayerState) => {
    const { id, fighter, inventory } = player;
    const action = fighter?.action;
    // Wer sich dahinterstellt, spannt nichts an: Dort sagt der Klang des Blatts, wann es hält.
    if (action?.kind === "attack" && action.phase === "windup" && !action.isReleased && !strained.has(id) && !isGuard(action.weapon)) {
      const weapon = weaponOf(content, inventory, action.weapon);
      if (weapon && action.elapsedSeconds > weapon.light.windupSeconds + HOLDS) {
        strained.add(id);
        byPlayer(id, "strain", { pitch: STRAIN_PITCH[toolOf(action.weapon)] });
      }
    }
    if (player.rope && player.velocity.y > MOVING && isDue(`rope-${id}`, ROPE_RUNS)) byPlayer(id, "rope-run");
    if (action?.kind === "fill") {
      if (!filling.has(id)) filling.set(id, byPlayer(id, "fill"));
    } else if (filling.has(id)) {
      filling.get(id)?.cut();
      filling.delete(id);
    }
    if (action?.kind !== "eat") {
      sips.delete(id);
      return;
    }
    const sip = Math.floor(action.elapsedSeconds / SIP);
    if (sip === sips.get(id)) return;
    sips.set(id, sip);
    byPlayer(id, "sip");
  };

  /** Kurz bevor die Klemme nachgibt, hört man es. Übernimmt jemand die Leine, hört es sofort auf. */
  const clamps = () => {
    const seen = new Set<ActorId>();
    for (const { id, leash } of stranded()) {
      if (!leash || leash.secondsLeft > CLAMP_SLIPS) continue;
      seen.add(id);
      if (!slipping.has(id)) slipping.set(id, ears.at("clamp-slip", leash.at));
    }
    for (const [id, sounding] of slipping) {
      if (seen.has(id)) continue;
      sounding?.cut();
      slipping.delete(id);
    }
  };

  return {
    update(isSubmerged) {
      checkWarnings();
      footfalls();
      clamps();
      for (const player of game.state.players) if (player.presence !== "gone") efforts(player);
      const own = playerOf(game.localPlayer);
      const weakness = own ? weaknessOf(own) : 0;
      const [calm, last] = WHEEZE;
      // Unter Wasser atmet man ohnehin hörbar aus, dort wird nur der Abstand kürzer.
      if (weakness > 0 && !isSubmerged && isDue("wheeze", calm + (last - calm) * weakness)) ears.own("wheeze", { gain: 0.7 + 0.5 * weakness, direct: "world" });
    },
    isWarned: () => stranded().some(({ action }) => action.phase === "announce" && action.target === game.localPlayer),
    stop() {
      for (const stop of listeners) stop();
    },
  };
}
