import { describe, expect, it } from "vitest";
import type { RadioMessage, Trigger } from "../contracts";
import { grab, hear, noiseAt, stationsOf, type Station } from "./tuning";

const stations: Station[] = [{ frequency: 1200, text: "Hier spricht die Uhr." }];
const scraps: Station[] = [{ frequency: 800, text: "zwei Eier und" }];
/** Wie viele Zeichen des Textes an ihrer Stelle stehen, im Mittel über ein paar Augenblicke. */
const clarity = (frequency: number, { text }: Station) => {
  let hits = 0;
  for (let ms = 0; ms < 4000; ms += 100) {
    const line = hear(frequency, stations, scraps, ms);
    const from = Math.floor((line.length - text.length) / 2);
    hits += [...text].filter((sign, index) => sign !== " " && line[from + index] === sign).length;
  }
  return hits / (40 * text.replaceAll(" ", "").length);
};
const [station, scrap] = [stations[0]!, scraps[0]!];

describe("Drehen am Funkgerät", () => {
  it("wird klarer, je näher man dem Sender kommt", () => {
    const steps = [1230, 1218, 1210, 1200].map((frequency) => clarity(frequency, station));
    expect(steps).toEqual(steps.toSorted((a, b) => a - b));
    expect(steps[0]).toBeLessThan(0.1);
    expect(steps[3]).toBe(1);
  });

  it("lässt Fetzen nie ganz verstehen", () => {
    expect(clarity(800, scrap)).toBeGreaterThan(0.4);
    expect(clarity(800, scrap)).toBeLessThan(0.75);
  });

  it("rastet nahe am Sender ein, auch wenn man ein Stück darüber hinaus ist", () => {
    expect([1194, 1195, 1200, 1205, 1206].map((frequency) => grab(frequency, [1200], null))).toEqual([null, 1200, 1200, 1200, null]);
  });

  it("lässt los, wenn man von dort wegdreht, aber nur dort", () => {
    expect([1199, 1201].map((frequency) => grab(frequency, [900, 1200], 1200))).toEqual([null, null]);
    expect(grab(901, [900, 1200], 1200)).toBe(900);
  });

  it("bleibt nicht stumm, wenn die Anzeige schon stimmt", () => {
    expect([1199.6, 1200.4].map((frequency) => grab(frequency, [1200], 1200))).toEqual([1200, 1200]);
  });
});

describe("Rauschen zum Hören", () => {
  it("wird leiser, je näher ein Sender ist, und schweigt genau auf ihm", () => {
    const both = [900, 1200].map((frequency) => ({ frequency, text: "" }));
    expect(noiseAt(1050, both)).toBe(1);
    expect(noiseAt(1190, both)).toBeLessThan(noiseAt(1180, both));
    expect(noiseAt(1200, both)).toBe(0);
    expect(noiseAt(600, [])).toBe(1);
  });
});

describe("Sender aus den Funksprüchen", () => {
  const message = (id: string, on: Trigger): RadioMessage => ({ id, voice: "uhr", start: { on }, delaySeconds: 0, noise: 0, lines: [`${id} spricht.`] });

  it("jede Frequenz einmal, mit ihrem ersten Satz", () => {
    const messages = [
      message("eins", { on: "radioTuned", radio: "funk", frequency: 1200 }),
      message("zwei", { on: "radioTuned", radio: "funk", frequency: 1200 }),
      message("fremd", { on: "radioTuned", radio: "anderes", frequency: 900 }),
      message("abends", { on: "hour", hour: 19 }),
    ];
    expect(stationsOf(messages, "funk")).toEqual([{ frequency: 1200, text: "eins spricht." }]);
  });
});
