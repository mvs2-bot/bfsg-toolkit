// Erzeugt aus scan.json (und optional manuell.json) einen Kundenbericht als HTML und PDF.
// Aufruf: node src/report.mjs ergebnisse/<ordner>
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REGELN, PRIORITAET } from './regeln-de.mjs';
import { CHECKLISTE } from './checkliste.mjs';

const ordner = process.argv[2];
if (!ordner) {
  console.error('Aufruf: node src/report.mjs ergebnisse/<ordner>');
  process.exit(1);
}
const scan = JSON.parse(fs.readFileSync(path.join(ordner, 'scan.json'), 'utf8'));
const manuellDatei = path.join(ordner, 'manuell.json');
const manuell = fs.existsSync(manuellDatei) ? JSON.parse(fs.readFileSync(manuellDatei, 'utf8')) : {};

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const wcagAusTags = (tags) => tags.map((t) => /^wcag(\d)(\d)(\d+)$/.exec(t)).filter(Boolean).map((m) => m.slice(1).join('.')).join(', ');

const STATUS = { ok: 'Erfüllt', mangel: 'Mangel', offen: 'Noch offen', na: 'Nicht zutreffend' };
const ergebnisVon = (p) => manuell[p.id] ?? { status: 'offen' };
// Tippfehler in manuell.json sofort melden, sonst fiele ein Mangel still aus dem Bericht.
for (const [id, m] of Object.entries(manuell)) {
  if (!CHECKLISTE.some((p) => p.id === id)) throw new Error(`manuell.json: unbekannter Prüfpunkt "${id}"`);
  if (!Object.hasOwn(STATUS, m.status)) throw new Error(`manuell.json: ${id} hat den unbekannten Status "${m.status}" (erlaubt: ${Object.keys(STATUS).join(', ')})`);
  if (m.prio && !['Hoch', 'Mittel'].includes(m.prio)) throw new Error(`manuell.json: ${id} hat die unbekannte Priorität "${m.prio}" (erlaubt: Hoch, Mittel)`);
}

// Ergebnisse über alle Seiten nach Regel zusammenfassen.
function sammle(feld) {
  const regeln = new Map();
  for (const seite of scan.seiten) {
    for (const v of seite[feld] ?? []) {
      const b = regeln.get(v.regel) ?? { ...v, anzahl: 0, seiten: [], beispiele: [] };
      b.anzahl += v.anzahl;
      b.seiten.push(seite.name);
      b.beispiele.push(...v.beispiele.map((x) => ({ ...x, seite: seite.name })));
      regeln.set(v.regel, b);
    }
  }
  return [...regeln.values()]
    .map((b) => ({
      ...b,
      prio: PRIORITAET[b.auswirkung] ?? PRIORITAET.minor,
      text: REGELN[b.regel] ?? { titel: b.beschreibung, wirkung: '', fix: `Siehe ${b.hilfeUrl}`, wcag: wcagAusTags(b.tags) },
    }))
    .sort((a, b) => a.prio.rang - b.prio.rang || b.anzahl - a.anzahl);
}
const liste = sammle('verstoesse');
const unklar = sammle('manuellZuPruefen');

const zaehle = (stufe) => liste.filter((b) => b.prio.stufe === stufe).length;
const stellen = (n) => `${n} ${n === 1 ? 'Stelle' : 'Stellen'}`;
const shopSeiten = scan.seiten.filter((s) => !s.nurAxe); // ohne den separaten ersten Aufruf der Startseite
const fokusProbleme = scan.seiten.flatMap((s) => (s.tastatur?.ohneSichtbarenFokus ?? []).map((f) => ({ ...f, seite: s.name })));
const tabElemente = scan.seiten.reduce((n, s) => n + (s.tastatur?.erreichbareElemente ?? 0), 0);
const rahmen = scan.seiten.flatMap((s) => (s.tastatur?.rahmen ?? []).map((name) => `${s.name}: ${name}`));
const reflowProbleme = scan.seiten.filter((s) => s.reflow?.horizontalesScrollen || s.reflow?.abgeschnitten?.length);
const fehlerSeiten = shopSeiten.filter((s) => s.fehler);
const offeneManuell = CHECKLISTE.filter((p) => ergebnisVon(p).status === 'offen').length;
// Ein Mangel aus der Prüfung von Hand zählt als hohe Priorität, außer in manuell.json steht "prio": "Mittel".
const maengel = CHECKLISTE.filter((p) => ergebnisVon(p).status === 'mangel').map((p) => ergebnisVon(p).prio ?? 'Hoch');

const hoch = zaehle('Hoch') > 0 || fokusProbleme.length > 0 || maengel.includes('Hoch');
const weitere = liste.length > 0 || reflowProbleme.length > 0 || maengel.length > 0;
let gesamt = 'gruen';
if (hoch) gesamt = 'rot';
else if (fehlerSeiten.length > 0) gesamt = 'grau';
else if (weitere) gesamt = 'gelb';
const nichtPruefbar = `${fehlerSeiten.length} von ${shopSeiten.length} Seiten ${fehlerSeiten.length === 1 ? 'war' : 'waren'} nicht prüfbar.`;
const gesamtText = {
  rot: 'Es gibt schwerwiegende Barrieren im Kaufprozess. Wir empfehlen, diese zeitnah zu beheben.' + (fehlerSeiten.length ? ` ${nichtPruefbar}` : ''),
  grau: `Die Prüfung ist unvollständig: ${nichtPruefbar} Eine Gesamtaussage ist deshalb noch nicht möglich.`,
  gelb: 'Es gibt keine schwerwiegenden Barrieren, aber Punkte, die behoben werden sollten.',
  gruen: offeneManuell > 0
    ? 'Der automatische Test hat keine Verstöße gefunden. Die Prüfung von Hand ist noch nicht abgeschlossen.'
    : 'Weder der automatische Test noch die Prüfung von Hand haben Verstöße gefunden.',
}[gesamt];

function handyText(s) {
  if (!s.reflow) return '–';
  if (s.reflow.fehler) return `Nicht prüfbar: ${esc(s.reflow.fehler)}`;
  if (s.reflow.horizontalesScrollen) return 'Seitlich scrollen nötig';
  if (s.reflow.abgeschnitten?.length) return `Am Rand abgeschnitten: ${esc(s.reflow.abgeschnitten.join(', '))}`;
  return 'In Ordnung';
}

// Schriften und Deckblatt stecken in der Datei, damit bericht.html auch allein beim Kunden funktioniert.
const bericht = (name) => new URL(`./bericht/${name}`, import.meta.url);
const eingebettet = (name, typ) => `data:${typ};base64,${fs.readFileSync(bericht(name)).toString('base64')}`;
const schrift = (familie, gewicht, name) => `@font-face { font-family: ${familie}; font-weight: ${gewicht}; src: url(${eingebettet(name, 'font/woff2')}) format("woff2"); }`;
const cssText = (s) => `"${String(s).replace(/[^\p{L}\p{N} .,-]/gu, (c) => `\\${c.codePointAt(0).toString(16)} `)}"`;
const datum = scan.datum.split('-').reverse().join('.');

// Das Deckblatt zeigt den Laden so weit repariert, wie es das Ergebnis hergibt.
const DUNKEL = 'Ein Laden, komplett in Dunkelgrün, mit Stufe vor der Tür und Kartons im Fenster. Ein Mann im Rollstuhl und eine Frau mit Blindenhund stehen davor.';
const deck = {
  rot: { bild: 'laden-rot.jpg', alt: DUNKEL, satz: 'Hier kommt nicht jeder rein.' },
  grau: { bild: 'laden-rot.jpg', alt: DUNKEL, satz: 'Noch nicht fertig geprüft.' },
  gelb: { bild: 'laden-gelb.jpg', alt: 'Ein Laden, zur Hälfte repariert: Rampe, Tür und Klingeln sind farbig, Schild und Schaufenster noch dunkelgrün.', satz: 'Ein paar Hürden bleiben.' },
  gruen: { bild: 'laden-gruen.jpg', alt: 'Ein bunter Laden mit lesbarem Schild, vollem Schaufenster, Rampe und offener Tür.', satz: offeneManuell > 0 ? 'Bisher keine Barrieren gefunden.' : 'Keine Barrieren gefunden.' },
}[gesamt];

const prio = (stufe) => `<span class="prio ${stufe.toLowerCase()}">${stufe}</span>`;
// Am Handy lassen sich breite Tabellen seitlich schieben, auch mit der Tastatur (tabindex).
const tabelle = (name, kopf, zeilen) => `<div class="rolle" role="region" aria-label="${name}" tabindex="0"><table><thead><tr>${kopf.map((k) => `<th scope="col"${k === 'Stellen' ? ' class="zahl"' : ''}>${k}</th>`).join('')}</tr></thead><tbody>${zeilen.join('')}</tbody></table></div>`;
const verstoesseVon = (s) => (s.verstoesse ?? []).reduce((n, v) => n + v.anzahl, 0);
const seitenText = `${shopSeiten.length} ${shopSeiten.length === 1 ? 'Seite' : 'Seiten'} des Kaufprozesses`;

const html = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Prüfbericht Barrierefreiheit: ${esc(scan.kunde)}</title>
<style>
${schrift('Anybody', 900, 'anybody-900.woff2')}
${schrift('Atkinson', 400, 'atkinson-400.woff2')}
${schrift('Atkinson', 700, 'atkinson-700.woff2')}
${fs.readFileSync(bericht('bericht.css'), 'utf8')}
@page {
  @bottom-left { content: "bfsg-checkup.de"; font: 700 9pt Atkinson; }
  @bottom-center { content: ${cssText(`Prüfbericht ${scan.kunde}, ${datum}`)}; font: 400 9pt Atkinson; }
  @bottom-right { content: "Seite " counter(page) " von " counter(pages); font: 400 9pt Atkinson; }
}
@page :first { @bottom-left { content: none; } @bottom-center { content: none; } @bottom-right { content: none; } }
</style></head><body>
<header class="deck">
  <div class="deck-text">
    <p class="marke"><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="#fff" d="M2 28.5 18 23h12v5.5z"/><path fill="#ffc814" d="M19 5h9.5v18H19z"/><circle cx="21.4" cy="14.4" r="1.4" fill="#0b5a43"/></svg>bfsg-checkup.de</p>
    <h1>Prüfbericht Barrierefreiheit<br>${esc(scan.kunde)}, ${datum}</h1>
    <p class="satz">${deck.satz}</p>
    <div class="ampel ${gesamt}">${gesamtText}</div>
  </div>
  <img src="${eingebettet(deck.bild, 'image/jpeg')}" alt="${deck.alt}">
</header>
<main class="inhalt">
<h2>Ergebnis in Zahlen</h2>
<dl class="zahlen">
  <div><dt>Befunde hohe Priorität</dt><dd>${zaehle('Hoch')}</dd></div>
  <div><dt>Befunde mittlere Priorität</dt><dd>${zaehle('Mittel')}</dd></div>
  <div><dt>Befunde niedrige Priorität</dt><dd>${zaehle('Niedrig')}</dd></div>
  <div><dt>Elemente ohne sichtbaren Tastatur&shy;fokus</dt><dd>${fokusProbleme.length}</dd></div>
  <div><dt>Mängel aus der Prüfung von Hand</dt><dd>${maengel.length}</dd></div>
</dl>
<dl class="eckdaten">
  <dt>Geprüft</dt><dd>${esc(scan.kunde)}, ${seitenText}</dd>
  <dt>Prüfdatum</dt><dd>${datum}</dd>
  <dt>Maßstab</dt><dd>WCAG 2.1 Stufe AA (EN 301 549)</dd>
  <dt>Werkzeuge</dt><dd>${esc(scan.werkzeug)}</dd>
</dl>

<h2>Befunde im Überblick</h2>
${liste.length === 0 ? `<p>${fehlerSeiten.length === shopSeiten.length ? 'Keine Seite war prüfbar.' : 'Keine automatisch erkennbaren Verstöße.'}</p>` : tabelle('Befunde im Überblick', ['Priorität', 'Befund', 'Seiten', 'WCAG', 'Stellen'],
  liste.map((b) => `<tr><td>${prio(b.prio.stufe)}</td><td>${esc(b.text.titel)}</td><td>${esc(b.seiten.join(', '))}</td><td>${esc(b.text.wcag)}</td><td class="zahl">${b.anzahl}</td></tr>`))}

<h2>Geprüfte Seiten</h2>
${tabelle('Geprüfte Seiten', ['Seite', 'Adresse', 'Handy-Ansicht 320 px', 'Stellen'],
  scan.seiten.map((s) => `<tr><td>${esc(s.name)}</td><td><code>${esc(s.url)}</code></td><td>${handyText(s)}</td><td class="zahl">${s.fehler ? 'Nicht prüfbar: ' + esc(s.fehler) : verstoesseVon(s)}</td></tr>`))}

${liste.length ? '<h2>Befunde im Detail</h2>' : ''}
${liste.map((b) => `<section class="befund">
  <div>
    ${prio(b.prio.stufe)}
    <h3>${esc(b.text.titel)}</h3>
    <p class="klein">${b.text.wcag ? `WCAG ${esc(b.text.wcag)}<br>` : ''}${stellen(b.anzahl)}</p>
  </div>
  <dl>
    ${b.text.wirkung ? `<dt>Auswirkung</dt><dd>${esc(b.text.wirkung)}</dd>` : ''}
    <dt>Lösung</dt><dd>${esc(b.text.fix)}</dd>
    <dt>${b.anzahl > 4 ? 'Fundstellen, Auswahl' : b.anzahl === 1 ? 'Fundstelle' : 'Fundstellen'}</dt>
    <dd><ul>${b.beispiele.slice(0, 4).map((x) => `<li>${esc(x.seite)}: <code>${esc(x.selektor)}</code></li>`).join('')}</ul></dd>
  </dl>
</section>`).join('')}

<h2>Tastaturbedienung</h2>
${tabElemente === 0 ? '<p>Es wurden keine per Tab erreichbaren Elemente gefunden.</p>' : fokusProbleme.length === 0 ? '<p>Bei allen per Tab erreichten Elementen war der Fokus erkennbar.</p>' : `<p class="absatz">Bei diesen Elementen sieht man beim Navigieren mit der Tastatur nicht, wo man sich befindet (WCAG 2.4.7).</p>
${tabelle('Elemente ohne sichtbaren Fokus', ['Seite', 'Element', 'Text'], fokusProbleme.slice(0, 15).map((f) => `<tr><td>${esc(f.seite)}</td><td><code>${esc(f.selektor)}</code></td><td>${esc(f.name) || 'ohne Text'}</td></tr>`))}
${fokusProbleme.length > 15 ? `<p class="absatz">Gezeigt sind 15 von ${fokusProbleme.length} Elementen.</p>` : ''}`}
${rahmen.length ? `<p class="absatz">Eingebettete Rahmen, deren Inhalt von Hand zu prüfen ist: ${esc(rahmen.join('; '))}.</p>` : ''}

${unklar.length ? `<h2>Automatisch nicht eindeutig</h2>
<p class="absatz">Diese Stellen konnte der Scan nicht sicher bewerten, zum Beispiel Text auf einem Bild. Sie sind kein Befund, sondern werden von Hand nachgeprüft.</p>
${tabelle('Automatisch nicht eindeutig', ['Verdacht', 'Seiten', 'WCAG', 'Stellen'], unklar.map((b) => `<tr><td>${esc(b.text.titel)}</td><td>${esc(b.seiten.join(', '))}</td><td>${esc(b.text.wcag)}</td><td class="zahl">${b.anzahl}</td></tr>`))}` : ''}

<h2>Prüfung von Hand</h2>
<p class="absatz">${offeneManuell === 0 ? 'Alle Prüfpunkte wurden bearbeitet.' : `${offeneManuell} von ${CHECKLISTE.length} Prüfpunkten sind noch offen.`}</p>
${tabelle('Prüfung von Hand', ['Nr.', 'Bereich', 'Prüfpunkt', 'Ergebnis'], CHECKLISTE.map((p) => {
  const m = ergebnisVon(p);
  return `<tr><td>${p.id}</td><td class="kurz">${esc(p.bereich)}</td><td>${esc(p.pruefung)}${m.notiz ? `<br><strong>${esc(m.notiz)}</strong>` : ''}</td><td class="kurz">${m.status === 'mangel' ? `<span class="prio ${(m.prio ?? 'Hoch').toLowerCase()}">Mangel</span>` : STATUS[m.status]}</td></tr>`;
}))}

<h2>Hinweise zum Bericht</h2>
<p class="absatz">Automatische Tests erkennen erfahrungsgemäß nur einen Teil aller Barrieren. Deshalb ergänzt die Prüfung von Hand den Scan. Dieser Bericht ist eine technische Prüfung nach WCAG 2.1 AA und keine Rechtsberatung. Ob und in welchem Umfang das Barrierefreiheitsstärkungsgesetz (BFSG) auf Ihr Unternehmen anwendbar ist, klären Sie bitte mit einer Rechtsberatung.</p>
${fehlerSeiten.length ? `<p class="absatz">Nicht prüfbar waren: ${esc(fehlerSeiten.map((s) => s.name).join(', '))}.</p>` : ''}
</main>
</body></html>`;

const htmlDatei = path.join(ordner, 'bericht.html');
fs.writeFileSync(htmlDatei, html);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(pathToFileURL(path.resolve(htmlDatei)).href);
// tagged: Überschriften, Tabellen und Alternativtexte bleiben im PDF für Screenreader erhalten.
await page.pdf({ path: path.join(ordner, 'bericht.pdf'), preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
await browser.close();
console.log(`Bericht: ${htmlDatei} und bericht.pdf`);
