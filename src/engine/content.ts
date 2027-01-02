import items from "../../content/gegenstaende.json";
import clothing from "../../content/kleidung.json";
import tiles from "../../content/kacheln.json";
import map from "../../content/karten/riff.json";
import arena from "../../content/karten/riff-arena.json";
import caves from "../../content/karten/kalkhoehlen.json";
import decisions from "../../content/entscheidungen.json";
import bosses from "../../content/bosse.json";
import limebackSpoils from "../../content/kalkruecken-belohnungen.json";
import species from "../../content/gegner.json";
import quests from "../../content/quests.json";
import recipes from "../../content/rezepte.json";
import tuning from "../../content/spielwerte.json";
import dialogs from "../../content/texte/dialoge.json";
import radio from "../../content/texte/funk.json";
import itemTexts from "../../content/texte/gegenstaende.json";
import questTexts from "../../content/texte/quests.json";
import voices from "../../content/texte/stimmen.json";
import type {
  BossFile,
  BossSpoils,
  ClothingFile,
  DialogFile,
  GameContent,
  ItemDef,
  ItemFile,
  MapFile,
  QuestFile,
  RadioFile,
  RecipeDef,
  RecipeFile,
  SpeciesFile,
  TileFile,
  TuningFile,
} from "../contracts";
import { joinSections } from "../core/sections";
import { spoilsRecipes } from "../core/spoils";

/** So viel Himmel liegt mindestens über Reihe 0. */
export const SKY_ROWS = 30;
/** Was zum Riff dazukommt. Jede Datei nennt mit `x` und `y` selbst, wo sie liegt. */
const MORE_SECTIONS: readonly MapFile[] = [arena as unknown as MapFile, caves as MapFile];

/** Die Inhalte mit der ganzen Welt als Karte, so wie sie gespielt werden. */
export function loadWorld(): GameContent {
  const content = loadContent();
  return { ...content, map: joinSections([content.map, ...MORE_SECTIONS], SKY_ROWS) };
}

/** Aus jedem Teil in `kleidung.json` werden ein Gegenstand und sein Rezept. Man lernt es, sobald der Werkplatz dafür steht. */
function tailor({ station, pieces }: ClothingFile): { readonly items: readonly ItemDef[]; readonly recipes: readonly RecipeDef[] } {
  return {
    items: pieces.map(({ cost: _cost, ...piece }) => ({ ...piece, kind: "clothing" })),
    recipes: pieces.map(({ id, cost }) => ({ id, station: "harbor", needs: station, group: "clothing", learnedBy: { by: "station" }, cost, result: { item: id, count: 1 } })),
  };
}

/**
 * Die Inhalte, wie sie in ihren Dateien stehen. Die Karte ist hier nur das Riff.
 *
 * TypeScript liest aus JSON nur `string` statt der genauen Werte, deshalb die Umwandlungen.
 * Ob die Dateien wirklich zum Format passen, prüfen die Tests aus K2.
 */
export function loadContent(): GameContent {
  const clothes = tailor(clothing as unknown as ClothingFile);
  const crafting = recipes as RecipeFile;
  const spoils: readonly BossSpoils[] = [limebackSpoils as unknown as BossSpoils];
  return {
    tiles: (tiles as TileFile).tiles,
    items: [...(items as ItemFile).items, ...clothes.items],
    ...crafting,
    recipes: [...crafting.recipes, ...clothes.recipes, ...spoilsRecipes(spoils)],
    spoils,
    ...(species as SpeciesFile),
    ...(bosses as unknown as BossFile),
    tuning: tuning as TuningFile,
    map: map as unknown as MapFile,
    quests: (quests as unknown as QuestFile).quests,
    decisions: decisions.decisions,
    texts: {
      items: itemTexts.items,
      quests: questTexts.quests,
      voices: voices.voices,
      dialogs: (dialogs as unknown as DialogFile).dialogs,
      messages: (radio as unknown as RadioFile).messages,
    },
  };
}
