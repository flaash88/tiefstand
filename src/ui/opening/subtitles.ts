/** Eine Zeile unter dem Bild. Ihre Teile kommen nacheinander dazu, so wie sie gesprochen werden. Zeiten in Sekunden. */
interface Cue {
  readonly from: readonly number[];
  readonly until: number;
  readonly isRadio?: true;
}

/** Zu den Zeilen in `intro.lines`, der Reihe nach. Kommt eine Aufnahme, richten sich die Funkzeilen nach ihr. */
export const CUES: readonly Cue[] = [
  { from: [0.4], until: 4.1 },
  { from: [5.1], until: 8.9 },
  { from: [9], until: 11.6 },
  { from: [13.5, 15.3, 16.9], until: 18.1, isRadio: true },
  { from: [18.7], until: 20.9, isRadio: true },
  { from: [21.3], until: 23, isRadio: true },
  { from: [23.9], until: 25.6 },
  { from: [26], until: 29.9 },
  { from: [31.2], until: 36.9 },
  { from: [42.2], until: 46.6 },
];

export interface Subtitle {
  readonly text: string;
  readonly isRadio: boolean;
  readonly alpha: number;
}

const FADE_IN = 0.45;
const FADE_OUT = 0.35;

/** Was gerade zu lesen ist. Hängt nur an der Zeit, damit Pause und Sprünge nichts durcheinanderbringen. */
export function subtitleAt(lines: readonly (readonly string[])[], seconds: number): Subtitle | null {
  const index = CUES.findIndex(({ from, until }) => seconds >= (from[0] ?? Infinity) && seconds < until);
  const [cue, line] = [CUES[index], lines[index]];
  if (!cue || !line) return null;
  return {
    text: line.filter((_, part) => seconds >= (cue.from[part] ?? 0)).join(" "),
    isRadio: cue.isRadio === true,
    alpha: Math.min(1, (seconds - (cue.from[0] ?? 0)) / FADE_IN, (cue.until - seconds) / FADE_OUT),
  };
}
