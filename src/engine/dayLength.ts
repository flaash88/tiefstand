import type { GameContent } from "../contracts";

/** Zwischen diesen Tageslängen soll Daniel entscheiden, in Minuten. Siehe SPIELBUCH.md, Abschnitt 5. */
const CHOICES = ["9", "12", "15"];

/** `?tag=12` in der Adresse macht den Tag zum Ausprobieren 12 Minuten lang. Der Spielstand bleibt derselbe. Auch der erste Abend läuft dann in diesem Takt. */
export function withDayLength(content: GameContent, search: string): GameContent {
  const minutes = new URLSearchParams(search).get("tag");
  if (minutes === null || !CHOICES.includes(minutes)) return content;
  const { tuning } = content;
  const { firstEvening: _, ...time } = tuning.time;
  return { ...content, tuning: { ...tuning, time: { ...time, dayLengthSeconds: Number(minutes) * 60 } } };
}
