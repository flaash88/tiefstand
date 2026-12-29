/**
 * Schreibt die drei Entwürfe als WAV: node src/audio/music/export.mjs <ordner>
 * Läuft ohne Browser. Vite übersetzt dabei nur das TypeScript.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const RATE = 44_100;
const root = fileURLToPath(new URL("../../..", import.meta.url));
const folder = process.argv[2] && resolve(process.argv[2]);
if (!folder) throw new Error("Wohin? node src/audio/music/export.mjs <ordner>");

function toWav([left, right]) {
  const data = Buffer.alloc(44 + left.length * 4);
  data.write("RIFF", 0);
  data.writeUInt32LE(36 + left.length * 4, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(RATE, 24);
  data.writeUInt32LE(RATE * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(left.length * 4, 40);
  for (let index = 0; index < left.length; index++) {
    data.writeInt16LE(Math.round(left[index] * 32767), 44 + index * 4);
    data.writeInt16LE(Math.round(right[index] * 32767), 46 + index * 4);
  }
  return data;
}

mkdirSync(folder, { recursive: true });
const server = await createServer({ root, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { DRAFTS, renderDraft, timeline } = await server.ssrLoadModule("/src/audio/music/drafts.ts");
for (const draft of DRAFTS) {
  const sides = renderDraft(draft, RATE);
  writeFileSync(join(folder, `${draft.id}.wav`), toWav(sides));
  writeFileSync(join(folder, `${draft.id}.json`), JSON.stringify({ name: draft.name, seconds: sides[0].length / RATE, notes: timeline(draft) }));
  process.stdout.write(`${draft.id}: ${(sides[0].length / RATE).toFixed(1)} s\n`);
}
await server.close();
