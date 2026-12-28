import { describe, expect, it } from "vitest";
import { pictureArea, PICTURE_COLUMNS, PICTURE_ROWS } from "./harborPicture";

const harbor = { x: 51, y: 4, width: 10, height: 4 };

describe("Ausschnitt für das Bild vom Hafen", () => {
  it("stellt den Hafen in die Mitte, wenn rundherum genug zu sehen ist", () => {
    expect(pictureArea(harbor, { x: 40, y: 0, width: 40, height: 22 })).toEqual({
      x: 56 - PICTURE_COLUMNS / 2,
      y: 0,
      width: PICTURE_COLUMNS,
      height: PICTURE_ROWS,
    });
  });

  it("rückt zur Seite, wenn die Figur am Rand des Hafens steht", () => {
    const area = pictureArea(harbor, { x: 47, y: 0, width: 30, height: 20 });
    expect(area?.x).toBe(47);
  });

  it.each([
    ["der Hafen nur halb im Bild ist", { x: 55, y: 0, width: 40, height: 22 }],
    ["man weit unter ihm taucht", { x: 40, y: 7, width: 40, height: 22 }],
    ["das Fenster zu klein ist", { x: 45, y: 0, width: 20, height: 12 }],
  ])("gibt es nicht, wenn %s", (_, shown) => {
    expect(pictureArea(harbor, shown)).toBeNull();
  });
});
