/** So beginnt alles, was mit gzip gepackt ist. */
const GZIP = [0x1f, 0x8b];

const through = (bytes: BufferSource, change: CompressionStream | DecompressionStream) =>
  new Response(new Blob([bytes]).stream().pipeThrough(change)).arrayBuffer();

/** Packt einen Spielstand, meist auf ein Zehntel. Browser, die das nicht können, legen ihn so ab, wie er ist. */
export async function pack(text: string): Promise<ArrayBuffer> {
  const bytes = new TextEncoder().encode(text);
  return typeof CompressionStream === "undefined" ? bytes.buffer : through(bytes, new CompressionStream("gzip"));
}

/** Wirft, wenn die Daten beschädigt sind. */
export async function unpack(data: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(data);
  const isPacked = GZIP.every((byte, i) => bytes[i] === byte);
  return new TextDecoder().decode(isPacked ? await through(bytes, new DecompressionStream("gzip")) : bytes);
}
