import type { Vec2 } from "../../contracts";
import { AMBER, INK, IRON, WOOD } from "../stilprobe/palette";
import type { Canvas } from "../stilprobe/pixels";

/**
 * Nähmaschine auf einem schmalen Tisch mit Tretgestell. Im Haus ist zwischen Hebel und Funkgerät nur ein Feld frei, dort steht
 * sie. `x`: linke Kante, `y`: Boden.
 */
export function paintSewingTable(canvas: Canvas, { x, y }: Vec2): void {
  const [light, middle, dark] = [WOOD[5] ?? 0, WOOD[4] ?? 0, WOOD[2] ?? 0];
  const [iron, shine] = [IRON[2] ?? 0, IRON[4] ?? 0];
  // Gestell aus Eisen, darin das Schwungrad und der Tritt.
  canvas.sprite(
    x,
    y - 9,
    [
      ".i..........i.",
      ".i....ss....i.",
      ".ii..s..s..ii.",
      ".i...s.i.s..i.",
      ".i...s..s...i.",
      "..i...ss...i..",
      "..i..i.....i..",
      ".i.tttttt...i.",
      "ii..........ii",
    ],
    { i: iron, s: shine, t: middle },
  );
  canvas.rect(x - 1, y - 11, 16, 1, light);
  canvas.rect(x - 1, y - 10, 16, 1, dark);
  // Die Maschine, schwarz lackiert mit einem goldenen Strich, darunter eine Bahn Segeltuch.
  canvas.sprite(
    x,
    y - 19,
    [
      "..........r...",
      ".kkkkkkkkkrk..",
      ".kaakaakakkkh.",
      ".kkkkkkkkkkhsh",
      ".kk.....kkkkh.",
      ".sk.....kkkk..",
      ".s.ccc..kakk..",
      "ccscccccckkkk.",
    ],
    { k: INK, a: 0xa87432, h: shine, s: 0xc8d6d0, c: 0xdcd3ba, r: 0xb5533a },
  );
  // Das Tuch hängt über die Kante.
  canvas.sprite(x - 2, y - 12, ["ccccc", "cdccd", "cdcc.", "cdcd.", ".dcd.", ".dc..", "..d.."], { c: 0xdcd3ba, d: 0xb3a98f });
  canvas.set(x + 1, y - 12, AMBER);
}
