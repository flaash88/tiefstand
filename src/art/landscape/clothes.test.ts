import { describe, expect, it } from "vitest";
import type { FigureAction, PixelImage, PlayerLook, PlayerPose, SwimGaze, SwimHeading, WornClothes } from "../../contracts";
import { art } from "../index";
import { drawSelf } from "../self";
import { RIM, scarfOf, WET_RIM } from "./figure";

const BARE: PlayerLook = { slot: 0, local: true };
const PARTS = { head: "sailcloth-cap", chest: "sailcloth-jacket", legs: "sailcloth-trousers", feet: "sailcloth-boots" } as const satisfies WornClothes;
const SINGLE: readonly WornClothes[] = [{ head: PARTS.head }, { chest: PARTS.chest }, { legs: PARTS.legs }, { feet: PARTS.feet }];

const POSES: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];
const HEADINGS: readonly SwimHeading[] = ["level", "up", "down"];
const GAZES: readonly SwimGaze[] = ["front-up", "up", "back", "down"];
const ACTIONS: readonly FigureAction[] = [
  { kind: "attack", weapon: "boat-hook", heavy: true, phase: "strike", aim: "level" },
  { kind: "attack", weapon: "salt-hammer", heavy: true, phase: "windup", aim: "up" },
  { kind: "attack", weapon: "oar-blade", heavy: false, phase: "recover", aim: "down" },
  { kind: "attack", weapon: "harpoon", heavy: false, phase: "strike", aim: "level" },
  { kind: "pour", gadget: "bucket", phase: "windup", aim: "level" },
  { kind: "fill", gadget: "bucket" },
  { kind: "eat", food: "algae-soup" },
  { kind: "raise", behind: true },
  { kind: "rope", moving: true, wall: true },
  { kind: "dodge" },
  { kind: "hurt" },
];

/** Jede Haltung, die es gibt, mit allem, was `more` dazugibt. */
function everyPose(more: Partial<PlayerLook>): readonly (readonly [name: string, frames: readonly PixelImage[]])[] {
  const look = { ...BARE, ...more };
  const { landscape } = art;
  return [
    ...POSES.map((pose) => [pose, art.drawPlayer(pose, look)] as const),
    ...(["run", "jump", "fall"] as const).map((pose) => [`${pose} rückwärts`, art.drawPlayer(pose, { ...look, backward: true })] as const),
    ["ohne Luft", art.drawPlayer("idle", { ...look, breathless: true })],
    ...ACTIONS.map((action) => [`${action.kind} ${"weapon" in action ? action.weapon : ""}`, art.drawPlayer("idle", { ...look, action })] as const),
    ...HEADINGS.map((heading) => [`schwimmt ${heading}`, landscape?.drawSwimmer(heading, look) ?? []] as const),
    ...GAZES.map((gaze) => [`schaut ${gaze}`, landscape?.drawSwimmer("level", { ...look, gaze }) ?? []] as const),
    ...HEADINGS.map((heading) => [`dreht ${heading}`, landscape?.drawSwimTurn?.(heading, look).frames ?? []] as const),
  ];
}

const colorsOf = ({ data }: PixelImage) => Array.from({ length: data.length / 4 }, (_, i) => ((data[i * 4 + 3] ?? 0) < 128 ? -1 : ((data[i * 4] ?? 0) << 16) | ((data[i * 4 + 1] ?? 0) << 8) | (data[i * 4 + 2] ?? 0)));
const difference = (a: PixelImage, b: PixelImage | undefined) => {
  const other = b ? colorsOf(b) : [];
  return colorsOf(a).filter((color, i) => color !== other[i]).length;
};
const count = (image: PixelImage, wanted: readonly number[]) => colorsOf(image).filter((color) => wanted.includes(color)).length;
const brightness = (image: PixelImage) => colorsOf(image).reduce((sum, color) => (color < 0 ? sum : sum + (color >> 16) + ((color >> 8) & 255) + (color & 255)), 0);

describe("Segeltuchzeug", () => {
  const bare = everyPose({});
  const full = everyPose({ wears: PARTS });

  it("jedes Teil sieht man in jeder Haltung, und keines gleicht dem anderen", () => {
    const dressed = [bare, ...SINGLE.map((wears) => everyPose({ wears }))];
    for (const [i, one] of dressed.entries()) {
      for (const other of dressed.slice(i + 1)) {
        for (const [n, [, frames]] of one.entries()) for (const [f, image] of frames.entries()) expect(difference(image, other[n]?.[1][f])).toBeGreaterThan(7);
      }
    }
  });

  it("Bildgröße und Zahl der Bilder bleiben, nichts wird am Rand abgeschnitten", () => {
    for (const [n, [, frames]] of full.entries()) {
      const before = bare[n]?.[1] ?? [];
      expect(frames.map(({ width, height }) => [width, height])).toEqual(before.map(({ width, height }) => [width, height]));
      for (const image of frames) {
        const isTopFree = colorsOf(image).slice(0, image.width).every((color) => color < 0);
        expect(isTopFree).toBe(true);
      }
    }
  });

  it("Schal und Lichtkante bleiben", () => {
    const scarf = Object.values(scarfOf(BARE));
    for (const [n, [name, frames]] of full.entries()) {
      for (const [f, image] of frames.entries()) {
        const before = bare[n]?.[1][f];
        if (!before) throw new Error(name);
        expect(count(image, scarf)).toBeGreaterThan(count(before, scarf) * 0.75);
        expect(count(image, scarf)).toBeLessThanOrEqual(count(before, scarf) + 2);
        // Oben auf Mütze und Schultern liegt weiter Licht, wenn auch nicht mehr rundum gleich hell.
        const bright = colorsOf(image).filter((color) => color >= 0 && Math.min(color >> 16, (color >> 8) & 255) > 170).length;
        expect(bright).toBeGreaterThan(count(before, [RIM, WET_RIM]) * 0.4);
      }
    }
  });

  it("nass ist es dunkler, im Wasser immer", () => {
    const [dry, wet] = [art.drawPlayer("idle", { ...BARE, wears: PARTS })[0], art.drawPlayer("idle", { ...BARE, wears: PARTS, soaked: true })[0]];
    if (!dry || !wet) throw new Error("Bild fehlt");
    expect(brightness(wet)).toBeLessThan(brightness(dry) * 0.95);
    const swimming = (soaked: boolean) => art.landscape?.drawSwimmer("level", { ...BARE, wears: PARTS, soaked })[0];
    expect(swimming(true)).toEqual(swimming(false));
  });

  it("was noch kein Bild hat, sieht man nicht, und ohne Kleidung ändert Nässe nichts", () => {
    expect(everyPose({ wears: { chest: "gibt-es-nicht" } })).toEqual(bare);
    expect(everyPose({ wears: {}, soaked: true })).toEqual(bare);
    expect(everyPose({ wears: { head: null, chest: null, legs: null, feet: null } })).toEqual(bare);
  });

  it("groß in der Tasche: jedes Teil einzeln, zusammen und nass verschieden, gleich groß, in jedem Atemzug", () => {
    const looks: readonly Partial<PlayerLook>[] = [{}, ...SINGLE.map((wears) => ({ wears })), { wears: PARTS }, { wears: PARTS, soaked: true }];
    const drawn = looks.map((look) => drawSelf({ ...BARE, ...look }));
    for (const [i, one] of drawn.entries()) {
      for (const other of drawn.slice(i + 1)) for (const [f, image] of one.entries()) expect(difference(image, other[f])).toBeGreaterThan(60);
      expect(one.map(({ width, height }) => [width, height])).toEqual(drawn[0]?.map(({ width, height }) => [width, height]));
    }
  });
});
