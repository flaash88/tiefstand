import type { ActorId, SpeciesId } from "./actors";
import type { BossAttackId, BossFate, BossId } from "./boss";
import type { Difficulty, EncounterState, ProjectileKind } from "./combat";
import type { BlowResult, RecipeWay, WorkTarget } from "./crafting";
import type { CommandFailure, GameCommand } from "./game";
import type { DropId, ItemPlace, ItemStack, ItemTarget } from "./inventory";
import type { Blackout, PlayerPresence } from "./player";
import type { PlacedId } from "./placed";
import type { BundleId, KeptItems } from "./save";
import type { QuestStatus } from "./story";
import type { ClockState } from "./time";
import type { BasinLevel } from "./water";
import type {
  DecisionId,
  DecisionOptionId,
  DialogId,
  ObjectId,
  PlayerId,
  QuestId,
  QuestStepId,
  RadioMessageId,
  ItemId,
  RecipeId,
  StationId,
  TileId,
  TilePos,
  Vec2,
  VoiceId,
} from "./world";

/** Ereignis eines bestimmten Spielers. Ob es der eigene ist, sagt der Vergleich mit `GameHandle.localPlayer`. */
interface ByPlayer {
  player: PlayerId;
}

/** Ereignis eines Gestrandeten. `at` ist die Mitte seiner Unterkante. */
interface OfStranded {
  actor: ActorId;
  species: SpeciesId;
  at: Vec2;
}

/** Ereignis eines Bosses. `at` ist die Mitte seiner Unterkante. */
interface OfBoss {
  boss: ObjectId;
  kind: BossId;
  at: Vec2;
}

/** Alles, was im Spiel passiert und Anzeige, Klang oder Inszenierung angeht. */
export interface GameEventMap {
  /** Das Meer beginnt zu sinken. */
  waterLoweringStarted: { sluice: ObjectId; fromY: number; toY: number; durationSeconds: number };
  /** Der Pegel sinkt. Kommt während des Absenkens in jedem Rechenschritt, `progress` läuft von 0 bis 1. */
  waterLevelChanged: { surfaceY: number; progress: number };
  waterLoweringFinished: { sluice: ObjectId; surfaceY: number };
  /** Aus einem geöffneten Becken fällt Wasser. `at` ist die Öffnung, `cells` so viele Felder sind herausgelaufen. */
  waterSpilled: { at: TilePos; cells: number };
  /** Jemand hat am Handrad gedreht, und das Becken läuft leer oder voll, auch mittendrin andersherum. */
  wheelTurned: ByPlayer & { wheel: ObjectId; to: BasinLevel };
  /** Das Rad dreht leer: Es kommt kein Wasser mehr nach. */
  wheelStuck: ByPlayer & { wheel: ObjectId };
  /** Das Becken ist ganz voll oder ganz leer. */
  basinSettled: { wheel: ObjectId; to: BasinLevel };

  /**
   * Alle haben geschlafen, und die Zeit ist gesprungen. Verschlafene Stunden schlagen nicht. Wer genau zur vollen Stunde aufwacht, hört
   * sie gleich danach.
   */
  timeSlept: { from: ClockState; to: ClockState };
  /** Die Figur hat sich ins Bett oder am Rastplatz zum Dösen hingelegt. */
  playerLayDown: ByPlayer & { isBed: boolean };
  /** Volle Stunde, `hour` von 0 bis 23. */
  hourStruck: { day: number; hour: number };

  /** Gefunden und im Inventar gelandet. Was nicht hineinpasst, zählt nicht mit, es kommt als `itemDropped`. `at`: Mitte des Tiers, aus dem es kommt, nur bei `loot`. `mark`: dessen Merkmal. */
  itemCollected: ByPlayer & ItemStack & { source: "mined" | "pickup" | "gift" | "loot"; at?: Vec2; mark?: string };
  /** `isFine`: gut gelungen. */
  itemCrafted: ByPlayer & { recipe: RecipeId; result: ItemStack; isFine?: boolean };
  /** Umgeräumt, `to` ist der Platz, an dem es jetzt liegt. Auch beim Anziehen und Ablegen. */
  itemMoved: ByPlayer & ItemStack & { from: ItemPlace; to: ItemPlace };
  itemsSorted: ByPlayer & { in: ItemTarget };
  /** Liegt jetzt in der Welt. `noSpace`: Es passte nicht hinein, sonst hat es jemand weggeworfen. */
  itemDropped: ByPlayer & ItemStack & { drop: DropId; at: Vec2; noSpace: boolean };
  /** Jemand hat etwas aufgehoben, das schon in der Welt lag. Dafür kommt kein `itemCollected`. `left`: So viel blieb liegen. */
  dropCollected: ByPlayer & ItemStack & { drop: DropId; left: number };
  /** Etwas passt nicht mehr hinein. Kommt erst wieder, wenn dazwischen Platz war, außer jemand versucht mit der Taste, einen Fund zu nehmen: dann jedes Mal. */
  bagFull: ByPlayer & { item: ItemId };
  tileMined: ByPlayer & TilePos & { tile: TileId };
  /** „Ich stecke fest“ hat die Figur versetzt. */
  playerUnstuck: ByPlayer & { from: Vec2; to: Vec2 };
  tileBuilt: ByPlayer & TilePos & { tile: TileId };
  /** Tür geöffnet oder geschlossen, Wegzeichen gedreht. Bei zwei Feldern Höhe zählt das untere. */
  tileTurned: ByPlayer & TilePos & { from: TileId; to: TileId };
  /** Die Tür geht nicht zu, weil jemand oder etwas darin steht. */
  tileTurnBlocked: ByPlayer & TilePos & { tile: TileId };

  playerJumped: ByPlayer;
  /** `speed` in Feldern pro Sekunde beim Aufkommen. */
  playerLanded: ByPlayer & { speed: number };
  playerEnteredWater: ByPlayer;
  playerLeftWater: ByPlayer;
  /** Einmal pro Tauchgang, sobald die Warnschwelle aus content/spielwerte.json unterschritten ist. */
  airLow: ByPlayer & { airSeconds: number };
  /**
   * Die Figur wird ohnmächtig und liegt noch am Unglücksort. Wie lange, steht in `PlayerState.blackout`.
   * Ein Gespräch, das sie angefangen hat, ist damit abgebrochen. Dafür kommt kein `dialogEnded`.
   */
  playerBlackedOut: ByPlayer & Pick<Blackout, "cause">;
  /** Die Luft war zu Ende, die Figur ist wieder im Hafen. Kommt zusammen mit `playerWokeUp`. */
  airDepleted: ByPlayer;
  /** Die Figur ist nach einer Ohnmacht am sicheren Ort aufgewacht, egal wodurch sie ohnmächtig wurde. */
  playerWokeUp: ByPlayer & Pick<Blackout, "cause">;
  /** Kommt vor `playerWokeUp`, aber nur, wenn etwas liegen bleibt. */
  bundleDropped: ByPlayer & { bundle: BundleId; position: Vec2; items: readonly ItemStack[] };
  /**
   * `owner` hat das Bündel verloren, `player` hat es jetzt. Dafür kommt kein `itemCollected`, das Material war schon einmal gefunden. `left`: Das passte
   * nicht mehr hinein und liegt weiter da. Fehlt es, ist das Bündel weg.
   */
  bundleCollected: ByPlayer & { bundle: BundleId; owner: PlayerId; items: readonly ItemStack[]; left?: readonly ItemStack[] };
  playerPresenceChanged: ByPlayer & { presence: PlayerPresence };

  /** Die Figur holt aus. Ob leicht oder schwer, steht erst bei `attackSwung` fest. */
  attackWoundUp: ByPlayer & { weapon: ItemId };
  /** Der Schlag geht los, oder das Geschoss fliegt. */
  attackSwung: ByPlayer & { weapon: ItemId; heavy: boolean };
  /** Der Schlag oder Schuss ist vorbei und hat niemanden getroffen. */
  attackMissed: ByPlayer & { weapon: ItemId; heavy: boolean };
  /** Der Schlag trifft Fels oder Boden. `at` ist die Stelle, `tile` was dort ist. Fels am Rand der Welt hat keine Kachel. */
  groundStruck: ByPlayer & { weapon: ItemId; heavy: boolean; at: Vec2; tile: TileId | null };
  playerDodged: ByPlayer;
  /** `by` hat getroffen. `from` ist die Stelle, von der der Stoß kommt. `health` ist, was bleibt. */
  playerHurt: ByPlayer & { by: SpeciesId; damage: number; health: number; from: Vec2 };
  /** Einen Angriff von `by` abgefangen: kein Schaden, kein Stoß. `from` wie bei `playerHurt`. Trifft der Gegenschlag, folgt `strandedHit`. */
  attackCaught: ByPlayer & { weapon: ItemId; by: SpeciesId; from: Vec2 };
  /** Das Leben ist unter ein Viertel gefallen. Kommt erst wieder, wenn es dazwischen darüber war. */
  healthLow: ByPlayer & { health: number };
  foodEaten: ByPlayer & { food: ItemId };
  /** Ein Guss Wasser landet. `cells` sind die Felder, die er nass macht. */
  waterPoured: ByPlayer & { gadget: ItemId; at: Vec2; cells: readonly TilePos[] };
  gadgetFilled: ByPlayer & { gadget: ItemId };
  /** Nichts mehr drin, und kein Wasser in Reichweite. */
  gadgetEmpty: ByPlayer & { gadget: ItemId };
  /** Die Hangklemme sitzt bei `at`. Mit `actor` hält sie dieses Tier, sonst seilt sich die Figur ab. */
  clampSet: ByPlayer & { gadget: ItemId; at: Vec2; actor?: ActorId };
  /** Die Klemme ist wieder frei und kommt mit einem Ruck zurück. */
  clampLoosened: ByPlayer & { gadget: ItemId; at: Vec2 };
  /** Der Prallkeil steht. */
  wedgeSet: ByPlayer & TilePos & { gadget: ItemId; placed: PlacedId };
  /** Ein Rollender ist an ihm abgeprallt, und er ist umgeklappt. Dazu kommt `strandedCrashed`. */
  wedgeFolded: OfStranded & { placed: PlacedId };
  /** Jemand hat ihn wieder aufgerichtet. */
  wedgeRaised: ByPlayer & { placed: PlacedId };
  /** Der Steg ist unter jemandem zur Rampe gekippt und eingerastet. */
  tiltStepTipped: ByPlayer & TilePos & { placed: PlacedId };
  /** Unten ist etwas im Weg, er bleibt flach. */
  tiltStepStuck: ByPlayer & TilePos & { placed: PlacedId };
  /** Jemand hat ihn zurückgestellt. */
  tiltStepRaised: ByPlayer & TilePos & { placed: PlacedId };
  /** Der hohle Stein schlägt laut auf. Im Wasser ist er still. */
  lureStoneStruck: { placed: PlacedId; at: Vec2 };
  /** Jemand hat das Andenken berührt. `from`: Von dieser Seite kam er, -1 ist links. */
  mementoRung: ByPlayer & TilePos & { placed: PlacedId; from: -1 | 1 };
  /** Was zu diesem Ausgang gehört, können ab jetzt alle bauen. */
  lessonLearned: ByPlayer & { boss: BossId; option: DecisionOptionId };
  difficultyChanged: ByPlayer & { difficulty: Difficulty };
  /** Etwas mit eigenem Zustand steht jetzt da, siehe `PlacedState`. */
  fixtureBuilt: ByPlayer & TilePos & { placed: PlacedId; item: ItemId };
  /** Wieder abgebaut, das Ding liegt in der Tasche. */
  fixtureTaken: ByPlayer & TilePos & { placed: PlacedId; item: ItemId };
  /** Jemand hat eine Truhe geöffnet. */
  storageOpened: ByPlayer & { storage: PlacedId };
  itemsStored: ByPlayer & { storage: PlacedId; items: readonly ItemStack[] };
  itemsTaken: ByPlayer & { storage: PlacedId; items: readonly ItemStack[] };
  /** Gleich nach dem Laden, wenn nicht mehr alles in die Tasche passte. Kommt je Stand nur einmal. */
  itemsKept: KeptItems;
  /** Die Figur ruht sich aus und wacht künftig hier auf. */
  restPlaceUsed: ByPlayer & { restPlace: PlacedId };
  stationBuilt: ByPlayer & { station: StationId };
  /** Jemand hat mit `interact` das Craften an einem Werkplatz geöffnet. */
  stationOpened: ByPlayer & { placed: PlacedId; station: StationId };
  /** Ausgebaut, `level` ist die neue Stufe. */
  stationUpgraded: ByPlayer & { placed: PlacedId; station: StationId; level: number };
  /** Ab jetzt können alle diese Rezepte. `player` hat es ausgelöst. */
  recipesLearned: ByPlayer & { recipes: readonly RecipeId[]; by: RecipeWay["by"] };
  /** Ein Stück ist verbessert, `upgrades` mal insgesamt. */
  itemUpgraded: ByPlayer & { item: ItemId; upgrades: number; isFine: boolean };
  /** Nachgebessert und jetzt gut gelungen. */
  itemRefined: ByPlayer & { item: ItemId };

  workStarted: ByPlayer & { work: WorkTarget; placed: PlacedId };
  /** Ein Schlag. `left`: So viele braucht es noch. */
  workStruck: ByPlayer & { result: BlowResult; left: number };
  /** Heiß genug, es geht weiter. */
  workHeated: ByPlayer;
  /** Kalt geworden oder mit Absicht zurückgelegt, es liegt wieder im Feuer. */
  workCooled: ByPlayer;
  /** Fertig. Danach kommt `itemCrafted`, `itemUpgraded` oder, nur wenn es diesmal gut gelungen ist, `itemRefined`. */
  workFinished: ByPlayer & { work: WorkTarget; isFine: boolean };
  /** Aufgehört, das Material ist noch da. `missingItems`, `noSpace`: Beim letzten Schlag fehlte inzwischen etwas. */
  workStopped: ByPlayer & { reason: "left" | "hurt" | "missingItems" | "noSpace" };

  /** Ein Angriff kündigt sich an. Er kommt nach `seconds`, wenn ihn nichts unterbricht. */
  strandedAnnounced: OfStranded & { seconds: number };
  strandedAttacked: OfStranded;
  /** Im Rollen gegen etwas Festes geprallt. `side`: Dort steht es, -1 links, 1 rechts. Danach liegt er offen. */
  strandedCrashed: OfStranded & { side: -1 | 1 };
  /**
   * Ein Treffer eines Spielers. `isLast`: Das war der letzte, er wirkt doppelt so stark. `tug` gibt es nur, wenn die Waffe zieht:
   * `pulled` holt ihn heran und wirft ihn um. `braced`: Er lag eben erst, stemmt sich dagegen und bleibt stehen. `isCounter`: der
   * Gegenschlag nach dem Abfangen, im selben Augenblick wie `attackCaught`.
   */
  strandedHit: OfStranded &
    ByPlayer & { weapon: ItemId; heavy: boolean; damage: number; crusted: boolean; weakSpot: boolean; isLast: boolean; tug?: "pulled" | "braced"; isCounter?: boolean };
  /** `cracked`: Ein schwerer Treffer mehr, sie hält noch. `broken`: aufgeschlagen. `dissolved`: vom Wasser gelöst. `returned`: wieder ganz. */
  crustChanged: OfStranded & { change: "cracked" | "broken" | "dissolved" | "returned" };
  /** War trocken und ist jetzt nass. Wie lange, steht in `StrandedState.wetSeconds`. */
  strandedSoaked: OfStranded;
  strandedDried: OfStranded;
  /** Umgeworfen, heruntergeholt oder an der Leine. */
  strandedDowned: OfStranded;
  /** Besiegt oder gerettet. Die Beute kommt je Spieler als `itemCollected` mit `source: "loot"`. */
  strandedSettled: OfStranded & Pick<EncounterState, "outcome">;
  /** Das Meer ist fort, und er liegt da. */
  bossStranded: OfBoss;
  /** Der Kampf beginnt, zum ersten Mal oder wieder. Nach `seconds` steht er. */
  bossWoke: OfBoss & { section: number; seconds: number };
  /** Ein Angriff kündigt sich an. Er kommt nach `seconds`. */
  bossAnnounced: OfBoss & { attack: BossAttackId; seconds: number };
  bossAttacked: OfBoss & { attack: BossAttackId };
  /** Nach dem Angriff: Er liegt so lange offen. */
  bossOpened: OfBoss & { seconds: number };
  /** Im Lauf gegen etwas geprallt. Eine Säule bricht dabei, `pillar` ist ihr Platz. `counts`: Dieser Aufprall hat ihm geschadet. */
  bossBumped: OfBoss & { side: -1 | 1; on: "pillar" | "wall"; pillar?: number; counts: boolean };
  /** Ein Stein oder eine neue Säule löst sich. `at` ist die Stelle, an der das nach `seconds` aufschlägt. */
  rockLoosened: { at: Vec2; seconds: number; pillar?: number };
  rockLanded: { at: Vec2; pillar?: number };
  /** Ein Treffer eines Spielers. `glanced`: Dort ist er gerade nicht zu verletzen, es prallt ab. `isLast`: Der Abschnitt ist damit vorbei. */
  bossHit: OfBoss & ByPlayer & { weapon: ItemId; heavy: boolean; damage: number; crusted: boolean; weakSpot: boolean; glanced: boolean; isLast: boolean };
  bossCrustChanged: OfBoss & { change: "cracked" | "broken" | "dissolved" | "returned" };
  bossSoaked: OfBoss;
  bossDried: OfBoss;
  /** `section` ist geschafft, `seconds` lang ist Ruhe. */
  bossSectionEnded: OfBoss & { section: number; seconds: number };
  bossSectionStarted: OfBoss & { section: number };
  /** Niemand ist mehr da. Er wartet und beginnt beim nächsten Mal bei `section`. `isLoss`: Alle sind gefallen, zum `losses`-ten Mal. */
  bossWaits: OfBoss & { section: number; isLoss: boolean; losses: number };
  /** Der Kampf ist vorbei, die Wahl beginnt. */
  bossYielded: OfBoss;
  /** Eine Hand auf eine Antwort gelegt oder zurückgezogen. */
  bossVoteChanged: OfBoss & ByPlayer & { fate: BossFate | null };
  /** Alle wollen dasselbe. Ab hier gibt es kein Zurück. */
  bossFateChosen: OfBoss & { fate: BossFate };
  /** Erlegt oder daheim angekommen. */
  bossSettled: OfBoss & { fate: BossFate };
  /** Was jemand in der Arena gebaut hat, ist wieder in der Tasche. `cells` sind die Felder, an denen es stand. */
  buildingsReturned: ByPlayer & { items: readonly ItemStack[]; cells: readonly TilePos[] };
  /** Ein Geschoss hat etwas Festes, das Wasser oder jemanden getroffen. Was es war, steht in `on`. */
  projectileLanded: { projectile: ProjectileKind; at: Vec2; on?: "ground" | "water" | "stranded" | "boss" | "player" };

  /** `interact` an einem Objekt. Die UI des eigenen Spielers öffnet daraufhin das passende Fenster. */
  objectUsed: ByPlayer & { object: ObjectId };
  /** Kommt bei jedem Befehl `tuneRadio`, auch wenn auf der Frequenz niemand sendet. */
  radioTuned: ByPlayer & { radio: ObjectId; frequency: number };
  sluiceRepaired: ByPlayer & { sluice: ObjectId };
  /** Ein Spieler stimmt dem Öffnen zu oder nimmt die Zustimmung zurück. */
  sluiceConsentChanged: ByPlayer & { sluice: ObjectId; consent: boolean };
  /** Alle haben zugestimmt. Ab hier gibt es kein Zurück. */
  sluiceOpened: { sluice: ObjectId };
  voiceFound: ByPlayer & { voice: VoiceId };

  /** Ein Funkspruch ist eingegangen, alle hören ihn. Der Text steht in content/texte/funk.json. */
  radioMessageReceived: { message: RadioMessageId };
  dialogStarted: ByPlayer & { dialog: DialogId };
  dialogEnded: ByPlayer & { dialog: DialogId };
  decisionMade: { decision: DecisionId; option: DecisionOptionId };
  questStarted: { quest: QuestId };
  questStepDone: { quest: QuestId; step: QuestStepId };
  questEnded: { quest: QuestId; status: Exclude<QuestStatus, "active"> };

  /** Ein Befehl ging nicht. Die UI des betroffenen Spielers sagt, warum. */
  commandRejected: ByPlayer & { command: GameCommand; reason: CommandFailure };

  /** Nur allein, siehe `GameHandle.setPaused`. */
  gamePaused: Record<never, never>;
  gameResumed: Record<never, never>;
  gameSaved: { savedAt: string };
  /** Das automatische Speichern klappt nicht mehr, etwa weil der Speicher voll ist. Kommt erst nach dem nächsten `gameSaved` wieder. */
  saveFailed: Record<never, never>;
}

export type GameEventName = keyof GameEventMap;

/** Ereignis als Datensatz, so wie es ein Rechenschritt liefert. */
export type GameEvent = {
  [K in GameEventName]: { readonly name: K; readonly payload: Readonly<GameEventMap[K]> };
}[GameEventName];

export type GameEventHandler<K extends GameEventName> = (payload: Readonly<GameEventMap[K]>) => void;
export type Unsubscribe = () => void;

/** Zuhören darf jeder. Auslösen darf nur die Spiellogik. */
export interface GameEvents {
  on<K extends GameEventName>(name: K, handler: GameEventHandler<K>): Unsubscribe;
}
