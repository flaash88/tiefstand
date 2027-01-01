import { describe, expect, it, vi } from "vitest";
import bosses from "../../../content/bosse.json";
import { TILE_SIZE, type PixelImage } from "../../contracts";
import { DANGER } from "../combat/beast";
import { Scene, share } from "../landscape/testScene";
import { BARE_CLAW, bareAt, bareShoulder } from "./bare";
import { ENDING_FRAMES, homeAt } from "./ending";
import { onHull } from "./hull";
import { clawTip } from "./limbs";
import { drawLimeback, drawLimebackFish, drawLimebackFrame, FISH_FRAMES, FISH_HEIGHT, FRAMES, LIMEBACK_HEIGHT, LIMEBACK_WIDTH, type LimebackLook, type LimebackPictures, type LimebackPose, prepareLimeback } from "./limeback";
import { PEACEFUL, poseOf, tuckedAt } from "./poses";
import { ROLLED_FRAMES, rolledAt } from "./rolled";

// Das Riff für die Messung aufzubauen, dauert.
vi.setConfig({ testTimeout: 30_000 });

const POSES = Object.keys(FRAMES) as LimebackPose[];
const THREATS: readonly LimebackPose[] = ["hammer-announce", "hammer", "sweep-announce", "sweep", "curl", "roll", "bare-announce", "bare-attack"];
const known = new Map<string, LimebackPictures>();
/** Jedes Bild kostet einige Millisekunden, darum nur einmal malen. */
function draw(pose: LimebackPose, look: Partial<LimebackLook> = {}): LimebackPictures {
  const whole: LimebackLook = { pose, inSea: (PEACEFUL as readonly string[]).includes(pose), crust: pose.startsWith("bare") || pose in ENDING_FRAMES ? "none" : "whole", wet: false, hurt: false, ...look };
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

  it("jede Bewegung beginnt dort, wo die vorige aufhört", () => {
    /** Anteil des Umrisses, der sich zwischen zwei Bildern ändert. */
    const changeOf = (a: PixelImage, b: PixelImage) => {
      let [either, one] = [0, 0];
      for (let i = 3; i < a.data.length; i += 4) {
        const [before, after] = [a.data[i] === 255, b.data[i] === 255];
        if (before || after) either++;
        if (before !== after) one++;
      }
      return one / either;
    };
    const chains: readonly (readonly [LimebackPose, LimebackPose, Partial<LimebackLook>?])[] = [
      ["asleep", "peek"], ["peek", "asleep"], ["asleep", "rise"], ["rise", "wander"], ["rise", "graze"], ["wake", "stand"],
      ["hammer", "recover"], ["sweep", "recover", { after: "sweep" }], ["recover", "stand"], ["sweep", "open", { after: "sweep" }], ["open", "stand"],
      ["stand", "kneel"], ["kneel", "rest"], ["rest", "curl", { after: "rest" }], ["stand", "curl"], ["curl", "roll"], ["bump", "dazed"], ["dazed", "stand"], ["dazed", "curl"],
      ["bare-attack", "bare-recover"], ["bare-attack", "bare-open"], ["bare-recover", "bare"], ["bare-open", "bare"], ["bare-cower", "bare-recover", { after: "rest" }],
      ["bare-cower", "gone"], ["house", "home"], ["home-walk", "home"],
    ];
    const jumps = chains.map(([from, to, look = {}]) => [`${from} zu ${to}`, changeOf(draw(from).frames.at(-1) as PixelImage, draw(to, look).frames[0] as PixelImage)] as const);
    expect(jumps.filter(([, change]) => change > 0.28)).toEqual([]);
    // Aufprallen kann er auf jedem Bild.
    const rolling = draw("roll").frames;
    const hits = rolling.map((image, impactFrame) => changeOf(image, drawLimebackFrame({ pose: "bump", inSea: false, crust: "whole", wet: false, hurt: false, impactFrame }, 0).image));
    expect(Math.max(...hits)).toBeLessThan(0.28);
  });

  it("die Schere trifft, wo sie treffen soll: auf dem Boden und weit vor ihm", () => {
    const reachOf = ({ width, data }: PixelImage) => Math.max(...Array.from({ length: data.length / 4 }, (_, i) => (data[i * 4 + 3] ? (i % width) - width / 2 : 0)));
    const lowest = (image: PixelImage) => Math.max(...Array.from({ length: image.height }, (_, y) => (row(image, y).some((alpha) => alpha > 200) ? image.height - y : 999)).filter((up) => up < 999).slice(-1));
    for (const image of draw("sweep").danger.slice(2, 4)) expect(reachOf(image) / TILE_SIZE).toBeGreaterThan(7.4);
    for (const image of draw("hammer").danger.slice(2, 4)) expect(reachOf(image) / TILE_SIZE).toBeGreaterThan(6);
    for (const pose of ["hammer", "sweep"] as const) for (const image of draw(pose).danger.slice(2, 4)) expect(lowest(image)).toBeLessThan(8);
  });

  it("holt er zum flachen Angriff aus, liegt die Schere so tief, wie sie gleich trifft: offen, flach und weiter hinten als in Ruhe", () => {
    const height = bosses.bosses[0]?.attacks.pinch.height ?? 0;
    const tipOf = (pose: "bare" | "bare-announce", t: number) => {
      const state = bareAt(pose, t);
      return { ...clawTip(bareShoulder(state), state.claw, BARE_CLAW.size), claw: state.claw };
    };
    for (const t of [0.3, 0.5, 0.7, 0.9]) {
      const { x, y, claw } = tipOf("bare-announce", t);
      expect(-y).toBeGreaterThan(4);
      expect(-y).toBeLessThan(height * TILE_SIZE - 4);
      expect(Math.abs(claw.angle)).toBeLessThan(0.15);
      expect(claw.open).toBeGreaterThan(tipOf("bare", 0).claw.open + 0.8);
      expect(x).toBeLessThan(tipOf("bare", 0).x - 15);
    }
  });

  it("holt er aus, sieht man ihm in die Augen", () => {
    // Das Weiß der Augen, Salz und Gelenke sind dunkler oder liegen tiefer.
    const eyesOf = (image: PixelImage) => countOf(image, (color) => color === 0xf8e6cc);
    for (const [pose, least] of [["hammer-announce", 50], ["bare-announce", 50]] as const) expect(Math.min(...draw(pose).frames.slice(3).map(eyesOf))).toBeGreaterThan(least);
  });

  it("er rollt vorwärts, und das ruhige und das hastige Laufen rutschen nicht", () => {
    expect(rolledAt("roll", 0.3).turn).toBeGreaterThan(rolledAt("roll", 0.2).turn);
    for (const pose of ["bare-run", "bare-wade"] as const) {
      const slips = Array.from({ length: 64 }, (_, i) => i).flatMap((i) => {
        const [now, next] = [bareAt(pose, i / 64).feet, bareAt(pose, (i + 1) / 64).feet];
        return now.flatMap((foot, leg) => (foot.y === 0 && next[leg]?.y === 0 ? [Math.abs(foot.x - next[leg].x - TILE_SIZE / 32)] : []));
      });
      expect(slips.length).toBeGreaterThan(64);
      expect(Math.max(...slips)).toBeLessThan(1e-9);
    }
  });

  it("knickt er ein, liegt er tiefer. Bevor er zerbricht, zittert er", () => {
    expect(topOf(draw("kneel").frames.at(-1) as PixelImage)).toBeLessThan(topOf(draw("stand").frames[0] as PixelImage) - 12);
    const leftOf = (image: PixelImage) => Array.from({ length: image.width }, (_, x) => x).find((x) => column(image, x).slice(-30).some((alpha) => alpha === 255));
    const [first, second, third] = draw("burst").frames.map(leftOf);
    expect(first).not.toBe(second);
    expect(first).toBe(third);
  });

  it("verschnauft er, geht der ganze Rumpf auf und ab, und er liegt dabei deutlich tiefer als im Stehen", () => {
    const heights = draw("open").frames.slice(4, 20).map(topOf);
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThanOrEqual(4);
    expect(Math.max(...heights)).toBeLessThan(topOf(draw("stand").frames[0] as PixelImage) - 4);
    // Dreimal hinauf: So oft holt er Luft.
    const middle = (Math.max(...heights) + Math.min(...heights)) / 2;
    expect(heights.filter((height, i) => i > 0 && height > middle && (heights[i - 1] ?? 0) <= middle).length).toBeGreaterThanOrEqual(2);
  });

  it("schläft er ein, bleibt ein flaches Häufchen, und keine Farbe von ihm", () => {
    const { frames } = draw("gone");
    const isPink = (color: number) => (color >> 16) > ((color >> 8) & 255) + 45;
    expect(countOf(frames[0] as PixelImage, isPink)).toBeGreaterThan(400);
    const last = frames.at(-1) as PixelImage;
    expect(countOf(last, isPink)).toBe(0);
    expect(topOf(last)).toBeLessThan(14);
    // Er wird nur noch kleiner, nichts springt wieder hoch.
    const sizes = frames.map((image) => countOf(image, () => true));
    expect(sizes.slice(25).filter((size, i) => size > (sizes[i + 24] ?? 0) + 40)).toEqual([]);
  });

  it("das neue Haus wächst Steg für Steg und bleibt dann auf ihm", () => {
    const wood = (image: PixelImage) => countOf(image, (color) => {
      const [red, green, blue] = [color >> 16, (color >> 8) & 255, color & 255];
      return red > green + 12 && green > blue + 12 && red < 0xb0;
    });
    const built = draw("house").frames.map(wood);
    const [early, middle, done] = [built[1] ?? 0, built[6] ?? 0, built.at(-1) ?? 0];
    expect(middle).toBeGreaterThan(early * 1.8);
    expect(done).toBeGreaterThan(middle * 1.15);
    for (const pose of ["home", "home-walk"] as const) for (const image of draw(pose).frames) expect(wood(image)).toBeGreaterThan(done * 0.85);
  });

  it("mit dem Haus rutscht beim Gehen kein Fuß, und beim Auflegen auch nicht", () => {
    for (const [pose, turns] of [["home-walk", 1], ["house", 1.3]] as const) {
      const slips = Array.from({ length: 48 }, (_, i) => i).flatMap((i) => {
        const [now, next] = [homeAt(pose, (0.3 + i / 96)).feet, homeAt(pose, 0.3 + (i + 1) / 96).feet];
        return now.flatMap((foot, leg) => (foot.y === 0 && next[leg]?.y === 0 ? [Math.abs(foot.x - next[leg].x - (2 * TILE_SIZE * turns) / 96)] : []));
      });
      expect(slips.length).toBeGreaterThan(48);
      expect(Math.max(...slips)).toBeLessThan(1e-9);
    }
  });

  it("die Fische bleiben in sechs Feldern Wasser", () => {
    for (const pose of PEACEFUL) for (const image of draw(pose).frames) expect(topOf(image)).toBeLessThanOrEqual(6 * TILE_SIZE + 4);
    const rounds = Array.from({ length: FISH_FRAMES }, (_, i) => drawLimebackFish(i));
    for (const image of rounds) {
      expect(topOf(image)).toBeLessThan(FISH_HEIGHT - 4);
      expect(countOf(image, (color) => color === 0xe6f7e0)).toBeGreaterThan(20);
      expect(Math.max(...column(image, 0), ...column(image, image.width - 1), ...row(image, image.height - 1))).toBe(0);
    }
  });

  it("Schaden und Treffer sieht man in jedem Abschnitt", () => {
    for (const pose of ["walk", "roll", "dazed"] as const) expect(new Set(([0, 1, 2, 3] as const).map((damage) => String(draw(pose, { damage }).frames[9]?.data))).size).toBe(4);
    for (const pose of ["stand", "hammer-announce", "dazed", "bare"] as const) {
      const [calm, hurt] = [draw(pose).frames[8] as PixelImage, draw(pose, { hurt: true }).frames[8] as PixelImage];
      let changed = 0;
      for (let i = 0; i < calm.data.length; i += 4) if (colorAt(calm, i) !== colorAt(hurt, i)) changed++;
      expect(changed).toBeGreaterThan(400);
    }
  });

  it("wenn er sich einrollt, fährt die Schere über den Boden und nicht durch ihn", () => {
    for (const after of [undefined, "rest"] as const) {
      for (let tucked = 0; tucked <= 1; tucked += 0.05) {
        const { hull, claw } = tuckedAt(tucked, after);
        expect(clawTip(onHull(hull, 29, 6), claw, 3.1).y).toBeLessThan(5);
      }
    }
  });

  it("er zerbricht, solange er liegt, und kommt ohne Salz heraus", () => {
    const lying = drawLimebackFrame({ pose: "dazed", inSea: false, crust: "whole", wet: false, hurt: false, damage: 3 }, 12).image;
    const [before, after] = [draw("burst").frames[0] as PixelImage, draw("burst").frames.at(-1) as PixelImage];
    expect(Math.abs(topOf(lying) - topOf(before))).toBeLessThan(8);
    expect(String(after.data)).toBe(String(draw("burst", { crust: "none" }).frames.at(-1)?.data));
    expect(String(before.data)).not.toBe(String(draw("burst", { crust: "none" }).frames[0]?.data));
  });

  it("vorab ausrechnen ändert kein Bild", () => {
    const before = String(draw("stand").frames[3]?.data);
    expect([...prepareLimeback()].every((step) => step === undefined)).toBe(true);
    expect(String(drawLimebackFrame({ pose: "stand", inSea: false, crust: "whole", wet: false, hurt: false }, 3).image.data)).toBe(before);
  });

  it("ein einzelnes Bild ist dasselbe wie das aus der ganzen Reihe", () => {
    const look: LimebackLook = { pose: "hammer-announce", inSea: false, crust: "whole", wet: false, hurt: false };
    const { image, danger } = drawLimebackFrame(look, 9);
    expect([String(image.data), String(danger?.data)]).toEqual([String(draw("hammer-announce").frames[9]?.data), String(draw("hammer-announce").danger[9]?.data)]);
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
