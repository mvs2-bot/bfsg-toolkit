// Prüft Scanner und Bericht gegen feste Erwartungen:
// 1. Demo-Shop mit absichtlichen Fehlern (erzeugt auch den Beispielbericht), 2. Sonderfälle, 3. die eigene Website (0 Befunde), 4. Bedienung der Startseite.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { REGELN } from '../src/regeln-de.mjs';
import { CHECKLISTE } from '../src/checkliste.mjs';

const TYPEN = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };

function starte(port, antworte) {
  return new Promise((ok, fehler) => {
    const server = http.createServer(antworte).on('error', fehler).listen(port, '127.0.0.1', () => ok(server));
  });
}

function dateien(wurzel, kopfzeilen = {}) {
  return (req, res) => {
    const pfad = new URL(req.url, 'http://x').pathname;
    const datei = path.join(path.resolve(wurzel), pfad === '/' ? 'index.html' : pfad);
    if (!datei.startsWith(path.resolve(wurzel) + path.sep) || !fs.existsSync(datei)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { ...kopfzeilen, 'content-type': TYPEN[path.extname(datei)] ?? 'application/octet-stream' });
    res.end(fs.readFileSync(datei));
  };
}

// Asynchron starten, sonst blockiert der Aufruf die lokalen Server.
function node(...args) {
  return new Promise((ok) => {
    const p = spawn('node', args);
    let ausgabe = '';
    p.stdout.on('data', (d) => { ausgabe += d; });
    p.stderr.on('data', (d) => { ausgabe += d; });
    p.on('close', (code) => ok({ code, ausgabe }));
  });
}

async function pruefe(kunde, seiten, { manuell, code = 0 } = {}) {
  const konfig = `test/${kunde}-konfig.json`;
  fs.writeFileSync(konfig, JSON.stringify({ kunde, seiten: seiten.map(([name, url]) => ({ name, url })) }));
  const scanlauf = await node('src/scan.mjs', konfig);
  fs.rmSync(konfig);
  assert.equal(scanlauf.code, code, scanlauf.ausgabe);
  const ordner = path.dirname(/Fertig: (.+)/.exec(scanlauf.ausgabe)[1]);
  if (manuell) fs.writeFileSync(path.join(ordner, 'manuell.json'), JSON.stringify(manuell));
  else fs.rmSync(path.join(ordner, 'manuell.json'), { force: true });
  const berichtslauf = await node('src/report.mjs', ordner);
  assert.equal(berichtslauf.code, 0, berichtslauf.ausgabe);
  const scan = JSON.parse(fs.readFileSync(path.join(ordner, 'scan.json'), 'utf8'));
  const html = fs.readFileSync(path.join(ordner, 'bericht.html'), 'utf8');
  return { ordner, html, ampel: /class="ampel (\w+)"/.exec(html)[1], seite: (name) => scan.seiten.find((s) => s.name === name) };
}

const regeln = (seite) => seite.verstoesse.map((v) => v.regel).sort();

const huelle = (inhalt, stil = '') => `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Test</title><style>${stil}</style></head><body><main><h1>Test</h1>${inhalt}</main></body></html>`;
const SONDERFAELLE = {
  '/ok': huelle('<p>Alles gut</p><button>Weiter</button>'),
  '/rahmen': huelle('<a href="#a">eins</a> <iframe title="Zahlung" srcdoc="<html lang=de><title>z</title><body><button>1</button><button>2</button><button>3</button>"></iframe> <a class="n" href="#b">zwei</a> <a class="n" href="#c">drei</a>', '.n:focus{outline:none}'),
  '/dauerrahmen': huelle('<button class="b">Kaufen</button>', '.b,.b:focus{outline:2px solid #000}'),
  '/uebergang': huelle('<button class="b">Kaufen</button>', '.b{outline:none;border:0;background:#fff;color:#000;transition:box-shadow .3s}.b:focus{outline:none;box-shadow:0 0 0 4px #00f}'),
  '/abgeschnitten': huelle('<div style="white-space:nowrap"><a href="#a">Ein sehr langer Link, der auf dem Handy nicht in die Breite passt</a></div>', 'html,body{overflow-x:clip}'),
  '/karussell': huelle('<div tabindex="0" style="overflow-x:auto;white-space:nowrap">Ein sehr langer Text in einem eigenen Bereich zum Scrollen, das ist erlaubt</div>', 'html,body{overflow-x:clip}'),
  '/banner': huelle('<div id="c"></div><script>if(!localStorage.ok){c.innerHTML="<div style=\'width:900px\'><button onclick=\'localStorage.ok=1;this.parentNode.remove()\'>Akzeptieren</button></div>"}</script>'),
};

// Der Bericht geht an Kunden und muss selbst barrierefrei sein: 0 Verstöße am Bildschirm, PDF mit Struktur und Sprache.
async function berichtPruefen(ordner) {
  const browser = await chromium.launch();
  try {
    const p = await (await browser.newContext({ viewport: { width: 320, height: 800 } })).newPage();
    await p.goto(pathToFileURL(path.resolve(ordner, 'bericht.html')).href);
    const { violations } = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    assert.deepEqual(violations.map((v) => v.id), [], 'Bericht');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320, 'Bericht: seitliches Scrollen');
  } finally {
    await browser.close();
  }
  const pdf = fs.readFileSync(path.join(ordner, 'bericht.pdf'), 'latin1');
  assert.match(pdf, /\/Marked true/);
  assert.match(pdf, /\/Lang \(de\)/);
}

async function demoShop() {
  const b = 'http://localhost:8765';
  const { ordner, html, ampel, seite } = await pruefe('Demo-Shop', [['Startseite', `${b}/index.html`], ['Produktseite', `${b}/produkt.html`], ['Checkout', `${b}/checkout.html`]]);
  assert.deepEqual(regeln(seite('Startseite')), ['button-name', 'color-contrast', 'document-title', 'html-has-lang', 'image-alt', 'link-name', 'meta-viewport']);
  assert.deepEqual(regeln(seite('Produktseite')), ['color-contrast', 'select-name']);
  assert.deepEqual(regeln(seite('Checkout')), ['autocomplete-valid', 'color-contrast', 'frame-title', 'image-alt', 'label']);
  assert.deepEqual(['Startseite', 'Produktseite', 'Checkout'].map((n) => seite(n).tastatur.ohneSichtbarenFokus.length), [3, 1, 4]);
  assert.equal(seite('Startseite').reflow.horizontalesScrollen, true);
  assert.equal(seite('Checkout').reflow.horizontalesScrollen, false);
  assert.equal(ampel, 'rot');
  assert.match(html, /3 Seiten des Kaufprozesses/);
  await berichtPruefen(ordner);
  return ordner;
}

async function sonderfaelle() {
  const b = 'http://127.0.0.1:8766';
  const [faelle, gesperrt, tot, mangel, mittel, sauber, banner] = await Promise.all([
    pruefe('test-faelle', ['ok', 'rahmen', 'dauerrahmen', 'uebergang', 'abgeschnitten', 'karussell'].map((n) => [n, `${b}/${n}`])),
    pruefe('test-gesperrt', [['Start', `${b}/ok`], ['Warenkorb', `${b}/gesperrt`]]),
    pruefe('test-tot', [['Start', `${b}/gesperrt`]], { code: 1 }),
    pruefe('test-mangel', [['Start', `${b}/ok`]], { manuell: { M01: { status: 'mangel', notiz: 'Kauf per Tastatur unmöglich' } } }),
    pruefe('test-mittel', [['Start', `${b}/ok`]], { manuell: { M16: { status: 'mangel', prio: 'Mittel' } } }),
    pruefe('test-sauber', [['Start', `${b}/ok`]]),
    pruefe('test-banner', [['Start', `${b}/banner`]]),
  ]);
  assert.deepEqual([gesperrt.ampel, tot.ampel, mangel.ampel, mittel.ampel, sauber.ampel], ['grau', 'grau', 'rot', 'gelb', 'gruen']);
  assert.match(tot.html, /HTTP 403/);
  const tastatur = faelle.seite('rahmen').tastatur;
  assert.equal(tastatur.erreichbareElemente, 3, 'nach dem Rahmen weitertabben');
  assert.deepEqual(tastatur.ohneSichtbarenFokus.map((f) => f.name), ['zwei', 'drei']);
  assert.deepEqual(tastatur.rahmen, ['Zahlung']);
  assert.equal(faelle.seite('dauerrahmen').tastatur.ohneSichtbarenFokus.length, 1, 'dauerhafter Rahmen ist kein Fokus');
  assert.equal(faelle.seite('uebergang').tastatur.ohneSichtbarenFokus.length, 0, 'Fokus-Stil mit Übergang erkennen');
  assert.equal(faelle.seite('abgeschnitten').reflow.abgeschnitten.length, 1);
  assert.equal(faelle.seite('karussell').reflow.abgeschnitten.length, 0);
  assert.equal(banner.seite('Start').reflow.horizontalesScrollen, false, 'Zustimmung aus localStorage übernehmen');
}

// Startseite bedienen: Kurz-Check, Anfrageformular, Paketauswahl, Anhänger am Laden, Rampenfahrt. In jedem Zustand 0 Verstöße.
async function bedienung() {
  const browser = await chromium.launch();
  try {
    const kontext = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
    const p = await kontext.newPage();
    const meldungen = [];
    p.on('console', (m) => { if (m.type() === 'error') meldungen.push(m.text()); });
    p.on('pageerror', (e) => meldungen.push(String(e)));
    await p.goto('http://127.0.0.1:8767/index.html');

    const urteil = p.locator('[data-urteil]');
    await p.getByLabel('Ja, auch').check();
    assert.match(await urteil.innerText(), /Noch nicht eindeutig/);
    await p.getByLabel('Weniger als 10').check();
    await p.getByLabel('Ja, eins von beiden').check();
    assert.match(await urteil.innerText(), /voraussichtlich ausgenommen/);
    await p.getByLabel('Nein, nur an Firmen').check();
    assert.match(await urteil.innerText(), /voraussichtlich nicht betroffen/);
    await p.getByLabel('Ja, auch').check();
    await p.getByLabel('10 oder mehr').check();
    assert.match(await urteil.innerText(), /voraussichtlich unter das BFSG/);

    // Startbild: Sind alle vier Anhänger angeklickt, ändert sich die Überschrift. Ohne WebGL2 fehlen die Anhänger.
    if (await p.locator('.buehne.gemalt').waitFor({ timeout: 20000 }).then(() => true, () => false)) {
      for (const name of ['Schild streichen', 'Auspacken', 'Klinke und Rampe', 'Beschriften']) await p.getByRole('button', { name }).click();
      await p.getByRole('heading', { level: 1, name: 'Hier kommt jeder rein.' }).waitFor({ timeout: 30000 });
    } else {
      assert.equal(await p.locator('[data-ersatz] img').isVisible(), true, 'Standbild fehlt');
    }
    // Rampenfahrt: Der dritte Text gehört zum Ende des Abschnitts.
    await p.evaluate(() => { const r = document.querySelector('[data-rampe]'); scrollTo(0, r.offsetTop + r.offsetHeight - innerHeight); });
    await p.locator('.rampe-schritte li:nth-child(3).da').waitFor({ timeout: 20000 });

    await p.getByRole('link', { name: 'Monitoring anfragen' }).click();
    assert.equal(await p.getByLabel('Anliegen').inputValue(), 'Monitoring');
    await p.getByRole('button', { name: 'Text kopieren' }).click();
    assert.equal(await p.locator('#shop-fehler').isVisible(), true);
    assert.equal(await p.evaluate(() => document.activeElement.id), 'shop');
    await p.waitForTimeout(600); // Übergänge abwarten, sonst misst axe Zwischenfarben
    const { violations } = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    assert.deepEqual(violations.map((v) => v.id), []);

    await p.getByLabel('Adresse Ihres Shops').fill('www.mein-shop.de');
    assert.equal(await p.locator('#shop-fehler').isVisible(), false);
    await p.getByRole('button', { name: 'Text kopieren' }).click();
    await p.getByText('Text kopiert.').waitFor();
    assert.match(await p.evaluate(() => navigator.clipboard.readText()), /Betreff: Monitoring\s+Adresse des Shops: www\.mein-shop\.de/);
    assert.deepEqual(meldungen, []);
  } finally {
    await browser.close();
  }
}

async function eigeneWebsite() {
  const b = 'http://127.0.0.1:8767';
  const namen = ['index', 'impressum', 'datenschutz', 'barrierefreiheit', '404'];
  const { seite } = await pruefe('test-website', namen.map((n) => [n, `${b}/${n}.html`]));
  for (const n of namen) {
    const s = seite(n);
    assert.equal(s.fehler, undefined);
    assert.deepEqual(regeln(s), [], n);
    assert.deepEqual(s.tastatur.ohneSichtbarenFokus, [], n);
    assert.equal(s.reflow.horizontalesScrollen, false, n);
    assert.deepEqual(s.reflow.abgeschnitten, [], n);
  }
}

// Die Fehlerseite erscheint auch unter /ordner/xyz, relative Pfade würden dort ins Leere zeigen.
function fehlerseite() {
  const pfade = [...fs.readFileSync('website/404.html', 'utf8').matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(pfade.filter((p) => !/^(\/|#|mailto:)/.test(p)), [], '404.html: Pfade müssen mit / beginnen');
}

function texte() {
  const axe = createRequire(createRequire(import.meta.url).resolve('@axe-core/playwright'))('axe-core');
  const ohneText = axe.getRules(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).map((r) => r.ruleId).filter((id) => !REGELN[id]);
  assert.deepEqual(ohneText, [], 'Regeln ohne deutschen Text');
  const md = fs.readFileSync('CHECKLISTE.md', 'utf8');
  const vorlage = JSON.parse(fs.readFileSync('vorlagen/manuell.json', 'utf8'));
  for (const p of CHECKLISTE) {
    assert.ok(md.includes(`| ${[p.id, p.bereich, p.pruefung, p.wie, p.wcag].join(' | ')} |`), `CHECKLISTE.md weicht ab: ${p.id}`);
    assert.ok(vorlage[p.id], `vorlagen/manuell.json: ${p.id} fehlt`);
  }
}

// Kopfzeilen der Website aus _headers übernehmen (Block /*), damit die CSP mitgetestet wird.
const block = fs.readFileSync('website/_headers', 'utf8').split(/^\/\*$/m)[1].split(/\n\s*\n/)[0];
const kopfzeilen = Object.fromEntries([...block.matchAll(/^ {2}([\w-]+): (.+)$/gm)].map((m) => [m[1], m[2]]));
assert.ok(kopfzeilen['Content-Security-Policy']);

texte();
fehlerseite();
const server = await Promise.all([
  starte(8765, dateien('test/demo-shop')),
  starte(8766, (req, res) => {
    const seite = SONDERFAELLE[req.url];
    res.writeHead(seite ? 200 : 403, { 'content-type': TYPEN['.html'] });
    res.end(seite ?? huelle('<p>Zugriff verweigert</p>'));
  }),
  starte(8767, dateien('website', kopfzeilen)),
]);
try {
  const [ordner] = await Promise.all([demoShop(), sonderfaelle(), eigeneWebsite(), bedienung()]);
  console.log(`Alle Prüfungen bestanden. Beispielbericht: ${path.join(ordner, 'bericht.pdf')}`);
} finally {
  for (const s of server) s.close();
}
