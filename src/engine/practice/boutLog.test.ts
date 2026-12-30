import { describe, expect, it } from "vitest";
import { STEP_SECONDS } from "../../contracts";
import { createBoutLog } from "./boutLog";

const at = { x: 0, y: 0 };
const crab = { actor: "k", species: "salt-crab", at };
const steps = (seconds: number) => Math.round(seconds / STEP_SECONDS);

function setup(actors = 1) {
  const log = createBoutLog();
  log.begin("crab-hook", actors);
  return log;
}

describe("Was ein Übungskampf misst", () => {
  it("zählt ab dem ersten Angriff bis zum letzten Gegner", () => {
    const log = setup(2);
    log.hear("attackSwung", { player: "solo", weapon: "boat-hook", heavy: false }, 10);
    expect(log.result).toBeNull();
    log.hear("strandedAnnounced", { ...crab, seconds: 0.5 }, 100);
    log.hear("strandedSettled", { ...crab, outcome: "defeated" }, 100 + steps(2));
    expect(log.result).toBeNull();
    log.hear("strandedSettled", { ...crab, outcome: "rescued" }, 100 + steps(5));
    expect(log.result).toMatchObject({ bout: "crab-hook", isWon: true, rescued: 1 });
    expect(log.result?.seconds).toBeCloseTo(5, 5);
  });

  it("merkt sich Treffer, Schaden, Waffen, Güsse und Essen", () => {
    const log = setup();
    log.hear("attackSwung", { player: "solo", weapon: "boat-hook", heavy: false }, 1);
    log.hear("attackSwung", { player: "solo", weapon: "boat-hook", heavy: true }, 2);
    log.hear("waterPoured", { player: "solo", gadget: "bucket", at, cells: [] }, 3);
    log.hear("foodEaten", { player: "solo", food: "algae-soup" }, 4);
    log.hear("playerHurt", { player: "solo", by: "salt-crab", damage: 12, health: 88, from: at }, 5);
    log.hear("strandedSettled", { ...crab, outcome: "defeated" }, 6);
    expect(log.result).toMatchObject({
      hits: 1,
      damage: 12,
      used: [
        { item: "boat-hook", count: 2, heavy: 1 },
        { item: "bucket", count: 1, heavy: 0 },
        { item: "algae-soup", count: 1, heavy: 0 },
      ],
    });
  });

  it("zählt eigene Treffer, Fehlschläge und den Schaden mit und ohne Kruste getrennt", () => {
    const log = setup();
    const hit = (damage: number, crusted: boolean) =>
      log.hear("strandedHit", { ...crab, player: "solo", weapon: "boat-hook", heavy: false, damage, crusted, weakSpot: false, isLast: false }, 1);
    hit(4, true);
    hit(4, true);
    hit(12, false);
    // Der Haken zieht nur: ein Treffer ohne Schaden.
    hit(0, false);
    log.hear("attackMissed", { player: "solo", weapon: "boat-hook", heavy: false }, 2);
    log.hear("strandedSettled", { ...crab, outcome: "defeated" }, 3);
    // Eine Harpune, die erst danach leer zurückkommt, zählt nicht mehr.
    log.hear("attackMissed", { player: "solo", weapon: "harpoon", heavy: false }, 4);
    expect(log.result).toMatchObject({ landed: 4, missed: 1, crustedDamage: 8, bareDamage: 12, hits: 0 });
    log.begin("star", 1);
    log.hear("strandedSettled", { ...crab, outcome: "defeated" }, 5);
    expect(log.result).toMatchObject({ landed: 0, missed: 0, crustedDamage: 0, bareDamage: 0 });
  });

  it("wer ohnmächtig wird, hat verloren, und danach zählt nichts mehr", () => {
    const log = setup();
    log.hear("strandedAnnounced", { ...crab, seconds: 0.5 }, 0);
    log.hear("playerBlackedOut", { player: "solo", cause: "health" }, steps(3));
    log.hear("strandedSettled", { ...crab, outcome: "defeated" }, steps(4));
    expect(log.result).toMatchObject({ isWon: false });
    expect(log.result?.seconds).toBeCloseTo(3, 5);
  });

  it("hält die vorige Zeit derselben Lage fest", () => {
    const log = setup();
    const win = (seconds: number) => {
      log.hear("strandedAnnounced", { ...crab, seconds: 0.5 }, 0);
      log.hear("strandedSettled", { ...crab, outcome: "defeated" }, steps(seconds));
    };
    win(4);
    log.begin("star", 1);
    win(9);
    expect(log.result?.before).toBeNull();
    log.begin("crab-hook", 1);
    expect(log.result).toBeNull();
    win(3);
    expect(log.result?.before).toBeCloseTo(4, 5);
  });
});
