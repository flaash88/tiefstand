import { STEP_SECONDS, type ActorId, type GameHandle, type ItemId, type PlayerId, type PlayerState, type SpeciesBehavior, type SpeciesId, type StrandedState, type Vec2 } from "../contracts";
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
  /** Gleich kommt ein Angriff. So viele Sekunden macht alles andere Platz. */
  warn(seconds: number): void;
}

export interface Fight {
  /** Jedes Bild einmal, solange das Spiel läuft. `isSubmerged`: die eigenen Ohren. */
  update(isSubmerged: boolean): void;
  stop(): void;
}

type Game = Pick<GameHandle, "content" | "events" | "localPlayer" | "state" | "world">;
type Tool = "hook" | "hammer" | "harpoon";

const TOOLS: Readonly<Record<ItemId, Tool>> = { "boat-hook": "hook", "salt-hammer": "hammer", harpoon: "harpoon" };
/** Eine Waffe, die noch niemand kennt, klingt nach Haken. */
const toolOf = (weapon: ItemId): Tool => TOOLS[weapon] ?? "hook";
const WARNINGS: Readonly<Record<SpeciesBehavior, FightSound>> = { scuttle: "warn-crab", cling: "warn-star", roll: "warn-urchin" };

/** Ein schwerer Schlag ist lauter und tiefer. */
const HEAVY = { gain: 1.25, pitch: 0.84 } as const;
const LIGHT = { gain: 1, pitch: 1 } as const;
/** Wer es auf einen selbst abgesehen hat, den hört man auch vom anderen Bildrand gut. */
const AIMED_AT_ME = 0.6;
/** Auf der Kruste bleibt vom Schlag wenig übrig. */
const ON_CRUST = 0.7;
/** So lange nach dem leichten Ausholen spannt es sich für den schweren. */
const HOLDS = 0.06;
const STRAIN_PITCH: Readonly<Record<Tool, number>> = { hook: 1.15, hammer: 0.72, harpoon: 1 };
/** So weit hört man Beine und Stacheln, in Feldern. Weiter weg nähmen sie nur Wichtigerem den Platz. */
const FOOTFALL = 13;
/** Alle so viele Sekunden trippelt eine Krabbe in vollem Lauf, dreht sich ein Igel weiter, nimmt man einen Schluck. */
const SCUTTLE = 0.15;
const ROLL = 0.2;
const SIP = 0.42;
const MOVING = 0.4;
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

export function createFight(game: Game, ears: Ears): Fight {
  const { content, events } = game;
  const warnings = new Map<ActorId, Sounding>();
  /** Wer zuletzt in Fels geschlagen hat, hat das schon gehört und braucht keinen Fehlschlag dazu. */
  const inRock = new Set<PlayerId>();
  /** Wann jemand zuletzt zu hören war, in Rechenschritten. */
  const heardAt = new Map<string, number>();
  const strained = new Set<PlayerId>();
  const sips = new Map<PlayerId, number>();

  const stranded = () => (game.state.actors ?? []).filter((actor): actor is StrandedState => actor.kind === "stranded");
  const speciesOf = (id: SpeciesId) => content.species?.find((species) => species.id === id);
  const playerOf = (id: PlayerId) => game.state.players.find((player) => player.id === id);
  const handOf = ({ position }: PlayerState): Vec2 => ({ x: position.x, y: position.y - content.tuning.player.height / 2 });

  const byPlayer = (id: PlayerId, name: SoundName, placement?: Placement) => {
    const player = playerOf(id);
    if (player) ears.at(name, handOf(player), placement);
  };
  /** Der Angriff kommt nicht mehr, also warnt auch nichts mehr davor. */
  const callOff = (id: ActorId) => {
    warnings.get(id)?.cut();
    warnings.delete(id);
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
      byPlayer(player, `swing-${toolOf(weapon)}`, heavy ? HEAVY : LIGHT);
    }),
    events.on("attackMissed", ({ player, weapon, heavy }) => {
      if (!inRock.has(player)) byPlayer(player, `miss-${toolOf(weapon)}`, heavy ? HEAVY : LIGHT);
    }),
    events.on("groundStruck", ({ player, weapon, heavy, at, tile }) => {
      inRock.add(player);
      const { gain, pitch } = heavy ? HEAVY : LIGHT;
      ears.at(`bite-${toolOf(weapon)}`, at, { gain: 0.8 * gain, pitch });
      ears.at(`hit-${materialOf(tile)}`, at, { gain: 0.7 * gain, pitch: 0.9 * pitch });
    }),
    events.on("strandedHit", ({ at, species, weapon, heavy, damage, crusted, weakSpot, isLast }) => {
      const { gain, pitch } = heavy ? HEAVY : LIGHT;
      const bite = `bite-${toolOf(weapon)}` as const;
      // Der Haken zieht einen Nassen nur mit. Das tut ihm nichts, also klingt auch nichts nach Treffer.
      if (damage === 0 && !crusted) {
        ears.at(bite, at, { gain: 0.5, pitch: 0.9 });
        return;
      }
      ears.at(bite, at, { gain: gain * (crusted ? ON_CRUST : 1), pitch });
      ears.at(crusted ? "blow-crust" : `blow-${speciesOf(species)?.hide ?? "shell"}`, at, { gain, pitch });
      if (weakSpot && !crusted) ears.at("weak", at, { pitch });
      if (isLast) ears.at("last", at, { gain });
    }),
    events.on("crustChanged", ({ at, change }) => ears.at(`crust-${change}`, at)),
    events.on("projectileLanded", ({ projectile, at, on }) => {
      if (on === "water") ears.at("splash", at, { gain: 0.35, pitch: 1.5 });
      else if (projectile === "spit") ears.at("spit", at);
      else if (on === "ground") {
        ears.at("bite-harpoon", at, { gain: 0.9 });
        ears.at("hit-stone", at, { gain: 0.5, pitch: 1.1 });
      }
    }),

    events.on("strandedAnnounced", ({ actor, species, at, seconds }) => {
      const behavior = speciesOf(species)?.behavior;
      if (!behavior) return;
      callOff(actor);
      const isAimedAtMe = stranded().some(({ id, action }) => id === actor && action.target === game.localPlayer);
      const sounding = ears.at(WARNINGS[behavior], at, isAimedAtMe ? { atLeast: AIMED_AT_ME } : undefined);
      if (sounding) warnings.set(actor, sounding);
      if (isAimedAtMe) ears.warn(seconds);
    }),
    events.on("strandedAttacked", ({ actor, species, at }) => {
      warnings.delete(actor);
      const behavior = speciesOf(species)?.behavior;
      if (behavior === "scuttle") ears.at("snap-crab", at);
      if (behavior === "cling") ears.at("spit-star", at);
    }),
    events.on("strandedSoaked", ({ at }) => ears.at("splash", at, { gain: 0.3, pitch: 1.35 })),
    events.on("strandedDried", ({ at }) => ears.at("tick", at)),
    events.on("strandedDowned", ({ actor, species, at }) => {
      callOff(actor);
      ears.at("topple", at, { pitch: speciesOf(species)?.hide === "soft" ? 0.8 : 1 });
    }),
    events.on("strandedSettled", ({ actor, outcome, at }) => {
      callOff(actor);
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
    events.on("gadgetFilled", ({ player }) => byPlayer(player, "fill")),
    events.on("gadgetEmpty", ({ player }) => byPlayer(player, "empty")),
  ];

  /** Beine und Stacheln, solange sie sich bewegen. */
  const footfalls = () => {
    const own = playerOf(game.localPlayer);
    if (!own) return;
    for (const { id, species, action, velocity, position, isRescued } of stranded()) {
      const def = speciesOf(species);
      if (!def || isRescued || Math.hypot(position.x - own.position.x, position.y - own.position.y) > FOOTFALL) continue;
      const speed = Math.abs(velocity.x);
      if (speed < MOVING) continue;
      if (def.behavior === "roll" && action.phase === "attack") {
        if (isDue(id, ROLL)) ears.at("roll", position);
      } else if (def.behavior === "scuttle" && action.phase === "idle" && isDue(id, SCUTTLE * Math.min(3, def.speed / speed))) ears.at("scuttle", position);
    }
  };

  /** Was man an der Figur hört, ohne dass es ein Ereignis dafür gibt. */
  const efforts = (player: PlayerState) => {
    const { id, fighter } = player;
    const action = fighter?.action;
    if (action?.kind === "attack" && action.phase === "windup" && !action.isReleased && !strained.has(id)) {
      const weapon = content.items.find((item) => item.id === action.weapon);
      if (weapon?.kind === "weapon" && action.elapsedSeconds > weapon.light.windupSeconds + HOLDS) {
        strained.add(id);
        byPlayer(id, "strain", { pitch: STRAIN_PITCH[toolOf(action.weapon)] });
      }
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

  return {
    update(isSubmerged) {
      footfalls();
      for (const player of game.state.players) if (player.presence !== "gone") efforts(player);
      const own = playerOf(game.localPlayer);
      const weakness = own ? weaknessOf(own) : 0;
      const [calm, last] = WHEEZE;
      // Unter Wasser atmet man ohnehin hörbar aus, dort wird nur der Abstand kürzer.
      if (weakness > 0 && !isSubmerged && isDue("wheeze", calm + (last - calm) * weakness)) ears.own("wheeze", { gain: 0.7 + 0.5 * weakness, direct: "world" });
    },
    stop() {
      for (const stop of listeners) stop();
    },
  };
}
