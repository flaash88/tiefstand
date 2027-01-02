import { STEP_SECONDS, type Blackout, type PlayerId } from "../contracts";
import { dropBundle } from "./bundles";
import { breakOffDialog } from "./dialogs";
import { lossesOf, rested } from "./fighter";
import { EPSILON } from "./geometry";
import { wakingPlace } from "./resting";
import { emit, findPlayer, updatePlayer, type Step } from "./step";
import { endWork } from "./workEnd";

/** So lange wird das Bild dunkel, siehe SPIELBUCH.md, Abschnitt 4. */
const BLACKOUT_SECONDS = 1;

/** Luft oder Leben ist zu Ende: Die Figur sinkt zusammen und lässt alles los. */
export function blackOut(step: Step, id: PlayerId, cause: Blackout["cause"]): void {
  const player = findPlayer(step.state, id);
  if (!player) return;
  updatePlayer(step, id, {
    blackout: { cause, elapsedSeconds: 0, durationSeconds: BLACKOUT_SECONDS },
    control: { ...player.control, jumpBufferSeconds: 0, mining: null },
    ...(player.fighter && { fighter: { ...player.fighter, action: null, queued: null, shove: null } }),
  });
  breakOffDialog(step, id);
  endWork(step, id, "hurt");
  emit(step, "playerBlackedOut", { player: id, cause });
}

/** Erst beim Aufwachen bleibt das Bündel liegen. Bis dahin kann im Koop noch jemand helfen (F5). */
export function comeRound(step: Step, id: PlayerId): void {
  const player = findPlayer(step.state, id);
  if (!player?.blackout) return;
  const { cause, durationSeconds } = player.blackout;
  const elapsedSeconds = player.blackout.elapsedSeconds + STEP_SECONDS;
  if (elapsedSeconds < durationSeconds - EPSILON) {
    updatePlayer(step, id, { blackout: { ...player.blackout, elapsedSeconds } });
    return;
  }
  dropBundle(step, id, lossesOf(step.content, player));
  updatePlayer(step, id, {
    airSeconds: player.maxAirSeconds,
    blackout: null,
    // Der Weg zurück an den Unglücksort wäre eine Abkürzung.
    trail: [],
    position: wakingPlace(step, player),
    velocity: { x: 0, y: 0 },
    pose: "idle",
    ...(player.fighter && { fighter: rested(player.fighter) }),
  });
  if (cause === "air") emit(step, "airDepleted", { player: id });
  emit(step, "playerWokeUp", { player: id, cause });
}
