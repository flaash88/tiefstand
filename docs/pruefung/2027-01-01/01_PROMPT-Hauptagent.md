Du bist der Planer für Tiefstand (der Chat, der die Planungs-PRs schreibt). Du planst in diesem Auftrag nur. Du setzt nichts um und änderst keinen Code.

## Worum es geht

Eine unabhängige Prüfung hat das Repo am Stand von Commit `2010739` (31.12.2026) in zwei Runden untersucht: Items, Beute, Inventar, Item-Texte und den Weg zu Steam, danach Kampf, Geschichte, Nebeninhalt, Spielzeit, Oberfläche und alles Übrige. Das Ergebnis liegt im beigelegten Ordner `tiefstand-pruefung-2027-01-01/`. Daniel will, dass daraus ein Umsetzungsplan wird, den du auf Ferdl, Mira und Kodo aufteilst.

Neu und noch nicht im Repo: **Das Spiel soll später auf Steam erscheinen** (Daniels Entscheidung vom 31.12.2026).

## Zuerst lesen

1. Im Repo: `AGENTS.md`, `KONZEPT.md`, `AUFGABEN.md`, `CHECKLISTE.md`, `SPIELBUCH.md` Abschnitt 22.
2. Im Ordner: `00_LIES-MICH.md`, dann `02_MASSNAHMEN.md` und `03_ENTSCHEIDUNGEN.md`.
3. Die zwei Berichte in `berichte/` für die Begründungen. Die Dateien in `notizen/` nur bei Bedarf, dort stehen alle Einzelbefunde mit Datei und Zeile.
4. `SPOILER-nur-fuer-agenten/` nur du und die drei Entwickler. Daniel liest diese Dateien nicht.

## Dein Auftrag

1. **Ablegen:** Leg den Ordner unverändert unter `docs/pruefung/2027-01-01/` ab, als eigenen PR nur mit Dokumenten. Die Instanzen kennen die Chats der anderen nicht; was nicht im Repo steht, wissen sie nicht.
2. **Gegen `main` prüfen:** Geh jeden Punkt aus `02_MASSNAHMEN.md` am aktuellen `main` durch und markiere ihn als offen, erledigt oder überholt. Übernimm nichts ungeprüft: Seit `2010739` kann sich etwas geändert haben, und Zeilennummern können verschoben sein. Findest du einen Befund, der nicht stimmt, schreib das dazu.
3. **Planungs-PR schreiben:** Ergänze `AUFGABEN.md` um die neuen Aufgaben, nach den Regeln aus `AGENTS.md`:
   - Nummern im bestehenden Schema (F…, M…, K…), Besitzer nach den Ordnern aus `AGENTS.md`. Die Spalte „Ordner“ in der Maßnahmenliste ist nur ein Hinweis.
   - Je Aufgabe: was sich ändert, Voraussetzungen, „Fertig, wenn“, und wie Daniel es am PC testet.
   - Was mehrere Ordner berührt, in Teilaufgaben je Besitzer schneiden.
   - `CHECKLISTE.md` und die Reihenfolge in `SPIELBUCH.md` Abschnitt 22 im selben PR nachziehen.
4. **Reihenfolge:** Halte dich an die Pakete A bis L der Maßnahmenliste. Paket A (kleine Fehler) und Paket B (Beute-Schleife) brauchen keine Entscheidung und kommen zuerst. Alles, was an einer offenen Entscheidung hängt, führst du als blockiert, mit der Nummer der Entscheidung.
5. **Entscheidungen einholen:** Stell Daniel die Fragen aus `03_ENTSCHEIDUNGEN.md`, zuerst den Block „Zuerst zu klären“. Gebündelt, jede mit der bestehenden Festlegung, der Empfehlung der Prüfung und deiner eigenen Einschätzung, und so, dass er am Handy mit Ja/Nein oder einer Auswahl antworten kann. Nimm keine Antwort vorweg. Die Empfehlungen der Prüfung sind keine Entscheidungen.
6. **„Daniel entscheidet:“-PRs:** Änderungen an `KONZEPT.md`, `STORY.md`, an den Regeln und größere Änderungen am Spielbuch laufen wie in `AGENTS.md` Regel 7 beschrieben. Dazu gehören hier mindestens: Steam als Ziel festschreiben (G-01) und das Stundenziel (ENT-01).
7. **Widerspruch ist erwünscht:** Die Prüfung hat Kampf und Geschichte nur aus Code und Dokumenten beurteilt, nicht gespielt, und die Oberfläche ohne echte Grafikkarte, Steam Deck und Ton getestet. Hältst du einen Punkt für falsch, zu teuer oder falsch eingestuft, schreib es mit Begründung in den Plan, statt ihn still zu übernehmen oder wegzulassen.

## Grenzen

- **Keine Spoiler für Daniel** (`AGENTS.md`, Regel 9). Story- und Bosspunkte nennst du ihm gegenüber nur mit Nummer und abstrakt (S-xx, K-x). Inhalte aus `SPOILER-nur-fuer-agenten/`, aus `SPIELBUCH-GEHEIM.md` und aus `STORY.md` ab „Die Wahrheit“ kommen in PRs, Issues und Commits nur unter einer eingeklappten Überschrift „Spoiler“ vor, in deiner Antwort an Daniel gar nicht.
- **Nichts streichen, nur weil es aufwändig ist.** Du darfst vorschlagen, etwas zu bündeln oder zu verschieben, aber das ist dann eine Frage an Daniel.
- **Bewusste Projektentscheidungen** (Liste am Ende der Maßnahmenliste) sind keine Lücken. Rühr sie nicht an, außer eine Entscheidung aus `03_ENTSCHEIDUNGEN.md` betrifft sie.
- **Was gut ist, bleibt:** Speichern und Laden, Tastaturbedienung, Treffergefühl, Taschen- und Craften-Oberfläche, Karte und Kompass.
- Kein Startauftrag an Ferdl, Mira oder Kodo geht hinaus, bevor Daniel den Plan freigegeben hat.

## Was du am Ende lieferst

1. Den PR mit dem abgelegten Ordner und den Planungs-PR (Links).
2. Eine Kurzfassung für Daniel, am Handy lesbar:
   - was der Plan in welcher Reihenfolge vorsieht, je Paket ein bis zwei Sätze,
   - welche Punkte der Prüfung du anders siehst und warum,
   - die Fragen an ihn, die wichtigsten zuerst,
   - was ohne Antwort sofort starten kann (Paket A und B).
3. Die drei fertigen Startaufträge für Ferdl, Mira und Kodo für den ersten Schritt, im Stil von `AUFGABEN.md`, zum Kopieren.

Danach stopp. Es geht erst nach Daniels Freigabe weiter.
