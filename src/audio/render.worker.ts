import { renderBoss, renderWhole, renderLibrary, type Rendered } from "./library";
import { renderMusic } from "./music/fragments";
import { PIECE_IDS } from "./music/pieces";

function buffersOf(part: Rendered): Transferable[] {
  if (part.kind === "take") return [part.samples.buffer];
  if (part.kind === "rhythm") return part.rhythm.channels.map(({ buffer }) => buffer);
  if (part.kind === "music") return part.music.channels.map(({ buffer }) => buffer);
  if (part.kind === "piece") return part.piece.channels.map(({ buffer }) => buffer);
  if (part.kind === "boss") return part.boss.channels.map(({ buffer }) => buffer);
  return [part.loops.soft, part.loops.deep, part.loops.radio, ...part.loops.cave].map(({ buffer }) => buffer);
}
/** Der Startbildschirm braucht nur sein eigenes Stück, ein Boss nur seine, ein ganzes Stück nur sich selbst. */
function parts(): Iterable<Rendered> {
  if (self.name === "title") return [{ kind: "music", music: renderMusic("title", "title") }];
  if (self.name === "boss") return renderBoss();
  const whole = PIECE_IDS.find((piece) => piece === self.name);
  return whole ? renderWhole(whole) : renderLibrary();
}

// Abseits des Spielbilds: Ein Platscher zu rechnen dauert fast so lang wie ein ganzes Bild.
for (const part of parts()) self.postMessage(part, { transfer: buffersOf(part) });
self.close();
