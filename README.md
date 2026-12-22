# BFSG-Toolkit

Werkzeuge für den BFSG-Check von Onlineshops: automatischer Scan nach WCAG 2.1 AA, manuelle Prüf-Checkliste und ein Kundenbericht als HTML und PDF.

## Einrichtung (einmalig)

Voraussetzung: [Node.js](https://nodejs.org) ab Version 20.

```bash
npm install
npx playwright install chromium
```

## Ablauf pro Shop

1. **Konfig anlegen:** `vorlagen/shop-konfig.json` kopieren (z. B. nach `kunden/<shop>.json`) und die Seiten des Kaufprozesses eintragen (`kunden/` ist in `.gitignore`, weil das Repo öffentlich ist): Startseite, Kategorie, Produkt, Suche, Warenkorb, Kontakt. Checkout-Seiten brauchen meist einen gefüllten Warenkorb und werden manuell geprüft.
2. **Scannen:** `node src/scan.mjs kunden/<shop>.json`
   Ergebnis landet in `ergebnisse/<shop>-<datum>/` (scan.json + Screenshots).
   Für einen Schnelltest ohne Konfig: `node src/scan.mjs https://www.shop.de/`
3. **Manuell prüfen:** `vorlagen/manuell.json` in den Ergebnisordner kopieren und die Punkte aus [CHECKLISTE.md](CHECKLISTE.md) abarbeiten (`ok`, `mangel`, `offen`, `na`). Ein Mangel zählt in der Ampel des Berichts als hohe Priorität; mit `"prio": "Mittel"` lässt er sich herabstufen.
4. **Bericht erzeugen:** `node src/report.mjs ergebnisse/<shop>-<datum>`
   Erzeugt `bericht.html` und `bericht.pdf` für den Kunden.

## Was automatisch geprüft wird

- Erster Aufruf mit Cookie-Banner und Dialogen (Länderauswahl usw.) wird separat geprüft. Danach schließt der Scan die Dialoge über gängige Knöpfe („Alle akzeptieren“, „Ich stimme zu“ …). Hat ein Shop andere Beschriftungen, trägt man sie in der Konfig unter `"klicken"` ein.
- Alle axe-core-Regeln für WCAG 2.0/2.1 A und AA (Alt-Texte, Kontraste, Beschriftungen, ARIA, Sprache, Titel usw.)
- Tastatur: bis zu 40 Elemente per Tab, ob der Fokus sichtbar ist (WCAG 2.4.7). Der Inhalt eingebetteter Rahmen (z. B. Zahlung) wird übersprungen und im Bericht für die Prüfung von Hand genannt.
- Reflow: kein seitliches Scrollen und kein abgeschnittener Inhalt bei 320 px Breite (WCAG 1.4.10)
- Stellen, die axe nicht sicher bewerten kann, stehen im Bericht unter „Automatisch nicht eindeutig“.

Seiten, die nicht laden oder mit einem Fehler antworten (z. B. 403 durch einen Bot-Schutz), gelten als nicht prüfbar. Die Ampel wird dann nie grün.

Automatische Tests finden nur einen Teil der Barrieren. Die manuelle Checkliste ist deshalb Pflicht, bevor ein Bericht an Kunden geht.

## Test

`npm test` vergleicht den Scan mit festen Erwartungen: der absichtlich fehlerhafte Demo-Shop (`test/demo-shop/`, erzeugt auch den Beispielbericht), Sonderfälle wie Fehlerseiten und eingebettete Rahmen, die eigene Website (0 Befunde) sowie die Vollständigkeit der deutschen Texte.

## Regeln

- Keine Kundendaten, Zugangsdaten oder Ergebnisordner ins Repository (`kunden/` und `ergebnisse/` sind in `.gitignore`).
- Der Bericht ist eine technische Prüfung, keine Rechtsberatung.
- Deutsche Texte zu den Befunden pflegen wir in `src/regeln-de.mjs`.
