import { describe, expect, it } from "vitest";
import type { WaterState } from "../contracts";
import { createLoweringCamera } from "./loweringCamera";

const [HIGH, LOW, DURATION, FRAME] = [11, 31, 20, 1 / 60];
/** Bildhöhe in Feldern: großer Bildschirm, kleiner Laptop, Handy quer. */
const SCREENS = [22.5, 16, 12.2];

/** Das Meer, `seconds` nach dem Umlegen des Hebels. */
function seaAt(seconds: number): WaterState {
  if (seconds < 0) return { surfaceY: HIGH, pools: [], lowering: null };
  if (seconds >= DURATION) return { surfaceY: LOW, pools: [], lowering: null };
  return {
    surfaceY: HIGH + ((LOW - HIGH) * seconds) / DURATION,
    pools: [],
    lowering: { sluice: "schleuse", fromY: HIGH, toY: LOW, elapsedSeconds: seconds, durationSeconds: DURATION },
  };
}

interface Shot {
  readonly seconds: number;
  readonly top: number;
  readonly start: number;
  readonly shake: { readonly x: number; readonly y: number };
}

/** Der ganze Moment, Bild für Bild, von zwei Sekunden davor bis zwölf danach. */
function film(rows: number, figureAt: (seconds: number) => number, isCalm = false): Shot[] {
  const camera = createLoweringCamera(() => isCalm);
  const shots: Shot[] = [];
  for (let seconds = -2; seconds < DURATION + 12; seconds += FRAME) {
    const figureY = figureAt(seconds);
    const start = figureY - rows / 2;
    shots.push({ seconds, start, ...camera.look(start, figureY, rows, seaAt(seconds), seconds + 100) });
  }
  return shots;
}

const near = (shots: readonly Shot[], seconds: number) => {
  const shot = shots.find((candidate) => candidate.seconds >= seconds);
  if (!shot) throw new Error(`Kein Bild bei ${seconds} s`);
  return shot;
};
const GATE = () => 22;

describe("Kamera beim Absenken", () => {
  it("folgt davor und lange danach genau der Figur und zittert nicht", () => {
    for (const shot of film(16, GATE).filter(({ seconds }) => seconds < 0 || seconds > DURATION + 6.6)) {
      expect(shot.top).toBe(shot.start);
      expect(shot.shake).toEqual({ x: 0, y: 0 });
    }
  });

  it("führt mit der Wasserlinie: erst oben im Bild, am Ende weit unten", () => {
    // Die Figur schwimmt mit der Oberfläche hinunter und engt den Blick darum nicht ein.
    const rows = 22.5;
    const shots = film(rows, (seconds) => seaAt(seconds).surfaceY + 2);
    const lineAt = (seconds: number) => (seaAt(seconds).surfaceY - near(shots, seconds).top) / rows;
    expect(lineAt(3)).toBeGreaterThan(0.28);
    expect(lineAt(3)).toBeLessThan(0.36);
    expect(lineAt(DURATION - 0.1)).toBeGreaterThan(0.66);
  });

  it("zeigt an der Schleuse die Wasserlinie, die sonst über dem Bildrand läge", () => {
    const shot = near(film(16, GATE), 2);
    expect(shot.start).toBeGreaterThan(seaAt(2).surfaceY);
    expect(shot.top).toBeLessThan(seaAt(2).surfaceY - 2);
  });

  it.each(SCREENS)("behält die Figur im Bild und unter der Funkanzeige, %s Felder hoch", (rows) => {
    for (const y of [8, 14, 22, 29]) {
      for (const { top, seconds } of film(rows, () => y)) {
        const from = y - top;
        expect(from, `Figur bei ${y}, ${seconds.toFixed(1)} s`).toBeGreaterThanOrEqual(Math.min(rows / 2, Math.max(0.16 * rows, 5.5)) - 1e-9);
        expect(from).toBeLessThanOrEqual(0.8 * rows + 1e-9);
      }
    }
  });

  it.each(SCREENS)("springt nie, %s Felder hoch", (rows) => {
    for (const y of [8, 14, 22, 29]) {
      const shots = film(rows, () => y);
      const steps = shots.slice(1).map(({ top }, i) => Math.abs(top - (shots[i]?.top ?? top)));
      // Langsamer, als man läuft: 6 Felder je Sekunde.
      expect(Math.max(...steps)).toBeLessThan(6 * FRAME);
    }
  });

  it("zittert beim Schlag gut zwei Bildpunkte, danach nur noch ganz leise", () => {
    const shots = film(16, GATE);
    const strongest = (from: number, to: number) =>
      Math.max(...shots.filter(({ seconds }) => seconds >= from && seconds < to).map(({ shake }) => Math.hypot(shake.x, shake.y)));
    expect(strongest(0, 0.3)).toBeGreaterThan(1.2);
    expect(strongest(0, 0.3)).toBeLessThan(2.7);
    expect(strongest(2, 5)).toBeLessThan(0.5);
    expect(strongest(9, 11)).toBeGreaterThan(0.3);
    expect(strongest(9, 11)).toBeLessThan(0.55);
    expect(strongest(19.8, 20)).toBeLessThan(0.05);
  });

  it("zittert nicht, wenn jemand weniger Bewegung will, führt aber weiter", () => {
    const calm = film(16, GATE, true);
    expect(calm.every(({ shake }) => shake.x === 0 && shake.y === 0)).toBe(true);
    expect(calm.map(({ top }) => top)).toEqual(film(16, GATE).map(({ top }) => top));
  });

  it("steht still, solange das Spiel pausiert", () => {
    const camera = createLoweringCamera(() => false);
    const look = () => camera.look(14, 22, 16, seaAt(4), 104);
    expect(look()).toEqual(look());
  });

  it("folgt gleich der Figur, wenn jemand nach dem Absenken lädt", () => {
    expect(createLoweringCamera(() => false).look(14, 22, 16, seaAt(DURATION), 500).top).toBe(14);
  });

  it("zeigt gleich die Wasserlinie, wenn jemand mitten im Absenken lädt", () => {
    const camera = createLoweringCamera(() => false);
    expect(camera.look(14, 22, 16, seaAt(8), 500).top).toBeLessThan(14);
  });
});
