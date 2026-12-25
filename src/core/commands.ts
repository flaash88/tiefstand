import type { CommandFailure, GameContent, GameEvent, GameState, PlayerCommand, PlayerId, PlayerPresence } from "../contracts";

export interface CommandOutcome {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/** Führt einen Befehl aus. Befehle von Unbekannten und Ausgestiegenen bleiben ohne Wirkung. */
export function applyCommand(content: GameContent, state: GameState, request: PlayerCommand): CommandOutcome {
  const { player: id, command } = request;
  const player = state.players.find((candidate) => candidate.id === id);
  if (!player || player.presence === "gone") return { state, events: [] };

  const reject = (reason: CommandFailure): CommandOutcome => ({
    state,
    events: [{ name: "commandRejected", payload: { player: id, command, reason } }],
  });

  if (command.type === "setAway") return setPresence(state, id, command.away ? "away" : "here");
  if (player.presence === "away") return reject("away");
  if (command.type !== "setSluiceConsent") return reject("notImplemented");

  const { sluice, consent } = command;
  if (!content.map.objects.some((object) => object.kind === "sluice" && object.id === sluice)) return reject("unknownId");
  if (state.progress.openedSluices.includes(sluice)) return reject("alreadyDone");
  if (!state.progress.repairedSluices.includes(sluice)) return reject("notReady");
  return openIfAllAgree(setConsent({ state, events: [] }, sluice, id, consent), sluice);
}

function setPresence(state: GameState, id: PlayerId, presence: PlayerPresence): CommandOutcome {
  if (state.players.some((player) => player.id === id && player.presence === presence)) return { state, events: [] };
  const players = state.players.map((player) => (player.id === id ? { ...player, presence } : player));
  let outcome: CommandOutcome = {
    state: { ...state, players },
    events: [{ name: "playerPresenceChanged", payload: { player: id, presence } }],
  };
  // Niemand soll das Absenken verpassen, dem er vor dem Weggehen zugestimmt hat.
  if (presence !== "here") {
    for (const { sluice } of state.progress.sluiceConsents) outcome = setConsent(outcome, sluice, id, false);
  }
  return outcome;
}

function setConsent({ state, events }: CommandOutcome, sluice: string, id: PlayerId, consent: boolean): CommandOutcome {
  const agreed = state.progress.sluiceConsents.find((entry) => entry.sluice === sluice)?.players ?? [];
  if (agreed.includes(id) === consent) return { state, events };
  const players = consent ? [...agreed, id] : agreed.filter((other) => other !== id);
  const others = state.progress.sluiceConsents.filter((entry) => entry.sluice !== sluice);
  const sluiceConsents = players.length > 0 ? [...others, { sluice, players }] : others;
  return {
    state: { ...state, progress: { ...state.progress, sluiceConsents } },
    events: [...events, { name: "sluiceConsentChanged", payload: { sluice, player: id, consent } }],
  };
}

/** Das Absenken selbst beginnt mit F3. */
function openIfAllAgree({ state, events }: CommandOutcome, sluice: string): CommandOutcome {
  const { progress, players } = state;
  const agreed = progress.sluiceConsents.find((entry) => entry.sluice === sluice)?.players ?? [];
  if (!players.every((player) => player.presence === "gone" || agreed.includes(player.id))) return { state, events };
  return {
    state: {
      ...state,
      progress: {
        ...progress,
        openedSluices: [...progress.openedSluices, sluice],
        sluiceConsents: progress.sluiceConsents.filter((entry) => entry.sluice !== sluice),
      },
    },
    events: [...events, { name: "sluiceOpened", payload: { sluice } }],
  };
}
