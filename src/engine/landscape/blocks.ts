import type { TerrainPatch } from "../../contracts";
import { samePatch } from "./terrain";

/** `now`: wie die Welt ist. `after`: wie sie nach dem laufenden Absenken aussieht. */
export type Phase = "now" | "after";

export interface BlockTools<Picture> {
  /** So viele Blöcke dürfen gleichzeitig in Arbeit sein. */
  readonly parallel: number;
  /** `null`: Für diesen Block gibt es kein Bild. */
  readonly paint: (patch: TerrainPatch) => Promise<Picture | null>;
  readonly drop: (picture: Picture) => void;
}

export interface Blocks<Picture> {
  want(block: number, phase: Phase, patch: TerrainPatch): void;
  /** Vergisst alle Bilder einer Phase. */
  forget(phase: Phase): void;
  /** Gibt alle Blöcke frei, für die `isNear` nicht gilt. In einer großen Welt wird der Speicher der Grafikkarte sonst nie leerer. */
  keep(isNear: (block: number) => boolean): void;
  /** Bestes fertiges Bild, auch wenn schon ein neueres in Arbeit ist. `undefined`: noch keines da. */
  shown(block: number, phase: Phase): Picture | null | undefined;
  /** Vergibt freie Plätze an die Blöcke mit dem kleinsten Rang, jetzt und immer, wenn einer frei wird. */
  work(rank: (block: number, phase: Phase) => number): void;
  /** Zählt hoch, sobald andere Bilder zu zeigen sind als bisher. */
  readonly changes: number;
}

interface Version<Picture> {
  readonly patch: TerrainPatch;
  state: "waiting" | "painting" | "done";
  picture: Picture | null;
}

interface Slot<Picture> {
  wanted: Version<Picture>;
  shown: Version<Picture> | undefined;
}

export function createBlocks<Picture>({ parallel, paint, drop }: BlockTools<Picture>): Blocks<Picture> {
  const slots: Record<Phase, Map<number, Slot<Picture>>> = { now: new Map(), after: new Map() };
  let busy = 0;
  let changes = 0;
  let rank: ((block: number, phase: Phase) => number) | null = null;

  const isUsed = (block: number, version: Version<Picture>) =>
    [slots.now.get(block), slots.after.get(block)].some((slot) => slot?.wanted === version || slot?.shown === version);
  const release = (block: number, version: Version<Picture> | undefined) => {
    if (version?.picture && !isUsed(block, version)) drop(version.picture);
  };

  const replace = (block: number, slot: Slot<Picture>, wanted: Version<Picture>) => {
    const old = [slot.wanted, slot.shown];
    slot.wanted = wanted;
    if (wanted.state === "done") {
      slot.shown = wanted;
      changes++;
    }
    for (const version of new Set(old)) release(block, version);
  };

  const remove = (phase: Phase, isMeant: (block: number) => boolean) => {
    const old = [...slots[phase]].filter(([block]) => isMeant(block));
    if (old.length === 0) return;
    changes++;
    for (const [block] of old) slots[phase].delete(block);
    for (const [block, { wanted, shown }] of old) for (const version of new Set([wanted, shown])) release(block, version);
  };

  const finish = (block: number, version: Version<Picture>, picture: Picture | null) => {
    version.state = "done";
    version.picture = picture;
    busy--;
    let isWanted = false;
    for (const phase of ["now", "after"] as const) {
      const slot = slots[phase].get(block);
      if (slot?.wanted !== version) continue;
      isWanted = true;
      replace(block, slot, version);
    }
    if (!isWanted) release(block, version);
    work();
  };

  /** Vergibt gleich nach, sobald ein Block fertig ist. Bis zum nächsten Bild kann es auf langsamen Rechnern dauern. */
  const work = () => {
    if (!rank || busy >= parallel) return;
    const rankOf = rank;
    const waiting = (["now", "after"] as const).flatMap((phase) =>
      [...slots[phase]].flatMap(([block, { wanted }]) =>
        wanted.state === "waiting" ? [{ block, version: wanted, rank: rankOf(block, phase) }] : [],
      ),
    );
    waiting.sort((a, b) => a.rank - b.rank);
    for (const { block, version } of waiting) {
      if (busy >= parallel) return;
      if (version.state !== "waiting") continue;
      version.state = "painting";
      busy++;
      paint(version.patch).then(
        (picture) => finish(block, version, picture),
        (error: unknown) => {
          console.error("Ein Stück Gelände ließ sich nicht malen", error);
          finish(block, version, null);
        },
      );
    }
  };

  return {
    get changes() {
      return changes;
    },
    want(block, phase, patch) {
      const slot = slots[phase].get(block);
      if (slot && samePatch(slot.wanted.patch, patch)) return;
      const other = slots[phase === "now" ? "after" : "now"].get(block)?.wanted;
      const wanted = other && samePatch(other.patch, patch) ? other : ({ patch, state: "waiting", picture: null } as const);
      if (slot) replace(block, slot, wanted);
      else {
        const isDone = wanted.state === "done";
        slots[phase].set(block, { wanted, shown: isDone ? wanted : undefined });
        if (isDone) changes++;
      }
    },
    forget: (phase) => remove(phase, () => true),
    keep(isNear) {
      for (const phase of ["now", "after"] as const) remove(phase, (block) => !isNear(block));
    },
    shown(block, phase) {
      const version = slots[phase].get(block)?.shown;
      return version && version.picture;
    },
    work(next) {
      rank = next;
      work();
    },
  };
}
