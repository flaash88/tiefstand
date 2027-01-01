import type { BlowResult, ForgeTuning, SmithView } from "../../contracts";
import { ENDING_SECONDS } from "./smithing";

/** Werte für Tests und Probebilder. Im Spiel stehen sie in content/spielwerte.json. */
export const TEST_FORGE: ForgeTuning = { heatSeconds: 2, coolSeconds: 5.2, beatSeconds: 1.2, windowSeconds: 0.12, blows: 5, fineBlows: 4 };
/** So oft je Sekunde steht ein Zustand im Ablauf. */
export const VIEWS_PER_SECOND = 50;

/** Was jemand an der Esse in diesem Augenblick tut. `back`: das Eisen zurück ins Feuer legen. */
export type Deed = "strike" | "back" | null;
type Decide = (now: { readonly moment: number; readonly blows: number; readonly sincePhase: number; readonly sinceBlow: number | null }) => Deed;

/** Ein ganzes Stück, vom ersten Feuer bis zum Ansehen, so wie der Kern es liefern wird. Nur für Tests und Probebilder. */
export function runForge(item: string, decide: Decide, tuning: ForgeTuning = TEST_FORGE, level = 1): readonly SmithView[] {
  const step = 1 / VIEWS_PER_SECOND;
  const views: SmithView[] = [];
  const blows: BlowResult[] = [];
  let phase = "heating" as "heating" | "working";
  let [heat, sincePhase, moment] = [0.05, 0, tuning.beatSeconds];
  let clock = 0;
  const struckAt: number[] = [];
  const sinceBlows = () => struckAt.map((seconds) => clock - seconds);
  const phases: number[] = [];
  const common = () => ({ look: { slot: 0, local: true }, item, level, seconds: views.length * step, sinceBlows: sinceBlows(), phases: [...phases], heat, blows: [...blows], blowsNeeded: tuning.blows });
  const enter = (next: "heating" | "working") => {
    phases.push(sincePhase);
    [phase, sincePhase, moment] = [next, 0, tuning.beatSeconds];
  };
  while (blows.length < tuning.blows) {
    if (views.length > 120 * VIEWS_PER_SECOND) throw new Error("Das Eisen wird kalt, bevor ein Schlag fällt.");
    views.push({ ...common(), step: phase, sincePhase, momentInSeconds: phase === "working" ? moment : null, tuning });
    sincePhase += step;
    clock += step;
    if (phase === "heating") {
      heat = Math.min(1, heat + step / tuning.heatSeconds);
      if (heat === 1) enter("working");
      continue;
    }
    heat = Math.max(0, heat - step / tuning.coolSeconds);
    moment -= step;
    const deed = decide({ moment, blows: blows.length, sincePhase, sinceBlow: sinceBlows().at(-1) ?? null });
    if (deed === "strike") {
      blows.push(Math.abs(moment) <= tuning.windowSeconds ? "good" : moment > 0 ? "early" : "late");
      struckAt.push(clock);
      moment = tuning.beatSeconds;
    }
    if (blows.length < tuning.blows && (heat === 0 || deed === "back")) enter("heating");
  }
  phases.push(sincePhase);
  const isFine = blows.filter((blow) => blow === "good").length >= tuning.fineBlows;
  for (const end = clock + ENDING_SECONDS + step; clock <= end; clock += step) views.push({ ...common(), step: "done", isFine });
  return views;
}

/** Jemand schlägt immer im richtigen Moment. `misses`: Diese Schläge, ab 0 gezählt, kommen zu spät. */
export const playForge = (item: string, misses: readonly number[] = [1], tuning: ForgeTuning = TEST_FORGE, level = 1): readonly SmithView[] =>
  runForge(item, ({ moment, blows }) => (moment <= (misses.includes(blows) ? -0.3 : 0) ? "strike" : null), tuning, level);
