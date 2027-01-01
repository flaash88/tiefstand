/** Was E am Bett und am Rastplatz bewirkt und was man sonst noch wählen kann. Ohne Browser, damit es sich testen lässt. */
import type { GameHandle, PlayerFocus, PlayerState, SleepTuning, SleepUntil, TilePos } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { clockText } from "./views";

export interface RestView {
  /** Bett oder Rastplatz. Darüber steht der Hinweis. */
  readonly at: TilePos & { readonly id: string };
  /** Was E tut. `null`: Hier geht es nur noch um die andere Zeit. */
  readonly label: string | null;
  /** Die andere Zeit, zu der man aufwachen kann. */
  readonly other: { readonly until: SleepUntil; readonly label: string } | null;
}

type Game = Pick<GameHandle, "content" | "state">;

const sleepText = (tuning: SleepTuning, until: SleepUntil) => texts.sleep.until.replace("{time}", clockText(tuning[until]));
const opposite = (until: SleepUntil): SleepUntil => (until === "morning" ? "evening" : "morning");
/** Kurz vor und während des Pegeldienstes schläft niemand von selbst ein. */
const isDuty = ({ evening, dutyEnds }: SleepTuning, { clock }: Game["state"]) => clock.minuteOfDay >= evening && clock.minuteOfDay < dutyEnds;

/** `null`: Hier gibt es nichts zum Schlafen oder Ausruhen. */
export function restView({ content, state }: Game, player: PlayerState, focus: PlayerFocus): RestView | null {
  const tuning = content.tuning.time.sleep;
  const bedOf = (id: string | null) => content.map.objects.find((object) => object.id === id && object.kind === "bed");
  const other = (until: SleepUntil) => (tuning ? { until, label: sleepText(tuning, until) } : null);

  if (player.sleep) {
    const bed = bedOf(player.sleep.in);
    // Wer schon einschläft, braucht keinen Hinweis mehr. Wer auf 20 Uhr oder den anderen wartet, darf sich umentscheiden.
    if (!bed || !tuning || player.sleep.seconds > 0) return null;
    const { minuteOfDay } = state.clock;
    const isNight = minuteOfDay >= tuning.dutyEnds || minuteOfDay < tuning.morning;
    return { at: bed, label: null, other: other(opposite(player.sleep.until ?? (isNight ? "morning" : "evening"))) };
  }

  const until = focus.sleepsUntil ?? null;
  const bed = bedOf(focus.nearbyObject);
  if (bed) {
    if (tuning && until) return { at: bed, label: sleepText(tuning, until), other: other(opposite(until)) };
    const canRest = tuning && isDuty(tuning, state) && !focus.isThreatened && !state.water.lowering;
    return { at: bed, label: texts.objects.bed, other: canRest ? other("morning") : null };
  }

  // E öffnet zuerst die Truhe, den Werkplatz oder die Tür, wenn sie näher sind.
  if (focus.nearbyObject !== null || focus.nearbyTile || focus.nearbyStorage || focus.nearbyStation) return null;
  const place = state.placed?.find(({ id }) => id === focus.nearbyRestPlace);
  if (!place) return null;
  if (player.resting !== place.id) return { at: place, label: texts.sleep.rest, other: null };
  return tuning && until ? { at: place, label: texts.sleep.doze.replace("{time}", clockText(tuning[until])), other: null } : null;
}

/** Warum sich gerade niemand hinlegt. Der Kern sagt am Bett selbst nichts dazu. */
export function whyAwake({ state }: Pick<Game, "state">, { isThreatened }: Pick<PlayerFocus, "isThreatened">): string {
  if (isThreatened) return texts.sleep.refused.threatened;
  return state.water.lowering ? texts.sleep.refused.sinking : texts.sleep.refused.busy;
}
