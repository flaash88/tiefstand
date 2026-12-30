import { describe, expect, it } from "vitest";
import { TILE_SIZE, type PixelImage } from "../../contracts";
import { DANGER } from "../combat/beast";
import { Scene, share } from "../landscape/testScene";
import { drawLimeback, FRAMES, LIMEBACK_HEIGHT, LIMEBACK_WIDTH, type LimebackLook, type LimebackPictures, type LimebackPose, PEACEFUL_POSES } from "./limeback";
import { poseOf } from "./poses";
import { ROLLED_FRAMES } from "./rolled";

const POSES = Object.keys(FRAMES) as LimebackPose[];
const THREATS: readonly LimebackPose[] = ["hammer-announce", "hammer", "sweep-announce", "sweep", "curl", "roll", "bare-announce", "bare-attack"];
const known = new Map<string, LimebackPictures>();
/** Jedes Bild kostet einige Millisekunden, darum nur einmal malen. */
function draw(pose: LimebackPose, look: Partial<LimebackLook> = {}): LimebackPictures {
  const whole: LimebackLook = { pose, inSea: PEACEFUL_POSES.includes(pose), crust: pose.startsWith("bare") ? "none" : "whole", wet: false, hurt: false, ...look };
  const key = JSON.stringify(whole);
  const drawn = known.get(key) ?? drawLimeback(whole);
  known.set(key, drawn);
  return drawn;
}

const alphaAt = ({ width, data }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
const colorAt = ({ data }: PixelImage, i: number) => ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
const countOf = (image: PixelImage, isIt: (color: number) => boolean) => {
  let found = 0;
  for (let i = 0; i < image.data.length; i += 4) if ((image.data[i + 3] ?? 0) > 128 && isIt(colorAt(image, i))) found++;
  return found;
};
const row = (image: PixelImage, y: number) => Array.from({ length: image.width }, (_, x) => alphaAt(image, x, y));
const column = (image: PixelImage, x: number) => Array.from({ length: image.height }, (_, y) => alphaAt(image, x, y));
/** Höchster deckender Punkt über dem Boden. */
const topOf = (image: PixelImage) => image.height - Array.from({ length: image.height }, (_, y) => y).findIndex((y) => row(image, y).some((alpha) => alpha === 255));

describe("Der Kalkrücken", () => {
  it.each(POSES)("%s: alle Bilder gleich groß, er steht auf dem Boden und stößt nirgends an den Rand", (pose) => {
    const { frames, danger } = draw(pose);
    expect(frames.length).toBe(FRAMES[pose]);
    for (const image of [...frames, ...danger]) {
      expect([image.width, image.height]).toEqual([LIMEBACK_WIDTH, LIMEBACK_HEIGHT]);
      expect(Math.max(...row(image, 0), ...column(image, 0), ...column(image, image.width - 1))).toBe(0);
    }
    for (const image of frames) expect(row(image, image.height - 1).some((alpha) => alpha === 255)).toBe(true);
  });

  it("Gefahr leuchtet nur bei Ankündigung und Angriff, Bild für Bild passend", () => {
    for (const pose of POSES) {
      const { frames, danger } = draw(pose);
      expect(danger.length).toBe(THREATS.includes(pose) ? frames.length : 0);
      for (const image of frames) expect(countOf(image, (color) => color === DANGER)).toBe(0);
      for (const image of danger) expect(countOf(image, (color) => color === DANGER)).toBeGreaterThan(20);
    }
  });

  it("die zwei Angriffe des ersten Abschnitts erkennt man am Umriss: einmal ist die Schere hoch oben, einmal duckt er sich", () => {
    const rest = Math.min(...draw("stand").frames.map(topOf));
    const settled = (pose: LimebackPose) => draw(pose).frames.slice(Math.ceil(FRAMES[pose] * 0.36)).map(topOf);
    expect(Math.min(...settled("hammer-announce"))).toBeGreaterThan(rest + 20);
    expect(Math.max(...settled("sweep-announce"))).toBeLessThan(rest);
  });

  it("schlafend ist er nur ein Hügel: keine Farbe von ihm selbst, kein Auge, keine helle Kante", () => {
    // Pflaume und Rosa: mehr Rot und Blau als Grün. Das hat im Meer sonst nur er.
    const isHis = (color: number) => {
      const [red, green, blue] = [color >> 16, (color >> 8) & 255, color & 255];
      return red > green + 30 && blue > green + 32;
    };
    for (const image of draw("asleep").frames) {
      expect(countOf(image, isHis)).toBe(0);
      expect(countOf(image, (color) => color === 0xc4f0e2)).toBe(0);
    }
    expect(countOf(draw("peek").frames[16] as PixelImage, isHis)).toBeGreaterThan(80);
  });

  it("beim Gehen rutscht kein Fuß: Ein Durchgang sind zwei Felder Weg", () => {
    for (const pose of ["walk", "wander"] as const) {
      const step = 1 / 64;
      for (let i = 0; i < 64; i++) {
        const [now, next] = [poseOf(pose, i * step).feet ?? [], poseOf(pose, (i + 1) * step).feet ?? []];
        expect(now.filter(({ y }) => y === 0).length).toBeGreaterThanOrEqual(2);
        const slips = now.flatMap((foot, leg) => (foot.y === 0 && next[leg]?.y === 0 ? [foot.x - next[leg].x - 2 * TILE_SIZE * step] : []));
        expect(Math.max(...slips.map(Math.abs))).toBeLessThan(1e-9);
      }
    }
  });

  it("rollend berührt er in jedem Bild den Boden und dreht sich ohne Sprung", () => {
    const { frames } = draw("roll", { damage: 1 });
    expect(new Set(frames.map((image) => String(image.data))).size).toBe(ROLLED_FRAMES.roll);
    const heights = frames.map(topOf);
    for (const [i, height] of heights.entries()) expect(Math.abs(height - (heights[(i + 1) % heights.length] ?? 0))).toBeLessThan(16);
  });

  it("Zustände unterscheiden sich, gleiche Eingabe gibt gleiche Pixel", () => {
    const first = (look: Partial<LimebackLook>) => String(draw("stand", look).frames[0]?.data);
    const looks: Partial<LimebackLook>[] = [{}, { crust: "cracked" }, { crust: "fading" }, { crust: "none" }, { crust: "none", wet: true }, { hurt: true }, { damage: 1 }, { damage: 2 }, { damage: 3 }];
    expect(new Set(looks.map(first)).size).toBe(looks.length);
    expect(String(drawLimeback({ pose: "stand", inSea: false, crust: "whole", wet: false, hurt: false }).frames[0]?.data)).toBe(first({}));
  });

  it("Bernstein gehört dem Menschen", () => {
    for (const pose of POSES) {
      const isAmber = (color: number) => {
        const [red, green, blue] = [color >> 16, (color >> 8) & 255, color & 255];
        const hue = (60 * (green - blue)) / Math.max(1, red - blue);
        return red > 170 && red >= green && green >= blue && (red - blue) / red > 0.4 && hue > 23 && hue < 48;
      };
      for (const image of draw(pose).frames) expect(countOf(image, isAmber)).toBeLessThan(6);
    }
  });

  it.each([["Tag", 720], ["Abend", 1140], ["Nacht", 1380]] as const)("an Land hebt er sich ab: %s", (_, minute) => {
    const [x, y] = [1338, 17 * TILE_SIZE];
    const scene = new Scene("trocken", minute, { x: x - 170, y: y - 156, width: 340, height: 190 });
    // Der Rest sind Unterkanten. Die bleiben bei allen Tieren ohne helle Kante, sonst klebte er nicht am Boden.
    for (const pose of ["stand", "hammer-announce", "sweep-announce", "open", "dazed", "bare"] as const) {
      const image = draw(pose).frames[FRAMES[pose] >> 1] as PixelImage;
      expect(share(scene.outlineOf(image, x - image.width / 2, y - image.height))).toBeGreaterThan(0.75);
    }
  });
});
