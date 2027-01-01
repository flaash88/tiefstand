import { describe, expect, it } from "vitest";
import type { MapSign, Vec2 } from "../contracts";
import { createChartHand, type Deed } from "./chartHand";

const star: MapSign = { x: 50, y: 50, kind: "star", text: "Anlegen", by: "solo" };
const handOver = (...signs: readonly MapSign[]) => createChartHand((at) => signs.find((sign) => Math.hypot(sign.x - at.x, sign.y - at.y) < 8) ?? null);
type Hand = ReturnType<typeof handOver>;

/** Drückt, bewegt in Schritten und lässt los. Die Karte wandert mit, sobald sie an der Maus hängt. */
function pull(hand: Hand, from: Vec2, way: Vec2, { steps = 4, isMore = false } = {}): { readonly deed: Deed | null; readonly moved: Vec2 } {
  let moved = { x: 0, y: 0 };
  hand.press(from, from);
  for (let step = 1; step <= steps; step++) {
    const to = { x: from.x + (way.x * step) / steps, y: from.y + (way.y * step) / steps };
    moved = hand.drag(to, to) ?? moved;
  }
  return { deed: hand.release({ x: from.x + way.x, y: from.y + way.y }, isMore), moved };
}

describe("Die Maus auf der Karte", () => {
  it("setzt nichts, wenn man hundertmal kurz und lang zieht", () => {
    const hand = handOver();
    for (let i = 0; i < 100; i++) {
      const long = i % 2 === 0 ? 0.5 + (i % 9) * 0.5 : 6 + i * 4;
      const { deed, moved } = pull(hand, { x: i * 7, y: 300 - i }, { x: long * Math.cos(i), y: long * Math.sin(i) }, { steps: 1 + (i % 5) });
      expect(deed).toBeNull();
      expect(moved.x !== 0 || moved.y !== 0).toBe(long >= 5);
    }
  });

  it("setzt auch mit gewähltem Zeichen nichts, solange man zieht, und behält es", () => {
    const hand = handOver(star);
    hand.take("anchor");
    for (let i = 0; i < 100; i++) expect(pull(hand, { x: 50, y: 50 }, { x: 5 + i, y: -i }, { isMore: i % 3 === 0 }).deed).toBeNull();
    expect(hand.kind()).toBe("anchor");
    expect(hand.click({ x: 9, y: 9 }, false)).toEqual({ does: "set", kind: "anchor", at: { x: 9, y: 9 }, isMore: false });
  });

  it("zieht man weg und wieder zurück, war es kein Klick", () => {
    const hand = handOver();
    hand.take("cross");
    hand.press({ x: 10, y: 10 }, { x: 10, y: 10 });
    hand.drag({ x: 90, y: 10 }, { x: 90, y: 10 });
    hand.drag({ x: 10, y: 10 }, { x: 10, y: 10 });
    expect(hand.release({ x: 10, y: 10 }, false)).toBeNull();
  });

  it("setzt ein gewähltes Zeichen einmal, mit Umschalt immer wieder", () => {
    const hand = handOver();
    expect(hand.click({ x: 1, y: 1 }, false)).toBeNull();
    hand.take("bubble");
    expect(hand.click({ x: 1, y: 1 }, true)?.does).toBe("set");
    expect(hand.click({ x: 2, y: 1 }, false)?.does).toBe("set");
    expect(hand.click({ x: 3, y: 1 }, false)).toBeNull();
  });

  it("legt ein gewähltes Zeichen weg, ohne das unter der Maus zu löschen", () => {
    const hand = handOver(star);
    hand.take("cross");
    expect(hand.rightClick(star)).toBeNull();
    expect(hand.kind()).toBeNull();
    expect(hand.rightClick(star)).toEqual({ does: "remove", sign: star });
    hand.take("cross");
    hand.take("cross");
    expect(hand.kind()).toBeNull();
    hand.take("cross");
    expect(hand.putAway()).toBe(true);
    expect(hand.putAway()).toBe(false);
  });

  it("zieht ein gesetztes Zeichen mit, die Karte bleibt liegen", () => {
    const hand = handOver(star);
    expect(pull(hand, { x: 52, y: 50 }, { x: 30, y: -12 })).toEqual({ deed: { does: "move", sign: star, by: { x: 30, y: -12 } }, moved: { x: 0, y: 0 } });
    expect(pull(hand, { x: 52, y: 50 }, { x: 2, y: 0 }).deed).toEqual({ does: "name", sign: star });
  });

  it("legt ein gezogenes Zeichen mit Esc zurück", () => {
    const hand = handOver(star);
    hand.press(star, star);
    hand.drag({ x: 90, y: 90 }, { x: 90, y: 90 });
    expect(hand.carried()?.by).toEqual({ x: 40, y: 40 });
    expect(hand.putAway()).toBe(true);
    expect(hand.release({ x: 90, y: 90 }, false)).toBeNull();
  });

  it("weiß, was sie gerade tut", () => {
    const hand = handOver(star);
    expect(hand.doing(null)).toBe("free");
    expect(hand.doing({ x: 200, y: 50 })).toBe("free");
    expect(hand.doing(star)).toBe("sign");
    hand.press(star, star);
    hand.drag({ x: 80, y: 50 }, { x: 80, y: 50 });
    expect(hand.doing({ x: 80, y: 50 })).toBe("carry");
    hand.putAway();
    hand.take("warning");
    expect(hand.doing(star)).toBe("held");
    hand.press(star, star);
    hand.drag({ x: 80, y: 50 }, { x: 80, y: 50 });
    expect(hand.doing({ x: 80, y: 50 })).toBe("pan");
  });
});
