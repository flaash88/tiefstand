import { describe, expect, it } from "vitest";
import type { PlayerState } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { createSoloSession } from "../core/soloSession";
import { loadWorld } from "../engine/content";
import { factsOf, hardnessOf, traitsOf } from "./facts";
import { ownPlayer } from "./views";

const content = loadWorld();
const start = ownPlayer(createSoloSession(content, { seed: 1 }));
const wielding = (melee: string): PlayerState => {
  if (!start.fighter) throw new Error("Ohne Kampfwerte gibt es nichts zu vergleichen.");
  return { ...start, inventory: { counts: { "boat-hook": 1, "salt-hammer": 1 } }, fighter: { ...start.fighter, equipment: { ...start.fighter.equipment, melee } } };
};
const armed = wielding("boat-hook");
const rowOf = (player: PlayerState, id: string, kind: string) => factsOf(content, player, id).rows.find((row) => row.kind === kind);

describe("Werte und Vergleich", () => {
  it("vergleicht mit der Waffe, die man führt", () => {
    expect(factsOf(content, armed, "salt-hammer").against).toBe("gegen Bootshaken");
    expect(factsOf(content, armed, "boat-hook").against).toBe("");
  });

  it("nennt bei Schaden und Reichweite Pfeil und Zahl", () => {
    expect(rowOf(armed, "salt-hammer", "damage")?.difference).toMatchObject({ text: expect.stringMatching(/^▲ \d/), isBetter: true });
    expect(rowOf(armed, "salt-hammer", "reach")?.difference).toMatchObject({ text: expect.stringMatching(/^▼ \d/), isBetter: false });
  });

  it("sagt beim Tempo ein Wort", () => {
    expect(rowOf(armed, "salt-hammer", "pace")?.difference).toEqual({ text: texts.facts.slower, isBetter: false });
    expect(rowOf(wielding("salt-hammer"), "boat-hook", "pace")?.difference).toEqual({ text: texts.facts.faster, isBetter: true });
  });

  it("zählt bei der Lufttasche den ganzen Vorrat, danach taucht man", () => {
    const base = content.tuning.air.baseSeconds;
    const row = rowOf(start, "air-pouch", "airSeconds");
    expect(row?.text).toMatch(/^\d+ s$/);
    expect(Number.parseInt(row?.text ?? "", 10)).toBeGreaterThan(base);
    expect(row?.difference?.isBetter).toBe(true);
  });

  it("nennt bei Kleidung Schutz und Wirkung mit Einheit", () => {
    const shown = (id: string) => factsOf(content, start, id).rows.map(({ kind, text }) => [kind, text]);
    expect(shown("sailcloth-cap")).toEqual([["protection", "2 %"], ["stormSightTiles", "3 Felder"]]);
    expect(shown("sailcloth-trousers")).toEqual([["protection", "3 %"], ["climbFactor", "×1,25"]]);
    expect(shown("sailcloth-boots")).toEqual([["protection", "1 %"], ["stealth", "25 %"]]);
  });

  it("schweigt zu Schutz, den es nicht gibt, und zeigt eine Nachkommastelle", () => {
    expect(factsOf(content, start, "belt-lantern").rows.map(({ kind }) => kind)).toEqual(["light"]);
    const hammer = factsOf(content, start, "salt-hammer", { upgrades: 1, isFine: true }, {});
    expect(hammer.rows.flatMap(({ kind, difference }) => (kind === "damage" ? [difference?.text] : []))[0]).toMatch(/^▲ \d+(,\d)?$/);
  });

  it("hält jeden Balken und jeden Strich im Rahmen und lässt keinen Text leer", () => {
    for (const { id } of content.items) {
      for (const { label, text, part, worn } of factsOf(content, armed, id).rows) {
        expect([id, label && text]).toEqual([id, text]);
        expect(part).toBeGreaterThanOrEqual(0);
        expect(Math.max(part, worn ?? 0)).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("Was keine Zahl hat", () => {
  it("steht in einem Satz, vorn groß", () => expect(traitsOf(content, "salt-hammer")).toMatch(/^\p{Lu}/u));
  it("gibt es nur bei Waffen", () => expect(traitsOf(content, "ladder")).toBe(""));
});

describe("Was die Hacke schafft", () => {
  it("trennt nach Härte und lässt nichts doppelt", () => {
    const all = hardnessOf(content, Infinity);
    const now = hardnessOf(content, 1);
    expect(all.tooHard).toEqual([]);
    expect(now.manages).toContain("limestone");
    expect([...now.manages, ...now.tooHard].toSorted()).toEqual(all.manages.toSorted());
  });
  it("nennt Bauteile nicht", () => expect(hardnessOf(content, Infinity).manages).not.toContain("ladder"));
});
