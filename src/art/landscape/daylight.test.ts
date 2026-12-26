import { describe, expect, it } from "vitest";
import { daylightAt } from "./daylight";

const at = (hour: number, minute = 0) => daylightAt(hour * 60 + minute);
const DAY = 24 * 60;

describe("Tageszeiten", () => {
  it("um 23 Uhr scheint keine Sonne, mittags nur sie", () => {
    expect(at(23)).toEqual({ night: 1, dawn: 0, dusk: 0, sun: 0 });
    expect(at(12)).toEqual({ night: 0, dawn: 0, dusk: 0, sun: 1 });
  });

  it("zum Pegeldienst um 19 Uhr steht das Abendlicht in voller Kraft", () => {
    expect(at(19)).toEqual({ night: 0, dawn: 0, dusk: 1, sun: 1 });
  });

  it("am frühen Morgen liegt rosa Licht, die Sonne kommt danach", () => {
    expect(at(6)).toEqual({ night: 0, dawn: 1, dusk: 0, sun: 0 });
    expect(at(8, 30)).toEqual(at(12));
  });

  it("nichts springt, auch nicht um Mitternacht", () => {
    for (let minute = 0; minute < DAY; minute++) {
      const [now, next] = [daylightAt(minute), daylightAt((minute + 1) % DAY)];
      for (const key of ["night", "dawn", "dusk", "sun"] as const) expect(Math.abs(now[key] - next[key])).toBeLessThan(0.03);
    }
  });
});
