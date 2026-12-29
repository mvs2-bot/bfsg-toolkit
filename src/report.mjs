// Erzeugt aus scan.json (und optional manuell.json) einen Kundenbericht als HTML und PDF.
// Aufruf: node src/report.mjs ergebnisse/<ordner>
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REGELN, PRIORITAET } from './regeln-de.mjs';
import { CHECKLISTE, MAENGEL } from './checkliste.mjs';
import { WCAG } from './wcag.mjs';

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
// Mit "wcag" im Eintrag lässt sich ein Prüfpunkt auf die tatsächlich geprüften Kriterien eingrenzen (z. B. nur 1.4.10 statt 1.4.4 / 1.4.10).
const wcagVon = (p) => ergebnisVon(p).wcag ?? p.wcag;
// Tippfehler in manuell.json sofort melden, sonst fiele ein Mangel still aus dem Bericht.
for (const [id, m] of Object.entries(manuell)) {
  if (!CHECKLISTE.some((p) => p.id === id)) throw new Error(`manuell.json: unbekannter Prüfpunkt "${id}"`);
  if (!Object.hasOwn(STATUS, m.status)) throw new Error(`manuell.json: ${id} hat den unbekannten Status "${m.status}" (erlaubt: ${Object.keys(STATUS).join(', ')})`);
  if (m.prio && !['Hoch', 'Mittel'].includes(m.prio)) throw new Error(`manuell.json: ${id} hat die unbekannte Priorität "${m.prio}" (erlaubt: Hoch, Mittel)`);
}

const RANG = { Hoch: 0, Mittel: 1, Niedrig: 2 };
const shopSeiten = scan.seiten.filter((s) => !s.nurAxe); // ohne den separaten ersten Aufruf der Startseite
const fehlerSeiten = shopSeiten.filter((s) => s.fehler);
const textZu = (regel, b = {}) => REGELN[regel] ?? { titel: b.beschreibung, wirkung: '', fix: `Siehe ${b.hilfeUrl}`, wcag: wcagAusTags(b.tags ?? []) };

// Ergebnisse über alle Seiten nach Regel zusammenfassen.
function sammle(feld) {
  const regeln = new Map();
  // Der erste Aufruf kommt zuletzt, damit Beweisbild und Fundstelle möglichst aus dem Shop selbst stammen.
  for (const seite of [...shopSeiten, ...scan.seiten.filter((s) => s.nurAxe)]) {
    for (const v of seite[feld] ?? []) {
      const b = regeln.get(v.regel) ?? { ...v, anzahl: 0, seiten: [], beispiele: [], farben: [] };
      b.anzahl += v.anzahl;
      b.seiten.push(seite.name);
      b.beispiele.push(...v.beispiele.map((x) => ({ ...x, seite: seite.name })));
      b.farben.push(...(v.farben ?? []));
      regeln.set(v.regel, b);
    }
  }
  return [...regeln.values()].map((b) => {
    const text = textZu(b.regel, b);
    return { ...b, text, prio: text.prio ?? PRIORITAET[b.auswirkung]?.stufe ?? 'Niedrig' };
  });
}

// Ein Befund aus den eigenen Messungen, die je Seite statt je Element vorliegen.
const eigener = (regel, prio, beispiele) => (beispiele.length === 0 ? [] : [{
  regel, prio, text: textZu(regel), anzahl: beispiele.length, seiten: [...new Set(beispiele.map((b) => b.seite))], beispiele, farben: [],
}]);
const jeSeite = (hole) => scan.seiten.flatMap((s) => hole(s).map((x) => ({ ...x, seite: s.name })));
const befunde = [
  ...sammle('verstoesse'),
  ...eigener('fokus-sichtbar', 'Hoch', jeSeite((s) => s.tastatur?.ohneSichtbarenFokus ?? [])),
  ...eigener('tastaturfalle', 'Hoch', jeSeite((s) => (s.tastatur?.falle ? [s.tastatur.falle] : []))),
  ...eigener('reflow', 'Mittel', jeSeite((s) => (s.reflow?.horizontalesScrollen || s.reflow?.abgeschnitten?.length ? [{ bild: s.reflow.bild, hinweis: handyText(s) }] : []))),
];
// Mängel aus der Prüfung von Hand: Hat der Scan dasselbe gefunden, wird es ein Befund. Die Einstufung von Hand gilt dann.
for (const p of CHECKLISTE) {
  const m = ergebnisVon(p);
  if (m.status !== 'mangel') continue;
  const { regel, ...text } = MAENGEL[p.id];
  const prio = m.prio ?? 'Hoch';
  const gleich = regel && befunde.find((b) => b.regel === regel);
  if (gleich) Object.assign(gleich, { prio, vonHand: p, notiz: m.notiz });
  else befunde.push({ regel: p.id, prio, text: { ...text, wcag: wcagVon(p) }, anzahl: null, seiten: [p.bereich], beispiele: [], farben: [], vonHand: p, notiz: m.notiz });
}
// Reihenfolge = Reihenfolge der Behebung: erst Priorität, dann was den Kauf ganz verhindert, dann was die meisten Seiten betrifft.
const sperrt = (b) => (b.anzahl === null || ['klick-ohne-tastatur', 'tastaturfalle'].includes(b.regel) ? 0 : 1);
befunde.sort((a, b) => RANG[a.prio] - RANG[b.prio] || sperrt(a) - sperrt(b) || b.seiten.length - a.seiten.length || b.anzahl - a.anzahl);
befunde.forEach((b, i) => { b.nr = i + 1; });

// Verdachtsfälle entfallen, sobald der passende Punkt von Hand geprüft ist.
const vonHandGeprueft = (id) => ergebnisVon({ id }).status !== 'offen';
const geklaert = new Set(CHECKLISTE.filter((p) => vonHandGeprueft(p.id)).map((p) => MAENGEL[p.id].regel).filter(Boolean));
const unklar = sammle('manuellZuPruefen').filter((b) => !geklaert.has(b.regel)).sort((a, b) => b.anzahl - a.anzahl);
const empfehlungen = sammle('empfehlungen').sort((a, b) => b.seiten.length - a.seiten.length);
const zaehle = (stufe) => befunde.filter((b) => b.prio === stufe).length;
const stellenGesamt = befunde.reduce((n, b) => n + (b.anzahl ?? 0), 0);
const zahl = (n) => n.toLocaleString('de-DE');
const mehrzahl = (n, eins, viele) => `${zahl(n)} ${n === 1 ? eins : viele}`;
const stellen = (n) => mehrzahl(n, 'Stelle', 'Stellen');
// Eingebettete Rahmen sind meist die Zahlung: erledigt, wenn M14 geprüft ist.
const rahmen = vonHandGeprueft('M14') ? [] : jeSeite((s) => (s.tastatur?.rahmen ?? []).map((name) => ({ name }))).map((r) => `${r.seite}: ${r.name}`);
const offeneManuell = CHECKLISTE.filter((p) => ergebnisVon(p).status === 'offen').length;

const hoch = zaehle('Hoch') > 0;
const weitere = befunde.length > 0;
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
const tabelle = (name, kopf, zeilen) => `<div class="rolle" role="region" aria-label="${name}" tabindex="0"><table><thead><tr>${kopf.map((k) => `<th scope="col"${ZAHLSPALTEN.includes(k) ? ' class="zahl"' : ''}>${k}</th>`).join('')}</tr></thead><tbody>${zeilen.join('')}</tbody></table></div>`;
const ZAHLSPALTEN = ['Stellen', 'Befunde'];
const seitenText = mehrzahl(shopSeiten.length, 'Seite', 'Seiten');
const liste = (namen) => {
  const alle = shopSeiten.length > 2 && shopSeiten.every((s) => namen.includes(s.name));
  return alle ? `alle ${shopSeiten.length} Seiten` : namen.map((n) => (n.startsWith('Erster Aufruf') ? 'Erster Aufruf' : n)).join(', ');
};

function bildAus(datei, alt, klasse = '') {
  const pfad = datei && path.join(ordner, datei);
  if (!pfad || !fs.existsSync(pfad)) return '';
  const typ = datei.endsWith('.png') ? 'image/png' : 'image/jpeg';
  return `<img${klasse ? ` class="${klasse}"` : ''} src="data:${typ};base64,${fs.readFileSync(pfad).toString('base64')}" alt="${esc(alt)}">`;
}

// Farbvorschlag: dieselbe Farbe, nur so weit abgedunkelt (oder aufgehellt), bis der Kontrast reicht.
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hexAus = (f) => `#${f.map((k) => Math.round(k).toString(16).padStart(2, '0')).join('')}`;
const helligkeit = (hex) => rgb(hex).map((k) => k / 255).map((k) => (k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4)).reduce((n, k, i) => n + k * [0.2126, 0.7152, 0.0722][i], 0);
const kontrast = (a, b) => { const [h, d] = [helligkeit(a), helligkeit(b)].sort((x, y) => y - x); return (h + 0.05) / (d + 0.05); };
function angepasst(farbe, gegen, soll) {
  const ziel = helligkeit(farbe) < helligkeit(gegen) ? 0 : 255;
  for (let i = 1; i <= 100; i++) {
    const neu = hexAus(rgb(farbe).map((k) => k + (ziel - k) * (i / 100)));
    if (kontrast(neu, gegen) >= soll) return neu;
  }
  return null;
}
function farbvorschlag({ text, grund, soll }) {
  if (![text, grund].every((f) => /^#[0-9a-f]{6}$/i.test(f))) return '–';
  const neuerText = angepasst(text, grund, soll);
  if (neuerText) return `Text ${neuerText}`;
  const neuerGrund = angepasst(grund, text, soll);
  return neuerGrund ? `Fläche ${neuerGrund}` : '–';
}
const komma = (n) => n.toFixed(2).replace('.', ',');
const chip = (farbe) => (/^#[0-9a-f]{6}$/i.test(farbe) ? `<span class="chip" style="background:${farbe}"></span>` : '');

function farbTabelle(farben) {
  const paare = new Map();
  for (const f of farben) {
    const id = `${f.text} ${f.grund} ${f.soll}`;
    paare.set(id, { ...f, anzahl: f.anzahl + (paare.get(id)?.anzahl ?? 0) });
  }
  if (paare.size === 0) return '';
  const sortiert = [...paare.values()].sort((a, b) => b.anzahl - a.anzahl);
  const zeilen = sortiert.slice(0, 5).map((f) => {
    const vorschlag = farbvorschlag(f);
    return `<tr><td class="kurz">${chip(f.text)}${esc(f.text)} auf<br>${chip(f.grund)}${esc(f.grund)}</td><td class="kurz">${komma(f.ist)} : 1<br>nötig ${String(f.soll).replace('.', ',')} : 1</td><td>${chip(vorschlag.split(' ')[1] ?? '')}${vorschlag}</td><td class="zahl">${zahl(f.anzahl)}</td></tr>`;
  });
  return `<dt>Farben${sortiert.length > 5 ? `, die häufigsten 5 von ${sortiert.length}` : ''}</dt><dd>${tabelle('Farben mit zu wenig Kontrast', ['Jetzt', 'Kontrast', 'Vorschlag', 'Stellen'], zeilen)}</dd>`;
}

// Gleiche Fundstellen auf mehreren Seiten nur einmal nennen.
const FUNDSTELLEN_MAX = 3;
const kurz = (selektor) => (selektor.length > 90 ? `… ${selektor.slice(-88).replace(/^\S*\s/, '')}` : selektor);
function fundstellen(b) {
  const orte = new Map();
  for (const x of b.beispiele) {
    const id = x.hinweis ? x.seite : kurz(x.selektor);
    const ort = orte.get(id) ?? { ...x, seiten: [] };
    if (!ort.seiten.includes(x.seite)) ort.seiten.push(x.seite);
    orte.set(id, ort);
  }
  const alle = [...orte.values()].sort((a, c) => c.seiten.length - a.seiten.length);
  if (alle.length === 0) return '';
  if (alle[0].hinweis) return `<dt>Fundstellen</dt><dd><ul>${alle.map((x) => `<li>${esc(x.seite)}: ${x.hinweis}</li>`).join('')}</ul></dd>`;
  const gezeigt = alle.slice(0, FUNDSTELLEN_MAX);
  const ueberall = shopSeiten.length > 2 && gezeigt.some((x) => shopSeiten.every((s) => x.seiten.includes(s.name)));
  const code = gezeigt.find((x) => x.html)?.html;
  return `<dt>${b.anzahl === 1 ? 'Fundstelle' : gezeigt.length < alle.length || b.anzahl > b.beispiele.length ? 'Fundstellen, Auswahl' : 'Fundstellen'}</dt>
    <dd><ul>${gezeigt.map((x) => `<li>${esc(liste(x.seiten))}${x.handy ? ' (nur Handy-Ansicht)' : ''}: <code>${esc(kurz(x.selektor))}</code></li>`).join('')}</ul>
    ${ueberall ? '<p class="tipp">Steht auf allen geprüften Seiten. Meist genügt eine Korrektur in der Shop-Vorlage.</p>' : ''}</dd>
    ${code?.length > 10 ? `<dt>Code der ersten Fundstelle</dt><dd><pre>${esc(code.length > 180 ? `${code.slice(0, 180)} …` : code)}</pre></dd>` : ''}`;
}

const befundHtml = (b) => {
  const bild = b.beispiele.find((x) => x.bild);
  const wo = b.regel === 'reflow' ? `${bild?.seite} bei 320 Pixel Breite` : `Ausschnitt aus: ${bild?.seite}`;
  return `<section class="befund" id="b${b.nr}">
  <div>
    ${prio(b.prio)}
    <h3>${b.nr}. ${esc(b.text.titel)}</h3>
    <p class="klein">${b.anzahl ? `${stellen(b.anzahl)}, ` : ''}${esc(liste(b.seiten))}<br>${b.text.wcag ? `${/^\d/.test(b.text.wcag) ? 'WCAG ' : ''}${esc(b.text.wcag)}<br>` : ''}Zuständig: ${b.text.wer ?? 'Entwicklung'}</p>
    ${bild ? `<figure class="beweis${b.regel === 'reflow' ? ' hoch' : ''}">${bildAus(bild.bild, `${wo}. ${b.regel === 'reflow' ? '' : 'Die Fundstelle ist rot umrandet.'}`)}<figcaption>${esc(wo)}</figcaption></figure>` : ''}
  </div>
  <dl>
    ${b.text.wirkung ? `<dt>Auswirkung</dt><dd>${esc(b.text.wirkung)}</dd>` : ''}
    <dt>Lösung</dt><dd>${esc(b.text.fix)}</dd>
    ${b.vonHand ? `<dt>Prüfung von Hand (${b.vonHand.id})</dt><dd>${esc(b.notiz || b.vonHand.pruefung)}</dd>` : ''}
    ${farbTabelle(b.farben)}
    ${fundstellen(b)}
  </dl>
</section>`;
};

// Ergebnis je WCAG-Kriterium. „Kein Mangel gefunden“ heißt nur das: Ein Test kann Barrieren übersehen.
const teile = (wcag) => String(wcag ?? '').split(' / ');
const automatisch = new Set(scan.seiten.flatMap((s) => s.wcagGeprueft ?? []));
if (shopSeiten.some((s) => s.tastatur)) ['1.4.10', '2.1.2', '2.4.7'].forEach((k) => automatisch.add(k));
function kriterium(nr) {
  const treffer = befunde.filter((b) => teile(b.text.wcag).includes(nr) || (b.vonHand && teile(wcagVon(b.vonHand)).includes(nr)));
  if (treffer.length) return { art: 'mangel', text: `Mangel, Nr. ${treffer.map((b) => `<a href="#b${b.nr}">${b.nr}</a>`).join(', ')}` };
  const vonHand = CHECKLISTE.filter((p) => teile(wcagVon(p)).includes(nr)).map((p) => ergebnisVon(p).status);
  if (vonHand.includes('offen') || unklar.some((b) => teile(b.text.wcag).includes(nr))) return { art: 'offen', text: 'Noch offen' };
  if (vonHand.includes('ok') || automatisch.has(nr)) return { art: 'ok', text: 'Kein Mangel gefunden' };
  if (vonHand.includes('na')) return { art: 'na', text: 'Nicht zutreffend' };
  return { art: 'ungeprueft', text: 'Nicht geprüft' };
}
const kriterien = Object.entries(WCAG).map(([nr, name]) => ({ nr, name, ...kriterium(nr) }));
const anzahlArt = (art) => kriterien.filter((k) => k.art === art).length;
const PRINZIPIEN = { 1: 'Wahrnehmbar', 2: 'Bedienbar', 3: 'Verständlich', 4: 'Robust' };
const prinzip = (p) => `<table class="kriterien"><caption>${p}. ${PRINZIPIEN[p]}</caption><thead><tr><th scope="col">Kriterium</th><th scope="col">Ergebnis</th></tr></thead><tbody>${
  kriterien.filter((k) => k.nr.startsWith(`${p}.`)).map((k) => `<tr class="${k.art}"><td>${k.nr} ${k.name}</td><td>${k.text}</td></tr>`).join('')}</tbody></table>`;

// Was der Scan zu offenen Prüfpunkten schon weiß.
function vorbefund(p) {
  const geladen = shopSeiten.filter((s) => 'erklaerung' in s);
  if (geladen.length === 0) return '';
  if (p.id === 'M15') return geladen.some((s) => s.erklaerung) ? 'Link zur Barrierefreiheit vorhanden, Inhalt noch zu prüfen.' : 'Der Scan hat keinen Link zur Barrierefreiheit gefunden.';
  if (p.id === 'M04') return geladen.every((s) => s.sprunglink) ? 'Sprunglink vorhanden, Funktion noch zu prüfen.' : 'Der Scan hat nicht auf jeder Seite einen Sprunglink gefunden.';
  return '';
}

const KAPITEL = {
  zusammenfassung: 'Zusammenfassung',
  plan: 'Maßnahmenplan',
  befunde: 'Befunde im Detail',
  hand: 'Prüfung von Hand',
  wcag: 'Ergebnis je WCAG-Kriterium',
  verfahren: 'Prüfumfang und Verfahren',
};
// Ohne Befund entfallen die Einzelbefunde.
if (befunde.length === 0) delete KAPITEL.befunde;
const kapitelNr = (id) => Object.keys(KAPITEL).indexOf(id) + 1;
const kapitel = (id, inhalt) => (KAPITEL[id] ? `<section class="kapitel" style="page:${id}">
<h2 id="${id}">${kapitelNr(id)}. ${KAPITEL[id]}</h2>
${inhalt}
</section>` : '');
const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="20" viewBox="0 3 32 27"><path fill="#0b5a43" d="M2 28.5 18 23h12v5.5z"/><path fill="#ffc814" stroke="#111" stroke-width=".8" d="M19 5h9.5v18H19z"/><circle cx="21.4" cy="14.4" r="1.4" fill="#0b5a43"/></svg>';

const zuerst = befunde.filter((b) => b.prio === (hoch ? 'Hoch' : 'Mittel')).slice(0, 5);

const html = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Prüfbericht Barrierefreiheit: ${esc(scan.kunde)}</title>
<style>
${schrift('Anybody', 900, 'anybody-900.woff2')}
${schrift('Atkinson', 400, 'atkinson-400.woff2')}
${schrift('Atkinson', 700, 'atkinson-700.woff2')}
${fs.readFileSync(bericht('bericht.css'), 'utf8')}
/* Kopf- und Fußzeile auf jedem Blatt außer dem Deckblatt; rechts oben steht das Kapitel. */
@page {
  @top-left { content: url("data:image/svg+xml,${encodeURIComponent(LOGO)}") "  bfsg-checkup.de"; font: 700 10pt Atkinson; }
  @top-right { font: 400 9.5pt Atkinson; }
  @bottom-left { content: ${cssText(`Prüfbericht Barrierefreiheit, ${scan.kunde}, ${datum}`)}; font: 400 8.5pt Atkinson; }
  @bottom-right { content: "Seite " counter(page) " von " counter(pages); font: 700 8.5pt Atkinson; }
}
${Object.entries(KAPITEL).map(([id, name]) => `@page ${id} { @top-right { content: ${cssText(name)}; } }`).join('\n')}
@page :first { @top-left { content: none; border: 0; } @top-right { content: none; border: 0; } @bottom-left { content: none; border: 0; } @bottom-right { content: none; border: 0; } }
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
${kapitel('zusammenfassung', `
<p class="absatz">${gesamtText} Geprüft wurden ${seitenText} des Kaufprozesses von ${esc(scan.kunde)}.</p>
<dl class="zahlen">
  <div><dt>Befunde hohe Priorität</dt><dd>${zaehle('Hoch')}</dd></div>
  <div><dt>Befunde mittlere Priorität</dt><dd>${zaehle('Mittel')}</dd></div>
  <div><dt>Befunde niedrige Priorität</dt><dd>${zaehle('Niedrig')}</dd></div>
  <div><dt>betroffene Stellen</dt><dd>${zahl(stellenGesamt)}</dd></div>
  <div><dt>Prüfpunkte von Hand noch offen</dt><dd>${offeneManuell}</dd></div>
</dl>
${zuerst.length ? `<h3>${zuerst.length === 1 ? 'Das sollten Sie beheben' : 'Das sollten Sie zuerst beheben'}</h3>
<ol class="zuerst">${zuerst.map((b) => `<li><a href="#b${b.nr}">${esc(b.text.titel)}</a><br>${esc(b.text.wirkung)}</li>`).join('')}</ol>` : ''}
<h3>Inhalt</h3>
<ul class="verzeichnis">${Object.entries(KAPITEL).map(([id, name]) => `<li><a href="#${id}">${kapitelNr(id)}. ${name}</a><span class="blatt" data-blatt="${id}"></span></li>`).join('')}</ul>`)}

${kapitel('plan', `
${befunde.length === 0 ? `<p class="absatz">${fehlerSeiten.length === shopSeiten.length ? 'Keine Seite war prüfbar.' : 'Es gibt keine Befunde, also auch nichts zu beheben.'}</p>` : `<p class="absatz">Die Reihenfolge ist unser Vorschlag für die Umsetzung. Die Nummern führen zu den Einzelbefunden.</p>
<dl class="stufen">
  <dt>${prio('Hoch')}</dt><dd>Kann den Kauf verhindern oder macht wichtige Inhalte unzugänglich.</dd>
  <dt>${prio('Mittel')}</dt><dd>Erschwert den Kauf, es gibt aber meist einen Umweg.</dd>
  <dt>${prio('Niedrig')}</dt><dd>Stört wenig, sollte bei Gelegenheit mit behoben werden.</dd>
</dl>
${tabelle('Maßnahmenplan', ['Nr.', 'Priorität', 'Befund', 'Seiten', 'Zuständig', 'Stellen'],
    befunde.map((b) => `<tr><td><a href="#b${b.nr}">${b.nr}</a></td><td>${prio(b.prio)}</td><td>${esc(b.text.titel)}</td><td>${esc(liste(b.seiten))}</td><td>${b.text.wer ?? 'Entwicklung'}</td><td class="zahl kurz">${b.anzahl === null ? 'von Hand' : zahl(b.anzahl)}</td></tr>`))}`}
${empfehlungen.length ? `<h3>Empfehlungen darüber hinaus</h3>
<p class="absatz">Diese Punkte verstoßen gegen kein WCAG-Kriterium, erleichtern aber die Bedienung mit dem Screenreader.</p>
${tabelle('Empfehlungen', ['Empfehlung', 'Lösung', 'Seiten'], empfehlungen.map((b) => `<tr><td>${esc(b.text.titel)}</td><td>${esc(b.text.fix)}</td><td>${esc(liste(b.seiten))}</td></tr>`))}` : ''}`)}

${kapitel('befunde', befunde.map(befundHtml).join(''))}

${kapitel('hand', `
<p class="absatz">Diese Punkte kann ein Programm nicht oder nur zum Teil beurteilen. ${offeneManuell === 0 ? 'Alle Prüfpunkte wurden bearbeitet.' : `${offeneManuell} von ${CHECKLISTE.length} Prüfpunkten sind noch offen.`}</p>
${tabelle('Prüfung von Hand', ['Nr.', 'Bereich', 'Prüfpunkt', 'Ergebnis'], CHECKLISTE.map((p) => {
    const m = ergebnisVon(p);
    const notiz = m.notiz || (m.status === 'offen' ? vorbefund(p) : '');
    return `<tr><td>${p.id}</td><td class="kurz">${esc(p.bereich)}</td><td>${esc(p.pruefung)}${notiz ? `<br><strong>${esc(notiz)}</strong>` : ''}</td><td class="kurz">${m.status === 'mangel' ? `<span class="prio ${(m.prio ?? 'Hoch').toLowerCase()}">Mangel</span>` : STATUS[m.status]}</td></tr>`;
  }))}
${unklar.length ? `<h3>Vom Scan nicht eindeutig bewertet</h3>
<p class="absatz">Kein Befund, sondern Verdachtsfälle, zum Beispiel Text auf einem Bild. Sie gehören in die Prüfung von Hand.</p>
${tabelle('Vom Scan nicht eindeutig bewertet', ['Verdacht', 'Seiten', 'WCAG', 'Stellen'], unklar.map((b) => `<tr><td>${esc(b.text.titel)}</td><td>${esc(liste(b.seiten))}</td><td>${esc(b.text.wcag)}</td><td class="zahl">${zahl(b.anzahl)}</td></tr>`))}` : ''}
${rahmen.length ? `<p class="absatz">Eingebettete Rahmen, deren Inhalt von Hand zu prüfen ist: ${esc(rahmen.join('; '))}.</p>` : ''}`)}

${kapitel('wcag', `
<p class="absatz">Die WCAG 2.1 hat auf den Stufen A und AA ${kriterien.length} Kriterien: ${anzahlArt('mangel')} mit Mangel, ${anzahlArt('ok')} ohne gefundenen Mangel, ${anzahlArt('offen')} noch offen, ${anzahlArt('na')} nicht zutreffend, ${anzahlArt('ungeprueft')} nicht geprüft. „Kein Mangel gefunden“ ist keine Garantie, weil Tests nur einen Teil der Barrieren erkennen.</p>
<div class="prinzipien"><div>${prinzip(1)}${prinzip(4)}</div><div>${prinzip(2)}${prinzip(3)}</div></div>`)}

${kapitel('verfahren', `
<dl class="eckdaten">
  <dt>Geprüft</dt><dd>${esc(scan.kunde)}</dd>
  <dt>Prüfdatum</dt><dd>${datum}</dd>
  ${scan.pruefer ? `<dt>Geprüft von</dt><dd>${esc(scan.pruefer)}</dd>` : ''}
  <dt>Maßstab</dt><dd>WCAG 2.1 Stufe A und AA (EN 301 549)</dd>
  <dt>Werkzeuge</dt><dd>${esc(scan.werkzeug)}</dd>
  ${scan.browser ? `<dt>Browser</dt><dd>${esc(scan.browser)}</dd>` : ''}
</dl>
<h3>Geprüfte Seiten</h3>
${tabelle('Geprüfte Seiten', ['Seite', 'Adresse', 'Handy-Ansicht 320 px', 'Befunde'],
    scan.seiten.map((s) => `<tr><td>${esc(s.name)}</td><td class="adresse">${esc(s.url)}</td><td>${s.fehler ? '–' : handyText(s)}</td><td class="zahl">${s.fehler ? `Nicht prüfbar: ${esc(s.fehler)}` : befunde.filter((b) => b.anzahl && b.seiten.includes(s.name)).length}</td></tr>`))}
<div class="seitenbilder">${shopSeiten.map((s) => [s, bildAus(s.screenshot, `Bildschirmfoto: ${s.name}`)]).filter(([, bild]) => bild).map(([s, bild]) => `<figure>${bild}<figcaption>${esc(s.name)}, ${datum}</figcaption></figure>`).join('')}</div>
<h3>So wurde geprüft</h3>
<p class="absatz">Jede Seite wurde in Desktop- und Handy-Breite geladen und automatisch geprüft: Alternativtexte, Kontraste, Beschriftungen, Seitenstruktur, Bedienung mit der Tab-Taste und Umbruch bei 320 Pixel Breite. ${scan.seiten.some((s) => s.nurAxe) ? 'Der erste Aufruf mit Cookie-Banner wurde getrennt betrachtet. ' : ''}Die Checkliste in Kapitel ${kapitelNr('hand')} ergänzt, was nur ein Mensch beurteilen kann.</p>
<h3>Grenzen</h3>
<p class="absatz">Der Bericht zeigt den Stand vom ${datum} auf den genannten Seiten. Automatische Tests erkennen erfahrungsgemäß nur einen Teil aller Barrieren. Dieser Bericht ist eine technische Prüfung nach WCAG 2.1 AA und keine Rechtsberatung. Ob und in welchem Umfang das Barrierefreiheitsstärkungsgesetz (BFSG) auf Ihr Unternehmen anwendbar ist, klären Sie bitte mit einer Rechtsberatung.</p>
${fehlerSeiten.length ? `<p class="absatz">Nicht prüfbar waren: ${esc(fehlerSeiten.map((s) => s.name).join(', '))}.</p>` : ''}
<h3>Begriffe</h3>
<dl class="eckdaten">
  <dt>WCAG</dt><dd>Internationaler Standard für barrierefreie Webseiten. Stufe AA ist der übliche Maßstab.</dd>
  <dt>Screenreader</dt><dd>Programm, das blinden Menschen den Bildschirminhalt vorliest.</dd>
  <dt>Alternativtext</dt><dd>Beschreibung eines Bildes im Code, die der Screenreader vorliest.</dd>
  <dt>Fokus</dt><dd>Markierung, die zeigt, welches Element die Tastatur gerade bedient.</dd>
  <dt>ARIA</dt><dd>Zusatzangaben im Code, die Screenreadern sagen, was ein Element ist.</dd>
</dl>
<h3>Fragen zum Bericht</h3>
<p class="absatz">bfsg-checkup.de, <a href="mailto:kontakt@bfsg-checkup.de">kontakt@bfsg-checkup.de</a></p>`)}
</main>
</body></html>`;

// Chromium kann im Inhaltsverzeichnis keine Seitenzahlen setzen: Bericht einmal drucken, die Sprungziele
// im PDF nachschlagen, Zahlen eintragen und noch einmal drucken.
function blattnummern(pdf) {
  const objekte = new Map([...pdf.toString('latin1').matchAll(/(?:^|\n)(\d+) 0 obj\s([\s\S]*?)endobj/g)].map((m) => [m[1], m[2]]));
  const eintrag = (text, name) => new RegExp(`/${name}\\s+(\\d+) 0 R`).exec(text)?.[1];
  const katalog = [...objekte.values()].find((o) => /\/Type\s*\/Catalog/.test(o)) ?? '';
  const blaetter = (id) => {
    const kinder = /\/Kids\s*\[([^\]]*)\]/.exec(objekte.get(id) ?? '');
    return kinder ? [...kinder[1].matchAll(/(\d+) 0 R/g)].flatMap((m) => blaetter(m[1])) : [id];
  };
  const reihenfolge = blaetter(eintrag(katalog, 'Pages'));
  return Object.fromEntries([...(objekte.get(eintrag(katalog, 'Dests')) ?? '').matchAll(/\/(\w+)\s*\[(\d+) 0 R/g)].map((m) => [m[1], reihenfolge.indexOf(m[2]) + 1]));
}

const htmlDatei = path.join(ordner, 'bericht.html');
const browser = await chromium.launch();
const page = await browser.newPage();
async function drucke(inhalt) {
  fs.writeFileSync(htmlDatei, inhalt);
  await page.goto(pathToFileURL(path.resolve(htmlDatei)).href);
  // tagged: Überschriften, Tabellen und Alternativtexte bleiben im PDF für Screenreader erhalten.
  return page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
}
const nummern = blattnummern(await drucke(html));
const fertig = html.replace(/(data-blatt="(\w+)">)/g, (_, anfang, id) => {
  if (!nummern[id]) throw new Error(`Seitenzahl für "${id}" nicht gefunden`);
  return anfang + nummern[id];
});
fs.writeFileSync(path.join(ordner, 'bericht.pdf'), await drucke(fertig));
await browser.close();
console.log(`Bericht: ${htmlDatei} und bericht.pdf`);
