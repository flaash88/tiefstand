import { describe, expect, it } from "vitest";
import { TILE_SIZE, type AimDirection, type FigureAction, type PixelImage, type PlayerLook, type PlayerPose } from "../../contracts";
import { art } from "../index";
import { BOAT_HOOK } from "./boatHook";
import { DANGER } from "./beast";
import { DEFLECTOR_WEDGE, LEDGE_CLAMP } from "./gadgets";
import { BUCKET, HARPOON, OAR_BLADE, SALT_HAMMER } from "./gear";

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
  { kind: "place", gadget: LEDGE_CLAMP },
  { kind: "place", gadget: DEFLECTOR_WEDGE },
  { kind: "raise", behind: false },
  { kind: "raise", behind: true },
  ...[true, false].flatMap((moving) => [true, false].map((wall) => ({ kind: "rope", moving, wall }) as const)),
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
    expect(draw({ kind: "attack", weapon: "x", heavy: false, phase: "strike", aim: "level" })).toEqual(plain);
  });
});

describe("Figur mit Hammer, Harpune und Eimer", () => {
  const ALL = [BOAT_HOOK, SALT_HAMMER, HARPOON, BUCKET, OAR_BLADE] as const;
  const holding = (item: string, action?: FigureAction, pose: PlayerPose = "idle") => art.drawPlayer(pose, { ...LOOK, holds: item, ...(action && { action }) });
  const strikeWith = (weapon: string, phase: "windup" | "strike" | "recover", heavy = false, aim: AimDirection = "level") => holding(weapon, { kind: "attack", weapon, heavy, phase, aim });
  const pour = (phase: "windup" | "recover", aim: AimDirection = "level"): FigureAction => ({ kind: "pour", gadget: BUCKET, phase, aim });

  it("jede Haltung ist gemalt, gleich groß, oben und seitlich ganz und frei vom Weiß der Gefahr", () => {
    const aims = ["up", "level", "down"] as const;
    const drawn = [
      ...[SALT_HAMMER, HARPOON, OAR_BLADE].flatMap((weapon) => aims.flatMap((aim) => (["windup", "strike", "recover"] as const).flatMap((phase) => [false, true].map((heavy) => strikeWith(weapon, phase, heavy, aim))))),
      ...aims.flatMap((aim) => [holding(BUCKET, pour("windup", aim)), holding(BUCKET, pour("recover", aim))]),
      holding(BUCKET, { kind: "fill", gadget: BUCKET }),
      ...(["idle", "run", "jump"] as const).map((pose) => holding(BUCKET, { kind: "eat", food: "algae-soup" }, pose)),
      ...ALL.flatMap((item) => [...POSES.map((pose) => holding(item, undefined, pose)), holding(item, { kind: "dodge" }), holding(item, { kind: "hurt" })]),
    ];
    for (const frames of drawn) {
      expect(frames.length).toBeGreaterThanOrEqual(3);
      expect(new Set(frames.map(({ width, height }) => `${width}x${height}`)).size).toBe(1);
      for (const { width, height, data } of frames) {
        let [onEdge, dangerous] = [0, 0];
        for (let i = 0; i < width * height; i++) {
          if ((data[i * 4 + 3] ?? 0) === 0) continue;
          if (i < width || i % width === 0 || i % width === width - 1) onEdge++;
          if ((data[i * 4] ?? 0) * 65536 + (data[i * 4 + 1] ?? 0) * 256 + (data[i * 4 + 2] ?? 0) === DANGER) dangerous++;
        }
        expect([onEdge, dangerous]).toEqual([0, 0]);
      }
    }
  });

  it("am Umriss erkennt man, womit sie ausholt: der Hammer steht hoch, die Harpune liegt flach neben dem Ohr", () => {
    // Beide leichten Schläge brechen das Ausholen vorher ab: nach 0,35 von 0,6 und nach 0,2 Sekunden.
    const hammer = strikeWith(SALT_HAMMER, "windup");
    const harpoon = strikeWith(HARPOON, "windup");
    expect(extent(hammer[Math.floor((0.35 / 0.6) * hammer.length)] ?? last(hammer)).top).toBeGreaterThan(48);
    expect(extent(harpoon[Math.floor(harpoon.length * 0.4)] ?? last(harpoon)).top).toBeLessThan(32);
  });

  it("der Hammer reicht 2 Felder weit, und schwer liegt er auf dem Boden", () => {
    const reach = 0.375 * TILE_SIZE + 2 * TILE_SIZE;
    for (const heavy of [false, true]) expect(Math.abs(extent(last(strikeWith(SALT_HAMMER, "strike", heavy))).front - reach)).toBeLessThanOrEqual(6);
    const bottom = ({ width, height, data }: PixelImage) => Array.from({ length: 12 }, (_, i) => data[((height - 1) * width + width / 2 + 28 + i) * 4 + 3] ?? 0).filter((alpha) => alpha === 255).length;
    expect(bottom(last(strikeWith(SALT_HAMMER, "strike", true)))).toBeGreaterThan(4);
    expect(bottom(last(strikeWith(SALT_HAMMER, "strike", false)))).toBe(0);
  });

  it("nach dem Wurf ist die Hand leer, bis die Harpune zurück ist", () => {
    const thrown = extent(last(strikeWith(HARPOON, "strike")));
    expect(thrown.front).toBeLessThan(16);
    expect(extent(strikeWith(HARPOON, "recover")[0]!).front).toBeGreaterThan(20);
  });

  it("auf der Leiter hält sie sich beim Essen mit einer Hand fest, und die Waffe bleibt im Tornister", () => {
    const eat: FigureAction = { kind: "eat", food: "algae-soup" };
    const [climbing, falling] = (["climb", "fall"] as const).map((pose) => art.drawPlayer(pose, { slot: 0, local: true, action: eat })) as [readonly PixelImage[], readonly PixelImage[]];
    expect(climbing.map(({ width, height }) => [width, height])).toEqual(falling.map(({ width, height }) => [width, height]));
    // Links neben dem Kopf ist nur dort etwas, wo die Hand am Holm liegt.
    const besideHead = ({ width, height, data }: PixelImage) => Array.from({ length: 5 }, (_, i) => data[((height - 24 + i) * width + width / 2 - 7) * 4 + 3]).filter((alpha) => alpha === 255).length;
    for (const image of climbing) expect(besideHead(image)).toBeGreaterThan(2);
    for (const image of falling) expect(besideHead(image)).toBe(0);
    // Nur die Waffe ragt über den Kopf und über den Dampf der Schale.
    for (const item of [BOAT_HOOK, SALT_HAMMER, HARPOON]) for (const image of holding(item, eat, "climb").slice(4)) expect(extent(image).top).toBeGreaterThan(extent(climbing[4]!).top + 3);
  });

  it("jedes Ding hat im Stehen seinen eigenen Umriss", () => {
    const shapes = [undefined, ...ALL].map((item) => String(Object.values(extent(art.drawPlayer("idle", { slot: 0, local: true, ...(item && { holds: item }) })[0]!))));
    expect(new Set(shapes).size).toBe(shapes.length);
  });
});

describe("Figur mit dem Ruderblatt", () => {
  const act = (phase: "windup" | "strike" | "recover", heavy = false, more: { readonly aim?: AimDirection; readonly caught?: boolean } = {}, pose: PlayerPose = "idle") =>
    art.drawPlayer(pose, { ...LOOK, holds: OAR_BLADE, action: { kind: "attack", weapon: OAR_BLADE, heavy, phase, aim: more.aim ?? "level", ...(more.caught && { caught: true }) } });
  const reach = 0.375 * TILE_SIZE + 2.5 * TILE_SIZE;
  const texts = (images: readonly PixelImage[]) => images.map(({ data }) => String(data));

  it("leicht und beim Gegenschlag reicht es 2,5 Felder weit, und schon das erste Bild ist der Treffer", () => {
    for (const images of [act("strike"), act("recover", true, { caught: true })]) {
      const fronts = images.map((image) => extent(image).front);
      expect(Math.abs((fronts[0] ?? 0) - reach)).toBeLessThanOrEqual(6);
      expect(fronts[0]).toBeGreaterThanOrEqual(Math.max(...fronts));
    }
  });

  it("schwer schlägt sie nicht zu: Das Blatt steht nah vor ihr und reicht vom Boden bis über die Schulter", () => {
    for (const image of act("strike", true)) {
      expect(extent(image).front).toBeLessThan(reach * 0.55);
      const { width, height, data } = image;
      // Vor ihr ist in jeder Zeile Holz, durch das nichts hindurchkommt.
      for (let up = 1; up <= 18; up++) expect(Array.from({ length: 16 }, (_, i) => data[((height - up) * width + width / 2 + 6 + i) * 4 + 3]).filter((alpha) => alpha === 255).length).toBeGreaterThan(4);
    }
  });

  it("solange es abfängt, wandert ein Glanz über das Holz, jedes Bild ist anders", () => {
    const guarding = act("strike", true);
    expect(new Set(texts(guarding)).size).toBe(guarding.length);
  });

  it("der Gegenschlag und das Schwingen ins Leere sind verschieden, und beide enden wie im Stehen", () => {
    const [caught, missed] = [act("recover", true, { caught: true }), act("recover", true)];
    expect(caught.length).toBe(missed.length);
    expect(String(caught[0]?.data)).not.toBe(String(missed[0]?.data));
    const rest = extent(art.drawPlayer("idle", { ...LOOK, holds: OAR_BLADE })[0]!);
    for (const images of [caught, missed]) {
      expect(Math.abs(extent(last(images)).front - rest.front)).toBeLessThanOrEqual(5);
      expect(Math.abs(extent(last(images)).top - rest.top)).toBeLessThanOrEqual(5);
    }
  });

  it("in der Luft schneidet auch beim Abfangen und beim Gegenschlag nichts an der Unterkante ab", () => {
    for (const aim of ["up", "level", "down"] as const) {
      for (const { width, height, data } of [...act("strike", true, { aim }, "jump"), ...act("recover", true, { aim, caught: true }, "jump")]) {
        const row = Array.from({ length: width }, (_, x) => data[((height - 1) * width + x) * 4 + 3] ?? 0);
        expect(row.filter((alpha) => alpha === 255).length).toBeLessThanOrEqual(13);
      }
    }
  });
});

/** Zeilen, in denen der Schal zu sehen ist, und ob er vor oder hinter ihr weht. */
const scarfSide = ({ width, height, data }: PixelImage) => {
  let sum = 0;
  for (let i = 0; i < width * height; i++) {
    const [r, g, b] = [data[i * 4] ?? 0, data[i * 4 + 1] ?? 0, data[i * 4 + 2] ?? 0];
    if (data[i * 4 + 3] === 255 && r > 230 && g > 140 && g < 200 && b < 110) sum += (i % width) - width / 2;
  }
  return Math.sign(sum);
};

describe("Alles, was sie in der Hand hält", () => {
  const ITEMS = [BOAT_HOOK, SALT_HAMMER, HARPOON, BUCKET, OAR_BLADE];
  const AIMS = ["up", "level", "down"] as const;
  const act = (item: string, aim: AimDirection, phase: "windup" | "strike" | "recover", heavy = false): FigureAction =>
    item === BUCKET ? { kind: "pour", gadget: BUCKET, phase: phase === "strike" ? "recover" : phase, aim } : { kind: "attack", weapon: item, heavy, phase, aim };

  it.each(ITEMS)("%s: In der Luft ist nichts an der Unterkante abgeschnitten, dort liegt kein Boden. Berühren darf er sie", (item) => {
    const held: PlayerLook = { ...LOOK, holds: item };
    const drawn = [
      ...(["jump", "fall"] as const).flatMap((pose) => [art.drawPlayer(pose, held), art.drawPlayer(pose, { ...held, backward: true })]),
      ...AIMS.flatMap((aim) => (["windup", "strike", "recover"] as const).flatMap((phase) => [false, true].map((heavy) => art.drawPlayer("jump", { ...held, action: act(item, aim, phase, heavy) })))),
    ];
    for (const { width, height, data } of drawn.flat()) {
      const row = Array.from({ length: width }, (_, x) => data[((height - 1) * width + x) * 4 + 3] ?? 0);
      expect(row.filter((alpha) => alpha === 255).length).toBeLessThanOrEqual(13);
    }
  });

  it.each(ITEMS)("%s: gezielt nach oben, geradeaus und unten sieht verschieden aus, bei der Harpune schon beim Zielen", (item) => {
    for (const phase of item === HARPOON ? (["windup", "strike"] as const) : (["strike"] as const)) {
      const drawn = AIMS.map((aim) => art.drawPlayer("idle", { ...LOOK, holds: item, action: act(item, aim, phase) }).map(({ data }) => String(data)).join("|"));
      expect(new Set(drawn).size).toBe(3);
    }
  });
});

describe("Rückwärts gehen", () => {
  const LOADS = [undefined, BOAT_HOOK, SALT_HAMMER, HARPOON, BUCKET, OAR_BLADE];
  const lookWith = (item: string | undefined): PlayerLook => ({ slot: 0, local: true, ...(item !== undefined && { holds: item }) });

  it.each(LOADS)("mit %s: eigene Bilder, so viele und so groß wie vorwärts, der Schal weht zum Blick hin", (item) => {
    for (const pose of ["run", "jump", "fall"] as const) {
      const [forward, backward] = [art.drawPlayer(pose, lookWith(item)), art.drawPlayer(pose, { ...lookWith(item), backward: true })];
      expect(backward.map(({ width, height }) => [width, height])).toEqual(forward.map(({ width, height }) => [width, height]));
      const known = new Set(forward.map(({ data }) => String(data)));
      for (const image of backward) {
        expect(known.has(String(image.data))).toBe(false);
        expect(scarfSide(image)).toBe(1);
      }
      for (const image of forward) expect(scarfSide(image)).toBe(-1);
    }
  });

  it.each([BOAT_HOOK, SALT_HAMMER, HARPOON, BUCKET, OAR_BLADE])("%s bleibt dabei vor ihr, auch in der Luft", (item) => {
    for (const pose of ["run", "jump", "fall"] as const) {
      for (const image of art.drawPlayer(pose, { ...lookWith(item), backward: true })) {
        const { front, back } = extent(image);
        expect(front).toBeGreaterThan(back);
      }
    }
  });

  it("zählt nur, wo sie geht: Stehen, Klettern und Schwimmen bleiben gleich", () => {
    for (const pose of ["idle", "climb", "swim"] as const) {
      const [plain, backward] = [art.drawPlayer(pose, LOOK), art.drawPlayer(pose, { ...LOOK, backward: true })];
      expect(backward.map(({ data }) => String(data))).toEqual(plain.map(({ data }) => String(data)));
    }
  });
});
