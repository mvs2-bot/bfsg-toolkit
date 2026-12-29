# Design: Der Laden

Seit 2026-12-29 (ersetzt „Prüfzeichnung“ und „Studio“). Leitidee: Ein Onlineshop ist ein Laden. Barrieren sind Stufen, Türen ohne Klinke, Kartons ohne Aufschrift. Die Welt der Seite ist einfarbig tannengrün, nur Menschen haben von Anfang an Farbe. Erst was repariert ist, wird bunt. Wer die Seite liest, repariert den Laden Abschnitt für Abschnitt.

## Farben (`website/style.css`, `:root`)

| Name | Wert | Rolle |
|---|---|---|
| `--tanne` | `#0b5a43` | Grundton, alles Unreparierte |
| `--tanne-tief` | `#073d2d` | Kopf-Markise, Fuß, Schacht, Schrank |
| `--rot` | `#cf2c15` | Ladenfront, Priorität „Hoch“ |
| `--gelb` | `#ffc814` | Hauptknopf (Anhänger), Rampe, Markise, Fragen |
| `--rosa` | `#ff8fb8` | Kontakt |
| `--blau` | `#2a5bd0` | Befund, Hausnummer |

Text ist weiß oder `#111`, nie farbig (Ausnahme: Fehlermeldung und Stempel in Rot auf Weiß). Weiß steht nur auf Tanne, Rot und Blau, Schwarz auf Gelb, Rosa, Messing und Weiß.

## Schrift

- Anybody 900 (variabel, `wdth` 50 bis 150): Überschriften, Preise, Schilder. Auf Kassenzetteln schmal (75 %).
- Atkinson Hyperlegible Next: Text. Vom Braille Institute für Menschen mit Sehbehinderung entworfen.
- Selbst gehostet in `website/schrift/` (beide SIL Open Font License).

## Abschnitte

1. **Laden** (`laden.js`): 3D-Modell, die Lampe folgt dem Zeiger (am Handy dem Scrollen). Das Wort „nicht“ steht nur als Relief in der Wand. Vier Anhänger reparieren den Laden, danach stimmt der Satz „Hier kommt jeder rein.“
2. **Aufgemalte Rampe** (`fahrt.js`): Kamerafahrt beim Scrollen. Von vorn eine Rampe, von der Seite Farbe auf Stufen, am Ende eine echte Rampe (6 % Steigung, 6 m, Podest vor der Tür).
3. **Klingelbrett**: Kurz-Check mit drei Fragen, Antworten sind Klingelknöpfe (echte Radio-Felder). Tageszähler als Hausnummer.
4. **Haus mit Aufzug**: vier Etagen für die vier Schritte. Der Aufzug fährt per `position: sticky` mit, Licht und Farbe gehen an, wenn er ankommt.
5. **Befund**: Blatt aus dem Beispielbericht.
6. **Kassenzettel**: drei Pakete, werden beim Hinscrollen gedruckt, die Wahl bekommt den Stempel „Ausgewählt“.
7. **Schubladenschrank**: Häufige Fragen (`details`).
8. **Postkarte**: Anfrageformular, adressiert an uns. Der Poststempel trägt den Tag, an dem das BFSG in Kraft trat.

## Bericht (`src/bericht/`)

Das Deckblatt ist die Ampel: dunkler Laden bei schweren Barrieren oder unvollständiger Prüfung, halb repariert bei kleineren Hürden, bunt ohne Befund. Danach weiße Blätter, schwarze Schrift, kräftige Linien. Kopfzeile auf jedem Blatt (Logo links, Kapitel rechts, feine graue Linie), Fußzeile mit Kunde, Datum und Seitenzahl. Jedes Kapitel beginnt auf einem neuen Blatt. Beweisbilder stehen links unter dem Befund, die Fundstelle ist rot umrandet. Priorität steht immer als Wort im farbigen Feld. Der Bericht ist selbst barrierefrei (PDF mit Struktur und Sprache, Test prüft es).

## Wiederkehrende Teile

- **Anhänger** (`.knopf`, `.anhaenger`): Form jedes wichtigen Knopfs, schwingt um sein Loch. Gelb ist die Hauptaktion, Schwarz die zweite.
- **Lampe** (`data-licht`): Wände sind am Zeiger am hellsten. Gegenstände (`.wirft`) werfen Schatten vom Zeiger weg.
- **Markise**: Bogenkante am Kopf und über der Ladenfront.

## Regeln

- Keine Karten mit runden Ecken, keine Verläufe als Schmuck, keine Icons ohne Bedeutung, keine Überzeilen.
- Bewegung nur als Antwort auf Zeiger, Klick oder Scrollen, nie in Dauerschleife. Bei `prefers-reduced-motion` stehen Standbilder da, Zustände wechseln sofort.
- Ohne Skript und ohne WebGL2 ist alles lesbar: Standbild, drei Rampenbilder, E-Mail-Link statt Formular.
- Leere Wand wird im Shader nie heller, als weißer Text verträgt (4,5 : 1).
- Bilder kommen aus dem Modell in `modell/`, keine Fotos, keine gekauften Grafiken.
- Eigener Scan (`src/scan.mjs`) muss auf allen Seiten 0 Befunde liefern.
