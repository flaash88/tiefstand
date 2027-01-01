import { describe, expect, it } from "vitest";
import type { GameState, PlayerFocus, PlayerState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { loadContent } from "../engine/content";
import { restView, whyAwake } from "./sleep";
import { ownPlayer } from "./views";

const content = loadContent();

/** Im Bett steht die Figur bei x 54. Der Kern sagt, was E dort tut. */
function at(minuteOfDay: number, change: Partial<PlayerState> = {}, state: Partial<GameState> = {}, focused: Partial<PlayerFocus> = {}) {
  const session = createSoloSession(content, { seed: 1 });
  const player: PlayerState = { ...ownPlayer(session), position: { x: 53.5, y: 8 }, ...change };
  const now: GameState = { ...session.state, clock: { day: 1, minuteOfDay }, players: [player], ...state };
  const focus = { ...createSoloSession(content, { seed: 1, saved: now }).focusOf(player.id), ...focused };
  return restView({ content, state: now }, player, focus);
}

describe("Schlafen am Bett", () => {
  it("nimmt mit E, was als Nächstes kommt, und bietet die andere Zeit an", () => {
    expect(at(600)).toMatchObject({ at: { id: "bett" }, label: "Bis 18:30 schlafen", other: { until: "morning", label: "Bis 6:00 schlafen" } });
    expect(at(1300)).toMatchObject({ label: "Bis 6:00 schlafen", other: { until: "evening", label: "Bis 18:30 schlafen" } });
  });

  it("lässt rund um den Pegeldienst mit E nur ruhen", () => {
    expect(at(1150)).toMatchObject({ label: "Hinlegen", other: { until: "morning" } });
  });

  it("bietet nichts an, solange einen etwas jagt", () => {
    expect(at(1150, {}, {}, { isThreatened: true, sleepsUntil: null })).toMatchObject({ label: "Hinlegen", other: null });
  });

  it("lässt einen im Liegen umentscheiden, solange man noch wartet", () => {
    const lying = (seconds: number, until?: "morning") => ({ sleep: { in: "bett", isBed: true, seconds, ...(until && { until }) } });
    expect(at(1150, lying(0))).toMatchObject({ label: null, other: { until: "morning" } });
    expect(at(1300, lying(0))).toMatchObject({ label: null, other: { until: "evening" } });
    expect(at(1300, lying(0, "morning"))).toMatchObject({ other: { until: "evening" } });
    expect(at(1300, lying(0.5))).toBeNull();
  });
});

describe("Dösen am Rastplatz", () => {
  const outside = { position: { x: 67.5, y: 8 } };
  const placed: GameState["placed"] = [{ id: "rast", item: "rest-place", kind: "restPlace", x: 67, y: 7, isUpgraded: false }];

  it("lädt erst zum Ausruhen ein, dann zum Dösen", () => {
    expect(at(1300, outside, { placed })).toMatchObject({ at: { id: "rast" }, label: "Ausruhen", other: null });
    expect(at(1300, { ...outside, resting: "rast" }, { placed })).toMatchObject({ label: "Bis 6:00 dösen", other: null });
  });

  it("tritt zurück, wenn E gerade eine Truhe, einen Werkplatz oder eine Tür öffnet", () => {
    expect(at(1300, outside, { placed }, { nearbyStorage: { id: "truhe", isAimed: false } })).toBeNull();
    expect(at(1300, outside, { placed }, { nearbyStation: { id: "bank", isAimed: false } })).toBeNull();
    expect(at(1300, outside, { placed }, { nearbyTile: { x: 68, y: 7, tile: "door", isAimed: false } })).toBeNull();
  });

  it("sagt am Tag im Sitzen nichts, da geht es nicht", () => {
    expect(at(600, { ...outside, resting: "rast" }, { placed })).toBeNull();
  });

  it("schweigt, wo es nichts gibt", () => {
    expect(at(600, outside)).toBeNull();
  });
});

describe("Warum es gerade nicht geht", () => {
  const { state } = createSoloSession(content, { seed: 1 });
  it("nennt den Grund", () => {
    const sinking = { ...state, water: { ...state.water, lowering: { sluice: "riffschleuse", fromY: 11, toY: 31, elapsedSeconds: 1, durationSeconds: 9 } } };
    const reasons = [whyAwake({ state }, { isThreatened: true }), whyAwake({ state: sinking }, {}), whyAwake({ state }, {})];
    expect(new Set(reasons).size).toBe(3);
  });
});
