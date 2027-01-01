import { describe, expect, it } from "vitest";
import { art } from "../art";
import { loadContent } from "../engine/content";
import { createPictures } from "./picture";

const { objects } = loadContent().map;
const isOnPicture = createPictures(art);
const needle = objects.find(({ id }) => id === "peilnadel");
const lever = objects.find(({ id }) => id === "pegelhaus-hebel");
const salt = objects.find(({ id }) => id === "salzfenster");
if (!needle || !lever || !salt) throw new Error("Auf der Karte fehlt etwas");

describe("Auf ein Ding zeigen", () => {
  it("trifft die Peilnadel an der Wand, obwohl ihr Feld darunter liegt", () => {
    expect(isOnPicture(needle, { x: needle.x + 0.2, y: needle.y - 0.8 })).toBe(true);
  });

  it("trifft weder die Wand daneben noch Stellen außerhalb des Bilds", () => {
    for (const [dx, dy] of [[0.95, -0.8], [0.2, 0.9], [0.2, -5], [-9, 0]] as const) {
      expect(isOnPicture(needle, { x: needle.x + dx, y: needle.y + dy })).toBe(false);
    }
  });

  it("trifft den Hebel auch am Griff, der ins Nachbarfeld ragt", () => {
    expect(isOnPicture(lever, { x: lever.x + 1.05, y: lever.y - 0.7 })).toBe(true);
    expect(isOnPicture(lever, { x: lever.x + 1.5, y: lever.y - 0.7 })).toBe(false);
  });

  it("trifft auch, was die Kulisse über seinem Feld malt", () => {
    expect(isOnPicture(salt, { x: salt.x + 0.5, y: salt.y - 0.6 })).toBe(true);
    expect(isOnPicture(salt, { x: salt.x + 2, y: salt.y - 0.6 })).toBe(false);
  });
});
