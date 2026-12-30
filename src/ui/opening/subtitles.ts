/** Eine Zeile unter dem Bild. Ihre Teile kommen nacheinander dazu, so wie sie gesprochen werden. Zeiten in Sekunden. */
export interface Line {
  readonly until: number;
  readonly isRadio?: boolean;
  readonly parts: readonly { readonly at: number; readonly text: string }[];
}

export interface Subtitle {
  readonly text: string;
  readonly isRadio: boolean;
  readonly alpha: number;
}

const FADE_IN = 0.45;
const FADE_OUT = 0.35;

/** Was gerade zu lesen ist. Hängt nur an der Zeit, damit Pause und Sprünge nichts durcheinanderbringen. */
export function subtitleAt(lines: readonly Line[], seconds: number): Subtitle | null {
  const line = lines.find(({ parts, until }) => seconds >= (parts[0]?.at ?? Infinity) && seconds < until);
  if (!line) return null;
  const said = line.parts.filter(({ at }) => at <= seconds);
  const from = line.parts[0]?.at ?? 0;
  return {
    text: said.map(({ text }) => text).join(" "),
    isRadio: line.isRadio === true,
    alpha: Math.min(1, (seconds - from) / FADE_IN, (line.until - seconds) / FADE_OUT),
  };
}
