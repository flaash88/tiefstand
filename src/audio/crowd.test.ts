import { describe, expect, it } from "vitest";
import { createCrowd, rankOf } from "./crowd";
import type { SoundName } from "./sounds";

describe("Vieles zugleich", () => {
  it("gleiche Töne im selben Augenblick werden zu einem", () => {
    const crowd = createCrowd();
    expect(crowd.admit("break-stone", "world", 1, 0.4)).toEqual({ kind: "play", id: 0 });
    expect(crowd.admit("break-stone", "world", 1.02, 0.45)).toEqual({ kind: "skip" });
    expect(crowd.admit("break-coral", "world", 1.03, 0.2).kind).toBe("play");
    expect(crowd.admit("break-stone", "world", 1.2, 0.4).kind).toBe("play");
  });

  it("der eigene Schlag geht nicht in einem fernen unter, und ein Tropfen im Funk nicht in einem im Riff", () => {
    const crowd = createCrowd();
    crowd.admit("hit-stone", "world", 1, 0.08);
    expect(crowd.admit("hit-stone", "world", 1.03, 1).kind).toBe("play");
    crowd.admit("drip", "world", 2, 0.2);
    expect(crowd.admit("drip", "radio", 2, 0.2).kind).toBe("play");
  });

  it("ist es voll, macht zuerst die Umgebung Platz, dann der älteste eigene Ton", () => {
    const crowd = createCrowd();
    for (let index = 0; index < 11; index++) crowd.admit("hit-stone", "world", index, 1);
    const drip = crowd.admit("drip", "world", 11, 1);
    expect(drip).toEqual({ kind: "play", id: 11 });
    expect(crowd.admit("heart", "world", 12, 1)).toEqual({ kind: "play", id: 12, instead: 11 });
    expect(crowd.admit("creak", "world", 13, 1)).toEqual({ kind: "skip" });
    expect(crowd.admit("hit-stone", "world", 14, 1)).toEqual({ kind: "play", id: 13, instead: 0 });
  });

  it("die eigene Luft verdrängt niemand", () => {
    const crowd = createCrowd();
    for (let index = 0; index < 12; index++) crowd.admit("heart", "world", index, 1);
    expect(crowd.admit("hit-stone", "world", 20, 1)).toEqual({ kind: "skip" });
    crowd.ended(3);
    expect(crowd.admit("hit-stone", "world", 21, 1).kind).toBe("play");
  });

  it("kennt die Reihenfolge aus dem Spielbuch", () => {
    const ranks = (["warn-crab", "heart", "hurt", "hit-coral", "gate", "blow-shell", "snap-crab", "scuttle", "gull", "lap"] satisfies SoundName[]).map(rankOf);
    expect(ranks).toEqual(["warning", "life", "life", "own", "own", "own", "foe", "foe", "world", "world"]);
  });

  it("eine Warnung kommt immer durch, auch wenn alles voll ist", () => {
    for (const busy of ["heart", "blow-shell", "scuttle", "drip"] as const) {
      const crowd = createCrowd();
      for (let index = 0; index < 12; index++) crowd.admit(busy, "world", index, 1);
      expect(crowd.admit("warn-star", "world", 20, 0.2)).toEqual({ kind: "play", id: 12, instead: 0 });
      // Und was danach kommt, nimmt ihr den Platz nicht wieder weg.
      expect(crowd.admit("last", "world", 21, 1)).not.toMatchObject({ instead: 12 });
    }
  });

  it("Beine und Stacheln weichen dem eigenen Treffer", () => {
    const crowd = createCrowd();
    crowd.admit("scuttle", "world", 0, 1);
    for (let index = 1; index < 12; index++) crowd.admit("bite-hook", "world", index, 1);
    expect(crowd.admit("blow-soft", "world", 12, 1)).toEqual({ kind: "play", id: 12, instead: 0 });
    expect(crowd.admit("roll", "world", 13, 1)).toEqual({ kind: "skip" });
  });
});
