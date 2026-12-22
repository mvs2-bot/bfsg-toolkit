// Automatischer Barrierefreiheits-Scan (WCAG 2.1 AA) für die Seiten eines Kaufprozesses.
// Aufruf:  node src/scan.mjs <konfig.json>          (siehe vorlagen/shop-konfig.json)
//          node src/scan.mjs <url> [<url> ...]      (Schnelltest ohne Konfig)
// Ergebnis: ergebnisse/<slug>-<datum>/scan.json + Screenshots
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const TAB_SCHRITTE = 40;
const TAB_DRUECKE_MAX = 120; // Obergrenze, falls ein eingebetteter Rahmen sehr viele Felder hat

function ladeKonfig(args) {
  if (args.length === 1 && args[0].endsWith('.json')) {
    return JSON.parse(fs.readFileSync(args[0], 'utf8'));
  }
  if (args.length === 0) {
    console.error('Aufruf: node src/scan.mjs <konfig.json> | <url> [<url> ...]');
    process.exit(1);
  }
  return {
    kunde: new URL(args[0]).hostname,
    seiten: args.map((url, i) => ({ name: `Seite ${i + 1}`, url })),
  };
}

function slug(text) {
  const umlaute = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
  return text.toLowerCase().replace(/[äöüß]/g, (z) => umlaute[z]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'shop';
}

// Öffnet eine Seite. Fehlerseiten (403, 404, 500 …) gelten als nicht prüfbar, sonst würde statt des Shops die Fehlerseite bewertet.
async function oeffne(page, url) {
  const antwort = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
  if (antwort && antwort.status() >= 400) throw new Error(`Der Server antwortet mit HTTP ${antwort.status()}`);
}

// Häufige Beschriftungen von Cookie-Bannern und Länder-/Sprachdialogen. Ergänzbar per Konfig ("klicken").
const STANDARD_KLICKS = [
  'Alle akzeptieren', 'Alles akzeptieren', 'Akzeptieren', 'Alle Cookies akzeptieren', 'Ich stimme zu',
  'Zustimmen', 'Einverstanden', 'Accept all', 'Accept', 'Auswahl bestätigen', 'OK',
];

// Schließt Cookie-Banner und Dialoge, damit Scan und Tastaturtest die eigentliche Seite sehen.
async function schliesseOverlays(page, zusatz = []) {
  const geklickt = [];
  for (const text of [...zusatz, ...STANDARD_KLICKS]) {
    const knopf = page.getByRole('button', { name: text, exact: true }).first();
    if (await knopf.isVisible({ timeout: 300 }).catch(() => false)) {
      await knopf.click({ timeout: 3000 }).then(() => geklickt.push(text)).catch(() => {});
      await page.waitForTimeout(800);
    }
  }
  await page.keyboard.press('Escape');
  return geklickt;
}

const BEISPIELE_MAX = 5;

function axeErgebnis(axe) {
  const uebernehme = (v) => ({
    regel: v.id,
    auswirkung: v.impact,
    beschreibung: v.help,
    hilfeUrl: v.helpUrl,
    tags: v.tags,
    anzahl: v.nodes.length,
    beispiele: v.nodes.map((n) => ({ selektor: n.target.join(' '), html: n.html.slice(0, 300) })),
  });
  return {
    verstoesse: axe.violations.map(uebernehme),
    // Stellen, die axe nicht sicher bewerten kann (z. B. Text auf Bildern): gehören in die Prüfung von Hand.
    manuellZuPruefen: axe.incomplete.map(uebernehme),
    bestanden: axe.passes.length,
    axeVersion: axe.testEngine.version,
  };
}

// Läuft per Tab durch die Seite und prüft, ob der Fokus sichtbar ist (WCAG 2.4.7).
// Sichtbar heißt: Fokus-Stil unterscheidet sich vom Zustand ohne Fokus (Rahmen, Schatten, Farbe, Unterstreichung).
// Eingebettete Rahmen (iframe) werden durchlaufen, ihr Inhalt aber nicht bewertet: Das bleibt Prüfung von Hand.
async function pruefeTastatur(page) {
  const schritte = [];
  const rahmen = [];
  // Übergänge abschalten, sonst wird der Fokus-Stil mitten in der Animation gemessen.
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' }).catch(() => {});
  await page.evaluate(() => document.activeElement?.blur());
  for (let i = 0; i < TAB_DRUECKE_MAX && schritte.length < TAB_SCHRITTE; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      let el = document.activeElement;
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
      if (!el || el === document.body) return null;
      // Der Fokus steckt in einem Rahmen: weitertabben, bis er wieder herauskommt.
      if (el.tagName === 'IFRAME') {
        const neu = !el.dataset.bfsgTab;
        el.dataset.bfsgTab = '1';
        return { rahmen: true, neu, name: el.title || el.getAttribute('aria-label') || el.id || el.src.slice(0, 80) || 'ohne Titel' };
      }
      // Markierung erkennt, wann die Tab-Reihenfolge wieder von vorn beginnt.
      if (el.dataset.bfsgTab) return { wiederholt: true };
      el.dataset.bfsgTab = '1';
      const merkmale = (e) => {
        const s = getComputedStyle(e);
        return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.backgroundColor,
          s.borderColor, s.color, s.textDecorationLine].join('|');
      };
      const mitFokus = merkmale(el);
      el.blur();
      const ohneFokus = merkmale(el);
      el.focus({ preventScroll: true });
      const name = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('alt') || el.getAttribute('placeholder') || el.value || '')
        .trim().slice(0, 60);
      const selektor = el.id ? `#${el.id}` : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string'
        ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '')
        + (el.getAttribute('href') ? `[href="${el.getAttribute('href').slice(0, 60)}"]` : '');
      return { selektor, name, fokusSichtbar: mitFokus !== ohneFokus };
    });
    if (!info) continue;
    if (info.rahmen) {
      if (info.neu) rahmen.push(info.name);
      continue;
    }
    if (info.wiederholt) break;
    schritte.push(info);
  }
  return {
    erreichbareElemente: schritte.length,
    ohneSichtbarenFokus: schritte.filter((s) => !s.fokusSichtbar),
    rahmen,
  };
}

// Prüft Umbruch bei 320 px Breite (WCAG 1.4.10): kein seitliches Scrollen und kein am Rand abgeschnittener Inhalt.
// Abgeschnitten wird, wenn die Seite Überstehendes per overflow versteckt; dann gibt es keinen Scrollbalken, der es verrät.
async function pruefeReflow(handy, url, zusatzKlicks) {
  const page = await handy.newPage();
  try {
    await oeffne(page, url);
    await page.waitForTimeout(1000);
    await schliesseOverlays(page, zusatzKlicks);
    const messung = await page.evaluate(() => {
      const fenster = window.innerWidth;
      const ueberRand = (r) => r.width > 0 && r.height > 0 && r.left < fenster && r.right > fenster + 2;
      // Karussells und Tabellen in eigenen Scroll- oder Ausschnitt-Bereichen sind erlaubt.
      const imAusschnitt = (el) => {
        for (let e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
          if (getComputedStyle(e).overflowX !== 'visible') return true;
        }
        return false;
      };
      const textFlaechen = (el) => [...el.childNodes].filter((k) => k.nodeType === Node.TEXT_NODE && k.data.trim()).flatMap((k) => {
        const bereich = document.createRange();
        bereich.selectNodeContents(k);
        return [...bereich.getClientRects()];
      });
      const abgeschnitten = [];
      for (const el of document.body.querySelectorAll('*')) {
        if (el.closest('[aria-hidden="true"], svg, script, style')) continue;
        if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        const bedienbar = el.matches('a[href], button, input, select, textarea') && ueberRand(el.getBoundingClientRect()) && !imAusschnitt(el.parentElement);
        if (!bedienbar && !(textFlaechen(el).some(ueberRand) && !imAusschnitt(el))) continue;
        abgeschnitten.push((el.innerText || el.getAttribute('aria-label') || el.tagName.toLowerCase()).trim().slice(0, 60));
      }
      return { inhalt: document.documentElement.scrollWidth, fenster, abgeschnitten: [...new Set(abgeschnitten)].slice(0, 5) };
    });
    return { horizontalesScrollen: messung.inhalt > messung.fenster + 2, ...messung };
  } catch (err) {
    return { fehler: kurzfehler(err) };
  } finally {
    await page.close();
  }
}

const kurzfehler = (err) => String(err.message || err).split('\n')[0];

async function scanneSeite(ctx, handy, seite, nr, ordner, zusatzKlicks) {
  const page = await ctx.newPage();
  const ergebnis = { name: seite.name, url: seite.url };
  try {
    await oeffne(page, seite.url);
    await page.waitForTimeout(1500);
    ergebnis.geschlosseneDialoge = await schliesseOverlays(page, zusatzKlicks);
    Object.assign(ergebnis, axeErgebnis(await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()));
    // Frisch laden, damit der Tab-Test oben auf der Seite beginnt und nicht bei einem geschlossenen Dialog.
    await page.reload({ waitUntil: 'load', timeout: 45000 });
    await page.waitForTimeout(1500);
    ergebnis.tastatur = await pruefeTastatur(page);
    const datei = `${nr}-${slug(seite.name)}.png`;
    await page.screenshot({ path: path.join(ordner, datei) });
    ergebnis.screenshot = datei;
    ergebnis.reflow = await pruefeReflow(handy, seite.url, zusatzKlicks);
  } catch (err) {
    ergebnis.fehler = kurzfehler(err);
  } finally {
    await page.close();
  }
  return ergebnis;
}

// Erster Aufruf mit Cookie-Banner/Dialogen: Diese sind Teil des Shops und werden separat geprüft.
async function scanneEinstieg(ctx, url, ordner, zusatzKlicks) {
  const page = await ctx.newPage();
  const ergebnis = { name: 'Erster Aufruf (Cookie-Banner, Dialoge)', url, nurAxe: true };
  try {
    await oeffne(page, url);
    await page.waitForTimeout(2500);
    Object.assign(ergebnis, axeErgebnis(await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()));
    await page.screenshot({ path: path.join(ordner, 'erster-aufruf.png') });
    ergebnis.screenshot = 'erster-aufruf.png';
    ergebnis.geschlosseneDialoge = await schliesseOverlays(page, zusatzKlicks);
  } catch (err) {
    ergebnis.fehler = kurzfehler(err);
  } finally {
    await page.close();
  }
  return ergebnis;
}

const konfig = ladeKonfig(process.argv.slice(2));
const datum = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' }); // JJJJ-MM-TT
const ordner = path.join('ergebnisse', `${slug(konfig.kunde)}-${datum}`);
fs.mkdirSync(ordner, { recursive: true });

const zusatzKlicks = konfig.klicken ?? [];
const seiten = [];
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ locale: 'de-DE', viewport: { width: 1366, height: 900 } });
  console.log(`Erster Aufruf: ${konfig.seiten[0].url}`);
  seiten.push(await scanneEinstieg(ctx, konfig.seiten[0].url, ordner, zusatzKlicks));
  // Die Handy-Ansicht übernimmt die Zustimmung zum Cookie-Banner (Cookies und localStorage).
  const handy = await browser.newContext({ locale: 'de-DE', viewport: { width: 320, height: 800 }, storageState: await ctx.storageState() });
  for (const [i, seite] of konfig.seiten.entries()) {
    console.log(`Scanne ${seite.name}: ${seite.url}`);
    seiten.push(await scanneSeite(ctx, handy, seite, i + 1, ordner, zusatzKlicks));
  }
} finally {
  await browser.close();
}

// Beim ersten Aufruf nur behalten, was nicht auch auf der Startseite ohne Dialoge auftritt.
const [einstieg, start] = seiten;
for (const feld of ['verstoesse', 'manuellZuPruefen']) {
  if (!einstieg[feld] || !start[feld]) continue;
  const bekannt = new Set(start[feld].flatMap((v) => v.beispiele.map((b) => `${v.regel} ${b.selektor}`)));
  einstieg[feld] = einstieg[feld]
    .map((v) => ({ ...v, beispiele: v.beispiele.filter((b) => !bekannt.has(`${v.regel} ${b.selektor}`)) }))
    .map((v) => ({ ...v, anzahl: v.beispiele.length }))
    .filter((v) => v.anzahl > 0);
}
for (const seite of seiten) {
  for (const v of [...(seite.verstoesse ?? []), ...(seite.manuellZuPruefen ?? [])]) v.beispiele = v.beispiele.slice(0, BEISPIELE_MAX);
}

const axeVersion = seiten.find((s) => s.axeVersion)?.axeVersion ?? '';
const scan = { kunde: konfig.kunde, datum, werkzeug: `axe-core ${axeVersion} + eigene Tastatur-/Reflow-Prüfung`, seiten };
fs.writeFileSync(path.join(ordner, 'scan.json'), JSON.stringify(scan, null, 2));
console.log(`Fertig: ${path.join(ordner, 'scan.json')}`);
const fehler = seiten.filter((s) => s.fehler && !s.nurAxe);
for (const s of fehler) console.error(`Nicht prüfbar: ${s.name} (${s.fehler})`);
if (fehler.length === konfig.seiten.length) process.exitCode = 1;
