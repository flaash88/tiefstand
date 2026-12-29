import type { GameHandle } from "../contracts";
import type { SaveBackup, SaveControls } from "../contracts/modules";
import texts from "../../content/texte/oberflaeche.json";
import { button, el, onTap } from "./dom";
import { savedAtOf } from "./savefile";

export interface SavePanel {
  /** Abschnitt im Pausenmenü, darunter die Stände, bevor das Meer sank. */
  readonly node: HTMLElement;
  /** Steht im Spiel, solange das Speichern nicht klappt. Ein Tipp führt ins Pausenmenü. */
  readonly warning: HTMLButtonElement;
  /** Beim Öffnen des Menüs: vergisst eine offene Frage und sieht nach, welche Sicherungen es gibt. */
  reset(): void;
  /** Liefert, ob eine Frage offen war. Esc verneint sie. */
  dismiss(): boolean;
  /** Das Speichern klappt gerade nicht. */
  isFailing(): boolean;
  destroy(): void;
}

const WHEN = new Intl.DateTimeFormat("de-AT", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

function choice(label: string, act: () => void, className = ""): HTMLButtonElement {
  const answer = button(`choice ${className}`.trim(), label, label);
  onTap(answer, act);
  return answer;
}

function smallLink(label: string, act: () => void): HTMLButtonElement {
  const small = button("link", label, label);
  onTap(small, act);
  return small;
}

/**
 * Zum Startbildschirm, umziehen, neu anfangen, zurück vor eine Schleuse. Gespeichert wird von selbst. Was das laufende Spiel
 * ersetzt, fragt vorher nach, denn es lässt sich nicht zurücknehmen.
 */
export function createSavePanel(game: GameHandle, saves: SaveControls, isTouch: () => boolean, onWarning: () => void): SavePanel {
  const { saves: words } = texts;
  let isFailing = false;
  /** Jede neue Ansicht macht Antworten auf die alte ungültig, etwa eine Datei, die noch gelesen wird. */
  let view = 0;
  let isAsking = false;
  /** Der Knopf, von dem eine Frage kam. Dorthin kehrt der Fokus zurück, sonst drückt man als Nächstes etwas anderes. */
  let askedFrom: (() => HTMLElement | null) | null = null;
  const moveLink = () => seldom.querySelector<HTMLElement>(".link");
  const startOverLink = () => seldom.querySelector<HTMLElement>(".link:last-child");

  const status = el("p", "status");
  status.setAttribute("role", "status");
  const row = el("div", "choices");
  /** Was man selten braucht, steht klein darunter. */
  const seldom = el("div", "seldom");
  const backupList = el("div", "choices");
  const older = el("div", "older hidden", el("h2", "", words.backups), backupList);
  const node = el("div", "saves", status, row, seldom, older);

  const warning = button("choice save-warning hidden", `${words.failedShort}. ${words.failedHow}`, el("strong", "", words.failedShort), el("span", "", words.failedHow));
  warning.setAttribute("role", "alert");
  onTap(warning, onWarning);

  const picker = el("input", "hidden");
  picker.type = "file";
  picker.accept = ".json,application/json";
  picker.addEventListener("change", () => {
    const [file] = picker.files ?? [];
    // Sonst meldet der Browser nichts, wenn man dieselbe Datei noch einmal wählt.
    picker.value = "";
    if (file) void offer(file);
  });

  function show(message: string, choices: readonly HTMLElement[], tone: "calm" | "alert", links: readonly HTMLElement[] = []): void {
    view++;
    const hadFocus = node.contains(document.activeElement);
    status.textContent = message;
    status.classList.toggle("alert", tone === "alert");
    row.replaceChildren(...choices);
    seldom.replaceChildren(...links);
    older.classList.toggle("hidden", isAsking || backupList.childElementCount === 0);
    // Wer mit der Tastatur hier ist, soll nicht wieder ganz oben anfangen.
    if (hadFocus) choices[0]?.focus();
  }

  function rest(message = isFailing ? words.failed : words.auto, tone: "calm" | "alert" = isFailing ? "alert" : "calm"): void {
    isAsking = false;
    const { toStart } = saves;
    const hadFocus = node.contains(document.activeElement);
    show(
      message,
      [
        ...(isFailing ? [choice(words.export, () => void takeAlong(), "main")] : []),
        ...(toStart ? [choice(words.toStart, () => void leave(toStart))] : []),
      ],
      tone,
      [smallLink(words.move, showMove), smallLink(words.startOver, () => ask(words.askStartOver, words.startOver, saves.startOver, startOverLink))],
    );
    if (hadFocus) askedFrom?.()?.focus();
    askedFrom = null;
  }

  function showMove(): void {
    isAsking = true;
    askedFrom = moveLink;
    show(words.moveHow, [choice(words.export, () => void takeAlong()), choice(words.import, () => picker.click()), choice(words.cancel, decline)], "calm");
  }

  /** Klappt das Speichern nicht, läuft das Spiel weiter. Sonst lädt sich die Seite gleich neu. */
  async function leave(toStart: NonNullable<SaveControls["toStart"]>): Promise<void> {
    const asked = view;
    for (const pressed of row.querySelectorAll("button")) pressed.disabled = true;
    const problem = await toStart();
    if (problem !== null && asked === view) rest(words.failed, "alert");
  }

  /** Jede Öffnung einer Schleuse hat ihren eigenen Stand. Das Nachsehen liest sie alle, darum nur beim Öffnen des Menüs. */
  function listBackups(): void {
    const backups = saves.backups?.() ?? [];
    backupList.replaceChildren(
      ...backups.map(({ id, savedAt, stage, day }) => {
        const label = `${words.stage} ${stage}, ${words.day} ${day}`;
        const at = new Date(savedAt);
        // Ein verlorenes Datum darf nicht das ganze Menü kosten.
        const when = Number.isNaN(at.getTime()) ? words.noDate : WHEN.format(at);
        const entry = button("choice", `${label}, ${when}`, el("span", "", label), el("small", "", when));
        onTap(entry, () => ask(`${words.askBackup} ${label}. ${words.askBackupLoss}`, words.goBack, () => void goBack(id), () => entry));
        return entry;
      }),
    );
  }

  async function goBack(id: SaveBackup["id"]): Promise<void> {
    const asked = view;
    const problem = (await saves.loadBackup?.(id)) ?? null;
    // Inzwischen kann hier etwas anderes stehen. Das überschreibt keine verspätete Antwort.
    if (problem !== null && asked === view) rest(problem === "notStored" ? words.problems.notStored : words.backupLost, "alert");
  }

  /** `from`: Knopf, zu dem ein Nein zurückführt. So bleibt man in einer langen Liste an derselben Stelle. */
  function ask(question: string, label: string, act: () => void, from: () => HTMLElement | null): void {
    isAsking = true;
    askedFrom = from;
    const agree = choice(
      label,
      () => {
        for (const answer of row.querySelectorAll("button")) answer.disabled = true;
        act();
      },
      "main",
    );
    show(question, [choice(words.cancel, decline), agree], "calm");
    // Am Handy kann der Knopf dazu weit unter der Frage gestanden sein.
    status.scrollIntoView({ block: "nearest" });
  }

  function decline(): void {
    const from = askedFrom;
    rest();
    from?.()?.scrollIntoView({ block: "nearest" });
  }

  async function offer(file: File): Promise<void> {
    const asked = ++view;
    const savedAt = await savedAtOf(file);
    if (asked !== view) return;
    if (!savedAt) {
      rest(words.problems.damaged, "alert");
      return;
    }
    ask(`${words.askImport} ${WHEN.format(savedAt)}. ${words.askImportLoss}`, words.import, () => void load(file), moveLink);
  }

  async function load(file: File): Promise<void> {
    const asked = view;
    const problem = await saves.importSave(file);
    if (problem !== null && asked === view) rest(words.problems[problem], "alert");
  }

  /** Am Handy über das Teilen-Menü, wo es das für solche Dateien gibt. Sonst landet die Datei bei den Downloads. */
  async function takeAlong(): Promise<void> {
    const file = saves.exportSave();
    const data = { files: [file] };
    if (isTouch() && navigator.canShare?.(data)) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        // Wer das Menü schließt, will nichts teilen. Alles andere darf den Spielstand nicht kosten.
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(file);
    const link = el("a");
    link.href = url;
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    rest(`${words.exported} ${file.name}`);
  }

  const failing = (next: boolean) => {
    if (next === isFailing) return;
    isFailing = next;
    warning.classList.toggle("hidden", !next);
    node.classList.toggle("failing", next);
    if (!isAsking) rest();
  };
  const stopListening = [game.events.on("saveFailed", () => failing(true)), game.events.on("gameSaved", () => failing(false))];
  rest();

  return {
    node,
    warning,
    isFailing: () => isFailing,
    reset() {
      askedFrom = null;
      listBackups();
      rest();
    },
    dismiss() {
      if (!isAsking) return false;
      decline();
      return true;
    },
    destroy() {
      for (const stop of stopListening) stop();
    },
  };
}
