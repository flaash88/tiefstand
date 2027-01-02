import { type Condition, TILE_SIZE } from "../../contracts";
import { type Canvas, type Color, hash, mix } from "../stilprobe/pixels";
import { drip, vent } from "./life";
import type { Prop, Props } from "./props";

/**
 * Wer in den Kalkhöhlen wohnt. Hier war nie Licht, darum ist alles blass, und wirklich sehen kann man es erst mit einer Lampe.
 * Nichts davon ist weiß: Das gehört der Gefahr.
 */
const TURN = 2 * Math.PI;
const IVORY: readonly Color[] = [0x4b463f, 0x7d7263, 0xae9f88, 0xd6c5a6, 0xeedfc0];
const FLESH = { dark: 0x8c5f5c, middle: 0xcf9f92, light: 0xeecbb4, gill: 0xd2695e };

const untilOpened: readonly Condition[] = [{ is: "not", condition: { is: "sluiceOpened", sluice: "riffschleuse" } }];

/** `x` ist die Mitte, `y` der Boden, beides in Feldern. */
interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Federn aus Kalk und Haut, so hoch wie ein Kind. Sie kämmen das Wasser, das durch den Ablauf zieht. */
const feathers = ({ x, y }: Spot, heights: readonly number[]): Prop => {
  const [cx, floor] = [Math.round(x * TILE_SIZE), y * TILE_SIZE];
  const [tallest, half] = [Math.max(...heights), heights.length * 5 + 12];
  return {
    def: { place: "behindFigures", framesPerSecond: 5 },
    left: cx - half,
    right: cx + half,
    top: floor - tallest - 4,
    bottom: floor,
    frames: 20,
    paint: (canvas, phase) => {
      for (const [i, height] of heights.entries()) feather(canvas, cx + (i - (heights.length - 1) / 2) * 10, floor - 1, height, phase * TURN + i * 1.1);
    },
  };
};

/** Gedämpft, als stünden sie ein Stück weiter hinten. Hell wären sie so hell wie der Rand der Figur, und die schwimmt davor vorbei. */
const PLUME: readonly number[] = [1, 2, 3].map((level) => mix(IVORY[level] ?? 0, 0x24424c, 0.42));
function feather(canvas: Canvas, foot: number, floor: number, height: number, turn: number): void {
  for (let s = 0; s < height; s++) {
    const up = s / height;
    const px = Math.round(foot - up * 2 + Math.sin(turn - up * 2.2) * 3.4 * up ** 1.5);
    canvas.set(px, floor - s, PLUME[up < 0.3 ? 0 : 1] ?? 0);
    // Erst kommt ein kahler Stiel, dann werden die Fahnen breit und oben wieder schmal.
    if (up < 0.28 || s % 2 === 1) continue;
    const reach = Math.round(1 + 4.4 * Math.sin(((up - 0.28) / 0.72) * Math.PI) ** 0.7);
    for (const side of [-1, 1]) for (let d = 1; d <= reach; d++) canvas.set(px + side * d, floor - s - (d >> 1), PLUME[d === reach ? 2 : side < 0 ? 1 : 0] ?? 0);
  }
}

const SHRIMP = [
  ["a..........", ".a..ddd....", "..abbbbbd..", "aakbbbbbbd.", "...l.l.l.bt", "..l.l.l..tt"],
  ["...........", "aa..ddd....", "..abbbbbd..", ".akbbbbbbd.", "a..l.l.l.bt", "....l.l.ltt"],
];

/** Garnelen, durchsichtig bis auf den Darm. Sie stehen im Wasser, und dann zuckt eine rückwärts davon. */
const shrimps = ({ x, y }: Spot, count: number, when: readonly Condition[] = []): Prop => {
  const [cx, cy] = [Math.round(x * TILE_SIZE), Math.round(y * TILE_SIZE)];
  // Alle schauen in die Strömung, sonst stoßen sie beim Zurückzucken zusammen.
  const isLeft = hash(cx, 0, 2101) > 0.5;
  return {
    def: { place: "behindFigures", framesPerSecond: 7, sway: { x: 0.35, y: 0.2, seconds: 13 + (cx % 5) }, ...(when.length > 0 && { only: "wet" as const, when }) },
    left: cx - 34,
    right: cx + 34,
    top: cy - 32,
    bottom: cy,
    frames: 28,
    paint: (canvas, phase) => {
      const frame = Math.round(phase * 28);
      for (let i = 0; i < count; i++) {
        // Auf einer Ellipse verteilt, damit sich keine zwei verdecken.
        const around = ((i + 0.4 * hash(cx, i, 2102)) / count) * TURN;
        const [fx, fy] = [cx - 5 + Math.cos(around) * 19, cy - 16 + Math.sin(around) * 9 + Math.sin(phase * TURN + i * 1.7)];
        // Ein Satz nach hinten, dann treibt sie langsam zurück.
        const since = (frame - Math.floor(hash(cx, i, 2103) * 28) + 28) % 28;
        const back = since < 3 ? since * 2.4 : Math.max(0, 7.2 * (1 - (since - 3) / 18));
        const rows = SHRIMP[(frame >> 1) % 2] ?? [];
        canvas.sprite(Math.round(fx + (isLeft ? back : -back)), Math.round(fy), isLeft ? rows : rows.map((row) => [...row].toReversed().join("")), {
          a: IVORY[1] ?? 0,
          l: IVORY[2] ?? 0,
          d: FLESH.middle,
          b: i % 3 === 0 ? (IVORY[4] ?? 0) : mix(IVORY[3] ?? 0, FLESH.light, 0.5),
          k: 0x2a211f,
          t: FLESH.gill,
        });
      }
    },
  };
};

/** Ein Olm. Blind, geduldig, vermutlich älter als das Pegelhaus. Meistens atmet er nur, dann geht er ein paar Schritte. */
const olm = ({ x, y }: Spot): Prop => {
  const [cx, floor] = [Math.round(x * TILE_SIZE), y * TILE_SIZE];
  return {
    def: { place: "behindFigures", framesPerSecond: 5, sway: { x: 0.7, y: 0, seconds: 41 } },
    left: cx - 18,
    right: cx + 18,
    top: floor - 12,
    bottom: floor + 1,
    frames: 20,
    paint: (canvas, phase) => {
      const frame = Math.round(phase * 20);
      const breath = frame % 10 < 5 ? 0 : 1;
      for (let i = 0; i < 26; i++) {
        // Der Schwanz schlängelt, zum Kopf hin liegt er still.
        const lie = Math.round(Math.sin(phase * TURN - i * 0.42) * 1.5 * (1 - i / 26) ** 2);
        const thick = i < 3 ? 2 : i < 8 ? 3 : 4;
        for (let up = 0; up < thick; up++) canvas.set(cx - 16 + i, floor - 2 - up + lie, up === thick - 1 ? FLESH.light : up === 0 ? FLESH.dark : FLESH.middle);
      }
      // Der Kopf ist flach und breit, mit einer Schnauze wie ein Löffel. Augen hat er keine.
      canvas.sprite(cx + 9, floor - 6, ["lll....", "mlllll.", "mmmmmll", ".ddddd."], { l: FLESH.light, m: FLESH.middle, d: FLESH.dark });
      for (const [dx, dy] of [[9, -7], [8, -8 - breath], [7, -7], [6, -8], [7, -9 - breath], [5, -7 - breath], [8, -6]] as const) canvas.set(cx + dx, floor + dy, FLESH.gill);
      const step = frame % 8 < 4 ? 0 : 1;
      for (const [leg, off] of [[-5, step], [6, 1 - step]] as const) {
        canvas.set(cx + leg, floor - 1, FLESH.middle);
        canvas.rect(cx + leg + off, floor, 2, 1, FLESH.middle);
      }
    },
  };
};

/** Im unteren Bogen steht das Wasser immer. Im Quergang darüber nur, bis die Schleuse offen ist, danach tropft es dort von der Decke. */
export const HOLLOWS: Props = [
  ["olm", olm({ x: 52, y: 47 })],
  ["federn-bogen", feathers({ x: 58.6, y: 46 }, [25, 34, 21])],
  ["federn-westbogen", feathers({ x: 43.2, y: 45 }, [18, 27])],
  ["federn-ablauf", feathers({ x: 32.5, y: 43 }, [15, 22, 17])],
  ["federn-knie", feathers({ x: 19, y: 44 }, [24, 30])],
  ["garnelen-bogen", shrimps({ x: 53, y: 43.4 }, 6)],
  ["garnelen-ostbogen", shrimps({ x: 62, y: 43 }, 4)],
  ["garnelen-westbogen", shrimps({ x: 41.4, y: 42.6 }, 5)],
  ["garnelen-ablauf", shrimps({ x: 26, y: 42.8 }, 4)],
  ["garnelen-gang", shrimps({ x: 50.5, y: 29.6 }, 5, untilOpened)],
  ["garnelen-gang-ost", shrimps({ x: 64.4, y: 29.8 }, 3, untilOpened)],
  ["blasen-bogen-unten", vent({ x: 47.3, y: 46 }, 88, "always")],
  ["blasen-ablauf", vent({ x: 23.6, y: 43 }, 40, "always")],
  ["blasen-knie", vent({ x: 14.4, y: 43 }, 42, "always")],
  ["tropfen-quergang", drip({ x: 50.4, y: 31 }, 62)],
  ["tropfen-quergang-ost", drip({ x: 56.5, y: 31 }, 78)],
  ["tropfen-quergang-west", drip({ x: 41.6, y: 31 }, 62)],
];
