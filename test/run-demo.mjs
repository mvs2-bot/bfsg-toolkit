// Prüft Scanner und Bericht gegen feste Erwartungen:
// Einzelne Teile: node test/run-demo.mjs demo | sonderfaelle | website | bedienung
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
  fs.writeFileSync(konfig, JSON.stringify({ kunde, seiten: seiten.map(([name, url, dannKlicken]) => ({ name, url, dannKlicken })) }));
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
  '/klick': huelle('<div class="k" id="a">Merken</div><div class="k" id="b">Kaufen</div><button>Kaufen</button><div id="c">Zähler</div><script>for (const id of ["a","b","c"]) document.getElementById(id).addEventListener("click", () => {})</script>', '.k{cursor:pointer}'),
  '/texte': huelle('<button aria-label="add to cart">Kauf</button> <button aria-label="In den Warenkorb">In den Warenkorb</button> <span lang="en"><a href="#x" aria-label="Search">Search</a></span><img src="x.png" width="20" height="20" alt="IMG_1234.jpg"><img src="x.png" width="20" height="20" alt="Rotes Kleid">'),
  '/falle': huelle('<button>eins</button><input aria-label="Suche" onkeydown="if(event.key===\'Tab\')event.preventDefault()"><button>zwei</button>'),
  '/nurhandy': huelle('<button class="m"><svg width="20" height="20"><rect width="20" height="20"/></svg></button><button class="d">Menü</button>', '.m{display:none}@media(max-width:600px){.m{display:block}.d{display:none}}'),
  '/farben': huelle('<p style="color:#ee7d00">Preis</p><p style="background:#ee7d00;color:#fff">Zur Kasse</p>'),
  '/kauf': huelle('<button onclick="localStorage.korb=1">In den Warenkorb</button>'),
  '/korb': huelle('<p id="k">Ihr Warenkorb ist leer</p><script>if(localStorage.korb)k.innerHTML="<input type=number value=1>"</script>'),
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
  // Inhaltsverzeichnis: jedes Kapitel hat eine Seitenzahl, aufsteigend ab Blatt 2.
  const blaetter = [...fs.readFileSync(path.join(ordner, 'bericht.html'), 'utf8').matchAll(/data-blatt="\w+">(\d+)</g)].map((m) => Number(m[1]));
  assert.equal(blaetter.length, 6);
  assert.equal(blaetter[0], 2);
  assert.ok(blaetter.every((n, i) => i === 0 || n > blaetter[i - 1]), `Seitenzahlen: ${blaetter}`);
  const pdf = fs.readFileSync(path.join(ordner, 'bericht.pdf'), 'latin1');
  assert.match(pdf, /\/Marked true/);
  assert.match(pdf, /\/Lang \(de\)/);
}

// Hoch, mittel, niedrig, betroffene Stellen, offene Handprüfungen
const DEMO_ZAHLEN = ['13', '6', '0', '27', '0'];

async function demoShop() {
  const b = 'http://localhost:8765';
  const { ordner, html, ampel, seite } = await pruefe('Demo-Shop', [['Startseite', `${b}/index.html`], ['Produktseite', `${b}/produkt.html`], ['Checkout', `${b}/checkout.html`]], { manuell: JSON.parse(fs.readFileSync('test/demo-shop/manuell.json', 'utf8')) });
  assert.deepEqual(regeln(seite('Startseite')), ['button-name', 'color-contrast', 'document-title', 'html-has-lang', 'image-alt', 'link-name', 'meta-viewport']);
  assert.deepEqual(regeln(seite('Produktseite')), ['color-contrast', 'klick-ohne-tastatur', 'select-name']);
  assert.deepEqual(regeln(seite('Checkout')), ['autocomplete-valid', 'color-contrast', 'frame-title', 'image-alt', 'label']);
  assert.deepEqual(['Startseite', 'Produktseite', 'Checkout'].map((n) => seite(n).tastatur.ohneSichtbarenFokus.length), [3, 1, 4]);
  assert.equal(seite('Startseite').reflow.horizontalesScrollen, true);
  assert.equal(seite('Checkout').reflow.horizontalesScrollen, false);
  assert.equal(ampel, 'rot');
  assert.match(html, /3 Seiten des Kaufprozesses/);
  assert.deepEqual([...html.matchAll(/<div><dt>[^<]+<\/dt><dd>([\d.]+)<\/dd>/g)].map((m) => m[1]), DEMO_ZAHLEN);
  // Der Auszug auf der Startseite zeigt dieselben Zahlen.
  const auszug = /Auszug aus dem Beispielbericht[\s\S]*?<\/figure>/.exec(fs.readFileSync('website/index.html', 'utf8'))[0];
  assert.deepEqual([...auszug.matchAll(/<dd>(\d+)<\/dd>/g)].map((m) => m[1]), DEMO_ZAHLEN.filter((_, i) => i < 2 || i === 3), 'website/index.html: Auszug');
  for (const datei of ['1-startseite-image-alt.jpg', '1-startseite-reflow.jpg', '3-checkout-label.jpg']) assert.ok(fs.existsSync(path.join(ordner, datei)), `Beweisbild ${datei}`);
  await berichtPruefen(ordner);
  return ordner;
}

async function sonderfaelle() {
  const b = 'http://127.0.0.1:8766';
  const [faelle, neu, gesperrt, tot, mangel, mittel, sauber, banner, korb] = await Promise.all([
    pruefe('test-faelle', ['ok', 'rahmen', 'dauerrahmen', 'uebergang', 'abgeschnitten', 'karussell'].map((n) => [n, `${b}/${n}`])),
    pruefe('test-neu', ['klick', 'texte', 'falle', 'nurhandy', 'farben'].map((n) => [n, `${b}/${n}`])),
    pruefe('test-gesperrt', [['Start', `${b}/ok`], ['Warenkorb', `${b}/gesperrt`]]),
    pruefe('test-tot', [['Start', `${b}/gesperrt`]], { code: 1 }),
    pruefe('test-mangel', [['Start', `${b}/ok`]], { manuell: { M01: { status: 'mangel', notiz: 'Kauf per Tastatur unmöglich' } } }),
    pruefe('test-mittel', [['Start', `${b}/ok`]], { manuell: { M16: { status: 'mangel', prio: 'Mittel' } } }),
    pruefe('test-sauber', [['Start', `${b}/ok`]]),
    pruefe('test-banner', [['Start', `${b}/banner`]]),
    pruefe('test-korb', [['Produkt', `${b}/kauf`, 'In den Warenkorb'], ['Warenkorb', `${b}/korb`]]),
  ]);
  assert.deepEqual([gesperrt.ampel, tot.ampel, mangel.ampel, mittel.ampel, sauber.ampel], ['grau', 'grau', 'rot', 'gelb', 'gruen']);
  assert.match(tot.html, /HTTP 403/);
  const fund = (seite, regel) => neu.seite(seite).verstoesse.find((v) => v.regel === regel)?.beispiele.map((x) => x.name ?? x.selektor);
  assert.deepEqual(fund('klick', 'klick-ohne-tastatur'), ['#a'], 'zweiter Weg und Zähler ohne Mauszeiger sind kein Befund');
  assert.deepEqual(fund('texte', 'englische-namen'), ['add to cart']);
  assert.deepEqual(fund('texte', 'alt-ohne-aussage'), ['IMG_1234.jpg']);
  assert.match(neu.seite('falle').tastatur.falle.html, /aria-label="Suche"/);
  assert.equal(neu.seite('klick').tastatur.falle, null, 'ein einzelnes Element ist keine Falle');
  assert.deepEqual(neu.seite('nurhandy').verstoesse.map((v) => [v.regel, v.beispiele[0].handy]), [['button-name', true]]);
  assert.match(neu.html, /Text #b55f00/);
  assert.match(neu.html, /Fläche #b55f00/);
  const tastatur = faelle.seite('rahmen').tastatur;
  assert.equal(tastatur.erreichbareElemente, 3, 'nach dem Rahmen weitertabben');
  assert.deepEqual(tastatur.ohneSichtbarenFokus.map((f) => f.name), ['zwei', 'drei']);
  assert.deepEqual(tastatur.rahmen, ['Zahlung']);
  assert.equal(faelle.seite('dauerrahmen').tastatur.ohneSichtbarenFokus.length, 1, 'dauerhafter Rahmen ist kein Fokus');
  assert.equal(faelle.seite('uebergang').tastatur.ohneSichtbarenFokus.length, 0, 'Fokus-Stil mit Übergang erkennen');
  assert.equal(faelle.seite('abgeschnitten').reflow.abgeschnitten.length, 1);
  assert.equal(faelle.seite('karussell').reflow.abgeschnitten.length, 0);
  assert.deepEqual(regeln(korb.seite('Warenkorb')), ['label'], 'Warenkorb wird gefüllt geprüft');
  assert.equal(korb.seite('Warenkorb').verstoesse[0].anzahl, 1, 'am Handy dasselbe Feld nicht doppelt zählen');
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
    await p.goto('http://127.0.0.1:8768/index.html');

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
  // Die Startseite rechnet 3D und braucht so lang wie alle anderen zusammen: getrennt und gleichzeitig prüfen.
  const [start, rest] = await Promise.all([['test-website-start', namen.slice(0, 1)], ['test-website', namen.slice(1)]]
    .map(([kunde, teil]) => pruefe(kunde, teil.map((n) => [n, `${b}/${n}.html`]))));
  for (const n of namen) {
    const s = (n === 'index' ? start : rest).seite(n);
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

// Jeder Teil startet nur die Server, die er braucht: So lassen sich Teile auch gleichzeitig als eigene Prozesse starten.
const shop = () => starte(8765, dateien('test/demo-shop'));
const faelle = () => starte(8766, (req, res) => {
  const seite = SONDERFAELLE[req.url];
  res.writeHead(seite ? 200 : 403, { 'content-type': TYPEN['.html'] });
  res.end(seite ?? huelle('<p>Zugriff verweigert</p>'));
});
const website = (port) => () => starte(port, dateien('website', kopfzeilen));
const TEILE = {
  demo: [shop, demoShop],
  sonderfaelle: [faelle, sonderfaelle],
  website: [website(8767), eigeneWebsite],
  bedienung: [website(8768), bedienung],
};
const auswahl = process.argv.slice(2);
for (const name of auswahl) assert.ok(TEILE[name], `Unbekannter Teil: ${name}`);

texte();
fehlerseite();
const server = [];
try {
  const ergebnisse = await Promise.all(Object.entries(TEILE).filter(([name]) => !auswahl.length || auswahl.includes(name)).map(async ([, [start, teil]]) => {
    server.push(await start());
    return teil();
  }));
  const ordner = ergebnisse.find(Boolean);
  console.log(`Prüfungen bestanden: ${auswahl.join(', ') || 'alle'}.${ordner ? ` Beispielbericht: ${path.join(ordner, 'bericht.pdf')}` : ''}`);
} finally {
  for (const s of server) s.close();
}
