import { IDLE_INPUT, STEP_SECONDS, type GameCommand, type InputSource, type MapObject, type MapObjectKind, type PlayerFocus, type PlayerState, type StationState, type StorageState } from "../contracts";
import { slotOf } from "../core/clothes";
import type { MountUi } from "../contracts/modules";
import { art } from "../art";
import { drawGlyph, drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { createByHandPanel } from "./byHand";
import { itemOfWork } from "./improving";
import { benchesFor } from "./benches";
import { placeText } from "./benchPane";
import { createLearnedNote } from "./learned";
import { createActionPresses, type Action } from "./actions";
import { createBag, type BagTab } from "./bag";
import { createBlackout } from "./blackout";
import { isPracticeRoom } from "../engine/practice/practiceRoom";
import { isTestWorld } from "../engine/testWorld";
import { createBossbar } from "./bossbar";
import { createBreath } from "./breath";
import { createCalm, createCalmPanel } from "./calm";
import { createChalk, createChalkLine } from "./chalk";
import { createChart } from "./chart";
import { createChest } from "./chest";
import { createCompass } from "./compass";
import { createDesk } from "./desk";
import { createDialog } from "./dialog";
import { button, el, onTap, pixelArt, setText, setVar } from "./dom";
import { createDot } from "./dot";
import { listenForFullscreen } from "./fullscreen";
import { createAlarm, rightClick, usesGadget } from "./fight";
import { createGuide } from "./guide";
import { createHands } from "./hands";
import { createHints, type Hand } from "./hints";
import { createHotbar } from "./hotbar";
import { createHud } from "./hud";
import { createIntro, type Intro } from "./intro";
import { createKeyboard } from "./keyboard";
import { mountLettering } from "./lettering";
import { createLifebars } from "./lifebars";
import { createLootSign } from "./loot";
import { createLoading } from "./loading";
import { createMover } from "./mover";
import { createMemory } from "./memory";
import { createMouse } from "./mouse";
import { firstMemories, firstSeen, newsOf, type News } from "./news";
import { createPauseMenu } from "./pause";
import chartStyles from "./chart.css?inline";
import pcStyles from "./pc.css?inline";
import deskStyles from "./desk.css?inline";
import pouchStyles from "./pouch.css?inline";
import plankStyles from "./plank.css?inline";
import { createPictures, sightBeside } from "./picture";
import { toScreen } from "./place";
import { defineCursors, drawChartSign, drawMenu, type CursorName } from "./pixels";
import { createNote } from "./note";
import { createObstacleSign } from "./obstacle";
import { spotOf } from "./origin";
import { createPin } from "./pin";
import { createPrompt } from "./prompt";
import { createQuestList } from "./quests";
import { createRadio, createRadioWindow } from "./radio";
import { createReadback } from "./readback";
import { createRotateHint, type RotateHint } from "./rotate";
import { createSavedSign } from "./savedsign";
import { createSavePanel } from "./saves";
import { createSizePanel } from "./size";
import { restView, whyAwake, type RestView } from "./sleep";
import { createSmithing } from "./smithing";
import { createSluice } from "./sluice";
import { stuckAnswer } from "./stuck";
import { createTooltip } from "./tooltip";
import { createTrajectory } from "./trajectory";
import { createActionPad, createStick } from "./touch";
import { withHeard } from "./talks";
import storyStyles from "./story.css?inline";
import styles from "./ui.css?inline";
import { createVolumePanel } from "./volume";
import { wheelLabel } from "./wheel";
import { countOf, crafterOf, dialogView, itemDef, miningRefusal, miningView, ownPlayer, pricedFor } from "./views";

/** Alles, was einen Klick selbst nimmt. Stick und Knopffläche sind am PC unsichtbar, dort geht die Maus in die Welt. */
const WINDOWS = "button, .framed, .cloth, .dialog, .pause, .chart, .rotate, .intro, .chip";

/** Umräumen. */
const MOVES: ReadonlySet<GameCommand["type"]> = new Set(["moveItem", "sendItem", "dropItem", "starItem"]);
/** Bei so wenigen freien Fächern sagt das Spiel einmal Bescheid. */
const FEW = 2;

const isWorld = (target: EventTarget | null) => !(target instanceof Element) || target.closest(WINDOWS) === null;

/** So viel Luft muss weg sein, bis der Hinweis am Ding über die Blasen steigt. Wer nur auf den Wellen wippt, taucht nicht. */
const UNDER_SECONDS = 0.5;

/** So lange nach dem Aufwachen ist das Bild noch dunkel. Solange steht kein Hinweis darauf, siehe `sleepShade.ts`. */
const WAKING_MS = 1100;

const isArmed = ({ fighter }: PlayerState) => fighter !== undefined && fighter.hand !== "tool";

export { mountStart } from "./start";

/** Maus, Tastatur, Daumenstick und Knöpfe liefern dieselbe Eingabe. Anzeige und Fenster lesen nur, was im Zustand steht. */
export const mountUi: MountUi = (root, game, saves, display, sound, locate, worldShown) => {
  const { content } = game;
  const page = document.documentElement;
  const listeners = new AbortController();
  const { signal } = listeners;

  const presses = createActionPresses(() => performance.now(), pressed);
  const stick = createStick();
  const pad = createActionPad(presses);
  const tooltip = createTooltip();
  const isTouch = () => root.dataset.controls === "touch";
  const calm = createCalm(() => localStorage, window.matchMedia("(prefers-reduced-motion: reduce)"), signal);
  const hud = createHud(game, calm, tooltip);
  const prompt = createPrompt(game, sleepOther, locate);
  const openWindow = () => sideWindows().find((window) => window.isOpen())?.node ?? null;
  /** Ein Fenster neben der Figur. Das Tuch liegt unter ihr, neben ihr bleibt dann alles frei. */
  const sideBox = () => (openWindow()?.classList.contains("cloth") ? null : (openWindow()?.getBoundingClientRect() ?? null));
  const clothBox = () => (openWindow()?.classList.contains("cloth") ? (openWindow()?.getBoundingClientRect() ?? null) : null);
  const radioBottom = () => (radio.node.classList.contains("hidden") ? 0 : radio.node.getBoundingClientRect().bottom);
  const overFigure = () => [clothBox(), breath.box(), prompt.box(), ...hints.boxes()];
  const around = { side: sideBox, ceiling: radioBottom, locate };
  const loot = createLootSign(game, { ...around, inTheWay: () => [...overFigure(), bossbar.box(), ...lifebars.boxes()] });
  const notes = createNote(game, { ...around, inTheWay: () => [...overFigure(), loot.box(), bossbar.box()] });
  const questBox = () => (quests.node.checkVisibility() ? quests.node.getBoundingClientRect() : null);
  const obstacle = createObstacleSign(game, () => [sideBox(), questBox(), ...overFigure(), loot.box(), bossbar.box(), ...lifebars.boxes()], locate);
  const { search } = window.location;
  const isTrial = isTestWorld(search) || isPracticeRoom(search);
  const memory = createMemory(game.state, saves?.slot, () => firstMemories(pricedFor(game), ownPlayer(game).inventory), () => (isTrial ? null : localStorage));
  let newsFor: readonly unknown[] = [];
  let latestNews: News = { items: new Set(), recipes: new Set() };
  const news = () => {
    const { inventory } = ownPlayer(game);
    const { owned, items, recipes } = memory.now();
    const known = pricedFor(game);
    const now = [inventory, owned, items, recipes, known];
    if (now.some((value, index) => value !== newsFor[index])) latestNews = newsOf(known, memory.now(), inventory);
    newsFor = now;
    return latestNews;
  };
  const hands = createHands(game);
  const hotbar = createHotbar(game, tooltip, hands, notes.show);
  const mover = createMover(game, hotbar, isWorld);
  const trajectory = createTrajectory(locate);
  const lifebars = createLifebars(game, calm, locate);
  const chalk = createChalk(game);
  const chalkLine = createChalkLine(chalk, game, locate);
  const bossbar = createBossbar(game, calm);

  const useTouch = (next: boolean) => {
    if (isTouch() === next && root.dataset.controls) return;
    // Tasche für Finger und Tasche für die Maus sind zwei Fenster. Wer wechselt, beginnt neu.
    closeSide();
    tooltip.hide();
    root.dataset.controls = next ? "touch" : "keys";
  };

  /** Taschen und Schleuse teilen sich den Platz rechts. Es ist immer nur ein Fenster offen. */
  const sideToggled = (opened: { close(): void } | null) => {
    for (const other of sideWindows()) if (opened && other !== opened) other.close();
    root.classList.toggle("side-open", sideWindows().some((window) => window.isOpen()));
    mouse.release();
    presses.releaseAll();
  };
  const sideWindows = () => [bag, desk, chest, sluice, radioWindow];
  const bag = createBag(game, (isOpen) => sideToggled(isOpen ? bag : null));
  const guide = createGuide(game, memory, () => compass);
  const desk = createDesk(game, { tooltip, hands, hotbar, mover, memory, guide, news, onToggle: (isOpen) => sideToggled(isOpen ? desk : null), release: releaseAll, locate });
  const learned = createLearnedNote(game);
  const smithing = createSmithing(game, notes.show, locate);
  const chest = createChest(game, { tooltip, hands, hotbar, mover, guide, showCraft: desk.showCraft, onToggle: (isOpen) => sideToggled(isOpen ? chest : null), release: releaseAll, say: notes.show, locate });
  const sluice = createSluice(game, hud, chalk, notes.show, (isOpen) => sideToggled(isOpen ? sluice : null));
  const radio = createRadio(game, calm, sound);
  const breath = createBreath(game, calm, isTouch, radio.node, locate);
  const radioWindow = createRadioWindow(game, radio, calm, notes.show, (isOpen) => sideToggled(isOpen ? radioWindow : null));
  function closeSide(): void {
    for (const window of sideWindows()) window.close();
  }
  const isSideOpen = () => root.classList.contains("side-open");
  const ownBag = () => (isTouch() ? bag : desk);

  const dialog = createDialog(game, (isOpen) => {
    root.classList.toggle("talking", isOpen);
    // Beides Mal: Der Druck, der ein Gespräch öffnet oder beendet, soll danach nichts mehr benutzen.
    mouse.release();
    presses.releaseAll();
    if (isOpen) closeSide();
  }, (id, ...heard) => memory.change({ talks: withHeard(memory.now().talks, id, [game.state.tick, ...heard]) }), locate);
  const compass = createCompass(game, calm, saves?.slot);
  const quests = createQuestList(game, compass, locate);
  const chart = createChart(game, calm, compass, chalk, (isOpen) => {
    root.classList.toggle("chart-open", isOpen);
    if (isOpen) closeSide();
    tooltip.hide();
    releaseAll();
  });
  const toggleChart = () => {
    if (chart.isOpen() || (!dialogView(game) && !ownPlayer(game).blackout)) chart.toggle();
  };
  const savePanel = saves ? createSavePanel(game, saves, isTouch, () => pause.open("saves")) : null;
  const savedSign = saves ? createSavedSign(game) : null;
  const blackout = createBlackout(game, () => {
    closeSide();
    tooltip.hide();
  });
  let intro: Intro | null | undefined;
  let rotate: RotateHint | undefined;
  /** Was das Spiel anhält und sich dabei selbst zeigt. Solange hier noch gebaut wird, ist offen, ob die Eröffnung kommt. */
  const isHeld = () => chart.isOpen() || rotate === undefined || rotate.isCovering() || Boolean(intro?.isOpen());
  const volume = sound ? createVolumePanel(sound) : null;
  const pause = createPauseMenu(game, quests.pauseNode, createReadback(game, memory, radio.unheard), savePanel, volume, createSizePanel(root, signal), createCalmPanel(root, calm, display), createByHandPanel(game), isHeld, () => {
    tooltip.hide();
    releaseAll();
  });

  const pin = createPin(game, memory, hud.chipsBottom, locate);
  const bagDot = createDot();
  const bagButton = button("square bag-button", texts.hud.bag, pixelArt(drawGlyph("bag"), 3), el("kbd", "", texts.bag.keys.craft), bagDot.node);
  onTap(bagButton, () => (isTouch() ? bag.open() : desk.toggle("craft")));
  const chartButton = button("square chart-button", texts.chart.open, pixelArt(drawChartSign(), 2), el("kbd", "", texts.chart.key));
  onTap(chartButton, toggleChart);
  const menuButton = button("square menu-button", texts.pause.menu, pixelArt(drawMenu(), 2), el("kbd", "", texts.bag.closeKey));
  onTap(menuButton, () => pause.open());

  let steeredWith: Exclude<Hand, "touch"> = "letters";
  const hints = createHints(
    game,
    () => (isTouch() ? "touch" : steeredWith),
    { stick: stick.show, jump: pad.buttons.jump.node, mine: pad.buttons.mine.node, build: pad.buttons.build.node },
    bagButton,
    hotbar.node,
    notes.show,
    locate,
  );

  const isOnPicture = createPictures(art);
  /**
   * Zeigt die Maus auf ein Ding, das ein Rechtsklick benutzt? Auf seinem Feld weiß es das Spiel. Vor dem nächsten zählt auch, was von
   * seinem Bild übersteht. `sight`: Das gilt auch für einen Ort zum Ansehen, wenn E gerade etwas anderes nähme.
   */
  const rightUse = (focus: PlayerFocus): { readonly isUse: boolean; readonly sight: MapObject | null } => {
    const player = ownPlayer(game);
    const { aim } = player.control.lastInput;
    const nearby = focus.nearbyObject === null ? undefined : objects.get(focus.nearbyObject);
    let sight: MapObject | null = null;
    const isOnSomething = () => {
      if (aim && nearby && isOnPicture(nearby, aim)) return true;
      sight = sightBeside(game, player, focus, isOnPicture);
      return sight !== null;
    };
    return { isUse: rightClick(player, focus, isOnSomething) === "interact", sight };
  };
  const mouse = createMouse(window, {
    now: () => performance.now(),
    presses,
    isWorld,
    tick: () => game.state.tick,
    rightAction: () => {
      const { isUse, sight } = rightUse(game.focusOf(game.localPlayer));
      return { action: isUse ? "interact" : "build", at: sight && toScreen(locate, { x: sight.x + 0.5, y: sight.y + 0.5 }) };
    },
    turnWheel: (direction) => {
      if (!loading.isOpen()) hotbar.turn(direction);
    },
    onUse: () => useTouch(false),
  });
  listenForFullscreen(window, signal);
  const keyboard = createKeyboard(window, {
    presses,
    talk: (event) => {
      if (intro?.handleKey(event) || loading.handleKey(event) || (pause.isOpen() ? pause.handleKey(event) : chart.handleKey(event) || dialog.handleKey(event) || sluice.handleKey(event) || chest.handleKey(event) || desk.handleKey(event))) return true;
      if (!isSideOpen() && smithing.handleKey(event)) return true;
      if (event.code === "KeyR" && rest?.other && !isTouch() && !isSideOpen()) {
        if (!event.repeat) sleepOther();
        return true;
      }
      if (event.code !== "Tab" || pause.isOpen() || !isSideOpen() || document.activeElement !== document.body) return false;
      (radioWindow.isOpen() ? radioWindow : ownBag()).focus();
      return true;
    },
    toggleBag: (tab: BagTab) => ownBag().toggle(tab),
    toggleChart,
    close: () => (isSideOpen() ? closeSide() : pause.open()),
    pickSlot: hotbar.pick,
    eat: hotbar.eat,
    now: () => performance.now(),
    onUse: () => useTouch(false),
    onAutoAim: mouse.rest,
    onSteer: (hand) => {
      steeredWith = hand;
    },
  });
  useTouch(window.matchMedia("(pointer: coarse)").matches);

  function releaseAll(): void {
    stick.release();
    keyboard.release();
    mouse.release();
    presses.releaseAll();
  }
  /** Lauftasten bleiben: Wer sie zum Ende hin schon hält, läuft gleich los. */
  function releasePointers(): void {
    stick.release();
    mouse.release();
    presses.releaseAll();
  }
  intro = createIntro({ game, root, onDone: releasePointers, sound, locate, worldShown });
  rotate = createRotateHint(game, releaseAll);
  const loading = createLoading(root, worldShown?.then(() => intro?.ready), signal, () => {
    // Geklickt hat bisher niemand auf etwas, das er sah. Laufen und Zielen gelten weiter.
    mouse.release();
    presses.releaseAll();
    refresh();
  });

  defineCursors(page);
  mountLettering(root, signal);
  root.append(
    el("style", "", styles, pcStyles, deskStyles, pouchStyles, plankStyles, storyStyles, chartStyles),
    chalkLine.node,
    lifebars.node,
    trajectory.node,
    ...breath.nodes,
    ...prompt.nodes,
    hints.node,
    loot.node,
    notes.node,
    obstacle.node,
    // Reicht am PC unsichtbar bis über die Kerze. Darunter lässt er ihr die Maus.
    stick.node,
    ...hud.nodes,
    quests.node,
    compass.node,
    radio.node,
    pad.node,
    bossbar.node,
    hotbar.node,
    chartButton,
    menuButton,
    ...(savePanel ? [savePanel.warning] : []),
    ...(savedSign ? [savedSign.node] : []),
    pin.node,
    bagButton,
    bag.node,
    learned.node,
    smithing.node,
    desk.node,
    chest.node,
    sluice.node,
    radioWindow.node,
    dialog.node,
    hotbar.dragged,
    tooltip.node,
    blackout.node,
    chart.node,
    pause.node,
    loading.node,
    ...(intro ? [intro.node] : []),
    rotate.node,
  );

  window.addEventListener("pointerdown", ({ pointerType }) => pointerType !== "mouse" && useTouch(true), { signal, capture: true });
  // Beim App-Wechsel kommt kein Loslassen an, sonst liefe die Figur von allein weiter.
  window.addEventListener("blur", releaseAll, { signal });
  document.addEventListener("visibilitychange", releaseAll, { signal });
  // Rechtsklick gehört dem Spiel, auch auf dem Spielbild selbst.
  window.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });

  /** Diesen Druck auf die Leertaste hat schon der Hammer bekommen. */
  let isJumpSpent = false;
  /** Jemand hat eben „Abbauen“ gedrückt und noch keine Antwort bekommen. */
  let minedAt: number | null = null;
  const answerMining = (player: PlayerState, focus: PlayerFocus) => {
    if (minedAt === null || game.state.tick === minedAt) return;
    minedAt = null;
    const refusal = miningRefusal(game, focus, player);
    if (refusal) notes.show(texts.notes[refusal]);
  };
  /** Was E und R am Bett oder am Rastplatz gerade tun. */
  let rest: RestView | null = null;
  let wokeAt = -Infinity;
  /** Jemand wollte sich eben hinlegen und liegt noch nicht. */
  let layDownAt: number | null = null;
  function sleepOther(): void {
    if (rest?.other) game.dispatch({ type: "sleep", until: rest.other.until });
  }
  const isAtBed = ({ nearbyObject }: PlayerFocus) => objects.get(nearbyObject ?? "")?.kind === "bed";
  const answerLying = (player: PlayerState, focus: PlayerFocus) => {
    if (layDownAt === null || game.state.tick === layDownAt) return;
    layDownAt = null;
    if (!player.sleep && isAtBed(focus)) notes.show(whyAwake(game, focus));
  };
  /** Was vor dem Bauen fehlt: die Wahl, der Platz auf der Leiste oder das Bauteil selbst. */
  const whyNoPart = ({ hotbar: shelf, inventory }: PlayerState) => {
    const parts = content.items.filter(({ id, kind }) => (kind === "placeable" || kind === "fixture") && countOf(inventory, id) > 0);
    if (parts.some(({ id }) => shelf?.places.includes(id))) return texts.hotbar.pickFirst;
    return parts.length > 0 ? texts.hotbar.layFirst : texts.hotbar.makeFirst;
  };
  function pressed(action: Action): void {
    if (loading.isOpen()) return;
    const player = ownPlayer(game);
    if (player.handiwork) {
      // Auf die Leertaste haut man beim Hämmern von selbst. Sie springt erst wieder, wenn man sie neu drückt.
      if (action === "jump") isJumpSpent = true;
      if (action !== "build" && action !== "dodge") smithing.strike();
      return;
    }
    if (action === "interact" && !player.sleep && isAtBed(game.focusOf(player.id))) layDownAt = game.state.tick;
    if (player.fighter && player.fighter.hand !== "tool") {
      if (action === "build" && !usesGadget(player.fighter)) notes.show(texts.hotbar.places.gadget.empty);
      return;
    }
    // Worauf der Druck zielt, weiß das Spiel erst mit dem nächsten Rechenschritt.
    if (action === "mine") minedAt = game.state.tick;
    if (action !== "build") return;
    if (player.selectedPlaceable !== null) {
      if (countOf(player.inventory, player.selectedPlaceable) === 0) notes.show(texts.notes.usedUp);
      else obstacle.insist();
    } else if (isTouch()) bag.open("build");
    else notes.show(whyNoPart(player));
  }
  /** Was zum ersten Mal in der Tasche liegt, merkt sich die Oberfläche. Selbst Gecraftetes hat man beim Craften schon angesehen. */
  let checked: PlayerState["inventory"] | null = null;
  /** So viele Fächer waren zuletzt frei. */
  let spare = Infinity;
  const takeNote = ({ inventory }: PlayerState) => {
    if (inventory !== checked) {
      checked = inventory;
      const { slots = [] } = inventory;
      const free = slots.filter((stack) => stack === null).length;
      // Rechtzeitig, solange noch Platz ist. Mit offenem Fenster liest es niemand, dann kommt es beim nächsten Fund danach.
      if (!isSideOpen()) {
        if (free < spare && free <= FEW && free > 0 && spare > FEW && spare !== Infinity) notes.show(texts.pockets.almostFull);
        spare = free;
      }
      const first = firstSeen(memory.now(), inventory);
      if (first.length > 0) memory.change({ owned: [...memory.now().owned, ...first] });
    }
    const { items, recipes } = news();
    bagDot.show(items.size + recipes.size > 0);
  };
  const stopListening = [
    game.events.on("itemCollected", ({ player, item, source, at }) => {
      if (player !== game.localPlayer) return;
      const spot = spotOf({ source, at }, ownPlayer(game), content.tuning.player.height);
      if (spot) memory.change({ found: { ...memory.now().found, [item]: spot } });
    }),
    game.events.on("gameSaved", () => memory.saved(game.state.tick)),
    game.events.on("itemCrafted", ({ player, recipe, result }) => {
      if (player !== game.localPlayer) return;
      const { items, recipes } = memory.now();
      // Kleidung und Lufttasche ziehen sich nicht selbst an. Ihr Punkt sagt, dass da noch etwas zu tun ist.
      if (!items.includes(result.item) && !slotOf(content.items.find(({ id }) => id === result.item))) memory.change({ items: [...items, result.item] });
      if (!recipes.includes(recipe)) memory.change({ recipes: [...recipes, recipe] });
    }),
    // Der Kern meldet es nur einmal, bis wieder etwas hineinpasst.
    game.events.on("bagFull", ({ player }) => player === game.localPlayer && notes.show(texts.pockets.full)),
    game.events.on("timeSlept", () => (wokeAt = performance.now())),
    // Geschmiedet wird in der Welt, nicht im Fenster.
    game.events.on("workStarted", ({ player }) => player === game.localPlayer && closeSide()),
    // E am Werkplatz öffnet sein Craften.
    game.events.on("stationOpened", ({ player, station }) => player === game.localPlayer && desk.showCraft.station(station)),
    game.events.on("playerUnstuck", ({ player }) => {
      if (player === game.localPlayer) notes.show(texts.stuck.done);
    }),
    game.events.on("wheelStuck", ({ player }) => {
      if (player === game.localPlayer) notes.show(texts.wheel.stuck);
    }),
    game.events.on("tileTurnBlocked", ({ player }) => {
      if (player === game.localPlayer) notes.show(texts.fittings.blocked);
    }),
    game.events.on("commandRejected", ({ player, command, reason }) => {
      if (player !== game.localPlayer) return;
      // Wer craftet, schaut auf den Knopf. Alles andere steht über der Figur.
      if (command.type === "craft" && desk.isOpen()) desk.refuse(command.recipe, reason);
      else if (command.type === "startWork" && desk.isOpen()) desk.refuseWork(itemOfWork(content, command.work) ?? "", reason);
      else if (command.type === "upgradeItem" && desk.isOpen()) desk.refuseWork(content.upgrades?.find(({ id }) => id === command.upgrade)?.item ?? "", reason);
      // Das Stück war gerade fertig, oder das Eisen eben kalt. Das sieht man.
      else if (command.type === "strikeWork" || command.type === "heatWork" || command.type === "stopWork") return;
      else if (command.type === "setMapSign") chart.refuse();
      // Es lag inzwischen schon woanders. Das sieht man.
      else if (MOVES.has(command.type) && reason === "missingItems") return;
      // Das Zeichen hat inzwischen schon jemand gelöscht.
      else if (command.type === "removeMapSign") return;
      else if (command.type === "sleep" && reason === "notReady") notes.show(whyAwake(game, game.focusOf(player)));
      else if (command.type === "storeMatching" && chest.isOpen()) chest.refuse(reason);
      else if (command.type === "unstick" && reason === "notReady") notes.show(stuckAnswer(game));
      else notes.show(texts.notes[reason]);
    }),
  ];

  const objects = new Map<string, MapObject>(content.map.objects.map((object) => [object.id, object]));
  const objectLabels: Readonly<Partial<Record<MapObjectKind, string>>> = texts.objects;
  let shownPlaceable: string | null = null;

  const labelOf = (id: string) => {
    const kind = objects.get(id)?.kind ?? "spawn";
    return kind === "wheel" ? wheelLabel(content, game.state, id) : (objectLabels[kind] ?? null);
  };
  const storageOf = (id: string) => game.state.placed?.find((thing): thing is StorageState => thing.id === id && thing.kind === "storage");
  const benchOf = (id: string) => game.state.placed?.find((thing): thing is StationState => thing.id === id && thing.kind === "station");
  /** Was mit dem geschieht, was gerade in Reichweite ist. */
  const labelNear = ({ nearbyTile, nearbyStorage, nearbyStation, nearbyStep, aimedObject, nearbyObject }: PlayerFocus) => {
    if (nearbyStorage) return storageOf(nearbyStorage.id)?.name ?? texts.fittings.chest;
    const bench = nearbyStation && benchOf(nearbyStation.id);
    if (bench) return placeText(bench.station).name;
    if (!nearbyTile) {
      const id = aimedObject ?? nearbyObject;
      if (id === null) return nearbyStep ? texts.fittings.raise : null;
      return labelOf(id);
    }
    const def = content.tiles.find(({ id }) => id === nearbyTile.tile);
    return texts.fittings[def?.solid ? "open" : def?.holdsWater ? "close" : "turn"];
  };
  const updateUse = (player: PlayerState, focus: PlayerFocus, isAimed: boolean) => {
    const { nearbyTile, nearbyStorage, nearbyStation } = focus;
    const storage = (nearbyStorage && storageOf(nearbyStorage.id)) ?? (nearbyStation && benchOf(nearbyStation.id));
    const nearby = storage ? { id: storage.id, x: storage.x + (storage.kind === "station" ? ((storage.width ?? 1) - 1) / 2 : 0), y: storage.y } : nearbyTile ? { ...nearbyTile, id: `${nearbyTile.x},${nearbyTile.y}` } : focus.nearbyObject === null ? game.state.placed?.find(({ id }) => id === focus.nearbyStep) : objects.get(focus.nearbyObject);
    const label = labelNear(focus);
    const { interact } = pad.buttons;
    interact.node.classList.toggle("hidden", label === null);
    if (label !== null && label !== interact.label.textContent) {
      setText(interact.label, label);
      interact.node.setAttribute("aria-label", label);
    }
    const isUnder = player.maxAirSeconds - player.airSeconds > UNDER_SECONDS;
    const inTheWay = [isUnder ? breath.box() : null, ...hints.boxes()];
    rest = restView(game, player, focus);
    if (isSideOpen() || player.handiwork || smithing.isAdmiring(player) || dialogView(game) || performance.now() - wokeAt < WAKING_MS) prompt.update(null);
    else if (rest) prompt.update({ object: rest.at, label: rest.label, other: rest.other?.label ?? null, isAimed }, inTheWay);
    else prompt.update(nearby && label !== null ? { object: nearby, isPerson: objects.get(nearby.id)?.kind === "voice", label, isAimed, isTall: storage?.kind === "station" && storage.level > 1 } : null, inTheWay);
  };

  const updatePad = (player: PlayerState, focus: PlayerFocus) => {
    const { mine, build } = pad.buttons;
    mine.node.dataset.mining = miningView(content, game.world, focus, player);
    setVar(mine.node, "--progress", focus.miningProgress.toFixed(2));

    const selected = player.selectedPlaceable;
    if (selected !== shownPlaceable) {
      shownPlaceable = selected;
      build.icon.replaceChildren(
        pixelArt(selected === null ? drawGlyph("build") : drawItem(itemDef(content, selected)), 2),
      );
    }
    setText(build.label, selected === null ? "" : `×${countOf(player.inventory, selected)}`);
    for (const [action, { node }] of Object.entries(pad.buttons)) {
      node.classList.toggle("pressed", presses.isDown(action as Action));
    }
  };

  /** Der Zeiger sagt, was ein Klick hier bewirkt. Ruht die Maus, verschwindet er. */
  const updateCursor = (player: PlayerState, focus: PlayerFocus, isUse: boolean) => {
    let cursor: CursorName | "none" = "none";
    if (mouse.pointer()) cursor = isUse ? "use" : focus.targetTile || isArmed(player) ? "aim" : "far";
    if (page.dataset.cursor !== cursor) page.dataset.cursor = cursor;
  };

  /** Während das Meer sinkt und im Kampf tritt alles zurück, was man dafür nicht braucht. */
  const alarm = createAlarm();
  let isFighting = false;
  const giveWay = () => {
    if (root.classList.contains("fighting") !== isFighting) root.classList.toggle("fighting", isFighting);
    const isSinking = game.state.water.lowering !== null;
    if (root.classList.contains("sea-sinks") !== isSinking) root.classList.toggle("sea-sinks", isSinking);
  };

  const input: InputSource = {
    read() {
      // Wer redet, steht still. Direkt aus dem Zustand, das Fenster folgt erst mit dem nächsten Bild.
      if (dialogView(game) || chart.isOpen()) return IDLE_INPUT;
      const recall = radioWindow.input();
      if (recall) return recall;
      const thumb = stick.direction();
      const keys = keyboard.direction();
      if (!presses.isDown("jump")) isJumpSpent = false;
      return {
        moveX: thumb.x || keys.x,
        moveY: thumb.y || keys.y,
        jump: presses.isDown("jump") && !isJumpSpent,
        mine: presses.isDown("mine"),
        build: presses.isDown("build"),
        interact: presses.isDown("interact"),
        dodge: presses.isDown("dodge"),
      };
    },
    pointer: () => (isTouch() || chart.isOpen() || radioWindow.input() ? null : mouse.pointer()),
  };

  let frame = 0;
  const update = () => {
    frame = requestAnimationFrame(update);
    // Solange niemand etwas davon sieht, gehört die Rechenzeit der Welt.
    if (!loading.isOpen()) refresh();
  };
  function refresh(): void {
    dialog.update();
    mouse.update();
    const player = ownPlayer(game);
    const focus = game.focusOf(player.id);
    breath.update(player);
    blackout.update(player);
    isFighting = alarm(focus.isThreatened ?? false, game.state.tick * STEP_SECONDS);
    hud.update(player, isFighting);
    takeNote(player);
    const benches = benchesFor(game, focus);
    pin.update(crafterOf(game), benches);
    chalk.update();
    chalkLine.update((player.sleep?.seconds ?? 0) > 0 || performance.now() - wokeAt < WAKING_MS);
    lifebars.update();
    bossbar.update(focus);
    trajectory.update(focus);
    compass.update(player);
    const { isUse, sight } = rightUse(focus);
    hotbar.update(player, mouse.isResting() ? "keys" : "mouse", sight ? labelOf(sight.id) : isUse ? labelNear(focus) : null);
    answerMining(player, focus);
    answerLying(player, focus);
    updateUse(player, focus, isUse && !sight);
    loot.update(player);
    notes.update(player);
    obstacle.update(player, focus, dialogView(game) !== null || intro?.isOpen() === true || isUse || Boolean(player.handiwork));
    updatePad(player, focus);
    updateCursor(player, focus, isUse);
    giveWay();
    hints.update(player, focus, input.read(), intro?.isOpen() || isFighting || isSideOpen() || Boolean(player.sleep || player.handiwork) || performance.now() - wokeAt < WAKING_MS || dialogView(game) !== null);
    // Zu zweit läuft die Welt unter der Karte weiter.
    if (chart.isOpen() && (dialogView(game) || player.blackout)) chart.close();
    chart.update();
    sluice.update(player);
    radio.update();
    radioWindow.update();
    quests.update(intro?.isOpen() || isFighting || dialogView(game) !== null || breath.isTelling() || !radio.node.classList.contains("hidden"), openWindow()?.getBoundingClientRect());
    bag.update(player, benches);
    desk.update(player, benches);
    learned.update(player, dialogView(game) !== null || chart.isOpen() || performance.now() - wokeAt < WAKING_MS);
    chest.update(player, benches);
    smithing.update(player, isSideOpen() || chart.isOpen() || dialogView(game) !== null || loading.isOpen());
  }
  update();

  return {
    input,
    covered: () => (isSideOpen() ? (root.querySelector(".side:not(.hidden)")?.getBoundingClientRect() ?? null) : null),
    destroy() {
      cancelAnimationFrame(frame);
      releaseAll();
      closeSide();
      listeners.abort();
      for (const stop of stopListening) stop();
      keyboard.destroy();
      mouse.destroy();
      bag.destroy();
      desk.destroy();
      learned.destroy();
      smithing.destroy();
      mover.destroy();
      chest.destroy();
      hotbar.destroy();
      sluice.destroy();
      radio.destroy();
      radioWindow.destroy();
      quests.destroy();
      chart.destroy();
      intro?.destroy();
      pause.destroy();
      savePanel?.destroy();
      savedSign?.destroy();
      blackout.destroy();
      hints.destroy();
      hud.destroy();
      pin.destroy();
      loot.destroy();
      notes.destroy();
      lifebars.destroy();
      rotate?.destroy();
      root.classList.remove("chart-open", "sea-sinks", "fighting", "no-world", "opening");
      delete page.dataset.cursor;
      root.replaceChildren();
    },
  };
};
