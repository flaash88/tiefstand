import { describe, expect, it } from "vitest";
import { IDLE_INPUT, type GameEventMap } from "../src/contracts";
import { createSoloSession } from "../src/core/soloSession";
import { isCrusted, strandedOf } from "../src/core/stranded";
import { loadWorld } from "../src/engine/content";
import { createBoutLog, HEARD } from "../src/engine/practice/boutLog";
import { createPractice, ROOM, withPracticeRoom } from "../src/engine/practice/practiceRoom";

const content = withPracticeRoom(loadWorld(), "?kampf");

/** So lange vor dem Zuschlagen weicht aus, wer aufpasst. */
const LAST_MOMENT = 0.15;
/** Wer aufpasst, holt nicht mehr aus, sobald ein Tier schon so lange ankündigt. */
const WATCHFUL = 0.25;

/** true spielt die bisherige K17-Probe. "aimed" stellt die Antwort auf Krabbe und Seestern um. */
function playBout(index: number, dodges: boolean | "aimed" = false) {
  const aimed = dodges === "aimed";
  const bout = ROOM.bouts[index];
  if (!bout) throw new Error(`Lage ${index + 1} fehlt im Übungsraum`);
  const practice = createPractice(content);
  const session = createSoloSession(content, { seed: 1, saved: practice.start(1), before: practice.before });
  const log = createBoutLog();
  for (const name of HEARD) session.events.on(name, (payload) => log.hear(name, payload, session.state.tick));
  practice.choose(index);
  session.step(IDLE_INPUT);
  expect(session.state.players[0]?.fighter?.difficulty).toBe("normal");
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
  // Waagerechter Abstand beim Satz. Der Seestern hängt über der Figur.
  const closeDodges: string[] = [];
  session.events.on("playerDodged", () => {
    const x = session.state.players[0]?.position.x;
    if (x === undefined) return;
    for (const actor of strandedOf(session.state)) {
      if (Math.abs(actor.position.x - x) <= 1.5) closeDodges.push(actor.species);
    }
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
    const { phase, elapsedSeconds, wet } = enemy.action;
    const def = content.species?.find(({ id }) => id === enemy.species);
    const announced = def && phase === "announce" ? (wet ? { ...def.attack, ...def.wetAttack } : def.attack).announceSeconds : null;
    // Beim Kneifen keinen weiteren Schlag riskieren. Das Nachschwingen bindet die Figur.
    const holdBack = aimed && def?.behavior === "scuttle";
    const isWary = dodges && announced !== null && (holdBack || elapsedSeconds > WATCHFUL);
    // Dem rollenden Igel weicht man erst aus, wenn er da ist, und zwar an ihm vorbei.
    const isRolling = def?.behavior === "roll" && !wet;
    const lead = aimed ? 0.2 : LAST_MOMENT;
    const isDue = isRolling ? phase === "attack" && distance < 2.5 : announced !== null && announced - elapsedSeconds <= lead;
    // Beim Fallen ist kein Satz möglich. Auch kurz nach dem Abschuss ist noch Zeit, sobald die Füße aufsetzen.
    const grounded = player.pose === "idle" || player.pose === "run";
    const evades = aimed && above ? grounded && (isDue || phase === "attack") : dodges && isDue;
    // Ein kurzer Klick lässt nach einem Schritt los. Halten zieht den Seestern herunter
    // oder bricht mit dem Hammer die Kruste.
    const mine = !pour && (attack?.phase === "windup" ? heavy && !attack.isReleased : !fighter.action && distance <= reach && !isWary);
    session.step({
      ...IDLE_INPUT, moveX: evades && (isRolling || aimed) ? Math.sign(dx) : moveX, aim,
      dodge: evades,
      jump: above && !shoot && distance < 2 && tick % 40 < 2,
      build: !fighter.action && pour,
      mine,
    });
  }
  const result = log.result;
  if (!result) throw new Error(`Lage ${bout.id} kam zu keinem Ergebnis`);
  return { result, hits, crustChanges, closeDodges };
}

// Der Ergebniszähler des Spiels misst ab der ersten Ankündigung oder dem ersten Treffer.
// Die ersten fünf Lagen sind Einzelkämpfe. In der letzten zählt er bis zum dritten Sieg.
const drySeconds = { min: 4, max: 7 };
const wetSeconds = { min: 2.5, max: 7 };
const groupSeconds = { min: 8, max: 12 };

const wetBouts = ["crab-bucket", "urchin"];

describe("K8: Alle sechs Kämpfe im bestehenden Übungsraum", () => {
  it.each(ROOM.bouts.slice(0, 6).map((bout, index) => ({ bout, index })))("$bout.name", ({ bout, index }) => {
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

  // Wasser ist der schnellste Weg, aber nicht gefahrlos.
  it.each(["crab-bucket", "urchin"])("%s: Wer nur draufhaut, wird getroffen, wer ausweicht, nicht", (id) => {
    const index = ROOM.bouts.findIndex((bout) => bout.id === id);
    const [rash, careful] = [playBout(index), playBout(index, true)];
    if (import.meta.env.VITE_TIEFSTAND_KAMPFPROBE === "1") console.warn(id, "ausgewichen", JSON.stringify(careful.result));
    expect(rash.result.hits).toBeGreaterThanOrEqual(1);
    expect(careful.result).toMatchObject({ isWon: true, hits: 0 });
    expect(careful.result.seconds).toBeLessThanOrEqual(wetSeconds.max);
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
    // Auch wer jedem Kneifen ausweicht, ist mit Wasser schneller.
    const [wary, waryDry] = ["crab-bucket", "crab-hammer"].map((id) => playBout(ROOM.bouts.findIndex((bout) => bout.id === id), true).result.seconds);
    expect(wary).toBeLessThan(waryDry ?? 0);
  });
});

it("vergleicht Ausweichen und Durchhauen auf Normal in denselben sechs Lagen", () => {
  const pairs = ROOM.bouts.slice(0, 6).map(({ id }, index) => {
    const rash = playBout(index).result;
    const wary = playBout(index, true).result;
    if (import.meta.env.VITE_TIEFSTAND_KAMPFPROBE === "1") console.warn("Vergleich", id, rash.hits, wary.hits, rash.damage, wary.damage, rash.seconds, wary.seconds);
    expect([rash.isWon, wary.isWon]).toEqual([true, true]);
    expect(wary.damage).toBeLessThanOrEqual(rash.damage);
    return { rash, wary };
  });
  expect(pairs.filter(({ rash, wary }) => wary.hits < rash.hits).length).toBeGreaterThan(3);
  expect(pairs.reduce((sum, { rash, wary }) => sum + rash.damage - 2 * wary.damage, 0)).toBeGreaterThanOrEqual(0);
});

it("verwendet im Übungsraum genau die Kampfwerte, Ausrüstung und Tiere aus dem Riff", () => {
  const reef = loadWorld();
  expect(content.tuning.combat).toEqual(reef.tuning.combat);
  expect(content.items).toEqual(reef.items);
  expect(content.species).toEqual(reef.species);
  for (const bout of ROOM.bouts) {
    for (const item of bout.gear) expect(reef.items.some(def => def.id === item)).toBe(true);
    for (const actor of bout.actors) expect(reef.species?.some(def => def.id === actor.species)).toBe(true);
  }
});

describe("K22: Ausweichen aus der Nähe", () => {
  it.each(["crab-hook", "star"])("%s lässt auch ohne Schaden einen Sieg in sieben Sekunden zu", id => {
    const index = ROOM.bouts.findIndex(bout => bout.id === id);
    const { result, closeDodges } = playBout(index, "aimed");
    if (import.meta.env.VITE_TIEFSTAND_KAMPFPROBE === "1") console.warn(id, result.seconds, closeDodges);
    expect(result).toMatchObject({ isWon: true, hits: 0, damage: 0, rescued: 0 });
    expect(result.seconds).toBeLessThanOrEqual(drySeconds.max);
    expect(closeDodges).toContain(id === "star" ? "spitting-star" : "salt-crab");
  });
});
