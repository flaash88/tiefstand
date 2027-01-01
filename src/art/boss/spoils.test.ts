import { describe, expect, it } from "vitest";
import rewards from "../../../content/kalkruecken-belohnungen.json";
import type { FigureAction, PixelImage, PlayerLook, PlayerPose } from "../../contracts";
import { DANGER } from "../combat/beast";
import { drawItem } from "../icons";
import { art } from "../index";
import { drawSpoil, spoils } from "./spoils";
import { HULL_PLATE, OLD_CLAW } from "./trophies";

const ids = [...rewards.outcomes.flatMap(({ piece, device }) => [piece.item, device.id]), rewards.memento.id];
const alphaAt = ({ width, data }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
const colors = ({ data }: PixelImage) => Array.from({ length: data.length / 4 }, (_, i) => i * 4).filter((i) => (data[i + 3] ?? 0) > 0).map((i) => ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0));
const key = ({ data }: PixelImage) => data.join();
const draw = (look: Partial<PlayerLook>, pose: PlayerPose = "idle") => art.drawPlayer(pose, { slot: 0, local: true, ...look });
const act = (action: FigureAction, look: Partial<PlayerLook> = {}) => draw({ ...look, action });
const attack = (phase: "windup" | "strike" | "recover", heavy: boolean, aim: "up" | "level" = "level", caught = false): FigureAction => ({ kind: "attack", weapon: HULL_PLATE, heavy, phase, aim, caught });

describe("Belohnung als Ding", () => {
  it("alles aus der Belohnungsdatei hat ein eigenes Symbol und ein eigenes Bild in der Welt", () => {
    const spare = key(drawItem({ id: "?", kind: "material" }));
    const icons = ids.map((id) => key(drawItem({ id, kind: "material" })));
    expect(new Set([...icons, spare]).size).toBe(ids.length + 1);
    expect(new Set(ids.map((id) => key(art.drawLoot!({ id, kind: "material" })))).size).toBe(ids.length);
    for (const id of ids) expect(art.drawLoot!({ id, kind: "material" })).toEqual(drawSpoil(id));
  });

  it.each(ids)("%s steht auf der Unterkante, ist nicht abgeschnitten und trägt nicht das Weiß der Gefahr", (id) => {
    const image = drawSpoil(id)!;
    const row = (y: number) => Array.from({ length: image.width }, (_, x) => alphaAt(image, x, y)).filter((alpha) => alpha > 0).length;
    expect(row(image.height - 1)).toBeGreaterThan(0);
    expect(image.width).toBeLessThan(44);
    expect(image.height).toBeLessThan(38);
    expect(colors(image)).not.toContain(DANGER);
  });
});

describe("Kipptritt", () => {
  const steps = ([1, 2, 3] as const).map((fields) => ({ fields, drop: fields * 0.7, ...spoils.drawTiltStep(fields, fields * 0.7) }));

  it("kippt von flach bis ganz unten und kommt genau so zurück, wie er war", () => {
    for (const { tip, raise, hinge, fields } of steps) {
      const flat = raise.at(-1)!;
      // Flach reicht er über alle Felder, seine Oberseite liegt auf der Höhe der Angel.
      expect(alphaAt(flat, hinge.x + fields * 16 - 1, hinge.y + 1)).toBe(255);
      expect(new Set([...tip, flat].map(key)).size).toBeGreaterThan(5);
      expect(new Set([...tip, ...raise].map(({ width, height }) => `${width}x${height}`)).size).toBe(1);
    }
  });

  it("endet unten dort, wo die Rampe endet", () => {
    for (const { tip, hinge, end, drop } of steps) {
      expect(end.y).toBeCloseTo(drop * 16, -0.5);
      const down = tip.at(-1)!;
      const near = [-2, -1, 0, 1, 2].flatMap((dx) => [0, 1, 2, 3].map((dy) => alphaAt(down, hinge.x + end.x + dx, hinge.y + end.y + dy)));
      expect(Math.max(...near)).toBe(255);
    }
  });
});

describe("Wanderstein und Andenken", () => {
  it("der Stein ist in jedem Bild gleich groß und dreht sich trotzdem", () => {
    const { roll, call } = spoils.drawLureStone();
    const shapes = roll.map(({ data }) => data.filter((_, i) => i % 4 === 3).join());
    expect(new Set(shapes).size).toBe(1);
    expect(new Set(roll.map(key)).size).toBe(roll.length);
    for (const image of call) expect(colors(image)).not.toContain(DANGER);
  });

  it("das Andenken schwingt aus, bis es fast wieder hängt wie vorher", () => {
    const { still, ring } = spoils.drawMemento();
    const moved = (image: PixelImage) => image.data.filter((value, i) => value !== still.data[i]).length;
    expect(moved(ring[1]!)).toBeGreaterThan(moved(ring.at(-1)!) * 2);
  });
});

describe("Belohnung in der Hand", () => {
  it("die Platte sieht in jeder Haltung anders aus als leere Hände", () => {
    for (const pose of ["idle", "run", "jump", "fall", "climb"] as const) expect(key(draw({ holds: HULL_PLATE }, pose)[0]!)).not.toBe(key(draw({}, pose)[0]!));
  });

  it("schützt schwer nach vorn oder nach oben, und abgefangen sieht anders aus als ins Leere", () => {
    const first = (action: FigureAction) => key(act(action)[0]!);
    expect(new Set([first(attack("strike", false)), first(attack("strike", true)), first(attack("strike", true, "up"))]).size).toBe(3);
    expect(first(attack("recover", true, "level", true))).not.toBe(first(attack("recover", true)));
  });

  it("die Schere sitzt nur am Hammer", () => {
    const pair = (holds: string) => [draw({ holds }), draw({ holds, fitted: OLD_CLAW })].map(([image]) => key(image!));
    expect(new Set(pair("salt-hammer")).size).toBe(2);
    expect(new Set(pair("harpoon")).size).toBe(1);
    expect(new Set(pair("oar-blade")).size).toBe(1);
  });

  it("Geräte trägt sie im ersten Bild, danach sind die Hände leer, und beim Schieben laufen die Füße", () => {
    const placing = ["tilt-step", "lure-stone", "?"].map((gadget) => act({ kind: "place", gadget }));
    expect(new Set(placing.map(([image]) => key(image!))).size).toBe(3);
    expect(new Set(placing.map((images) => key(images[2]!))).size).toBe(1);
    expect(new Set(act({ kind: "push", moving: true }).map(key)).size).toBe(8);
  });
});
