import { describe, expect, it } from "vitest";
import type { SpeciesDef, StrandedState } from "../../contracts";
import { stranded, testCombat, testSpecies } from "../../core/testCombat";
import { frameAt, keyOf, likelyLooks, lookOf, stingAt } from "./strandedLook";

const calm = { isMoving: false, isClinging: false, sinceHit: Infinity, sinceBroken: Infinity };
const crab = (change: Partial<StrandedState> = {}) => stranded("crab", 0, 0, change);
const defOf = (id: string): SpeciesDef => testSpecies.find((def) => def.id === id) ?? testSpecies[0]!;

describe("Wie ein Gestrandeter aussieht", () => {
  it("zeigt Kruste, Haarrisse, Nässe und dass sie gleich wiederkommt", () => {
    expect(lookOf(crab(), calm)).toMatchObject({ crust: "whole", wet: false, hurt: false });
    expect(lookOf(crab({ crust: { hits: 1, brokenSeconds: 0 } }), calm).crust).toBe("cracked");
    expect(lookOf(crab({ crust: { hits: 1, brokenSeconds: 7 } }), calm).crust).toBe("none");
    expect(lookOf(crab({ crust: { hits: 1, brokenSeconds: 1 } }), calm).crust).toBe("fading");
    expect(lookOf(crab({ wetSeconds: 14 }), calm)).toMatchObject({ crust: "none", wet: true });
    expect(lookOf(crab({ wetSeconds: 1 }), calm)).toMatchObject({ crust: "fading", wet: true });
    expect(lookOf(stranded("star", 0, 0), calm).crust).toBe("none");
  });

  it("trägt sein Merkmal in jedem Zustand, auch gerettet, und jedes Merkmal hat eigene Bilder", () => {
    for (const change of [{}, { wetSeconds: 9 }, { isRescued: true }]) expect(lookOf(crab({ mark: "kerbe", ...change }), calm).mark).toBe("kerbe");
    expect(lookOf(crab(), calm)).not.toHaveProperty("mark");
    const [marked, plain] = [likelyLooks(defOf("crab"), "kerbe"), likelyLooks(defOf("crab"))].map((looks) => looks.map((look) => keyOf("crab", look)));
    expect(new Set([...(marked ?? []), ...(plain ?? [])]).size).toBe(2 * (plain ?? []).length);
    expect(marked).toContain(keyOf("crab", lookOf(crab({ mark: "kerbe" }), calm)));
  });

  it("beim Brechen sieht man erst die Risse im Stehen, dann fällt er", () => {
    const broken = crab({ crust: { hits: 1, brokenSeconds: 8 }, action: { phase: "down", elapsedSeconds: 0, target: null } });
    expect(lookOf(broken, { ...calm, sinceHit: 0, sinceBroken: 0 })).toMatchObject({ phase: "idle", crust: "cracked", hurt: false });
    expect(lookOf(broken, { ...calm, sinceHit: 0.12, sinceBroken: 0.12 })).toMatchObject({ phase: "down", crust: "none", hurt: true });
  });

  it("läuft nur, wenn er ruhig ist, und Gerettete sehen immer gleich aus", () => {
    expect(lookOf(crab(), { ...calm, isMoving: true }).moving).toBe(true);
    expect(lookOf(crab({ action: { phase: "open", elapsedSeconds: 0, target: null } }), { ...calm, isMoving: true }).moving).toBe(false);
    const saved = lookOf(crab({ isRescued: true, wetSeconds: 3 }), calm);
    expect(keyOf("crab", saved)).toBe(keyOf("crab", lookOf(crab({ isRescued: true }), calm)));
  });
});

describe("Welches Bild gerade dran ist", () => {
  const at = (phase: StrandedState["action"]["phase"], elapsedSeconds: number, way = 0, species = "crab") =>
    frameAt(lookOf(stranded(species, 0, 0, { action: { phase, elapsedSeconds, target: null } }), { ...calm, isMoving: way > 0 }), defOf(species), { action: { phase, elapsedSeconds, target: null }, way, seconds: 10 }, 8);

  it("Ankündigung, Angriff und Offenstehen laufen genau einmal durch", () => {
    expect(at("announce", 0)).toBe(0);
    expect(at("announce", 0.26)).toBe(4);
    expect(at("announce", 0.499)).toBe(7);
    expect(at("announce", 0.6)).toBe(7);
    expect(at("attack", 0.1)).toBe(4);
    expect(at("open", 0.69)).toBe(7);
  });

  it("ein Durchgang der Gehbilder ist ein Feld Weg, eine Umdrehung beim Rollen sind vier", () => {
    expect(at("idle", 0, 0.5)).toBe(4);
    expect(at("idle", 0, 1.13)).toBe(1);
    expect(at("attack", 1.5, 2, "urchin")).toBe(4);
  });

  it("geht er rückwärts, laufen die Gehbilder rückwärts", () => {
    const look = lookOf(crab(), { ...calm, isMoving: true });
    const frames = [0, -0.13, -0.26, -1].map((way) => frameAt(look, defOf("crab"), { action: { phase: "idle", elapsedSeconds: 0, target: null }, way, seconds: 0 }, 8));
    expect(frames).toEqual([0, 6, 5, 0]);
  });
});

describe("Nass angegriffen", () => {
  const wetAction = (phase: "announce" | "attack" | "open") => ({ phase, elapsedSeconds: 0, target: "a", wet: true }) as const;

  it("läuft die Ankündigung der Krabbe über die ganze längere Zeit", () => {
    const at = (elapsedSeconds: number) => {
      const actor = crab({ wetSeconds: 9, action: { ...wetAction("announce"), elapsedSeconds } });
      return frameAt(lookOf(actor, calm, "scuttle"), defOf("crab"), { action: actor.action, way: 0, seconds: 0 }, 8);
    };
    // Trocken wäre sie nach 0,5 Sekunden fertig, nass nach 0,8.
    expect([at(0), at(0.4), at(0.5), at(0.79)]).toEqual([0, 4, 5, 7]);
  });

  it("dreht sich der Igel beim Zustechen nicht, er bleibt aufgestellt stehen", () => {
    const actor = stranded("urchin", 0, 0, { wetSeconds: 9, action: wetAction("attack") });
    const look = lookOf(actor, calm, "roll");
    expect(look).toMatchObject({ phase: "announce", wet: true });
    for (const elapsedSeconds of [0, 0.1, 0.24]) {
      expect(frameAt(look, defOf("urchin"), { action: { ...actor.action, elapsedSeconds }, way: 0, seconds: 0 }, 8)).toBe(7);
    }
    expect(lookOf(stranded("urchin", 0, 0, { action: { ...wetAction("attack"), wet: false } }), calm, "roll").phase).toBe("attack");
    expect(lookOf(crab({ action: wetAction("attack") }), calm, "scuttle").phase).toBe("attack");
  });

  it("trocknet der Igel mitten in der Ansage, steht er weiter da wie einer, der gleich zusticht, und braucht dafür kein neues Bild", () => {
    const known = new Set(likelyLooks(defOf("urchin")).map((look) => keyOf("urchin", look)));
    for (const phase of ["announce", "attack"] as const) {
      const [wet, dry] = [0.5, 0].map((wetSeconds) => lookOf(stranded("urchin", 0, 0, { wetSeconds, action: wetAction(phase) }), calm, "roll"));
      expect(dry).toEqual(wet);
      expect(dry).toMatchObject({ phase: "announce", wet: true });
      expect(known).toContain(keyOf("urchin", dry!));
    }
    // Danach sieht man, dass er trocken ist. Die Krabbe kneift nass wie trocken, bei ihr zählt nur die Nässe.
    expect(lookOf(stranded("urchin", 0, 0, { action: wetAction("open") }), calm, "roll")).toMatchObject({ wet: false, crust: "whole" });
    expect(lookOf(crab({ action: wetAction("announce") }), calm, "scuttle").wet).toBe(false);
  });

  it("schnellen die Stacheln beim Zustechen in alle Richtungen heraus und gehen wieder zurück", () => {
    const at = (elapsedSeconds: number) => stingAt({ ...wetAction("attack"), elapsedSeconds }, defOf("urchin"));
    expect(at(0)).toBe(0);
    expect(at(0.1)).toBeGreaterThan(0.8);
    expect(at(0.2)).toBeLessThan(0.5);
    expect(stingAt(wetAction("announce"), defOf("urchin"))).toBeNull();
    expect(stingAt({ ...wetAction("attack"), wet: false }, defOf("urchin"))).toBeNull();
    expect(stingAt(wetAction("attack"), defOf("crab"))).toBeNull();
  });
});

describe("Vorher malen", () => {
  it("kennt jeden Zustand genau einmal, auch den ersten Treffer", () => {
    for (const def of testSpecies) {
      const keys = likelyLooks(def).map((look) => keyOf(def.id, look));
      expect(new Set(keys).size).toBe(keys.length);
      const first = stranded(def.id, 0, 0);
      for (const facts of [calm, { ...calm, sinceHit: 0 }, { ...calm, isMoving: true }]) {
        expect(keys).toContain(keyOf(def.id, lookOf(first, { ...facts, isClinging: def.behavior === "cling" })));
      }
    }
    expect(testCombat.crust.wetSeconds).toBeGreaterThan(2);
  });
});
