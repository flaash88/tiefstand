import { STEP_SECONDS, type GameHandle, type InputFrame, type MapObject, type RadioMessage, type RadioMessageId } from "../contracts";
import type { SoundControls } from "../contracts/modules";
import { drawGlyph } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { createDial } from "./dial";
import { button, dropFocus, el, keepConfirmKeys, onTap, pixelArt, setText } from "./dom";
import { noisyText, typingMs } from "./noise";
import { createRecall } from "./recall";
import { stationsOf } from "./tuning";
import { dialogView, isBeside, ownPlayer, radioLog, voiceName } from "./views";

/** Pause zwischen zwei Zeilen und Zeit zum Fertiglesen am Schluss. */
const LINE_GAP_MS = 550;
const HOLD_MS = 2200;
const READ_MS_PER_SIGN = 32;
/** Kurze Stille, bevor der nächste Spruch kommt. */
const SILENCE_MS = 700;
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

interface Playing {
  readonly message: RadioMessage;
  readonly lines: readonly { readonly text: string; readonly from: number; readonly node: HTMLElement }[];
  /** Ab hier steht alles da. */
  readonly typedAt: number;
  readonly endsAt: number;
  elapsed: number;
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

  const waiting: RadioMessage[] = [];
  let playing: Playing | null = null;
  let silentFor = SILENCE_MS;
  let last = performance.now();
  /** Nur melden, was sich ändert. Sonst schaltet dieser stille Kanal am Anfang des Spiels den des Pegeldienstes ab. */
  let heardNoise: number | null = null;
  let tunedNoise: number | null = null;
  const hear = (noise: number | null) => {
    if (noise === heardNoise) return;
    heardNoise = noise;
    sound?.radio(noise);
  };

  const stopListening = [
    game.events.on("radioMessageReceived", ({ message: id }) => {
      const message = game.content.texts.messages.find((candidate) => candidate.id === id);
      // Wer aus Ungeduld dreimal funkt, bekommt denselben Satz nicht dreimal.
      if (message && playing?.message !== message && !waiting.includes(message)) waiting.push(message);
    }),
    // Wer weiterfunkt, will weiterhören: erst steht der Spruch ganz da, dann kommt der nächste.
    game.events.on("objectUsed", ({ player, object }) => {
      if (player !== game.localPlayer || !playing || !isRadio(game, object)) return;
      playing.elapsed = playing.elapsed < playing.typedAt ? playing.typedAt : playing.endsAt;
    }),
    // Wer jemandem gegenübersteht, muss nicht mehr hören, was vorhin über Funk kam. Nachlesen geht am Funkgerät.
    game.events.on("voiceFound", ({ voice }) => {
      const others = waiting.filter((message) => message.voice !== voice);
      waiting.splice(0, waiting.length, ...others);
    }),
  ];

  const start = (message: RadioMessage): Playing => {
    let from = 0;
    const shown = message.lines.map((text) => {
      const line = { text, from, node: el("p") };
      from += typingMs(text, message.noise) + LINE_GAP_MS;
      return line;
    });
    const signs = message.lines.reduce((sum, { length }) => sum + length, 0);
    node.style.setProperty("--noise", String(message.noise));
    lines.replaceChildren(...shown.map((line) => line.node));
    setText(spoken, `${voiceName(game, message.voice)}: ${message.lines.join(" ")}`);
    node.classList.remove("hidden");
    return { message, lines: shown, typedAt: from, endsAt: from + HOLD_MS + signs * READ_MS_PER_SIGN, elapsed: 0 };
  };

  return {
    node,
    update() {
      const now = performance.now();
      const delta = Math.min(MAX_FRAME_MS, now - last);
      last = now;
      const isTalking = dialogView(game) !== null;
      node.classList.toggle("hidden", isTalking || !playing);
      if (isTalking || !playing) hear(isTalking ? null : tunedNoise);
      if (game.paused || isTalking) return;
      if (!playing) {
        silentFor += delta;
        if (silentFor < SILENCE_MS) return;
        const next = waiting.shift();
        if (!next) return;
        playing = start(next);
      }
      playing.elapsed += delta;
      const { message, elapsed } = playing;
      setText(speaker, voiceName(game, message.voice));
      let isReceiving = false;
      for (const { text, from, node: line } of playing.lines) {
        const since = elapsed - from;
        if (since > 0 && since < typingMs(text, message.noise)) isReceiving = true;
        setText(line, since <= 0 ? "" : isCalm.matches ? text : noisyText(text, message.noise, since));
      }
      node.classList.toggle("receiving", isReceiving);
      // Zwischen den Zeilen bleibt der Kanal offen, erst nach der letzten ist er still.
      hear(elapsed < playing.typedAt - LINE_GAP_MS ? (isReceiving ? message.noise : 0) : tunedNoise);
      if (elapsed < playing.endsAt) return;
      playing = null;
      silentFor = 0;
      node.classList.add("hidden");
      setText(spoken, "");
    },
    unheard: () => [...(playing ? [playing.message.id] : []), ...waiting.map(({ id }) => id)],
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
