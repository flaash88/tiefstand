import type { Area, EffectKind, GameContent, ObjectId, PlayerId, Vec2 } from "../../contracts";
import { bossObjects, nearestIn, setupOf, type Box } from "../../core/bossState";
import type { EventBus } from "../../core/eventBus";
import { DUST, GAIN, SALT, SHELL, STONE, WATER } from "../fight/colors";
import { HIT_STOP_SECONDS, type Hit } from "../fight/hitStop";
import type { Burst } from "../fight/Particles";

interface Game {
  readonly content: GameContent;
  readonly events: Pick<EventBus, "on">;
  /** Füße der Figur. */
  playerAt(id: PlayerId): Vec2 | undefined;
}

export interface BossSprites {
  /** `isHurt`: Es hat ihm etwas getan, dann sieht er auch so aus. */
  flinch(id: ObjectId, side: number, isHurt: boolean): void;
  /** Sein Umriss, wie er gerade zu sehen ist. */
  boxOf(id: ObjectId): Box | undefined;
}

interface Show {
  /** Gemalter Effekt, sonst Teilchen. */
  show(kind: EffectKind, side: number, burst: Burst): void;
  burst(burst: Burst): void;
  /** Lässt das Bild zittern. */
  rattle(strength: number): void;
  /** Hält das Bild so lange an. */
  hold(seconds: number): void;
  /** Hält es so lange an, wie dieser Treffer wiegt. */
  blow(hit: Hit): void;
}

/** So hoch über den Füßen setzt eine Waffe an. */
const HAND = 1.1;
/** So weit vor der Figur trifft sie, auch wenn sie mitten vor ihm steht. Sonst läge der Treffer auf ihr. */
const REACH = 1.3;
const FLOATING = { velocity: { x: 0, y: -0.8 }, size: 2, weight: 0 } as const;

/** Splitter, Staub und Zittern rund um den Boss. */
export function listenToBosses({ content, events, playerAt }: Game, bosses: BossSprites, { show, burst, rattle, hold, blow }: Show): void {
  const middleOf = (id: ObjectId, at: Vec2): Vec2 => {
    const box = bosses.boxOf(id);
    return box ? { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 } : at;
  };
  const dustAlong = (id: ObjectId, at: Vec2, count: number) => {
    const { left, right } = bosses.boxOf(id) ?? { left: at.x - 1, right: at.x + 1 };
    for (let x = left; x <= right; x += 1) burst({ at: { x, y: at.y - 0.1 }, count, colors: DUST, spread: 1.6, seconds: 0.7, ...FLOATING });
  };
  const arenaWith = ({ x, y }: Vec2): Area | undefined =>
    bossObjects(content).find(({ arena }) => x >= arena.x && x < arena.x + arena.width && y > arena.y && y <= arena.y + arena.height + 1)?.arena;

  events.on("bossHit", ({ boss, at, player, weapon, heavy, crusted, weakSpot, damage, isLast, glanced }) => {
    const force = isLast ? 2 : 1;
    blow({ player, weapon, heavy, isLast, glanced });
    const feet = playerAt(player) ?? at;
    const side = feet.x > at.x ? -1 : 1;
    bosses.flinch(boss, side * force, damage > 0);
    const hand = { x: feet.x + side * REACH, y: feet.y - HAND };
    const box = bosses.boxOf(boss);
    const contact = box ? nearestIn(box, hand) : hand;
    const [kind, colors] = glanced ? (["chips", STONE] as const) : crusted ? (["crust", SALT] as const) : (["flesh", SHELL] as const);
    show(kind, side, { at: contact, count: (heavy ? 18 : 12) * force, colors, velocity: { x: -side * 3, y: -5 }, spread: 5 * Math.sqrt(force), seconds: 0.5, size: heavy || isLast ? 2 : 1 });
    if (weakSpot && !crusted && damage > 0) show("weak", side, { at: contact, count: 8, colors: GAIN, spread: 5, seconds: 0.35, ...FLOATING });
    if (heavy) show("heavy", side, { at: contact, count: 10, colors: DUST, spread: 5, seconds: 0.45, ...FLOATING });
    if (heavy || isLast) rattle(isLast ? 4 : 2);
  });
  events.on("bossCrustChanged", ({ boss, at, change }) => {
    const middle = middleOf(boss, at);
    if (change === "broken") show("shatter", 1, { at: middle, count: 16, colors: SALT, velocity: { x: 0, y: -5 }, spread: 9, seconds: 0.7, size: 3 });
    const [count, fall] = { broken: [40, -5], cracked: [16, -4], dissolved: [30, 0.5], returned: [16, -0.4] }[change] as [number, number];
    burst({ at: middle, count, colors: SALT, velocity: { x: 0, y: fall }, spread: 6, seconds: 0.7, size: 2, weight: change === "returned" ? 0 : change === "dissolved" ? 0.3 : 1 });
  });
  events.on("bossSoaked", ({ boss, at }) => {
    const middle = middleOf(boss, at);
    show("splash", 1, { at: { x: middle.x, y: at.y - 0.5 }, count: 30, colors: WATER, velocity: { x: 0, y: -6 }, spread: 6, seconds: 0.6 });
  });
  events.on("bossWoke", ({ boss, at }) => {
    dustAlong(boss, at, 5);
    rattle(3);
  });
  events.on("bossAttacked", ({ boss, at, attack }) => {
    // Den Staub des Schlags malt sein eigenes Bild. Hier zittert nur alles, wenn er die Decke löst.
    if (setupOf(content, boss)?.def.attacks[attack]?.rocks) rattle(4);
    else burst({ at: middleOf(boss, at), count: 6, colors: DUST, spread: 3, seconds: 0.4, ...FLOATING });
  });
  events.on("bossBumped", ({ boss, at, side, pillar }) => {
    hold(2 * HIT_STOP_SECONDS);
    rattle(5);
    const box = bosses.boxOf(boss);
    const object = bossObjects(content).find(({ id }) => id === boss);
    const x = (pillar === undefined ? undefined : object?.pillars?.[pillar]) ?? (side > 0 ? box?.right : box?.left) ?? at.x;
    const top = object?.arena.y ?? at.y - 5;
    // Die ganze Säule kommt herunter, nicht nur ihr Fuß.
    const rows = pillar === undefined ? [at.y - 1, at.y - 3] : Array.from({ length: Math.ceil((at.y - top) / 1.5) }, (_, i) => at.y - 0.5 - i * 1.5);
    for (const y of rows) burst({ at: { x, y }, count: 9, colors: STONE, velocity: { x: -side * 3, y: -2 }, spread: 5, seconds: 0.8, size: 3 });
    burst({ at: { x, y: at.y - 0.3 }, count: 18, colors: DUST, spread: 5, seconds: 0.8, ...FLOATING });
  });
  events.on("rockLoosened", ({ at, pillar }) => {
    const top = arenaWith(at)?.y ?? at.y - 6;
    burst({ at: { x: at.x, y: top }, count: pillar === undefined ? 8 : 20, colors: DUST, velocity: { x: 0, y: 1 }, spread: 1.4, seconds: 0.9, size: 2, weight: 0.3 });
  });
  events.on("rockLanded", ({ at, pillar }) => {
    const isPillar = pillar !== undefined;
    show("chips", 1, { at: { x: at.x, y: at.y - 0.3 }, count: isPillar ? 26 : 14, colors: STONE, velocity: { x: 0, y: -4 }, spread: 5, seconds: 0.6, size: 2 });
    burst({ at: { x: at.x, y: at.y - 0.2 }, count: isPillar ? 24 : 10, colors: DUST, spread: isPillar ? 5 : 3, seconds: 0.6, ...FLOATING });
    rattle(isPillar ? 4 : 2);
  });
  events.on("bossSectionEnded", ({ boss, at }) => {
    dustAlong(boss, at, 7);
    rattle(4);
  });
  events.on("buildingsReturned", ({ cells }) => {
    for (const { x, y } of cells) burst({ at: { x: x + 0.5, y: y + 0.5 }, count: 5, colors: DUST, spread: 2, seconds: 0.4, ...FLOATING });
  });
  events.on("bossSettled", ({ boss, at, fate }) => {
    const middle = middleOf(boss, at);
    if (fate === "release") show("splash", 1, { at: { x: middle.x, y: at.y - 0.3 }, count: 40, colors: WATER, velocity: { x: 0, y: -7 }, spread: 5, seconds: 0.8 });
  });
}
