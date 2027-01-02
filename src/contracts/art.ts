import type { ActorAction } from "./actors";
import type { BossDef } from "./boss";
import type { AttackAction, ProjectileKind, SpeciesDef } from "./combat";
import type { ItemDef, MapObject, TileDef } from "./content";
import type { ForgeTuning, HandiworkState } from "./crafting";
import type { PieceState } from "./inventory";
import type { LandscapeArt } from "./landscape";
import type { PlayerPose } from "./player";
import type { ItemId, StationId, TileId, Vec2 } from "./world";

/**
 * Grafik ist reine Pixelberechnung: Die Funktionen liefern Bilddaten, die Engine macht Texturen daraus.
 * Dadurch lässt sich Grafik ohne Browser testen. Gleiche Eingabe muss gleiche Pixel ergeben.
 */
export interface PixelImage {
  readonly width: number;
  readonly height: number;
  /** RGBA, 4 Bytes pro Pixel, zeilenweise von oben links. Länge: width * height * 4. */
  readonly data: Uint8ClampedArray<ArrayBuffer>;
}

/** Jede Kachel gibt es in so vielen Varianten, damit Flächen nicht gleichförmig wirken. */
export const TILE_VARIANTS = 4;

/** Zustand eines Objekts, soweit er das Bild ändert. */
export type ObjectCondition = "default" | "repaired" | "opened";

export interface PlayerLook {
  /** Platz in `GameState.players`, 0 bis MAX_PLAYERS - 1. Dieselbe Person sieht auf jedem Gerät gleich aus. */
  readonly slot: number;
  /** Ist das die eigene Figur auf diesem Gerät? */
  readonly local: boolean;
  /** Die Luft wird knapp, siehe `airLow`: Die Figur greift sich an den Hals. */
  readonly breathless?: boolean;
  /**
   * Sie bewegt sich entgegen ihrem Blick. Zählt bei `run`, `jump` und `fall`, auch beim Essen im Gehen. Der Blick geht weiter nach
   * rechts, die Bilder laufen vorwärts ab: Die Schritte rückwärts sind schon gemalt.
   */
  readonly backward?: boolean;
  /** Wohin der Kopf beim Schwimmen schaut, liegend und aufrecht. Fehlt es: geradeaus. Mit Boden unter den Füßen dreht sich die ganze Figur, auch unter Wasser. */
  readonly gaze?: SwimGaze;
  /** Waffe, Spitzhacke oder was sie sonst gerade gewählt hat. Fehlt es, hat die Figur nichts in der Hand. Kleines und Möbel hält sie vor sich. */
  readonly holds?: ItemId;
  /** Bossstück, das an der Waffe in der Hand sitzt und ihr etwas Neues gibt. Was nicht an sie passt, sieht man nicht. */
  readonly fitted?: ItemId;
  /** Was mit dem Ding in der Hand geschehen ist, siehe `PieceState`. Am Beschlag sieht man das Verbesserte, am eigenen Zeichen das gut Gelungene. */
  readonly piece?: PieceState;
  /** Die Tasche auf dem Rücken, wie `PlayerState.bag`. Fehlt sie oder hat sie kein Bild, trägt die Figur ihren kleinen Tornister. */
  readonly bag?: ItemId;
  /** Kleidung, je Platz ein Teil. Was fehlt oder noch kein Bild hat, sieht man nicht. */
  readonly wears?: WornClothes;
  /** Die Kleidung ist noch nass, weil die Figur gerade aus dem Wasser kommt: Der Stoff ist dunkel und tropft. Beim Schwimmen ist er es immer. */
  readonly soaked?: boolean;
  /** Geht der Haltung vor. */
  readonly action?: FigureAction;
}

/** `null`: Der Platz ist leer. `light` hängt am Gürtel. */
export type WornClothes = Readonly<Partial<Record<"head" | "chest" | "legs" | "feet" | "light", ItemId | null>>>;

/** Richtung im Bild, also bevor die Engine spiegelt: `front` ist rechts, `back` links, egal wohin der Körper schwimmt. */
export type SwimGaze = "front" | "front-up" | "up" | "back-up" | "back" | "back-down" | "down" | "front-down";

/**
 * Was die Figur im Kampf tut. Die Bilder dazu laufen nicht im Kreis: Die Engine verteilt sie gleichmäßig über die Dauer, beim
 * Angriff über die der Phase. So passt jede Haltung zum Treffer, auch wenn sich die Zahlen ändern. Beim Ausholen steht noch nicht
 * fest, ob der Schlag schwer wird: Es zählt immer die Dauer des schweren, der leichte bricht früher ab. Fliegt ein Geschoss, bleibt
 * in `strike` das letzte Bild stehen.
 */
export type FigureAction =
  | {
      readonly kind: "attack";
      readonly weapon: ItemId;
      readonly heavy: boolean;
      readonly phase: AttackAction["phase"];
      readonly aim: AimDirection;
      /** Für Waffen, die schwer abfangen statt zuzuschlagen: Sie hat gerade etwas abgefangen, `recover` ist der Gegenschlag. Fehlt es, ging er ins Leere. */
      readonly caught?: boolean;
    }
  | { readonly kind: "pour"; readonly gadget: ItemId; readonly phase: "windup" | "recover"; readonly aim: AimDirection }
  | { readonly kind: "fill"; readonly gadget: ItemId }
  | { readonly kind: "eat"; readonly food: ItemId }
  /** Rammt ein Ding aus Beute vor sich in den Boden. Im ersten Bild hält sie es noch, danach steht es in der Welt. */
  | { readonly kind: "place"; readonly gadget: ItemId }
  /** Richtet einen umgeklappten Prallkeil auf. `behind`: Er liegt hinter ihr, das macht sie mit der Ferse. */
  | { readonly kind: "raise"; readonly behind: boolean }
  /**
   * Seilt sich ab, mit dem Gesicht zur Wand. Diese Bilder laufen im Kreis: `moving` je zwei Felder Weg einmal, sonst alle zwei
   * Sekunden. `wall`: Vor den Füßen ist Fels, an dem sie sich abstützt. Die Leine kommt von `GadgetArt.ropeHand` herauf.
   */
  | { readonly kind: "rope"; readonly moving: boolean; readonly wall: boolean }
  /** Schiebt etwas Rundes vor sich her, das bis zur Hüfte reicht. Diese Bilder laufen im Kreis, `moving` wie beim Gehen. */
  | { readonly kind: "push"; readonly moving: boolean }
  | { readonly kind: "dodge" }
  | { readonly kind: "hurt" };

/** Grobe Richtung für die Haltung. Getroffen wird genau dort, wohin man zielt. */
export type AimDirection = "up" | "level" | "down";

/**
 * Kurzer Effekt an einer Stelle. `chips`: Splitter. `splash`: Wasser trifft auf. `slime`: Spucke zerplatzt. `crumble`: Ein mürbes
 * Feld zerbricht, mittig auf dem Feld.
 *
 * Treffer auf Gestrandete: `crust` staubt nur, die Kruste hält. `shatter`: Sie bricht, mittig auf dem Tier. `flesh` trifft das
 * weiche Tier. `heavy` kommt bei einem voll ausgeholten Schlag dazu und lässt in der Mitte Platz für die anderen.
 *
 * `caught`: Eine Waffe fängt einen Angriff ab, mittig auf der Stelle, an der er aufs Holz trifft. Rechts steht, wer angriff.
 *
 * `weak`: Der Treffer saß an der Schwachstelle. Kommt zu `flesh` dazu, an derselben Stelle, und lässt in der Mitte Platz dafür.
 */
export type EffectKind = "chips" | "dust" | "splash" | "slime" | "crumble" | "crust" | "shatter" | "flesh" | "heavy" | "caught" | "weak";

/** Zustand eines Gestrandeten, soweit er das Bild ändert. */
export interface StrandedLook {
  /** Bei `idle`, `down` und beim Rollen (`attack` der Art `roll`) laufen die Bilder im Kreis, sonst verteilt die Engine sie über die Dauer der Phase. */
  readonly phase: ActorAction["phase"];
  readonly moving: boolean;
  /** `cracked`: Haarrisse, bei Kleinen kurz im Augenblick des Brechens. `fading`: Sie kommt gleich wieder, matte Kristalle. `none`: Es ist gerade keine da. */
  readonly crust: "whole" | "cracked" | "fading" | "none";
  readonly wet: boolean;
  /** Hängt an der Decke. Das Bild steht dann mit der Oberkante an ihr. */
  readonly clinging: boolean;
  /** Kurz nach einem Treffer. */
  readonly hurt: boolean;
  readonly rescued: boolean;
  /** Eines aus `SpeciesDef.marks`. Es muss auch unter der Kruste und im Wasser zu erkennen sein. */
  readonly mark?: string;
}

/** Was Licht und Farben der Welt bestimmt. */
export interface Moment {
  /** Läuft beim Absenken von 0 (nass) bis 1 (trocken). */
  readonly dryness: number;
  /** Siehe `ClockState.minuteOfDay`. */
  readonly minuteOfDay: number;
}

/** Farben als 0xRRGGBB. */
export interface Atmosphere {
  readonly sky: number;
  readonly water: number;
  /** Deckkraft des Wassers vor der Welt, 0 bis 1. Mit `landscape` nur eine dünne Schicht, dort ist Nasses schon so gemalt. */
  readonly waterAlpha: number;
}

/** Aussehen eines Bosses. Welche Haltungen er hat, steht in `BossArt.frames`. */
export interface BossLook {
  readonly pose: string;
  /** Das Meer ist noch da. */
  readonly inSea: boolean;
  readonly crust: StrandedLook["crust"];
  readonly wet: boolean;
  /** Kurz nach einem Treffer. */
  readonly hurt: boolean;
  /** So oft ist er schon aufgeprallt, höchstens dreimal. */
  readonly damage?: 0 | 1 | 2 | 3;
  /** Womit die Haltung davor aufhörte, wo es dafür mehrere Möglichkeiten gibt. */
  readonly after?: "hammer" | "sweep" | "rest";
  /** Für den Aufprall: Auf diesem Bild des Rollens geschah er. */
  readonly impactFrame?: number;
}

/**
 * Bilder eines Bosses, alle gleich groß, Blick nach rechts, Füße mittig auf der Unterkante. Er ist groß, darum entsteht jedes Bild
 * einzeln: Die Engine malt je Spielbild höchstens eines und hebt nur auf, was sie bald braucht.
 */
export interface BossArt {
  /** Wie viele Bilder jede Haltung hat. */
  readonly frames: Readonly<Record<string, number>>;
  /** Vor dem ersten Bild einmal durchlaufen, ein Schritt je Spielbild. */
  prepare(): Iterator<unknown, unknown>;
  /** `danger`: Leuchtbild genau darüber, wie bei `drawDanger`. */
  draw(look: BossLook, index: number): { readonly image: PixelImage; readonly danger?: PixelImage };
  /** Was im Meer um ihn herumschwimmt, läuft im Kreis, etwa 16 Bilder je Sekunde. Mitte und Unterkante wie bei ihm, nie gespiegelt. */
  readonly company?: { readonly frames: number; draw(index: number): PixelImage };
  /** Säulen und fallende Steine seiner Arena. Fehlt es, malt die Engine einfache. */
  readonly stones?: BossStonesArt;
}

/** Je `seed` ein eigenes Stück. Alle stehen mittig auf ihrer Unterkante, nur der Stein dreht sich um seine Mitte. */
export interface BossStonesArt {
  /** Von der Decke bis zum Boden, `height` Bildpunkte. */
  pillar(height: number, seed: number): PixelImage;
  /** Was stehen bleibt, wenn sie bricht. So breit wie sie. */
  stump(seed: number): PixelImage;
  rock(seed: number): PixelImage;
  /** Zeigt am Boden, wo gleich etwas aufschlägt, `width` Bildpunkte breit. */
  warning(width: number): PixelImage;
}

/** Ausschnitt der Welt im Bild, in Feldern. */
export interface ViewRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Was gleich ins Bild fliegt, in Feldern und Sekunden. Holt der Schütze draußen erst aus, zählt die Richtung, in die er zielt. */
export interface IncomingFlight {
  readonly at: Vec2;
  readonly velocity: Vec2;
  /** So stark zieht es das Geschoss hinunter. Fehlt es, fliegt es geradeaus. */
  readonly gravity?: number;
}

export interface IncomingPlace {
  /** Punkt auf der Bildkante, in Feldern der Welt. */
  readonly x: number;
  readonly y: number;
  /** So viele Vierteldrehungen im Uhrzeigersinn: 0 linke Kante, 1 obere, 2 rechte, 3 untere. */
  readonly quarter: 0 | 1 | 2 | 3;
  /** Welches Bild aus `draw`. */
  readonly image: number;
}

/** Zeichen am Bildrand für Geschosse, die noch draußen sind. Es leuchtet wie alles, was Gefahr anzeigt. */
export interface IncomingArt {
  /** Von schwach zu stark. Alle gleich groß, für die linke Kante gemalt: Der Punkt aus `place` liegt links in der Mitte. */
  draw(): readonly PixelImage[];
  /** `null`: Es ist schon im Bild oder kommt in der nächsten Sekunde nicht herein. */
  place(flight: IncomingFlight, view: ViewRect): IncomingPlace | null;
}

/** Hangklemme und Prallkeil, wie sie in der Welt stehen. Alle Bilder einer Liste sind gleich groß. */
export interface GadgetArt {
  /**
   * Mittig auf der Unterkante seines Felds. `fold`: Von links ist etwas dagegen gerollt. Das erste Bild ist der Aufprall, im letzten
   * liegt er flach. `raise`: Er wird aufgerichtet, von flach bis aufrecht. Wird er frisch hingestellt, läuft das schnell ab.
   */
  drawWedge(): { readonly fold: readonly PixelImage[]; readonly raise: readonly PixelImage[] };
  /**
   * Mittig, die Unterkante liegt `depth` Bildpunkte im Fels. `bite`: Sie beißt zu, im letzten Bild sitzt sie. `slip`: Gleich gibt sie
   * nach, läuft im Kreis. Der Zug geht nach rechts. `eye`: Hier hängt die Leine, von der Mitte der Unterkante aus.
   */
  drawClamp(): { readonly bite: readonly PixelImage[]; readonly slip: readonly PixelImage[]; readonly eye: Vec2; readonly depth: number };
  /** Ein Stück Leine, liegend. Aneinandergereiht ist es so lang, wie man will. */
  drawRope(): PixelImage;
  /** Wo die Figur beim Abseilen die Leine hält, von der Mitte ihrer Füße aus, Blick nach rechts. */
  readonly ropeHand: Vec2;
}

/** Was man nach einem Boss baut. Liegt es am Boden, in der Hand oder in der Tasche, kommt es wie jedes andere Ding aus `drawLoot`, `drawPlayer` und den Symbolen. */
export interface SpoilsArt {
  /**
   * Steg an einer Wand, der zur Rampe kippt. Die Wand ist links. `fields`: So lang ist er. `drop`: So viele Felder sinkt sein Ende,
   * von 0,5 bis zu vier Fünfteln seiner Länge, steiler wird er nicht. `tip`: Er kippt, rastet im Bild `latch` ein und federt nach. `raise`: zurück, im letzten Bild liegt er
   * flach. `hinge`: Hier im Bild trifft seine Oberseite die Wand. `end`: von dort bis zur Oberkante der unteren Spitze. Alles in Bildpunkten.
   */
  drawTiltStep(fields: 1 | 2 | 3, drop: number): { readonly tip: readonly PixelImage[]; readonly latch: number; readonly raise: readonly PixelImage[]; readonly hinge: Vec2; readonly end: Vec2 };
  /**
   * Hohler Stein zum Anschieben. Alle Bilder mittig auf seiner Mitte, sein Halbmesser ist ein halbes Feld. `roll`: eine Umdrehung nach
   * rechts, das sind gut drei Felder Weg. Nach links laufen sie rückwärts. `reach`: So weit vor den Füßen liegt seine Mitte beim Schieben. `call`: ein Aufschlag, den Tiere hören, läuft einmal ab.
   */
  drawLureStone(): { readonly reach: number; readonly roll: readonly PixelImage[]; readonly call: readonly PixelImage[] };
  /** Andenken, mittig auf der Unterkante. `ring`: Jemand hat es von links berührt, läuft einmal ab. */
  drawMemento(): { readonly still: PixelImage; readonly ring: readonly PixelImage[]; readonly framesPerSecond: number };
}

/**
 * Ein Werkplatz zum Hinstellen in einer Stufe. Alle Bilder sind gleich groß, ihre Unterkante liegt auf dem Boden. Sie laufen im Kreis.
 *
 * Am besten steht er hinter dem Gelände wie der Nähtisch. Ist die Decke niedrig, geht das Rohr der Esse durch sie hindurch, statt vor ihr
 * zu hängen.
 */
export interface StationPicture {
  readonly frames: readonly PixelImage[];
  /** Nur, was selbst leuchtet, sonst durchsichtig. So viele Bilder wie `frames`, genau darüber und vor der Nacht. Leer: Nichts leuchtet. */
  readonly lights: readonly PixelImage[];
  readonly framesPerSecond: number;
  /** Linke Kante der Bilder, in Bildpunkten ab der linken Kante seines Felds (x,y). */
  readonly left: number;
  /** Licht auf die Umgebung wie bei einer Laterne, in Feldern ab der linken unteren Ecke seines Felds. `reach` wie `TileDef.light`. `null`: keins. */
  readonly shine: (Vec2 & { readonly reach: number }) | null;
}

/** Was `drawSmithing` wissen muss. Alle Zeiten in Sekunden. */
export type SmithView = {
  readonly look: PlayerLook;
  /** Das Ding, das entsteht oder besser wird. Seine Form zeigt sich mit jedem Schlag mehr. */
  readonly item: ItemId;
  /** Stufe der Esse. */
  readonly level: number;
  /** Läuft einfach weiter, etwa für den Schal. */
  readonly seconds: number;
  /** Seit jedem `workStruck` an diesem Stück, der älteste zuerst. Nach dem Laden dürfen die alten fehlen, leer genügt. */
  readonly sinceBlows: readonly number[];
  /**
   * Wie lange jeder Abschnitt vor diesem dauerte, der Reihe nach, Feuer und Amboss im Wechsel. Bei `workHeated`, `workCooled` und
   * `workFinished` kommt einer dazu, `workStarted` leert die Liste. Nach dem Laden fängt sie leer an. Fehlt sie ganz, springt der Hammer,
   * wenn das Eisen ohne Schlag kalt wird.
   */
  readonly phases?: readonly number[];
} & Pick<HandiworkState, "heat" | "blows" | "blowsNeeded"> &
  (
    | {
        /** Wie `HandiworkState.phase`. */
        readonly step: HandiworkState["phase"];
        /** Seit `workStarted`, `workHeated` oder `workCooled`, was zuletzt kam. */
        readonly sincePhase: number;
        readonly momentInSeconds: number | null;
        readonly tuning: Pick<ForgeTuning, "beatSeconds" | "windowSeconds">;
      }
    /** Nach `workFinished`: Sie schreckt das Stück ab und sieht es sich an. `heat` und `blows` sind die vom letzten Schlag, ihn mitgezählt. */
    | { readonly step: "done"; readonly isFine: boolean }
  );

export interface SmithPicture {
  /** Statt `drawPlayer`, mit Hammer, Zange und Eimer. Füße mittig auf der Unterkante, Blick immer nach rechts, nie gespiegelt. */
  readonly figure: PixelImage;
  /** Hier stehen die Füße, in Bildpunkten ab der linken Kante der Esse. Die Figur geht dabei zwischen Amboss und Feuer hin und her. */
  readonly feet: number;
  /** Glühendes Eisen, Funken und Dampf. Unterkante auf dem Boden, liegt vor der Figur und vor der Nacht. */
  readonly lights: PixelImage;
  /** Linke Kante von `lights`, in Bildpunkten ab der linken Kante der Esse. */
  readonly lightsLeft: number;
  /** Nach `done`: Alles ist gezeigt, die Figur steht wieder wie sonst. */
  readonly isOver: boolean;
}

export interface ArtProvider {
  /**
   * Die Figur an der Esse, ein Bild nach dem anderen. Zwanzig je Sekunde genügen. Geht die Figur weg oder wird sie getroffen, hört es
   * sofort auf. Fehlt es, steht sie nur davor.
   */
  drawSmithing?(view: SmithView): SmithPicture;
  /**
   * `isBusy`: Jemand arbeitet gerade hier oder hat eben etwas gecraftet, dann mindestens einen Durchgang lang. `null`: Für diesen
   * Werkplatz oder ohne diesen Eintrag gibt es noch kein Bild.
   */
  drawStation?(station: StationId, level: number, isBusy: boolean): StationPicture | null;
  /** Fehlt es, bleiben sie unsichtbar. */
  readonly spoils?: SpoilsArt;
  /** Fehlt es, bleiben sie unsichtbar. */
  readonly gadgets?: GadgetArt;
  /** Fehlt es, bleibt der Rand dunkel. */
  readonly incoming?: IncomingArt;
  /** Je Verhalten aus content/bosse.json. Fehlt es, bleibt der Boss unsichtbar. */
  readonly bosses?: Readonly<Partial<Record<BossDef["behavior"], BossArt>>>;
  /**
   * TILE_SIZE x TILE_SIZE Pixel. `wet`: Das Feld liegt unter dem Meeresspiegel, auch bei festen Feldern.
   * `variant` läuft von 0 bis TILE_VARIANTS - 1.
   */
  drawTile(tile: TileDef, wet: boolean, variant: number): PixelImage;
  /**
   * Steht diese Kachel als einzelnes Bild aus `drawTile` da, etwa eine Tür? Dann malt `LandscapeArt` ihr Feld wie ein leeres, und die
   * Engine setzt das Bild davor. Fehlt es, gehört jede Kachel zum Gelände.
   */
  isPiece?(tile: TileDef): boolean;
  /** Hängt oder steht diese Kachel an der Rückwand, etwa die Herdwand oder ein Regal? Dann gehört sie auch hinter alles, was aufgestellt ist. Sonst verdeckt sie Esse und Truhe. */
  isBackdrop?(tile: TileDef): boolean;
  /**
   * Bilder, während aus der Kachel `from` die Kachel `to` wird, etwa eine Tür, die aufschwingt. Sie laufen einmal ab, je Bild 0,05 s,
   * und stehen mittig auf der Unterkante des Felds aus `tileTurned`. Solange sie laufen, ersetzen sie dort die Kacheln, so hoch wie
   * das Bild. Fehlt es oder ist die Liste leer, wechselt die Kachel sofort.
   */
  drawTurn?(from: TileId, to: TileId, wet: boolean): readonly PixelImage[];
  /** Einzelbilder einer Bewegung, Blick nach rechts, alle gleich groß. Füße stehen mittig auf der Unterkante. */
  drawPlayer(pose: PlayerPose, look: PlayerLook): readonly PixelImage[];
  /** Steht mittig auf der Unterkante des Feldes. `null`: Dieses Objekt ist unsichtbar. */
  drawObject(object: MapObject, condition: ObjectCondition): PixelImage | null;
  /** Bündel nach einer Ohnmacht, steht mittig auf der Unterkante. Den Schein ringsum legt die Engine dazu. Fehlt es, zeigt sie ein eigenes. */
  drawBundle?(): PixelImage;
  /**
   * Gestrandeter, Blick nach rechts, alle Bilder gleich groß, Füße mittig auf der Unterkante. Fehlt es oder ist die Liste leer,
   * zeigt die Engine einen Umriss. Beim Gehen passt ein Durchgang der Bilder zu einem Feld Weg, sonst rutschen die Füße.
   * Beim Rollen (`attack` der Art `roll`) ist er eine Umdrehung, das sind vier Felder.
   */
  drawStranded?(species: SpeciesDef, look: StrandedLook): readonly PixelImage[];
  /**
   * Ein Stück Beute, das aus einem Tier springt, am Boden liegt und zur Figur fliegt. Liegt mittig auf der Unterkante. Fehlt es, nimmt
   * die Engine das Bild aus der Tasche.
   */
  drawLoot?(item: ItemDef, piece?: PieceState): PixelImage;
  /** Werkzeug im Schwung: Der Griff liegt links auf halber Höhe, einen Bildpunkt vom Rand, der Stiel waagrecht. So lang wie in der Hand der Figur. `null`: kein Bild. */
  drawTool?(item: ItemId, piece?: PieceState): PixelImage | null;
  /** Fliegt nach rechts, die Engine dreht es in die Flugrichtung. Die Leine zeichnet sie selbst. */
  drawProjectile?(kind: ProjectileKind): PixelImage;
  /**
   * Bilder eines Effekts, alle gleich groß. Sie laufen einmal ab, je Bild 0,06 s, mittig auf der Stelle. Blick nach rechts:
   * Links steht, wer zuschlägt. Fehlt es, streut die Engine eigene Teilchen.
   */
  drawEffect?(kind: EffectKind): readonly PixelImage[];
  /**
   * Leuchtbild zu `drawEffect`: nur, was selbst strahlt, sonst durchsichtig. So viele Bilder, so groß und an derselben Stelle wie
   * dort. Die Engine legt es genau darüber und vor Nacht und Nebel. Fehlt es oder ist die Liste leer, leuchtet nichts.
   */
  drawEffectLight?(kind: EffectKind): readonly PixelImage[];
  /**
   * Leuchtbild zu `drawStranded`: nur, was Gefahr anzeigt, also weißer Rand, Stern und Schlagbogen, sonst durchsichtig. So viele
   * Bilder, so groß und an derselben Stelle wie dort. Die Engine legt es genau darüber und vor Nacht und Nebel, dort dunkelt es
   * niemand ab. Was hier steht, braucht das Bild darunter nicht mehr. Fehlt es oder ist die Liste leer, leuchtet gerade nichts.
   */
  drawDanger?(species: SpeciesDef, look: StrandedLook): readonly PixelImage[];
  atmosphere(moment: Moment): Atmosphere;
  /** Gewachsenes Gelände, Hintergrund, Kulissen und Teilchen. Fehlt es, zeigt die Engine einzelne Kacheln. */
  readonly landscape?: LandscapeArt;
}
