import { describe, expect, it } from "vitest";
import { testContent, testMap } from "../core/testContent";
import { withDayLength } from "./dayLength";

const content = testContent(testMap(["..", "##"], { x: 0, y: 0 }));
const seconds = (search: string) => withDayLength(content, search).tuning.time.dayLengthSeconds;

describe("Tageslänge über die Adresse", () => {
  it("gilt in Minuten für 9, 12 und 15", () => {
    expect(["?tag=9", "?tag=12", "?tag=15", "?bildrate&tag=12"].map(seconds)).toEqual([540, 720, 900, 720]);
  });

  it("lässt sonst die Spielwerte gelten", () => {
    for (const search of ["", "?bildrate", "?tag", "?tag=", "?tag=0", "?tag=10", "?tag=-9", "?tag=zwölf"]) expect(withDayLength(content, search)).toBe(content);
  });

  it("lässt den ersten Abend nicht langsamer laufen", () => {
    const slow = { ...content, tuning: { ...content.tuning, time: { ...content.tuning.time, firstEvening: { until: 1110, seconds: 465 } } } };
    expect(withDayLength(slow, "?tag=9").tuning.time.firstEvening).toBeUndefined();
    expect(withDayLength(slow, "").tuning.time.firstEvening).toBeDefined();
  });

  it("ändert nur den Tag", () => {
    const { tuning, ...rest } = withDayLength(content, "?tag=15");
    expect({ ...rest, tuning: content.tuning }).toEqual(content);
    expect(tuning).toEqual({ ...content.tuning, time: { ...content.tuning.time, dayLengthSeconds: 900 } });
  });
});
