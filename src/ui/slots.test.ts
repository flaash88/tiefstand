import { describe, expect, it } from "vitest";
import type { SaveSlot, SaveSlotId } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { firstFree, neighbour, playTime, sameSlots } from "./slots";

const slot = (id: SaveSlotId, savedAt: string | null): SaveSlot => ({
  id,
  summary: savedAt === null ? null : { savedAt, openedSluices: 0, day: 1, playSeconds: 0, picture: null },
});

describe("Spielstände am Startbildschirm", () => {
  it("nennt die Spielzeit in Stunden und Minuten und rundet ab", () => {
    expect(playTime(59.9, texts.start)).toBe(texts.start.fresh);
    expect(playTime(60, texts.start)).toBe("1 Min.");
    expect(playTime(3599, texts.start)).toBe("59 Min.");
    expect(playTime(3600, texts.start)).toBe("1 Std. 0 Min.");
    expect(playTime(4351, texts.start)).toBe("1 Std. 12 Min.");
    expect(playTime(100 * 3600, texts.start)).toBe("100 Std. 0 Min.");
  });

  it("beginnt ein neues Spiel auf dem ersten freien Platz", () => {
    expect(firstFree([slot(1, "a"), slot(2, null), slot(3, null)])).toBe(2);
    expect(firstFree([slot(1, "a"), slot(2, "b"), slot(3, "c")])).toBeNull();
  });

  it("geht mit den Pfeiltasten von Platz zu Platz und bleibt an den Enden stehen", () => {
    const slots = [slot(1, "a"), slot(2, null), slot(3, null)];
    expect(neighbour(slots, 1, 1)).toBe(2);
    expect(neighbour(slots, 1, -1)).toBe(1);
    expect(neighbour(slots, 3, 1)).toBe(3);
  });

  it("merkt, wenn in einem anderen Reiter gespielt oder gelöscht wurde", () => {
    const slots = [slot(1, "a"), slot(2, null), slot(3, null)];
    expect(sameSlots(slots, [slot(1, "a"), slot(2, null), slot(3, null)])).toBe(true);
    expect(sameSlots(slots, [slot(1, "b"), slot(2, null), slot(3, null)])).toBe(false);
    expect(sameSlots(slots, [slot(1, null), slot(2, null), slot(3, null)])).toBe(false);
    expect(sameSlots([], slots)).toBe(false);
  });

  it("zeigt im Satz, wie viele Schleusen offen sind", () => {
    expect(texts.start.sluices).toContain("{open}");
  });
});
