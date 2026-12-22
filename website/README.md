# Website bfsg-checkup.de

Statische Landingpage ohne Build-Schritt, ohne Cookies, ohne Tracking und ohne externe Dateien (auch keine Google Fonts).

| Datei | Inhalt |
|---|---|
| `index.html` | Startseite: Problem, Ablauf, Pakete, FAQ, Kontakt |
| `impressum.html`, `datenschutz.html` | Pflichtseiten, vor größeren Änderungen anwaltlich oder mit einem Generator gegenprüfen |
| `style.css` | Design „Prüfzeichnung“ (siehe `DESIGN.md` im Hauptordner) |
| `menue.js` | Burger-Menü auf schmalen Bildschirmen, Tageszähler seit Inkrafttreten des BFSG, Paketauswahl und Befund-Nummern in Fig. 1 (ohne Skript bleibt alles lesbar) |
| `schrift/` | Hedvig Letters Serif und Geist, selbst gehostet (SIL Open Font License, `OFL-hedvig-letters.txt`, `OFL-geist.txt`) |
| `barrierefreiheit.html` | Erklärung zur Barrierefreiheit der eigenen Seite |
| `404.html` | Fehlerseite für unbekannte Adressen (`not_found_handling` in `wrangler.jsonc`), Pfade immer mit `/` beginnen |
| `beispielbericht.pdf` | Bericht zum Demo-Shop aus `test/` (keine echten Kundendaten). Ändert sich Demo-Shop oder Bericht: `npm test`, dann `ergebnisse/demo-shop-<datum>/bericht.pdf` hierher kopieren und die Größe im Link auf der Startseite anpassen |
| `_headers` | Sicherheits-Kopfzeilen (HSTS, CSP, Einbettungsschutz). Die CSP erlaubt nur eigene Dateien: keine `style`-Attribute und keine Inline-Skripte verwenden |

## Lokal ansehen

```bash
python3 -m http.server 8790 -d website
```

## Eigene Seite prüfen

`npm test` im Hauptordner scannt alle Seiten mit den Kopfzeilen aus `_headers` und verlangt 0 Befunde, sichtbaren Fokus und keinen abgeschnittenen Inhalt bei 320 px. Ein Push auf `main` geht automatisch live, deshalb immer vorher laufen lassen.

Nach größeren Änderungen zusätzlich von Hand prüfen (Tastatur, 200 % Zoom) und „Letzte Prüfung“ in `barrierefreiheit.html` anpassen.

## Live schalten (Cloudflare Workers, kostenlos)

Die Konfiguration steht in `wrangler.jsonc` im Hauptordner (liefert nur den Ordner `website/` aus).

1. Konto auf dash.cloudflare.com anlegen und `bfsg-checkup.de` als Domain hinzufügen (Free-Plan), bei INWX die Nameserver auf die beiden von Cloudflare umstellen.
2. Compute → Workers & Pages → Create application → „Connect GitHub“ → Repo `bfsg-toolkit` wählen.
   Build command: leer, Deploy command: `npx wrangler deploy` (Standard).
3. Im Worker unter Settings → Domains & Routes → „Add“ → Custom domain: `bfsg-checkup.de` und `www.bfsg-checkup.de`.
4. E-Mail: Cloudflare Email Routing aktivieren und `kontakt@bfsg-checkup.de` an das eigene Postfach weiterleiten.

Danach geht jede Änderung auf `main` automatisch live.
