export interface PageView extends EventTarget {
  readonly document: EventTarget & Pick<Document, "hidden" | "hasFocus">;
}

/**
 * Sitzt gerade jemand am Spiel? Liefert den Stand beim Öffnen und meldet danach jeden Wechsel. Anwesend ist nur, wessen
 * Fenster den Fokus hat. So läuft auch bei zwei offenen Reitern nie mehr als einer.
 */
export function watchPresence(view: PageView, changed: (present: boolean) => void): boolean {
  const page = view.document;
  const isWatching = () => !page.hidden && page.hasFocus();
  const start = isWatching();
  let present = start;
  const set = (next: boolean) => {
    if (next === present) return;
    present = next;
    changed(next);
  };
  const leave = () => set(false);
  const arrive = () => set(true);
  // Nicht jedes Handy meldet nach dem App-Wechsel den Fokus zurück. Spätestens die erste Berührung zählt.
  // `capture`, damit die Oberfläche sie nicht vorher abfängt.
  for (const type of ["focus", "pointerdown", "keydown"]) view.addEventListener(type, arrive, { capture: true });
  for (const type of ["blur", "pagehide"]) view.addEventListener(type, leave);
  view.addEventListener("pageshow", () => isWatching() && arrive());
  page.addEventListener("visibilitychange", () => {
    if (page.hidden) leave();
    else if (isWatching()) arrive();
  });
  return start;
}
