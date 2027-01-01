import {
  HOTBAR_KINDS,
  HOTBAR_PLACES,
  type CommandFailure,
  type GameCommand,
  type HotbarState,
  type ItemId,
  type ObjectId,
  type PlayerCommand,
  type PlayerId,
  type PlayerState,
  type RecipeId,
  type SluiceObject,
  type StationId,
  type TuneRadioCommand,
} from "../contracts";
import { chooseFate, withdrawFates } from "./bossFate";
import { putOnNew, takeOff, wear } from "./clothes";
import { useUp } from "./bundles";
import { removeMapSign, setMapSign } from "./chart";
import { handleDialogCommand, withdrawVotes } from "./dialogs";
import { eat, equip, fillEmptySlot, setDifficulty, takeInHand } from "./fighting";
import { costFor, noteCrafted } from "./crafting";
import { addItems, hasItems } from "./inventory";
import { isInHarbor, isInReach, isPresent } from "./objects";
import { isKnownRecipe, learnLesson } from "./spoils";
import { chooseSleep } from "./sleeping";
import { emit, findPlayer, updatePlayer, updateProgress, type Step } from "./step";
import { labelStorage, pay, storeItem, storeMatching, takeItem } from "./storage";
import { unstick } from "./unstick";

/** Führt einen Befehl aus. Befehle von Unbekannten und Ausgestiegenen bleiben ohne Wirkung. */
export function runCommand(step: Step, { player: id, command }: PlayerCommand): void {
  const player = findPlayer(step.state, id);
  if (!player || player.presence === "gone") return;
  const reason = execute(step, player, command);
  if (reason) emit(step, "commandRejected", { player: id, command, reason });
}

/** Liefert den Grund, falls der Befehl nicht geht. */
function execute(step: Step, player: PlayerState, command: GameCommand): CommandFailure | null {
  if (command.type === "setAway") {
    setPresence(step, player, command.away ? "away" : "here");
    return null;
  }
  // Umstellen darf man jederzeit, gerade auch, wenn es einem eben zu schwer war.
  if (command.type === "setDifficulty") return setDifficulty(step, player, command.difficulty);
  if (player.presence === "away" || player.blackout) return "away";
  switch (command.type) {
    case "craft":
      return craft(step, player, command.recipe);
    case "selectPlaceable":
      return selectPlaceable(step, player, command.item);
    case "arrangeHotbar":
      return arrangeHotbar(step, player, command.hotbar);
    case "repairSluice":
      return repairSluice(step, player, command.sluice);
    case "setSluiceConsent":
      return changeConsent(step, player, command.sluice, command.consent);
    case "chooseFate":
      return chooseFate(step, player, command);
    case "advanceDialog":
    case "chooseInDialog":
      return handleDialogCommand(step, player.id, command);
    case "tuneRadio":
      return tuneRadio(step, player, command);
    case "equip":
      return equip(step, player, command.item);
    case "wear":
      return wear(step, player, command.item);
    case "takeOff":
      return takeOff(step, player, command.slot);
    case "takeInHand":
      return takeInHand(step, player, command.hand);
    case "eat":
      return eat(step, player, command.item);
    case "unstick":
      return unstick(step, player);
    case "sleep":
      return chooseSleep(step, player, command.until);
    case "setMapSign":
      return setMapSign(step, player, command);
    case "removeMapSign":
      return removeMapSign(step, command.at);
    case "storeItem":
      return storeItem(step, player, command);
    case "takeItem":
      return takeItem(step, player, command);
    case "storeMatching":
      return storeMatching(step, player, command.storage);
    case "labelStorage":
      return labelStorage(step, player, command);
    case "learnLesson":
      return learnLesson(step, player, command);
    case "buildStation":
      return buildStation(step, player, command.station);
    // Die Verträge stehen schon, die Logik kommt mit F27 (Tasche), F28 (Werkplätze) und F29 (Handwerk).
    case "moveItem":
    case "sendItem":
    case "sortItems":
    case "starItem":
    case "dropItem":
    case "upgradeStation":
    case "upgradeItem":
    case "startWork":
    case "strikeWork":
    case "heatWork":
    case "stopWork":
    case "craftByButton":
      return "notImplemented";
  }
}

function craft(step: Step, player: PlayerState, id: RecipeId): CommandFailure | null {
  const recipe = step.content.recipes.find((candidate) => candidate.id === id);
  if (!recipe) return "unknownId";
  if (!isKnownRecipe(step.content, step.state, recipe)) return "notReady";
  if (recipe.station === "harbor" && !isInHarbor(step.content, step.state, player)) return "wrongPlace";
  if (recipe.needs !== undefined && !(step.state.progress.stations ?? []).includes(recipe.needs)) return "wrongPlace";
  const made = step.content.items.find((item) => item.id === recipe.result.item);
  const isGear = made?.kind === "weapon" || made?.kind === "gadget";
  // Ein zweites gleiches Werkzeug bringt nichts und könnte Material kosten, das man noch braucht.
  if ((isGear || made?.kind === "tool" || made?.kind === "clothing") && hasItems(player.inventory, { item: recipe.result.item, count: 1 })) return "alreadyDone";
  if (!pay(step, player.id, costFor(step.content, step.state, player.id, recipe))) return "missingItems";
  noteCrafted(step, player.id, recipe);
  const { inventory } = findPlayer(step.state, player.id) ?? player;
  updatePlayer(step, player.id, { inventory: addItems(inventory, recipe.result) });
  if (made) putOnNew(step, findPlayer(step.state, player.id) ?? player, made);
  emit(step, "itemCrafted", { player: player.id, recipe: id, result: recipe.result });
  if (isGear) fillEmptySlot(step, player.id, made);
  return null;
}

/** Einmal für alle, und wer es bezahlt, ist egal. */
function buildStation(step: Step, player: PlayerState, id: StationId): CommandFailure | null {
  const station = step.content.stations?.find((candidate) => candidate.id === id);
  if (!station) return "unknownId";
  const { stations = [] } = step.state.progress;
  if (stations.includes(id)) return "alreadyDone";
  if (!isInHarbor(step.content, step.state, player)) return "wrongPlace";
  if (!pay(step, player.id, station.cost)) return "missingItems";
  updateProgress(step, { stations: [...stations, id] });
  emit(step, "stationBuilt", { player: player.id, station: id });
  return null;
}

function selectPlaceable(step: Step, player: PlayerState, id: ItemId | null): CommandFailure | null {
  if (id !== null) {
    const kind = step.content.items.find((item) => item.id === id)?.kind;
    if (kind !== "placeable" && kind !== "fixture") return "unknownId";
    if (!hasItems(player.inventory, { item: id, count: 1 })) return "missingItems";
  }
  updatePlayer(step, player.id, { selectedPlaceable: id });
  if (id !== null && player.fighter) takeInHand(step, player, "tool");
  return null;
}

/** Was wo liegt, entscheidet der Spieler. Geprüft wird nur, was in einem Spielstand nichts zu suchen hätte. */
function arrangeHotbar(step: Step, player: PlayerState, { places, isArranged }: HotbarState): CommandFailure | null {
  const isAllowed = (id: ItemId) => step.content.items.some((item) => item.id === id && HOTBAR_KINDS.includes(item.kind));
  const used = places.filter((id) => id !== null);
  if (places.length !== HOTBAR_PLACES || !used.every(isAllowed) || new Set(used).size !== used.length) return "unknownId";
  updatePlayer(step, player.id, { hotbar: { places: [...places], isArranged } });
  return null;
}

function findSluice(step: Step, id: ObjectId): SluiceObject | undefined {
  const object = step.content.map.objects.find((candidate) => candidate.id === id);
  return object?.kind === "sluice" && isPresent(step.state, object) ? object : undefined;
}

function repairSluice(step: Step, player: PlayerState, id: ObjectId): CommandFailure | null {
  const sluice = findSluice(step, id);
  if (!sluice) return "unknownId";
  const { repairedSluices } = step.state.progress;
  if (repairedSluices.includes(id)) return "alreadyDone";
  if (!isInReach(step.content, step.worldOf(step.state), player, sluice)) return "wrongPlace";
  const paid = useUp(player, sluice.repairCost);
  if (!paid) return "missingItems";
  updatePlayer(step, player.id, paid);
  updateProgress(step, { repairedSluices: [...repairedSluices, id] });
  emit(step, "sluiceRepaired", { player: player.id, sluice: id });
  return null;
}

function changeConsent(step: Step, player: PlayerState, id: ObjectId, consent: boolean): CommandFailure | null {
  const sluice = findSluice(step, id);
  if (!sluice) return "unknownId";
  const { openedSluices, repairedSluices } = step.state.progress;
  if (openedSluices.includes(id)) return "alreadyDone";
  if (!repairedSluices.includes(id)) return "notReady";
  if (consent && !isInReach(step.content, step.worldOf(step.state), player, sluice)) return "wrongPlace";
  setConsent(step, id, player.id, consent);
  openIfAllAgree(step, id);
  return null;
}

function setPresence(step: Step, player: PlayerState, presence: "here" | "away"): void {
  if (player.presence === presence) return;
  updatePlayer(step, player.id, { presence });
  emit(step, "playerPresenceChanged", { player: player.id, presence });
  if (presence === "here") return;
  // Niemand soll verpassen, dem er vor dem Weggehen zugestimmt hat.
  for (const { sluice } of step.state.progress.sluiceConsents) setConsent(step, sluice, player.id, false);
  withdrawFates(step, player.id);
  withdrawVotes(step, player.id);
}

function tuneRadio(step: Step, player: PlayerState, { radio: id, frequency }: TuneRadioCommand): CommandFailure | null {
  const radio = step.content.map.objects.find((object) => object.id === id);
  if (radio?.kind !== "radio" || !isPresent(step.state, radio) || !Number.isInteger(frequency)) return "unknownId";
  if (!isInReach(step.content, step.worldOf(step.state), player, radio)) return "wrongPlace";
  emit(step, "radioTuned", { player: player.id, radio: id, frequency });
  return null;
}

const agreedOn = (step: Step, sluice: ObjectId) =>
  step.state.progress.sluiceConsents.find((entry) => entry.sluice === sluice)?.players ?? [];

function setConsent(step: Step, sluice: ObjectId, player: PlayerId, consent: boolean): void {
  const agreed = agreedOn(step, sluice);
  if (agreed.includes(player) === consent) return;
  const players = consent ? [...agreed, player] : agreed.filter((other) => other !== player);
  const others = step.state.progress.sluiceConsents.filter((entry) => entry.sluice !== sluice);
  updateProgress(step, { sluiceConsents: players.length > 0 ? [...others, { sluice, players }] : others });
  emit(step, "sluiceConsentChanged", { sluice, player, consent });
}

function openIfAllAgree(step: Step, sluice: ObjectId): void {
  const agreed = agreedOn(step, sluice);
  if (!step.state.players.every(({ id, presence }) => presence === "gone" || agreed.includes(id))) return;
  const { openedSluices, sluiceConsents } = step.state.progress;
  updateProgress(step, {
    openedSluices: [...openedSluices, sluice],
    sluiceConsents: sluiceConsents.filter((entry) => entry.sluice !== sluice),
  });
  emit(step, "sluiceOpened", { sluice });
}
