import type { SoundChannel, SoundControls } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { el, setVar } from "./dom";
import { createSwitch } from "./switch";

const STEPS = 10;
/** Tasten, die ein Regler selbst braucht. Alles andere gehört weiter dem Pausenmenü, auch hinauf und hinunter. */
const OWN_KEYS = /^(?:Arrow(?:Left|Right)|Home|End|Page(?:Up|Down))$/;

const ROWS: readonly SoundChannel[] = ["all", "world", "radio", "music"];

/** Abschnitt „Ton“ im Pausenmenü: je Kanal ein Regler für Maus, Finger oder Tab und Pfeiltasten. */
export function createVolumePanel(sound: SoundControls): HTMLElement {
  return el("div", "volumes", el("h2", "", texts.pause.sound), ...ROWS.map((channel) => createRow(sound, channel)));
}

/** Nur die Musik lässt sich ganz ausschalten, der Regler behält dabei seine Stellung. `null`: Der Klang kann es nicht. */
export function musicSwitch({ isMusicOn, switchMusic }: Pick<SoundControls, "isMusicOn" | "switchMusic">, channel: SoundChannel) {
  return channel === "music" && isMusicOn && switchMusic ? { isOn: isMusicOn, toggle: switchMusic } : null;
}

function createRow(sound: SoundControls, channel: SoundChannel): HTMLElement {
  const input = el("input");
  input.id = `ton-${channel}`;
  input.type = "range";
  input.min = "0";
  input.max = String(STEPS);
  input.step = "1";
  const label = el("label", "", texts.pause.volumes[channel]);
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
  const ways = musicSwitch(sound, channel);
  const power = ways && createSwitch(texts.pause.musicSwitch, ways.isOn, ways.toggle);
  input.value = String(Math.round(sound.volumeOf(channel) * STEPS));
  show();
  input.addEventListener("input", () => {
    sound.setVolume(channel, Number(input.value) / STEPS);
    show();
    // Wer am Regler dreht, will wieder etwas hören.
    power?.show();
  });
  input.addEventListener("keydown", (event) => {
    if (OWN_KEYS.test(event.key)) event.stopPropagation();
  });
  return el("div", "volume", label, input, shown, ...(power ? [power.node] : []));
}
