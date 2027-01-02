import { describe, expect, it } from "vitest";
import { TILE_VARIANTS, type ItemDef, type PieceState, type PixelImage, type PlayerLook, type PlayerPose, type SwimHeading } from "../../contracts";
import { DANGER } from "../combat/beast";
import { art } from "../index";
import { drawItem, drawThing, ICON_SIZE } from "../icons";
import { drawFigure, drawSwimmer } from "../landscape/figure";
import { drawPiece, isPiece } from "../pieces";
import { drawSelf } from "../self";
import { SPAR } from "../stilprobe/palette";
import { GOODS } from "./goods";

const NEW = ["board", "metal-plate", "rope", "calcite", "fitting", "mortar", "sea-bag", "belt-lantern", "stool", "shelf", "hearth-wall", "pedestal", "display-case"];
const FURNITURE = ["stool", "shelf", "hearth-wall", "pedestal", "display-case"];
const CRAFTED = ["boat-hook", "salt-hammer", "harpoon", "pickaxe"];
const PIECES: readonly (PieceState | undefined)[] = [undefined, { upgrades: 1 }, { isFine: true }, { upgrades: 1, isFine: true }];

const material = (id: string): ItemDef => ({ id, kind: "material" });
const text = ({ data }: PixelImage) => data.join();
const filled = ({ data }: PixelImage) => data.filter((value, i) => i % 4 === 3 && value === 255).length;
const colorsOf = ({ data }: PixelImage) => new Set(Array.from({ length: data.length / 4 }, (_, i) => i * 4).filter((i) => data[i + 3] === 255).map((i) => ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0)));
/** Wo sich zwei Bilder unterscheiden. Mit etwas in der Hand ist die Leinwand größer, darum liegen sie unten in der Mitte aufeinander. */
const changedAt = (a: PixelImage, b: PixelImage) => {
  const [left, top] = [(a.width - b.width) / 2, a.height - b.height];
  const inB = (x: number, y: number, channel: number) => (x >= left && y >= top && x < left + b.width ? b.data[((y - top) * b.width + x - left) * 4 + channel] : 0);
  return Array.from({ length: a.data.length / 4 }, (_, i) => ({ x: i % a.width, y: Math.floor(i / a.width) })).filter(({ x, y }) => [0, 1, 2, 3].some((channel) => a.data[(y * a.width + x) * 4 + channel] !== inB(x, y, channel)));
};
const differing = (a: PixelImage, b: PixelImage) => changedAt(a, b).length;
const middle = (values: readonly number[]) => values.toSorted((a, b) => a - b)[values.length >> 1] ?? 0;
const first = (images: readonly PixelImage[]): PixelImage => images[0] ?? { width: 0, height: 0, data: new Uint8ClampedArray() };

describe("Symbole der neuen Dinge", () => {
  it("jedes hat ein volles Bild, und keines gleicht einem anderen", () => {
    expect(Object.keys(GOODS).toSorted()).toEqual(NEW.toSorted());
    for (const [id, [rows]] of Object.entries(GOODS)) {
      expect(rows.length, `${id}: Zeilen`).toBe(ICON_SIZE);
      for (const row of rows) expect(row.length, `${id}: „${row}“`).toBe(ICON_SIZE);
    }
    // Nur Rahmen und Herdwand sind beide eckig, alles andere erkennt man schon am Umriss.
    expect(new Set(NEW.map((id) => drawItem(material(id)).data.filter((_, i) => i % 4 === 3).join())).size).toBe(NEW.length - 1);
    expect(new Set(NEW.map((id) => text(drawItem(material(id))))).size).toBe(NEW.length);
  });

  it("keines trägt das Weiß der Gefahr", () => {
    for (const id of NEW) expect(colorsOf(drawItem(material(id))).has(DANGER), `${id}`).toBe(false);
  });

  it("Werkbank und Esse haben eines, auch ohne dass man sagt, was sie können", () => {
    for (const id of ["workbench", "forge"]) expect(drawThing(id), `${id}`).not.toBeNull();
    expect(drawThing("noch-unbekannt")).toBeNull();
    expect(drawThing("toString")).toBeNull();
  });
});

describe("Möbel", () => {
  it.each(FURNITURE)("%s passt in ein Feld, hat vier Fassungen und sieht nass anders aus", (tile) => {
    expect(isPiece(tile)).toBe(true);
    const all = Array.from({ length: TILE_VARIANTS }, (_, variant) => drawPiece(tile, false, variant));
    for (const { width, height } of all) expect([width, height]).toEqual([16, 16]);
    // Ein Schemel ist ein Schemel.
    expect(new Set(all.map(text)).size).toBe(tile === "stool" ? 1 : TILE_VARIANTS);
    expect(text(drawPiece(tile, true))).not.toBe(text(drawPiece(tile, false)));
  });

  it("was an der Wand hängt, gehört hinter Esse und Truhe, was steht, nicht", () => {
    const behind = [...FURNITURE, "lantern", "door"].filter((id) => art.isBackdrop!({ id, solid: false, climbable: false }));
    expect(behind).toEqual(["shelf", "hearth-wall", "display-case"]);
  });

  it("was steht, steht auf dem Boden", () => {
    for (const tile of ["stool", "pedestal"]) {
      const { width, height, data } = drawPiece(tile, false);
      expect(Array.from({ length: width }, (_, x) => data[((height - 1) * width + x) * 4 + 3]).filter(Boolean).length, `${tile}`).toBeGreaterThan(3);
    }
  });

  it("Regal und Herdwand laufen nebeneinander ohne Lücke weiter", () => {
    const edge = ({ width, data }: PixelImage, x: number) => Array.from({ length: 16 }, (_, y) => data[(y * width + x) * 4 + 3]).join();
    for (const tile of ["shelf", "hearth-wall"]) {
      for (let variant = 0; variant < TILE_VARIANTS; variant++) expect(edge(drawPiece(tile, false, variant), 15), `${tile}`).toBe(edge(drawPiece(tile, false, (variant + 1) % TILE_VARIANTS), 0));
    }
    expect(filled(drawPiece("hearth-wall", false))).toBe(256);
  });
});

describe("An der Figur", () => {
  const look: PlayerLook = { slot: 0, local: true };
  const bag: PlayerLook = { ...look, bag: "sea-bag" };
  const lit: PlayerLook = { ...look, wears: { light: "belt-lantern" } };
  const poses: readonly PlayerPose[] = ["idle", "run", "jump", "fall", "climb", "swim"];
  const headings: readonly SwimHeading[] = ["level", "up", "down"];

  it("Seesack und Gürtellaterne sieht man in jeder Haltung und in jedem Bild", () => {
    const sets = (of: PlayerLook) => [...poses.map((pose) => drawFigure(pose, of)), ...headings.map((heading) => drawSwimmer(heading, of)), ...headings.map((heading) => art.landscape?.drawSwimTurn?.(heading, of).frames ?? [])];
    const plain = sets(look);
    for (const worn of [bag, lit]) {
      sets(worn).forEach((frames, set) => {
        expect(frames.length).toBe(plain[set]?.length);
        frames.forEach((image, i) => expect(differing(image, plain[set]?.[i] ?? image), `Haltung ${set}, Bild ${i}`).toBeGreaterThan(worn === bag ? 24 : 12));
      });
    }
  });

  it("auch beim Ausweichen, Einstecken und Zuschlagen", () => {
    const attack = (weapon: string) => ({ kind: "attack", weapon, heavy: false, phase: "strike", aim: "level" }) as const;
    for (const action of [{ kind: "dodge" }, { kind: "hurt" }, ...["boat-hook", "salt-hammer", "harpoon"].map(attack)] as const) {
      const plain = art.drawPlayer("idle", { ...look, action });
      for (const [worn, least] of [[bag, 24], [lit, 12]] as const) art.drawPlayer("idle", { ...worn, action }).forEach((image, i) => expect(differing(image, plain[i] ?? image), `${action.kind}, Bild ${i}`).toBeGreaterThan(least));
    }
  });

  it("der Seesack ändert den Umriss, die Laterne leuchtet auch unter Wasser gleich hell", () => {
    expect(filled(first(drawFigure("idle", bag)))).toBeGreaterThan(filled(first(drawFigure("idle", look))) + 30);
    const hot = 0xfff3c8;
    for (const image of [first(drawFigure("idle", lit)), first(drawFigure("swim", lit)), first(drawSwimmer("level", lit))]) expect(colorsOf(image).has(hot)).toBe(true);
    expect(colorsOf(first(drawSwimmer("level", look))).has(hot)).toBe(false);
  });

  it("der Seesack sitzt auf dem Rücken und wird nass dunkler", () => {
    const [plain, dry, wet] = [look, bag, { ...bag, soaked: true }].map((each) => first(drawFigure("idle", each)));
    const added = plain && dry ? changedAt(dry, plain) : [];
    expect(middle(added.map(({ x }) => x))).toBeLessThan((plain?.width ?? 0) / 2 - 3);
    const bright = (image: PixelImage | undefined) => added.reduce((sum, { x, y }) => sum + (image?.data[(y * image.width + x) * 4 + 1] ?? 0), 0);
    expect(bright(wet)).toBeLessThan(bright(dry) * 0.9);
  });

  it("was es nicht gibt, sieht man nicht", () => {
    expect(text(first(drawFigure("idle", { ...look, bag: "satchel", wears: { light: "glowstone" } })))).toBe(text(first(drawFigure("idle", look))));
  });

  it("auch die große Figur in der Tasche trägt beides", () => {
    const all = [look, bag, lit, { ...bag, ...lit }].map((each) => text(first(drawSelf(each))));
    expect(new Set(all).size).toBe(4);
  });

  it("hält jedes neue Ding in der Hand, nur an der Leiter nicht", () => {
    for (const pose of ["idle", "run", "jump", "fall"] as const) {
      const all = [...NEW, "workbench", "forge"].map((holds) => text(first(drawFigure(pose, { ...look, holds }))));
      expect(new Set(all).size, `${pose}`).toBe(NEW.length + 2);
      // Vorwärts wie rückwärts vor dem Körper und auf Höhe der Hände, nicht über dem Kopf oder am Boden.
      for (const backward of [false, true]) {
        const plain = first(drawFigure(pose, { ...look, backward }));
        for (const holds of NEW) {
          const image = first(drawFigure(pose, { ...look, backward, holds }));
          const added = changedAt(image, plain);
          expect(added.length, `${holds}, ${pose}`).toBeGreaterThan(30);
          const [x, y] = [middle(added.map((spot) => spot.x)) - image.width / 2, image.height - middle(added.map((spot) => spot.y))];
          expect(x, `${holds}, ${pose}`).toBeGreaterThan(3);
          expect(y > 8 && y < 24, `${holds}, ${pose}: ${y} über dem Boden`).toBe(true);
        }
      }
    }
    const climbing = (holds?: string) => colorsOf(first(drawFigure("climb", { ...look, ...(holds && { holds }) })));
    expect(climbing("rope")).toEqual(climbing());
  });
});

describe("Verbessert und gut gelungen", () => {
  const look: PlayerLook = { slot: 0, local: true };

  it.each(CRAFTED)("%s zeigt beides am Symbol, in der Hand und groß in der Tasche", (holds) => {
    const views = [
      (piece?: PieceState) => drawItem(material(holds), piece),
      (piece?: PieceState) => first(drawFigure("run", { ...look, holds, ...(piece && { piece }) })),
      (piece?: PieceState) => first(drawSelf(look, { hand: holds, ...(piece && { pieces: { [holds]: piece } }) })),
    ];
    for (const view of views) {
      const all = PIECES.map(view);
      for (const [i, one] of all.entries()) for (const other of all.slice(i + 1)) expect(differing(one, other)).toBeGreaterThan(3);
      for (const image of all) expect(colorsOf(image).has(DANGER)).toBe(false);
    }
  });

  it("beides sieht man an Land in jedem Bild, auch neben zwei weiteren Ringen", () => {
    for (const holds of CRAFTED) {
      for (const pose of ["idle", "run", "jump", "fall"] as const) {
        const [plain = [], better = [], fine = [], twice = [], both = []] = [undefined, { upgrades: 1 }, { isFine: true }, { upgrades: 2, isFine: true }, { upgrades: 1, isFine: true }].map((piece) => drawFigure(pose, { ...look, holds, ...(piece && { piece }) }));
        for (const [name, [one, other]] of Object.entries({ Beschlag: [plain, better], Zeichen: [plain, fine], "zweiter Ring": [both, twice] })) {
          one?.forEach((image, i) => expect(differing(image, other?.[i] ?? image), `${name}, ${holds}, ${pose}, Bild ${i}`).toBeGreaterThan(3));
        }
      }
    }
  });

  it("einen ausgebauten Werkplatz erkennt man am Symbol und in der Hand", () => {
    for (const id of ["workbench", "forge"]) {
      expect(differing(drawItem(material(id)), drawItem(material(id), { upgrades: 1 })), `${id}`).toBeGreaterThan(3);
      expect(text(first(drawFigure("run", { ...look, holds: id })))).not.toBe(text(first(drawFigure("run", { ...look, holds: id, piece: { upgrades: 1 } }))));
    }
    expect(() => drawItem(material("constructor"), { upgrades: 1 })).not.toThrow();
  });

  it("der Umriss der Waffe bleibt, ein Stück ohne Besonderheit sieht aus wie bisher", () => {
    for (const id of CRAFTED) {
      const plain = drawItem(material(id));
      expect(text(drawItem(material(id), {}))).toBe(text(plain));
      expect(Math.abs(filled(drawItem(material(id), { upgrades: 1, isFine: true })) - filled(plain)), `${id}`).toBeLessThan(6);
    }
  });

  it("was auf dem Rücken steckt, trägt sein eigenes Zeichen und nicht das aus der Hand", () => {
    const fine = { upgrades: 1, isFine: true };
    const draw = (pieces: Readonly<Record<string, PieceState>>) => text(first(drawSelf(look, { hand: "boat-hook", back: ["harpoon"], pieces })));
    expect(new Set([draw({}), draw({ harpoon: fine }), draw({ "boat-hook": fine })]).size).toBe(3);
  });

  it("liegt so auch in der Welt, und die Hacke schwingt so", () => {
    const hook = material("boat-hook");
    expect(text(art.drawLoot!(hook, { upgrades: 1 }))).not.toBe(text(art.drawLoot!(hook)));
    const [plain, fine] = [art.drawTool!("pickaxe"), art.drawTool!("pickaxe", { isFine: true })];
    expect(plain).not.toBeNull();
    expect(plain && fine && differing(plain, fine)).toBeGreaterThan(3);
    expect(art.drawTool!("rope")).toBeNull();
    // Die Engine dreht das Bild um den Griff: links auf halber Höhe, ein Bildpunkt vom Rand. Darüber und darunter ist dort nichts.
    const column = Array.from({ length: plain?.height ?? 0 }, (_, y) => plain?.data[(y * (plain?.width ?? 0) + 1) * 4 + 3] ?? 0);
    const grip = column.flatMap((alpha, y) => (alpha > 0 ? [y] : []));
    expect(Math.abs(middle(grip) - (column.length - 1) / 2)).toBeLessThanOrEqual(1);
    expect(grip.length).toBeLessThan(6);
  });
});

describe("In der Welt", () => {
  it("Kalkspat am Boden und der Bauplan an der Wand haben ein eigenes Bild", () => {
    const spar = art.drawObject({ id: "a", kind: "pickup", x: 0, y: 0, contents: { item: "calcite", count: 1 } }, "default");
    const plan = art.drawObject({ id: "b", kind: "blueprint", look: "blueprint", x: 0, y: 0 }, "default");
    expect(spar && spar.width).toBeGreaterThan(ICON_SIZE);
    // Blauviolett wie die Ader, aus der er kommt.
    expect(spar && [...colorsOf(spar)].filter((color) => SPAR.includes(color)).length).toBeGreaterThan(2);
    expect(plan && filled(plan)).toBeGreaterThan(150);
    // Ein anderer Plan braucht ein eigenes Bild, sonst zeigte er das falsche Ding.
    expect(art.drawObject({ id: "b", kind: "blueprint", look: "noch-unbekannt", x: 0, y: 0 }, "default")).toBeNull();
  });
});
