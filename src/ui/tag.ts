import type { GameHandle, ItemDef, ItemId, PieceState, RecipeId, StationId } from "../contracts";
import { drawItem } from "../art/icons";
import texts from "../../content/texte/oberflaeche.json";
import { benchesNow, type Benches } from "./benches";
import { slotOf } from "../core/clothes";
import { bestPiece, worthOf } from "../core/inventory";
import { isPresent } from "../core/objects";
import { isAtHand, usesOf, type Use } from "./carried";
import { button, el, onTap, replay, setText, sizedArt } from "./dom";
import { factsOf, gainsOf, hardnessOf } from "./facts";
import { gadgetView } from "./fight";
import type { Guide } from "./guide";
import type { Hands } from "./hands";
import { pieceAfter, pieceWords, withImprovements, type Listed } from "./improving";
import { NOTE_MS } from "./note";
import { fits, placeOf, PLACES } from "./places";
import { createSpots, factNodes, fill, itemArt, lackText, markButton, partTitle, piece, trim } from "./sheet";
import { drawPlace, drawSign, drawWorkplace, shadeOf } from "./signs";
import { costView, countOf, crafterOf, isSingle, itemDef, itemName, ownPlayer, recipeView } from "./views";
import { fittingsFor, hasVeiled, type Fitting, type WearSlot } from "./wardrobe";

/** Immer dieselbe leere Liste, sonst sähe es in jedem Bild nach einer Änderung aus. */
const NONE: readonly StationId[] = [];
const DULL = [118, 99, 63] as const;
/** Hält Wort, Zahl und Einheit in einer Zeile. */
const HARD_SPACE = "\u00a0";

type Verb = keyof typeof texts.carried.use;
/** Was E mit einem Ding macht. `null`: Es liegt nur in der Tasche. */
const verbOf = (def: ItemDef): Verb | null => {
  if (def.kind === "food") return "eat";
  if (def.kind === "gadget" || slotOf(def)) return "wear";
  return def.kind === "tool" || def.kind === "placeable" || def.kind === "fixture" || def.kind === "weapon" ? "hold" : null;
};

export const placeName = (id: StationId) => (texts.desk.places as Readonly<Record<StationId, { readonly name: string }>>)[id]?.name ?? id;

/** Führt zum Craften: zu einem Rezept oder zu einem Werkplatz. */
export interface ShowCraft {
  recipe(id: RecipeId): void;
  station(id: StationId): void;
}

const useRow = (picture: HTMLElement, name: string, need: number | null, open?: () => void, stand = "") => {
  const parts = [picture, el("span", "", el("strong", "", name), ...(stand ? [el("small", "", stand)] : [])), el("b", "", need === null ? "" : `×${need}`)];
  if (!open) return el("div", "use", ...parts);
  const node = button("use", name, ...parts);
  node.tabIndex = -1;
  onTap(node, open);
  return node;
};

/** Was am Anhänger steht: ein Ding oder einer der Plätze um die Figur. */
export interface Tagged {
  readonly item: ItemId | null;
  readonly slot: WearSlot | null;
  /** Genau dieses Stück. Fehlt es, gilt das beste in der Tasche. */
  readonly piece?: PieceState;
}

export interface TagTools {
  readonly hands: Hands;
  readonly guide: Guide;
  /** Tut E etwas anderes, als das Ding zu benutzen? An der Truhe wechselt es die Seite. Hier steht, wie das heißt und ob es gerade geht. */
  sending(): { readonly does: string; readonly isIdle?: boolean } | null;
  send(): void;
  /** An der Truhe nimmt ein Rechtsklick die Hälfte. Gebaut wird von dort aus nicht. */
  readonly isAtChest?: boolean;
  /** Zeigt ein Ding, das man dabeihat. */
  reveal(item: ItemId): void;
}

export interface Tag {
  readonly node: HTMLElement;
  show(next: Tagged): void;
  /** Schreibt neu, was sich geändert haben kann. */
  refresh(benches: Benches): void;
  /** Welche Tasten gerade etwas tun. Trägt man das Ding gerade, gelten nur diese. */
  tell(keys: readonly (readonly [key: string, does: string])[], isCarried?: boolean): void;
  /** Wie weit es zu einem Fundort ist, ändert sich mit jedem Schritt. */
  walk(): void;
  use(item: ItemId): void;
  /** E auf einem Platz. Liefert nichts, wenn dort nichts passt. */
  useFitting(slot: WearSlot, canLeave?: boolean): void;
  forget(): void;
  destroy(): void;
}

/** Der Anhänger am Segeltuch: was das Ding kann, wofür man es braucht und was man damit tun kann. */
export function createTag(game: GameHandle, { hands, guide, sending, send, isAtChest = false, reveal }: TagTools, showCraft: ShowCraft): Tag {
  const { content } = game;
  let selected: ItemId | null = null;
  let chosen: WearSlot | null = null;
  let exact: PieceState | undefined;
  let benches: Benches = benchesNow(game);
  const icon = (id: ItemId) => itemArt(content, id);
  const known = () => guide.unveiled().content;
  const stations = () => game.state.progress.stations ?? NONE;

  /* ---- Ein Ding ---- */

  const legend = el("div", "legend");
  const portrait = el("div", "portrait");
  const title = el("strong", "name");
  const words = el("p");
  const amount = el("p", "amount");
  const useLabel = el("span");
  const useButton = button("make", "", el("kbd", "", texts.desk.keys.use), useLabel);
  onTap(useButton, () => (sending() === null ? use() : send()));
  const hint = el("p", "hint");
  const keys = el("span", "numbers");
  const act = el("div", "act", useButton, hint);
  const facts = el("div", "values");
  const place = el("small");
  const found = el("div", "found");
  const spots = createSpots(guide, guide.way);
  const hardness = el("div", "hardness");
  const others = el("div", "used-for");
  const way = el("div", "way", keys, el("span", "", texts.carried.places));
  const off = el("div", "way", el("kbd", "", texts.carried.takeOffKey), el("span", "", texts.carried.takeOff));
  const uses = el("div", "uses");
  const nextKey = el("kbd", "", texts.desk.keys.next);
  const usedFor = el("div", "used-for", partTitle(texts.carried.usedFor, nextKey), uses);
  const nextStep = el("div", "next-step");
  const detail = el("div", "detail hidden", el("div", "about", portrait, el("div", "", title, words, amount)), facts, found, hardness, nextStep, usedFor, others, act, way, off, legend);

  let said: { readonly item: ItemId; readonly text: string } | null = null;
  let saidTimer = 0;
  function use(item = selected): void {
    if (item === null) return;
    const answer = hands.use(item);
    window.clearTimeout(saidTimer);
    said = answer === null ? null : { item, text: answer };
    describe();
    if (!said) return;
    replay(hint, "nod");
    saidTimer = window.setTimeout(() => {
      said = null;
      hint.classList.remove("nod");
      describe();
    }, NOTE_MS);
  }

  /** Was unter dem Namen steht: ob es gleich geht oder was noch fehlt. */
  const standOf = ({ status, missing }: Use) =>
    status !== "missingItems" ? texts.carried.uses[status] : lackText(content, missing);
  /** Schleusen, die noch auf ihre Teile warten. Was man noch nicht sehen kann, steht auch hier nicht. */
  const sluicesFor = (id: ItemId) =>
    content.map.objects.flatMap((object) => {
      if (object.kind !== "sluice" || !isPresent(game.state, object) || game.state.progress.repairedSluices.includes(object.id)) return [];
      const need = object.repairCost.find(({ item }) => item === id)?.count;
      return need === undefined ? [] : [need];
    });

  /** Wo es herkommt. Nur bei Stoffen, alles andere macht man selbst. */
  function showOrigin(id: ItemId, isMaterial: boolean): void {
    const hasSpot = guide.hasSpot(id);
    const isShownHere = isMaterial && guide.way(id) !== "";
    fill(found, isShownHere ? [id, hasSpot] : null, () => {
      spots.clear();
      if (!isShownHere) return [];
      const mark = hasSpot ? markButton(content, guide, id) : null;
      spots.add(id, place, mark);
      return [sizedArt(drawSign("search", DULL), "sign"), el("span", "", el("strong", "", texts.carried[hasSpot ? "found" : "comesFrom"]), place), ...(mark ? [mark] : [])];
    });
    spots.refresh();
  }
  /** Was die Hacke aus dem Fels holt. */
  function showHardness(def: ItemDef): void {
    const power = def.kind === "tool" ? def.miningPower : undefined;
    fill(hardness, power ?? null, () => {
      if (power === undefined) return [];
      const { manages, tooHard } = hardnessOf(content, power);
      const { isKnown } = guide.unveiled();
      const line = (label: string, items: readonly ItemId[]) => (items.length === 0 ? [] : [partTitle(label), el("div", "line", ...items.map((item) => piece(drawItem(itemDef(content, item)), itemName(content, item))))]);
      return [...line(texts.carried.manages, manages.filter(isKnown)), ...line(texts.carried.tooHard, tooHard.filter(isKnown))];
    });
  }
  /** Was sich an dem Stück als Nächstes machen lässt und was es bringt. Ein Klick zeigt den Preis. */
  function showNextStep(id: ItemId): void {
    const recipe = withImprovements(known(), game.state, ownPlayer(game)).recipes.find(({ result }): boolean => result.item === id) as Listed | undefined;
    const improves = recipe?.improves;
    fill(nextStep, recipe && improves ? [recipe.id, improves.step, improves.piece] : null, () => {
      if (!recipe || !improves) return [];
      const after = pieceAfter(improves);
      const gains = gainsOf(content, ownPlayer(game), id, after, improves.piece).join(", ");
      return [partTitle(texts.carried.improve), useRow(itemArt(content, id, "picture", after), texts.desk.smith[improves.step], null, () => showCraft.recipe(recipe.id), gains)];
    });
  }
  /** Bei Waffen stehen die anderen da, sonst das Rezept für mehr davon. */
  function showOthers(id: ItemId, def: ItemDef): void {
    const { recipes } = withImprovements(known(), game.state, ownPlayer(game));
    const player = crafterOf(game);
    const rowOf = (item: ItemId) => {
      const recipe = recipes.find(({ result }) => result.item === item);
      const isCarried = countOf(ownPlayer(game).inventory, item) > 0;
      const isStored = !isCarried && countOf(player.inventory, item) > 0;
      if (!recipe) return [];
      const view = recipeView(content, recipe, player, benches);
      const missing = view.cost.filter(({ need, have }) => have < need);
      const stand = def.kind === "weapon" && (isCarried || isStored) ? texts.carried[isCarried ? "owned" : "stored"] : view.status === "missingItems" ? lackText(content, missing) : view.status === "owned" ? texts.carried.uses.owned : texts.carried.uses[view.status];
      return [{ item, recipe: recipe.id, cost: recipe.cost, isCarried, stand, isReady: view.status === "ready" }];
    };
    const isWeapon = def.kind === "weapon";
    const wanted = isWeapon ? content.items.filter((item) => item.kind === "weapon" && item.id !== id).flatMap((item) => rowOf(item.id)) : isSingle(content, id) || def.kind === "material" ? [] : rowOf(id);
    fill(others, [id, wanted], () =>
      wanted.length === 0
        ? []
        : [
            partTitle(texts.carried[isWeapon ? "others" : "more"]),
            ...wanted.map(({ item, recipe, cost, isCarried, stand, isReady }) => {
              const name = isWeapon ? itemName(content, item) : texts.carried.moreFrom.replace("{list}", cost.map((part) => `${part.count} ${itemName(content, part.item)}`).join(", "));
              const row = useRow(icon(item), name, null, () => (isWeapon && isCarried ? reveal(item) : showCraft.recipe(recipe)), stand);
              row.classList.toggle("at-hand", isReady);
              return row;
            }),
          ],
    );
  }

  /* ---- Ein Platz ---- */

  const slotPortrait = el("div", "portrait");
  const slotTitle = el("strong", "name");
  const slotWords = el("p");
  const fitting = el("div", "used-for");
  const fitLabel = el("span");
  const fitButton = button("make keyed ready", "", el("kbd", "", texts.desk.keys.use), fitLabel);
  onTap(fitButton, () => useFitting());
  const fitHint = el("p", "hint", texts.carried.sameByClick);
  const fitAct = el("div", "act", fitButton, fitHint);
  const slotDetail = el("div", "detail hidden", el("div", "about", slotPortrait, el("div", "", slotTitle, slotWords)), fitting, fitAct);

  const fittings = (slot: WearSlot) => fittingsFor(known(), slot, ownPlayer(game), crafterOf(game), benches);
  /** E nimmt das Oberste: ablegen, anziehen oder nachsehen, was es kostet. */
  function useFitting(canLeave = true): void {
    const [first] = chosen === null ? [] : fittings(chosen);
    if (!first) return;
    if (first.kind !== "recipe") hands.use(first.item);
    else if (canLeave) showCraft.recipe(first.recipe.id);
  }
  const fittingStand = (fit: Fitting) => {
    if (fit.kind !== "recipe") return texts.carried[fit.kind === "worn" ? "worn" : "owned"];
    return fit.status === "missingItems" ? lackText(content, fit.missing) : texts.carried.uses[fit.status];
  };
  function describeSlot(slot: WearSlot): void {
    const all = fittings(slot);
    const [first] = all;
    const worn = first?.kind === "worn" ? first.item : null;
    const isVeiled = hasVeiled(content, slot, guide.unveiled().veiled);
    const { name, empty } = texts.carried.wear[slot];
    setText(slotTitle, name);
    setText(slotWords, worn === null ? empty : (content.texts.items[worn]?.description ?? ""));
    const pictured = `${slot} ${worn}`;
    if (slotPortrait.dataset.shown !== pictured) {
      slotPortrait.dataset.shown = pictured;
      slotPortrait.classList.toggle("free", worn === null);
      slotPortrait.replaceChildren(worn === null ? sizedArt(drawPlace(slot), "picture") : icon(worn));
      slotDetail.scrollTop = 0;
    }
    const rows = all.map((fit) => ({ ...fit, stand: fittingStand(fit), does: factsOf(content, ownPlayer(game), fit.item).rows.map(({ label, text }) => `${label}${HARD_SPACE}${text.replace(" ", HARD_SPACE)}`).join(", ") }));
    fill(fitting, [slot, isVeiled, rows], () => [
      partTitle(texts.carried.fits, ...(rows.length > 0 ? [el("kbd", "", texts.desk.keys.next)] : [])),
      ...rows.map((fit) => {
        const row = useRow(icon(fit.item), itemName(content, fit.item), null, () => (fit.kind === "recipe" ? showCraft.recipe(fit.recipe.id) : reveal(fit.item)), fit.does);
        row.children[1]?.append(el("small", fit.kind === "worn" || (fit.kind === "recipe" && isAtHand(fit)) ? "bright" : "", fit.stand));
        return row;
      }),
      ...(isVeiled ? [useRow(sizedArt(shadeOf(drawPlace(slot)), "picture"), texts.desk.shade, null, undefined, texts.desk.laterAbout)] : []),
      ...(rows.length === 0 && !isVeiled ? [el("p", "none", texts.carried.nothingFits)] : []),
    ]);
    fitAct.classList.toggle("hidden", !first);
    if (!first) return;
    const label = first.kind === "recipe" ? texts.carried.showRecipe : texts.carried.use[first.kind === "worn" ? "undress" : "wear"];
    setText(fitLabel, label);
    fitButton.setAttribute("aria-label", `${itemName(content, first.item)}: ${label}`);
    fitHint.classList.toggle("hidden", first.kind === "recipe");
  }

  function describe(): void {
    slotDetail.classList.toggle("hidden", chosen === null);
    detail.classList.toggle("hidden", chosen !== null || selected === null);
    node.classList.toggle("hidden", chosen === null && selected === null);
    if (chosen !== null) return describeSlot(chosen);
    if (selected === null) return;
    describeThing(selected);
    trim(detail, [others, hardness, way, off, nextStep]);
  }
  function describeThing(id: ItemId): void {
    const player = ownPlayer(game);
    const def = itemDef(content, id);
    const best = exact ?? bestPiece(player.inventory, id);
    const shown = `${id} ${worthOf(best)}`;
    if (detail.dataset.shown !== shown) {
      detail.dataset.shown = shown;
      portrait.replaceChildren(itemArt(content, id, "picture", best));
      setText(title, itemName(content, id));
      setText(words, content.texts.items[id]?.description ?? "");
      detail.scrollTop = 0;
    }
    const isUsed = hands.isUsed(id);
    const isClothes = slotOf(def) !== null;
    const isWorn = (def.kind === "gadget" || isClothes) && isUsed;
    const isAlone = isSingle(content, id);
    // Das Werkzeug lässt sich nicht weglegen. Ist es schon in der Hand, gibt es nichts zu drücken.
    const isHeldTool = def.kind === "tool" && !isClothes && isUsed;
    const across = sending();
    const level = gadgetView(content, player, id);
    const inside = level ? (level.full > 0 ? texts.carried.level.replace("{full}", String(level.full)).replace("{total}", String(level.total)) : texts.carried.levelEmpty) : "";
    setText(amount, isAlone ? [isWorn && across === null ? texts.carried.worn : isHeldTool ? texts.carried.held : "", isAlone ? pieceWords(best) : "", inside].filter(Boolean).join(" ") : texts.carried.count.replace("{count}", String(countOf(player.inventory, id))));

    const verb = verbOf(def);
    act.classList.toggle("hidden", verb === null && def.kind !== "tool");
    useButton.classList.toggle("hidden", verb === null || (isWorn && !isClothes));
    if (verb) {
      const label = isHeldTool ? texts.carried.alreadyHeld : texts.carried.use[!isUsed ? verb : verb === "hold" ? "putAway" : isClothes ? "undress" : verb];
      setText(useLabel, label);
      useButton.setAttribute("aria-label", `${itemName(content, id)}: ${label}`);
      useButton.classList.toggle("ready", !isHeldTool);
      useButton.setAttribute("aria-disabled", String(isHeldTool));
    }
    if (across !== null) {
      act.classList.remove("hidden");
      useButton.classList.remove("hidden");
      useButton.classList.toggle("ready", !across.isIdle);
      useButton.setAttribute("aria-disabled", String(across.isIdle === true));
      setText(useLabel, across.does);
      useButton.setAttribute("aria-label", `${itemName(content, id)}: ${across.does}`);
    }
    const values = factsOf(content, player, id, exact);
    fill(facts, values, () => factNodes(values));
    showOrigin(id, def.kind === "material");
    showHardness(def);
    showNextStep(id);
    showOthers(id, def);
    const isAnswer = said?.item === id;
    setText(hint, isAnswer ? (said?.text ?? "") : (def.kind === "placeable" || def.kind === "fixture") && !isAtChest ? texts.carried.build : def.kind === "tool" && verb === null ? texts.desk.tool : "");
    hint.classList.toggle("answer", isAnswer);
    hint.classList.toggle("hidden", !hint.textContent);

    const places = Array.from({ length: PLACES }, (_, index) => index).filter((index) => index > 0 && fits(content, id, index));
    const at = placeOf(content, player, id);
    way.classList.toggle("hidden", places.length === 0);
    const numbers = places.map((index) => `${index + 1}${index === at ? "*" : ""}`).join();
    if (keys.dataset.shown !== numbers) {
      keys.dataset.shown = numbers;
      keys.replaceChildren(...places.map((index) => el("kbd", index === at ? "here" : "", String(index + 1))));
    }
    off.classList.toggle("hidden", !(player.hotbar?.places.includes(id) ?? false));

    const asked = usesOf(withImprovements(known(), game.state, player), id, crafterOf(game), benches);
    const sluices = sluicesFor(id);
    const missingPlaces = (content.stations ?? []).flatMap(({ id: station, cost }) => {
      const need = cost.find(({ item }) => item === id)?.count;
      if (need === undefined || stations().includes(station)) return [];
      const missing = costView(cost, crafterOf(game)).filter((part) => part.have < part.need);
      return [{ station, need, missing }];
    });
    usedFor.classList.toggle("hidden", asked.length + sluices.length + missingPlaces.length === 0);
    const wanted = JSON.stringify([id, sluices, missingPlaces, asked, benches.isHome]);
    if (uses.dataset.shown === wanted) return;
    uses.dataset.shown = wanted;
    // Zur Schleuse führt kein Rezept, dort gibt es nichts zu drücken.
    nextKey.classList.toggle("hidden", asked.length + missingPlaces.length === 0);
    uses.replaceChildren(
      ...sluices.map((need) => useRow(icon(id), texts.carried.sluice, need)),
      ...asked.map((entry) => {
        const { recipe, need } = entry;
        const row = useRow(icon(recipe.result.item), itemName(content, recipe.result.item), need, () => showCraft.recipe(recipe.id), standOf(entry));
        row.classList.toggle("at-hand", isAtHand(entry));
        return row;
      }),
      ...missingPlaces.map(({ station, need, missing }) => {
        const stand = missing.length > 0 ? lackText(content, missing) : texts.desk[benches.isHome ? "payable" : "payableAtHome"];
        const row = useRow(sizedArt(drawWorkplace(station), "picture"), placeName(station), need, () => showCraft.station(station), stand);
        row.classList.toggle("at-hand", missing.length === 0);
        return row;
      }),
    );
  }

  const node = el("aside", "tag hidden", el("i", "string"), detail, slotDetail);

  return {
    node,
    show(next) {
      if (said && said.item !== next.item) said = null;
      selected = next.slot === null ? next.item : null;
      chosen = next.slot;
      exact = next.piece;
      describe();
    },
    refresh(around) {
      benches = around;
      describe();
    },
    tell(all, isCarried = false) {
      detail.classList.toggle("lifted", isCarried);
      fill(legend, all, () => all.map(([key, does]) => el("span", "", el("kbd", "", key), does)));
    },
    walk: spots.refresh,
    use,
    useFitting(slot, canLeave) {
      chosen = slot;
      useFitting(canLeave);
    },
    forget: () => void (said = null),
    destroy: () => window.clearTimeout(saidTimer),
  };
}
