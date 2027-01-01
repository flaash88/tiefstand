import { describe, expect, it } from "vitest";
import enemies from "../../../content/gegner.json";
import type { PixelImage, SpeciesDef, StrandedLook } from "../../contracts";
import { DANGER } from "./beast";
import { drawStranded } from "./stranded";

const CALM: StrandedLook = { phase: "idle", moving: false, crust: "whole", wet: false, clinging: false, hurt: false, rescued: false };
const PHASES = ["idle", "announce", "attack", "open", "down"] as const;
/** So trifft man sie an: verkrustet, frei, im Tümpel, gerettet. */
const MEETINGS: readonly Partial<StrandedLook>[] = [{}, { crust: "none" }, { crust: "none", wet: true }, { crust: "none", wet: true, rescued: true, moving: true }];

const colorsOf = ({ data }: PixelImage) => Array.from({ length: data.length / 4 }, (_, i) => ((data[i * 4 + 3] ?? 0) < 128 ? -1 : ((data[i * 4] ?? 0) << 16) | ((data[i * 4 + 1] ?? 0) << 8) | (data[i * 4 + 2] ?? 0)));
const difference = (a: PixelImage, b: PixelImage) => {
  const other = colorsOf(b);
  return colorsOf(a).filter((color, i) => color !== other[i]).length;
};
const isEdgeFree = (image: PixelImage, rows: readonly number[]) =>
  colorsOf(image).every((color, i) => color < 0 || (i % image.width > 0 && i % image.width < image.width - 1 && !rows.includes(Math.floor(i / image.width))));

describe.each(enemies.species.map(({ id, behavior, marks }) => ({ id, behavior: behavior as SpeciesDef["behavior"], marks })))("Merkmale: $id", ({ behavior, marks }) => {
  const surfaces = behavior === "cling" ? [{}, { clinging: true }] : [{}];
  const draw = (look: Partial<StrandedLook>, mark?: string) => drawStranded({ behavior }, { ...CALM, ...look, ...(mark !== undefined && { mark }) });

  it("jedes ist gemalt und sieht anders aus als das Tier ohne und als jedes andere, in jedem Bild, wo immer man es trifft", () => {
    for (const meeting of MEETINGS) {
      for (const surface of surfaces) {
        const all = [draw({ ...meeting, ...surface }), ...marks.map((mark) => draw({ ...meeting, ...surface }, mark))];
        for (const [i, one] of all.entries()) {
          for (const other of all.slice(i + 1)) for (const [n, image] of one.entries()) expect(difference(image, other[n] ?? image)).toBeGreaterThan(11);
        }
      }
    }
  });

  it("ändert weder Größe noch Zahl der Bilder, stößt nirgends an und sieht nie nach Gefahr aus", () => {
    for (const phase of PHASES) {
      for (const look of [...MEETINGS, { hurt: true }]) {
        for (const surface of surfaces) {
          const plain = draw({ ...look, ...surface, phase });
          for (const mark of marks) {
            const frames = draw({ ...look, ...surface, phase }, mark);
            expect(frames.map(({ width, height }) => [width, height])).toEqual(plain.map(({ width, height }) => [width, height]));
            for (const image of frames) {
              expect(isEdgeFree(image, ["clinging" in surface ? image.height - 1 : 0])).toBe(true);
              expect(colorsOf(image)).not.toContain(DANGER);
            }
          }
        }
      }
    }
  });
});
