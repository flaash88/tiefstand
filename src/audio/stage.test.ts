import { describe, expect, it } from "vitest";
import type { Loops } from "./library";
import { mixAt } from "./lowering";
import { partsOf, SOUND_NAMES, type SoundName } from "./sounds";
import { createStage } from "./stage";
import type { Surroundings } from "./surroundings";

/** Ein Tongerät ohne Ton: Es merkt sich nur, was womit verbunden ist und wohin jeder Regler unterwegs ist. */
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
  readonly threshold = new Param();
  readonly knee = new Param();
  readonly ratio = new Param();
  readonly attack = new Param();
  readonly release = new Param();
  buffer: { readonly duration: number } | null = null;
  loop = false;
  type = "";
  readonly targets: unknown[] = [];
  isStopped = false;
  private ended = () => {};
  constructor(readonly kind: string) {}
  connect<T>(target: T): T {
    this.targets.push(target);
    return target;
  }
  disconnect() {
    this.targets.length = 0;
  }
  addEventListener(_: string, ended: () => void) {
    this.ended = ended;
  }
  start() {}
  stop() {
    this.isStopped = true;
  }
  finish() {
    this.ended();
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
  createConvolver = () => this.make("convolver");
  createOscillator = () => this.make("oscillator");
  createDynamicsCompressor = () => this.make("compressor");
  createBufferSource = () => this.make("source");
  createBuffer = (_: number, length: number, rate: number) => ({ duration: length / rate, copyToChannel() {} });

  /** Verstärkung aller Wege von hier bis zum Lautsprecher, jeder für sich. */
  paths(from: Node): readonly number[] {
    if (from === this.destination) return [1];
    const own = from.kind === "gain" ? from.gain.value : 1;
    return from.targets.flatMap((target) => (target instanceof Node ? this.paths(target).map((gain) => gain * own) : []));
  }
  /** Gibt es einen Weg zum Lautsprecher, auf dem nichts die Höhen verschluckt? */
  isClear = (from: Node): boolean => from === this.destination || (!(from.kind === "filter" && from.type === "lowpass" && from.frequency.value < 1000) && from.targets.some((target) => target instanceof Node && this.isClear(target)));
  loudness = (from: Node) => Math.max(0, ...this.paths(from));
}

const SAMPLES = new Float32Array(480);
const LOOPS: Loops = { soft: SAMPLES, deep: SAMPLES, radio: SAMPLES, cave: [SAMPLES, SAMPLES] };
const TAKES = new Map<SoundName, readonly (readonly Float32Array<ArrayBuffer>[])[]>(SOUND_NAMES.map((name) => [name, partsOf(name).map(() => [SAMPLES, SAMPLES])]));
const HARBOR: Surroundings = { isSubmerged: false, waves: 0.8, wavesSide: 0, wind: 0.5, enclosed: 0 };
const STILL = mixAt({ share: null, since: Infinity });

function setUp(takes = TAKES) {
  const device = new Device();
  const stage = createStage(device as unknown as BaseAudioContext, LOOPS, takes);
  for (const channel of ["all", "world", "radio", "music", "voice"] as const) stage.setLoudness(channel, 1);
  const loops = device.nodes.filter(({ kind, loop }) => kind === "source" && loop);
  const played = () => device.nodes.filter(({ kind, loop }) => kind === "source" && !loop);
  /** Was gerade erst dazugekommen ist. */
  const play = (...args: Parameters<typeof stage.play>) => {
    const before = played().length;
    stage.play(...args);
    return played().slice(before);
  };
  const noise = () => Math.hypot(...loops.flatMap((loop) => device.paths(loop)));
  return { device, stage, play, played, noise };
}

describe("Bühne", () => {
  it("nach dem Absenken rauscht alles zusammen mindestens 12 dB leiser als im Hafen", () => {
    const { stage, noise } = setUp();
    stage.surround(HARBOR, STILL);
    const harbor = noise();
    expect(harbor).toBeGreaterThan(0);
    for (const since of [3.5, 5, 6.5, 8]) {
      stage.surround(HARBOR, mixAt({ share: null, since }));
      expect(20 * Math.log10(noise() / harbor)).toBeLessThan(-12);
    }
    stage.surround(HARBOR, mixAt({ share: null, since: 60 }));
    expect(noise()).toBeCloseTo(harbor, 5);
  });

  it("geht die Luft aus, macht alles andere Platz, am meisten die Umgebung", () => {
    const { device, stage, play } = setUp();
    const [heart] = play("heart", { direct: "world" });
    const [hit] = play("hit-stone");
    const [drip] = play("drip");
    if (!heart || !hit || !drip) throw new Error("Es fehlt ein Klang.");
    const before = [heart, hit, drip].map(device.loudness);
    stage.giveWay("life");
    const shares = [heart, hit, drip].map((node, index) => device.loudness(node) / (before[index] ?? 0));
    expect(shares[0]).toBe(1);
    expect(shares[1]).toBeLessThan(0.9);
    expect(shares[2]).toBeLessThan(shares[1] ?? 0);
    stage.giveWay(null);
    expect([heart, hit, drip].map(device.loudness)).toEqual(before);
  });

  it("kündigt sich ein Angriff an, tritt alles andere zurück, auch der eigene Schlag", () => {
    const { device, stage, play } = setUp();
    const nodes = (["warn-crab", "bite-hook", "scuttle", "drip"] as const).map((name) => play(name)[0]);
    const loudness = () => nodes.map((node) => (node ? device.loudness(node) : NaN));
    const before = loudness();
    stage.giveWay("warning");
    const [warning = 0, own = 1, foe = 1, ambience = 1] = loudness().map((value, index) => value / (before[index] ?? 0));
    expect(warning).toBe(1);
    expect(own).toBeLessThan(0.9);
    expect(foe).toBeLessThan(own);
    expect(ambience).toBeLessThan(foe);
    stage.giveWay(null);
    expect(loudness()).toEqual(before);
  });

  it("Warnungen gehen unter Wasser am dumpfen Filter vorbei, Treffer nicht", () => {
    const { device, stage, play } = setUp();
    stage.surround({ ...HARBOR, isSubmerged: true }, STILL);
    expect(play("warn-star").every((node) => device.isClear(node))).toBe(true);
    expect(play("blow-soft").some((node) => device.isClear(node))).toBe(false);
  });

  it("was nicht mehr kommt, lässt sich abbrechen", () => {
    const { stage, played } = setUp();
    const sounding = stage.play("warn-urchin");
    const nodes = played();
    expect(nodes.every(({ isStopped }) => !isStopped)).toBe(true);
    sounding?.cut();
    expect(nodes.every(({ isStopped }) => isStopped)).toBe(true);
  });

  it("nach dem Klick im Funk ist sofort Ruhe, nur der Klick selbst kommt durch", () => {
    const { device, stage, play } = setUp();
    stage.radio(0.8);
    const [slosh] = play("slosh", { onAir: true });
    if (!slosh) throw new Error("Es schwappt nicht.");
    expect(device.loudness(slosh)).toBeGreaterThan(0);
    stage.radio(0);
    expect(device.loudness(slosh)).toBe(0);
    expect(device.loudness(play("radio-off", { direct: "radio" })[0] ?? slosh)).toBeGreaterThan(0);
  });

  it("wird es zu voll, verstummt die Umgebung zuerst", () => {
    const { play } = setUp();
    const drip = play("drip");
    for (let index = 0; index < 11; index++) expect(play("hit-stone", { delay: index })).not.toEqual([]);
    expect(drip.every(({ isStopped }) => !isStopped)).toBe(true);
    play("heart", { direct: "world" });
    expect(drip.every(({ isStopped }) => isStopped)).toBe(true);
    expect(play("creak")).toEqual([]);
  });

  it("ein verklungener Ton macht seinen Platz frei, aber erst mit seinem letzten Teil", () => {
    const { play } = setUp();
    const hits = Array.from({ length: 12 }, (_, index) => play("hit-stone", { delay: index }));
    hits[0]?.[0]?.finish();
    expect(play("drip")).toEqual([]);
    for (const part of hits[0]?.slice(1) ?? []) part.finish();
    expect(play("drip")).not.toEqual([]);
  });

  it("ein Klang, dem noch ein Teil fehlt, bleibt still und nimmt niemandem den Platz weg", () => {
    const { play } = setUp(new Map([...TAKES, ["hit-stone", [[SAMPLES]]]]));
    for (let index = 0; index < 20; index++) expect(play("hit-stone", { delay: index })).toEqual([]);
    expect(play("drip")).not.toEqual([]);
  });
});
