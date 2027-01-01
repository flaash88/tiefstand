# Prüfung Tiefstand, 1. Jänner 2027

Ergebnis einer unabhängigen Prüfung des Repos `flaash88/tiefstand`. Runde 1 am Stand von Commit `3f25be1`, Runde 2 am Stand von Commit `2010739` (beide 31.12.2026). Grundlage für die Planung der Umsetzung.

## Inhalt

| Datei oder Ordner | Was | Spoiler? |
|---|---|---|
| `01_PROMPT-Hauptagent.md` | Auftrag an den Planer | nein |
| `02_MASSNAHMEN.md` | alle Befunde als umsetzbare Punkte, in Paketen A bis L, mit Beleg, Rang und „Fertig, wenn“ | nein |
| `03_ENTSCHEIDUNGEN.md` | offene Fragen an Daniel, mit bestehender Festlegung und Empfehlung | nein |
| `berichte/bericht-1-items-inventar-steam.md` | Items, Beute, Inventar, Item-Texte, Spielideen, Weg zu Steam | nein |
| `berichte/bericht-2-kampf-story-ui-spielzeit.md` | Kampf, Geschichte, Nebeninhalt, Spielzeit, Oberfläche, Prüfliste | nein |
| `notizen/runde-1/` | Einzelbefunde und Quellen zu Bericht 1 (5 Dateien) | nein |
| `notizen/runde-2/` | Einzelbefunde und Quellen zu Bericht 2 (6 Dateien), darunter alle 36 UI-Befunde und die Balance-Rechnung | als spoilerfrei geprüft, aber viel ausführlicher als der Bericht; für die Agenten gedacht, Daniel braucht sie nicht |
| `belege/bilder/` | vier Bildschirmfotos zu UI-01 bis UI-03 | nein (zeigen Funktext der Eröffnung) |
| `belege/ui-skripte/` | die Skripte, mit denen die Oberfläche im Browser geprüft wurde; Vorlage für den Bildschirmtest (A-07) | nein |
| `SPOILER-nur-fuer-agenten/` | konkrete Story- und Boss-Befunde mit Änderungsvorschlägen, dazu die Rechenskripte zur Kampf-Balance | **ja, Daniel öffnet diesen Ordner nicht** |

**Für Daniel sicher zu lesen:** die vier Dateien mit Nummer vorn (`00` bis `03`) und die zwei Berichte.

## Nummern

- **UI-01 bis UI-36:** Befunde an der Oberfläche, ausführlich in `notizen/runde-2/ui_und_systeme_repo.md`.
- **K-1 bis K-13:** Befunde am Kampf, in Bericht 2 und `notizen/runde-2/kampf_repo.md`; Boss-Details in `SPOILER-nur-fuer-agenten/SPOILER_kampf.md`.
- **S-01 bis S-20:** Befunde an Geschichte und Nebeninhalt, abstrakt in Bericht 2, konkret unter denselben Nummern in `SPOILER-nur-fuer-agenten/SPOILER_story.md`.
- **A-01 bis L-02:** Maßnahmen in `02_MASSNAHMEN.md`.
- **ENT-01 bis ENT-29:** Entscheidungen in `03_ENTSCHEIDUNGEN.md`.

## Was man über die Belastbarkeit wissen muss

- Kampf und Geschichte wurden aus Code, Daten und Dokumenten gelesen und nachgerechnet, nicht gespielt.
- Die Oberfläche wurde am gebauten Spiel im Browser geprüft, ohne echte Grafikkarte, ohne Steam Deck und ohne Ton. Leistungswerte stammen aus Software-Rendering.
- Spielzeiten sind Hochrechnungen, keine Messungen. Die Stundenwerte der Vergleichsspiele stammen aus einer Spiegelung von HowLongToBeat.
- Abgeleitete Zielwerte (Bildzahlen, Artenzahlen, Minuten) sind Startwerte zum Ausprobieren.
- Die Ränge Sofort, Muss, Soll, Kür und alle Empfehlungen sind das Urteil der Prüfung.
- Dateipfade in den Notizen sind relativ zum Repo. Verweise auf weitere Bildschirmfotos (`belege/bilder/…`) laufen ins Leere, wenn das Bild nicht zu den vier beigelegten gehört; es wurden 353 aufgenommen, sie lassen sich mit den Skripten neu erzeugen.
- Der Abschnitt zu Steuer und Recht aus Bericht 1 ist in dieser Fassung weggelassen; er betrifft die Umsetzung nicht.
