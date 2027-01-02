import { SHAFT, STEEL } from "../combat/gear";
import { INK, IRON, SPAR, STRAW, WOOD } from "../stilprobe/palette";
import { type Canvas, clamp, hash } from "../stilprobe/pixels";

/** Was jemand für unterwegs bereitgelegt hat. Gemalt wird ins Feld: links 0, der Boden bei 16. */

/** Ein zusammengepackter Rastplatz: das Zelt als Rolle um seine Stangen, darunter die rote Decke, obenauf die Laterne. Noch brennt sie nicht. */
const PACK = [
  ".......ooo..........",
  "......o...o.........",
  "......okkko.........",
  "......oGGgo.........",
  "......oGggo.........",
  "...oooooooooooooo...",
  "..occwccccccwccorro.",
  "hhcccwccccccwcorRRro",
  "pqccswccsccswcorRcro",
  "..cssssscsswssorRRro",
  "..osdwddsdddwddorroh",
  ".oRRRwRRRRRRwRRRooqp",
  ".orRrwrRrrrrwrrRrro.",
  "..oooooooooooooooo..",
];
const PACK_COLORS = { o: 0x2a211f, c: 0xece0c4, s: 0xccba98, d: 0x806e5c, R: 0xc4683e, r: 0x8e4232, w: STRAW[2] ?? 0, h: WOOD[5] ?? 0, q: WOOD[4] ?? 0, p: WOOD[2] ?? 0, k: IRON[3] ?? 0, g: 0x8fa8a2, G: 0xd5e2da };

/** Etwas links im Feld: Gleich daneben steht oft eine Kiste. */
export const paintCampPack = (canvas: Canvas) => canvas.sprite(-5, 2, PACK, PACK_COLORS);

/** Eine Hacke, mit dem Stiel in den Grund gesteckt, das Eisen oben. So greift man im Vorbeigehen danach. */
export function paintSpareHack(canvas: Canvas): void {
  const [foot, head] = [{ x: 5, y: 15 }, { x: 10, y: -5 }];
  const length = Math.hypot(head.x - foot.x, head.y - foot.y);
  const up = { x: (head.x - foot.x) / length, y: (head.y - foot.y) / length };
  const spot = (far: number, across: number) => ({ x: head.x + up.x * far - up.y * across, y: head.y + up.y * far + up.x * across });
  canvas.line(foot.x + 2, foot.y, head.x + 2, head.y, INK);
  canvas.line(foot.x - 1, foot.y, head.x - 1, head.y, INK);
  canvas.line(foot.x + 1, foot.y, head.x + 1, head.y, SHAFT.dark);
  canvas.line(foot.x, foot.y, head.x, head.y, SHAFT.light);
  // Erst der dunkle Rand, dann das Eisen: beide Seiten gebogen, rechts lang und spitz, links kürzer mit einer schmalen Schneide.
  for (const edge of [1, 0]) {
    for (let across = -9; across <= 11; across += 0.25) {
      const half = across < -6 ? 1.3 : 1.5 * clamp(1.15 - Math.abs(across) / 12);
      const bend = 1 - 0.055 * across * across;
      for (let far = -half; far <= half; far += 0.25) {
        const { x, y } = spot(bend + far, across);
        if (edge) canvas.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, INK);
        else canvas.set(x, y, far > 0 ? STEEL.light : STEEL.middle);
      }
    }
  }
  // Das Auge, durch das der Stiel geht.
  const eye = spot(1, 0);
  canvas.rect(Math.round(eye.x) - 1, Math.round(eye.y) - 2, 4, 5, STEEL.dark);
  canvas.rect(Math.round(eye.x), Math.round(eye.y) - 3, 2, 2, SHAFT.light);
  // Der Griff ist mit Segeltuch umwickelt.
  for (let i = 0; i < 5; i++) canvas.rect(Math.round(foot.x + up.x * (6 + i)), Math.round(foot.y + up.y * (6 + i)), 2, 1, i % 2 === 0 ? 0xece0c4 : 0x9c8a70);
  for (let x = 0; x <= 12; x++) {
    const high = Math.round(3.2 * (1 - ((x - 6) / 6.5) ** 2) + hash(x, 0, 771));
    for (let y = 0; y < high; y++) canvas.set(x, 15 - y, y === high - 1 ? 0xd8cbb0 : 0x8d8270);
  }
}

/** Drei abgebrochene Spitzen Kalkspat, wie sie unter einer Ader liegen. */
export const paintSpar = (canvas: Canvas) =>
  canvas.sprite(
    0,
    5,
    ["......oo........", ".....ohlo.......", ".....ohlmo..oo..", ".....ohlmo.ohlo.", ".oooo.hlmdoohlo.", "ohhlloohlmohlmo.", ".ollmmohlmohlmdo", "..omdddolmdolmdo", "..sooodolmdomdos", ".ssksskooooooksk", "kssskssskssskssk"],
    { o: SPAR[0] ?? 0, h: SPAR[5] ?? 0, l: SPAR[4] ?? 0, m: SPAR[3] ?? 0, d: SPAR[2] ?? 0, s: 0x8d8270, k: 0xbcb096 },
  );

/** Ein Rahmen, darin eine Ader, daneben Maße. Zwei Ecken sind genagelt, die dritte rollt sich ein. */
export const paintPlan = (canvas: Canvas) =>
  canvas.sprite(
    0,
    -3,
    [
      ".onooooooooono..",
      "opnpppppppppnpo.",
      "oppiiiiiiiippqo.",
      "oppippppppvipqo.",
      "oppipppppvpipqo.",
      "oppippvpvppipqo.",
      "oppippvvpppipqo.",
      "oppipvppvppipqo.",
      "oppipppppppipqo.",
      "oppiiiiiiiippqo.",
      "opppppppppppqqo.",
      "oprrprpppppqqo..",
      "opppppppppqwwo..",
      "oqqqqqqqqqwwo...",
      ".ooooooooooo....",
    ],
    { o: 0x3a2a24, n: 0xd5e2da, p: 0xe9dcb8, q: 0xbfae86, w: 0x8f7f5f, i: 0x35525c, v: SPAR[3] ?? 0, r: 0xa4503c },
  );
