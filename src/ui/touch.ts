import type { Vec2 } from "../contracts";
import { drawDisc, drawGlyph } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { nearestAction, type ActionPresses, type ActionTarget, type PadAction } from "./actions";
import { el, pixelArt } from "./dom";
import { followThumb, stickDirection } from "./stick";

const INK = 0x0b1e2a;
const SALT = 0xf3ead4;
const BRASS = 0xffb347;

export interface Stick {
  readonly node: HTMLElement;
  direction(): Vec2;
  release(): void;
  /** Der ruhende Knopf zeigt vor, wohin man ihn ziehen kann. */
  show(way: "sideways" | "left" | "right" | "up" | "down" | null): void;
}

/** Entsteht dort, wo der Daumen aufkommt. Im Ruhezustand zeigt er nur, wo man hingreifen kann. */
export function createStick(): Stick {
  const base = pixelArt(drawDisc(40, INK, SALT, 0.35), 3, "stick-base");
  const knob = pixelArt(drawDisc(18, BRASS, SALT, 0.9), 3, "stick-knob");
  const node = el("div", "stick", el("div", "stick-body", base, knob));
  const body = node.firstElementChild as HTMLElement;

  let finger: number | null = null;
  let center: Vec2 = { x: 0, y: 0 };
  let direction: Vec2 = { x: 0, y: 0 };

  const move = ({ clientX, clientY }: PointerEvent) => {
    center = followThumb(center, { x: clientX, y: clientY });
    const dx = clientX - center.x;
    const dy = clientY - center.y;
    direction = stickDirection(dx, dy);
    const { left, top } = node.getBoundingClientRect();
    body.style.transform = `translate(${center.x - left}px, ${center.y - top}px)`;
    knob.style.transform = `translate(-50%, -50%) translate(${dx}px, ${dy}px)`;
  };
  const release = () => {
    finger = null;
    direction = { x: 0, y: 0 };
    node.classList.remove("active");
    body.style.transform = "";
    knob.style.transform = "";
  };

  node.addEventListener("pointerdown", (event) => {
    if (finger !== null || event.pointerType === "mouse") return;
    finger = event.pointerId;
    node.setPointerCapture(finger);
    center = { x: event.clientX, y: event.clientY };
    node.classList.add("active");
    move(event);
  });
  node.addEventListener("pointermove", (event) => {
    if (event.pointerId === finger) move(event);
  });
  for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    node.addEventListener(end, (event) => {
      if (event.pointerId === finger) release();
    });
  }

  return {
    node,
    direction: () => direction,
    release,
    show(way) {
      if (way === null) delete node.dataset.show;
      else if (node.dataset.show !== way) node.dataset.show = way;
    },
  };
}

export interface ActionButton {
  readonly node: HTMLElement;
  readonly icon: HTMLElement;
  readonly label: HTMLElement;
}

export interface ActionPad {
  readonly node: HTMLElement;
  readonly buttons: Readonly<Record<PadAction, ActionButton>>;
}

function createActionButton(action: PadAction, size: number, rim = SALT): ActionButton {
  const { label, key } = texts.actions[action];
  const icon = el("span", "action-icon", pixelArt(drawGlyph(action), action === "jump" ? 3 : 2));
  const caption = el("span", "action-label");
  const node = el("div", `action action-${action}`, pixelArt(drawDisc(size, INK, rim, 0.6), 3), icon, caption, el("kbd", "", key));
  node.setAttribute("role", "button");
  node.setAttribute("aria-label", label);
  return { node, icon, label: caption };
}

/**
 * Nur auf diese Knöpfe darf ein Daumen hinüberrutschen. Bauen und Benutzen lösen sofort etwas aus,
 * da soll niemand beim langen Abbauen aus Versehen landen.
 */
const SLIDABLE: ReadonlySet<PadAction> = new Set<PadAction>(["jump", "mine"]);

/** Knöpfe unter dem rechten Daumen. Die ganze Fläche hört zu, es zählt der nächste Knopf. */
export function createActionPad(presses: ActionPresses): ActionPad {
  const buttons = {
    jump: createActionButton("jump", 27),
    mine: createActionButton("mine", 21),
    build: createActionButton("build", 21),
    interact: createActionButton("interact", 21, BRASS),
  };
  const entries = Object.entries(buttons) as [PadAction, ActionButton][];
  const node = el("div", "pad", ...entries.map(([, { node: child }]) => child));

  const targets = (): ActionTarget[] =>
    entries
      .filter(([, { node: child }]) => !child.classList.contains("hidden"))
      .map(([action, { node: child }]) => {
        const { left, top, width, height } = child.getBoundingClientRect();
        return { action, x: left + width / 2, y: top + height / 2, radius: width / 2 };
      });
  const touch = ({ type, pointerId, clientX, clientY }: PointerEvent) => {
    const action = nearestAction({ x: clientX, y: clientY }, targets());
    if (!action) presses.lift(pointerId);
    else if (type === "pointerdown" || SLIDABLE.has(action)) presses.press(action, pointerId);
  };

  node.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    node.setPointerCapture(event.pointerId);
    touch(event);
  });
  node.addEventListener("pointermove", (event) => {
    if (node.hasPointerCapture(event.pointerId)) touch(event);
  });
  node.addEventListener("pointerup", ({ pointerId }) => presses.lift(pointerId));
  node.addEventListener("pointercancel", ({ pointerId }) => presses.lift(pointerId));

  return { node, buttons };
}
