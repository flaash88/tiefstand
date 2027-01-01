import { expect, it } from "vitest";
import type { PlayerFocus } from "../contracts";
import { markedTile } from "./TargetMarker";

const at = { x: 3, y: 4 };
const focus = { targetTile: { x: 1, y: 1 }, buildPreview: { at, item: "steg", problem: "occupied" }, aimedObject: null } as unknown as PlayerFocus;

it("streicht beim Bauen nichts durch, was der Rechtsklick benutzt: Objekt, Tür und Truhe", () => {
  expect(markedTile(focus, true)).toEqual(at);
  expect(markedTile({ ...focus, aimedObject: "bett" }, true)).toBeNull();
  expect(markedTile({ ...focus, nearbyTile: { ...at, isAimed: true } } as PlayerFocus, true)).toBeNull();
  expect(markedTile({ ...focus, nearbyStorage: { id: "truhe", isAimed: true } }, true)).toBeNull();
  expect(markedTile({ ...focus, nearbyStorage: { id: "truhe", isAimed: false } }, true)).toEqual(at);
});

it("auch einen Werkplatz benutzt der Rechtsklick", () => {
  expect(markedTile({ ...focus, nearbyStation: { id: "bank", isAimed: true } }, true)).toBeNull();
  expect(markedTile({ ...focus, nearbyStation: { id: "bank", isAimed: false } }, true)).toEqual(at);
});

it("zeigt beim Abbauen das Feld, auch an einer Truhe", () => {
  expect(markedTile({ ...focus, nearbyStorage: { id: "truhe", isAimed: true } }, false)).toEqual({ x: 1, y: 1 });
});
