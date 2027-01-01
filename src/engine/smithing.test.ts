import { describe, expect, it } from "vitest";
import { STEP_SECONDS, type GameEventMap, type PlayerLook, type SmithView } from "../contracts";
import { drawSmithing } from "../art/forging/smithing";
import { FORGE, YARD, forgeContent, smithy } from "../core/testForge";
import { createSmithing, stepBack } from "./smithing";

const LOOK: PlayerLook = { slot: 0, local: true };
const START = { type: "startWork", work: { kind: "recipe", recipe: "hook" } } as const;
const EVENTS = ["workStarted", "workStruck", "workHeated", "workCooled", "workFinished", "workStopped"] as const;

/** Der echte Kern, und nach jedem Schritt ein Bild, so wie im Spiel. */
function atForge(content = forgeContent()) {
  const g = smithy(undefined, content);
  const smithing = createSmithing(forgeContent());
  const views: (SmithView | null)[] = [];
  const heard = new Map<string, number>();
  const now = () => g.state().tick * STEP_SECONDS;
  const look = () => {
    // Ereignisse kommen an, wenn der Schritt schon im Zustand steht.
    const fresh = EVENTS.flatMap((name) => g.heard(name).slice(heard.get(name) ?? 0).map((payload) => ({ name, payload })));
    for (const name of EVENTS) heard.set(name, g.heard(name).length);
    // Im selben Schritt: erst der Schlag, dann was daraus wurde.
    for (const { name, payload } of fresh) smithing.hear(name, payload as GameEventMap[typeof name], now());
    const shown = smithing.of(g.player(), g.state().placed ?? [], now(), LOOK);
    views.push(shown?.view ?? null);
    return shown;
  };
  const run = (seconds: number, input = {}) => {
    for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
      g.step({ a: input });
      look();
    }
  };
  const command = (order: Parameters<typeof g.command>[1]) => {
    g.command("a", order);
    return look();
  };
  const until = (done: () => boolean) => {
    for (let i = 0; i < 1200 && !done(); i++) run(STEP_SECONDS);
  };
  const strikeAll = () => {
    while (g.work()) {
      until(() => (g.work()?.momentInSeconds ?? Infinity) <= 0);
      command({ type: "strikeWork" });
    }
  };
  return { ...g, smithing, views, run, command, until, strikeAll, last: () => views.at(-1) ?? null };
}

describe("Ansicht fürs Schmieden", () => {
  it("auf dem Weg zur Esse geht sie ganz normal, erst am Amboss wird geschmiedet", () => {
    const g = atForge();
    g.command(START);
    expect(g.last()).toBeNull();
    g.until(() => g.last() !== null);
    expect(g.player().position.x).toBeCloseTo(FORGE.x - 11 / 16);
    expect(g.last()).toMatchObject({ step: "heating", item: "hook", level: 1, sincePhase: 0, phases: [], sinceBlows: [], blowsNeeded: 4, look: LOOK });
  });

  it("zählt Abschnitte und Schläge mit", () => {
    const g = atForge();
    g.command(START);
    g.until(() => g.last()?.step === "working");
    expect(g.last()).toMatchObject({ sincePhase: 0, momentInSeconds: 1 });
    expect(g.last()?.phases?.[0]).toBeCloseTo(2, 1);
    g.run(0.5);
    g.command({ type: "strikeWork" });
    g.run(0.25);
    expect(g.last()).toMatchObject({ blows: ["early"] });
    expect(g.last()?.sinceBlows[0]).toBeCloseTo(0.25);
    g.command({ type: "heatWork" });
    expect(g.last()).toMatchObject({ step: "heating", sincePhase: 0 });
    expect(g.last()?.phases).toHaveLength(2);
    expect(g.last()?.phases?.[1]).toBeCloseTo(0.5 + 0.25 + 2 * STEP_SECONDS);
  });

  it("nach dem letzten Schlag geht es weiter, bis alles gezeigt ist", () => {
    const g = atForge();
    g.command(START);
    g.strikeAll();
    expect(g.last()).toMatchObject({ step: "done", isFine: true, blows: ["good", "good", "good", "good"], sinceBlows: [expect.any(Number), expect.any(Number), expect.any(Number), 0] });
    expect(g.last()?.heat).toBeGreaterThan(0);
    g.run(1);
    expect(g.last()).toMatchObject({ step: "done" });
    g.smithing.end("a");
    g.run(0.1);
    expect(g.last()).toBeNull();
  });

  it.each([["gehen", { moveX: 1 }], ["springen", { jump: true }]] as const)("danach hört es beim %s sofort auf", (_, input) => {
    const g = atForge();
    g.command(START);
    g.strikeAll();
    g.run(0.1, input);
    expect(g.last()).toBeNull();
  });

  it("zeigt sie auch, wenn links nur ein Feld frei ist, aber nie auf einer anderen Höhe", () => {
    const wall = `${".".repeat(10)}#${".".repeat(29)}`;
    const g = atForge(forgeContent([wall, wall, wall, wall, YARD[4] ?? ""]));
    g.patchPlayer("a", { position: { x: 16.5, y: 4 } });
    g.command(START);
    g.until(() => g.work()?.phase === "working");
    expect(g.last()).toMatchObject({ step: "working" });
    const { x } = g.player().position;
    expect(g.smithing.of({ ...g.player(), position: { x, y: 3 } }, [FORGE], 5, LOOK)).toBeNull();
  });

  it("danach hört es auch auf, sobald sie etwas abbaut", () => {
    const g = atForge(forgeContent([...YARD.slice(0, 4), `${"#".repeat(10)}k${"#".repeat(29)}`]));
    g.command(START);
    g.strikeAll();
    g.run(0.05);
    expect(g.last()).toMatchObject({ step: "done" });
    g.run(0.1, { mine: true, aim: { x: 10.5, y: 4.5 } });
    expect(g.last()).toBeNull();
  });

  it("wer aufhört, steht gleich wieder da wie sonst, und ein neues Stück fängt von vorn an", () => {
    const g = atForge();
    g.command(START);
    g.until(() => g.last()?.step === "working");
    g.command({ type: "strikeWork" });
    g.command({ type: "stopWork" });
    expect(g.last()).toBeNull();
    g.command(START);
    g.until(() => g.last() !== null);
    expect(g.last()).toMatchObject({ step: "heating", phases: [], sinceBlows: [], blows: [] });
  });

  it("nach dem Laden mitten im Stück fehlt nur, was vorher war", () => {
    const g = atForge();
    g.command(START);
    g.until(() => g.last()?.step === "working");
    g.command({ type: "strikeWork" });
    const loaded = createSmithing(forgeContent());
    const shown = loaded.of(g.player(), g.state().placed ?? [], 100, LOOK);
    expect(shown?.view).toMatchObject({ step: "working", blows: ["early"], sinceBlows: [], phases: [], sincePhase: 0 });
  });

  it("links von der Esse ist kein Platz: dann steht sie nur davor", () => {
    const g = atForge();
    g.command(START);
    g.until(() => g.last() !== null);
    const { handiwork } = g.player();
    const shown = g.smithing.of({ ...g.player(), handiwork: handiwork && { ...handiwork, standX: FORGE.x + 0.5 }, position: { x: FORGE.x + 0.5, y: 4 } }, [FORGE], 5, LOOK);
    expect(shown).toBeNull();
  });

  it("gemalt springt die Figur dabei von Bild zu Bild nie", () => {
    const g = atForge();
    g.command(START);
    g.until(() => g.work()?.phase === "working");
    g.run(1);
    g.command({ type: "strikeWork" });
    g.run(0.4);
    g.command({ type: "heatWork" });
    g.strikeAll();
    g.run(2);
    const feet = g.views.flatMap((view) => (view ? [drawSmithing(view).feet] : []));
    const leaps = feet.slice(1).map((x, i) => Math.abs(x - (feet[i] ?? x)));
    expect(feet[0]).toBe(-11);
    expect(Math.max(...leaps)).toBeLessThan(2);
  });
});

it("danach tritt sie an ihren Platz zurück, statt zu springen", () => {
  const way = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3].map((since) => stepBack(8, since));
  expect([way[0], way.at(-2), way.at(-1)]).toEqual([8, 0, 0]);
  expect(way).toEqual(way.toSorted((a, b) => b - a));
  expect(stepBack(-8, 0.1)).toBe(-stepBack(8, 0.1));
});
