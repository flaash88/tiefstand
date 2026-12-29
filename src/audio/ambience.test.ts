import { describe, expect, it } from "vitest";
import { createAmbience, type Spot } from "./ambience";
import { CUES, mixAt } from "./lowering";
import { createRandom } from "./synth";

const MEADOW: Spot = { isSubmerged: false, isAtHarbor: false, isDriedUp: false, isDay: true, waves: 0.6, wind: 0.5, enclosed: 0, calm: 1, dripping: 0, since: Infinity };
const HARBOR: Spot = { ...MEADOW, isAtHarbor: true };

/** Wie oft was in fünf Minuten zu hören ist. */
function hear(spot: Spot, seconds = 300) {
  const ambience = createAmbience(createRandom(4));
  const heard: Record<string, number> = {};
  for (let time = 0; time < seconds; time += 0.1) for (const { sound } of ambience.advance(0.1, spot)) heard[sound] = (heard[sound] ?? 0) + 1;
  return heard;
}

describe("Orte", () => {
  it("den Hafen erkennt man mit geschlossenen Augen", () => {
    const harbor = hear(HARBOR);
    expect(Object.keys(harbor).toSorted()).toEqual(["creak", "gull", "lap", "rope"]);
    // Einzeln und nie im Takt, aber jede halbe Minute von jedem etwas. Nur die Möwe macht sich rar.
    for (const sound of ["creak", "rope", "lap"]) expect(harbor[sound]).toBeGreaterThan(10);
    expect(harbor["gull"]).toBeLessThan(9);
    expect(Object.keys(hear(MEADOW))).toEqual(["gull"]);
  });

  it("nachts schläft die Möwe, und ohne Meer gluckst nichts unter dem Steg", () => {
    expect(hear({ ...HARBOR, isDay: false })).not.toHaveProperty("gull");
    expect(hear({ ...HARBOR, waves: 0.05 })).not.toHaveProperty("lap");
  });

  it("im trockenen Riff knistert es und rieselt ab und zu", () => {
    const dry = hear({ ...MEADOW, isDriedUp: true, waves: 0 });
    expect(dry["tick"]).toBeGreaterThan(30);
    expect(dry["trickle"]).toBeLessThan(dry["tick"] ?? 0);
  });

  it("in Höhlen tropft es, nach dem Absenken überall und viel öfter", () => {
    const cave = hear({ ...MEADOW, enclosed: 1 });
    expect(Object.keys(cave)).toEqual(["drip"]);
    expect(hear({ ...MEADOW, dripping: 1 })["drip"]).toBeGreaterThan((cave["drip"] ?? 0) * 4);
  });

  it("unter Wasser ist nichts davon zu hören", () => {
    expect(hear({ ...HARBOR, isSubmerged: true, isDriedUp: true, enclosed: 1, dripping: 1 })).toEqual({});
  });

  it("in der Stille nach dem Absenken rührt sich nirgends etwas", () => {
    for (const since of [0, 2, 5, 8, 11]) {
      const { calm, dripping } = mixAt({ share: null, since });
      expect(hear({ ...HARBOR, isDriedUp: true, enclosed: 1, calm, dripping, since })).toEqual({});
    }
  });

  it("nach dem Absenken ruft zuerst nur die eine Möwe aus der Partitur", () => {
    const [call] = CUES.flatMap(({ at, sound }) => (sound === "gull" && "since" in at ? [at.since] : []));
    expect(call).toBeGreaterThan(0);
    for (let since = 0; since < (call ?? 0) + 15; since += 3) expect(hear({ ...HARBOR, since, ...mixAt({ share: null, since }) })).not.toHaveProperty("gull");
    expect(hear({ ...HARBOR, since: 90 })).toHaveProperty("gull");
  });
});
