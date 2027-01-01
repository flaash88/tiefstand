import type { DisplayControls } from "../contracts/modules";
import { createFrameRate } from "./frameRate";

const STORAGE_KEY = "tiefstand.bildrate";
const KEY = "F3";
/** So oft wechseln die Zahlen, in Millisekunden. Öfter lässt sich nicht lesen. */
const REFRESH_MS = 500;

export interface Display extends Required<DisplayControls> {
  /** Ohne Wackeln und Blitze. Kann jederzeit wechseln, darum bei jedem Bild neu fragen. */
  readonly isCalm: boolean;
  /** Einmal je gezeichnetem Bild. */
  frameDrawn(now: number): void;
}

function isRemembered(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Anzeige der Bildrate, damit man sie ohne Entwicklerwerkzeuge messen kann. Mit F3, über das Menü oder am Handy mit
 * `?bildrate` in der Adresse. Bewusst nur Zahlen und Einheiten, darum braucht sie keinen Text aus content/.
 */
export function createDisplay(parent: HTMLElement): Display {
  const label = document.createElement("div");
  label.style.cssText =
    "position:absolute;left:max(4px,env(safe-area-inset-left));bottom:4px;padding:2px 8px;" +
    "font:12px/1.4 ui-monospace,monospace;color:#fff;background:rgb(0 0 0/.6);border-radius:3px;pointer-events:none;white-space:nowrap";
  let rate = createFrameRate();
  let shown = false;
  let refreshed = 0;

  const show = (next: boolean) => {
    shown = next;
    rate = createFrameRate();
    if (shown) parent.append(label);
    else label.remove();
  };
  // Ohne Speicher (privates Fenster) gilt die Einstellung eben nur bis zum Neuladen.
  const remember = () => {
    try {
      if (shown) localStorage.setItem(STORAGE_KEY, "1");
      else localStorage.removeItem(STORAGE_KEY);
    } catch {}
  };

  // Die Wahl merkt sich die Oberfläche. Bis sie sich meldet, gilt das System.
  let isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const controls: Display = {
    get isCalm() {
      return isCalm;
    },
    keepCalm(next) {
      isCalm = next;
    },
    get frameRateShown() {
      return shown;
    },
    showFrameRate(next) {
      show(next);
      remember();
    },
    frameDrawn(now) {
      if (!shown) return;
      rate.add(now);
      if (now - refreshed < REFRESH_MS) return;
      refreshed = now;
      const { perSecond, longestMs } = rate.read();
      const { devicePixelRatio, innerWidth, innerHeight } = window;
      const size = `${Math.round(innerWidth * devicePixelRatio)} × ${Math.round(innerHeight * devicePixelRatio)}`;
      label.textContent = `${perSecond} fps · max ${longestMs} ms · ${size}`;
    },
  };
  show(new URLSearchParams(location.search).has("bildrate") || isRemembered());
  window.addEventListener("keydown", (event) => {
    if (event.key !== KEY || event.repeat) return;
    // Sonst öffnet der Browser seine Suche.
    event.preventDefault();
    controls.showFrameRate(!shown);
  });
  return controls;
}
