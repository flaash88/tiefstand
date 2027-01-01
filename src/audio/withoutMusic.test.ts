import { afterEach, describe, expect, it, vi } from "vitest";
import { IDLE_INPUT, STEP_SECONDS, type GameState, type StrandedState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { loadContent } from "../engine/content";
import { mountAudio } from "./index";
import type { Rendered } from "./library";
import { BOSS_PHRASE_SECONDS, PHRASES as BOSS_PHRASES, SETS } from "./music/boss";
import { MUSIC_RATE, PIECE_NAMES, PLACES } from "./music/fragments";
import { LAYERS, PHRASES } from "./music/rhythm";
import { partsOf, SOUND_NAMES, takesOf } from "./sounds";
import { Device, Node } from "./testDevice";

/** Dieselben Minuten einmal mit und einmal ohne Musik, mit der echten Simulation. Der Unterschied darf nur die Musik sein. */

const content = loadContent();
const [sluice] = content.map.objects.filter((object) => object.kind === "sluice");
if (!sluice) throw new Error("Schleuse fehlt");
const gate = sluice;

/** Weiß bei jedem Klang, wann er begann und welche Spur es war. */
class Recorder extends Device {
  state = "running";
  isMusicSource = (source: Node) => (source.buffer as { readonly name?: string } | null)?.name === "music";
  readonly started: { readonly name: string; readonly at: number; readonly pitch: number; readonly gain: number }[] = [];
  constructor(private readonly names: ReadonlyMap<unknown, string>) {
    super();
  }
  resume = () => Promise.resolve();
  suspend = () => Promise.resolve();
  close = () => Promise.resolve();
  override createBuffer = (_: number, length: number, rate: number) => {
    const buffer = { duration: length / rate, name: "", copyToChannel: (samples: unknown) => void (buffer.name ||= this.names.get(samples) ?? "?") };
    return buffer;
  };
  override createBufferSource = () => {
    const source = new Node("source");
    source.start = () => {
      const { name = "?" } = (source.buffer ?? {}) as { readonly name?: string };
      if (!source.loop) this.started.push({ name, at: this.currentTime, pitch: source.playbackRate.value, gain: this.loudness(source) });
      if (!source.loop) endings.push({ source, at: this.currentTime + (source.buffer?.duration ?? 0) });
    };
    return source;
  };
}
let endings: { readonly source: Node; readonly at: number }[] = [];

/** Was im Spiel der Rechner nebenan ausrechnet, hier nur als leere Spuren. */
function library(): { readonly parts: readonly Rendered[]; readonly names: ReadonlyMap<unknown, string> } {
  const names = new Map<unknown, string>();
  const track = (name: string, seconds = 0.4) => {
    const samples = new Float32Array(Math.ceil(seconds * 100));
    Object.defineProperty(samples, "length", { value: Math.ceil(seconds * MUSIC_RATE) });
    names.set(samples, name);
    return samples;
  };
  const loop = () => track("loop");
  const parts: Rendered[] = [
    ...SOUND_NAMES.flatMap((name) => partsOf(name).flatMap((_, part) => Array.from({ length: takesOf(name) }, (__, take): Rendered => ({ kind: "take", name, part, samples: track(`${name}/${part}/${take}`) })))),
    ...LAYERS.flatMap((layer) => PHRASES.map((phrase): Rendered => ({ kind: "rhythm", rhythm: { layer, phrase, channels: [track("music", 4)] } }))),
    ...PLACES.flatMap((place) => PIECE_NAMES.map((piece): Rendered => ({ kind: "music", music: { place, piece, channels: [track("music", 8)] } }))),
    ...SETS.flatMap((set) => BOSS_PHRASES[set].map((_, phrase): Rendered => ({ kind: "boss", boss: { set, phrase, channels: [track("music", BOSS_PHRASE_SECONDS)] } }))),
    { kind: "loops", loops: { soft: new Float32Array(8), deep: new Float32Array(8), radio: loop(), cave: [loop(), loop()] } },
  ];
  return { parts, names };
}

const isMusic = ({ name }: { readonly name: string }) => name === "music";

function open(isMusicOn: boolean) {
  const { parts, names } = library();
  const device = new Recorder(names);
  endings = [];
  let frame = () => {};
  const page = Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true });
  const stored = JSON.stringify({ all: 1, music: 1, isMusicOn });
  const view = Object.assign(new EventTarget(), { document: page, localStorage: { getItem: () => stored, setItem() {} }, setTimeout: () => 0 });
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("window", view);
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("requestAnimationFrame", (next: () => void) => ((frame = next), 1));
  vi.stubGlobal("cancelAnimationFrame", () => {});
  vi.stubGlobal("AudioContext", function AudioContext() {
    return device;
  });
  const workers: { readonly name: string; readonly tell: (data: Rendered) => void }[] = [];
  vi.stubGlobal(
    "Worker",
    class {
      constructor(
        _: URL,
        private readonly options: { readonly name?: string },
      ) {}
      addEventListener(_: string, heard: (event: { readonly data: Rendered }) => void) {
        workers.push({ name: this.options.name ?? "", tell: (data) => heard({ data }) });
      }
      terminate() {}
    },
  );

  let change: Partial<GameState> | null = null;
  const session = createSoloSession(content, { seed: 1, before: (state) => (change ? { ...state, ...change } : state) });
  const audio = mountAudio(session);
  for (const part of parts) if (part.kind !== "boss") workers[0]?.tell(part);
  let toldBoss = false;
  view.dispatchEvent(new Event("keydown"));

  const pass = (seconds: number) => {
    for (let time = 0; time < seconds; time += STEP_SECONDS) {
      session.step(IDLE_INPUT);
      change = null;
      now += STEP_SECONDS * 1000;
      device.currentTime += STEP_SECONDS;
      const over = endings.filter(({ at }) => at <= device.currentTime);
      endings = endings.filter(({ at }) => at > device.currentTime);
      for (const { source } of over) source.finish();
      const boss = workers.find(({ name }) => name === "boss");
      if (boss && !toldBoss) for (const part of parts) if (part.kind === "boss") boss.tell(part);
      toldBoss ||= boss !== undefined;
      frame();
    }
  };
  const put = (next: Partial<GameState>, player: Partial<GameState["players"][number]> = {}) => {
    change = { ...next, players: session.state.players.map((own) => ({ ...own, ...player })) };
  };

  return { audio, session, pass, put, device, counts: () => device.started.filter(isMusic).length };
}

function listen(isMusicOn: boolean) {
  const { audio, session, pass, put, device } = open(isMusicOn);
  // Ein Vormittag am Hafen, damit 19 Uhr weit weg ist.
  put({ clock: { day: 2, minuteOfDay: 9 * 60 } });
  pass(45);
  // Tauchen, bis die Luft knapp wird und dann ausgeht.
  put({}, { position: { x: 75, y: 15 }, airSeconds: content.tuning.air.warningSeconds + 3 });
  pass(content.tuning.air.warningSeconds + 8);
  // Das Meer sinkt.
  put({ progress: { ...session.state.progress, repairedSluices: [gate.id] } }, { position: { x: gate.x + 0.5, y: gate.y + 1 } });
  pass(0.5);
  session.dispatch({ type: "setSluiceConsent", sluice: gate.id, consent: true });
  pass(80);
  // Jemand hat es auf einen abgesehen.
  const [foe] = (session.state.actors ?? []).filter((actor): actor is StrandedState => actor.kind === "stranded");
  if (foe) put({ clock: { ...session.state.clock, minuteOfDay: 9 * 60 } }, { position: { x: foe.position.x - 3, y: foe.position.y } });
  pass(25);

  audio.destroy();
  return { sounds: device.started.filter((sound) => !isMusic(sound)), music: device.started.filter(isMusic) };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Musik aus", () => {
  it("nimmt nur die Musik weg, alle Geräusche und Warnungen bleiben genau gleich", { timeout: 60_000 }, () => {
    const [loud, silent] = [listen(true), listen(false)];
    expect(silent.sounds).toEqual(loud.sounds);
    expect(silent.music).toEqual([]);
    expect(loud.music.length).toBeGreaterThan(0);
    const heard = new Set(silent.sounds.filter(({ gain }) => gain > 0).map(({ name }) => name.split("/")[0]));
    // Luft, Ohnmacht, Absenken, Angriff: alles, worauf auch die Musik antwortet.
    for (const name of ["heart", "faint", "gate", "boom"]) expect(heard).toContain(name);
    expect([...heard].filter((name) => name?.startsWith("warn-"))).not.toHaveLength(0);
  });

  it("der Schalter beendet, was gerade klingt, und beim Einschalten antworten ein paar Töne", () => {
    const { audio, pass, put, device, counts } = open(true);
    put({ clock: { day: 2, minuteOfDay: 9 * 60 } });
    while (counts() === 0) pass(0.5);
    const playing = () => endings.filter(({ source }) => !source.isStopped && device.isMusicSource(source));
    expect(playing()).toHaveLength(1);
    audio.sound?.switchMusic?.(false);
    pass(0.1);
    expect(playing()).toHaveLength(0);
    pass(400);
    expect(counts()).toBe(1);
    audio.sound?.switchMusic?.(true);
    expect(counts()).toBe(2);
    expect(audio.sound?.isMusicOn?.()).toBe(true);
    audio.destroy();
  });
  it.each([
    ["steht das Spiel still, geht die Musik danach weiter", true, 1],
    ["läuft das Spiel weiter, ist sie vorbei", false, 0],
  ])("schläft der Ton in einem anderen Fenster und %s", (_, isPaused, left) => {
    const { audio, session, pass, put, device, counts } = open(true);
    put({ clock: { day: 2, minuteOfDay: 9 * 60 } });
    while (counts() === 0) pass(0.5);
    session.setSuspended(isPaused);
    device.state = "suspended";
    pass(2);
    // Beim Zurückkommen läuft zuerst das Spiel, der Ton wacht ein paar Bilder später auf.
    session.setSuspended(false);
    pass(0.2);
    device.state = "running";
    pass(0.1);
    expect(endings.filter(({ source }) => !source.isStopped && device.isMusicSource(source))).toHaveLength(left);
    audio.destroy();
  });
});
