import { renderBossMusic, type RenderedBossMusic } from "./music/boss";
import { renderFragments, type RenderedMusic } from "./music/fragments";
import { renderRhythms, type RenderedRhythm } from "./music/rhythm";
import { partsOf, renderPart, SOUND_NAMES, TAKES, takesOf, type SoundName } from "./sounds";
import { caveEcho, noiseLoop, staticLoop, type Samples } from "./synth";

/** Werte pro Sekunde für alle Klänge und das Tongerät. Auf manchen Rechnern wären es sonst 192.000 und vierfache Arbeit. */
export const RATE = 48_000;
/** Rauschen braucht keine feinen Höhen, da reicht die Hälfte. */
export const LOOP_RATE = 24_000;
const LOOP_SECONDS = 7;
const STATIC_SECONDS = 5;
const ECHO_SECONDS = 1.3;
/** Die Kalkhöhlen sind weiter und glatter als jede Nische im Riff. Die ersten Wände kommen später, und der Ton steht doppelt so lange. */
const CAVERN_SECONDS = 2.7;
const CAVERN_WALLS = [0.043, 0.079, 0.131];

/** Klänge, die immer laufen, und der Hall. */
export interface Loops {
  readonly soft: Samples;
  readonly deep: Samples;
  readonly radio: Samples;
  /** Links und rechts. */
  readonly cave: readonly [Samples, Samples];
  readonly cavern: readonly [Samples, Samples];
}

/** Ein fertig gerechnetes Stück. Bis alles da ist, dauert es einen Moment, darum kommen sie einzeln. */
export type Rendered =
  | { readonly kind: "loops"; readonly loops: Loops }
  | { readonly kind: "take"; readonly name: SoundName; readonly part: number; readonly samples: Samples }
  | { readonly kind: "rhythm"; readonly rhythm: RenderedRhythm }
  | { readonly kind: "music"; readonly music: RenderedMusic }
  | { readonly kind: "boss"; readonly boss: RenderedBossMusic };

/** Rechnet alles. Zuerst die Dauerklänge, dann von jedem Klang eine Fassung, danach die übrigen. Musik hat Zeit. */
export function* renderLibrary(): Generator<Rendered> {
  yield {
    kind: "loops",
    loops: {
      soft: noiseLoop("soft", LOOP_SECONDS, LOOP_RATE, 1),
      deep: noiseLoop("deep", LOOP_SECONDS, LOOP_RATE, 3),
      radio: staticLoop(STATIC_SECONDS, LOOP_RATE, 5),
      cave: [caveEcho(ECHO_SECONDS, RATE, 1), caveEcho(ECHO_SECONDS, RATE, 2)],
      cavern: [caveEcho(CAVERN_SECONDS, RATE, 6, CAVERN_WALLS), caveEcho(CAVERN_SECONDS, RATE, 7, CAVERN_WALLS)],
    },
  };
  for (let take = 0; take < TAKES; take++) {
    for (const name of SOUND_NAMES) {
      if (take >= takesOf(name)) continue;
      for (const part of partsOf(name).keys()) yield { kind: "take", name, part, samples: renderPart(name, part, take, RATE) };
    }
  }
  for (const rhythm of renderRhythms()) yield { kind: "rhythm", rhythm };
  for (const music of renderFragments()) yield { kind: "music", music };
}

/** Die Musik eines Bosses kostet so viel wie alle Bruchstücke zusammen. Gerechnet wird sie erst, wenn man in seine Nähe kommt. */
export function* renderBoss(): Generator<Rendered> {
  for (const boss of renderBossMusic()) yield { kind: "boss", boss };
}
