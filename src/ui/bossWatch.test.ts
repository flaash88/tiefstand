import { describe, expect, it } from "vitest";
import type { BossFocus, BossState, GameState } from "../contracts";
import texts from "../../content/texte/oberflaeche.json";
import { createSoloSession } from "../core/soloSession";
import { loadContent } from "../engine/content";
import { bossContent, bossSpot, testBoss } from "../core/testBoss";
import { drawBossbar, SEGMENT } from "./bossbar";
import { createBossWatch, LEAVE_SECONDS, type BossView } from "./bossWatch";
import { DRAIN_SECONDS } from "./wounds";

const content = bossContent();
const { state: empty } = createSoloSession(content, { seed: 1 });
const maxHealth = testBoss.sections.map(({ health }) => health);

/** Der Boss und was die Oberfläche von ihm weiß, passend zueinander. */
function scene(change: Partial<BossState> = {}, seen: Partial<BossFocus> = {}): { state: GameState; focus: BossFocus } {
  const section = change.section ?? 0;
  const crust = testBoss.sections[section]?.crustHits === undefined ? null : { hits: 0, brokenSeconds: 0 };
  const boss: BossState = {
    id: bossSpot.id, boss: testBoss.id, mode: "fighting", section, health: maxHealth[section] ?? 0, position: { x: 38, y: 11 }, facing: "left", moving: 0,
    action: { phase: "idle", elapsedSeconds: 0 }, hunts: [], attacks: 0, pauseSeconds: 0, wetSeconds: 0, crust, pillars: [], bumps: 0, rocks: [], losses: 0, votes: {}, ...change,
  };
  const isCrusted = boss.crust !== null && boss.crust.brokenSeconds === 0 && boss.wetSeconds === 0;
  return {
    state: { ...empty, bosses: [boss] },
    focus: { id: boss.id, boss: boss.boss, mode: boss.mode, section, maxHealth, health: boss.health, isCrusted, votes: {}, losses: 0, ...seen },
  };
}

function watching() {
  const watch = createBossWatch(content);
  return (seconds: number, change?: Partial<BossState>, seen?: Partial<BossFocus>) => {
    const { state, focus } = scene(change, seen);
    return watch(focus, state, seconds);
  };
}

describe("Großer Balken", () => {
  it("steht nur im Kampf da und auch in der Ruhe dazwischen", () => {
    for (const mode of ["waiting", "yielded", "leading", "settled"] as const) expect(watching()(0, { mode })).toBeNull();
    for (const mode of ["fighting", "resting"] as const) expect(watching()(0, { mode })).not.toBeNull();
    expect(createBossWatch(content)(null, empty, 0)).toBeNull();
  });

  it("zeigt den laufenden Abschnitt und was ein Treffer eben gekostet hat", () => {
    const look = watching();
    look(0);
    const hit = look(2, { health: 90 });
    expect(hit).toMatchObject({ sections: 3, section: 0, share: 0.75, before: 1, secondsSinceHit: 0 });
    expect(look(2 + DRAIN_SECONDS, { health: 90 })?.secondsSinceHit).toBeCloseTo(DRAIN_SECONDS);
  });

  it("sieht nicht wie ein Treffer aus, wenn er zu zweit mehr Leben bekommt", () => {
    const look = watching();
    look(0);
    const doubled = look(1, { health: 192 }, { maxHealth: maxHealth.map((health) => health * 1.6) });
    expect(doubled).toMatchObject({ share: 1, before: 1, secondsSinceHit: Infinity });
  });

  it("nimmt der Kruste je schwerem Treffer ein Stück und weiß, ob Hammer oder Wasser sie gelöst hat", () => {
    const look = watching();
    look(0);
    expect(look(5, { crust: { hits: 1, brokenSeconds: 0 } })?.crust).toMatchObject({ left: 2, total: 3 });
    expect(look(6, { crust: { hits: 3, brokenSeconds: 8 } })?.crust).toMatchObject({ left: 0, change: { kind: "broken", seconds: 0 } });
    look(14);
    expect(look(20, { wetSeconds: 15 })?.crust).toMatchObject({ left: 0, change: { kind: "dissolved", seconds: 0 } });
  });

  it("hat keine Kruste, wo der Abschnitt keine hat", () => {
    expect(watching()(0, { section: 2 })?.crust).toBeNull();
  });

  it("beginnt den nächsten Abschnitt voll und ohne Treffer", () => {
    const look = watching();
    look(0, { health: 10 });
    expect(look(1, { mode: "resting", health: 0 })).toMatchObject({ share: 0, secondsSinceEnd: 0 });
    expect(look(6, { section: 1 })).toMatchObject({ section: 1, share: 1, before: 1, secondsSinceHit: Infinity, secondsSinceEnd: 5 });
  });

  it("geht nach dem Kampf langsam und bleibt dabei leer", () => {
    const look = watching();
    look(0, { section: 2, health: 5 });
    expect(look(1, { mode: "yielded", section: 2, health: 0 })).toMatchObject({ share: 0, isLeaving: true });
    expect(look(1 + LEAVE_SECONDS, { mode: "yielded", section: 2, health: 0 })).toBeNull();
    expect(look(9, { mode: "yielded", section: 2, health: 0 })).toBeNull();
  });

  it("behält beim Gehen, was zuletzt zu sehen war, und kommt mit einem zurück", () => {
    const watch = createBossWatch(content);
    const { state, focus } = scene({ health: 60 });
    watch(focus, state, 0);
    expect(watch(null, state, 1)).toMatchObject({ share: 0.5, isLeaving: true });
    expect(watch(focus, state, 1.2)).toMatchObject({ share: 0.5, isLeaving: false, secondsShown: 1.2 });
  });

  it("beginnt neu, wenn ein früherer Spielstand geladen wird", () => {
    const look = watching();
    look(50, { health: 30 });
    expect(look(10)).toMatchObject({ share: 1, secondsShown: 0, secondsSinceHit: Infinity });
  });

  it("kennt den Namen von jedem Boss im Spiel", () => {
    for (const { id } of loadContent().bosses ?? []) expect((texts.bosses as Readonly<Record<string, string>>)[id]).toMatch(/^\p{Lu}.{3,30}$/u);
  });
});

describe("Bild des großen Balkens", () => {
  const calm: BossView = { boss: "x", sections: 3, section: 0, share: 1, before: 1, crust: null, secondsSinceHit: Infinity, secondsSinceEnd: Infinity, secondsShown: 9, isLeaving: false };
  /** Wie viele rote Spalten er in der Mitte hat. */
  const reds = (view: Partial<BossView>) => {
    const { width, data } = drawBossbar({ ...calm, ...view });
    const row = 9;
    return Array.from({ length: width }, (_, x) => (row * width + x) * 4).filter((i) => (data[i] ?? 0) > 120 && (data[i] ?? 0) > 1.8 * (data[i + 2] ?? 0) && (data[i + 1] ?? 0) < 120 && data[i + 3] === 255).length;
  };

  it("wird von rechts nach links leer, Abschnitt für Abschnitt", () => {
    expect(reds({})).toBe(3 * SEGMENT);
    expect(reds({ share: 0.5, before: 0.5 })).toBe(2.5 * SEGMENT);
    expect(reds({ section: 1 })).toBe(2 * SEGMENT);
    expect(reds({ section: 2, share: 0, before: 0 })).toBe(0);
  });

  it("zeigt einem Lebenden immer noch einen Punkt", () => {
    expect(reds({ section: 2, share: 0.001, before: 0.001 })).toBe(1);
  });

  it("legt das Salz nur auf den laufenden Abschnitt", () => {
    const covered = reds({ crust: { left: 3, total: 3, change: null } });
    expect(covered).toBeGreaterThanOrEqual(2 * SEGMENT);
    expect(covered).toBeLessThan(2.3 * SEGMENT);
  });

  it("füllt sich beim Aufwachen von links und ist immer gleich groß", () => {
    expect(reds({ secondsShown: 0 })).toBe(0);
    expect(reds({ secondsShown: 0.4 })).toBeLessThan(3 * SEGMENT);
    const sizes = [calm, { ...calm, share: 0, before: 0, secondsSinceEnd: 0.2 }, { ...calm, section: 2 }].map((view) => drawBossbar(view)).map(({ width, height }) => `${width}x${height}`);
    expect(new Set(sizes).size).toBe(1);
  });
});
