import type { ItemId, PlayerState } from "../contracts";
import type { Guide } from "./guide";
import type { Hands } from "./hands";
import type { Hotbar } from "./hotbar";
import type { Memory } from "./memory";
import type { News } from "./news";
import type { Tooltip } from "./tooltip";

/** Was ein Reiter vom Fenster bekommt. */
export interface PageTools {
  readonly tooltip: Tooltip;
  readonly hands: Hands;
  readonly hotbar: Hotbar;
  readonly memory: Memory;
  readonly guide: Guide;
  /** Was noch einen Punkt trägt. Jedes Mal dasselbe, solange sich nichts daran ändert. */
  news(): News;
  /** Ein Feld für beide Reiter. Wer wechselt, sucht drüben weiter. */
  readonly search: HTMLInputElement;
  close(): void;
  /** Ist das Fenster offen und dieser Reiter vorn? */
  isShown(): boolean;
}

/** Ein Reiter im Fenster. Das Fenster selbst kennt Suche, Reiter, Schnellleiste und Schließen. */
export interface Page {
  readonly node: HTMLElement;
  /** Bekommt den Fokus. Die Pfeiltasten wandern darin. */
  readonly list: HTMLElement;
  /** Kommt nach vorn. Danach folgt gleich `update`. */
  open(): void;
  /** Das Suchwort ist ein anderes. */
  searched(): void;
  handleKey(event: KeyboardEvent): boolean;
  /** Welches Ding eine Zahl auf die Leiste legt. `byKeys`: Zuletzt haben die Pfeile oder die Suche gewählt, die Maus liegt nur da. */
  pointed(byKeys: boolean): ItemId | null;
  update(player: PlayerState, inHarbor: boolean): void;
  destroy(): void;
}
