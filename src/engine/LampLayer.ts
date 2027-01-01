import * as Phaser from "phaser";
import { TILE_SIZE, type GameState } from "../contracts";
import type { World } from "../core/world";
import { DEPTH } from "./depth";
import { drawLampLight, lampsIn, shareOf, spreadLamp, shinesInto, type Lamp, type LampLight } from "./landscape/lamps";
import { lightIn } from "./landscape/light";
import type { Stage } from "./Stage";
import { addTexture } from "./textures";
import type { TileArea } from "./TileLayer";

/** So stark kommt der warme Schein dazu: in der Sonne kaum, nachts und in Höhlen deutlich. */
const GLOW = { bright: 0.12, dark: 0.4 };
/** So viel nimmt eine Laterne der Nacht weg. Ganz hell wie am Tag wird es nicht. */
const OPENING = 0.82;
/** Die Flamme atmet ein wenig. */
const BREATH = 0.05;
const BREATH_SECONDS = 3.4;

interface Shown {
  readonly texture: string;
  readonly glow: Phaser.GameObjects.Image;
  /** Fehlt ohne Schleier. Dann bleibt nur der Schein. */
  readonly hole: Phaser.GameObjects.Image | null;
  readonly phase: number;
  /** Wie wenig Tageslicht hierher findet, 0 bis 1. In der Höhle zählt eine Laterne auch mittags. */
  readonly gloom: number;
  /** Danach zeigt sich, ob es dasselbe Licht ist wie beim letzten Mal. */
  readonly light: LampLight;
  /** Stehen viele beisammen, leuchtet jede schwächer. */
  share: number;
}

/** Licht der Laternen: Sie öffnen die Nacht um sich und legen einen warmen Schein auf die Welt. Das Gelände malt seinen Teil selbst. */
export class LampLayer {
  private readonly shown = new Map<string, Shown>();
  private drawn = "";
  private drawnChanges: GameState["tileChanges"] | null = null;
  private pictures = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly isCalm: () => boolean,
  ) {}

  /** `night` von 0 am Tag bis 1. `others`: was außer den Kacheln leuchtet, in der ganzen Welt. */
  update(area: TileArea, world: World, { tileChanges }: Pick<GameState, "tileChanges">, seconds: number, night: number, others: readonly Lamp[] = []): void {
    const wanted = [area.left, area.top, area.right, area.bottom, ...others.flatMap(({ x, y, reach }) => [x, y, reach])].join();
    if (wanted !== this.drawn || tileChanges !== this.drawnChanges) {
      this.find(area, world, others, tileChanges !== this.drawnChanges);
      this.drawn = wanted;
      this.drawnChanges = tileChanges;
    }
    for (const { glow, hole, phase, gloom, share } of this.shown.values()) {
      const strength = share * (this.isCalm() ? 1 : 1 + BREATH * Math.sin((seconds / BREATH_SECONDS + phase) * 2 * Math.PI));
      const dark = Math.max(night, gloom);
      glow.setAlpha((GLOW.bright + (GLOW.dark - GLOW.bright) * dark) * strength);
      hole?.setAlpha(OPENING * dark * strength).setVisible(dark > 0);
    }
  }

  private find(area: TileArea, world: World, others: readonly Lamp[], isRebuilt: boolean): void {
    const gone = new Set(this.shown.keys());
    for (const lamp of [...lampsIn(world, area), ...others.filter((other) => shinesInto(other, area))]) {
      const name = `${lamp.x},${lamp.y},${lamp.reach}`;
      const known = this.shown.get(name);
      if (known && !isRebuilt) {
        gone.delete(name);
        continue;
      }
      const light = spreadLamp(world, lamp);
      if (known && known.light.values.every((value, i) => value === light.values[i])) {
        gone.delete(name);
        continue;
      }
      // Eine Wand ist dazugekommen oder weg, dann fällt das Licht anders.
      if (known) this.remove(name, known);
      gone.delete(name);
      const texture = `lamp-${this.pictures++}`;
      addTexture(this.scene.textures, texture, drawLampLight(light));
      const [x, y] = [light.left * TILE_SIZE, light.top * TILE_SIZE];
      // Nicht ADD: Vor dem Himmel ist die Fläche durchsichtig, dort löschte jede Laterne den Schein der vorigen.
      const glow = this.stage.put(this.scene.add.image(x, y, texture).setOrigin(0, 0).setBlendMode(Phaser.BlendModes.SCREEN), DEPTH.lamps);
      const hole = this.stage.hasVeil ? this.stage.openVeil(this.scene.add.image(x, y, texture).setOrigin(0, 0)) : null;
      const daylight = lightIn({ left: lamp.x, top: lamp.y, right: lamp.x, bottom: lamp.y }, world).ambient[0] ?? 1;
      this.shown.set(name, { texture, glow, hole, gloom: 1 - daylight, phase: (lamp.x * 0.37 + lamp.y * 0.21) % 1, light, share: 1 });
    }
    for (const name of gone) {
      const lamp = this.shown.get(name);
      if (lamp) this.remove(name, lamp);
    }
    const lights = [...this.shown.values()].map(({ light }) => light);
    for (const lamp of this.shown.values()) lamp.share = shareOf(lamp.light, lights);
  }

  private remove(name: string, { texture, glow, hole }: Shown): void {
    glow.destroy();
    hole?.destroy();
    this.scene.textures.remove(texture);
    this.shown.delete(name);
  }
}
