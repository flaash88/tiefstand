import type { MountedAudio } from "../contracts/modules";
import { watchPresence } from "../engine/presence";
import type { Rendered } from "./library";
import { MUSIC_RATE } from "./music/fragments";
import { createVolumes, loudnessOf } from "./volume";

const LEVEL = 0.4;
/** Erst sieht man das Haus, dann hört man etwas. */
const FIRST_AFTER = 1.5;
/** Dazwischen ist es lange still. */
const REST_SECONDS = 40;
/** Beim Losspielen klingt es noch ein wenig weiter, während sich die Welt aufbaut. */
const LEAVE_SECONDS = 1.6;
const GESTURES = ["pointerdown", "pointerup", "keydown"] as const;

/** Die halbe Titelmelodie, leise hinter dem Startbildschirm. Der Browser erlaubt sie oft erst nach der ersten Taste. */
export function mountTitleMusic(): MountedAudio {
  const volumes = createVolumes(() => window.localStorage);
  const loudness = LEVEL * loudnessOf(volumes.read("all")) * loudnessOf(volumes.read("music"));
  const listeners = new AbortController();
  let context: AudioContext | null = null;
  let level: GainNode | null = null;

  const renderer = new Worker(new URL("./render.worker.ts", import.meta.url), { type: "module", name: "title" });
  renderer.addEventListener("message", ({ data }: MessageEvent<Rendered>) => {
    if (data.kind !== "music" || !context || !level) return;
    const { channels } = data.music;
    const buffer = context.createBuffer(channels.length, channels[0]?.length ?? 1, MUSIC_RATE);
    for (const [index, samples] of channels.entries()) buffer.copyToChannel(samples, index);
    // Die Uhr des Tongeräts läuft erst mit der Erlaubnis und steht, solange niemand da ist.
    const play = (after: number) => {
      if (!context || !level) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(level);
      source.addEventListener("ended", () => play(REST_SECONDS));
      source.start(context.currentTime + after);
    };
    play(FIRST_AFTER);
  });

  let isPresent = watchPresence(window, (present) => {
    isPresent = present;
    follow();
  });
  function follow(): void {
    if (!context || loudness === 0) return;
    // Ohne Erlaubnis schlägt das fehl oder wartet. Die nächste Taste versucht es wieder.
    (isPresent ? context.resume() : context.suspend()).catch(() => {});
  }
  try {
    context = new AudioContext({ latencyHint: "playback" });
    level = context.createGain();
    level.gain.value = loudness;
    level.connect(context.destination);
    for (const type of GESTURES) window.addEventListener(type, follow, { signal: listeners.signal, capture: true });
    follow();
  } catch {
    // Kein Tongerät oder ein alter Browser. Der Startbildschirm geht auch stumm.
  }

  return {
    destroy() {
      listeners.abort();
      renderer.terminate();
      if (!context || !level) return;
      level.gain.setTargetAtTime(0, context.currentTime, LEAVE_SECONDS / 4);
      const leaving = context;
      [context, level] = [null, null];
      window.setTimeout(() => void leaving.close().catch(() => {}), LEAVE_SECONDS * 1000);
    },
  };
}
