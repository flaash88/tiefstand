import { renderBoss, renderLibrary, type Rendered } from "./library";
import { renderMusic } from "./music/fragments";

function buffersOf(part: Rendered): Transferable[] {
  if (part.kind === "take") return [part.samples.buffer];
  if (part.kind === "rhythm") return part.rhythm.channels.map(({ buffer }) => buffer);
  if (part.kind === "music") return part.music.channels.map(({ buffer }) => buffer);
  if (part.kind === "boss") return part.boss.channels.map(({ buffer }) => buffer);
  return [part.loops.soft, part.loops.deep, part.loops.radio, ...part.loops.cave, ...part.loops.cavern].map(({ buffer }) => buffer);
}
/** Der Startbildschirm braucht nur sein eigenes Stück, ein Boss nur seine. */
const parts = (): Iterable<Rendered> => (self.name === "title" ? [{ kind: "music", music: renderMusic("title", "title") }] : self.name === "boss" ? renderBoss() : renderLibrary());

// Abseits des Spielbilds: Ein Platscher zu rechnen dauert fast so lang wie ein ganzes Bild.
for (const part of parts()) self.postMessage(part, { transfer: buffersOf(part) });
self.close();
