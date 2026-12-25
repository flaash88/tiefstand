import type { MapFile } from "../../contracts";
import riff from "../../../content/karten/riff.json";
import { paintDryStyleProbe, paintStyleProbe } from "./index";

/** Zeigt die Stilproben: `npm run dev`, dann /src/art/stilprobe/index.html, trocken mit `?trocken`. */
const SCALE = 3;

const isDry = new URLSearchParams(location.search).has("trocken");
const image = (isDry ? paintDryStyleProbe : paintStyleProbe)(riff as MapFile);
const small = new OffscreenCanvas(image.width, image.height);
small.getContext("2d")?.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);

const canvas = document.getElementById("probe");
if (canvas instanceof HTMLCanvasElement) {
  canvas.width = image.width * SCALE;
  canvas.height = image.height * SCALE;
  const context = canvas.getContext("2d");
  if (context) {
    context.imageSmoothingEnabled = false;
    context.drawImage(small, 0, 0, canvas.width, canvas.height);
  }
}
