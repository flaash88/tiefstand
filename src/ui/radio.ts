import { STEP_SECONDS, type GameHandle, type InputFrame, type MapObject, type RadioMessage, type RadioMessageId } from "../contracts";
import type { SoundControls } from "../contracts/modules";
import { drawGlyph } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { createDial } from "./dial";
import { button, dropFocus, el, keepConfirmKeys, onTap, pixelArt, setText } from "./dom";
import { noisyText, typingMs } from "./noise";
import { createQueue, isSeaOnAir, isStillTrue, LINE_GAP_MS, type OnAir, seaMessagesOf } from "./onair";
import { createRecall } from "./recall";
import { stationsOf } from "./tuning";
import { dialogView, isBeside, ownPlayer, radioLog, voiceName } from "./views";

/** So lange darf eine Antwort auf sich warten lassen, in Sekunden der Spielzeit. */
const ANSWER_SECONDS = 2.5;
/** Nach einem Ruckler oder einem Wechsel des Reiters nicht alles auf einmal nachholen. */
const MAX_FRAME_MS = 100;

const isRadio = ({ content }: GameHandle, id: string) => content.map.objects.some((object) => object.id === id && object.kind === "radio");

export interface Radio {
  /** Der laufende Spruch, oben im Bild. Er hält niemanden auf. */
  readonly node: HTMLElement;
  update(): void;
  /** Sprüche, die noch laufen oder warten. Das Funkgerät verrät sie nicht vorab. */
  unheard(): readonly RadioMessageId[];
  /** Rauschen der Frequenzskala, 0 bis 1. Zu hören, solange kein Spruch läuft. */
  tune(noise: number | null): void;
  destroy(): void;
}

/** Spielt eingegangene Funksprüche nacheinander ab. Während einer Pause oder eines Gesprächs wartet auch der Funk. */
export function createRadio(game: GameHandle, sound?: SoundControls): Radio {
  const speaker = el("strong", "speaker");
  const lines = el("div");
  lines.setAttribute("aria-hidden", "true");
  /** Vorgelesen wird der saubere Text, nicht das Rauschen. */
  const spoken = el("p", "spoken");
  spoken.setAttribute("role", "status");
  const signal = el("div", "signal", el("i"), el("i"), el("i"), el("i"));
  const node = el("div", "radio framed hidden", signal, speaker, lines, spoken);
  const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)");

  const sea = seaMessagesOf(game.content.texts.messages);
  const queue = createQueue(sea);
  /** Der Spruch, für den die Zeilen im Bild stehen, und seine Zeilen. */
  let shown: { readonly message: RadioMessage; readonly nodes: readonly HTMLElement[] } | null = null;
  let last = performance.now();
  /** Nur melden, was sich ändert. Sonst schaltet dieser stille Kanal am Anfang des Spiels den des Pegeldienstes ab. */
  let heard: { readonly noise: number | null; readonly message?: RadioMessageId } = { noise: null };
  let tunedNoise: number | null = null;
  const hear = (noise: number | null, message?: RadioMessageId) => {
    if (noise === heard.noise && message === heard.message) return;
    heard = { noise, ...(message !== undefined && { message }) };
    sound?.radio(noise, message);
  };

  const stopListening = [
    game.events.on("radioMessageReceived", ({ message: id }) => {
      const message = game.content.texts.messages.find((candidate) => candidate.id === id);
      if (message) queue.receive(message);
    }),
    game.events.on("waterLoweringStarted", () => queue.keepOnly((message) => isStillTrue(game.state, message))),
    // Wer weiterfunkt, will weiterhören: erst steht der Spruch ganz da, dann kommt der nächste.
    game.events.on("objectUsed", ({ player, object }) => {
      if (player === game.localPlayer && isRadio(game, object)) queue.hurry();
    }),
    // Wer jemandem gegenübersteht, muss nicht mehr hören, was vorhin über Funk kam. Nachlesen geht am Funkgerät.
    game.events.on("voiceFound", ({ voice }) => queue.keepOnly((message) => message.voice !== voice)),
  ];

  const show = ({ message, lines: planned }: OnAir) => {
    const nodes = planned.map(() => el("p"));
    node.style.setProperty("--noise", String(message.noise));
    lines.replaceChildren(...nodes);
    setText(spoken, `${voiceName(game, message.voice)}: ${message.lines.join(" ")}`);
    node.classList.remove("hidden");
    shown = { message, nodes };
    return nodes;
  };

  return {
    node,
    update() {
      const now = performance.now();
      const delta = Math.min(MAX_FRAME_MS, now - last);
      last = now;
      const isTalking = dialogView(game) !== null;
      const isSilent = queue.current() === null;
      node.classList.toggle("hidden", isTalking || isSilent);
      if (isTalking || isSilent) hear(isTalking ? null : tunedNoise);
      if (game.paused || isTalking) return;
      const playing = queue.advance(delta, isSeaOnAir(game.state, sea));
      if (!playing) return;
      const { message, elapsed } = playing;
      const nodes = shown?.message === message ? shown.nodes : show(playing);
      setText(speaker, voiceName(game, message.voice));
      let isReceiving = false;
      for (const [index, { text, from }] of playing.lines.entries()) {
        const since = elapsed - from;
        if (since > 0 && since < typingMs(text, message.noise)) isReceiving = true;
        const line = nodes[index];
        if (line) setText(line, since <= 0 ? "" : isCalm.matches ? text : noisyText(text, message.noise, since));
      }
      node.classList.toggle("receiving", isReceiving);
      // Zwischen den Zeilen bleibt der Kanal offen, erst nach der letzten ist er still.
      if (elapsed < playing.typedAt - LINE_GAP_MS) hear(isReceiving ? message.noise : 0, message.id);
      else hear(tunedNoise);
      if (!queue.finish()) return;
      shown = null;
      node.classList.add("hidden");
      setText(spoken, "");
    },
    unheard: queue.unheard,
    tune(noise) {
      tunedNoise = noise;
    },
    destroy() {
      for (const stop of stopListening) stop();
    },
  };
}

export interface RadioWindow {
  readonly node: HTMLElement;
  /** Eingabe, solange „Noch einmal funken“ läuft. Sie geht Tasten und Maus vor. */
  input(): InputFrame | null;
  close(): void;
  isOpen(): boolean;
  /** Für Tab: Mit den Pfeiltasten dreht man dann an der Frequenz. */
  focus(): void;
  update(): void;
  destroy(): void;
}

/** Fenster am Funkgerät: was man schon gehört hat, der neueste Spruch oben. Damit geht kein Hinweis verloren. */
export function createRadioWindow(
  game: GameHandle,
  live: Radio,
  note: (text: string) => void,
  onToggle: (isOpen: boolean) => void,
): RadioWindow {
  /** Ein wiederholter Spruch bleibt stehen, während er noch einmal läuft. */
  const heard = new Set<RadioMessageId>(game.state.progress.receivedMessages);
  const answers = new Set(game.content.texts.messages.filter(({ start }) => start?.on?.on === "objectUsed").map(({ id }) => id));
  let usedAt: MapObject | null = null;
  let seen = "";
  /** Kommt bis zu diesem Rechenschritt nichts, war es nur Rauschen. */
  let silentUntil: number | null = null;

  const closeButton = button("square", texts.bag.close, pixelArt(drawGlyph("close"), 2));
  onTap(closeButton, close);
  const list = el("div", "log");
  // Am Handy liegen die Knöpfe unter dem Fenster. Weiterfunken geht darum auch von hier.
  const again = button("choice main", texts.radio.again, el("span", "", texts.radio.again), el("kbd", "", texts.prompt.key));
  const recall = createRecall(game);
  const dial = createDial((radio, frequency) => game.dispatch({ type: "tuneRadio", radio, frequency }));
  onTap(again, () => {
    dropFocus();
    dial.goHome();
    if (usedAt) recall.call(usedAt.id);
  });
  const node = el(
    "section",
    "side radio-log framed hidden",
    el("header", "", el("strong", "title", texts.radio.title), closeButton),
    dial.node,
    el("div", "page", list),
    again,
  );
  node.setAttribute("aria-label", texts.radio.title);
  keepConfirmKeys(node);

  function close(): void {
    if (!usedAt) return;
    usedAt = null;
    recall.cancel();
    dial.reset();
    live.tune(null);
    node.classList.add("hidden");
    dropFocus();
    onToggle(false);
  }

  const stopListening = game.events.on("objectUsed", ({ player, object: id }) => {
    const radio = player === game.localPlayer && game.content.map.objects.find((object) => object.id === id);
    if (!radio || radio.kind !== "radio") return;
    const wasAnswered = [...heard].some((message) => answers.has(message));
    // Wer funkt, will mit denen reden, die auf Eddas Frequenz sind.
    dial.goHome();
    if (usedAt) return;
    // Beim ersten Mal gibt es nichts nachzulesen, da soll nur die Stimme kommen.
    if (!wasAnswered) {
      silentUntil = game.state.tick + ANSWER_SECONDS / STEP_SECONDS;
      return;
    }
    usedAt = radio;
    seen = "";
    node.classList.remove("hidden");
    onToggle(true);
  });

  return {
    node,
    close,
    isOpen: () => usedAt !== null,
    focus: dial.focus,
    input: recall.input,
    update() {
      const unheard = live.unheard();
      for (const id of game.state.progress.receivedMessages) if (!unheard.includes(id)) heard.add(id);
      if (unheard.length > 0) silentUntil = null;
      if (silentUntil !== null && game.state.tick >= silentUntil) {
        silentUntil = null;
        note(texts.radio.silence);
      }
      if (!usedAt) return;
      // Wer weggeht, hört auf zu lesen.
      if (!isBeside(ownPlayer(game), usedAt, game.content.tuning.player)) {
        close();
        return;
      }
      // Steht etwas anderes näher, etwa das Schachbrett, würde Benutzen dort landen.
      again.disabled = recall.input() === null && game.focusOf(game.localPlayer).nearbyObject !== usedAt.id;
      recall.update();
      live.tune(dial.update(usedAt.id, stationsOf(game.content.texts.messages, usedAt.id), unheard.length > 0));
      const log = radioLog(game).filter(({ id }) => heard.has(id));
      const now = JSON.stringify(log.map(({ id, speaker }) => [id, speaker]));
      if (now === seen) return;
      seen = now;
      list.parentElement?.scrollTo(0, 0);
      list.replaceChildren(
        ...log.map(({ speaker, lines }) => el("article", "", el("strong", "speaker", speaker), ...lines.map((line) => el("p", "", line)))),
      );
    },
    destroy: stopListening,
  };
}
