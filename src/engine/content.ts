import items from "../../content/gegenstaende.json";
import tiles from "../../content/kacheln.json";
import map from "../../content/karten/riff.json";
import recipes from "../../content/rezepte.json";
import tuning from "../../content/spielwerte.json";
import radio from "../../content/texte/funk.json";
import type { GameContent, ItemFile, MapFile, RadioFile, RecipeFile, TileFile, TuningFile } from "../contracts";

/**
 * TypeScript liest aus JSON nur `string` statt der genauen Werte, deshalb die Umwandlungen.
 * Ob die Dateien wirklich zum Format passen, prüfen die Tests aus K2.
 */
export function loadContent(): GameContent {
  return {
    tiles: (tiles as TileFile).tiles,
    items: (items as ItemFile).items,
    recipes: (recipes as RecipeFile).recipes,
    tuning: tuning satisfies TuningFile,
    map: map as unknown as MapFile,
    radio: radio as unknown as RadioFile,
  };
}
