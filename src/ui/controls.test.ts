import { describe, expect, it } from "vitest";
import texts from "../../content/texte/oberflaeche.json";

/** Der Code aller Fenster und die Anzeige der Bildrate. Der Übungsraum ist nur fürs Team. */
const files = import.meta.glob(["./*.ts", "!./*.test.ts", "../engine/display.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const source = Object.values(files).join("\n");
const groups = [texts.pause.fight, ...texts.pause.controls];
const named = groups.flatMap(({ keys }) => keys.map(({ key }) => key)).join(", ");

/** So steht eine Taste auf der Seite „Steuerung“. Buchstaben stehen für sich. */
const NAMES: Readonly<Record<string, string>> = {
  Escape: "Esc", Space: "Leertaste", Delete: "Entf", Backspace: "Entf", Enter: "Enter", NumpadEnter: "Enter", Tab: "Tab", Home: "Pos1", End: "Ende",
  ShiftLeft: "Umschalt", ShiftRight: "Umschalt", ArrowLeft: "Pfeile", ArrowRight: "Pfeile", ArrowUp: "Pfeile", ArrowDown: "Pfeile", F3: "F3",
  KeyW: "WASD", KeyA: "WASD", KeyS: "WASD", KeyD: "WASD",
};
const KEY = /\b(?:Key[A-Z]|Escape|Space|Delete|Backspace|(?:Numpad)?Enter|Tab|Home|End|Shift(?:Left|Right)|Arrow(?:Left|Right|Up|Down)|F\d{1,2})\b(?=["':])/g;
const nameOf = (code: string) => NAMES[code] ?? code.replace("Key", "");
const isNamed = (name: string) => named.split(/[, +]+/).includes(name);

describe("Seite „Steuerung“", () => {
  it("nennt jede Taste, die das Spiel abfragt", () => {
    const used = new Set(source.match(KEY));
    expect(used.size).toBeGreaterThan(25);
    expect([...used].filter((code) => !isNamed(nameOf(code)))).toEqual([]);
  });

  it.each([
    ["Tasche und Craften", ["desk", "craftPage", "bagPage"]],
    ["Truhe", ["chest"]],
    ["Karte", ["chart"]],
    ["Gespräch, Schleuse, Funk", ["dialog", "sluice", "dial"]],
  ])("nennt unter „%s“, was dort gilt", (title, names) => {
    const here = groups.find((group) => group.title === title)?.keys.map(({ key }) => key).join(", ").split(/[, +]+/) ?? [];
    // Esc steht ganz oben. Enter tut überall dasselbe wie E, und WASD beim Antworten dasselbe wie die Pfeile.
    const isKnown = (name: string) => here.includes(name) || name === "Esc" || name === "Enter" || (name === "WASD" && here.includes("Pfeile"));
    const used = names.flatMap((name) => files[`./${name}.ts`]?.match(KEY) ?? []).map(nameOf);
    expect(used.length).toBeGreaterThan(0);
    // Im Gespräch tun diese Tasten für Figur und Tasche nichts.
    const idle = title.startsWith("Gespräch") ? ["J", "K", "I", "C", "Q"] : [];
    expect([...new Set(used)].filter((name) => !isKnown(name) && !idle.includes(name))).toEqual([]);
  });

  it("nennt auch die Tasten, die im Code anders stehen", () => {
    for (const key of ["1 bis 9", "1 bis 6", "+ und −, Rad", "Alt + Enter", "Rechtsklick"]) expect(named).toContain(key);
  });

  it("nennt keine Taste, die es nicht mehr gibt", () => {
    for (const key of ["F", "B"]) expect(isNamed(key)).toBe(false);
  });

  it("zeigt dieselbe Taste wie die Schilder in den Fenstern", () => {
    const signs = [...Object.values(texts.desk.keys), ...Object.values(texts.chest.keys), ...Object.values(texts.bag.keys), texts.bag.closeKey, texts.chart.key, texts.chalk.key, texts.sleep.key, texts.prompt.key, texts.hotbar.food.key];
    expect(signs.filter((sign) => !isNamed(sign))).toEqual([]);
  });
});

describe("Gleiche Dinge, gleiche Zeichen", () => {
  it("steht an jedem Knopf zum Schließen dieselbe Taste", () => {
    const closing = Object.entries(files).filter(([, code]) => /createCloseButton\(close\)/.test(code)).map(([path]) => path);
    expect(closing.toSorted()).toEqual(["./bag.ts", "./chest.ts", "./desk.ts", "./radio.ts", "./sluice.ts"]);
    expect(files["./chart.ts"]).toContain('button("chart-close", texts.chart.keys.close, el("kbd", "", texts.bag.closeKey)');
    expect(source.includes('"Esc"')).toBe(false);
  });

  it("stehen Sekunden überall als „s“", () => {
    expect(JSON.stringify(texts)).not.toMatch(/\bSek\b/);
    expect(texts.hotbar.food.boostSeconds).toContain("{seconds} s");
    expect(texts.facts.units.seconds).toBe("{count} s");
  });
});
