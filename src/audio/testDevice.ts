/** Ein Tongerät ohne Ton: Es merkt sich nur, was womit verbunden ist und wohin jeder Regler unterwegs ist. */
class Param {
  value = 0;
  setTargetAtTime(value: number) {
    this.value = value;
  }
}
export class Node {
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
export class Device {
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
  createBuffer = (_: number, length: number, rate: number): { readonly duration: number; copyToChannel(samples: unknown): void } => ({ duration: length / rate, copyToChannel() {} });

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
