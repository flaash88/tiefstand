import { describe, expect, it } from "vitest";
import type { FighterState, GameCommand, GameContent, GameHandle, ItemDef, PlayerState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { items as gameItems } from "../../content/gegenstaende.json";
import { createHands } from "./hands";

const items = gameItems as unknown as readonly ItemDef[];
const base = testContent(testMap(["....", "####"], { x: 1, y: 0 }, 1));
const content: GameContent = { ...base, items: [...base.items.filter(({ id }) => !items.some((item) => item.id === id)), ...items] };
const { state } = createSoloSession(content, { seed: 1 });
const solo = state.players[0] as PlayerState;

const holding = (hand: FighterState["hand"], selectedPlaceable: string | null = null) => {
  const sent: GameCommand[] = [];
  const player: PlayerState = {
    ...solo,
    selectedPlaceable,
    inventory: { ...solo.inventory, counts: { "boat-hook": 1, harpoon: 1, ladder: 2 } },
    fighter: {
      health: 100, maxHealth: 100, equipment: { melee: "boat-hook", ranged: "harpoon", gadget: null }, hand, charges: {}, healing: null, boost: null,
      eatCooldownSeconds: 0, dodgeCooldownSeconds: 0, action: null,
    } as unknown as FighterState,
  };
  const game = { content, localPlayer: player.id, state: { ...state, players: [player] }, dispatch: (command: GameCommand) => sent.push(command) };
  return { hands: createHands(game as unknown as GameHandle), sent };
};

describe("Kleidung und Tauchzeug", () => {
  const coat: ItemDef = { id: "coat", kind: "clothing", slot: "chest", protectionPercent: 4, effect: {} };
  const closet: GameContent = { ...content, items: [...content.items, coat] };
  const wearing = (worn: PlayerState["worn"]) => {
    const sent: GameCommand[] = [];
    const player: PlayerState = { ...solo, inventory: { counts: { coat: 1, "air-pouch": 1 } }, ...(worn && { worn }) };
    const game = { content: closet, localPlayer: player.id, state: { ...state, players: [player] }, dispatch: (command: GameCommand) => sent.push(command) };
    return { hands: createHands(game as unknown as GameHandle), sent };
  };

  it("legt ab, was man trägt", () => {
    const { hands, sent } = wearing({ chest: "coat", air: "air-pouch" });
    expect([hands.isUsed("coat"), hands.isUsed("air-pouch")]).toEqual([true, true]);
    hands.use("coat");
    hands.use("air-pouch");
    expect(sent).toEqual([{ type: "takeOff", slot: "chest" }, { type: "takeOff", slot: "air" }]);
  });

  it("zieht an, was in der Tasche liegt", () => {
    const { hands, sent } = wearing({ chest: null, air: null });
    expect([hands.isUsed("coat"), hands.isUsed("air-pouch")]).toEqual([false, false]);
    hands.use("coat");
    hands.use("air-pouch");
    expect(sent).toEqual([{ type: "wear", item: "coat" }, { type: "wear", item: "air-pouch" }]);
  });
});

describe("Hände von der Schnellleiste aus", () => {
  it("behält die Waffe, wenn man ihre Zahl noch einmal drückt", () => {
    const { hands, sent } = holding("melee");
    expect(hands.take("boat-hook")).toBeNull();
    expect(sent).toEqual([]);
  });

  it("wechselt weiter zur anderen Waffe und mit dem Werkzeug zurück", () => {
    const { hands, sent } = holding("melee");
    hands.take("harpoon");
    expect(sent).toContainEqual({ type: "takeInHand", hand: "ranged" });
    sent.length = 0;
    hands.grip({ hand: "tool", placeable: null });
    expect(sent).toContainEqual({ type: "takeInHand", hand: "tool" });
  });

  it("legt ein Bauteil mit derselben Zahl weiter weg, und aus der Tasche auch die Waffe", () => {
    const part = holding("tool", "ladder");
    part.hands.take("ladder");
    expect(part.sent.length).toBeGreaterThan(0);
    const weapon = holding("melee");
    weapon.hands.use("boat-hook");
    expect(weapon.sent).toContainEqual({ type: "takeInHand", hand: "tool" });
  });
});
