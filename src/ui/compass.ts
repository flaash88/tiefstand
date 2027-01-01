import type { GameHandle, PlayerState, QuestId, Vec2 } from "../contracts";
import type { SaveSlotId } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { chosenQuest, createBearings, createFooting, deflection, waysToBundles, wayTo, type Bearing } from "./bearing";
import type { Calm } from "./calm";
import { el, setText } from "./dom";
import { snap } from "./place";

const KEY = "tiefstand.kompass";
/** Striche der Skala, in Schritten. */
const MARKS = [10, 20, 40, 80];
/** So steif und so träge schwingt die Nadel. Sie schießt einmal leicht übers Ziel und steht dann. */
const STIFFNESS = 90;
const DAMPING = 13;
/** Nach einem Ruckler springt sie, statt wild auszuschlagen. */
const MAX_FRAME_SECONDS = 0.05;

/** So nah gilt eine selbst gewählte Stelle als erreicht, in Schritten. */
const ARRIVED = 2;

/** Eine Stelle, zu der man selbst will, etwa wo man zuletzt Kalk gefunden hat. */
export interface Mark {
  readonly name: string;
  readonly at: Vec2;
}

export interface Compass {
  readonly node: HTMLElement;
  update(player: PlayerState): void;
  isOn(): boolean;
  /** Ein- und ausschalten. Gilt für dieses Gerät. */
  toggle(): void;
  /** Die Aufgabe, der er folgt. `null`, wenn keine läuft. */
  chosen(): QuestId | null;
  /** Folgt ab jetzt dieser Aufgabe, bis sie zu Ende ist. */
  choose(quest: QuestId): void;
  /** Zeigt dorthin statt zur Aufgabe, bis man da ist. Gilt auch, wenn der Kompass sonst aus ist. */
  point(mark: Mark | null): void;
  mark(): Mark | null;
}

/** Wo die Nadel zur Zeit `now` steht, wenn sie nach `to` will. Ohne Wackeln steht sie gleich dort. */
export function createSwing(calm: Pick<Calm, "isOn">): (to: number, now: number) => number {
  let at = 0;
  let speed = 0;
  let last: number | null = null;
  return (to, now) => {
    const seconds = Math.min(MAX_FRAME_SECONDS, (now - (last ?? now)) / 1000);
    last = now;
    if (calm.isOn()) {
      at = to;
      speed = 0;
    } else {
      speed += ((to - at) * STIFFNESS - speed * DAMPING) * seconds;
      at = Math.max(-1, Math.min(1, at + speed * seconds));
    }
    return at;
  };
}

/** Schmale Leiste oben, gebaut wie die Peilnadel eines Funkgeräts: links und rechts wie in der Welt, in der Mitte steht man selbst. */
export function createCompass(game: GameHandle, calm: Pick<Calm, "isOn">, slot: SaveSlotId | undefined): Compass {
  const isActive = (quest: QuestId) => game.state.progress.quests.some((state) => state.quest === quest && state.status === "active");
  const settings = remember(slot ?? 0, isActive, (quest) => game.content.quests.some(({ id }) => id === quest));
  const bearingOf = createBearings(game);
  const footing = createFooting();

  const needle = el("div", "needle-of-compass");
  const bundles = el("div", "bundles-of-compass");
  const lines = [0, ...MARKS.flatMap((steps) => [-steps, steps])].map((steps) => {
    const stroke = el("i", steps === 0 ? "here" : "");
    stroke.style.left = `${50 + 50 * deflection(steps)}%`;
    return stroke;
  });
  const scale = el("div", "bearing", ...lines, bundles, needle);
  const line = el("p");
  const node = el("div", "compass framed hidden", scale, line);

  let mark: Mark | null = null;
  const needleAt = createSwing(calm);
  /** Breite der Skala. Ändert sich nur mit dem Fenster, und Messen kostet jedes Mal ein neues Layout. */
  let half = 0;
  let measuredFor = "";

  const put = (sign: HTMLElement, part: number) => {
    const place = `translateX(${snap(part * half)}px)`;
    if (sign.style.transform !== place) sign.style.transform = place;
  };

  const compass: Compass = {
    node,
    isOn: settings.isOn,
    toggle: settings.toggle,
    chosen: () => chosenQuest(game.state, settings.picked()),
    choose(quest) {
      mark = null;
      settings.pick(quest);
    },
    point: (next) => void (mark = next),
    mark: () => mark,
    update(player) {
      const quest = compass.chosen();
      const from = footing(player);
      const toMark = mark && wayTo(from, mark.at, game.content.tuning.player.height);
      if (toMark && toMark.steps <= ARRIVED) mark = null;
      const toQuest = toMark ?? (quest === null ? null : bearingOf(quest, player, from));
      const toBundles = waysToBundles(game, from);
      const [nearest] = toBundles;
      const isShown = toMark !== null || (settings.isOn() && (toQuest !== null || nearest !== undefined));
      node.classList.toggle("hidden", !isShown);
      if (!isShown) return;

      const size = `${window.innerWidth} ${window.innerHeight} ${window.devicePixelRatio}`;
      if (measuredFor !== size || half === 0) {
        measuredFor = size;
        half = scale.clientWidth / 2;
      }
      put(needle, needleAt(toQuest?.kind === "way" ? deflection(toQuest.dx) : 0, performance.now()));
      // Ohne Richtung ist sie weg. In der Mitte hieße sie „genau hier“.
      node.dataset.shows = toQuest?.kind ?? "bundle";
      while (bundles.childElementCount > toBundles.length) bundles.lastElementChild?.remove();
      while (bundles.childElementCount < toBundles.length) bundles.append(el("i"));
      for (const [index, sign] of [...bundles.children].entries()) put(sign as HTMLElement, deflection(toBundles[index]?.dx ?? 0));
      setText(line, toMark && mark ? `${mark.name}: ${bearingText(toMark)}` : toQuest ? bearingText(toQuest) : nearest ? `${texts.compass.bundle}: ${bearingText(nearest)}` : "");
    },
  };
  return compass;
}

export function bearingText(bearing: Bearing): string {
  if (bearing.kind === "waits") return texts.compass.waits.replace("{hour}", String(bearing.hour));
  const base = bearing.kind === "near" ? texts.compass.near : (bearing.steps === 1 ? texts.compass.step : texts.compass.steps).replace("{count}", String(bearing.steps));
  if (bearing.slope === "level") return base;
  return `${base}, ${texts.compass.slopes[bearing.kind][bearing.slope]}`;
}

function store(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

/**
 * An oder aus gehört zum Gerät, die gewählte Aufgabe zum Platz. Gemerkt bleibt nur, was in diesem Spielstand auch läuft.
 * `isKnown`: Der Übungsraum kennt keine Aufgaben und nutzt denselben Platz. Er darf nicht löschen, was im echten Spiel gewählt ist.
 */
export function remember(slot: number, isActive: (quest: QuestId) => boolean, isKnown: (quest: QuestId) => boolean) {
  const pickedKey = `${KEY}.${slot}`;
  let isOn = true;
  let picked: QuestId | null = null;
  try {
    isOn = localStorage.getItem(KEY) !== "aus";
    picked = localStorage.getItem(pickedKey);
    if (picked !== null && !isActive(picked)) {
      if (isKnown(picked)) localStorage.removeItem(pickedKey);
      picked = null;
    }
  } catch {
    // Ohne Speicher gilt es bis zum Neuladen.
  }
  return {
    isOn: () => isOn,
    toggle() {
      isOn = !isOn;
      store(KEY, isOn ? "an" : "aus");
    },
    picked: () => picked,
    pick(quest: QuestId) {
      picked = quest;
      store(pickedKey, quest);
    },
  };
}
