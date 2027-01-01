import { describe, expect, it } from "vitest";
import { art } from "..";
import type { PixelImage } from "../../contracts";
import { ANVIL } from "../things/stations";
import { BUCKET_AT, BUCKET_HALF, drawSmith, drawSmithing, ENDING_SECONDS, gripAt, type Moment, momentOf, pieceAt, pieceOf } from "./smithing";
import { playForge, TEST_FORGE, VIEWS_PER_SECOND } from "./testForge";
import { glowOf, PIECE_KINDS, pieceCells, pieceGrip, pieceHeight, type PieceKind, pieceTarget, turnedCells } from "./workpiece";

const ITEMS: Readonly<Record<PieceKind, string>> = { fitting: "sluice-bracket", hook: "boat-hook", hammer: "salt-hammer", harpoon: "harpoon", pickaxe: "pickaxe" };
const LOOK = { slot: 0, local: true };
const runs = new Map(PIECE_KINDS.map((kind) => [kind, playForge(ITEMS[kind]).map(momentOf)]));
const runOf = (kind: PieceKind) => runs.get(kind) ?? [];
const nameOf = ({ phase, seconds }: Moment) => `${phase} ${seconds.toFixed(2)}`;
/** Wie ein Stück aussieht, Löcher mitgezählt. */
const looksOf = (kind: PieceKind, progress: number) => new Set(pieceCells(kind, progress).filter(({ isHole }) => !isHole).map(({ x, y }) => `${x},${y}`));
const changes = (one: ReadonlySet<string>, other: ReadonlySet<string>) => [...one].filter((cell) => !other.has(cell)).length + [...other].filter((cell) => !one.has(cell)).length;
const isAt = ({ width, data }: PixelImage, x: number, y: number) => (data[(Math.round(y) * width + Math.round(x)) * 4 + 3] ?? 0) === 255;

describe("Werkstück", () => {
  it("macht aus demselben Stab fünf verschiedene Dinge, die man schon auf halbem Weg unterscheidet", () => {
    const shapes = (progress: number) => PIECE_KINDS.map((kind) => looksOf(kind, progress));
    const start = shapes(0);
    for (const shape of start) expect([...shape]).toEqual([...(start[0] ?? [])]);
    const half = shapes(0.6);
    for (const [i, one] of half.entries()) for (const other of half.slice(i + 1)) expect(changes(one, other)).toBeGreaterThan(10);
  });

  it.each(PIECE_KINDS)("zeigt nach jedem Schlag, dass sich etwas getan hat (%s)", (kind) => {
    for (const blows of [3, 4, 5, 6]) {
      for (let i = 1; i <= blows; i++) expect(changes(looksOf(kind, (i - 1) / blows), looksOf(kind, i / blows)), `Schlag ${i} von ${blows}`).toBeGreaterThanOrEqual(4);
    }
  });

  it("wird mit der Glut heller", () => {
    const light = (color: number) => ((color >> 16) & 255) + ((color >> 8) & 255) + (color & 255);
    const steps = [0.2, 0.4, 0.6, 0.8, 1].map((heat) => light(glowOf(heat)));
    expect(steps).toEqual(steps.toSorted((a, b) => a - b));
  });

  it("jede Waffe und die Hacke haben ihre Form, alles andere wird ein Beschlag", () => {
    for (const kind of PIECE_KINDS) expect(pieceOf(ITEMS[kind])).toBe(kind);
    expect(pieceOf("toString")).toBe("fitting");
  });
});

describe("Schmieden nach dem Zustand des Kerns", () => {
  it("geht alle Schritte durch und dauert 10 bis 20 Sekunden, wie es im Spielbuch steht", () => {
    const phases = runOf("hook").map(({ phase }) => phase);
    const steps = phases.filter((phase, i) => phase !== phases[i - 1]);
    expect(steps.slice(0, 7)).toEqual(["carry", "heat", "carry", "raise", "hold", "strike", "recover"]);
    expect(steps.slice(-4)).toEqual(["strike", "recover", "quench", "show"]);
    expect(steps.filter((phase) => phase === "strike")).toHaveLength(TEST_FORGE.blows);
    // Einmal wurde es kalt.
    expect(steps.filter((phase) => phase === "heat")).toHaveLength(2);
    expect(phases.length / VIEWS_PER_SECOND).toBeGreaterThan(10);
    expect(phases.length / VIEWS_PER_SECOND).toBeLessThan(20);
  });

  it("legt die helle Stelle beim richtigen Moment genau unter den Hammer, vorher links davon, danach rechts", () => {
    for (const kind of PIECE_KINDS) {
      const at = (momentInSeconds: number) =>
        momentOf({ look: LOOK, item: ITEMS[kind], level: 1, seconds: 5, heat: 0.7, blows: ["good"], blowsNeeded: 5, sinceBlow: 1, step: "working", sincePhase: 2, momentInSeconds, tuning: TEST_FORGE });
      const target = pieceTarget(kind, 0.2);
      expect(at(0).spot).toBeCloseTo(target);
      expect(at(0.4).spot).toBeLessThan(target - 0.1);
      expect(at(-0.4).spot).toBeGreaterThan(target + 0.1);
      expect([0.2, 0.1, 0, -0.1, -0.2].map((moment) => at(moment).isRight)).toEqual([false, true, true, true, false]);
    }
  });

  it("zeigt auch im Schlag, ob er zu früh oder zu spät kam", () => {
    const spot = (result: "good" | "early" | "late") =>
      momentOf({ look: LOOK, item: "harpoon", level: 1, seconds: 5, heat: 0.7, blows: [result], blowsNeeded: 5, sinceBlow: 0.02, step: "working", sincePhase: 2, momentInSeconds: 1.2, tuning: TEST_FORGE }).spot;
    expect(spot("good")).toBeCloseTo(pieceTarget("harpoon", 0));
    expect(spot("early")).toBeLessThan(spot("good") - 0.1);
    expect(spot("late")).toBeGreaterThan(spot("good") + 0.1);
  });

  it("der Hammer trifft fast sofort nach dem Drücken, und zwar mitten auf das Stück", () => {
    for (const kind of PIECE_KINDS) {
      const landed = runOf(kind).filter((moment, i, all) => moment.phase === "recover" && all[i - 1]?.phase === "strike");
      expect(landed).toHaveLength(TEST_FORGE.blows);
      for (const moment of landed) {
        expect(moment.since?.seconds).toBeLessThan(0.03);
        const { feet, head } = drawSmith({ ...moment, along: 0 }, LOOK);
        expect(Math.abs(feet + head.x - ANVIL.x)).toBeLessThanOrEqual(1);
        // Der Kopf reicht fünf Bildpunkte weit nach unten, ganz unten ist die Kontur.
        const top = ANVIL.y - pieceHeight(kind, moment.progress);
        expect(Math.abs(head.y + 5 - top)).toBeLessThanOrEqual(1.5);
      }
    }
  });

  it("lässt Hammer und Stück nirgends springen, nur im Schlag ist er schnell", () => {
    // Mit anderem Tempo wird es mal mitten im Ausholen kalt, mal gleich nach einem Schlag.
    const all = [5.2, 2.1, 1.8, 1.6].flatMap((coolSeconds) => playForge(ITEMS.hook, [1], { ...TEST_FORGE, coolSeconds }).map(momentOf));
    const places = all.map((moment) => {
      const { feet, head } = drawSmith(moment, LOOK);
      return { moment, head: { x: feet + head.x, y: head.y }, grip: gripAt(moment), turn: pieceAt(moment).turn };
    });
    const jumps = places.slice(1).filter(({ moment, head, grip, turn }, i) => {
      const last = places[i];
      if (!last || moment.seconds < last.moment.seconds || moment.phase === "strike" || last.moment.phase === "strike") return false;
      return Math.hypot(head.x - last.head.x, head.y - last.head.y) > 5 || Math.hypot(grip.x - last.grip.x, grip.y - last.grip.y) > 5 || Math.abs(turn - last.turn) > 0.2;
    });
    expect(jumps.map(({ moment }) => nameOf(moment))).toEqual([]);
  });

  it("führt den Hammer außen herum statt durch das Eisen auf dem Amboss", () => {
    const through = runOf("hook").filter((moment) => {
      if (moment.phase !== "raise" && moment.phase !== "recover") return false;
      const { feet, head } = drawSmith(moment, LOOK);
      return Math.abs(feet + head.x - ANVIL.x) < 13 && head.y + 5 > ANVIL.y - pieceHeight(moment.kind, moment.progress) + 1.5;
    });
    expect(through.map(nameOf)).toEqual([]);
  });

  it.each(PIECE_KINDS)("hält das Stück immer am Metall und taucht es in den Eimer, nicht daneben (%s)", (kind) => {
    for (const progress of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      const grip = pieceGrip(kind, progress);
      expect(pieceCells(kind, progress).some(({ x, y }) => x === grip.x && y === grip.y)).toBe(true);
    }
    const dipping = runOf(kind).filter(({ phase, along }) => (phase === "quench" && along > 0.3) || (phase === "show" && along < 0.2));
    expect(dipping.length).toBeGreaterThan(20);
    for (const moment of dipping) {
      const { at, turn } = pieceAt(moment);
      for (const { x, y } of turnedCells(kind, 1, turn)) expect(Math.round(at.y) + y < -9 || Math.abs(Math.round(at.x) + x - BUCKET_AT.x) <= BUCKET_HALF).toBe(true);
    }
  });

  it("zeigt das Stück in jedem Augenblick, und nichts ragt aus den Bildern", () => {
    for (const kind of PIECE_KINDS) {
      for (const view of playForge(ITEMS[kind]).filter((_, i) => i % 11 === 0)) {
        const moment = momentOf(view);
        const { figure, feet, lights, lightsLeft } = drawSmithing(view);
        const grip = gripAt(moment);
        const isSeen = moment.phase === "show" ? isAt(figure, figure.width / 2 - feet + grip.x, figure.height + grip.y) : isAt(lights, grip.x - lightsLeft, lights.height + grip.y);
        expect(isSeen, `${kind} ${nameOf(moment)}`).toBe(true);
      }
    }
  });

  it("nur ein gut gelungenes Stück trägt das eigene Zeichen", () => {
    const last = (misses: readonly number[]) => playForge(ITEMS.hook, misses).at(-1);
    const [fine, plain] = [last([]), last([0, 1])];
    expect([fine, plain].map((view) => view?.step === "done" && view.isFine)).toEqual([true, false]);
    const [one, other] = [fine, plain].map((view) => (view ? drawSmithing(view).figure.data : []));
    expect(one?.some((value, i) => value !== other?.[i])).toBe(true);
  });

  it("meldet, wann alles gezeigt ist", () => {
    const run = playForge(ITEMS.hook);
    expect(run.filter((view) => drawSmithing(view).isOver).length).toBeLessThan(5);
    const last = run.at(-1);
    expect(last && drawSmithing({ ...last, sinceBlow: ENDING_SECONDS }).isOver).toBe(true);
  });

  it("hält ungewöhnliche Zustände aus: ein Schlag genau beim Erkalten, ein Schlag zu viel, gar kein Takt", () => {
    const view = { look: LOOK, item: "unbekannt", level: 3, seconds: 1, heat: 0, blowsNeeded: 3, tuning: TEST_FORGE } as const;
    const cold = momentOf({ ...view, blows: ["late"], sinceBlow: 0.1, step: "heating", sincePhase: 0.1, momentInSeconds: null });
    expect([cold.phase, cold.progress]).toEqual(["recover", 1 / 3]);
    expect(momentOf({ ...view, blows: ["good", "good", "good", "good"], sinceBlow: 9, step: "working", sincePhase: 9, momentInSeconds: null }).progress).toBe(1);
    expect(art.drawSmithing?.({ ...view, blows: [], sinceBlow: null, step: "working", sincePhase: 3, momentInSeconds: -5 }).figure.width).toBeGreaterThan(0);
  });
});
