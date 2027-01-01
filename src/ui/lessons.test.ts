import { describe, expect, it } from "vitest";
import { IDLE_INPUT, STEP_SECONDS, type GameState, type InputFrame } from "../contracts";
import { createSoloSession } from "../core/soloSession";
import { testContent, testMap } from "../core/testContent";
import { createLessons, LESSONS, situations, type Lesson } from "./lessons";
import { ownPlayer } from "./views";

interface Setup {
  readonly at: { readonly x: number; readonly y: number };
  readonly surface?: number;
  readonly known?: readonly Lesson[];
  readonly counts?: Record<string, number>;
  readonly holds?: string;
  /** Restliche Luft in Sekunden, sonst voll. */
  readonly air?: number;
  /** Das Meer sinkt gerade. */
  readonly sinks?: boolean;
  /** Alle Rezepte muss man erst lernen. */
  readonly unlearned?: boolean;
}

/** Echte Simulation, damit die Hinweise zu dem passen, was die Figur wirklich kann. */
function play(rows: readonly string[], { at, surface = 100, known = [], counts = {}, holds, air, sinks = false, unlearned = false }: Setup) {
  const all = testContent(testMap(rows, at, surface));
  const content = unlearned ? { ...all, recipes: all.recipes.map((recipe) => ({ ...recipe, learnedBy: { by: "station" as const }, level: 2 })) } : all;
  const fresh = createSoloSession(content, { seed: 1 });
  const saved: GameState = { ...fresh.state, players: fresh.state.players.map((player) => ({ ...player, inventory: { counts }, selectedPlaceable: holds ?? null, airSeconds: air ?? player.airSeconds })) };
  const session = createSoloSession(content, { seed: 1, saved });
  let learned: readonly Lesson[] = known;
  const lowering = { sluice: "tor", fromY: 1, toY: 2, elapsedSeconds: 1, durationSeconds: 20 };
  const game = {
    content,
    localPlayer: session.localPlayer,
    world: session.world,
    get state() {
      return sinks ? { ...session.state, water: { ...session.state.water, lowering } } : session.state;
    },
  };
  const lessons = createLessons(game, known, STEP_SECONDS, (now) => {
    learned = [...now];
  });
  session.events.on("playerJumped", lessons.jumped);
  const focus = () => session.focusOf(session.localPlayer);
  return {
    lessons,
    learned: () => learned,
    player: () => ownPlayer(session),
    offers: (moveX: InputFrame["moveX"] = 0) => situations(session, ownPlayer(session), focus(), { moveX }),
    run(seconds: number, input: Partial<InputFrame> = {}, isBusy = false) {
      const held = { ...IDLE_INPUT, ...input };
      let shown = lessons.update(ownPlayer(session), focus(), held, isBusy);
      for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
        session.step(held);
        shown = lessons.update(ownPlayer(session), focus(), held, isBusy);
      }
      return shown;
    },
  };
}

const FLAT = [...Array.from({ length: 5 }, () => ".".repeat(12)), "#".repeat(12)];
const SHAFT = ["......", "......", "##H###", "##H###", "##H###", "##H###", "######"];
const SEA = [...Array.from({ length: 12 }, () => ".".repeat(8)), "#".repeat(8)];
const lessonOf = (shown: { readonly lesson: Lesson } | null) => shown?.lesson ?? null;

describe("Handgriffe am Anfang", () => {
  it("zeigt die Lauftasten erst, wenn jemand zögert", () => {
    const g = play(FLAT, { at: { x: 5, y: 4 } });
    expect(g.run(1)).toBeNull();
    expect(g.run(2)).toEqual({ lesson: "move", ways: ["left", "right"], tile: null });
  });

  it("überlässt den Blick dem sinkenden Meer, warnt aber weiter bei knapper Luft", () => {
    expect(play(FLAT, { at: { x: 5, y: 4 }, sinks: true }).run(6)).toBeNull();
    const diver = play(SEA, { at: { x: 4, y: 8 }, surface: 3, known: ["dive"], air: 12, sinks: true });
    expect(lessonOf(diver.run(0.5))).toBe("surface");
  });

  it("verschwindet, sobald man es getan hat, und kommt nie wieder", () => {
    const g = play(FLAT, { at: { x: 3, y: 4 } });
    g.run(3);
    g.run(0.6, { moveX: 1 });
    expect(g.learned()).toEqual(["move"]);
    expect(g.run(6)).toBeNull();
  });

  it("bleibt aus bei allen, die es von selbst tun", () => {
    const g = play(FLAT, { at: { x: 3, y: 4 } });
    g.run(0.6, { moveX: 1 });
    expect(g.learned()).toEqual(["move"]);
  });

  it("zählt weder im Gespräch noch bei offenem Fenster", () => {
    const g = play(FLAT, { at: { x: 5, y: 4 } });
    expect(g.run(6, {}, true)).toBeNull();
    expect(g.run(1)).toBeNull();
  });

  it("zeigt an der Leiter nur Richtungen, in die sie führt", () => {
    const top = play(SHAFT, { at: { x: 2, y: 1 }, known: ["move"] });
    expect(top.run(1.5)).toEqual({ lesson: "climb", ways: ["down"], tile: null });
    top.run(1, { moveY: 1 });
    expect(top.learned()).toContain("climb");
    const bottom = play(SHAFT, { at: { x: 2, y: 5 }, known: ["move"] });
    expect(bottom.run(1.5)?.ways).toEqual(["up"]);
  });

  it("zeigt den Sprung nur vor Stufen, die man schafft", () => {
    const wall = (height: number) => [...Array.from({ length: 6 }, (_, y) => (y >= 6 - height ? ".....#######" : "............")), "############"];
    expect(lessonOf(play(wall(1), { at: { x: 3, y: 5 } }).run(1.5, { moveX: 1 }))).toBe("jump");
    expect(lessonOf(play(wall(2), { at: { x: 3, y: 5 } }).run(1.5, { moveX: 1 }))).toBe("jump");
    expect(lessonOf(play(wall(4), { at: { x: 3, y: 5 } }).run(1.5, { moveX: 1 }))).toBeNull();
  });

  it("zeigt an der Oberfläche hinunter und bei halber Luft wieder hinauf", () => {
    const g = play(SEA, { at: { x: 4, y: 3 }, surface: 3 });
    expect(g.run(4)).toMatchObject({ lesson: "dive", ways: ["down"] });
    g.run(1.5, { moveY: 1 });
    expect(g.learned()).toContain("dive");
    expect(g.run(13, { moveY: 1 })).toMatchObject({ lesson: "surface", ways: ["up"] });
    g.run(6, { moveY: -1 });
    expect(g.learned()).toContain("surface");
  });

  it("lässt den Sprung stehen, wenn man loslässt und überlegt, zeigt ihn aber nicht jedem, der nur dasteht", () => {
    const step = [...Array.from({ length: 5 }, () => "............"), ".....#######", "############"];
    const g = play(step, { at: { x: 3, y: 5 }, known: ["move"] });
    g.run(1.5, { moveX: 1 });
    expect(lessonOf(g.run(2))).toBe("jump");
    const idle = play(step, { at: { x: 4.6, y: 5 }, known: ["move"] });
    expect(idle.run(4)).toBeNull();
  });

  it("zeigt den Sprung auch neben einer Leiter, wenn jemand schon klettern kann", () => {
    const rows = ["............", "............", "....H.......", "....H.......", "....H.......", "....H#######", "############"];
    const g = play(rows, { at: { x: 4.5, y: 5 }, known: ["move", "climb"] });
    expect(lessonOf(g.run(1, { moveX: 1 }))).toBe("jump");
  });

  it("zeigt am Ufer keinen Sprung, weil man dort von selbst hinaufsteigt", () => {
    const shore = [...Array.from({ length: 4 }, () => "........"), ...Array.from({ length: 6 }, () => ".....###")];
    const g = play(shore, { at: { x: 3, y: 4 }, surface: 4, known: ["dive"] });
    const seen = new Set<Lesson | null>();
    for (let i = 0; i < 60; i++) seen.add(lessonOf(g.run(0.05, { moveX: 1 })));
    expect(seen).not.toContain("jump");
    expect(g.player().position.x).toBeGreaterThan(5);
    // Von selbst hinaufzusteigen zeigt niemandem die Leertaste.
    expect(g.learned()).not.toContain("jump");
    g.run(0.1, { jump: true });
    expect(g.learned()).toContain("jump");
  });

  it("zeigt an der Leiter im Wasser das Klettern", () => {
    const ladder = ["........", "........", "....H...", "....H...", ...Array.from({ length: 6 }, () => "....H###")];
    const climber = play(ladder, { at: { x: 4, y: 4 }, surface: 4, known: ["dive", "jump"] });
    expect(climber.run(3)).toMatchObject({ lesson: "climb", ways: ["up"] });
  });

  it("bietet den Boden zum Abbauen erst an, wenn jemand stehen bleibt", () => {
    const rows = [...Array.from({ length: 5 }, () => ".".repeat(40)), "o".repeat(40), "#".repeat(40)];
    const walker = play(rows, { at: { x: 3, y: 4 }, known: ["move"], counts: { pickaxe: 1 } });
    expect(walker.run(3, { moveX: 1 })).toBeNull();
  });

  it("rät niemandem zum Halten, der beim Boden schon vergeblich hält", () => {
    const rows = [...Array.from({ length: 5 }, () => ".".repeat(20)), `${"#".repeat(6)}${"o".repeat(14)}`, "#".repeat(20)];
    const g = play(rows, { at: { x: 2, y: 4 }, known: ["move"], counts: { pickaxe: 1 } });
    g.run(1.2, { moveX: 1, mine: true });
    expect(g.player().position.x).toBeGreaterThan(6.5);
    expect(g.run(4, { mine: true })).toBeNull();
    expect(g.player().control.mining).toBeNull();
    expect(g.run(2)).toMatchObject({ lesson: "mine", tile: { y: 5 } });
  });

  it("zeigt im flachen Wasser kein Tauchen", () => {
    const g = play(["......", "......", "......", "......", "######"], { at: { x: 3, y: 3 }, surface: 3 });
    expect(g.offers().map(({ lesson }) => lesson)).not.toContain("dive");
  });

  it("zeigt Craften, sobald etwas geht, und gibt nach einer Weile Ruhe", () => {
    const poor = play(FLAT, { at: { x: 5, y: 4 }, known: ["move"], counts: { chalk: 1 } });
    // Im Hafen ginge die Spitzhacke, unterwegs nur die Leiter, und die kostet zwei.
    expect(poor.run(3)).toBeNull();
    const rich = play(FLAT, { at: { x: 5, y: 4 }, known: ["move"], counts: { chalk: 2 } });
    expect(lessonOf(rich.run(1.5))).toBe("craft");
    expect(rich.run(20)).toBeNull();
    rich.lessons.learn("craft");
    expect(rich.learned()).toContain("craft");
  });

  it("schickt niemanden zum Craften, der das Rezept noch nicht gelernt hat", () => {
    const counts = { chalk: 2 };
    expect(play(FLAT, { at: { x: 5, y: 4 }, counts }).offers().map(({ lesson }) => lesson)).toContain("craft");
    expect(play(FLAT, { at: { x: 5, y: 4 }, counts, unlearned: true }).offers().map(({ lesson }) => lesson)).not.toContain("craft");
  });

  it("zählt die Zeit nicht mit, in der etwas Wichtigeres zu sehen war", () => {
    const g = play(SEA, { at: { x: 4, y: 8 }, surface: 3, known: ["dive", "move", "mine"], counts: { chalk: 2 }, air: 17 });
    expect(lessonOf(g.run(15, { moveY: 1 }))).toBe("surface");
    // Hinauf und durchatmen: Craften war bisher verdeckt und ist jetzt an der Reihe.
    expect(lessonOf(g.run(6, { moveY: -1 }))).toBe("craft");
  });

  it("zeigt am Meeresgrund keinen Sprung, dort gibt es keinen", () => {
    const rows = [...Array.from({ length: 9 }, () => "........"), ".....###", "########"];
    const g = play(rows, { at: { x: 3, y: 9 }, surface: 2, known: ["dive"] });
    expect(lessonOf(g.run(2, { moveX: 1 }))).not.toBe("jump");
  });

  it("zeigt Bauen, wenn etwas dafür in der Tasche ist, erst die Leiste, dann das Feld", () => {
    const known: Lesson[] = ["move", "craft"];
    const loose = play(FLAT, { at: { x: 5, y: 4 }, known, counts: { ladder: 3 } });
    expect(loose.run(2)).toEqual({ lesson: "build", ways: [], tile: null });
    const ready = play(FLAT, { at: { x: 5, y: 4 }, known, counts: { ladder: 3 }, holds: "ladder" });
    expect(ready.run(2)).toMatchObject({ lesson: "build", tile: { x: expect.any(Number), y: expect.any(Number) } });
  });

  it("zeigt Abbauen nur, wo es mit bloßen Händen geht, und nie an eben Gebautem", () => {
    const lessonsAt = (sign: string, counts = {}) => {
      const g = play(["......", "......", `...${sign}..`, `...${sign}..`, "######"], { at: { x: 2, y: 3 }, counts });
      return g.offers().map(({ lesson }) => lesson);
    };
    expect(lessonsAt("a")).toContain("mine");
    expect(lessonsAt("o")).not.toContain("mine");
    expect(lessonsAt("o", { pickaxe: 1 })).toContain("mine");
    expect(lessonsAt("H")).not.toContain("mine");
  });

  it("sagt nichts mehr, wenn alles gelernt ist", () => {
    expect(play(FLAT, { at: { x: 5, y: 4 }, known: LESSONS }).run(5)).toBeNull();
  });
});
