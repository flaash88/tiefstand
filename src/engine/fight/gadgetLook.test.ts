import { expect, it } from "vitest";
import { clampFrame, ropePath, SET_SECONDS, wedgeFrame } from "./gadgetLook";

const WEDGE = { fold: 6, raise: 7 };
const CLAMP = { bite: 4, slip: 4 };

it("ein hingestellter Keil klappt auf und bleibt stehen", () => {
  expect(wedgeFrame({ kind: "raise", age: 0 }, 0, WEDGE)).toEqual({ list: "raise", frame: 0 });
  for (const age of [SET_SECONDS, Infinity]) expect(wedgeFrame({ kind: "raise", age }, 0, WEDGE)).toEqual({ list: "raise", frame: 6 });
});

it("ein getroffener klappt um und bleibt liegen, bis ihn jemand aufrichtet", () => {
  expect(wedgeFrame({ kind: "fold", age: 0 }, 0, WEDGE)).toEqual({ list: "fold", frame: 0 });
  expect(wedgeFrame({ kind: "fold", age: Infinity }, 0, WEDGE)).toEqual({ list: "fold", frame: 5 });
  const raised = [0.05, 0.5, 0.99].map((share) => wedgeFrame({ kind: "fold", age: 5 }, share, WEDGE));
  expect(raised.map(({ list }) => list)).toEqual(["raise", "raise", "raise"]);
  expect(raised.map(({ frame }) => frame)).toEqual([0, 2, 4]);
});

it("die Klemme beißt zu, sitzt und rutscht in der letzten Sekunde", () => {
  expect(clampFrame(0, 5, CLAMP)).toEqual({ list: "bite", frame: 0 });
  expect(clampFrame(Infinity, Infinity, CLAMP)).toEqual({ list: "bite", frame: 3 });
  expect(new Set([0.9, 0.8, 0.75, 0.68].map((left) => clampFrame(4, left, CLAMP).frame)).size).toBeGreaterThan(2);
  expect(clampFrame(4, 0.5, CLAMP).list).toBe("slip");
});

it("die Leine läuft erst um die Kante, wenn die Hand darunter ist", () => {
  const [eye, corner] = [{ x: 0, y: -8 }, { x: 6, y: 0 }];
  expect(ropePath(eye, { x: 8, y: -10 }, corner)).toHaveLength(2);
  expect(ropePath(eye, { x: 8, y: 40 }, corner)).toEqual([eye, corner, { x: 8, y: 40 }]);
});
