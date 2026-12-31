import { describe, expect, it } from "vitest";
import { STEP_SECONDS, type FighterAction, type GameEventMap, type GameEventName, type GameHandle, type GameState, type StrandedState } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { loadContent } from "../engine/content";
import { ROOM } from "../engine/practice/practiceRoom";
import { createFight, weaknessOf } from "./fight";
import type { SoundName } from "./sounds";

const real = loadContent();
/** Das Ruderblatt gibt es bis zu seinem Fundort nur im Übungsraum. */
const content = { ...real, items: [...real.items, ...ROOM.items.filter(({ id }) => id === "oar-blade" && !real.items.some((item) => item.id === id))] };
const session = createSoloSession(content, { seed: 1 });
const me = session.localPlayer;

const crab: StrandedState = {
  id: "krabbe",
  kind: "stranded",
  species: "salt-crab",
  position: { x: 34, y: 27 },
  velocity: { x: 0, y: 0 },
  facing: "left",
  home: { x: 34, y: 27 },
  health: 24,
  wetSeconds: 0,
  crust: { hits: 0, brokenSeconds: 0 },
  action: { phase: "announce", elapsedSeconds: 0, target: me },
};
const named = { actor: crab.id, species: crab.species, at: crab.position };
const hit = { ...named, player: me, weapon: "boat-hook", heavy: false, damage: 12, crusted: false, weakSpot: false, isLast: false };

function setup(actors: readonly StrandedState[] = [crab], change: { readonly action?: FighterAction | null; readonly health?: number; readonly refuses?: (name: SoundName, count: number) => boolean } = {}) {
  let state: GameState = {
    ...session.state,
    actors,
    players: session.state.players.map((player) => ({ ...player, position: { x: 30, y: 27 }, fighter: player.fighter && { ...player.fighter, action: change.action ?? null, health: change.health ?? player.fighter.health } })),
  };
  const handlers = new Map<string, (payload: never) => void>();
  const worldOf = (wall: string) => ({ isSolid: (x: number) => x >= 40, tileAt: (x: number) => (x >= 40 ? wall : "ladder") });
  let world = worldOf("coral");
  const game = {
    content,
    localPlayer: me,
    /** Wie im Spiel: Nach jeder Änderung am Gelände ist es eine neue Ansicht. */
    get world() {
      return world;
    },
    get state() {
      return state;
    },
    events: {
      on(name: string, handler: (payload: never) => void) {
        handlers.set(name, handler);
        return () => handlers.delete(name);
      },
    },
  } as unknown as GameHandle;
  const heard: { readonly name: SoundName; readonly gain: number; readonly atLeast: number; readonly delay: number; readonly tick: number; isCut: boolean }[] = [];
  const say = (name: SoundName, { gain = 1, atLeast = 0, delay = 0 }: { readonly gain?: number; readonly atLeast?: number; readonly delay?: number } = {}) => {
    if (change.refuses?.(name, heard.filter((other) => other.name === name).length)) return null;
    const entry = { name, gain, atLeast, delay, tick: state.tick, isCut: false };
    heard.push(entry);
    return { cut: () => void (entry.isCut = true) };
  };
  const fight = createFight(game, { at: (name, _place, placement) => say(name, placement), own: say });
  const emit = <K extends GameEventName>(name: K, payload: GameEventMap[K]) => handlers.get(name)?.(payload as never);
  const pass = (seconds: number, step: (state: GameState) => GameState = (same) => same, isSubmerged = false) => {
    for (let time = 0; time < seconds; time += STEP_SECONDS) {
      state = step({ ...state, tick: state.tick + 1 });
      fight.update(isSubmerged);
    }
  };
  const names = () => heard.map(({ name }) => name);
  const doing = (next: (elapsed: number) => FighterAction | null) => {
    let elapsed = 0;
    return (current: GameState): GameState => ({ ...current, players: current.players.map((player) => ({ ...player, fighter: player.fighter && { ...player.fighter, action: next((elapsed += STEP_SECONDS)) } })) });
  };
  const rebuild = (wall: string) => void (world = worldOf(wall));
  return { fight, heard, emit, pass, names, doing, handlers, rebuild };
}

describe("Kampf hören", () => {
  it.each([
    ["salt-crab", "warn-crab"],
    ["spitting-star", "warn-star"],
    ["lime-urchin", "warn-urchin"],
  ] as const)("%s kündigt sich mit eigenem Ton an, auch vom Bildrand hörbar", (species, sound) => {
    const { fight, heard, emit } = setup([{ ...crab, species }]);
    emit("strandedAnnounced", { ...named, species, seconds: 0.5 });
    expect(heard).toMatchObject([{ name: sound }]);
    expect(heard[0]?.atLeast).toBeGreaterThan(0.5);
    expect(fight.isWarned()).toBe(true);
  });

  it("meint der Angriff jemand anderen, warnt er leiser und nimmt niemandem den Platz", () => {
    const { fight, heard, emit } = setup([{ ...crab, action: { ...crab.action, target: "jemand" } }]);
    emit("strandedAnnounced", { ...named, seconds: 0.5 });
    expect(heard).toMatchObject([{ name: "warn-crab", atLeast: 0 }]);
    expect(fight.isWarned()).toBe(false);
  });

  it("wer umgeworfen wird, droht nicht weiter", () => {
    const { heard, emit } = setup();
    emit("strandedAnnounced", { ...named, seconds: 0.5 });
    emit("strandedDowned", { ...named });
    expect(heard).toMatchObject([{ name: "warn-crab", isCut: true }, { name: "topple" }]);
  });

  it("kommt der Angriff, klingt die Warnung aus und wird nicht abgeschnitten", () => {
    const { heard, emit } = setup();
    emit("strandedAnnounced", { ...named, seconds: 0.5 });
    emit("strandedAttacked", { ...named });
    emit("strandedDowned", { ...named });
    expect(heard).toMatchObject([{ name: "warn-crab", isCut: false }, { name: "snap-crab" }, { name: "topple" }]);
  });

  it.each([
    [{}, ["bite-hook", "blow-shell", "blow-soft"]],
    [{ species: "spitting-star" }, ["bite-hook", "blow-soft"]],
    [{ crusted: true, damage: 4 }, ["bite-hook", "blow-crust", "salt-dust"]],
    [{ weapon: "salt-hammer", weakSpot: true }, ["bite-hammer", "blow-shell", "blow-soft", "weak"]],
    [{ weapon: "harpoon", isLast: true }, ["bite-harpoon", "blow-shell", "blow-soft", "last"]],
    // Voll ausgeholt: ein eigener tiefer Schlag über allem.
    [{ heavy: true }, ["bite-hook", "blow-shell", "blow-soft", "heavy-blow"]],
    [{ heavy: true, crusted: true, damage: 4 }, ["bite-hook", "blow-crust", "salt-dust", "heavy-blow"]],
    // Ein Nasser wird nur mitgezogen.
    [{ damage: 0 }, ["bite-hook"]],
    [{ damage: 0, heavy: true }, ["bite-hook"]],
  ] as const)("ein Treffer sagt, womit und worauf: %o", (difference, expected) => {
    const { emit, names } = setup();
    emit("strandedHit", { ...hit, ...difference });
    expect(names()).toEqual(expected);
  });

  it("auf der Kruste ist die Waffe leiser", () => {
    const [free, crusted] = [false, true].map((isCrusted) => {
      const { emit, heard } = setup();
      emit("strandedHit", { ...hit, crusted: isCrusted });
      return heard[0]?.gain ?? 0;
    });
    expect(crusted).toBeLessThan((free ?? 0) * 0.4);
  });

  it("den letzten Treffer hört man, auch wenn er schon nicht mehr da ist", () => {
    const { emit, names } = setup([]);
    emit("strandedHit", { ...hit, isLast: true });
    emit("strandedSettled", { ...named, outcome: "defeated" });
    expect(names()).toEqual(["bite-hook", "blow-shell", "blow-soft", "last", "defeated"]);
  });

  it("Schlag in den Fels klingt nach Fels und nicht zusätzlich nach Fehlschlag", () => {
    const { emit, names } = setup();
    const swing = { player: me, weapon: "salt-hammer", heavy: false };
    emit("attackSwung", swing);
    emit("groundStruck", { ...swing, at: { x: 31, y: 27 }, tile: "coral" });
    emit("attackMissed", swing);
    emit("attackSwung", swing);
    emit("attackMissed", swing);
    expect(names()).toEqual(["swing-hammer", "bite-hammer", "hit-coral", "swing-hammer", "miss-hammer"]);
  });

  it("das Ruderblatt klingt nach Holz: leicht schwingt es, schwer stellt es sich quer, und ins Leere hebt es sie aus", () => {
    const { emit, names } = setup();
    const oar = { player: me, weapon: "oar-blade" };
    emit("attackWoundUp", oar);
    emit("attackSwung", { ...oar, heavy: false });
    emit("attackMissed", { ...oar, heavy: false });
    expect(names()).toEqual(["raise-oar", "swing-oar", "miss-oar"]);
    emit("attackSwung", { ...oar, heavy: true });
    emit("attackMissed", { ...oar, heavy: true });
    expect(names().slice(3)).toEqual(["guard-oar", "counter-oar", "miss-oar"]);
  });

  it("abgefangen kommt zuerst das Holz, einen Wimpernschlag später der Gegenschlag", () => {
    const { emit, heard, names } = setup();
    emit("attackCaught", { player: me, weapon: "oar-blade", by: crab.species, from: crab.position });
    emit("strandedHit", { ...hit, weapon: "oar-blade", heavy: true, damage: 18, isCounter: true });
    expect(names()).toEqual(["caught-oar", "counter-oar", "bite-oar", "blow-shell", "blow-soft", "heavy-blow"]);
    expect(heard[0]?.delay).toBe(0);
    for (const { delay } of heard.slice(2)) {
      expect(delay).toBeGreaterThan(0.05);
      expect(delay).toBeLessThan(0.1);
    }
  });

  it("wer sich hinter das Blatt stellt, spannt nichts an, es knarrt nur bei echten Schlägen", () => {
    const { pass, doing, names } = setup([]);
    pass(0.28, doing((elapsedSeconds) => ({ kind: "attack", weapon: "oar-blade", phase: "windup", heavy: false, isReleased: false, elapsedSeconds, aim: { x: 1, y: 0 }, struck: [] })));
    expect(names()).toEqual([]);
  });

  it("wer weiter hält, hört es einmal knarren, wer gleich loslässt, nicht", () => {
    const winding = (isReleased: boolean) => (elapsedSeconds: number): FighterAction => ({ kind: "attack", weapon: "salt-hammer", phase: "windup", heavy: false, isReleased, elapsedSeconds, aim: { x: 1, y: 0 }, struck: [] });
    const held = setup([]);
    held.pass(0.58, held.doing(winding(false)));
    expect(held.names()).toEqual(["strain"]);
    held.emit("attackWoundUp", { player: me, weapon: "salt-hammer" });
    held.pass(0.58, held.doing(winding(false)));
    expect(held.names()).toEqual(["strain", "raise-hammer", "strain"]);
    const quick = setup([]);
    quick.pass(0.58, quick.doing(winding(true)));
    expect(quick.names()).toEqual([]);
  });

  it("Beine und Stacheln hört man nur, solange sie sich bewegen, im Takt und nur in der Nähe", () => {
    const walking: StrandedState = { ...crab, action: { phase: "idle", elapsedSeconds: 0, target: me } };
    /** Läuft auf der Stelle hin und her, damit die Entfernung stimmt. */
    const count = (actor: StrandedState, tilesPerSecond: number) => {
      const { pass, names } = setup([actor]);
      pass(1.2, (state) => ({ ...state, actors: (state.actors ?? []).map((other) => ({ ...other, position: { ...other.position, x: actor.position.x + (state.tick % 2) * tilesPerSecond * STEP_SECONDS } }) as StrandedState) }));
      return names();
    };
    const steps = count(walking, 4);
    expect(new Set(steps)).toEqual(new Set(["scuttle"]));
    expect(steps.length).toBeGreaterThanOrEqual(7);
    expect(steps.length).toBeLessThanOrEqual(9);
    expect(count(walking, 0)).toEqual([]);
    // Wer gestoßen wird, läuft nicht.
    expect(count({ ...walking, velocity: { x: 6, y: 0 } }, 4)).toEqual([]);
    expect(count({ ...walking, position: { x: 42.5, y: 27 } }, 4).length).toBeGreaterThan(5);
    expect(count({ ...walking, position: { x: 43.5, y: 27 } }, 4)).toEqual([]);
    const rolling = count({ ...walking, species: "lime-urchin", action: { phase: "attack", elapsedSeconds: 0, target: me } }, 9);
    expect(new Set(rolling)).toEqual(new Set(["roll"]));
    expect(rolling.length).toBeGreaterThanOrEqual(5);
    expect(rolling.length).toBeLessThanOrEqual(7);
  });

  it("löst sich der Seestern erst einen Augenblick später, ist das noch kein Aufschlag", () => {
    const star: StrandedState = { ...crab, species: "spitting-star", action: { phase: "down", elapsedSeconds: 0, target: null } };
    const { emit, pass, names } = setup([star]);
    const sink = (state: GameState): GameState => ({ ...state, actors: (state.actors ?? []).map((other) => ({ ...other, position: { ...other.position, y: other.position.y + 0.1 } }) as StrandedState) });
    pass(0.1);
    emit("strandedDowned", { ...named, species: "spitting-star" });
    pass(0.04);
    pass(0.3, sink);
    expect(names()).toEqual([]);
    pass(0.1);
    expect(names()).toEqual(["topple"]);
  });

  it("zwei Gleiche, die zugleich ankündigen, teilen sich eine Warnung. Fällt einer weg, warnt sie weiter vor dem anderen", () => {
    const { heard, emit } = setup([crab, { ...crab, id: "zweite" }], { refuses: (name, count) => name === "warn-crab" && count > 0 });
    emit("strandedAnnounced", { ...named, seconds: 0.5 });
    emit("strandedAnnounced", { ...named, actor: "zweite", seconds: 0.5 });
    emit("strandedSettled", { ...named, outcome: "defeated" });
    expect(heard).toMatchObject([{ name: "warn-crab", isCut: false }, { name: "defeated" }]);
    emit("strandedDowned", { ...named, actor: "zweite" });
    expect(heard[0]?.isCut).toBe(true);
  });

  it("in der Pause schweigt die Warnung, danach kommt sie noch einmal und endet mit dem Angriff", () => {
    const { heard, emit } = setup();
    emit("strandedAnnounced", { ...named, seconds: 0.5 });
    emit("gamePaused", {});
    expect(heard).toMatchObject([{ name: "warn-crab", isCut: true }]);
    emit("gameResumed", {});
    expect(heard).toMatchObject([{ isCut: true }, { name: "warn-crab", isCut: false }]);
    emit("strandedAttacked", { ...named });
    expect(heard).toMatchObject([{ isCut: true }, { isCut: true }, { name: "snap-crab" }]);
  });

  it("der Eimer gluckert, während er sich füllt, und bricht ab, wenn sie aufhört", () => {
    const filling = (): FighterAction => ({ kind: "fill", gadget: "bucket", elapsedSeconds: 0.1 });
    const { heard, emit, pass, doing } = setup([]);
    pass(0.4, doing(filling));
    expect(heard).toMatchObject([{ name: "fill", isCut: false }]);
    emit("gadgetFilled", { player: me, gadget: "bucket" });
    pass(0.1, doing(() => null));
    expect(heard).toMatchObject([{ name: "fill", isCut: false }]);
    pass(0.2, doing(filling));
    pass(0.1, doing(() => null));
    expect(heard).toMatchObject([{ isCut: false }, { name: "fill", isCut: true }]);
  });

  it("die Harpune klingt nach dem, worin sie steckt", () => {
    const { emit, names } = setup([]);
    emit("projectileLanded", { projectile: "harpoon", at: { x: 39.9, y: 27 }, on: "ground" });
    expect(names()).toEqual(["bite-harpoon", "hit-coral"]);
    emit("projectileLanded", { projectile: "spit", at: { x: 39.9, y: 27 }, on: "player" });
    expect(names().at(-1)).toBe("spit");
  });

  it("die Harpune kennt auch, was erst später gebaut wurde", () => {
    const { emit, names, rebuild } = setup([]);
    rebuild("planks");
    emit("projectileLanded", { projectile: "harpoon", at: { x: 39.9, y: 27 }, on: "ground" });
    expect(names()).toEqual(["bite-harpoon", "hit-wood"]);
  });

  it.each(["cracked", "broken", "dissolved", "returned"] as const)("Kruste: %s hat einen eigenen Ton", (change) => {
    const { emit, names } = setup();
    emit("crustChanged", { ...named, change });
    expect(names()).toEqual([`crust-${change}`, ...(change === "broken" ? ["crust-burst"] : [])]);
  });

  it("ein schwerer Treffer ist lauter, eine Schale hat drei Schlucke", () => {
    const gain = (heavy: boolean) => {
      const { emit, heard } = setup();
      emit("strandedHit", { ...hit, heavy });
      return heard[0]!.gain;
    };
    expect(gain(true)).toBeGreaterThan(gain(false));
    const eating = setup([]);
    eating.pass(1.2, eating.doing((elapsedSeconds) => ({ kind: "eat", food: "algae-soup", elapsedSeconds })));
    expect(eating.names()).toEqual(["sip", "sip", "sip"]);
  });

  it("wenig Leben hört man am Atem, je weniger, desto öfter, unter Wasser nicht zusätzlich", () => {
    const breaths = (health: number, isSubmerged = false) => {
      const { pass, names } = setup([], { health });
      pass(12, undefined, isSubmerged);
      return names().filter((name) => name === "wheeze").length;
    };
    expect(breaths(26)).toBe(0);
    expect(breaths(24)).toBeGreaterThan(3);
    expect(breaths(4)).toBeGreaterThan(breaths(24));
    expect(breaths(4, true)).toBe(0);
    expect(session.state.players.map(weaknessOf)).toEqual([0]);
  });

  it("ein Treffer an sich selbst klingt, ein abgewehrter nicht", () => {
    const { emit, names } = setup();
    const from = { x: 32, y: 27 };
    emit("playerHurt", { player: me, by: "salt-crab", damage: 0, health: 100, from });
    expect(names()).toEqual([]);
    emit("playerHurt", { player: me, by: "salt-crab", damage: 12, health: 88, from });
    expect(names()).toEqual(["hurt"]);
  });

  it("hört danach auf nichts mehr", () => {
    const { fight, handlers } = setup();
    expect(handlers.size).toBeGreaterThan(15);
    fight.stop();
    expect(handlers.size).toBe(0);
  });
});

describe("Dinge aus Beute", () => {
  const leash = { player: me, gadget: "ledge-clamp", at: { x: 30, y: 27 }, side: 1, length: 3, secondsLeft: 3 } as const;
  const leashed = (secondsLeft: number) => (state: GameState): GameState => ({ ...state, actors: [{ ...crab, action: { phase: "idle", elapsedSeconds: 0, target: null }, leash: { ...leash, secondsLeft } }] });

  it("zubeißen, hinstellen, aufrichten: Jedes hat seinen Ton", () => {
    const { emit, names } = setup([]);
    emit("clampSet", { player: me, gadget: "ledge-clamp", at: leash.at });
    emit("clampLoosened", { player: me, gadget: "ledge-clamp", at: leash.at });
    emit("wedgeSet", { player: me, gadget: "deflector-wedge", placed: "keil", x: 31, y: 26 });
    emit("wedgeRaised", { player: me, placed: "keil" });
    expect(names()).toEqual(["clamp-bite", "clamp-free", "wedge-set", "wedge-raise"]);
  });

  it("prallt ein Igel am Keil ab, hört man vor allem den Keil", () => {
    const urchin = { ...named, species: "lime-urchin" };
    const { emit, heard, pass } = setup([]);
    emit("wedgeFolded", { ...urchin, placed: "keil" });
    emit("strandedCrashed", { ...urchin, side: 1 });
    expect(heard.map(({ name }) => name)).toEqual(["wedge-bounce", "crash"]);
    expect(heard[1]?.gain).toBeLessThan(0.6);
    pass(0.5);
    emit("strandedCrashed", { ...urchin, side: 1 });
    expect(heard[2]?.gain).toBe(1);
  });

  it("die Klemme ächzt einmal, bevor sie nachgibt, und schweigt, sobald sie frei ist", () => {
    const { heard, pass } = setup([]);
    pass(0.5, leashed(2));
    expect(heard).toEqual([]);
    pass(0.5, leashed(0.8));
    expect(heard).toMatchObject([{ name: "clamp-slip", isCut: false }]);
    pass(0.1, (state) => ({ ...state, actors: [] }));
    expect(heard).toMatchObject([{ name: "clamp-slip", isCut: true }]);
  });

  it("beim Abseilen läuft die Leine durch die Hände, hängend ist es still", () => {
    const roping = (y: number) => (state: GameState): GameState => ({ ...state, players: state.players.map((player) => ({ ...player, velocity: { x: 0, y }, rope: { gadget: "ledge-clamp", at: { x: 30, y: 27 }, to: { x: 29.5, y: 34 } } })) });
    const { heard, pass } = setup([]);
    pass(1, roping(4));
    expect(heard.every(({ name }) => name === "rope-run")).toBe(true);
    expect(heard.length).toBeGreaterThanOrEqual(4);
    const before = heard.length;
    pass(1, roping(0));
    expect(heard).toHaveLength(before);
  });
});
