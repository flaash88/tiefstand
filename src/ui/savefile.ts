/** Weit über jedem echten Spielstand. Ein versehentlich gewähltes Video soll das Handy nicht lahmlegen. */
const MAX_BYTES = 10_000_000;

/**
 * Wann diese Datei gesichert wurde. `null`: Das ist kein Spielstand. Nur für die Rückfrage vor dem Laden, wirklich
 * geprüft wird die Datei erst dabei.
 */
export async function savedAtOf(file: Pick<Blob, "size" | "text">): Promise<Date | null> {
  if (file.size > MAX_BYTES) return null;
  try {
    const content: unknown = JSON.parse(await file.text());
    if (typeof content !== "object" || content === null || !("savedAt" in content) || typeof content.savedAt !== "string") return null;
    const savedAt = new Date(content.savedAt);
    return Number.isNaN(savedAt.getTime()) ? null : savedAt;
  } catch {
    return null;
  }
}
