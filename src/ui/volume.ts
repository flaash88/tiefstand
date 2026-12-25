import type { SoundControls } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { el, setVar } from "./dom";

const STEPS = 10;
/** Tasten, die der Regler selbst braucht. Alles andere gehört weiter dem Pausenmenü. */
const OWN_KEYS = /^(?:Arrow\w+|Home|End|Page(?:Up|Down))$/;

/** Regler für die Lautstärke: Maus, Finger oder Tab und Pfeiltasten. */
export function createVolumeControl(sound: SoundControls): HTMLElement {
  const input = el("input");
  input.id = "lautstaerke";
  input.type = "range";
  input.min = "0";
  input.max = String(STEPS);
  input.step = "1";
  const label = el("label", "", texts.pause.volume);
  label.htmlFor = input.id;
  const shown = el("span");
  // Vorlesehilfen bekommen denselben Text schon vom Regler.
  shown.setAttribute("aria-hidden", "true");

  const show = () => {
    const share = Number(input.value) / STEPS;
    const text = share === 0 ? texts.pause.muted : `${Math.round(share * 100)} %`;
    shown.textContent = text;
    input.setAttribute("aria-valuetext", text);
    setVar(input, "--share", String(share));
  };
  input.value = String(Math.round(sound.volume * STEPS));
  show();
  input.addEventListener("input", () => {
    sound.setVolume(Number(input.value) / STEPS);
    show();
  });
  input.addEventListener("keydown", (event) => {
    if (OWN_KEYS.test(event.key)) event.stopPropagation();
  });
  return el("div", "volume", label, input, shown);
}
