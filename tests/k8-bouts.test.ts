import { describe, expect, it } from "vitest";
import { IDLE_INPUT } from "../src/contracts";
import { createSoloSession } from "../src/core/soloSession";
import { isCrusted, strandedOf } from "../src/core/stranded";
import { loadWorld } from "../src/engine/content";
import { createBoutLog, HEARD } from "../src/engine/practice/boutLog";
import { createPractice, ROOM, withPracticeRoom } from "../src/engine/practice/practiceRoom";
import { requireContent } from "./content-format";

const content = withPracticeRoom(loadWorld(), "?kampf");

describe("K8: Alle sechs Kämpfe im bestehenden Übungsraum", () => {
  it.each(ROOM.bouts.map((bout, index) => ({ bout, index })))("$bout.name", ({ bout, index }) => {
    const practice = createPractice(content);
    const session = createSoloSession(content, { seed: 1, saved: practice.start(1), before: practice.before });
    const log = createBoutLog();
    for (const name of HEARD) session.events.on(name, (payload) => log.hear(name, payload, session.state.tick));
    practice.choose(index);
    session.step(IDLE_INPUT);
    log.begin(bout.id, bout.actors.length);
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
    if (import.meta.env.VITE_TIEFSTAND_KAMPFPROBE === "1") console.warn(bout.id, JSON.stringify(result));
    expect(result?.isWon).toBe(true);
    expect(result?.bout).toBe(bout.id);
    expect(result?.used.map(({ item }) => item).toSorted()).toEqual(
      bout.id === "all" ? ["boat-hook", "bucket", "harpoon"] : bout.gear.toSorted(),
    );
    expect(result?.seconds).toBeLessThanOrEqual(7);
    if (bout.id === "crab-hook") requireContent((result?.seconds ?? 0) >= 3, "Der trockene Hakenkampf soll mindestens drei Sekunden dauern");
  });
});
