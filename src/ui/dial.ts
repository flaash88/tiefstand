import type { ObjectId } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import band from "../../content/texte/skala.json";
import { button, el, setText } from "./dom";
import { GRAB, grab, hear, noiseAt, STATION_WIDTH, type Station } from "./tuning";

const { dial: words } = texts.radio;
const { home, from, to, scraps } = band;

/** So breit ist ein Kilohertz auf der Skala, in CSS-Pixeln. */
const KHZ_PX = 2;
const LABEL_EVERY = 100;
/** Kilohertz pro Sekunde beim Halten eines Knopfs. Wer länger hält, will weit. */
const SLOW = 16;
const FAST = 220;
const SPEED_UP_MS = 1600;
const KEY_STEP = 3;
const WHEEL_KHZ = 0.05;
/** So lange muss der Zeiger ruhen, bis man wirklich zuhört. */
const REST_MS = 450;
/** Zeit, in der sich der Abstand zum Einrasten halbiert. */
const SLIDE_MS = 60;
const MAX_FRAME_MS = 100;

export interface Dial {
  readonly node: HTMLElement;
  /** Bekommt die Tasten. Links und rechts drehen dann hier, statt die Figur zu bewegen. */
  focus(): void;
  /** Dreht von selbst dorthin zurück, wo Edda das Gerät eingestellt hat. */
  goHome(): void;
  /** Sofort zurück, für das nächste Einschalten. */
  reset(): void;
  /** `isBusy`: Es kommt gerade ein Funkspruch. Dann wartet der Sender. Zurück kommt das Rauschen, auf Eddas Frequenz keines. */
  update(radio: ObjectId, stations: readonly Station[], isBusy: boolean): number | null;
}

/** Die Frequenzskala am Funkgerät. `onTuned` kommt einmal, sobald der Zeiger auf einem Sender ruht. */
export function createDial(onTuned: (radio: ObjectId, frequency: number) => void): Dial {
  let at = home;
  /** Hierhin gleitet der Zeiger gerade. */
  let goal: number | null = null;
  let turning: { readonly way: -1 | 1; readonly since: number } | null = null;
  let drag: { readonly pointer: number; readonly x: number; readonly at: number } | null = null;
  let movedAt = 0;
  /** Hier ist der Zeiger eingerastet. */
  let settled: number | null = home;
  /** Von hier dreht gerade jemand weg. */
  let leaving: number | null = null;
  let tuned: number | null = null;
  let last = performance.now();
  const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)");

  const move = (next: number) => {
    if (settled !== null && next !== at) {
      leaving = settled;
      settled = null;
    }
    at = Math.min(to, Math.max(from, next));
    goal = null;
    movedAt = performance.now();
  };

  const strip = el("div", "strip");
  strip.style.width = `${(to - from) * KHZ_PX}px`;
  for (let mark = Math.ceil(from / LABEL_EVERY) * LABEL_EVERY; mark <= to; mark += LABEL_EVERY) {
    const label = el("span", "", String(mark));
    label.style.left = `${(mark - from) * KHZ_PX}px`;
    strip.append(label);
  }
  // Eddas Kratzer im Lack: So findet man immer zurück.
  const scratch = el("i", "scratch");
  scratch.style.left = `${(home - from) * KHZ_PX}px`;
  strip.append(scratch);

  const scale = el("div", "scale", strip, el("i", "needle"));
  scale.tabIndex = 0;
  scale.setAttribute("role", "slider");
  scale.setAttribute("aria-label", words.label);
  scale.setAttribute("aria-valuemin", String(from));
  scale.setAttribute("aria-valuemax", String(to));
  scale.addEventListener("pointerdown", ({ pointerId, clientX, button: mouseButton }) => {
    if (mouseButton !== 0 || drag) return;
    scale.setPointerCapture(pointerId);
    drag = { pointer: pointerId, x: clientX, at };
    move(at);
  });
  // Man schiebt die Skala, nicht den Zeiger.
  scale.addEventListener("pointermove", ({ pointerId, clientX }) => {
    // Bei großer Anzeige ist auch die Skala größer, als sie selbst weiß.
    const zoom = scale.getBoundingClientRect().width / scale.offsetWidth || 1;
    if (drag?.pointer === pointerId) move(drag.at - (clientX - drag.x) / (KHZ_PX * zoom));
  });
  const drop = ({ pointerId }: PointerEvent) => {
    if (drag?.pointer === pointerId) drag = null;
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) scale.addEventListener(type, drop);
  // Die Maus soll keinen Fokus geben, sonst drehen danach die Pfeiltasten hier, statt die Figur zu bewegen.
  scale.addEventListener("mousedown", (event) => event.preventDefault());
  scale.addEventListener("keydown", (event) => {
    const way = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
    if (way === 0) return;
    event.preventDefault();
    event.stopPropagation();
    move(Math.round(at) + way * KEY_STEP);
  });

  const turnButton = (way: -1 | 1, label: string, className: string) => {
    const node = button(`square ${className}`, label, el("i"));
    node.addEventListener("pointerdown", ({ button: mouseButton, pointerId }) => {
      if (mouseButton !== 0) return;
      node.setPointerCapture(pointerId);
      node.classList.add("down");
      turning = { way, since: performance.now() };
      // Schon der kürzeste Tipp bewegt etwas.
      move(Math.round(at) + way);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      node.addEventListener(type, () => {
        node.classList.remove("down");
        if (turning?.way === way) turning = null;
      });
    }
    node.addEventListener("mousedown", (event) => event.preventDefault());
    // Tastatur: `detail` ist nur dann 0, wenn kein Zeiger im Spiel war.
    node.addEventListener("click", ({ detail }) => detail === 0 && move(Math.round(at) + way * KEY_STEP));
    return node;
  };

  const reading = el("strong");
  const sound = el("p", "sound");
  const node = el(
    "div",
    "dial",
    el("div", "band", turnButton(-1, words.lower, "lower"), scale, turnButton(1, words.higher, "higher")),
    el("div", "heard", sound, reading),
  );
  node.addEventListener("wheel", (event) => {
    event.preventDefault();
    move(at + event.deltaY * WHEEL_KHZ);
  });

  return {
    node,
    focus: () => scale.focus(),
    goHome() {
      goal = home;
    },
    reset() {
      at = home;
      settled = home;
      leaving = null;
      goal = null;
      turning = null;
      drag = null;
      tuned = null;
    },
    update(radio, stations, isBusy) {
      const now = performance.now();
      const delta = Math.min(MAX_FRAME_MS, now - last);
      last = now;
      if (turning) {
        const held = Math.min(1, (now - turning.since) / SPEED_UP_MS);
        move(at + (turning.way * (SLOW + (FAST - SLOW) * held * held) * delta) / 1000);
      } else if (!drag) {
        if (leaving !== null && Math.abs(at - leaving) > GRAB) leaving = null;
        goal ??= grab(at, [home, ...stations.map(({ frequency }) => frequency)], leaving);
        if (goal !== null) at = Math.abs(goal - at) < 0.3 ? goal : goal + (at - goal) * 0.5 ** (delta / SLIDE_MS);
        if (at === goal) settled = at;
      }

      // Erst wer ganz wegdreht und wiederkommt, schaltet neu ein.
      if (tuned !== null && Math.abs(at - tuned) > STATION_WIDTH) tuned = null;
      const station = stations.find(({ frequency }) => frequency === at);
      const isResting = !turning && !drag && now - movedAt > REST_MS;
      if (station && isResting && !isBusy && tuned === null) {
        tuned = station.frequency;
        onTuned(radio, tuned);
      }

      const shown = String(Math.round(at));
      strip.style.transform = `translateX(${Math.round((from - at) * KHZ_PX)}px)`;
      setText(reading, `${shown} ${words.unit}`);
      if (scale.getAttribute("aria-valuenow") !== shown) scale.setAttribute("aria-valuenow", shown);
      let line = hear(at, stations, scraps, isCalm.matches ? 0 : now);
      if (at === home) line = words.known;
      else if (station && tuned !== null) line = isBusy ? words.tuned : words.between;
      setText(sound, line);
      node.classList.toggle("clear", at === home || station !== undefined);
      return at === home ? null : noiseAt(at, stations);
    },
  };
}
