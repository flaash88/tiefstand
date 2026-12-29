import { describe, expect, it } from "vitest";
import { TILE_SIZE, type PixelImage, type StrandedLook } from "../../contracts";
import { art } from "../index";
import { DANGER, drawCrab } from "./crab";

const CALM: StrandedLook = { phase: "idle", moving: false, crust: "whole", wet: false, clinging: false, hurt: false, rescued: false };
const PHASES = ["idle", "announce", "attack", "open", "down"] as const;
const SKINS: readonly Partial<StrandedLook>[] = [{}, { crust: "cracked" }, { crust: "fading" }, { crust: "none" }, { crust: "none", wet: true }, { hurt: true }];

const alphaAt = ({ width, data }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
/** Zählt Bildpunkte einer Farbe. */
const count = ({ data }: PixelImage, color: number) => {
  let found = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 255 && ((data[i] ?? 0) << 16) + ((data[i + 1] ?? 0) << 8) + (data[i + 2] ?? 0) === color) found++;
  return found;
};
/** Umriss: höchster und vorderster deckender Punkt, vom Standpunkt aus. */
const extent = (image: PixelImage) => {
  let [height, front, back] = [0, 0, 0];
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (alphaAt(image, x, y) < 255) continue;
      height = Math.max(height, image.height - y);
      front = Math.max(front, x - image.width / 2);
      back = Math.max(back, image.width / 2 - x);
    }
  }
  return { height, front, back };
};
const most = (images: readonly PixelImage[], of: (image: PixelImage) => number) => Math.max(...images.map(of));

describe("Salzkrabbe", () => {
  it("jeder Zustand ist gemalt, alle Bilder gleich groß, und oben und seitlich ist nichts abgeschnitten", () => {
    const sizes = new Set<string>();
    for (const phase of PHASES) {
      for (const skin of [...SKINS, { moving: true }, { rescued: true }]) {
        const frames = drawCrab({ ...CALM, phase, ...skin });
        expect(frames.length).toBeGreaterThanOrEqual(4);
        for (const image of frames) {
          sizes.add(`${image.width}x${image.height}`);
          const top = Array.from({ length: image.width }, (_, x) => alphaAt(image, x, 0));
          const sides = Array.from({ length: image.height }, (_, y) => alphaAt(image, 0, y) + alphaAt(image, image.width - 1, y));
          expect(Math.max(...top, ...sides)).toBe(0);
          expect(Array.from({ length: image.width }, (_, x) => alphaAt(image, x, image.height - 1)).some((alpha) => alpha === 255)).toBe(true);
        }
      }
    }
    expect(sizes.size).toBe(1);
  });

  it("läuft vorwärts: Am Boden wandern die Füße unter ihr nach hinten", () => {
    // Der hinterste Fuß steht allein, an ihm lässt es sich ablesen. Ein halber Durchgang am Boden, ein halber in der Luft.
    const feet = drawCrab({ ...CALM, moving: true, crust: "none" }).map((image) => Array.from({ length: image.width }, (_, x) => x).find((x) => alphaAt(image, x, image.height - 1) === 255) ?? 0);
    const moves = feet.map((x, i) => (feet[(i + 1) % feet.length] ?? 0) - x);
    expect(moves.filter((move) => move < 0).length).toBeGreaterThan(moves.filter((move) => move > 0).length);
  });

  it("Zustände unterscheiden sich, gleiche Eingabe gibt gleiche Pixel", () => {
    const first = (look: Partial<StrandedLook>) => String(drawCrab({ ...CALM, ...look })[0]?.data);
    const drawn = [...PHASES.map((phase) => first({ phase })), ...SKINS.slice(1).map(first), first({ moving: true }), first({ rescued: true })];
    expect(new Set(drawn).size).toBe(drawn.length);
    expect(first({})).toBe(first({}));
  });
});

describe("Ankündigung", () => {
  const announce = SKINS.map((skin) => drawCrab({ ...CALM, phase: "announce", ...skin }));
  const others = SKINS.flatMap((skin) => [...(["idle", "open", "down"] as const).map((phase) => drawCrab({ ...CALM, phase, ...skin })), drawCrab({ ...CALM, moving: true, ...skin })]);

  it("man erkennt sie allein an der Haltung: Sie ist viel höher als alles andere", () => {
    const highest = Math.max(...others.map((frames) => most(frames, (image) => extent(image).height)));
    for (const frames of announce) {
      // Nach einem Viertel der halben Sekunde steht die Schere oben und bleibt es bis zum Schlag.
      for (const image of frames.slice(Math.ceil(frames.length / 4))) expect(extent(image).height).toBeGreaterThan(highest * 1.6);
    }
  });

  it("nur Ankündigung und Angriff tragen das Weiß der Gefahr", () => {
    for (const frames of others) expect(most(frames, (image) => count(image, DANGER))).toBe(0);
    for (const frames of announce) for (const image of frames.slice(1)) expect(count(image, DANGER)).toBeGreaterThan(40);
    for (const rescued of drawCrab({ ...CALM, rescued: true })) expect(count(rescued, DANGER)).toBe(0);
  });

  it("der Schlag reicht so weit, wie er trifft: 1,5 Felder vor dem Panzer", () => {
    const reach = most(drawCrab({ ...CALM, phase: "attack" }), (image) => extent(image).front);
    const shell = 0.75 * TILE_SIZE;
    expect(Math.abs(reach - shell - 1.5 * TILE_SIZE)).toBeLessThanOrEqual(3);
  });
});

it("andere Arten sind noch nicht gemalt, dann zeigt die Engine einen Umriss", () => {
  const species = { id: "x", width: 1.5, height: 1, health: 1, speed: 1, sight: 1, hide: "shell", weakness: "back", drops: [], attack: { damage: 1, reach: 1, announceSeconds: 0.5, attackSeconds: 0.2, openSeconds: 0.7, pauseSeconds: 1, knockback: 1 } } as const;
  expect(art.drawStranded?.({ ...species, behavior: "scuttle" }, CALM).length).toBeGreaterThan(0);
  expect(art.drawStranded?.({ ...species, behavior: "roll" }, CALM)).toEqual([]);
});
