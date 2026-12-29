import { type Condition, TILE_SIZE } from "../../contracts";
import { CRAB, DRY_ROCK, FOAM, IRON, LIGHT, RUST, STRAW, TURF, WATER } from "../stilprobe/palette";
import { hash, mix, pick } from "../stilprobe/pixels";
import { sink } from "../stilprobe/terrain";
import { openWater, type Prop, type Props, SHORE } from "./props";

const TURN = 2 * Math.PI;
const wet = openWater(SHORE);

/**
 * Kleinigkeiten ohne Nutzen, damit nirgends alles stillsteht. `x` ist die Mitte, `y` der Boden, beides in Feldern.
 * Mit `only` darf ein Bild nicht unter den Boden reichen: Im Fels gilt es immer als trocken.
 */
interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Geht das Schott auf, suchen Fische das Weite und die Luft im Boden ist heraus. Sonst hingen sie über dem sinkenden Meer. */
const untilOpened: { readonly only: "wet"; readonly when: readonly Condition[] } = {
  only: "wet",
  when: [{ is: "not", condition: { is: "sluiceOpened", sluice: "riffschleuse" } }],
};

/** Hoher Tang, der in der Dünung schwankt. Dunkler als Erntbares, damit niemand danach greift. */
const kelp = ({ x, y }: Spot, height: number, stalks: number, only: "wet" | "always" = "wet"): Prop => {
  const [cx, floor] = [Math.round(x * TILE_SIZE), y * TILE_SIZE];
  const half = stalks * 4 + 16;
  return {
    def: { place: "behindTerrain", framesPerSecond: 5, ...(only === "wet" && { only }) },
    left: cx - half,
    right: cx + half,
    top: floor - height - 6,
    bottom: floor,
    frames: 20,
    paint: (canvas, phase) => {
      for (let i = 0; i < stalks; i++) {
        const length = height * (0.55 + 0.45 * hash(cx, i, 701));
        const foot = cx + (i - (stalks - 1) / 2) * 7 + hash(cx, i, 702) * 4;
        for (let s = 0; s < length; s++) {
          const up = s / length;
          const px = foot + Math.sin(phase * TURN + i * 1.3 - up * 3) * 5 * up ** 1.4 + Math.sin(s / 9 + i) * 1.6 + up * up * 5;
          const py = floor - 1 - s;
          const color = (level: number) => sink(pick(TURF, level + 0.5 * up, px, py), px, py, wet, 0.08);
          canvas.set(px, py, color(0.2));
          canvas.set(px + 1, py, color(0.1));
          if (s < 5 || s % 5 > 0) continue;
          const side = (s / 5) % 2 < 1 ? 1 : -1;
          const reach = 3 + Math.round(4 * Math.sin(up * Math.PI));
          for (let d = 1; d <= reach; d++) {
            const droop = Math.round((d * d) / 14 - d * 0.45 + Math.sin(phase * TURN + i + s) * 0.5);
            canvas.set(px + side * d, py + droop, color(0.34 - d * 0.03));
            if (d < reach - 1) canvas.set(px + side * d, py + droop + 1, color(0.2));
          }
        }
      }
    },
  };
};

/** Kalk auf dem Panzer. Er fängt jedes Licht, auch das wenige in der Höhle. */
/** Licht auf rotem Panzer. */
const CRAB_RIM = 0xffb8a6;

const SMALL_FISH = [[".bb.b", "bbbb.", ".dd.b"], [".bb..", "bbbbb", ".dd.."]];
const LARGE_FISH = [[".......b", "..bbbbb.", "bbbbbb.b", ".ddd...."], ["........", "..bbbbbb", "bbbbbbb.", ".ddd...b"]];

/** Ein Schwarm steht mit dem Kopf in der Strömung und wogt. Bei `isRight` schaut er nach rechts. */
const shoal = ({ x, y }: Spot, count: number, isRight: boolean, only: "wet" | "always" = "wet"): Prop => {
  const [cx, cy] = [Math.round(x * TILE_SIZE), Math.round(y * TILE_SIZE)];
  return {
    def: { place: "behindFigures", framesPerSecond: 6, sway: { x: 0.9, y: 0.25, seconds: 17 + (cx % 7) }, ...(only === "wet" && untilOpened) },
    left: cx - 44,
    right: cx + 44,
    top: cy - 36,
    bottom: cy,
    frames: 12,
    paint: (canvas, phase) => {
      const taken: (readonly [number, number])[] = [];
      for (let i = 0; i < count * 3 && taken.length < count; i++) {
        const [a, b] = [hash(cx, i, 711) * 2 - 1, hash(cx, i, 712) * 2 - 1];
        const [fx, fy] = [cx - 4 + a * 34, cy - 19 + b * 13 * (1 - a * a * 0.6)];
        if (taken.some(([ox, oy]) => Math.abs(ox - fx) < 10 && Math.abs(oy - fy) < 5)) continue;
        taken.push([fx, fy]);
        const isLarge = hash(cx, i, 713) > 0.72;
        const beat = (Math.round(phase * 12) + i) % 4 < 2 ? 0 : 1;
        const rows = (isLarge ? LARGE_FISH : SMALL_FISH)[beat] ?? [];
        const colors = { b: sink(isLarge ? 0xe6f7e0 : 0xb4ecd6, fx, fy, wet, -0.7), d: sink(0x28767b, fx, fy, wet, -0.2) };
        const drift = Math.round(Math.sin(phase * TURN + i * 2) * 1.4);
        canvas.sprite(fx + drift, fy, isRight ? rows.map((row) => [...row].toReversed().join("")) : rows, colors);
      }
    },
  };
};

/** Ein Krebs geht seitwärts hin und her. Nass oder trocken ist ihm gleich. */
const crab = ({ x, y }: Spot, seconds: number, reach = 1.1): Prop => {
  const [cx, floor] = [Math.round(x * TILE_SIZE), y * TILE_SIZE];
  return {
    def: { place: "behindFigures", framesPerSecond: 7, sway: { x: reach, y: 0, seconds } },
    left: cx - 8,
    right: cx + 8,
    top: floor - 9,
    bottom: floor + 1,
    frames: 14,
    paint: (canvas, phase) => {
      const frame = Math.round(phase * 14);
      const claws = frame > 9 ? ["c..........c", "cc.e.ee.e.cc"] : ["............", "cc.e.ee.e.cc"];
      const legs = frame % 2 === 0 ? ["l.l.dddd.l.l", "l...l..l...l"] : [".ll.dddd.ll.", ".l.l....l.l."];
      canvas.sprite(cx - 6, floor - 6, [...claws, ".cbbbbbbbbc.", "..bhbbbbbb..", ...legs].map((row) => row.replace(".e.ee.e.", "..e..e..")), {
        c: CRAB[3] ?? 0,
        b: CRAB[2] ?? 0,
        h: CRAB[4] ?? 0,
        d: CRAB[0] ?? 0,
        l: CRAB[1] ?? 0,
        e: 0xf6efda,
      });
      // Harmlos, darum kein Weiß: Das gehört der Gefahr. Das Licht streift nur seinen eigenen Panzer.
      canvas.outline(CRAB_RIM);
    },
  };
};

/** Aus einer Ritze im Boden perlt Luft. */
const vent = ({ x, y }: Spot, height: number, only: "wet" | "always" = "wet"): Prop => {
  const [cx, floor] = [Math.round(x * TILE_SIZE), y * TILE_SIZE];
  return {
    def: { place: "behindFigures", framesPerSecond: 9, ...(only === "wet" && untilOpened) },
    left: cx - 9,
    right: cx + 9,
    top: floor - height,
    bottom: floor,
    frames: 18,
    paint: (canvas, phase) => {
      for (let i = 0; i < 6; i++) {
        const rise = (phase + i / 6 + hash(i, cx, 721) * 0.1) % 1;
        const [px, py] = [cx + Math.sin(rise * 9 + i * 2) * (1 + rise * 4), floor - 2 - rise * (height - 5)];
        const colors = { l: mix(FOAM, WATER[6] ?? 0, rise * 0.4), m: 0x82c9b5 };
        if (i % 3 === 0 && rise > 0.2) canvas.sprite(px - 1, py - 1, [".l.", "l.m", ".m."], colors);
        else if (rise < 0.94) canvas.set(px, py, colors.l);
      }
    },
  };
};

/** Sitzende Möwe. Meistens schaut sie. Manchmal schaut sie woanders hin. */
const gull = ({ x, y }: Spot, isLeft: boolean, only?: "dry"): Prop => {
  const [cx, foot] = [Math.round(x * TILE_SIZE), Math.round(y * TILE_SIZE)];
  const poses = {
    look: [".ww.....", "oiw.....", ".wwggg..", "..wwggig", "..wwww..", "...o.o.."],
    away: [".ww.....", ".wio....", ".wwggg..", "..wwggig", "..wwww..", "...o.o.."],
    preen: ["........", "...ww...", ".wwiwog.", "..wwggig", "..wwww..", "...o.o.."],
  };
  return {
    def: { place: "behindFigures", framesPerSecond: 2, ...(only && { only }) },
    left: cx - 5,
    right: cx + 5,
    top: foot - 8,
    // Reicht das Bild ins Feld darunter, wartet die Möwe, bis auch ihre Füße trocken sind. Auf Fels geht das nicht.
    bottom: foot + (only && !Number.isInteger(y) ? 2 : 0),
    frames: 16,
    paint: (canvas, phase) => {
      const frame = Math.round(phase * 16);
      const pose = frame > 12 ? poses.preen : frame > 6 && frame < 10 ? poses.away : poses.look;
      const rows = isLeft ? pose : pose.map((row) => [...row].toReversed().join(""));
      canvas.sprite(cx - 4, foot - 6, rows, { w: 0xf6efda, g: 0xdde2e0, i: 0x2a2f36, o: 0xa8693f });
      // Weiß vor hellem Himmel verschwindet, darum trägt sie ihre Kontur selbst.
      canvas.outline(0x1f282f);
    },
  };
};

/** Drei Möwen im Wind, weit weg. Sie kommen nicht voran, und es macht ihnen nichts. */
const flock = ({ x, y }: Spot): Prop => {
  const [cx, cy] = [Math.round(x * TILE_SIZE), Math.round(y * TILE_SIZE)];
  return {
    def: { place: "behindTerrain", framesPerSecond: 5, sway: { x: 4, y: 0.5, seconds: 46 } },
    left: cx - 30,
    right: cx + 30,
    top: cy - 26,
    bottom: cy,
    frames: 15,
    paint: (canvas, phase) => {
      for (const [i, [dx, dy]] of ([[-18, -18], [2, -10], [19, -20]] as const).entries()) {
        // Ein paar Schläge, dann gleiten sie.
        const beat = (Math.round(phase * 15) + i * 5) % 15;
        const wing = beat < 6 ? (beat % 3) - 1 : 0;
        const rows = [["i...i", ".i.i.", "..i.."], [".....", "ii.ii", "..i.."], [".....", ".iii.", "i...i"]][wing + 1] ?? [];
        canvas.sprite(cx + dx, cy + dy + Math.round(Math.sin(phase * TURN + i)), rows, { i: 0x5a5f66 });
      }
    },
  };
};

/** Rauch aus dem Pegelhaus. Jemand hat Tee aufgesetzt. */
const smoke = ({ x, y }: Spot): Prop => {
  const [cx, foot] = [Math.round(x * TILE_SIZE), Math.round(y * TILE_SIZE)];
  return {
    def: { place: "behindTerrain", framesPerSecond: 6 },
    left: cx - 8,
    right: cx + 40,
    top: foot - 44,
    bottom: foot,
    frames: 24,
    paint: (canvas, phase) => {
      for (let i = 0; i < 7; i++) {
        const rise = (phase + i / 7) % 1;
        const [px, py, size] = [cx + rise ** 1.5 * 28 + Math.sin(rise * 8 + i) * 1.5, foot - 3 - rise * 37, 1.6 + rise * 4];
        for (let dy = -6; dy <= 6; dy++) {
          for (let dx = -6; dx <= 6; dx++) {
            const near = Math.hypot(dx, dy * 1.2) / size + (hash(dx + i * 7, dy, 761) - 0.5) * 0.3;
            if (near < 1) canvas.wash(px + dx, py + dy, dy < 0 && dx > -2 ? 0xefe9da : 0x8f9b9c, 0.72 * (1 - rise) ** 1.3);
          }
        }
      }
    },
  };
};

/** Ein ausgefranster Wimpel. Er zeigt den Wind an, sonst nichts. `x` und `y` sind die Stelle am Mast. */
const pennant = ({ x, y }: Spot): Prop => {
  const [cx, top] = [Math.round(x * TILE_SIZE), Math.round(y * TILE_SIZE)];
  return {
    def: { place: "behindTerrain", framesPerSecond: 8 },
    left: cx - 1,
    right: cx + 25,
    top: top - 6,
    bottom: top + 14,
    frames: 12,
    paint: (canvas, phase) => {
      for (let dx = 0; dx < 21; dx++) {
        const wave = Math.sin(dx / 3.1 - phase * TURN) * (dx / 21) * 2.4 + dx * 0.1;
        const half = 4 - dx * 0.17;
        if (dx > 16 && hash(dx, Math.round(phase * 12) % 3, 771) > 0.5) continue;
        for (let dy = -Math.round(half); dy <= half; dy++) {
          const lit = Math.cos(dx / 3.1 - phase * TURN) > 0.2 ? 1 : 0;
          canvas.set(cx + dx, top + 2 + wave + dy, dx > 7 && dx < 12 ? [0xb9b39c, 0xe9e3c6][lit] ?? 0 : (RUST[2 + lit] ?? 0));
        }
      }
    },
  };
};

/** Von der Decke löst sich ein Tropfen und fällt in eine Pfütze. `y` ist der Boden. */
const drip = ({ x, y }: Spot, drop: number): Prop => {
  const [cx, floor] = [Math.round(x * TILE_SIZE), y * TILE_SIZE];
  return {
    def: { place: "behindFigures", only: "dry", framesPerSecond: 10 },
    left: cx - 12,
    right: cx + 12,
    top: floor - drop,
    bottom: floor,
    frames: 28,
    paint: (canvas, phase) => {
      const frame = Math.round(phase * 28);
      for (let dx = -10; dx <= 10; dx++) {
        const ring = frame >= 18 && Math.abs(Math.abs(dx) - (frame - 17) * 1.4) < 1;
        canvas.set(cx + dx, floor - 1, ring ? FOAM : (WATER[Math.abs(dx) > 7 ? 4 : hash(dx, cx, 731) > 0.7 ? 7 : 5] ?? 0));
      }
      if (frame < 8) canvas.rect(cx, floor - drop, 1, 1 + (frame >> 2), WATER[7] ?? 0);
      else if (frame < 17) canvas.rect(cx, floor - drop + ((frame - 8) / 9) ** 2 * drop, 1, 3, FOAM);
      else if (frame < 20) for (const side of [-1, 1]) canvas.set(cx + side * (frame - 15), floor - 2 - (frame === 18 ? 1 : 0), FOAM);
    },
  };
};

/** Tote Fäden unter einem Überhang wehen im Wind. `y` ist die Decke. */
const strands = ({ x, y }: Spot, count: number, length: number): Prop => {
  const [cx, roof] = [Math.round(x * TILE_SIZE), y * TILE_SIZE];
  return {
    def: { place: "behindFigures", only: "dry", framesPerSecond: 6 },
    left: cx - count * 3 - 12,
    right: cx + count * 3 + 16,
    top: roof - 3,
    bottom: roof + length + 4,
    frames: 18,
    paint: (canvas, phase) => {
      for (let i = 0; i < count; i++) {
        const own = length * (0.45 + 0.55 * hash(cx, i, 741));
        for (let s = 0; s < own; s++) {
          const down = s / own;
          const px = cx + (i - count / 2) * 5 + (2 + Math.sin(phase * TURN - down * 2 + i * 0.35) * 2 + hash(cx, i, 743)) * down ** 1.6;
          canvas.set(px, roof - 2 + s, mix(pick(STRAW, 0.2 + 0.4 * hash(cx, i, 742) + down * 0.15, px, s), DRY_ROCK[2] ?? 0, 0.2));
        }
      }
    },
  };
};

/** Was der See vergessen hat: eine Pfütze, und einer darin, der sich beschwert. */
const puddle = ({ x, y }: Spot): Prop => {
  const [cx, floor] = [Math.round(x * TILE_SIZE), y * TILE_SIZE];
  return {
    def: { place: "behindFigures", only: "dry", framesPerSecond: 8 },
    left: cx - 20,
    right: cx + 20,
    top: floor - 14,
    bottom: floor,
    frames: 40,
    paint: (canvas, phase) => {
      const frame = Math.round(phase * 40);
      const isJumping = frame >= 28 && frame < 36;
      for (let dx = -17; dx <= 17; dx++) {
        const wave = isJumping && (Math.abs(dx) + frame) % 5 === 0;
        canvas.set(cx + dx, floor - 2, wave ? FOAM : (WATER[hash(dx >> 1, cx, 751) > 0.66 ? 8 : 6] ?? 0));
        if (Math.abs(dx) < 14) canvas.set(cx + dx, floor - 1, WATER[4] ?? 0);
      }
      const colors = { b: 0xb9c9b4, d: IRON[3] ?? 0, k: 0x17323a };
      if (!isJumping) {
        canvas.sprite(cx - 3, floor - 3, frame % 14 < 2 ? ["..bb..b"] : ["..bb.b."], colors);
        return;
      }
      const hop = Math.round(Math.sin(((frame - 28) / 8) * Math.PI) * 7);
      canvas.sprite(cx - 4, floor - 4 - hop, frame % 2 === 0 ? ["b.....bb", ".bbbbkb.", "..ddd..."] : [".bb.....", "bkbbbb..", "..ddd.bb"], colors);
      for (const side of [-1, 1]) canvas.set(cx + side * (4 + (frame % 4)), floor - 4 - (frame % 3), LIGHT);
    },
  };
};

/** Wo sie stehen, ist geprüft: auf Fels, den man nicht abbauen kann, nasse nur im Wasser, trockene nur im Trockenen, und alle vor offenem Raum. */
export const LIFE: Props = [
  ["tang-kiel", kelp({ x: 3.4, y: 35 }, 56, 3, "always")],
  ["tang-becken", kelp({ x: 15.2, y: 29 }, 58, 4, "always")],
  ["tang-mauer", kelp({ x: 21.9, y: 23 }, 40, 3)],
  ["tang-schleuse", kelp({ x: 31.6, y: 23 }, 24, 2)],
  ["tang-stufe", kelp({ x: 31.5, y: 20 }, 40, 2)],
  ["tang-bogen", kelp({ x: 80.6, y: 17 }, 62, 5)],
  ["tang-bogen-ost", kelp({ x: 85, y: 17 }, 44, 3)],
  ["tang-grund", kelp({ x: 101.8, y: 37 }, 58, 4, "always")],
  ["schwarm-west", shoal({ x: 15.4, y: 26 }, 9, false, "always")],
  ["schwarm-kiel", shoal({ x: 3.4, y: 34 }, 7, true, "always")],
  ["schwarm-riff", shoal({ x: 29, y: 17 }, 16, true)],
  ["schwarm-tief", shoal({ x: 8, y: 20 }, 13, false)],
  ["schwarm-ost", shoal({ x: 91, y: 16 }, 15, false)],
  ["schwarm-grotte", shoal({ x: 85.5, y: 24 }, 8, true)],
  ["schwarm-nische", shoal({ x: 66, y: 22.6 }, 5, true)],
  ["schwarm-grund", shoal({ x: 100.2, y: 34 }, 8, false, "always")],
  ["krebs-mauer", crab({ x: 11, y: 23 }, 23, 0.4)],
  ["krebs-gang", crab({ x: 42, y: 23 }, 31, 1.6)],
  ["krebs-bogen", crab({ x: 81, y: 17 }, 27, 1.8)],
  ["blasen-becken", vent({ x: 16.4, y: 29 }, 78, "always")],
  ["blasen-kiel", vent({ x: 3.6, y: 35 }, 56, "always")],
  ["blasen-grotte", vent({ x: 81, y: 24 }, 52)],
  ["blasen-bogen", vent({ x: 87.4, y: 18 }, 80)],
  ["rauch", smoke({ x: 58.7, y: 3.3 })],
  ["wimpel", pennant({ x: 52.95, y: 1.4 })],
  ["krebs-schacht", crab({ x: 65.6, y: 10 }, 19, 0.3)],
  ["moewe-dach", gull({ x: 56.4, y: 3.72 }, false)],
  ["moewen-hafen", flock({ x: 69, y: 7.1 })],
  ["moewen-west", flock({ x: 24, y: 5 })],
  ["moewen-ost", flock({ x: 88, y: 4.5 })],
  ["moewe-schott", gull({ x: 28.1, y: 17.95 }, true, "dry")],
  ["moewe-schott-zwei", gull({ x: 27.1, y: 17.95 }, false, "dry")],
  ["moewe-latte", gull({ x: 46.45, y: 6.95 }, true)],
  ["moewe-felsen", gull({ x: 90.4, y: 19 }, false, "dry")],
  ["moewe-stufe", gull({ x: 47.4, y: 10 }, true)],
  ["moewe-bogen", gull({ x: 84.6, y: 17 }, false, "dry")],
  ["moewen-stufen", flock({ x: 38, y: 8 })],
  ["krebs-nische", crab({ x: 64.8, y: 23 }, 37, 0.9)],
  ["tropfen-gang", drip({ x: 47.5, y: 23 }, 42)],
  ["tropfen-schacht", drip({ x: 57.6, y: 23 }, 42)],
  ["tropfen-grotte", drip({ x: 81, y: 24 }, 44)],
  ["faeden-stufe", strands({ x: 31.6, y: 21 }, 3, 14)],
  ["faeden-bogen", strands({ x: 83.2, y: 21 }, 6, 26)],
  ["faeden-nische", strands({ x: 67, y: 20 }, 5, 18)],
  ["faeden-felsen", strands({ x: 90.7, y: 23 }, 4, 20)],
  ["pfuetze-gang", puddle({ x: 38.4, y: 23 })],
];
