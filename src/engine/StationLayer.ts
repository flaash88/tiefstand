import * as Phaser from "phaser";
import { TILE_SIZE, type ArtProvider, type PlacedId, type PlayerId, type StationId, type StationPicture, type StationState } from "../contracts";
import type { GameSession } from "../core/soloSession";
import { DEPTH } from "./depth";
import type { Lamp } from "./landscape/lamps";
import type { Stage } from "./Stage";
import { createBusy, stationLamp } from "./stationPlay";
import { addSheet } from "./textures";

const GHOST_ALPHA = 0.55;
/** Rostrot wie das Zeichen im Rahmen. */
const REFUSED = 0xe8a898;

interface Painted {
  readonly key: string;
  readonly lights: string | null;
  readonly picture: StationPicture;
}
interface Shown {
  readonly image: Phaser.GameObjects.Image;
  readonly light: Phaser.GameObjects.Image;
  /** Dasselbe Bild dünnt dort den Schleier aus: Glut bleibt nachts hell. Fehlt ohne Schleier. */
  readonly hole: Phaser.GameObjects.Image | null;
}

/** Werkplätze zum Hinstellen. Sie stehen hinter dem Gelände, so geht ein hohes Rohr durch eine niedrige Decke. */
export class StationLayer {
  private readonly shown = new Map<PlacedId, Shown>();
  private readonly painted = new Map<string, Painted | null>();
  private readonly busy: ReturnType<typeof createBusy>;
  private readonly ghost: Phaser.GameObjects.Image;
  private seconds = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly stage: Stage,
    private readonly session: GameSession,
    private readonly art: ArtProvider,
  ) {
    this.busy = createBusy(session.content.recipes, session.content.upgrades);
    const workers = new Map<PlayerId, PlacedId>();
    const stops = [
      session.events.on("workStarted", ({ player, placed }) => void workers.set(player, placed)),
      session.events.on("workFinished", ({ player }) => {
        const placed = workers.get(player);
        if (placed !== undefined) this.busy.worked(placed, this.seconds, player);
      }),
      session.events.on("itemCrafted", ({ player, recipe }) => this.busy.crafted(player, recipe, session.state, this.seconds)),
      session.events.on("itemUpgraded", ({ player, item, upgrades }) => this.busy.upgraded(player, item, upgrades, session.state, this.seconds)),
    ];
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => stops.forEach((stop) => stop()));
    this.ghost = stage.put(scene.add.image(0, 0, "__DEFAULT").setOrigin(0, 1).setVisible(false), DEPTH.target);
  }

  /** Gibt zurück, was davon leuchtet. */
  update(seconds: number): readonly Lamp[] {
    this.seconds = seconds;
    const { state } = this.session;
    const stations = (state.placed ?? []).filter((thing): thing is StationState => thing.kind === "station");
    const lamps: Lamp[] = [];
    for (const station of stations) {
      const painted = this.paint(station.station, station.level, this.busy.isBusy(station.id, state, seconds));
      if (!painted) continue;
      const { image, light, hole } = this.shown.get(station.id) ?? this.add(station.id, painted);
      const { frames, framesPerSecond, left, shine } = painted.picture;
      const frame = Math.floor(seconds * framesPerSecond) % frames.length;
      const [x, y] = [station.x * TILE_SIZE + left, (station.y + 1) * TILE_SIZE];
      image.setTexture(painted.key, frame).setPosition(x, y);
      for (const glow of [light, hole]) {
        glow?.setVisible(painted.lights !== null).setPosition(x, y);
        if (painted.lights !== null) glow?.setTexture(painted.lights, frame);
      }
      if (shine) lamps.push(stationLamp(station, shine));
    }
    for (const [id, { image, light, hole }] of this.shown) {
      if (stations.some((station) => station.id === id)) continue;
      for (const object of [image, light, hole]) object?.destroy();
      this.shown.delete(id);
    }
    return lamps;
  }

  /** Durchscheinend, wie er dort stünde. */
  showPreview(isShown: boolean): void {
    const { content, localPlayer, state } = this.session;
    const preview = isShown ? this.session.focusOf(localPlayer).buildPreview : null;
    const def = preview && content.items.find(({ id }) => id === preview.item);
    const bench = def?.kind === "fixture" ? def.bench : undefined;
    const carried = state.players.find(({ id }) => id === localPlayer)?.inventory.slots ?? [];
    // Hingestellt wird das beste Stück aus der Tasche.
    const level = 1 + Math.max(0, ...carried.map((stack) => (stack?.item === preview?.item ? (stack?.piece?.upgrades ?? 0) : 0)));
    const painted = bench && preview?.problem !== "tooFar" ? this.paint(bench.station, level, false) : null;
    this.ghost.setVisible(Boolean(painted));
    if (!painted || !preview) return;
    this.ghost
      .setTexture(painted.key, 0)
      .setPosition(preview.at.x * TILE_SIZE + painted.picture.left, (preview.at.y + 1) * TILE_SIZE)
      .setAlpha(preview.problem ? GHOST_ALPHA * 0.6 : GHOST_ALPHA)
      .setTint(preview.problem ? REFUSED : 0xffffff);
  }

  hidePreview(): void {
    this.ghost.setVisible(false);
  }

  private add(id: PlacedId, { key }: Painted): Shown {
    const create = (depth: number) => this.stage.put(this.scene.add.image(0, 0, key, 0).setOrigin(0, 1), depth);
    const shown = {
      image: create(DEPTH.objectsBehindTerrain),
      light: create(DEPTH.objectsBehindTerrain + 0.1),
      hole: this.stage.hasVeil ? this.stage.openVeil(this.scene.add.image(0, 0, key, 0).setOrigin(0, 1)) : null,
    };
    this.shown.set(id, shown);
    return shown;
  }

  private paint(station: StationId, level: number, isBusy: boolean): Painted | null {
    const key = `station-${station}-${level}-${isBusy}`;
    const known = this.painted.get(key);
    if (known !== undefined) return known;
    const picture = this.art.drawStation?.(station, level, isBusy) ?? null;
    if (picture) {
      addSheet(this.scene.textures, key, picture.frames);
      if (picture.lights.length > 0) addSheet(this.scene.textures, `${key}-lights`, picture.lights);
    }
    const painted = picture && { key, lights: picture.lights.length > 0 ? `${key}-lights` : null, picture };
    this.painted.set(key, painted);
    return painted;
  }
}
