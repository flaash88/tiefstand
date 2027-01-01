import type { ItemId, PlayerState } from "../contracts";
import type { Benches } from "./benches";
import type { LocateWorld } from "../contracts/modules";
import type { Guide } from "./guide";
import type { Hands } from "./hands";
import type { Hotbar } from "./hotbar";
import type { Memory } from "./memory";
import type { Mover } from "./mover";
import type { News } from "./news";
import type { Tooltip } from "./tooltip";

/** Was ein Reiter vom Fenster bekommt. */
export interface PageTools {
  readonly tooltip: Tooltip;
  readonly hands: Hands;
  readonly hotbar: Hotbar;
  readonly mover: Mover;
  readonly memory: Memory;
  readonly guide: Guide;
  /** Was noch einen Punkt trägt. Jedes Mal dasselbe, solange sich nichts daran ändert. */
  news(): News;
  /** Ein Feld für beide Reiter. Wer wechselt, sucht drüben weiter. */
  readonly search: HTMLInputElement;
  readonly locate: LocateWorld | undefined;
  close(): void;
  /** Ist das Fenster offen und dieser Reiter vorn? */
  isShown(): boolean;
}

/** Ein Reiter im Fenster. Das Fenster selbst kennt Suche, Reiter, Schnellleiste und Schließen. */
export interface Page {
  readonly node: HTMLElement;
  /** Bekommt den Fokus. Die Pfeiltasten wandern darin. */
  readonly list: HTMLElement;
  /** Gehört in die Kopfzeile des Fensters. */
  readonly head?: readonly HTMLElement[];
  /** Kommt nach vorn. Danach folgt gleich `update`. */
  open(): void;
  /** Das Suchwort ist ein anderes. */
  searched(): void;
  /** Kommt vor allem anderen dran, auch vor Esc, Entf und den Zahlen. */
  first?(event: KeyboardEvent): boolean;
  handleKey(event: KeyboardEvent): boolean;
  /** Welches Ding eine Zahl auf die Leiste legt. `byKeys`: Zuletzt haben die Pfeile oder die Suche gewählt, die Maus liegt nur da. */
  pointed(byKeys: boolean): ItemId | null;
  update(player: PlayerState, benches: Benches): void;
  destroy(): void;
}
