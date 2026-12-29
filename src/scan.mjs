// Automatischer Barrierefreiheits-Scan (WCAG 2.1 AA) für die Seiten eines Kaufprozesses.
// Aufruf:  node src/scan.mjs <konfig.json>          (siehe vorlagen/shop-konfig.json)
//          node src/scan.mjs <url> [<url> ...]      (Schnelltest ohne Konfig)
// Ergebnis: ergebnisse/<slug>-<datum>/scan.json + Screenshots und Beweisbilder
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
// Regeln ohne eigenes WCAG-Kriterium: stehen im Bericht als Empfehlung, nie als Verstoß.
const EMPFEHLUNGEN = ['heading-order', 'page-has-heading-one', 'landmark-one-main', 'empty-heading', 'image-redundant-alt', 'tabindex', 'skip-link'];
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
  const antwort = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  if (antwort && antwort.status() >= 400) throw new Error(`Der Server antwortet mit HTTP ${antwort.status()}`);
  await fertigGeladen(page);
}

// Manche Shops laden endlos nach (Werbung, Chat). Dann nach 20 Sekunden trotzdem prüfen.
const fertigGeladen = (page) => page.waitForLoadState('load', { timeout: 20000 }).catch(() => {});

// Einmal nach unten und zurück, damit auch nachladende Bilder und Abschnitte geprüft werden.
async function rolleDurch(page) {
  await page.evaluate(async () => {
    for (let i = 1; i <= 15 && i * innerHeight < document.documentElement.scrollHeight; i++) {
      scrollTo({ top: i * innerHeight, behavior: 'instant' });
      await new Promise((ok) => setTimeout(ok, 120));
    }
    scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForTimeout(200);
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

const pruefeMitAxe = (page) => new AxeBuilder({ page }).options({
  runOnly: { type: 'tag', values: WCAG_TAGS },
  rules: Object.fromEntries(EMPFEHLUNGEN.map((id) => [id, { enabled: true }])),
}).analyze();

const kriterien = (tags) => tags.map((t) => /^wcag(\d)(\d)(\d+)$/.exec(t)).filter(Boolean).map((m) => m.slice(1).join('.'));

// Farbpaare mit zu wenig Kontrast zusammenzählen: Oft steckt hinter hunderten Stellen dieselbe Farbe.
function farbpaare(nodes) {
  const paare = new Map();
  for (const n of nodes) {
    const d = n.any?.find((c) => c.id === 'color-contrast')?.data;
    if (!d?.fgColor || !d.bgColor || !d.contrastRatio) continue;
    const soll = parseFloat(d.expectedContrastRatio);
    const id = `${d.fgColor} ${d.bgColor} ${soll}`;
    const paar = paare.get(id) ?? { text: d.fgColor, grund: d.bgColor, ist: d.contrastRatio, soll, anzahl: 0 };
    paar.anzahl++;
    paare.set(id, paar);
  }
  return [...paare.values()];
}

function axeErgebnis(axe) {
  const uebernehme = (v) => ({
    regel: v.id,
    auswirkung: v.impact,
    beschreibung: v.help,
    hilfeUrl: v.helpUrl,
    tags: v.tags,
    anzahl: v.nodes.length,
    beispiele: v.nodes.map((n) => ({
      selektor: n.target.join(' '),
      html: n.html.slice(0, 300),
      ...(n.target.length > 1 || typeof n.target[0] !== 'string' ? { eingebettet: true } : {}),
    })),
    ...(v.id === 'color-contrast' ? { farben: farbpaare(v.nodes) } : {}),
  });
  const empfehlung = (v) => EMPFEHLUNGEN.includes(v.id);
  return {
    verstoesse: axe.violations.filter((v) => !empfehlung(v)).map(uebernehme),
    empfehlungen: axe.violations.filter(empfehlung).map(uebernehme),
    // Stellen, die axe nicht sicher bewerten kann (z. B. Text auf Bildern): gehören in die Prüfung von Hand.
    manuellZuPruefen: axe.incomplete.filter((v) => !empfehlung(v)).map(uebernehme),
    bestanden: axe.passes.length,
    wcagGeprueft: [...new Set([...axe.passes, ...axe.violations, ...axe.inapplicable].flatMap((v) => kriterien(v.tags)))].sort(),
    axeVersion: axe.testEngine.version,
  };
}

// Merkt sich Klick-Funktionen, die ein Skript an ein Element hängt. Muss vor den Skripten des Shops laufen.
function merkeKlicks() {
  const original = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (art, ...rest) {
    if (art === 'click' && this instanceof Element) this.__bfsgKlick = true;
    return original.call(this, art, ...rest);
  };
}

// Prüfungen, die axe nicht hat. Ergebnis im selben Format wie axeErgebnis.
async function eigenePruefungen(page) {
  const funde = await page.evaluate(() => {
    const sichtbar = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getBoundingClientRect().width > 0;
    const selektor = (el) => {
      const teile = [];
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        if (e.id && document.querySelectorAll(`#${CSS.escape(e.id)}`).length === 1) { teile.unshift(`#${CSS.escape(e.id)}`); break; }
        const geschwister = [...(e.parentElement?.children ?? [])].filter((g) => g.tagName === e.tagName);
        teile.unshift(e.tagName.toLowerCase() + (geschwister.length > 1 ? `:nth-of-type(${geschwister.indexOf(e) + 1})` : ''));
      }
      return teile.join(' > ');
    };
    const fund = (el) => ({ selektor: selektor(el), html: el.outerHTML.slice(0, 300) });
    const text = (el) => (el.getAttribute('aria-label') || el.innerText || '').trim().replace(/\s+/g, ' ');

    // Klickflächen, die man mit der Tastatur nicht erreicht (WCAG 2.1.1).
    const FOKUS = 'a[href], button, input, select, textarea, summary, iframe, label, audio[controls], video[controls], [tabindex], [contenteditable]';
    const bedienbar = new Set([...document.querySelectorAll('a[href], button, [tabindex]:not([tabindex^="-"])')].map((el) => text(el).toLowerCase()));
    const klickOhneTastatur = [];
    const klickUnklar = [];
    for (const el of document.body.querySelectorAll('*')) {
      const imHtml = el.hasAttribute('onclick');
      if (!imHtml && !el.__bfsgKlick && typeof el.onclick !== 'function') continue;
      if (el.closest(`${FOKUS}, [aria-hidden="true"], svg`) || el.querySelector(FOKUS) || !sichtbar(el)) continue;
      const name = text(el);
      if (!name || name.length > 80) continue; // leere Hintergründe und ganze Textblöcke sind keine Knöpfe
      if (!imHtml && getComputedStyle(el).cursor !== 'pointer') continue;
      // Steht derselbe Text auch auf einem erreichbaren Element, gibt es vermutlich einen zweiten Weg.
      (bedienbar.has(name.toLowerCase()) ? klickUnklar : klickOhneTastatur).push(fund(el));
    }

    // Übliche englische Bausteine aus Shop-Vorlagen, die auf einer deutschen Seite nur der Screenreader vorliest (WCAG 3.1.2).
    const ENGLISCH = new RegExp(`^(${[
      'skip to (main )?content', '(add|added) to (cart|wishlist|basket)', '(view|shopping|open|close|your) (cart|basket)', 'cart', 'search', 'close', 'loading',
      'go to (the )?home ?page', 'go to slide \\d+', '(open|close|toggle|main) (menu|navigation|search|sidebar|modal|dialog)',
      '(decrease|increase|item|product)? ?quantity.*', '(previous|next)( (slide|page|product|image))?', 'remove( item| product)?.*', 'product (link|image|gallery)',
      'scroll to top', 'back to top', '(show|hide) password', 'select (language|country|currency)', 'play video', 'zoom image',
    ].join('|')})$`, 'i');
    const DATEINAME = /\.(jpe?g|png|webp|gif|svg|avif)$|^(img|dsc|dscn|image|picture|photo|bild|foto|grafik|loader|placeholder|platzhalter|untitled)[\s_-]*\d*$/i;
    const englisch = [];
    if (document.documentElement.lang.toLowerCase().startsWith('de')) {
      for (const el of document.body.querySelectorAll('[aria-label], img[alt], a[href^="#"]')) {
        const name = (el.getAttribute('aria-label') ?? el.getAttribute('alt') ?? el.textContent).trim().replace(/\s+/g, ' ');
        const lang = el.closest('[lang]')?.lang.toLowerCase() ?? 'de';
        if (!ENGLISCH.test(name) || !lang.startsWith('de') || el.closest('[aria-hidden="true"]') || !el.checkVisibility()) continue;
        englisch.push({ ...fund(el), name });
      }
    }
    const alt = [...document.images].filter((el) => DATEINAME.test((el.getAttribute('alt') ?? '').trim()) && !el.closest('[aria-hidden="true"]') && sichtbar(el))
      .map((el) => ({ ...fund(el), name: el.alt.trim() }));
    const hash = (el) => (el.getAttribute('href') ?? '').startsWith('#');
    return {
      klickOhneTastatur, klickUnklar, englisch, alt,
      erklaerung: [...document.links].find((a) => /barrierefreiheit|accessibility statement/i.test(`${a.textContent} ${a.getAttribute('href')}`))?.href ?? null,
      sprunglink: [...document.links].slice(0, 5).some((a) => hash(a) && /inhalt|content|springen|skip/i.test(a.textContent)),
    };
  });
  const befund = (regel, auswirkung, sc, beispiele) => (beispiele.length ? [{ regel, auswirkung, tags: [`wcag${sc.replaceAll('.', '')}`], anzahl: beispiele.length, beispiele }] : []);
  return {
    verstoesse: [
      ...befund('klick-ohne-tastatur', 'critical', '2.1.1', funde.klickOhneTastatur),
      ...befund('englische-namen', 'moderate', '3.1.2', funde.englisch),
      ...befund('alt-ohne-aussage', 'moderate', '1.1.1', funde.alt),
    ],
    manuellZuPruefen: befund('klick-ohne-tastatur', 'critical', '2.1.1', funde.klickUnklar),
    erklaerung: funde.erklaerung,
    sprunglink: funde.sprunglink,
  };
}

// Schreibt einen Bildausschnitt in doppelter Auflösung, damit er im gedruckten Bericht scharf ist.
// Die Seite selbst bleibt bei einfacher Auflösung, sonst dauert der Scan bei 3D- und Bilderseiten ein Vielfaches.
async function ausschnitt(page, clip, datei) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const rollstand = await page.evaluate(() => ({ x: scrollX, y: scrollY }));
    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'jpeg', quality: 80, clip: { ...clip, x: clip.x + rollstand.x, y: clip.y + rollstand.y, scale: 2 },
    });
    fs.writeFileSync(datei, Buffer.from(data, 'base64'));
  } finally {
    await cdp.detach();
  }
}

// Fotografiert zu einem Befund die erste sichtbare Fundstelle, rot umrandet, als Beweisbild für den Bericht.
async function fotografiere(page, beispiele, ordner, datei) {
  for (const b of beispiele.slice(0, 8)) {
    if (b.eingebettet) continue;
    try {
      const da = await page.evaluate((selektor) => {
        const el = document.querySelector(selektor);
        if (!el || el === document.body || !document.body.contains(el) || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        return true;
      }, b.selektor);
      if (!da) continue;
      await page.waitForTimeout(150);
      const clip = await page.evaluate((selektor) => {
        const el = document.querySelector(selektor);
        let r = el.getBoundingClientRect();
        const breite = document.documentElement.clientWidth;
        // Textabsätze laufen oft über die ganze Breite: dann nur die Zeilen selbst umranden.
        if (r.width > 500 && el.textContent.trim()) {
          const bereich = document.createRange();
          bereich.selectNodeContents(el);
          const t = bereich.getBoundingClientRect();
          if (t.width > 0 && t.width < r.width) r = t;
        }
        if (r.width < 6 || r.height < 6 || r.height > 380 || r.left < -2 || r.top < 0 || r.left > breite - 6 || r.bottom > innerHeight) return null;
        const oben = document.elementFromPoint(Math.min(r.left + r.width / 2, breite - 2), r.top + r.height / 2);
        if (!oben || !(el.contains(oben) || oben.contains(el))) return null; // von etwas anderem verdeckt
        const rand = document.createElement('div');
        rand.id = 'bfsg-rand';
        Object.assign(rand.style, {
          position: 'fixed', left: `${r.left - 5}px`, top: `${r.top - 5}px`, width: `${r.width + 10}px`, height: `${r.height + 10}px`,
          boxSizing: 'border-box', border: '3px solid #cf2c15', zIndex: '2147483647', pointerEvents: 'none',
        });
        document.documentElement.append(rand);
        const width = Math.min(breite, 800, Math.max(400, r.width + 60));
        const height = Math.min(innerHeight, Math.max(150, r.height + 70));
        const klemme = (wert, max) => Math.max(0, Math.min(wert, max));
        return { x: klemme(r.width + 60 > width ? r.left - 20 : r.left + r.width / 2 - width / 2, breite - width), y: klemme(r.top + r.height / 2 - height / 2, innerHeight - height), width, height };
      }, b.selektor);
      if (!clip) continue;
      await ausschnitt(page, clip, path.join(ordner, datei));
      b.bild = datei;
      beispiele.splice(beispiele.indexOf(b), 1);
      beispiele.unshift(b);
      return;
    } catch { /* Fundstelle nicht darstellbar: nächste versuchen */ } finally {
      await page.evaluate(() => document.getElementById('bfsg-rand')?.remove()).catch(() => {});
    }
  }
}

async function fotografiereAlle(page, verstoesse, ordner, kennung) {
  for (const v of verstoesse) await fotografiere(page, v.beispiele, ordner, `${kennung}-${v.regel}.jpg`);
}

// Läuft per Tab durch die Seite und prüft, ob der Fokus sichtbar ist (WCAG 2.4.7).
// Sichtbar heißt: Fokus-Stil unterscheidet sich vom Zustand ohne Fokus (Rahmen, Schatten, Farbe, Unterstreichung).
// Eingebettete Rahmen (iframe) werden durchlaufen, ihr Inhalt aber nicht bewertet: Das bleibt Prüfung von Hand.
async function pruefeTastatur(page) {
  const schritte = [];
  const rahmen = [];
  let falle = null;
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
      const dasselbe = window.__bfsgLetztes === el;
      window.__bfsgLetztes = el;
      if (el.dataset.bfsgTab) return { wiederholt: true, dasselbe, html: el.outerHTML.slice(0, 300) };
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
    if (!info) {
      await page.evaluate(() => { window.__bfsgLetztes = null; });
      continue;
    }
    if (info.rahmen) {
      if (info.neu) rahmen.push(info.name);
      continue;
    }
    if (info.wiederholt) {
      // Bleibt der Fokus trotz Tab auf demselben Element, sitzt man dort fest (WCAG 2.1.2).
      if (info.dasselbe) falle = { selektor: schritte.at(-1)?.selektor ?? '', html: info.html };
      break;
    }
    schritte.push(info);
  }
  return {
    erreichbareElemente: schritte.length,
    ohneSichtbarenFokus: schritte.filter((s) => !s.fokusSichtbar),
    falle,
    rahmen,
  };
}

// Vergleicht Elemente über Ansichten hinweg: Klassen und Stile wechseln zwischen Handy und Desktop, der Rest bleibt.
const ohneStil = (html) => html.replace(/\s(class|style|width|height|data-[\w-]+)="[^"]*"/g, '');

// Prüft Umbruch bei 320 px Breite (WCAG 1.4.10): kein seitliches Scrollen und kein am Rand abgeschnittener Inhalt.
// Abgeschnitten wird, wenn die Seite Überstehendes per overflow versteckt; dann gibt es keinen Scrollbalken, der es verrät.
// Dazu läuft axe noch einmal: Menüs und Knöpfe, die es nur am Handy gibt, sieht der Desktop-Scan nicht.
async function pruefeHandy(handy, url, zusatzKlicks, desktop, ordner, kennung) {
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
    const reflow = { horizontalesScrollen: messung.inhalt > messung.fenster + 2, ...messung };
    if (reflow.horizontalesScrollen || messung.abgeschnitten.length) {
      reflow.bild = `${kennung}-reflow.jpg`;
      await ausschnitt(page, { x: 0, y: 0, width: 320, height: 480 }, path.join(ordner, reflow.bild));
    }
    const bekannt = new Set(desktop.flatMap((v) => v.beispiele.map((b) => `${v.regel} ${ohneStil(b.html)}`)));
    const nurHandy = axeErgebnis(await pruefeMitAxe(page)).verstoesse
      .map((v) => ({ ...v, beispiele: v.beispiele.filter((b) => !bekannt.has(`${v.regel} ${ohneStil(b.html)}`)).map((b) => ({ ...b, handy: true })) }))
      .filter((v) => v.beispiele.length > 0)
      .map(({ farben, ...v }) => ({ ...v, anzahl: v.beispiele.length }));
    await fotografiereAlle(page, nurHandy.filter((v) => !desktop.some((d) => d.regel === v.regel)), ordner, `${kennung}-handy`);
    return { reflow, nurHandy };
  } catch (err) {
    return { reflow: { fehler: kurzfehler(err) }, nurHandy: [] };
  } finally {
    await page.close();
  }
}

// Legt am Ende einer Produktseite einen Artikel in den Warenkorb ("dannKlicken" in der Konfig).
// Sonst sieht der Scan auf den folgenden Seiten nur einen leeren Warenkorb. Bestellt wird nie etwas.
async function klickeDanach(page, name) {
  const knopf = page.getByRole('button', { name }).or(page.getByRole('link', { name })).filter({ visible: true }).first();
  await knopf.click({ timeout: 5000 });
  await page.waitForTimeout(2500);
}

const kurzfehler = (err) => String(err.message || err).split('\n')[0];

async function scanneSeite(ctx, seite, nr, ordner, zusatzKlicks) {
  const page = await ctx.newPage();
  const ergebnis = { name: seite.name, url: seite.url };
  try {
    await oeffne(page, seite.url);
    await page.waitForTimeout(1500);
    ergebnis.geschlosseneDialoge = await schliesseOverlays(page, zusatzKlicks);
    await rolleDurch(page);
    const kennung = `${nr}-${slug(seite.name)}`;
    const axe = axeErgebnis(await pruefeMitAxe(page));
    const eigene = await eigenePruefungen(page);
    Object.assign(ergebnis, axe, {
      verstoesse: [...axe.verstoesse, ...eigene.verstoesse],
      manuellZuPruefen: [...axe.manuellZuPruefen, ...eigene.manuellZuPruefen],
      erklaerung: eigene.erklaerung,
      sprunglink: eigene.sprunglink,
    });
    await fotografiereAlle(page, ergebnis.verstoesse, ordner, kennung);
    // Frisch laden, damit der Tab-Test oben auf der Seite beginnt und nicht bei einem geschlossenen Dialog.
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
    await fertigGeladen(page);
    await page.waitForTimeout(1500);
    ergebnis.screenshot = `${kennung}.jpg`;
    await page.screenshot({ path: path.join(ordner, ergebnis.screenshot), type: 'jpeg', quality: 80 });
    ergebnis.tastatur = await pruefeTastatur(page);
    await fotografiere(page, ergebnis.tastatur.ohneSichtbarenFokus, ordner, `${kennung}-fokus.jpg`);
    // Die Handy-Ansicht übernimmt Zustimmung und Warenkorb (Cookies und localStorage).
    const handy = await ctx.browser().newContext({ locale: 'de-DE', viewport: { width: 320, height: 800 }, storageState: await ctx.storageState() });
    const { reflow, nurHandy } = await pruefeHandy(handy, seite.url, zusatzKlicks, ergebnis.verstoesse, ordner, kennung);
    await handy.close();
    ergebnis.reflow = reflow;
    for (const v of nurHandy) {
      const vorhanden = ergebnis.verstoesse.find((d) => d.regel === v.regel);
      if (!vorhanden) ergebnis.verstoesse.push(v);
      else {
        vorhanden.anzahl += v.anzahl;
        vorhanden.beispiele.push(...v.beispiele);
      }
    }
    if (seite.dannKlicken) {
      await klickeDanach(page, seite.dannKlicken).catch(() => console.error(`Nicht gefunden: „${seite.dannKlicken}“ auf ${seite.name}. Die folgenden Seiten werden ohne diesen Klick geprüft.`));
    }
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
    Object.assign(ergebnis, axeErgebnis(await pruefeMitAxe(page)), { empfehlungen: [] });
    ergebnis.screenshot = 'erster-aufruf.jpg';
    await page.screenshot({ path: path.join(ordner, ergebnis.screenshot), type: 'jpeg', quality: 80 });
    await fotografiereAlle(page, ergebnis.verstoesse, ordner, 'erster-aufruf');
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
const browserVersion = browser.version();
try {
  const ctx = await browser.newContext({ locale: 'de-DE', viewport: { width: 1366, height: 900 } });
  await ctx.addInitScript(merkeKlicks);
  console.log(`Erster Aufruf: ${konfig.seiten[0].url}`);
  seiten.push(await scanneEinstieg(ctx, konfig.seiten[0].url, ordner, zusatzKlicks));
  for (const [i, seite] of konfig.seiten.entries()) {
    console.log(`Scanne ${seite.name}: ${seite.url}`);
    seiten.push(await scanneSeite(ctx, seite, i + 1, ordner, zusatzKlicks));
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
    // Die Farbpaare zählen alle Stellen des ersten Aufrufs, also auch die der Startseite: hier weglassen.
    .map(({ farben, ...v }) => ({ ...v, anzahl: v.beispiele.length }))
    .filter((v) => v.anzahl > 0);
}
for (const seite of seiten) {
  for (const v of [...(seite.verstoesse ?? []), ...(seite.manuellZuPruefen ?? []), ...(seite.empfehlungen ?? [])]) v.beispiele = v.beispiele.slice(0, BEISPIELE_MAX);
}

const axeVersion = seiten.find((s) => s.axeVersion)?.axeVersion ?? '';
const scan = {
  kunde: konfig.kunde,
  ...(konfig.pruefer ? { pruefer: konfig.pruefer } : {}),
  datum,
  werkzeug: `axe-core ${axeVersion}, eigene Prüfungen für Tastatur, Umbruch und Vorlesetexte`,
  browser: `Chromium ${browserVersion.split('.')[0]}, Desktop 1366 × 900 und Handy 320 × 800 Pixel`,
  seiten,
};
fs.writeFileSync(path.join(ordner, 'scan.json'), JSON.stringify(scan, null, 2));
console.log(`Fertig: ${path.join(ordner, 'scan.json')}`);
const fehler = seiten.filter((s) => s.fehler && !s.nurAxe);
for (const s of fehler) console.error(`Nicht prüfbar: ${s.name} (${s.fehler})`);
if (fehler.length === konfig.seiten.length) process.exitCode = 1;
