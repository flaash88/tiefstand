import type { PlayerPose, Vec2 } from "../contracts";
import { glide } from "./caveCamera";

export interface JumpCamera {
  /**
   * Die Höhe, der das Bild folgt. `middle` ist die Mitte der Figur, alles in Feldern. Springt sie vom Boden ab, bleibt das Bild unten,
   * damit man das Tier unter ihr weiter sieht. Erst nach der Landung geht es mit. Fällt sie tiefer, folgt es sofort.
   */
  follow(middle: Vec2, pose: PlayerPose, seconds: number): number;
}

/** Weiter bewegt sich niemand in einem Bild. Dann wurde die Figur versetzt. */
const TELEPORT = 2;
/** So nahe dürfen die Füße beim Sprung dem oberen Bildrand kommen, als Anteil der Bildhöhe. Sonst lässt sie das Bild nie so weit hinauf. */
const HIGHEST = 0.16;

const isOnFoot = (pose: PlayerPose) => pose === "idle" || pose === "run";

/** Obere Bildkante, bei der eine springende Figur noch ganz im Bild ist. `feet`: Höhe der Füße. */
export const keepInView = (top: number, feet: number, rows: number): number => Math.min(top, feet - HIGHEST * rows);

export function createJumpCamera(): JumpCamera {
  /** Hier sprang sie ab. `null`: Das Bild geht mit ihr mit. */
  let ground: number | null = null;
  /** So weit hinkt das Bild noch hinterher, und wie schnell sich das ändert. */
  let lag = 0;
  let speed = 0;
  let last: { readonly middle: Vec2; readonly pose: PlayerPose; readonly seconds: number } | null = null;

  return {
    follow(middle, pose, seconds) {
      const isNew = !last || Math.hypot(middle.x - last.middle.x, middle.y - last.middle.y) > TELEPORT;
      if (!last || isNew) [ground, lag, speed] = [null, 0, 0];
      else {
        const isAirborne = pose === "jump" || pose === "fall";
        if (pose === "jump" && isOnFoot(last.pose)) ground = last.middle.y;
        else if (!isAirborne && ground !== null && !(isOnFoot(pose) && middle.y > last.middle.y)) {
          // Gezeichnet kommt sie erst kurz nach der Landung ganz unten an, so lange wartet das Bild. Ab jetzt zählt wieder sie. Der Abstand bis dorthin schwindet weich.
          lag += ground - middle.y;
          ground = null;
        }
        [lag, speed] = glide(lag, 0, speed, Math.max(0, Math.min(0.1, seconds - last.seconds)));
        if (Math.abs(lag) < 0.001 && Math.abs(speed) < 0.001) [lag, speed] = [0, 0];
      }
      if (ground !== null) ground = Math.max(ground, middle.y);
      last = { middle, pose, seconds };
      return (ground ?? middle.y) + lag;
    },
  };
}
