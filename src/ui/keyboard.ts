import type { InputSource } from "../contracts";

const KEYS = {
  left: ["ArrowLeft", "KeyA"],
  right: ["ArrowRight", "KeyD"],
  up: ["ArrowUp", "KeyW"],
  down: ["ArrowDown", "KeyS"],
  jump: ["Space"],
  mine: ["KeyJ"],
  build: ["KeyK"],
  interact: ["KeyE"],
} as const;

const USED = new Set<string>(Object.values(KEYS).flat());

export function createKeyboardInput(target: Window): InputSource & { destroy(): void } {
  const held = new Set<string>();
  const isHeld = (codes: readonly string[]) => codes.some((code) => held.has(code));

  const down = (event: KeyboardEvent) => {
    if (!USED.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    held.add(event.code);
  };
  const up = (event: KeyboardEvent) => held.delete(event.code);
  // Beim Fensterwechsel kommt kein keyup an, sonst liefe die Figur von allein weiter.
  const release = () => held.clear();

  target.addEventListener("keydown", down);
  target.addEventListener("keyup", up);
  target.addEventListener("blur", release);

  return {
    read: () => ({
      moveX: Number(isHeld(KEYS.right)) - Number(isHeld(KEYS.left)),
      moveY: Number(isHeld(KEYS.down)) - Number(isHeld(KEYS.up)),
      jump: isHeld(KEYS.jump),
      mine: isHeld(KEYS.mine),
      build: isHeld(KEYS.build),
      interact: isHeld(KEYS.interact),
    }),
    destroy() {
      target.removeEventListener("keydown", down);
      target.removeEventListener("keyup", up);
      target.removeEventListener("blur", release);
    },
  };
}
