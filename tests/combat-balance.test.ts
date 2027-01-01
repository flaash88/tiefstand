import { describe, expect, it } from "vitest";
import type { AttackDef, SpeciesDef, WeaponDef } from "../src/contracts";
import { FRICTION } from "../src/core/stranded";
import { loadContent } from "../src/engine/content";
import { requireContent } from "./content-format";

const reef = loadContent();
const combat = reef.tuning.combat;
const bucket = reef.items.find(({ id }) => id === "bucket");
const soup = reef.items.find(({ id }) => id === "algae-soup");
if (!combat || bucket?.kind !== "gadget" || bucket.use.kind !== "pour" || soup?.kind !== "food") throw new Error("Kampfwerte für das Riff fehlen");
const tuning = combat;
const pour = bucket.use;
/** Die Rumpfplatte ist ein Schild. Sie soll niemanden besiegen und wird darum nicht verglichen. */
const weapons = reef.items.filter((item): item is WeaponDef => item.kind === "weapon" && item.id !== "hull-plate");
const species = reef.species ?? [];
const runSpeed = reef.tuning.player.runSpeed;
const profiles = [
  { name: "Grundwerte", upgraded: false, foodFactor: 1 },
  { name: "Algensuppe", upgraded: false, foodFactor: soup.boost?.damageFactor ?? 1 },
  { name: "Zweimal verbessert", upgraded: true, foodFactor: 1 },
  { name: "Verbessert mit Algensuppe", upgraded: true, foodFactor: soup.boost?.damageFactor ?? 1 },
  { name: "Verbessert mit Scharfem Krebs (ab Moor)", upgraded: true, foodFactor: 1.15 },
] as const;
type Profile = (typeof profiles)[number];
type Water = "none" | "carried" | "fetch";

const cycle = (attack: AttackDef) => attack.kind === "strike"
  ? attack.windupSeconds + attack.activeSeconds + attack.recoverSeconds
  : attack.cycleSeconds;

/** Zahlenprobe mit festem Gelände und sicheren Angriffen. Gegner-KI und Eingaben spielen erst K8 durch. */
function probe(weapon: WeaponDef, enemy: SpeciesDef, profile: Profile, water: Water) {
  const { light, heavy } = weapon;
  const ranged = light.kind === "shot";
  const attack = enemy.attack;
  const isCeiling = enemy.behavior === "cling";
  const isRolling = enemy.behavior === "roll" && water === "none";
  const isBack = enemy.weakness === "back";
  const flank = tuning.dodge.seconds;
  const charge = 5 / (attack.speed ?? enemy.speed); // Kurze Rinne mit Wand, die den Igel umwirft.
  const waitAtWall = attack.announceSeconds + charge;
  const rollPeriod = waitAtWall + attack.openSeconds + attack.pauseSeconds;
  const range = Math.min(light.reach, ranged ? 3.2 : 1.8);
  const regroup = 1 / runSpeed;
  const fallFromCeiling = Math.sqrt((2 * 2.2) / reef.tuning.player.gravity);

  // Bei der Krabbe erst den Kneifer ausspielen und herumrollen. Am Überhang erst zur Sichtlinie laufen
  // und die erste Spucke abwarten. Der Hammer braucht von dort noch die Kante zum Tiefschlag.
  const crabOpening = (enemy.sight - attack.reach) / enemy.speed + attack.announceSeconds + attack.attackSeconds + flank;
  // Der Anmarsch zur Sichtlinie zählt nicht als Kampf: Wie im Übungsraum läuft die Uhr ab der ersten Ankündigung.
  const walk = isCeiling ? 14 / runSpeed : 0;
  const ceilingOpening = walk + attack.announceSeconds + attack.attackSeconds;
  const rollOpening = ranged ? Math.max(0, waitAtWall - light.windupSeconds - range / light.speed + 0.01) : waitAtWall + flank;
  let time = isCeiling ? ceilingOpening : isBack ? crabOpening : rollOpening;
  if (isCeiling && !ranged) time += heavy.kind === "strike" && heavy.pulls ? regroup : 4 / runSpeed;
  if (isBack && ranged) time += (range - attack.reach) / runSpeed;
  if (water === "fetch") time += 2 * 12 / runSpeed + pour.fillSeconds;
  const wetUntil = water === "none" ? 0 : time + pour.windupSeconds + tuning.crust.wetSeconds;
  if (water !== "none") time += pour.windupSeconds + pour.recoverSeconds;

  let health = enemy.health;
  let crustHits = enemy.crustHits ?? 0;
  let brokenUntil = 0;
  let downUntil = isCeiling && water !== "none" ? time + tuning.downSeconds : 0;
  let steadyUntil = 0;
  for (let hits = 1; hits <= 30; hits++) {
    const crustOnAt = (at: number) => enemy.crustHits !== undefined && at >= wetUntil && at >= brokenUntil;
    const mustPull = isCeiling && water === "none" && hits === 1 && heavy.kind === "strike" && heavy.pulls;
    const shouldBreak = crustOnAt(time + heavy.windupSeconds) && heavy.kind === "strike" && heavy.breaksCrust;
    const move = mustPull || shouldBreak ? heavy : light;
    // Nach dem Liegen springt der Seestern zurück an die Decke, und wer schlagen will, muss jedes Mal hinterher.
    if (isCeiling && !ranged && downUntil > 0 && time + move.windupSeconds >= downUntil) time += fallFromCeiling;
    const ready = time + move.windupSeconds + (move.kind === "shot" ? range / move.speed : 0);
    let contact = ready;
    if (isRolling) {
      const turnTime = contact % rollPeriod;
      if (turnTime < waitAtWall && contact >= rollPeriod) contact += waitAtWall - turnTime;
    }
    const atWall = isRolling && contact % rollPeriod >= waitAtWall - 1e-8 && contact % rollPeriod < waitAtWall + attack.openSeconds;
    const weak = isBack || contact < downUntil || atWall;
    const crustOn = crustOnAt(contact);
    const closeFactor = move.kind === "shot" && move.close && range < move.close.within ? move.close.factor : 1;
    const upgrade = profile.upgraded ? tuning.upgradeFactor : 1;
    const damage = move.damage * closeFactor * upgrade * profile.foodFactor
      * (weak ? tuning.weakSpotFactor : 1) * (crustOn ? tuning.crust.damageFactor : 1);
    health = Math.max(0, Math.round(health - damage));
    if (health === 0) return { seconds: contact, fight: contact - walk, hits };

    if (crustOn && shouldBreak) {
      if (crustHits === 0) crustHits = enemy.crustHits ?? 0;
      if (--crustHits === 0) brokenUntil = contact + tuning.crust.brokenSeconds + (profile.upgraded ? 2 : 0);
    }
    if (move.kind === "strike" && (move.pulls || move.knocksDown) && contact >= steadyUntil) {
      downUntil = contact + tuning.downSeconds;
      steadyUntil = downUntil + tuning.steadySeconds;
    }
    const follow = move.kind === "strike" && !mustPull ? (move.knockback ** 2 / (2 * FRICTION)) / runSpeed : 0;
    const fasterReel = profile.upgraded && move.kind === "shot" ? 0.2 : 0;
    // Zweiter Ausbau: stärkerer Zug ersetzt nach dem Herunterholen einen Feldschritt.
    const closeGap = mustPull ? fallFromCeiling + (profile.upgraded ? 0 : regroup) : 0;
    time += contact - ready + cycle(move) - fasterReel + follow + closeGap;
  }
  throw new Error(`${weapon.id} gegen ${enemy.id}: nach 30 Treffern noch nicht fertig`);
}

const duels = profiles.flatMap((profile) => species.flatMap((enemy) => weapons.map((weapon) => ({
  profile: profile.name, enemy: enemy.id, weapon: weapon.id,
  ...probe(weapon, enemy, profile, "none"),
  withWater: enemy.crustHits !== undefined && !(weapon.heavy.kind === "strike" && weapon.heavy.breaksCrust)
    ? probe(weapon, enemy, profile, "carried") : undefined,
}))));

// Ausgabe auf Wunsch: VITE_TIEFSTAND_KAMPFPROBE=1 npm test -- tests/combat-balance.test.ts
if (import.meta.env.VITE_TIEFSTAND_KAMPFPROBE === "1") {
  console.warn(duels.map(({ profile, enemy, weapon, fight, hits }) => `${profile}\t${enemy}\t${weapon}\t${fight.toFixed(2)} s\t${hits}`).join("\n") + "\n");
}

describe("K7: Kampfprobe", () => {
  it("spielt vier Waffen gegen drei Gegner in jeder Ausrüstung durch", () => {
    expect(species).toHaveLength(3);
    expect(weapons.map(({ id }) => id).toSorted()).toEqual(["boat-hook", "harpoon", "oar-blade", "salt-hammer"]);
    for (const duel of duels) {
      const context = `${duel.profile}: ${duel.weapon} / ${duel.enemy}`;
      // Gegen eine intakte Kruste braucht eine ungeeignete Waffe Zeit. Mit dem Eimer im Gepäck bleibt sie brauchbar.
      const seconds = Math.min(duel.fight, duel.withWater?.fight ?? Infinity);
      requireContent(duel.fight >= 3 && seconds <= 7, `${context}: trocken ${duel.fight.toFixed(2)} s, beste Vorbereitung ${seconds.toFixed(2)} s`);
    }
    const winners = profiles.flatMap(({ name }) => species.map(({ id }) =>
      duels.filter(({ profile, enemy }) => profile === name && enemy === id).toSorted((a, b) => a.seconds - b.seconds)[0]?.weapon));
    // Beim reinen Angriff bleiben die drei bisherigen Waffen je einmal vorn.
    // Den Vorteil des Ruderblatts gegen einen angekündigten Angriff prüft k10-oar.test.ts mit Gegner-KI.
    expect(new Set(winners)).toEqual(new Set(["boat-hook", "harpoon", "salt-hammer"]));
  });

  it("gibt jeder Angriffswaffe schon im Riff einen eigenen Vorteil", () => {
    const basic = profiles[0];
    const crab = species.find(e => e.id === "salt-crab");
    if (!crab) throw new Error("Salzkrabbe fehlt");
    const fastest = (water: Water) => weapons.map(weapon => ({
      id: weapon.id, seconds: probe(weapon, crab, basic, water).seconds,
    })).toSorted((a, b) => a.seconds - b.seconds);
    for (const [water, winner] of [["none", "salt-hammer"], ["carried", "boat-hook"]] as const) {
      const [best, next] = fastest(water);
      expect(best?.id).toBe(winner);
      expect(best?.seconds).toBeLessThan(next?.seconds ?? 0);
    }
    // Freie Schussbahn über eine fünf Felder breite Lücke, keine Kante für den Nahkampf.
    expect(weapons.filter(w => Math.max(w.light.reach, w.heavy.reach) >= 5).map(w => w.id)).toEqual(["harpoon"]);
  });

  it("zählt auf Normal ohne Rüstung den Treffer, der die Figur umwirft", () => {
    const health = tuning.health;
    expect(health).toBe(100);
    expect(Object.fromEntries(species.map(e => [e.id, Math.ceil(health / e.attack.damage)]))).toEqual({
      "salt-crab": 9, "spitting-star": 10, "lime-urchin": 8,
    });
  });

  it("behält schnelle Waffen und halbiert den Schaden an intakter Kruste", () => {
    const hook = weapons.find(({ id }) => id === "boat-hook");
    const hammer = weapons.find(({ id }) => id === "salt-hammer");
    if (!hook || !hammer) throw new Error("Haken und Hammer fehlen");
    expect(cycle(hook.light)).toBeLessThanOrEqual(0.5);
    expect(cycle(hammer.heavy)).toBeLessThanOrEqual(1.3);
    expect(tuning.crust.damageFactor).toBe(0.5);
  });

  it("belohnt mitgebrachtes Wasser und spart mit dem Hammer den Hin- und Rückweg", () => {
    const hook = weapons.find(({ id }) => id === "boat-hook");
    const hammer = weapons.find(({ id }) => id === "salt-hammer");
    if (!hook || !hammer) throw new Error("Haken und Hammer fehlen");
    const crusted = species.filter(({ crustHits }) => crustHits !== undefined);
    expect(crusted).toHaveLength(2);
    for (const enemy of crusted) {
      const { hits } = probe(hook, enemy, profiles[0], "carried");
      expect(hits, `${enemy.id}: leichte Hakentreffer ohne Kruste`).toBeGreaterThanOrEqual(5);
      expect(hits).toBeLessThanOrEqual(6);
      for (const profile of profiles) {
        const carried = probe(hook, enemy, profile, "carried").seconds;
        const dry = probe(hammer, enemy, profile, "none").seconds;
        const fetch = probe(hook, enemy, profile, "fetch").seconds;
        if (import.meta.env.VITE_TIEFSTAND_KAMPFPROBE === "1") {
          console.warn(`${profile.name}\t${enemy.id}\tEimer ${carried.toFixed(2)} s, Hammer ${dry.toFixed(2)} s, Wasser holen ${fetch.toFixed(2)} s\n`);
        }
        const context = `${enemy.id}, ${profile.name}, Eimer ${carried.toFixed(2)} s, Hammer ${dry.toFixed(2)} s, Weg ${fetch.toFixed(2)} s`;
        requireContent(carried < dry && dry < fetch, context);
      }
    }
  });
});
