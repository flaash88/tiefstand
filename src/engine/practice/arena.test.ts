import { describe, expect, it } from "vitest";
import type { BossObject } from "../../contracts";
import { arenaRoom, wantsArena } from "./arena";
import { ROOM } from "./practiceRoom";

const room = arenaRoom(ROOM);
const boss = room.map.objects.find((object): object is BossObject => object.kind === "boss");
const tileAt = (x: number, y: number) => room.map.rows[y]?.[x];

describe("Testarena", () => {
  it("öffnet sich nur mit eigener Adresse im Übungsraum", () => {
    expect(wantsArena("?kampf&arena")).toBe(true);
    expect(wantsArena("?kampf")).toBe(false);
    expect(wantsArena("?arena")).toBe(false);
  });

  it("alles, was der Boss braucht, steht auf ebenem Boden in der Arena", () => {
    if (!boss) throw new Error("Kein Boss");
    const { arena, floor, y } = boss;
    for (let x = floor.from; x < floor.to; x++) expect([tileAt(x, y), tileAt(x, y + 1)]).toEqual([".", expect.stringMatching(/[#K]/)]);
    for (const x of [...(boss.pillars ?? []), boss.homeX, ...(boss.grazing ?? []).map((spot) => spot.x)]) {
      expect(x).toBeGreaterThanOrEqual(floor.from);
      expect(x).toBeLessThanOrEqual(floor.to);
    }
    expect(arena.x + arena.width).toBeGreaterThanOrEqual(floor.to);
    expect(boss.outside.x).toBeLessThan(arena.x);
  });

  it("jede Zeile ist gleich lang", () => {
    expect(new Set(room.map.rows.map(({ length }) => length)).size).toBe(1);
  });
});
