# CLAUDE.md – bfsg-toolkit

Werkzeuge für den BFSG-Check von Onlineshops: automatischer Scan (WCAG 2.1 AA, axe-core + Playwright), manuelle Checkliste,
Kundenbericht als HTML/PDF. Dazu die statische Website `bfsg-checkup.de` (Ordner `website/`, Cloudflare Worker mit Assets).
Klasse **C** (Node/npm). Sprache in UI, Texten, Kommentaren, Commits: Deutsch. Ausführlich: `README.md`, `PRODUCT.md`, `DESIGN.md`.

## Arbeitsweise
- **Git: immer direkt auf `main`** (vorher `git pull --rebase`), keine Feature-Branches, keine Pull Requests, nie Force-Push.
- Nicht das ganze Repo einlesen: per `grep -n` gezielt die betroffene Stelle öffnen.
- Vor dem Push: `npm test` grün (scannt den Demo-Shop `test/demo-shop/` und erzeugt einen Beispielbericht), `node --check` für geänderte .mjs/.js.
- Abhängigkeiten fest versioniert (`package.json` + `package-lock.json`); neue nur mit Begründung.
- Bei Änderung an Architektur oder Dateistruktur diese Datei im selben Commit anpassen (max. 150 Zeilen).
- **Keine Secrets, keine Kundendaten:** keine Zugangsdaten, Shop-Konfigs (`kunden/`) oder Ergebnisse (`ergebnisse/`, gitignored) ins Repo.

## Dateien
| Pfad | Inhalt |
| --- | --- |
| `src/scan.mjs` | Scan je Konfig oder URL → `ergebnisse/<shop>-<datum>/` (scan.json, Screenshots) |
| `src/report.mjs` | Bericht `bericht.html` + `bericht.pdf` aus einem Ergebnisordner |
| `src/regeln-de.mjs` | deutsche Texte zu den axe-Regeln |
| `src/checkliste.mjs`, `CHECKLISTE.md` | manuelle Prüfpunkte (`ok`/`mangel`/`offen`/`na`) |
| `vorlagen/` | `shop-konfig.json`, `manuell.json` |
| `test/` | Demo-Shop mit absichtlichen Fehlern, `run-demo.mjs` |
| `website/` | Website (HTML/CSS, eigene Schriften in `schrift/`, `_headers`), Deploy über `wrangler.jsonc` |

## Einrichtung
- Node ≥ 20, `npm install`, `npx playwright install chromium` (in der Cloud vorinstalliertes Chromium nutzen, keine zweite Playwright-Version).

## Website
- Statisch, ohne Framework, ohne Cookies/Tracking, keine externen Schriften oder Skripte; Deploy über Wrangler (Cloudflare), nicht GitHub Pages.
- Muss selbst barrierefrei sein (WCAG 2.1 AA): kein seitliches Scrollen ab 320 px, Fokus sichtbar, Kontraste; vor dem Push Handy (390) und Desktop (1470) hell prüfen.
- Bericht und Website sind technische Prüfung, keine Rechtsberatung (Hinweis beibehalten).
