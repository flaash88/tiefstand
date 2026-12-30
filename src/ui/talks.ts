/** Gespräche zum Nachlesen. Ohne Browser, damit es sich testen lässt. */
import type { DialogChoice, DialogDef, DialogId, GameHandle, GameState, VoiceId } from "../contracts";
import type { Heard, Memories } from "./memory";

export interface ToldLine {
  /** `answer`: Das hat man selbst gesagt oder getan. */
  readonly kind: "voice" | "told" | "answer";
  readonly voice: VoiceId | null;
  readonly text: string;
}

export interface Talk {
  readonly id: DialogId;
  readonly lines: readonly ToldLine[];
}

/**
 * Hängt eine Stelle an. Was schon dasteht, kommt nicht noch einmal: Viele Gespräche kehren zur selben Frage zurück.
 * Das Gespräch rückt dabei nach hinten, denn es ist das neueste.
 */
export function withHeard(talks: Memories["talks"], dialog: DialogId, [tick, node, choice]: Heard): Memories["talks"] {
  const { [dialog]: before = [], ...others } = talks;
  if (before.some(([, at, chosen]) => at === node && (choice === undefined || chosen === choice))) {
    return Object.keys(talks).at(-1) === dialog ? talks : { ...others, [dialog]: before };
  }
  // Die Antwort gehört zu der Stelle, an der man gerade steht.
  const last = before.at(-1);
  const isAnswerToLast = choice !== undefined && last?.[1] === node && last[2] === undefined;
  const next: Heard = choice === undefined ? [tick, node] : [tick, node, choice];
  return { ...others, [dialog]: [...(isAnswerToLast ? before.slice(0, -1) : before), next] };
}

/**
 * Was sicher gesagt wurde, wenn niemand mitgeschrieben hat, etwa in Ständen aus der Zeit davor. Hängt der Weg an einer Antwort,
 * die nirgends steht, hört es dort auf. Lieber zu wenig als etwas, das nie jemand gesagt hat.
 */
function rebuilt({ nodes }: DialogDef, decisions: GameState["progress"]["decisions"]): readonly Heard[] {
  const isTaken = ({ effects = [] }: DialogChoice) => effects.some((effect) => effect.do === "decide" && decisions[effect.decision] === effect.option);
  const steps: Heard[] = [];
  let at = nodes[0];
  while (at && !steps.some(([, node]) => node === at?.id)) {
    const { id, choices, next } = at;
    const taken = choices?.find(isTaken);
    const ways = new Set(choices?.map((choice) => choice.next));
    steps.push(taken ? [0, id, taken.id] : [0, id]);
    const to = taken ? taken.next : choices ? (ways.size === 1 ? [...ways][0] : undefined) : next;
    at = nodes.find((node) => node.id === to);
  }
  return steps;
}

/** Alle beendeten Gespräche, das neueste zuerst. */
export function talksOf({ content, state }: Pick<GameHandle, "content" | "state">, heard: Memories["talks"]): readonly Talk[] {
  const { endedDialogs, decisions } = state.progress;
  // Was niemand mitgeschrieben hat, war davor.
  const order = [...endedDialogs.filter((id) => !(id in heard)), ...Object.keys(heard).filter((id) => endedDialogs.includes(id))];
  return order
    .flatMap((id) => content.texts.dialogs.filter((dialog) => dialog.id === id))
    .map((dialog): Talk => {
      const told = new Set<string>();
      const lines = (heard[dialog.id] ?? rebuilt(dialog, decisions)).flatMap(([, id, chosen]): readonly ToldLine[] => {
        const node = dialog.nodes.find((candidate) => candidate.id === id);
        if (!node) return [];
        const isFirst = !told.has(id);
        told.add(id);
        const { speaker: voice } = node;
        const answer = node.choices?.find((choice) => choice.id === chosen)?.text;
        return [
          ...(isFirst ? node.lines.map((text) => ({ kind: voice === null ? ("told" as const) : ("voice" as const), voice, text })) : []),
          ...(answer === undefined ? [] : [{ kind: "answer" as const, voice: null, text: answer }]),
        ];
      });
      return { id: dialog.id, lines };
    })
    .filter(({ lines }) => lines.length > 0)
    .toReversed();
}
