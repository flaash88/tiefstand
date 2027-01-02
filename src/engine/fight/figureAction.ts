import { STEP_SECONDS, type AimDirection, type FigureAction, type GameContent, type GameState, type ItemId, type PlayerId, type PlayerPose, type PlayerState, type Vec2, type WeaponDef, type WorldView } from "../../contracts";
import { weaponInHand, worksWithTool } from "../../core/fighter";
import { bestPiece, countOf } from "../../core/inventory";
import { toolOf, weaponOf } from "../../core/pieces";
import { fittingOf, harpoonOf } from "../../core/striking";
import { GAZES, pieceKey, type Guise } from "../figureLook";

/** So lange sieht sie nach einem Treffer getroffen aus. */
export const HURT_SECONDS = 0.18;
/** So lange dauern die Bilder vom Wurf, danach hält sie die Leine. */
const THROW_SECONDS = 0.25;
/** So lange fängt sie die Harpune auf. Nur Anschein: Wer gleich weitermacht, wartet nicht darauf. */
const CATCH_SECONDS = 0.15;
/** So lange kniet sie, wenn sie etwas hinstellt. Im Laufen kürzer. Nur Anschein, niemand wartet darauf. */
const PLACE_SECONDS = 0.34;
const PLACE_RUNNING = 0.16;
/** So viele Felder sinkt sie an der Leine je Durchgang der Bilder, und so lange dauert einer, wenn sie hängt. */
const ROPE_CYCLE = 2;
const HANG_SECONDS = 2;
/** Ab hier zielt sie nach oben oder unten statt geradeaus. */
const STEEP = 0.35;
/** Einmal Schieben durch sind so viele Felder Weg. */
const PUSH_CYCLE = 2;
/** Schützt nur vor sich. Darum hält sie ihn nie über den Kopf, auch wenn sie nach oben zielt. */
const SHIELD = "hull-plate";

/** Was nicht im Zustand steht. */
export interface Facts {
  /** So lange zuckt sie noch. */
  readonly hurtSeconds: number;
  /** Zeit, seit die Harpune zurück ist. `Infinity`: schon lange. */
  readonly sinceCatch: number;
  readonly isHarpoonOut: boolean;
  /** Ihre schwere Haltung hat etwas abgefangen, gleich kommt der Gegenschlag. */
  readonly hasCaught?: boolean;
  /** Was sie zuletzt hingestellt hat, und vor wie vielen Sekunden. */
  readonly placed?: { readonly gadget: ItemId; readonly age: number } | null;
  /** Sie richtet gerade einen Keil auf. `share`: So viel davon ist getan. */
  readonly raising?: { readonly behind: boolean; readonly share: number } | null;
  /** Sie hängt an der Hangklemme. */
  readonly ropes?: { readonly moving: boolean; readonly wall: boolean; readonly share: number } | null;
  /** Sie schiebt gerade einen Stein vor sich her. */
  readonly pushes?: boolean;
  /** Gerade saust ihr Werkzeug herab. */
  readonly swings?: boolean;
}

export interface FigureNow {
  /** Ihre Waffe, sonst, womit sie gerade arbeitet. */
  readonly holds?: ItemId;
  /** Bossstück an der Waffe in der Hand. */
  readonly fitted?: ItemId;
  /** Beschlag und Zeichen an dem Stück in der Hand. */
  readonly piece?: Guise["piece"];
  /** Geht der Haltung vor. `share`: So viel davon ist vorbei, 0 bis 1. */
  readonly act: { readonly look: FigureAction; readonly share: number } | null;
}

/** Ist ihre Harpune unterwegs oder in diesem Bild zurückgekommen? `before` ist die Antwort vom letzten Bild. */
export function watchHarpoon(state: GameState, id: PlayerId, before: Pick<Facts, "sinceCatch" | "isHarpoonOut">): Pick<Facts, "sinceCatch" | "isHarpoonOut"> {
  const isHarpoonOut = harpoonOf(state, id) !== undefined;
  return { isHarpoonOut, sinceCatch: before.isHarpoonOut && !isHarpoonOut ? 0 : before.sinceCatch };
}

/** Liegt neben ihr ein Keil, der sich gerade aufrichtet? */
export function raisingBy({ items }: GameContent, { placed = [] }: GameState, { position, facing, pose }: PlayerState): NonNullable<Facts["raising"]> | null {
  if (pose !== "idle") return null;
  const near = placed.find((thing) => thing.kind === "wedge" && thing.raisingSeconds > 0 && Math.abs(thing.x + 0.5 - position.x) <= 1 && Math.abs(thing.y + 1 - position.y) < 0.5);
  const item = items.find(({ id }) => id === near?.item);
  if (near?.kind !== "wedge" || item?.kind !== "gadget" || item.use.kind !== "wedge") return null;
  const ahead = (near.x + 0.5 - position.x) * (facing === "left" ? -1 : 1);
  return { behind: ahead < -0.2, share: near.raisingSeconds / item.use.raiseSeconds };
}

/** Wie sie an der Leine hängt. Über die Kante läuft sie noch. */
export function ropesOf({ tick }: Pick<GameState, "tick">, world: Pick<WorldView, "isSolid">, { rope, pose, position, velocity }: PlayerState): NonNullable<Facts["ropes"]> | null {
  if (!rope || pose !== "climb") return null;
  const moving = velocity.y > 0.1;
  const column = rope.at.x < rope.to.x ? rope.at.x - 1 : rope.at.x;
  const turns = moving ? position.y / ROPE_CYCLE : (tick * STEP_SECONDS) / HANG_SECONDS;
  return { moving, wall: world.isSolid(column, Math.floor(position.y - 0.5)), share: turns - Math.floor(turns) };
}

/** Womit sie ohne Waffe arbeitet: was sie zum Hinstellen gewählt hat, sonst ihr Werkzeug. */
function thingOf(content: GameContent, { inventory, selectedPlaceable: chosen }: PlayerState): ItemId | undefined {
  return chosen !== null && countOf(inventory, chosen) > 0 ? chosen : toolOf(content, inventory)?.item;
}

/** Was hat die Figur in der Hand, und was tut sie damit? */
export function figureOf(content: GameContent, player: PlayerState, facts: Facts): FigureNow {
  const isFree = !player.blackout && player.pose !== "swim";
  const weapon = isFree ? weaponInHand(content, player) : null;
  // Im Hieb ist das Werkzeug schon zu sehen, es fliegt als eigenes Bild.
  const thing = isFree && worksWithTool(player) && !facts.swings ? thingOf(content, player) : undefined;
  const inHand = weapon?.id ?? thing;
  const fitting = weapon && fittingOf(content, player, weapon.id);
  const piece = inHand === undefined ? undefined : bestPiece(player.inventory, inHand);
  return { ...doingOf(content, player, weapon, thing, facts), ...(fitting && { fitted: fitting.id }), ...(piece && { piece }) };
}

function doingOf(content: GameContent, player: PlayerState, weapon: WeaponDef | null, thing: ItemId | undefined, { hurtSeconds, sinceCatch, isHarpoonOut, hasCaught = false, placed, raising, ropes, pushes = false }: Facts): FigureNow {
  const { fighter, pose, blackout } = player;
  const isFree = !blackout && pose !== "swim";
  const isShooter = weapon?.light.kind === "shot";
  const inHand = weapon && !(isShooter && isHarpoonOut) ? weapon.id : thing;
  const holds = inHand === undefined ? {} : { holds: inHand };
  const action = fighter?.action ?? null;

  // Der Wurf dauert im Zustand, bis die Harpune zurück ist. Zu sehen ist er nur am Anfang.
  const isWaiting = isHarpoonOut && action?.kind === "attack" && action.phase === "strike" && action.elapsedSeconds >= THROW_SECONDS;
  const isStriking = action?.kind === "attack" && action.phase === "strike" && !isWaiting;
  if (hurtSeconds > 0 && isFree && pose !== "climb" && !isStriking) return { ...holds, act: { look: { kind: "hurt" }, share: 1 - hurtSeconds / HURT_SECONDS } };
  // Im Stehen hält sie die Leine, unterwegs braucht sie ihre Beine.
  if (isWaiting && pose !== "idle") return { ...holds, act: null };
  if (action) return { ...holds, act: actOf(content, player, action, hasCaught) };
  if (ropes && isFree) return { ...holds, act: { look: { kind: "rope", moving: ropes.moving, wall: ropes.wall }, share: ropes.share } };
  if (placed && placed.age < (pose === "idle" ? PLACE_SECONDS : PLACE_RUNNING) && (pose === "idle" || pose === "run")) {
    return { ...holds, act: { look: { kind: "place", gadget: placed.gadget }, share: placed.age / PLACE_SECONDS } };
  }
  if (pushes && isFree) {
    const turns = (player.position.x / PUSH_CYCLE) * (player.facing === "left" ? -1 : 1);
    return { ...holds, act: { look: { kind: "push", moving: true }, share: turns - Math.floor(turns) } };
  }
  if (raising && isFree) return { ...holds, act: { look: { kind: "raise", behind: raising.behind }, share: raising.share } };
  if (weapon && isShooter && sinceCatch < CATCH_SECONDS && pose !== "climb") {
    return { ...holds, act: { look: { kind: "attack", weapon: weapon.id, heavy: false, phase: "recover", aim: "level" }, share: sinceCatch / CATCH_SECONDS } };
  }
  return { ...holds, act: null };
}

function actOf(content: GameContent, { inventory }: PlayerState, action: NonNullable<NonNullable<PlayerState["fighter"]>["action"]>, hasCaught: boolean): FigureNow["act"] {
  const { items, tuning } = content;
  const share = (seconds: number) => action.elapsedSeconds / seconds;
  switch (action.kind) {
    case "attack": {
      const weapon = weaponOf(content, inventory, action.weapon);
      if (!weapon) return null;
      const { heavy, phase } = action;
      const caught = hasCaught && heavy && phase === "recover";
      return { look: { kind: "attack", weapon: weapon.id, heavy, phase, aim: weapon.id === SHIELD ? shieldedOf(directionOf(action.aim), heavy || phase === "windup") : directionOf(action.aim), ...(caught && { caught }) }, share: share(secondsOf(weapon, heavy, phase)) };
    }
    case "pour":
    case "fill": {
      const gadget = items.find(({ id }) => id === action.gadget);
      if (gadget?.kind !== "gadget" || gadget.use.kind !== "pour") return null;
      const { windupSeconds, recoverSeconds, fillSeconds } = gadget.use;
      if (action.kind === "fill") return { look: { kind: "fill", gadget: gadget.id }, share: share(fillSeconds) };
      const { phase, aim } = action;
      return { look: { kind: "pour", gadget: gadget.id, phase, aim: directionOf(aim) }, share: share(phase === "windup" ? windupSeconds : recoverSeconds) };
    }
    case "eat": {
      const food = items.find(({ id }) => id === action.food);
      return food?.kind === "food" ? { look: { kind: "eat", food: food.id }, share: share(food.eatSeconds) } : null;
    }
    case "dodge":
      return tuning.combat ? { look: { kind: "dodge" }, share: share(tuning.combat.dodge.seconds) } : null;
  }
}

/** Beim Ausholen steht noch nicht fest, ob es schwer wird: Es zählt immer die Dauer des schweren Schlags. */
function secondsOf({ light, heavy }: WeaponDef, isHeavy: boolean, phase: "windup" | "strike" | "recover"): number {
  if (phase === "windup") return heavy.windupSeconds;
  const attack = isHeavy ? heavy : light;
  if (attack.kind === "shot") return THROW_SECONDS;
  return phase === "strike" ? attack.activeSeconds : attack.recoverSeconds;
}

const directionOf = ({ y }: Vec2): AimDirection => (y < -STEEP ? "up" : y > STEEP ? "down" : "level");

const shieldedOf = (aim: AimDirection, isGuard: boolean): AimDirection => (isGuard && aim === "up" ? "level" : aim);

/** Einmal durch und am Ende stehen bleiben. */
export const frameOf = (share: number, frames: number): number => Math.max(0, Math.min(frames - 1, Math.floor(share * frames + 1e-6)));

/** Dabei bleibt die Waffe zu sehen, in der Hand oder auf dem Rücken. */
const KEEPS: ReadonlySet<FigureAction["kind"]> = new Set<FigureAction["kind"]>(["dodge", "hurt", "rope", "push"]);

/** Nur was das Bild ändert, sonst entstünde dasselbe mehrmals. */
export function guiseOf(now: FigureNow, situation: { readonly breathless: boolean; readonly backward: boolean; readonly pose: PlayerPose }): Guise {
  const guise = plainGuiseOf(now, situation);
  const isShown = guise.holds !== undefined || guise.action?.kind === "attack";
  return isShown ? { ...guise, ...(now.fitted !== undefined && { fitted: now.fitted }), ...(now.piece && { piece: now.piece }) } : guise;
}

function plainGuiseOf({ holds, act }: FigureNow, { breathless, backward, pose }: { readonly breathless: boolean; readonly backward: boolean; readonly pose: PlayerPose }): Guise {
  if (!act) return { ...(breathless && { breathless }), ...(backward && { backward }), ...(holds !== undefined && { holds }) };
  const { look: action } = act;
  // Auf der Leiter bleibt die Waffe auf dem Rücken, sonst legt sie sie zum Essen weg.
  if (action.kind === "eat") return { action, ...(backward && { backward }), ...(pose === "climb" && holds !== undefined && { holds }) };
  return { action, ...(KEEPS.has(action.kind) && holds !== undefined && { holds }) };
}

/** Ändert sich, sobald `likelyGuises` bei gleicher Kleidung und Tasche etwas anderes liefert. */
export function gearKey(content: GameContent, player: PlayerState): string {
  const { melee, ranged, gadget } = player.fighter?.equipment ?? { melee: null, ranged: null, gadget: null };
  const thing = thingOf(content, player);
  const pieces = [melee, ranged, thing].map((id) => id && pieceKey(bestPiece(player.inventory, id)));
  return [melee, melee && fittingOf(content, player, melee)?.id, ranged, gadget, thing, ...pieces].join();
}

/** Alles, was mit dieser Ausrüstung und Kleidung gleich vorkommen kann, das Wichtigste zuerst. So ist es gemalt, bevor es jemand braucht. */
export function likelyGuises(content: GameContent, player: PlayerState, clothes: Pick<Guise, "wears" | "bag"> = {}): readonly { readonly pose: PlayerPose; readonly guise: Guise }[] {
  const { items } = content;
  const { fighter } = player;
  if (!fighter) return [];
  const { melee, ranged, gadget } = fighter.equipment;
  const defs = [melee, ranged].flatMap((id) => items.flatMap((item) => (item.id === id && item.kind === "weapon" ? [item] : [])));
  const calm = { breathless: false };
  const now = (pose: PlayerPose, act: FigureAction | null, holds?: ItemId, backward = false) => {
    const weapon = act?.kind === "attack" ? act.weapon : holds;
    const fitted = weapon === undefined ? undefined : fittingOf(content, player, weapon)?.id;
    const piece = weapon === undefined ? undefined : bestPiece(player.inventory, weapon);
    return { pose, guise: guiseOf({ ...(holds !== undefined && { holds }), ...(fitted !== undefined && { fitted }), ...(piece && { piece }), act: act && { look: act, share: 0 } }, { ...calm, backward, pose }) };
  };
  const attacks = (aim: AimDirection) =>
    defs.flatMap(({ id: weapon, light, heavy: strong }) =>
      (
        [
          ["windup", false],
          ["strike", false],
          ["strike", true],
          ["recover", false],
          ...(light.kind === "strike" ? [["recover", true] as const] : []),
          ...(strong.kind === "strike" && strong.counters ? [["recover", true, { caught: true }] as const] : []),
        ] as const
      ).filter(([phase, isHeavy]) => weapon !== SHIELD || aim !== "up" || (!isHeavy && phase !== "windup")).flatMap(([phase, heavy, caught]) => (["idle", "run"] as const).map((pose) => now(pose, { kind: "attack", weapon, heavy, phase, aim, ...caught }))),
    );
  const use = items.flatMap((item) => (item.id === gadget && item.kind === "gadget" ? [item.use.kind] : []))[0];
  const pours = (aim: AimDirection) =>
    gadget === null || use !== "pour" ? [] : (["windup", "recover"] as const).flatMap((phase) => (["idle", "run"] as const).map((pose) => now(pose, { kind: "pour", gadget, phase, aim })));
  const thing = thingOf(content, player);
  const hands = [undefined, ...(thing === undefined ? [] : [thing]), ...defs.map(({ id }) => id)];
  const onLand = [
    ...hands.flatMap((holds) => [
      ...(["idle", "run", "jump", "fall"] as const).map((pose) => now(pose, null, holds)),
      ...(["run", "jump", "fall"] as const).map((pose) => now(pose, null, holds, true)),
      ...(["idle", "run"] as const).flatMap((pose) => (["dodge", "hurt"] as const).map((kind) => now(pose, { kind }, holds))),
    ]),
    ...attacks("level"),
    ...pours("level"),
    ...(gadget === null || use !== "pour" ? [] : [now("idle", { kind: "fill", gadget })]),
    ...(gadget === null || use === "pour" ? [] : (["idle", "run"] as const).map((pose) => now(pose, { kind: "place", gadget }))),
    ...(use === "wedge" ? [false, true].map((behind) => now("idle", { kind: "raise", behind })) : []),
    ...(use === "clamp" ? hands.flatMap((holds) => [true, false].flatMap((moving) => [true, false].map((wall) => now("climb", { kind: "rope", moving, wall }, holds)))) : []),
    ...(["up", "down"] as const).flatMap((aim) => [...attacks(aim), ...pours(aim)]),
  ];
  if (!clothes.wears && !clothes.bag) return onLand;
  // Ohne beides ist Schwimmen schon gemalt, und nass sähe gleich aus.
  return [
    ...onLand.map(({ pose, guise }) => ({ pose, guise: { ...guise, ...clothes } })),
    ...hands.flatMap((holds) => (["idle", "run", "jump", "fall", "climb"] as const).map((pose) => ({ pose, guise: { ...now(pose, null, holds).guise, ...clothes, soaked: true } }))),
    ...[undefined, ...GAZES].map((gaze) => ({ pose: "swim" as const, guise: { ...(gaze && { gaze }), ...clothes } })),
  ];
}
