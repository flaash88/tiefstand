import type { GameHandle, RadioMessageId } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap } from "./dom";
import type { Memory } from "./memory";
import { talksOf, type Talk } from "./talks";
import { radioLog, voiceName } from "./views";

const KINDS = ["talks", "radio"] as const;
type Kind = (typeof KINDS)[number];

export interface Readback {
  readonly node: HTMLElement;
  /** Holt den neuesten Stand. Solange das Menü offen ist, kommt nichts dazu. */
  refresh(): void;
}

/** Nachlesen im Pausenmenü: Gespräche und Funk, das Neueste oben. `unheard`: Was noch läuft oder wartet, verrät es nicht. */
export function createReadback(game: GameHandle, memory: Memory, unheard: () => readonly RadioMessageId[]): Readback {
  const words = texts.readback;
  let shown: Kind = "talks";
  const list = el("div", "log");
  const choices = KINDS.map((id) => {
    const node = button("sift", words[id], words[id]);
    node.setAttribute("role", "radio");
    onTap(node, () => {
      shown = id;
      refresh();
      node.closest(".page-of-pause")?.scrollTo(0, 0);
    });
    return { id, node };
  });
  const group = el("div", "sifts", ...choices.map(({ node }) => node));
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", texts.pause.sections.readback);

  const talk = ({ lines }: Talk) => {
    let last: string | null = null;
    return el(
      "article",
      "",
      ...lines.flatMap(({ kind, voice, text }) => {
        const speaker = voice === null ? null : voiceName(game, voice);
        const isNew = speaker !== null && speaker !== last;
        // Wer nach einer Antwort weiterredet, braucht seinen Namen nicht noch einmal.
        if (speaker !== null) last = speaker;
        return [...(isNew ? [el("strong", "speaker", speaker)] : []), el("p", kind, text)];
      }),
    );
  };
  const entries: Readonly<Record<Kind, () => readonly HTMLElement[]>> = {
    talks: () => talksOf(game, memory.now().talks).map(talk),
    radio() {
      const waiting = unheard();
      return radioLog(game)
        .filter(({ id }) => !waiting.includes(id))
        .map(({ speaker, lines }) => el("article", "", el("strong", "speaker", speaker), ...lines.map((line) => el("p", "voice", line))));
    },
  };

  function refresh(): void {
    for (const { id, node } of choices) node.setAttribute("aria-checked", String(id === shown));
    const found = entries[shown]();
    list.replaceChildren(...(found.length > 0 ? found : [el("p", "nothing", words.none[shown])]));
  }

  return { node: el("div", "readback", group, list), refresh };
}
