import { describe, expect, it } from "vitest";
import type { AttackAction, FighterAction, WeaponDef } from "../../contracts";
import { ROOM } from "../practice/practiceRoom";
import { bodyShift, heldPose } from "./heldPose";

const weapon = (id: string) => {
  const found = ROOM.items.find((item) => item.id === id);
  if (found?.kind !== "weapon") throw new Error(`${id} fehlt`);
  return found;
};
const bucket = ROOM.items.find((item) => item.kind === "gadget");
const attack = (def: WeaponDef, phase: AttackAction["phase"], elapsedSeconds: number, change: Partial<AttackAction> = {}): AttackAction => ({
  kind: "attack", weapon: def.id, phase, heavy: false, aim: { x: 1, y: 0 }, struck: [], elapsedSeconds, ...change,
});

describe("Haltung der Waffe", () => {
  it("der Haken wird zurückgezogen und stößt dann weit vor, in die gezielte Richtung", () => {
    const hook = weapon("boat-hook");
    expect(heldPose(hook, attack(hook, "windup", 0.12))?.push).toBeLessThan(-3);
    expect(heldPose(hook, attack(hook, "strike", 0.05))?.push).toBeGreaterThan(8);
    expect(heldPose(hook, attack(hook, "strike", 0.05, { aim: { x: 0, y: -1 } }))?.angle).toBeCloseTo(-Math.PI / 2);
    // Nach links gespiegelt: dieselbe Haltung.
    expect(heldPose(hook, attack(hook, "strike", 0.05, { aim: { x: -1, y: 0 } }))?.angle).toBeCloseTo(0);
  });

  it("der Hammer geht hinter den Kopf und kommt vorn herunter, schwer bis auf den Boden", () => {
    const hammer = weapon("salt-hammer");
    const up = heldPose(hammer, attack(hammer, "windup", 0.35))?.angle ?? 0;
    const down = heldPose(hammer, attack(hammer, "strike", 0.1))?.angle ?? 0;
    expect(up).toBeLessThan(-Math.PI / 2);
    expect(down).toBeGreaterThan(0);
    expect(heldPose(hammer, attack(hammer, "strike", 0.15, { heavy: true }))?.angle).toBeGreaterThan(down);
  });

  it("die Harpune ist weg, solange sie fliegt", () => {
    const harpoon = weapon("harpoon");
    expect(heldPose(harpoon, attack(harpoon, "windup", 0.1))).not.toBeNull();
    expect(heldPose(harpoon, attack(harpoon, "strike", 0.1))).toBeNull();
  });

  it("nichts springt: Von einem Bild zum nächsten dreht sich keine Waffe zu weit", () => {
    for (const id of ["boat-hook", "salt-hammer"]) {
      const def = weapon(id);
      for (const heavy of [false, true]) {
        const phases = def[heavy ? "heavy" : "light"];
        if (phases.kind !== "strike") throw new Error("Kein Schlag");
        const poses = [
          ...Array.from({ length: Math.round(phases.windupSeconds * 60) }, (_, i) => heldPose(def, attack(def, "windup", i / 60))),
          ...Array.from({ length: Math.round(phases.activeSeconds * 60) }, (_, i) => heldPose(def, attack(def, "strike", i / 60, { heavy }))),
          ...Array.from({ length: Math.round(phases.recoverSeconds * 60) }, (_, i) => heldPose(def, attack(def, "recover", i / 60, { heavy }))),
          heldPose(def, null),
        ];
        poses.slice(1).forEach((pose, i) => {
          const jump = Math.abs((pose?.angle ?? 0) - (poses[i]?.angle ?? 0));
          expect(jump, `${id} ${heavy ? "schwer" : "leicht"}, Bild ${i}`).toBeLessThan(1.3);
        });
      }
    }
  });

  it("der Eimer schwingt nach hinten und nach vorn", () => {
    if (bucket?.kind !== "gadget") throw new Error("Eimer fehlt");
    const pour = (phase: "windup" | "recover", elapsedSeconds: number): FighterAction => ({ kind: "pour", gadget: "bucket", phase, aim: { x: 1, y: 0 }, elapsedSeconds });
    expect(heldPose(bucket, pour("windup", 0.25))?.push).toBeLessThan(0);
    expect(heldPose(bucket, pour("recover", 0.02))?.push).toBeGreaterThan(0);
  });
});

describe("Körper", () => {
  it("lehnt sich beim Ausholen zurück und geht beim Schlag mit", () => {
    const hammer = weapon("salt-hammer");
    expect(bodyShift(hammer, attack(hammer, "windup", 0.3))).toBeLessThan(0);
    expect(bodyShift(hammer, attack(hammer, "strike", 0.05))).toBeGreaterThan(0);
    expect(bodyShift(hammer, null)).toBe(0);
  });
});
