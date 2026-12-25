import { renderLibrary, type Rendered } from "./library";

const buffersOf = (part: Rendered) =>
  part.kind === "take" ? [part.samples.buffer] : [part.loops.soft, part.loops.deep, part.loops.radio, ...part.loops.cave].map(({ buffer }) => buffer);

// Abseits des Spielbilds: Ein Platscher zu rechnen dauert fast so lang wie ein ganzes Bild.
for (const part of renderLibrary()) self.postMessage(part, { transfer: buffersOf(part) });
self.close();
