import { describe, expect, it } from "vitest";
import { createRandom } from "../synth";
import { createConductor, isSilent, LAST_NOTE, placesFor, silenceFrom, type Choice, type Moment } from "./conductor";
import { PIECE_NAMES } from "./fragments";

const DAY = 720;
const quiet: Moment = { minuteOfDay: 12 * 60, dayLengthSeconds: DAY, isOnAir: false, isLowering: false, sinceLowering: Infinity, isInDanger: false, isTalking: false };
const all = () => PIECE_NAMES;

describe("Wann die Musik schweigt", () => {
  it("mittags darf sie", () => expect(isSilent(quiet)).toBe(false));

  it("vor 19 Uhr ist es schon still, und danach wartet sie auf den Funk", () => {
    const at = (secondsFromNews: number) => isSilent({ ...quiet, minuteOfDay: 19 * 60 + (secondsFromNews / DAY) * 1440 });
    expect([-60, -30].map(at)).toEqual([false, false]);
    expect([-20, -1, 0, 1, 15].map(at)).toEqual([true, true, true, true, true]);
    expect(at(40)).toBe(false);
  });

  it("lässt ein Bruchstück vor 19 Uhr ausreden, aber nicht bis zum Funk", () => {
    const at = (secondsFromNews: number) => isSilent({ ...quiet, minuteOfDay: 19 * 60 + (secondsFromNews / DAY) * 1440 }, LAST_NOTE);
    expect([-20, -14, -10, -1].map(at)).toEqual([false, false, true, true]);
  });

  it.each<Partial<Moment>>([{ isOnAir: true }, { isLowering: true }, { sinceLowering: 10 }, { isInDanger: true }, { isTalking: true }])("bei %o", (change) => {
    expect(isSilent({ ...quiet, ...change })).toBe(true);
  });

  it("nach knapper Luft kürzer als nach Funk", () => {
    expect(silenceFrom(quiet)).toBe(0);
    const afterDanger = silenceFrom({ ...quiet, isInDanger: true });
    expect(afterDanger).toBeGreaterThan(0);
    expect(silenceFrom({ ...quiet, isInDanger: true, isOnAir: true })).toBeGreaterThan(2 * afterDanger);
  });

  it("auch an einem sehr kurzen Tag bleibt Zeit für sie", () => {
    const minutes = Array.from({ length: 144 }, (_, index) => index * 10);
    expect(minutes.filter((minuteOfDay) => !isSilent({ ...quiet, dayLengthSeconds: 60, minuteOfDay })).length).toBeGreaterThan(100);
  });
});

describe("Woher sie kommt", () => {
  const far = { isSubmerged: false, wind: 0.2, toRadio: Infinity, toVeit: Infinity };
  it("unter Wasser anders als an Land", () => {
    expect(placesFor(far)).toEqual(["land"]);
    expect(placesFor({ ...far, isSubmerged: true, toVeit: 3 })).toEqual(["water"]);
  });
  it("am Hafen aus dem Funkgerät und im Wind, bei Veit von ihm", () => {
    expect(placesFor({ ...far, wind: 0.6, toRadio: 3 })).toEqual(["radio", "wind", "land"]);
    expect(placesFor({ ...far, toVeit: 6 })).toEqual(["veit", "land"]);
  });
});

describe("Selten", () => {
  /** Spielt so viele Sekunden und schreibt mit, wann etwas kam. */
  const listen = (seconds: number, silent: (at: number) => boolean = () => false) => {
    const conductor = createConductor(createRandom(3));
    const heard: (Choice & { readonly at: number })[] = [];
    for (let at = 0; at < seconds; at += 0.1) {
      const choice = conductor.advance(0.1, silent(at) ? 18 : 0, ["radio", "wind", "land"], all);
      if (choice) heard.push({ ...choice, at });
    }
    return heard;
  };

  it("etwa drei am Tag, mit mindestens fast drei Minuten dazwischen", () => {
    const heard = listen(DAY * 5);
    expect(heard.length / 5).toBeGreaterThan(2);
    expect(heard.length / 5).toBeLessThan(4.5);
    for (const [index, { at }] of heard.slice(1).entries()) expect(at - (heard[index]?.at ?? 0)).toBeGreaterThan(165);
  });

  it("nie zweimal hintereinander dasselbe Stück oder dieselbe Stelle, und jede kommt dran", () => {
    const heard = listen(DAY * 5);
    for (const [index, { place, piece }] of heard.slice(1).entries()) {
      expect(place).not.toBe(heard[index]?.place);
      expect(piece).not.toBe(heard[index]?.piece);
    }
    expect(new Set(heard.map(({ place }) => place)).size).toBe(3);
    expect(new Set(heard.map(({ piece }) => piece)).size).toBe(3);
  });

  it("lässt Veit nach dem ersten Gespräch bald pfeifen, danach nur noch selten", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const conductor = createConductor(createRandom(seed));
      const heard: number[] = [];
      for (let at = 0; at < 400; at += 0.1) if (conductor.advance(0.1, at < 130 ? 18 : 0, ["veit", "land"], all)?.place === "veit") heard.push(at);
      expect(heard[0]).toBeGreaterThan(130);
      expect(heard[0]).toBeLessThan(133);
      expect((heard[1] ?? Infinity) - 130).toBeGreaterThan(165);
    }
  });

  it("lässt Veit dabei nicht in ein Stück hineinpfeifen, das gerade erst kam", () => {
    const conductor = createConductor(createRandom(3));
    let [at, landAt, veitAt] = [0, Infinity, Infinity];
    for (; at < 200 && veitAt === Infinity; at += 0.1) {
      const place = conductor.advance(0.1, 0, landAt < Infinity ? ["veit", "land"] : ["land"], all)?.place;
      if (place === "land") landAt = at;
      if (place === "veit") veitAt = at;
    }
    expect(veitAt - landAt).toBeGreaterThan(29);
    expect(veitAt - landAt).toBeLessThan(34);
  });

  it("platzt nach einer Stille nicht sofort herein", () => {
    const [first] = listen(400, (at) => at < 300);
    expect(first?.at).toBeGreaterThan(315);
  });

  it("wartet, bis etwas fertig gerechnet ist", () => {
    const conductor = createConductor(createRandom(3));
    for (let second = 0; second < 400; second++) expect(conductor.advance(1, 0, ["land"], () => [])).toBeNull();
    const soon = Array.from({ length: 6 }, () => conductor.advance(1, 0, ["land"], all)?.place);
    expect(soon.filter(Boolean)).toEqual(["land"]);
  });
});
