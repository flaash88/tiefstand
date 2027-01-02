import caves from "../../../content/karten/kalkhoehlen.json";
import { joinSections } from "../../core/sections";
import { describe, expect, it } from "vitest";
import type { MapFile } from "../../contracts";
import { testGame } from "../../core/testGame";
import { loadContent } from "../../engine/content";
import { DRY_TIDE, POOL } from "./dry";
import { paintDryStyleProbe, paintStyleProbe, PROBE_HEIGHT, PROBE_WIDTH } from "./index";

const content = loadContent();
const map: MapFile = content.map;

describe.each([["nass", paintStyleProbe], ["trocken", paintDryStyleProbe]])("Stilprobe %s", (_, paint) => {
  const image = paint(map);

  it("füllt das ganze Bild deckend", () => {
    expect([image.width, image.height]).toEqual([PROBE_WIDTH, PROBE_HEIGHT]);
    expect(image.data.length).toBe(PROBE_WIDTH * PROBE_HEIGHT * 4);
    expect(image.data.every((value, index) => index % 4 !== 3 || value === 255)).toBe(true);
  });

  it("malt dieselbe Karte immer gleich", () => {
    expect(paint(map).data).toEqual(image.data);
  });

  it("meldet, wenn ein gezeigtes Objekt auf der Karte fehlt", () => {
    const objects = map.objects.filter(({ id }) => id !== "riffschleuse");
    expect(() => paint({ ...map, objects })).toThrow(/riffschleuse/);
  });
});

it("malt gebaute Planken anders als das feste Deck, nur sie lassen sich abbauen", () => {
  const withDeck = (id: string) => paintStyleProbe({ ...map, legend: { ...map.legend, "=": id } }).data;
  expect(withDeck("harbor-deck")).not.toEqual(withDeck("planks"));
});

describe("Trockene Stilprobe", () => {
  it("zeigt Meer und Restsee so, wie die Simulation sie hinterlässt", () => {
    // Ohne den unteren Abschnitt fehlt der Abfluss zum offenen Meer.
    const game = testGame({ ...content, map: joinSections([map, caves as MapFile], 0) });
    // Die trockene Stilprobe zeigt das Riff nach dem Leeren von Eddas Becken.
    const wheel = map.objects.find((o) => o.kind === "wheel");
    if (!wheel) throw new Error("Handrad fehlt");
    game.patchPlayer("a", { position: { x: wheel.x + 0.5, y: wheel.y + 1 } });
    game.press("a", { interact: true });
    game.run(wheel.seconds);
    expect(game.state().water.basins?.[0]?.stands).toBe("empty");
    game.patch({ progress: { ...game.state().progress, openedSluices: ["riffschleuse"] } });
    game.run(content.tuning.water.loweringSeconds + 1);

    const { surfaceY, pools } = game.state().water;
    expect(surfaceY).toBe(DRY_TIDE.surfaceY);
    const inView = pools.filter(({ cells }) => cells.some(({ x, y }) => x >= 22 && x < 62 && y < 26));
    expect(inView).toHaveLength(1);
    const cells = inView[0]?.cells ?? [];
    const [xs, ys] = [cells.map(({ x }) => x), cells.map(({ y }) => y)];
    expect({ left: Math.min(...xs), right: Math.max(...xs), top: inView[0]?.surfaceY, bottom: Math.max(...ys) }).toEqual(POOL);
  });
});
