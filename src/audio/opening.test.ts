import { describe, expect, it } from "vitest";
import { TEARS_AT } from "../art/opening/scene";
import type { Loops } from "./library";
import type { RenderedMusic } from "./music/fragments";
import { AHEAD, createOpening, createOpeningDesk, CUES, MELODY, mixAt, type OpeningCue, type OpeningDesk, type OpeningMix } from "./opening";
import { partsOf, renderPart, SOUND_NAMES, type SoundName } from "./sounds";
import { createRandom } from "./synth";

const END = 47.9;

/** Ein Pult, das nur mitschreibt. `at`: die Zeit der Eröffnung, zu der ein Klang wirklich beginnt. */
function listen() {
  const started: { readonly cue: OpeningCue; readonly at: number }[] = [];
  /** `starts`: wann es am Lautsprecher beginnt. Diese Uhr läuft weiter, auch wenn die Eröffnung steht. */
  let ordered: { readonly cue: OpeningCue; readonly at: number; readonly starts: number }[] = [];
  let clock = 0;
  const log = { seconds: 0, hushed: 0, mix: null as OpeningMix | null, position: null as number | null };
  const desk: OpeningDesk = {
    play: (cue, delay) => void ordered.push({ cue, at: log.seconds + delay, starts: clock / 1000 + delay }),
    mix: (mix) => void (log.mix = mix),
    melody: (position) => void (log.position = position),
    hush() {
      log.hushed++;
      ordered = [];
      log.position = null;
    },
  };
  const opening = createOpening();
  return {
    log,
    opening,
    started,
    /** Ein Bild: Vorher vergeht echte Zeit, in der Bestelltes beginnt. */
    frame(seconds: number, passed = 1 / 60, isAudible = true) {
      clock += passed * 1000;
      started.push(...ordered.filter(({ starts }) => starts <= clock / 1000).map(({ cue, at }) => ({ cue, at })));
      ordered = ordered.filter(({ starts }) => starts > clock / 1000);
      log.seconds = seconds;
      opening.follow(seconds, clock, isAudible ? desk : null);
    },
  };
}

describe("Partitur der Eröffnung", () => {
  it("jeder Einsatz kommt genau einmal und zur rechten Zeit, auch wenn Bilder hängen", () => {
    for (const seed of [1, 2, 3]) {
      const random = createRandom(seed);
      const { frame, started } = listen();
      frame(0);
      for (let seconds = 0; seconds < END + 1; ) {
        const step = random() < 0.05 ? AHEAD * random() : 0.004 + 0.03 * random();
        seconds += step;
        frame(seconds, step);
      }
      expect(started.map(({ cue }) => cue)).toEqual(CUES);
      for (const { cue, at } of started) expect(at).toBeCloseTo(cue.at, 6);
    }
  });

  it("steht die Zeit, ist es nach 0,3 Sekunden still, und danach geht es an derselben Stelle weiter", () => {
    const { frame, started, log, opening } = listen();
    let seconds = 0;
    const run = (until: number) => {
      for (; seconds < until; seconds += 1 / 60) frame(seconds);
    };
    run(4.95);
    expect(log.hushed).toBe(1);
    const stopped = seconds - 1 / 60;
    let waited = 0;
    for (; log.hushed === 1; waited += 1 / 60) frame(stopped);
    expect(waited).toBeLessThan(0.12);
    expect(opening.mix.rain).toBe(0);
    const heard = started.length;
    for (let index = 0; index < 600; index++) frame(stopped);
    expect(started).toHaveLength(heard);
    run(END + 1);
    expect(log.hushed).toBe(2);
    expect(started.map(({ cue }) => cue)).toEqual(CUES);
  });

  it("wartet der Film im Nebel auf die Welt, ist das Meer weiter zu hören, und danach geht es ohne Sprung weiter", () => {
    const { frame, started, log, opening } = listen();
    for (let seconds = 40; seconds < TEARS_AT; seconds += 1 / 60) frame(seconds);
    for (let index = 0; index < 300; index++) frame(TEARS_AT);
    expect(log.hushed).toBe(1);
    expect(opening.mix.water).toBeGreaterThan(0);
    for (let seconds = TEARS_AT + 1 / 60; seconds < END + 1; seconds += 1 / 60) frame(seconds);
    expect(log.hushed).toBe(1);
    expect(started.map(({ cue }) => cue)).toEqual(CUES.filter(({ at }) => at > 40));
  });

  it("ein einzelnes langes Bild ist noch kein Stillstand", () => {
    const { frame, log } = listen();
    frame(1);
    frame(1.016);
    frame(1.016, 0.9);
    expect(log.hushed).toBe(1);
  });

  it("springt die Zeit oder fehlt die Erlaubnis für Ton, wird nichts nachgeholt", () => {
    const silent = listen();
    for (let seconds = 0; seconds < 12; seconds += 1 / 60) silent.frame(seconds, 1 / 60, false);
    for (let seconds = 12; seconds < 13; seconds += 1 / 60) silent.frame(seconds);
    expect(silent.started.length).toBeGreaterThan(0);
    expect(silent.started.every(({ cue }) => cue.at > 12)).toBe(true);

    const jumping = listen();
    for (const from of [0, 29, 36]) for (let seconds = from; seconds < from + 1; seconds += 1 / 60) jumping.frame(seconds);
    const heard = jumping.started.map(({ cue }) => cue.at);
    expect(heard.filter((at) => (at > 1 && at < 29) || (at > 30 && at < 36))).toEqual([]);
    expect(new Set(heard).size).toBe(heard.length);
  });

  it("die Uhr schlägt ein einziges Mal und tickt bis dahin jede Sekunde", () => {
    const at = (sound: SoundName) => CUES.filter((cue) => cue.sound === sound).map((cue) => cue.at);
    expect(at("clock-strike")).toHaveLength(1);
    expect(at("clock-tick").slice(0, 9)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(at("oar").slice(0, 4)).toEqual([30.6, 32.6, 34.6, 36.6]);
    expect(at("landing")).toEqual([40.3]);
  });

  it("nur am Funk hört man Funk, die Stimme deutlich über dem Rauschen, und nach dem Ausschalten sofort nichts", () => {
    const loudest = (from: number, to: number) => Math.max(...Array.from({ length: 60 }, (_, index) => mixAt(from + ((to - from) * index) / 60).radio));
    expect(loudest(0, 12.3)).toBe(0);
    expect(loudest(22.6, END)).toBe(0);
    const noise = loudest(14.8, 15.2);
    expect(noise).toBeGreaterThan(0);
    for (const [from, to] of [[13.5, 14.6], [15.3, 16.2], [16.9, 17.9], [18.7, 20.5], [21.3, 22.5]] as const) expect(loudest(from, to)).toBeGreaterThan(noise * 2.5);
    expect(mixAt(24).rain).toBeLessThan(0.15);
  });

  it("die Welt des Spiels kommt erst ab 41 Sekunden, weich und bis zum Ende ganz", () => {
    expect(mixAt(41).world).toBe(0);
    expect(mixAt(42).world).toBeLessThan(0.2);
    expect(mixAt(END).world).toBe(1);
    for (let seconds = 0; seconds < END; seconds += 0.1) {
      const [now, next] = [mixAt(seconds), mixAt(seconds + 0.1)];
      for (const part of ["rain", "fog", "water", "world"] as const) expect(Math.abs(next[part] - now[part])).toBeLessThan(0.26);
    }
  });
});

/** Ein Tongerät ohne Ton. Es merkt sich, was wann beginnt und aufhört und wohin die Regler unterwegs sind. */
class Param {
  value = 0;
  setTargetAtTime(value: number) {
    this.value = value;
  }
}
class Node {
  readonly gain = new Param();
  readonly frequency = new Param();
  readonly pan = new Param();
  readonly playbackRate = new Param();
  readonly Q = new Param();
  readonly targets: Node[] = [];
  buffer: { readonly duration: number } | null = null;
  loop = false;
  type = "";
  from = Infinity;
  offset = 0;
  until = Infinity;
  private readonly listeners: (() => void)[] = [];
  constructor(readonly kind: string) {}
  connect(target: Node | Param) {
    if (target instanceof Node) this.targets.push(target);
    return target;
  }
  disconnect() {
    this.targets.length = 0;
  }
  addEventListener(_: string, listener: () => void) {
    this.listeners.push(listener);
  }
  start(at = 0, offset = 0) {
    [this.from, this.offset] = [at, offset];
    if (this.buffer && !this.loop) this.until = at + this.buffer.duration - offset;
  }
  stop(at: number) {
    this.until = Math.min(this.until, at);
  }
  finish() {
    for (const listener of this.listeners.splice(0)) listener();
  }
}
class Device {
  currentTime = 0;
  readonly destination = new Node("destination");
  readonly nodes: Node[] = [];
  private make(kind: string) {
    const node = new Node(kind);
    this.nodes.push(node);
    return node;
  }
  createGain = () => this.make("gain");
  createBiquadFilter = () => this.make("filter");
  createStereoPanner = () => this.make("pan");
  createOscillator = () => this.make("source");
  createBufferSource = () => this.make("source");
  createBuffer = (_: number, length: number, rate: number) => ({ duration: length / rate, copyToChannel() {} });

  running = () => this.nodes.filter(({ kind, from, until }) => kind === "source" && from < Infinity && until > this.currentTime);
  pass(seconds: number) {
    this.currentTime += seconds;
    for (const node of this.nodes) if (node.until <= this.currentTime) node.finish();
  }
  /** Lautester Weg von hier bis zum Lautsprecher. */
  loudness(from: Node): number {
    if (from === this.destination) return 1;
    const own = from.kind === "gain" ? from.gain.value : 1;
    return own * Math.max(0, ...from.targets.map((target) => this.loudness(target)));
  }
}

const SECOND = new Float32Array(48_000);
const LOOPS: Loops = { soft: SECOND, deep: SECOND, radio: SECOND, cave: [SECOND, SECOND], cavern: [SECOND, SECOND] };
const TAKES = new Map<SoundName, readonly (readonly Float32Array<ArrayBuffer>[])[]>(SOUND_NAMES.map((name) => [name, partsOf(name).map(() => [SECOND])]));
const MUSIC: RenderedMusic = { place: "title", piece: "title", channels: [new Float32Array(20 * 24_000)] };

function setUp(takes = TAKES) {
  const device = new Device();
  const desk = createOpeningDesk(device as unknown as BaseAudioContext, LOOPS, takes, () => MUSIC);
  for (const channel of ["all", "world", "radio", "music"] as const) desk.setLoudness(channel, 1);
  const opening = createOpening();
  const run = (from: number, to: number) => {
    for (let seconds = from; seconds < to; seconds += 1 / 60) {
      opening.follow(seconds, seconds * 1000, desk);
      device.pass(1 / 60);
    }
  };
  return { device, desk, run };
}

describe("Pult der Eröffnung", () => {
  it.each([3.2, 10.2, 12.35, 20, 31, 40.4, 43, END])("wird bei %s Sekunden abgebrochen, läuft nach 0,2 Sekunden nichts mehr", (quit) => {
    const { device, desk, run } = setUp();
    run(0, quit);
    expect(device.running().some((source) => device.loudness(source) > 0)).toBe(true);
    desk.close();
    expect(Math.max(...device.running().map((source) => device.loudness(source)))).toBe(0);
    device.pass(0.2);
    expect(device.running()).toEqual([]);
    // Es hängt auch nichts mehr am Lautsprecher.
    expect(device.nodes.filter(({ targets }) => targets.includes(device.destination))).toEqual([]);
  });

  it("nach einem Stillstand laufen nur die Dauerklänge weiter, der alte Schlag kommt nicht zurück", () => {
    const { device, desk, run } = setUp();
    run(9, 10.3);
    const isSingle = ({ loop, buffer }: Node) => !loop && buffer !== null;
    expect(device.running().some(isSingle)).toBe(true);
    desk.hush();
    device.pass(0.2);
    expect(device.running().some(isSingle)).toBe(false);
    desk.mix(mixAt(10.3));
    expect(device.running().some((source) => device.loudness(source) > 0)).toBe(true);
  });

  it("die Melodie läuft einmal, setzt nach einem Stillstand mitten drin wieder ein und ist vor dem nächsten Takt weg", () => {
    const { device, desk, run } = setUp();
    const tunes = () => device.nodes.filter(({ buffer, from }) => buffer?.duration === 20 && from < Infinity);
    run(41, 43);
    expect(tunes()).toHaveLength(1);
    expect(tunes()[0]?.offset).toBeLessThan(0.02);
    desk.hush();
    device.pass(3);
    run(43, 48);
    expect(tunes()).toHaveLength(2);
    expect(tunes()[1]?.offset).toBeCloseTo(43 - MELODY.from, 1);
    expect(tunes().every(({ until }) => until < Infinity)).toBe(true);
  });

  it("jeder Regler wirkt nur auf seinen Teil", () => {
    const { device, desk, run } = setUp();
    run(42, 43.4);
    const [tune, others] = [device.running().filter(({ buffer }) => buffer?.duration === 20), device.running().filter(({ buffer }) => buffer?.duration !== 20)];
    desk.setLoudness("music", 0);
    expect(tune.map((source) => device.loudness(source))).toEqual([0]);
    expect(Math.max(...others.map((source) => device.loudness(source)))).toBeGreaterThan(0);
    desk.setLoudness("world", 0);
    expect(Math.max(...others.map((source) => device.loudness(source)))).toBe(0);
  });

  it("was noch nicht fertig gerechnet ist, bleibt still, ohne die anderen aufzuhalten", () => {
    const { device, run } = setUp(new Map([...TAKES, ["clock-tick", []]]));
    run(0, 3);
    expect(device.running().length).toBeGreaterThan(0);
  });
});

describe("Neue Klänge", () => {
  /** Startwerte hängen an der Stelle in der Liste. Diese sind von Daniel freigegeben. */
  const APPROVED =
    "step-stone step-coral step-wood step-plant step-water hit-stone hit-coral hit-wood hit-plant break-stone break-coral break-wood break-plant stroke splash surface press relief breath heart gasp faint wake drip creak rope lap tick trickle found gift craft radio-on radio-off gate boom groan shift gurgle slosh gull".split(" ");
  const ENERGIES = { "step-stone": 29.6604, "break-coral": 21.2768, heart: 99.4819, creak: 127.0884, found: 11.6263, "radio-on": 15.2512, "radio-off": 17.214, gate: 32.0975, gull: 1034.6284 } as const;

  it("lassen die alten, wie sie waren", () => {
    expect(SOUND_NAMES.slice(0, APPROVED.length)).toEqual(APPROVED);
    for (const [name, energy] of Object.entries(ENERGIES)) {
      expect(renderPart(name as SoundName, 0, 0, 12_000).reduce((sum, value) => sum + value * value, 0)).toBeCloseTo(energy, 2);
    }
  });
});
