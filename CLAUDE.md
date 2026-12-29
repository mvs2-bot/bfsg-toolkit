# CLAUDE.md – bfsg-toolkit

Werkzeuge für den BFSG-Check von Onlineshops: automatischer Scan (WCAG 2.1 AA, axe-core + Playwright), manuelle Checkliste,
Kundenbericht als HTML/PDF. Dazu die statische Website `bfsg-checkup.de` (Ordner `website/`, Cloudflare Worker mit Assets).
Klasse **C** (Node/npm). Sprache in UI, Texten, Kommentaren, Commits: Deutsch. Ausführlich: `README.md`, `PRODUCT.md`, `DESIGN.md`.

## Arbeitsweise
- **Git: immer direkt auf `main`** (vorher `git pull --rebase`), keine Feature-Branches, keine Pull Requests, nie Force-Push.
- Nicht das ganze Repo einlesen: per `grep -n` gezielt die betroffene Stelle öffnen.
- Vor dem Push: `npm test` grün (feste Erwartungen für Demo-Shop, Sonderfälle und die eigene Website; erzeugt den Beispielbericht), `node --check` für geänderte .mjs/.js.
- Abhängigkeiten fest versioniert (`package.json` + `package-lock.json`); neue nur mit Begründung.
- Bei Änderung an Architektur oder Dateistruktur diese Datei im selben Commit anpassen (max. 150 Zeilen).
- **Keine Secrets, keine Kundendaten:** keine Zugangsdaten, Shop-Konfigs (`kunden/`) oder Ergebnisse (`ergebnisse/`; beide gitignored) ins Repo.

## Dateien
| Pfad | Inhalt |
| --- | --- |
| `src/scan.mjs` | Scan je Konfig oder URL → `ergebnisse/<shop>-<datum>/` (scan.json, Screenshots, Beweisbilder) |
| `src/report.mjs`, `src/bericht/` | Bericht `bericht.html` + `bericht.pdf` aus einem Ergebnisordner; Stil, Schriften und die drei Deckblätter |
| `src/regeln-de.mjs` | deutsche Texte zu allen axe-Regeln für WCAG 2.1 A/AA (Test meldet fehlende, z. B. nach einem axe-Update) |
| `src/checkliste.mjs`, `CHECKLISTE.md` | manuelle Prüfpunkte (`ok`/`mangel`/`offen`/`na`), Berichtstexte zu Mängeln (`MAENGEL`) |
| `src/wcag.mjs` | die 50 Kriterien der WCAG 2.1 A/AA für die Ergebnistabelle im Bericht |
| `vorlagen/` | `shop-konfig.json`, `manuell.json` |
| `test/` | Demo-Shop mit absichtlichen Fehlern, `run-demo.mjs` mit allen Erwartungen (Teile einzeln: `demo`, `sonderfaelle`, `website`, `bedienung`) |
| `website/` | Website (HTML/CSS/JS, Bilder in `bild/`, eigene Schriften in `schrift/`, `_headers`), Deploy über `wrangler.jsonc`; Dateien im Einzelnen: `website/README.md` |
| `modell/` | Blender-Skripte (Python) für alle 3D-Bilder der Website, wird nicht ausgeliefert; Ablauf: `modell/README.md` |

## Einrichtung
- Node ≥ 20, `npm install`, `npx playwright install chromium` (in der Cloud weglassen: Playwright ist auf die Version festgelegt, die zum vorinstallierten Chromium passt).

## Website
- `_headers` setzt eine strenge CSP: keine Inline-Skripte, keine `style`-Attribute, nur eigene Dateien.
- Statisch, ohne Framework, ohne Cookies/Tracking, keine externen Schriften oder Skripte; Deploy über Wrangler (Cloudflare), nicht GitHub Pages.
- 3D-Bilder nie von Hand ändern, sondern im Modell und neu rechnen. Startbild (WebGL2, `laden.js`) und Rampenfahrt (`fahrt.js`) brauchen immer die Rückfallbilder für ohne Skript, ohne WebGL2 und reduzierte Bewegung.
- Muss selbst barrierefrei sein (WCAG 2.1 AA): kein seitliches Scrollen ab 320 px, Fokus sichtbar, Kontraste; vor dem Push Handy (390) und Desktop (1470) hell prüfen.
- Bericht und Website sind technische Prüfung, keine Rechtsberatung (Hinweis beibehalten).
