import { type Samples } from "../synth";

/** Eine fertige Spur im Bild: wo sie steht, wie laut sie ist und wie viel vom Raum man um sie hört. */
export interface Part {
  readonly samples: Samples;
  readonly gain: number;
  /** -1 ganz links, 1 ganz rechts. */
  readonly pan: number;
  /** 0 trocken, 1 weit weg. */
  readonly room: number;
}

export type Stereo = readonly [left: Samples, right: Samples];

/** Längen in Sekunden, untereinander ohne gemeinsamen Takt, damit kein Ton heraussteht. */
const LINES = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617, 0.0683, 0.0797];

/** Ein Raum aus acht Umwegen, die sich mischen und bei jeder Runde dumpfer werden. */
function createRoom(rate: number, seconds: number): (input: number) => readonly [number, number] {
  const lines = LINES.map((length) => new Float32Array(Math.round(length * rate)));
  const losses = lines.map((line) => 10 ** ((-3 * line.length) / (seconds * rate)));
  const places = lines.map(() => 0);
  const dull = lines.map(() => 0);
  const out: [number, number] = [0, 0];
  return (input) => {
    let sum = 0;
    let [left, right] = [0, 0];
    for (const [index, line] of lines.entries()) {
      const heard = line[places[index] ?? 0] ?? 0;
      const soft = (dull[index] ?? 0) + (heard - (dull[index] ?? 0)) * 0.42;
      dull[index] = soft;
      sum += soft;
      if (index % 2 === 0) left += soft * (index % 4 === 0 ? 1 : -1);
      else right += soft * (index % 4 === 1 ? 1 : -1);
    }
    for (const [index, line] of lines.entries()) {
      const place = places[index] ?? 0;
      line[place] = input + ((dull[index] ?? 0) - sum / 4) * (losses[index] ?? 0);
      places[index] = (place + 1) % line.length;
    }
    [out[0], out[1]] = [left * 0.35, right * 0.35];
    return out;
  };
}

/** Stellt alle Spuren in denselben Raum und steuert aus. Am Ende blendet es aus, falls noch etwas nachklingt. */
export function mixDown(parts: readonly Part[], rate: number, echoSeconds: number): Stereo {
  const length = Math.max(0, ...parts.map(({ samples }) => samples.length));
  const [left, right, sent] = [new Float32Array(length), new Float32Array(length), new Float32Array(length)];
  for (const { samples, gain, pan, room } of parts) {
    const angle = ((pan + 1) * Math.PI) / 4;
    const direct = gain * (1 - 0.45 * room);
    const [toLeft, toRight] = [Math.cos(angle) * direct, Math.sin(angle) * direct];
    for (const [index, value] of samples.entries()) {
      left[index] = (left[index] ?? 0) + value * toLeft;
      right[index] = (right[index] ?? 0) + value * toRight;
      sent[index] = (sent[index] ?? 0) + value * gain * room;
    }
  }
  const echo = createRoom(rate, echoSeconds);
  const fade = Math.round(1.2 * rate);
  let peak = 0;
  for (let index = 0; index < length; index++) {
    const [fromLeft, fromRight] = echo(sent[index] ?? 0);
    const end = Math.min(1, (length - index) / fade);
    left[index] = ((left[index] ?? 0) + fromLeft) * end * end;
    right[index] = ((right[index] ?? 0) + fromRight) * end * end;
    peak = Math.max(peak, Math.abs(left[index] ?? 0), Math.abs(right[index] ?? 0));
  }
  if (peak > 0) for (const side of [left, right]) for (let index = 0; index < length; index++) side[index] = ((side[index] ?? 0) / peak) * 0.89;
  return [left, right];
}
