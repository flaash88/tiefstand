/** Verrauschter Text wie aus einem alten Empfänger: Zeichen kommen gestört an und fangen sich nacheinander. */

const MS_PER_SIGN = 34;
/** So lange kann ein Zeichen bei vollem Rauschen gestört bleiben. */
const LONGEST_STATIC_MS = 1800;
/** So oft springt eine Störung auf ein anderes Zeichen um. */
const FLICKER_MS = 70;
const STATIC = "░▒~=:·/#";

/** Fester Pseudozufall von 0 bis 1. Dieselbe Stelle rauscht im selben Moment immer gleich. */
export function scatter(a: number, b: number): number {
  const mixed = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return mixed - Math.floor(mixed);
}

/** Nach so vielen Millisekunden steht der Text vollständig und sauber da. */
export const typingMs = (text: string, noise: number) => text.length * MS_PER_SIGN + noise * LONGEST_STATIC_MS;

/** `noise` wie in content/texte/funk.json: 0 ist klar, 1 ist lange unverständlich. Mit `isCalm` flackert nichts, der Text steht gleich da. */
export function noisyText(text: string, noise: number, elapsedMs: number, isCalm = false): string {
  if (isCalm) return elapsedMs > 0 ? text : "";
  let shown = "";
  for (const [index, sign] of [...text].entries()) {
    const since = elapsedMs - (index + 1) * MS_PER_SIGN;
    if (since < 0) break;
    const isDisturbed = sign !== " " && since < scatter(index, text.length) * noise * LONGEST_STATIC_MS;
    shown += isDisturbed ? (STATIC[Math.floor(scatter(index, Math.floor(elapsedMs / FLICKER_MS)) * STATIC.length)] ?? sign) : sign;
  }
  return shown;
}
