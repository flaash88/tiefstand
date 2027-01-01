import { expect, it } from "vitest";
import type { BossArt, BossLook } from "../../contracts";
import { createFrameStore } from "./frameStore";

const look = (pose: string, change: Partial<BossLook> = {}): BossLook => ({ pose, inSea: false, crust: "none", wet: false, hurt: false, ...change });

function store(limit = 100, prepareSteps = 0) {
  const log: string[] = [];
  const textures = new Set<string>();
  const image = { width: 1, height: 1, data: new Uint8ClampedArray(4) };
  const art: BossArt = {
    frames: { walk: 4, roll: 4 },
    *prepare() {
      for (let i = 0; i < prepareSteps; i++) yield log.push("prepare");
    },
    draw(drawn, index) {
      log.push(`${drawn.pose}${index}`);
      return drawn.pose === "roll" ? { image, danger: image } : { image };
    },
  };
  return { log, textures, frames: createFrameStore("boss", art, { add: (key) => void textures.add(key), remove: (key) => void textures.delete(key) }, limit) };
}

it("malt jedes Bild nur einmal, mit dem Leuchtbild dazu", () => {
  const { log, textures, frames } = store();
  const first = frames.show(look("roll"), 2);
  expect(frames.show(look("roll"), 2)).toEqual(first);
  expect(log).toEqual(["roll2"]);
  expect(textures).toEqual(new Set([first.image, first.danger]));
  expect(frames.show(look("walk"), 0).danger).toBeUndefined();
  expect(frames.show(look("walk", { damage: 1 }), 0).image).not.toBe(frames.show(look("walk"), 0).image);
});

it("bereitet erst alles vor und malt dann je Spielbild höchstens eines, was bald gebraucht wird", () => {
  const { log, frames } = store(100, 2);
  const wishes = [0, 1, 2].map((index) => ({ look: look("walk"), index }));
  for (let i = 0; i < 4; i++) expect(frames.paintNext(wishes)).toBe(true);
  expect(log).toEqual(["prepare", "prepare", "walk0", "walk1"]);
  frames.show(look("roll"), 0);
  frames.paintNext(wishes);
  expect(log.slice(4)).toEqual(["roll0"]);
  expect([frames.paintNext(wishes), frames.paintNext(wishes)]).toEqual([true, false]);
  expect(log.slice(5)).toEqual(["walk2"]);
});

it("wirft weg, was am längsten niemand gebraucht hat, aber nie, was gerade zu sehen ist", () => {
  const { textures, frames } = store(2);
  const shown = frames.show(look("walk"), 0).image;
  frames.paintNext([]);
  const second = frames.show(look("walk"), 1).image;
  frames.paintNext([]);
  frames.show(look("walk"), 0);
  frames.paintNext([]);
  const third = frames.show(look("walk"), 2).image;
  expect([...textures].toSorted()).toEqual([shown, third].toSorted());
  expect(textures.has(second)).toBe(false);
});

it("malt nichts voraus, wofür kein Platz mehr ist", () => {
  const { log, frames } = store(2);
  const wishes = [0, 1, 2, 3].map((index) => ({ look: look("walk"), index }));
  for (let i = 0; i < 9; i++) frames.paintNext(wishes);
  expect(log).toEqual(["walk0", "walk1"]);
});

it("macht für das Nächste Platz, indem es Altes wegwirft, das niemand mehr braucht", () => {
  const { textures, frames } = store(3);
  const wish = (index: number) => ({ look: look("walk"), index });
  for (let i = 0; i < 4; i++) frames.paintNext([wish(0), wish(1)]);
  const shown = frames.show(look("walk"), 3).image;
  for (let i = 0; i < 6; i++) {
    frames.show(look("walk"), 3);
    frames.paintNext([{ look: look("roll"), index: 0 }, { look: look("roll"), index: 1 }, { look: look("roll"), index: 2 }]);
  }
  expect([...textures].filter((key) => key.includes("walk"))).toEqual([shown]);
  expect([...textures].filter((key) => key.includes("roll") && !key.endsWith("gefahr"))).toHaveLength(2);
});
