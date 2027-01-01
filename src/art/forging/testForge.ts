import type { BlowResult, ForgeTuning, SmithView } from "../../contracts";
import { ENDING_SECONDS } from "./smithing";

/** Werte für Tests und Probebilder. Im Spiel stehen sie in content/spielwerte.json. */
export const TEST_FORGE: ForgeTuning = { heatSeconds: 2, coolSeconds: 5.2, beatSeconds: 1.2, windowSeconds: 0.12, blows: 5, fineBlows: 4 };
/** So oft je Sekunde steht ein Zustand im Ablauf. */
export const VIEWS_PER_SECOND = 50;

/**
 * Ein ganzes Stück, vom ersten Feuer bis zum Ansehen, so wie der Kern es liefern wird. `misses`: Diese Schläge, ab 0 gezählt, kommen zu spät.
 * Nur für Tests und Probebilder.
 */
export function playForge(item: string, misses: readonly number[] = [1], tuning: ForgeTuning = TEST_FORGE, level = 1): readonly SmithView[] {
  const step = 1 / VIEWS_PER_SECOND;
  const views: SmithView[] = [];
  const blows: BlowResult[] = [];
  let [phase, heat, sincePhase, moment]: ["heating" | "working", number, number, number] = ["heating", 0.05, 0, tuning.beatSeconds];
  let sinceBlow: number | null = null;
  const common = () => ({ look: { slot: 0, local: true }, item, level, seconds: views.length * step, sinceBlow, heat, blows: [...blows], blowsNeeded: tuning.blows });
  while (blows.length < tuning.blows) {
    if (views.length > 120 * VIEWS_PER_SECOND) throw new Error("Das Eisen wird kalt, bevor ein Schlag fällt.");
    views.push({ ...common(), step: phase, sincePhase, momentInSeconds: phase === "working" ? moment : null, tuning });
    sincePhase += step;
    if (sinceBlow !== null) sinceBlow += step;
    if (phase === "heating") {
      heat = Math.min(1, heat + step / tuning.heatSeconds);
      if (heat === 1) [phase, sincePhase, moment] = ["working", 0, tuning.beatSeconds];
      continue;
    }
    heat = Math.max(0, heat - step / tuning.coolSeconds);
    moment -= step;
    const isMissed = misses.includes(blows.length);
    if (moment <= (isMissed ? -0.3 : 0)) {
      blows.push(isMissed ? "late" : "good");
      [sinceBlow, moment] = [0, tuning.beatSeconds];
    }
    if (heat === 0) [phase, sincePhase] = ["heating", 0];
  }
  const isFine = blows.filter((blow) => blow === "good").length >= tuning.fineBlows;
  for (sinceBlow = 0; sinceBlow <= ENDING_SECONDS + step; sinceBlow += step) views.push({ ...common(), step: "done", isFine });
  return views;
}
