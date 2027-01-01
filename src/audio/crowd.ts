import type { BossSound } from "./bossSounds";
import type { FightSound } from "./fightSounds";
import type { SoundName } from "./sounds";

/**
 * Wer Vorrang hat, wenn vieles zugleich klingt, siehe SPIELBUCH.md, Abschnitt 19: Warnung, Luft und Leben, Stimme, eigene
 * Treffer, Gegner, Musik, Umgebung. Stimme und Musik haben eigene Kanäle.
 */
export type Rank = "warning" | "life" | "own" | "foe" | "world";
const ORDER: readonly Rank[] = ["world", "foe", "own", "life", "warning"];

const WARNING: ReadonlySet<SoundName> = new Set<FightSound | BossSound>(["warn-crab", "warn-star", "warn-urchin", "warn-hammer", "warn-sweep", "warn-roll", "warn-pinch", "rock-loose"]);
const LIFE: ReadonlySet<SoundName> = new Set(["heart", "gasp", "faint", "wake", "hurt", "wheeze"]);
const FOE: ReadonlySet<SoundName> = new Set<FightSound | BossSound>([
  ...(["snap-crab", "spit-star", "roll", "spit", "scuttle", "topple", "crash", "defeated", "rescued", "crust-returned", "crust-dissolved"] as const),
  ...(["rock-land", "pillar-break", "boss-breath", "boss-munch", "boss-step", "boss-wake", "boss-slam", "boss-swipe", "boss-rumble", "boss-bump", "boss-snap", "boss-pant", "boss-kneel", "boss-burst", "boss-whimper", "boss-sigh", "boss-gone", "boss-house"] as const),
]);
const WORLD: ReadonlySet<SoundName> = new Set(["drip", "creak", "rope", "lap", "tick", "trickle", "gull", "groan", "shift", "gurgle", "slosh", "memento-ring"]);
export const rankOf = (name: SoundName): Rank => 
  WARNING.has(name) ? "warning" : LIFE.has(name) ? "life" : FOE.has(name) ? "foe" : WORLD.has(name) ? "world" : "own";

/** Gleiche Töne so kurz nacheinander hört niemand als zwei, sie werden nur lauter und klirren. In Sekunden. */
const SAME_MOMENT = 0.045;
/** Ist der zweite so viel lauter, etwa der eigene Schlag nach einem fernen, geht er nicht im ersten unter. */
const LOUDER = 1.4;
/** Mehr zugleich ist Lärm und kostet Rechenzeit. */
const MOST = 12;

export type Verdict =
  | { readonly kind: "play"; readonly id: number; /** Dieser macht dafür Platz. */ readonly instead?: number }
  /** Es ist zu voll, oder derselbe Ton hat gerade erst begonnen. */
  | { readonly kind: "skip" };

/** Auf welchem Weg ein Ton ans Ohr kommt. Ein Tropfen im Funk ist nicht derselbe wie einer im Riff. */
export type Path = "world" | "ear" | "radio";

export interface Crowd {
  admit(name: SoundName, path: Path, now: number, gain: number): Verdict;
  ended(id: number): void;
}

export function createCrowd(): Crowd {
  interface Voice {
    readonly id: number;
    readonly name: SoundName;
    readonly path: Path;
    readonly at: number;
    readonly rank: number;
    readonly gain: number;
  }
  const playing = new Map<number, Voice>();
  let count = 0;
  return {
    admit(name, path, now, gain) {
      const isSame = (voice: Voice) => voice.name === name && voice.path === path && Math.abs(now - voice.at) < SAME_MOMENT && gain <= voice.gain * LOUDER;
      if ([...playing.values()].some(isSame)) return { kind: "skip" };
      const rank = ORDER.indexOf(rankOf(name));
      let instead: number | undefined;
      if (playing.size >= MOST) {
        // Es geht der Unwichtigste, unter gleichen der älteste.
        const [least] = [...playing.values()].toSorted((a, b) => a.rank - b.rank || a.at - b.at);
        if (!least || least.rank > rank) return { kind: "skip" };
        instead = least.id;
        playing.delete(least.id);
      }
      const id = count++;
      playing.set(id, { id, name, path, at: now, rank, gain });
      return instead === undefined ? { kind: "play", id } : { kind: "play", id, instead };
    },
    ended: (id) => void playing.delete(id),
  };
}
