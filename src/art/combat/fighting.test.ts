import { describe, expect, it } from "vitest";
import { TILE_SIZE, type AimDirection, type FigureAction, type PixelImage, type PlayerLook, type PlayerPose } from "../../contracts";
import { art } from "../index";
import { BOAT_HOOK } from "./boatHook";
import { DANGER } from "./beast";

const LOOK: PlayerLook = { slot: 0, local: true, holds: BOAT_HOOK };
const POSES: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];
const attack = (phase: "windup" | "strike" | "recover", heavy = false, aim: AimDirection = "level"): FigureAction => ({ kind: "attack", weapon: BOAT_HOOK, heavy, phase, aim });
const draw = (action: FigureAction, pose: PlayerPose = "idle", look = LOOK) => art.drawPlayer(pose, { ...look, action });

/** Wie weit etwas Deckendes vor, hinter und über den Füßen liegt. */
const extent = ({ width, height, data }: PixelImage) => {
  let [front, back, top] = [0, 0, 0];
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] !== 255) continue;
    const [x, y] = [(i % width) - width / 2, height - Math.floor(i / width)];
    [front, back, top] = [Math.max(front, x), Math.max(back, -x), Math.max(top, y)];
  }
  return { front, back, top };
};
const last = (images: readonly PixelImage[]) => images[images.length - 1] ?? images[0]!;

const ACTIONS: readonly FigureAction[] = [
  ...(["up", "level", "down"] as const).flatMap((aim) => [attack("windup", false, aim), ...[false, true].flatMap((heavy) => [attack("strike", heavy, aim), attack("recover", heavy, aim)])]),
  { kind: "dodge" },
  { kind: "hurt" },
];

describe("Figur mit Bootshaken", () => {
  it("jede Handlung ist gemalt, gleich groß, oben und seitlich ganz und bleibt frei vom Weiß der Gefahr", () => {
    for (const action of ACTIONS) {
      for (const pose of ["idle", "jump"] as const) {
        const frames = draw(action, pose);
        expect(frames.length).toBeGreaterThanOrEqual(3);
        expect(new Set(frames.map(({ width, height }) => `${width}x${height}`)).size).toBe(1);
        for (const { width, height, data } of frames) {
          let [onEdge, dangerous] = [0, 0];
          for (let i = 0; i < width * height; i++) {
            const [x, y] = [i % width, Math.floor(i / width)];
            if ((data[i * 4 + 3] ?? 0) === 0) continue;
            if (y === 0 || x === 0 || x === width - 1) onEdge++;
            if ((data[i * 4] ?? 0) * 65536 + (data[i * 4 + 1] ?? 0) * 256 + (data[i * 4 + 2] ?? 0) === DANGER) dangerous++;
          }
          expect([onEdge, dangerous]).toEqual([0, 0]);
        }
      }
    }
  });

  it("die Spitze reicht beim Schlag 3 Felder weit, beim Ausholen liegt sie zurück", () => {
    // Gerechnet ab der Vorderkante der Figur, wie bei der Krabbe.
    const reach = 0.375 * TILE_SIZE + 3 * TILE_SIZE;
    for (const heavy of [false, true]) expect(Math.abs(extent(last(draw(attack("strike", heavy)))).front - reach)).toBeLessThanOrEqual(6);
    // Ein leichter Schlag bricht das Ausholen nach 0,12 von 0,4 Sekunden ab. Schon da muss man es sehen.
    const windup = draw(attack("windup"));
    expect(extent(windup[Math.floor((0.12 / 0.4) * windup.length)] ?? last(windup)).front).toBeLessThan(reach * 0.55);
  });

  it("schon das erste Bild des Schlags ist der Treffer, denn genau dieses steht beim Anhalten still", () => {
    for (const heavy of [false, true]) {
      const [hit, ...rest] = draw(attack("strike", heavy)).map((image) => extent(image).front);
      expect(hit).toBeGreaterThanOrEqual(Math.max(...rest));
    }
    // Auch getroffen ist sie sofort ganz: Danach richtet sie sich nur noch auf.
    const lows = draw({ kind: "hurt" }, "idle", { slot: 0, local: true }).map((image) => extent(image).back);
    expect(lows[0]).toBe(Math.max(...lows));
  });

  it("vom Haken auf der Schulter springt kein Bild auf die andere Seite", () => {
    const side = (image: PixelImage) => { const { front, back } = extent(image); return front - back; };
    const rest = side(art.drawPlayer("idle", LOOK)[0]!);
    for (const between of [draw(attack("windup"))[0]!, last(draw(attack("recover"))), last(draw(attack("recover", true)))]) {
      expect(side(between)).toBeGreaterThan(rest);
      expect(extent(between).top).toBeGreaterThan(45);
    }
    // Im Lauf zeigt er schon nach vorn, da kommt nichts dazwischen.
    expect(extent(draw(attack("windup"), "run")[0]!).top).toBeLessThan(45);
  });

  it("in der Luft schneidet die Unterkante weder Füße noch Stange ab, höchstens berührt sie der Haken", () => {
    for (const aim of ["up", "level", "down"] as const) {
      for (const action of [attack("windup", false, aim), attack("strike", true, aim), attack("recover", false, aim), attack("recover", true, aim)]) {
        for (const { width, height, data } of draw(action, "jump")) {
          const row = Array.from({ length: width }, (_, x) => data[((height - 1) * width + x) * 4 + 3] ?? 0);
          expect(row.filter((alpha) => alpha === 255).length).toBeLessThanOrEqual(aim === "up" ? 4 : 12);
        }
      }
    }
  });

  it("gezielt nach oben, geradeaus und unten sieht verschieden aus", () => {
    const [up, level, down] = (["up", "level", "down"] as const).map((aim) => extent(last(draw(attack("strike", false, aim)))));
    expect(up!.top).toBeGreaterThan(level!.top + 10);
    expect(down!.front).toBeLessThan(level!.front);
  });

  it("trägt ihn in jeder Haltung an Land, und ohne ihn bleibt alles wie bisher", () => {
    for (const pose of POSES) {
      const bare = art.drawPlayer(pose, { slot: 0, local: true });
      const held = art.drawPlayer(pose, LOOK);
      expect(held.length).toBe(bare.length);
      expect(bare[0]?.width).toBe(48);
      expect(String(held[0]?.data) === String(bare[0]?.data)).toBe(pose === "swim");
    }
  });

  it("beim Ausweichen wird sie flach und lässt Schatten zurück", () => {
    for (const look of [LOOK, { slot: 1, local: false }]) {
      const frames = draw({ kind: "dodge" }, "run", look);
      const flat = frames[2]!;
      expect(extent(flat).top).toBeLessThan(extent(art.drawPlayer("idle", { slot: 0, local: true })[0]!).top * 0.7);
      const faint = Array.from(flat.data).filter((alpha, i) => i % 4 === 3 && alpha > 0 && alpha < 255);
      expect(faint.length).toBeGreaterThan(80);
    }
  });

  it("was noch keine eigene Haltung hat, zeigt die gewohnte", () => {
    const plain = art.drawPlayer("idle", LOOK);
    expect(draw({ kind: "eat", food: "x" })).toEqual(plain);
    expect(draw({ kind: "attack", weapon: "x", heavy: false, phase: "strike", aim: "level" })).toEqual(plain);
  });
});
