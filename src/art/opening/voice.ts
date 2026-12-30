import { smooth } from "./scene";

/** Gesprochenes, Silbe für Silbe: von, bis, und wie stark der Zeiger bei jeder Silbe ausschlägt. */
const PHRASES: readonly { readonly from: number; readonly to: number; readonly beats: readonly number[] }[] = [
  { from: 13.5, to: 14.6, beats: [0.86, 0.52, 0.72] }, // Pe-gel-dienst.
  { from: 15.3, to: 16.2, beats: [0.8, 0.44, 0.9] }, // Stu-fe fünf.
  { from: 16.9, to: 17.9, beats: [0.84, 0.5, 0.7, 0.4] }, // Un-ver-än-dert.
  { from: 18.7, to: 20.5, beats: [0.88, 0.5, 0.56, 0.42, 0.5, 0.82] }, // Ne-bel bis in die Früh.
  { from: 21.3, to: 22.5, beats: [0.74, 0.42, 0.8, 0.4, 0.66, 0.36] }, // Gu-te Nacht da o-ben.
];

/** Das Gerät ist an, solange es rauscht. */
const NOISE_FROM = 12.3;
const NOISE_TO = 22.6;

/** Krumme Verhältnisse, damit sich das Zittern nicht hörbar wiederholt. */
const tremble = (seconds: number) => Math.sin(seconds * 23.1) * 0.5 + Math.sin(seconds * 37.7 + 1.3) * 0.3 + Math.sin(seconds * 61.3 + 0.4) * 0.2;

function voiceAt(seconds: number): number {
  for (const { from, to, beats } of PHRASES) {
    if (seconds <= from || seconds >= to) continue;
    const beat = (to - from) / beats.length;
    let level = 0;
    for (const [index, strength] of beats.entries()) {
      const start = from + index * beat;
      // Der Zeiger springt mit der Silbe an und fällt träger zurück, als sie dauert. So sinkt er im Wort nie ganz ab.
      const rise = smooth(start, start + beat * 0.38, seconds);
      const fall = 1 - smooth(start + beat * 0.42, start + beat * 1.55, seconds);
      level = Math.max(level, strength * rise * fall);
    }
    return level * (1 - smooth(to - 0.16, to, seconds));
  }
  return 0;
}

/** Ausschlag des kleinen Zeigers am Funkgerät, 0 bis 1. Folgt der Stimme, dazwischen zittert er nur leise vom Rauschen. */
export function needleAt(seconds: number): number {
  const power = smooth(NOISE_FROM, NOISE_FROM + 0.35, seconds) * (1 - smooth(NOISE_TO - 0.12, NOISE_TO, seconds));
  if (power <= 0) return 0;
  const voice = voiceAt(seconds);
  const hiss = 0.055 + tremble(seconds) * 0.03;
  return Math.min(1, Math.max(0, (hiss + voice * (0.94 + tremble(seconds * 1.7) * 0.05)) * power));
}
