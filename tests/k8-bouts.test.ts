import { describe, expect, it } from "vitest";
import { IDLE_INPUT, type GameEventMap } from "../src/contracts";
import { createSoloSession } from "../src/core/soloSession";
import { isCrusted, strandedOf } from "../src/core/stranded";
import { loadWorld } from "../src/engine/content";
import { createBoutLog, HEARD } from "../src/engine/practice/boutLog";
import { createPractice, ROOM, withPracticeRoom } from "../src/engine/practice/practiceRoom";

const content = withPracticeRoom(loadWorld(), "?kampf");

function playBout(index: number) {
  const bout = ROOM.bouts[index];
  if (!bout) throw new Error(`Lage ${index + 1} fehlt im Übungsraum`);
  const practice = createPractice(content);
  const session = createSoloSession(content, { seed: 1, saved: practice.start(1), before: practice.before });
  const log = createBoutLog();
  for (const name of HEARD) session.events.on(name, (payload) => log.hear(name, payload, session.state.tick));
  practice.choose(index);
  session.step(IDLE_INPUT);
  log.begin(bout.id, bout.actors.length);
  const soaked = new Set<string>();
  const crustChanges: GameEventMap["crustChanged"]["change"][] = [];
  session.events.on("crustChanged", ({ change }) => crustChanges.push(change));
  const hits: { hit: GameEventMap["strandedHit"]; wet: boolean; life: number }[] = [];
  session.events.on("strandedSoaked", ({ actor }) => soaked.add(actor));
  session.events.on("strandedDried", ({ actor }) => soaked.delete(actor));
  session.events.on("strandedHit", (hit) => {
    const life = strandedOf(session.state).find(({ id }) => id === hit.actor)?.health ?? 0;
    hits.push({ hit, wet: soaked.has(hit.actor), life });
  });
  let starShot = false;
  session.events.on("attackSwung", ({ weapon }) => {
    if (weapon === "harpoon") starShot = true;
  });

  for (let tick = 0; tick < 2400 && !log.result; tick++) {
    const player = session.state.players[0];
    if (!player?.fighter) throw new Error("Die Übungsfigur fehlt");
    const { fighter, position } = player;
    const enemies = strandedOf(session.state).filter((actor) => actor.health > 0 && !actor.isRescued)
      .toSorted((a, b) => Math.abs(a.position.x - position.x) - Math.abs(b.position.x - position.x));
    const enemy = enemies[0];
    if (!enemy) break;
    const dx = enemy.position.x - position.x;
    const distance = Math.abs(dx);
    const above = position.y - enemy.position.y > 2.4;
    const hasBucket = fighter.equipment.gadget === "bucket" && (fighter.charges.bucket ?? 0) > 0;
    const hammer = fighter.equipment.melee === "salt-hammer";
    const shoot = above && fighter.equipment.ranged === "harpoon" && (bout.id !== "star" || !starShot);
    const hand = shoot ? "ranged" : "melee";
    const aim = { x: enemy.position.x, y: enemy.position.y - 0.35 };
    const attack = fighter.action?.kind === "attack" ? fighter.action : null;
    const heavy = (hammer && isCrusted(enemy)) || (bout.id === "star" && starShot && !shoot);
    const reach = shoot ? 7 : hammer ? 1.45 : 2.55;
    if (!fighter.action && fighter.hand !== hand) session.dispatch({ type: "takeInHand", hand });
    const pour = isCrusted(enemy) && hasBucket && distance < 2.8 && !above;
    const moveX = distance > reach - 0.2 && !pour ? Math.sign(dx) : 0;
    // Ein kurzer Klick lässt nach einem Schritt los. Halten zieht den Seestern herunter
    // oder bricht mit dem Hammer die Kruste.
    const mine = !pour && (attack?.phase === "windup" ? heavy && !attack.isReleased : !fighter.action && distance <= reach);
    session.step({
      ...IDLE_INPUT, moveX, aim,
      jump: above && !shoot && distance < 2 && tick % 40 < 2,
      build: !fighter.action && pour,
      mine,
    });
  }
  const result = log.result;
  if (!result) throw new Error(`Lage ${bout.id} kam zu keinem Ergebnis`);
  return { result, hits, crustChanges };
}

// Der Ergebniszähler des Spiels misst ab der ersten Ankündigung oder dem ersten Treffer.
// Die ersten fünf Lagen sind Einzelkämpfe. In der letzten zählt er bis zum dritten Sieg.
const drySeconds = { min: 4, max: 7 };
const wetSeconds = { min: 2.5, max: 7 };
const groupSeconds = { min: 8, max: 12 };

const wetBouts = ["crab-bucket", "urchin"];

describe("K8: Alle sechs Kämpfe im bestehenden Übungsraum", () => {
  it.each(ROOM.bouts.map((bout, index) => ({ bout, index })))("$bout.name", ({ bout, index }) => {
    const { result, hits } = playBout(index);
    if (import.meta.env.VITE_TIEFSTAND_KAMPFPROBE === "1") console.warn(bout.id, JSON.stringify(result));
    const duelSeconds = wetBouts.includes(bout.id) ? wetSeconds : drySeconds;
    const duration = bout.id === "all" ? groupSeconds : duelSeconds;
    expect(result.isWon).toBe(true);
    expect(result.bout).toBe(bout.id);
    expect(result.rescued).toBe(0);
    expect(result.seconds).toBeGreaterThanOrEqual(duration.min);
    expect(result.seconds).toBeLessThanOrEqual(duration.max);
    expect(result.used.map(({ item }) => item).toSorted()).toEqual(
      bout.id === "all" ? ["boat-hook", "bucket", "harpoon"] : bout.gear.toSorted(),
    );
    expect(hits.filter(({ hit }) => hit.isLast)).toHaveLength(bout.actors.length);
  });

  // Die Krabbe schaut die Figur auf der Flucht an, darum trifft die Probe sie von vorn. Von hinten reichen fünf bis sechs.
  it.each([
    { id: "crab-bucket", most: 7 },
    { id: "urchin", most: 6 },
  ])("$id braucht nass 5 bis $most leichte Hakentreffer", ({ id, most }) => {
    const { hits } = playBout(ROOM.bouts.findIndex((bout) => bout.id === id));
    const blows = hits.filter(({ hit }) => hit.damage > 0);
    expect(blows.every(({ hit, wet }) => wet && hit.weapon === "boat-hook" && !hit.heavy)).toBe(true);
    expect(blows.length).toBeGreaterThanOrEqual(5);
    expect(blows.length).toBeLessThanOrEqual(most);
  });

  it("lässt dem Seestern nach dem leichten Harpunentreffer genug Leben für den Haken", () => {
    const { hits } = playBout(ROOM.bouts.findIndex(({ id }) => id === "star"));
    const first = hits[0];
    expect(first?.hit.weapon).toBe("harpoon");
    expect(first?.hit.heavy).toBe(false);
    expect(first?.life).toBeGreaterThan(1);
    expect(hits.some(({ hit }) => hit.weapon === "boat-hook" && hit.heavy)).toBe(true);
  });

  it("knackt die Kruste trocken mit zwei schweren Hammerschlägen", () => {
    const { hits, crustChanges } = playBout(ROOM.bouts.findIndex(({ id }) => id === "crab-hammer"));
    expect(crustChanges).toEqual(["cracked", "broken"]);
    expect(hits.slice(0, 2).map(({ hit }) => hit)).toMatchObject([
      { weapon: "salt-hammer", heavy: true, crusted: true },
      { weapon: "salt-hammer", heavy: true, crusted: true },
    ]);
  });

  it("besiegt dieselbe Krabbe mit mitgebrachtem Wasser schneller als mit dem Hammer", () => {
    const wet = playBout(ROOM.bouts.findIndex(({ id }) => id === "crab-bucket")).result;
    const dry = playBout(ROOM.bouts.findIndex(({ id }) => id === "crab-hammer")).result;
    expect(wet.isWon && dry.isWon).toBe(true);
    expect(wet.seconds).toBeLessThan(dry.seconds);
  });
});
