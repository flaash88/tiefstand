import type { LayerDef } from "../contracts";
import type { LayerPlace, Rect } from "./landscape/backdrop";

/** So viele Bilder kann jede Grafikkarte zugleich lesen. Eines davon ist die Welt selbst. */
const MAX_LAYERS = 7;

/** Lage des kleinen Bilds unter dem großen. Ein Bildpunkt darin ist ein Bildpunkt der Welt. */
export interface SmallPicture {
  /** Linke obere Ecke in ganzen Bildpunkten der Welt. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  /** So viele Bildpunkte des großen Bilds liegen links und oben außerhalb. Damit gleitet die Kamera, statt zu springen. */
  readonly shift: { readonly x: number; readonly y: number };
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * `screen`: Größe des großen Bilds. `corner`: Ecke des Ausschnitts in Bildpunkten der Welt, auf Bildpunkte des großen Bilds gerundet.
 * `usualZoom`: die kleinste Vergrößerung. Danach richtet sich die Größe, damit es beim Heranrücken nicht in jedem Bild neu entsteht.
 */
export function smallPictureOf(screen: Size, corner: { readonly x: number; readonly y: number }, zoom: number, usualZoom = zoom): SmallPicture {
  const along = (start: number) => {
    const shown = Math.round(start * zoom);
    const first = Math.floor(shown / zoom);
    return { first, shift: shown - first * zoom };
  };
  const x = along(corner.x);
  const y = along(corner.y);
  return {
    x: x.first,
    y: y.first,
    // Am Rand schaut meist noch ein angeschnittener Bildpunkt herein.
    width: Math.ceil(screen.width / usualZoom) + 1,
    height: Math.ceil(screen.height / usualZoom) + 1,
    shift: { x: x.shift, y: y.shift },
  };
}

/** Nur diese Zeilen des kleinen Bilds, in Bildpunkten der Welt. Höhe 0, wenn sie außerhalb liegen. */
export function rowsOf({ x, y, width, height, shift }: SmallPicture, zoom: number, rows: { readonly top: number; readonly bottom: number }): SmallPicture {
  const top = Math.max(y, Math.floor(rows.top));
  const bottom = Math.min(y + height, Math.ceil(rows.bottom));
  return { x, y: top, width, height: Math.max(0, bottom - top), shift: { x: shift.x, y: shift.y - (top - y) * zoom } };
}

/** Rechnet Bildpunkte der Grafikkarte, die unten links beginnen, in Stellen eines Bilds um: `at * [0, 1] + [2, 3]`. */
export type Mapping = readonly [scaleX: number, scaleY: number, offsetX: number, offsetY: number];

/** `shift`: So viele Bildpunkte des großen Bilds liegen links und oben außerhalb. */
export function mappingOf(size: Size, shift: { readonly x: number; readonly y: number }, screenHeight: number, zoom: number): Mapping {
  const [width, height] = [size.width * zoom, size.height * zoom];
  return [1 / width, 1 / height, shift.x / width, 1 - (screenHeight + shift.y) / height];
}

export interface LayerWindow {
  readonly mapping: Mapping;
  /** Unterste und oberste Zeile im großen Bild, von unten gezählt. Die oberste gehört nicht mehr dazu. */
  readonly rows: readonly [from: number, to: number];
}

/** Jede Ebene wandert anders schnell und braucht darum ihre eigene Verschiebung. Teilten sie sich eine, würde die Ferne zittern. */
export function layerWindow(place: LayerPlace, image: Size, view: Rect, screenHeight: number, zoom: number): LayerWindow {
  const onScreen = (y: number) => Math.round((y - view.y) * zoom);
  const top = onScreen(place.y);
  const repeat = image.width * zoom;
  // Klein halten: Grafikkarten rechnen mit großen Zahlen ungenau.
  const x = ((Math.round(place.tileX * zoom) % repeat) + repeat) % repeat;
  return {
    mapping: mappingOf(image, { x, y: Math.round(place.tileY * zoom) - top }, screenHeight, zoom),
    rows: [screenHeight - onScreen(place.y + place.height), screenHeight - top],
  };
}

const blendLayer = (i: number) => `
      if (at.y > uRows${i}.x && at.y < uRows${i}.y && color.a < 1.0) {
        vec2 from = at * uMap${i}.xy + uMap${i}.zw;
        color += (1.0 - color.a) * uAlpha${i} * texture2D(uLayer${i}, vec2(fract(from.x), from.y));
      }`;

/** Passen so viele Ebenen in den Shader? Sonst entsteht alles in voller Größe. */
export const fitsShader = (layers: readonly unknown[]) => layers.length <= MAX_LAYERS;

/**
 * Klebt diese Ebene fest an der Welt? Dann passt sie Bildpunkt auf Bildpunkt in das kleine Bild. Alles andere wandert in
 * feineren Schritten und muss in voller Größe gezeichnet werden.
 */
export const sticksToWorld = ({ followX, followY, driftX = 0 }: LayerDef) => followX === 1 && followY === 1 && driftX === 0;

/**
 * Vergrößert die Welt und mischt die Ebenen dahinter in einem einzigen Durchgang. Von vorn nach hinten: Wo Fels steht,
 * wird keine Ebene mehr gelesen. Läuft für jeden Bildpunkt des Bildschirms, darum ist alles andere vorher ausgerechnet.
 */
export function enlargeShader(layers: readonly LayerDef["visible"][]): string {
  const uniforms = layers.map((_, i) => `uniform sampler2D uLayer${i};\nuniform vec4 uMap${i};\nuniform vec2 uRows${i};\nuniform float uAlpha${i};\n`);
  const without = (hidden: LayerDef["visible"]) => layers.map((visible, i) => (visible === hidden ? "" : blendLayer(i))).toReversed().join("");
  return `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uWorld;
uniform vec4 uWorldMap;
uniform float uSea;
uniform vec3 uSkyColor;
uniform vec3 uSeaColor;
${uniforms.join("")}
void main() {
  vec2 at = gl_FragCoord.xy;
  vec4 color = texture2D(uWorld, at * uWorldMap.xy + uWorldMap.zw);
  if (color.a < 1.0) {
    if (at.y > uSea) {${without("belowSea")}
      color.rgb += (1.0 - color.a) * uSkyColor;
    } else {${without("aboveSea")}
      color.rgb += (1.0 - color.a) * uSeaColor;
    }
  }
  gl_FragColor = vec4(color.rgb, 1.0);
}`;
}
