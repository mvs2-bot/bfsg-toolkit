// Zeichnet den Laden mit website/laden.js und speichert ein Bild davon: Standbilder der Website, Deckblätter des Berichts.
// Vorher: python3 -m http.server 8790 -d website
// Aufruf: node modell/standbild.mjs <breit|hoch> <reparierte Teile, z. B. 1234 oder 0> <ziel.png> [Feinheit]
import { chromium } from 'playwright';
import fs from 'node:fs';

const [form, teile, ziel, feinheit = '1'] = process.argv.slice(2);
const [w, h] = form === 'breit' ? [1600, 900] : [900, 1350];
// Nur der Laden, ohne Überschrift, Text und Anhänger
const STIL = `.buehne{height:${h}px!important;width:${w}px!important;min-height:0!important;padding:0!important;display:block!important}
.modell{position:absolute!important;inset:0!important;width:${w}px!important;height:${h}px!important;margin:0!important;aspect-ratio:auto!important}
.platz{position:absolute!important;left:-40px!important;top:-40px!important;width:3px!important;height:6px!important;margin:0!important}
.buehne-text,.kopf{display:none!important}.anhaenger{left:10px!important}`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const seite = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(feinheit), reducedMotion: 'reduce' });
await seite.route('**/start.css', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()) + STIL }); });
await seite.goto('http://127.0.0.1:8790/');
await seite.waitForSelector('.buehne.gemalt', { timeout: 60000 });
for (const k of teile.replace('0', '')) {
  await seite.evaluate((n) => document.querySelector(`[data-k="${n}"]`).click(), k);
  await seite.waitForTimeout(1800);
}
const lampe = teile === '1234' ? [0.3, 0.3] : [form === 'breit' ? 0.24 : 0.4, form === 'breit' ? 0.36 : 0.3];
await seite.mouse.move(w * lampe[0], h * lampe[1]);
await seite.waitForTimeout(3000);
const bild = await seite.evaluate(() => document.querySelector('[data-bild]').toDataURL('image/png'));
fs.writeFileSync(ziel, Buffer.from(bild.split(',')[1], 'base64'));
await browser.close();
