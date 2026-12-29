import { expect, it } from "vitest";
import { loadContent } from "../engine/content";
import { BRITTLE, crumbleAfter } from "./crumble";

it("eine ganze Rippe ist ein satter Schlag und poltert dann nach", () => {
  const gains = [100, 103, 106].map((tick, i, all) => crumbleAfter(all[i - 1] ?? -Infinity, tick).gain ?? 1);
  expect(gains[0]).toBe(1);
  for (const gain of gains.slice(1)) expect(gain).toBeLessThan(0.6);
});

it("die nächste Rippe klingt wieder voll, auch nach dem Laden eines älteren Stands", () => {
  expect(crumbleAfter(100, 160)).toEqual({});
  expect(crumbleAfter(100, 20)).toEqual({});
});

it("die Kachel heißt in den Inhalten genauso", () => {
  expect(loadContent().tiles.some(({ id }) => id === BRITTLE)).toBe(true);
});
