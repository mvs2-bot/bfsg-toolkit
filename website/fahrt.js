// Aufgemalte Rampe: Beim Scrollen fährt die Kamera um die Ladentür. Die Einzelbilder kommen aus Blender.
// Ohne Skript oder mit reduzierter Bewegung bleiben die drei Standbilder mit Text stehen.
(function () {
  'use strict';
  const abschnitt = document.querySelector('[data-rampe]');
  const leinwand = document.querySelector('[data-fahrt]');
  if (!abschnitt || !leinwand || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (navigator.connection && navigator.connection.saveData) return;

  const ANZAHL = 54;
  const AB = [0, 11, 34]; // ab diesem Bild gilt der nächste Text
  const LADER = 6; // so viele Bilder werden gleichzeitig geladen
  const MITTE = 0.62; // hier liegt das Motiv im Bild
  const TUER = 0.46; // linke Kante der offenen Tür in den letzten Bildern
  const LEER = 0.34; // bis hier ist links nur Wand und Boden
  const WAND = '#0b5a43';
  const schmal = matchMedia('(max-width: 820px), (max-aspect-ratio: 11/10)');
  const schritte = [...abschnitt.querySelectorAll('.rampe-schritte li')];
  const x = leinwand.getContext('2d', { alpha: false });
  let bilder = [];
  let satz = '';
  let gezeichnet = -1;
  let stand = 0;
  let textRechts = 0;
  let laeuft = false;
  let nah = false;

  abschnitt.classList.add('faehrt');
  leinwand.hidden = false;
  x.fillStyle = WAND; // bis das erste Bild da ist
  x.fillRect(0, 0, leinwand.width, leinwand.height);

  // Die Bilder der Fahrt warten, bis der Laden oben fertig ist oder jemand scrollt
  const dran = new Promise((ok) => {
    addEventListener('laden-fertig', ok, { once: true });
    addEventListener('scroll', ok, { once: true, passive: true });
    setTimeout(ok, 8000);
  });

  // Am Anfang und am Ende steht die Kamera länger: Dort kommen zuletzt die schärferen Standbilder.
  let warten = 0;
  const scharf = (s) => {
    warten += 1;
    if (warten < LADER) return;
    [[0, 0], [ANZAHL - 1, 2]].forEach(([i, n]) => {
      const b = new Image();
      b.src = `bild/rampe/stand-${n}${s === 'klein' ? '-klein' : ''}.webp`;
      b.decode().then(() => { if (s === satz) { bilder[i] = b; gezeichnet = -1; start(); } }, () => {});
    });
  };

  // Grobe Reihenfolge zuerst (jedes achte Bild), dann die Lücken: So läuft die Fahrt schon vor dem letzten Bild.
  const ladeSatz = () => {
    const s = schmal.matches ? 'klein' : 'gross';
    if (s === satz) return;
    satz = s;
    gezeichnet = -1;
    warten = 0;
    bilder = new Array(ANZAHL);
    const folge = [];
    for (const schritt of [8, 4, 2, 1]) for (let i = 0; i < ANZAHL; i += schritt) if (!folge.includes(i)) folge.push(i);
    folge.splice(1, 0, ANZAHL - 1);
    const reihe = [...new Set(folge)];
    const eins = () => {
      const i = reihe.shift();
      if (s !== satz) return;
      if (i === undefined) { scharf(s); return; }
      const b = new Image();
      b.src = `bild/rampe/${s}-${String(i).padStart(2, '0')}.webp`;
      b.decode().then(() => { if (s === satz) { bilder[i] = b; gezeichnet = -1; start(); } }, () => {}).then(eins);
    };
    for (let k = 0; k < LADER; k++) eins();
  };

  const naechstes = (i) => {
    for (let d = 0; d < ANZAHL; d++) {
      if (bilder[i - d]) return i - d;
      if (bilder[i + d]) return i + d;
    }
    return -1;
  };
  const zeichne = (i) => {
    const b = bilder[i];
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(leinwand.clientWidth * dpr);
    const h = Math.round(leinwand.clientHeight * dpr);
    if (leinwand.width !== w || leinwand.height !== h) { leinwand.width = w; leinwand.height = h; }
    x.imageSmoothingQuality = 'high';
    const voll = Math.max(w / b.naturalWidth, h / b.naturalHeight);
    if (satz === 'gross') {
      const [bw, bh] = [b.naturalWidth * voll, b.naturalHeight * voll];
      const links = Math.min(0, Math.max(w - bw, w * 0.62 - bw * MITTE));
      // Am Ende geht die Tür auf und wird hell. Sie rückt dann so weit nach rechts, dass die weiße Überschrift frei steht:
      // erst mit dem Überstand des Bildes, der Rest kommt aus der leeren Wand links, die etwas breiter gezeichnet wird.
      const t = Math.max(0, Math.min(1, (i - 32) / 9));
      const noetig = Math.max(0, (textRechts + 28) * dpr - (links + bw * TUER)) * t * t * (3 - 2 * t);
      const vonLinks = Math.min(0, links + noetig);
      const dehnung = Math.max(0, links + noetig);
      const nw = b.naturalWidth * LEER;
      if (dehnung) {
        x.drawImage(b, nw, 0, b.naturalWidth - nw, b.naturalHeight, bw * LEER + dehnung, h - bh, bw * (1 - LEER), bh);
        x.drawImage(b, 0, 0, nw, b.naturalHeight, 0, h - bh, bw * LEER + dehnung + 1, bh);
      } else x.drawImage(b, vonLinks, h - bh, bw, bh);
      return;
    }
    // Handy: erst die ganze Rampe zeigen, dann näher heran. Oben läuft das Bild in die Wandfarbe aus.
    const passt = Math.min(voll, (w / b.naturalWidth) * 1.06);
    const nahe = Math.min(voll, (h * 0.68) / b.naturalHeight);
    const n = Math.max(0, Math.min(1, (i - 2) / 14));
    const f = passt + (Math.max(nahe, passt) - passt) * n * n * (3 - 2 * n);
    const [bw, bh] = [b.naturalWidth * f, b.naturalHeight * f];
    x.fillStyle = WAND;
    x.fillRect(0, 0, w, h);
    x.drawImage(b, Math.min(0, Math.max(w - bw, w / 2 - bw * MITTE)), h - bh, bw, bh);
    const auslauf = x.createLinearGradient(0, h - bh, 0, h - bh * 0.62);
    auslauf.addColorStop(0, WAND);
    auslauf.addColorStop(1, WAND + '00');
    x.fillStyle = auslauf;
    x.fillRect(0, h - bh - 1, w, bh * 0.4);
  };

  const ziel = () => {
    const r = abschnitt.getBoundingClientRect();
    const p = -r.top / (r.height - innerHeight);
    return Math.max(0, Math.min(1, (p - 0.05) / 0.87)) * (ANZAHL - 1);
  };
  const bild = () => {
    const z = ziel();
    stand += (z - stand) * 0.18;
    if (Math.abs(z - stand) < 0.05) stand = z;
    const i = naechstes(Math.round(stand));
    if (i >= 0 && i !== gezeichnet) { zeichne(i); gezeichnet = i; }
    const text = AB.filter((a) => stand >= a).length - 1;
    schritte.forEach((s, k) => s.classList.toggle('da', k === text));
    if (stand !== z && nah) requestAnimationFrame(bild);
    else laeuft = false;
  };
  const start = () => { if (!laeuft && nah) { laeuft = true; requestAnimationFrame(bild); } };

  new IntersectionObserver(([e]) => { nah = e.isIntersecting; if (nah) dran.then(() => { ladeSatz(); start(); }); }, { rootMargin: '120% 0px' }).observe(abschnitt);
  addEventListener('scroll', start, { passive: true });
  const messen = () => {
    const r = document.createRange();
    r.selectNodeContents(abschnitt.querySelector('h2'));
    textRechts = r.getBoundingClientRect().right;
  };
  document.fonts.ready.then(() => { messen(); gezeichnet = -1; start(); });
  new ResizeObserver(() => { messen(); if (satz) ladeSatz(); gezeichnet = -1; start(); }).observe(leinwand);
})();
