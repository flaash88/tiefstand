import { describe, expect, it } from "vitest";
import { TILE_SIZE, type MapFile, type MapObject, type PixelImage, type SceneryDef } from "../../contracts";
import { drawMapObject, isScenic } from "./objects";
import { basinScenery } from "./basin";
import { landscape } from "./index";

const wheel: MapObject = { id: "rad", kind: "wheel", x: 38, y: 10, basin: { x: 40, y: 11, width: 8, height: 5 }, seconds: 5 };
const map = { id: "woanders", objects: [wheel] } as unknown as MapFile;
const [wall, water, turning] = landscape.scenery(map) as [SceneryDef, SceneryDef, SceneryDef];
const alphaAt = ({ width, data }: PixelImage, x: number, y: number) => data[(y * width + x) * 4 + 3] ?? 0;
const brightness = ({ data }: PixelImage) => {
  let [sum, count] = [0, 0];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 255) [sum, count] = [sum + (data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0), count + 3];
  return sum / count;
};

describe("Handrad und Becken", () => {
  it("jedes Handrad bekommt Mauer, Wasser und Rad, auf jeder Karte", () => {
    expect(basinScenery(map)).toHaveLength(3);
    expect(basinScenery({ objects: [wheel, { ...wheel, id: "zwei" }] }).map(({ id }) => id)).toHaveLength(new Set(basinScenery({ objects: [wheel, { ...wheel, id: "zwei" }] }).map(({ id }) => id)).size);
    expect(basinScenery({ objects: [] })).toEqual([]);
    expect(isScenic(wheel)).toBe(true);
    expect(drawMapObject(wheel)).toBeNull();
  });

  it("die Mauer deckt das ganze Becken und reicht ringsum hinter den runden Fels", () => {
    const [image] = landscape.drawScenery(wall.id);
    if (!image) throw new Error("kein Bild");
    expect(wall.x).toBe(44);
    const top = wall.y * TILE_SIZE - image.height;
    expect(top).toBeLessThan(11 * TILE_SIZE);
    // Mehr als den Rand sieht man von ihr nicht über dem Ufer.
    expect(top).toBeGreaterThanOrEqual(11 * TILE_SIZE - 8);
    expect(wall.y * TILE_SIZE).toBeGreaterThanOrEqual(16 * TILE_SIZE + 5);
    expect(image.width).toBeGreaterThanOrEqual(8 * TILE_SIZE + 10);
    for (let y = 11 * TILE_SIZE - top; y < image.height; y++) for (let x = 0; x < image.width; x++) expect(alphaAt(image, x, y)).toBe(255);
  });

  it("die Oberkante des Wassers liegt bei vollem Becken auf der Oberfläche, und man sieht die Mauer dahinter", () => {
    const images = landscape.drawScenery(water.id);
    expect(water.basin).toEqual({ wheel: "rad", shows: "surface" });
    for (const image of images) {
      expect(water.y * TILE_SIZE - image.height).toBe(11 * TILE_SIZE);
      for (let y = 0; y < image.height; y += 3) for (let x = 0; x < image.width; x += 3) {
        expect(alphaAt(image, x, y)).toBeGreaterThan(110);
        expect(alphaAt(image, x, y)).toBeLessThan(255);
      }
    }
    expect(new Set(images.map(({ data }) => data.join())).size).toBe(images.length);
  });

  it("das Rad dreht sich in kleinen Schritten, ist klein und hebt sich vom Fuß bis zum Griff ab", () => {
    const images = landscape.drawScenery(turning.id);
    const [first] = images;
    if (!first) throw new Error("kein Bild");
    expect(turning).toMatchObject({ x: 38.5, y: 11, basin: { wheel: "rad", shows: "turn" } });
    // Bei fünf Sekunden sind das rund zehn Bilder in der Sekunde.
    expect(images.length).toBeGreaterThan(40);
    expect(first.height).toBeLessThanOrEqual(2 * TILE_SIZE);
    images.slice(1).forEach((image, i) => expect(image.data).not.toEqual(images[i]?.data));
    // Voll und leer steht der Griff an derselben Stelle: Das Rad sagt nicht, wie das Becken steht, das Wasser sagt es.
    expect(images.at(-1)?.data).toEqual(first.data);
    expect(brightness(first)).toBeGreaterThan(50);
  });

  it("gleiche Kennung, gleiche Bildpunkte", () => {
    for (const { id } of [wall, water, turning]) expect(landscape.drawScenery(id)[0]).toEqual(landscape.drawScenery(id)[0]);
  });
});
