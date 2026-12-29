// Startbild: der Laden im Licht. Farbe, Normale, Tiefe, Bereiche und Grundlicht kommen fertig gerechnet aus Blender,
// das bewegte Licht rechnet der Shader je Bildpunkt. Erst ein Klick auf einen Anhänger bringt Farbe in den Laden.
// Ohne WebGL2 oder ohne Skript bleibt das Standbild mit der normalen Überschrift stehen.
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const buehne = $('[data-buehne]');
  const leinwand = $('[data-bild]');
  if (!buehne || !leinwand) return;
  const gl = leinwand.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
  if (!gl) return;

  const modell = $('[data-modell]');
  const platz = $('[data-platz]');
  const status = $('[data-status]');
  const titel = $('[data-titel]');
  const gruppe = $('[data-anhaenger]');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hochkant = matchMedia('(max-width: 820px), (max-aspect-ratio: 11/10)');
  const form = () => (hochkant.matches ? 'hoch' : 'breit');

  const WAND = [11, 90, 67].map((v) => Math.pow(v / 255, 2.2)); // Tannengrün, linear
  const TAN = { breit: [18 / 52, (18 / 52) * (900 / 1600)], hoch: [(18 / 64) * (900 / 1350), 18 / 64] }; // halber Öffnungswinkel der Blender-Kamera
  const ZEILEN = ['Hier kommt', 'nicht', 'jeder rein.'];

  const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
  const FS = `#version 300 es
precision highp float;precision highp sampler2D;out vec4 o;
uniform sampler2D fA,gA,rA,fB,gB,rB,tH,tM;
uniform vec4 pA,pB,mr;uniform vec2 res,tan2,wz;uniform vec3 base,L;uniform float dpr,wr,nicht,hub,zeilen;
const float Z0=19.,ZS=12.;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float faser(vec2 p){return ns(p*.9)*.5+ns(p*vec2(.18,.7))*.35+ns(p*vec2(.7,.16)+9.)*.35+ns(p*.05)*.5;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 lin(vec3 x){return pow(x,vec3(2.2));}
vec2 kl(vec2 u){return clamp(u,vec2(.0015),vec2(.9985));}
float tief(sampler2D g,vec2 u){u=kl(u);return Z0+ZS*texture(g,vec2(u.x*.5,.5+u.y*.5)).r;}
vec3 pos(vec2 u,float z){return vec3((u.x-.5)*2.*tan2.x*z,(.5-u.y)*2.*tan2.y*z,-z);}
vec2 proj(vec3 p){return vec2(p.x/(-p.z*2.*tan2.x)+.5,.5-p.y/(-p.z*2.*tan2.y));}
// Schrift im Relief: R obere Zeile, G „nicht“, B untere Zeile (rutscht nach, wenn „nicht“ verschwindet)
vec3 zl(sampler2D t,vec2 q){vec3 a=texture(t,q).rgb;float b=texture(t,q+vec2(0,hub/res.y)).b;return vec3(a.r,a.g*nicht,b);}
float hoehe(vec2 q){vec3 a=zl(tH,q);return a.r+a.g+a.b;}
vec3 seite(sampler2D F,sampler2D G,sampler2D R,vec4 pt,vec2 u,vec2 q,vec2 px){
  vec2 k=kl(u);vec3 al=lin(texture(F,k).rgb);
  vec2 n2=vec2(texture(G,vec2(k.x*.5,k.y*.5)).r,texture(G,vec2(.5+k.x*.5,k.y*.5)).r)*2.-1.;
  vec3 N=vec3(n2,sqrt(max(0.,1.-dot(n2,n2))));
  float E=texture(G,vec2(.5+k.x*.5,.5+k.y*.5)).r;E=E*E*3.;
  vec3 r1=texture(R,vec2(k.x*.5,k.y)).rgb,r2=texture(R,vec2(.5+k.x*.5,k.y)).rgb;
  float bem=clamp(dot(r1,pt.xyz)+r2.r*pt.w+r2.b,0.,1.),kleb=r2.g,leer=clamp(1.-r1.r-r1.g-r1.b-r2.r-r2.g-r2.b,0.,1.);
  float mono=clamp(1.-bem-kleb,0.,1.),z=tief(G,u);vec3 P=pos(u,z);
  // Relief und Papierfaser nur auf der Wand
  float ink=0.,wand=leer*smoothstep(.75,.95,N.z),sT=0.;
  if(wand>.01){vec2 e=1.4*dpr/res;vec2 g=vec2(hoehe(q+vec2(e.x,0))-hoehe(q-vec2(e.x,0)),hoehe(q+vec2(0,e.y))-hoehe(q-vec2(0,e.y)));
    float f0=faser(px/dpr);vec2 fg=vec2(faser(px/dpr+vec2(.8,0))-f0,faser(px/dpr+vec2(0,.8))-f0);
    N=normalize(N+vec3(-g.x,g.y,0)*6.5*wand+vec3(-fg.x,fg.y,0)*.2*wand);
    E*=clamp(1.+dot(vec2(-g.x,g.y),vec2(-.55,.8))*1.9*wand,.45,1.7);
    vec3 mk=zl(tM,q);ink=(mk.r+mk.b)*wand;
    vec2 lp=(mr.xy+proj(L)*mr.zw),d=normalize(lp-px+1e-3);float h0=hoehe(q);
    for(int i=1;i<=18;i++){float t=float(i)/18.;sT=max(sT,(hoehe(q+d*dpr*zeilen*t/res)-h0-t*.55)*1.15*(1.-t*.7));}sT=clamp(sT,0.,1.)*wand;}
  vec3 D=L-P;float dist=length(D);vec3 l=D/dist;float nl=max(dot(N,l),0.);
  // Schatten: vom Punkt zum Licht durch das Tiefenbild gehen
  float occ=0.,jit=ign(px);
  if(nl>0.)for(int i=0;i<26;i++){float t=(float(i)+jit)/26.;t=t*t*.96+.012;vec3 s=P+D*t;vec2 su=proj(s);if(su.x<0.||su.x>1.||su.y<0.||su.y>1.)continue;float dz=-s.z-tief(G,su);occ=max(occ,smoothstep(.13,.36,dz)*(1.-smoothstep(1.6,2.6,dz)));}
  float att=1./(1.+dist*dist*.1),pl=nl*att*(1.-.88*occ)*(1.-.6*sT);
  vec3 V=normalize(-P),H=normalize(l+V);float sp=pow(max(dot(N,H),0.),30.)*att*(1.-occ)*(1.-sT);
  vec3 a0=mix(base,vec3(.96),ink);
  vec3 cm=a0*(mix(E*1.02,max(E,.72)*1.25,ink)+pl*mix(2.7,.8,ink))+(base*.6+.10)*sp*.55*(1.-ink);
  // Leere Wand nie heller, als weißer Text darauf verträgt (4,5 : 1)
  float lu=dot(cm,vec3(.2126,.7152,.0722)),knie=.11;if(lu>knie)cm*=mix(1.,(knie+.055*(1.-exp(-(lu-knie)/.055)))/lu,leer*(1.-ink));
  vec3 warm=mix(vec3(1.),vec3(1.,.86,.66),smoothstep(.7,1.9,E));
  vec3 cb=al*(1.9*E/(1.+.9*E)*warm+pl*1.2*vec3(1.,.97,.92))+sp*.10;
  vec3 ck=al*(.55+E*.45+pl*.6);
  return cm*mono+cb*bem+ck*kleb;}
void main(){vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),q=px/res,u=(px-mr.xy)/mr.zw;
  float w=0.,rand=0.;if(wr>0.){float d=length(px-wz)/dpr+(ns(px/dpr*.02)-.5)*70.+(ns(px/dpr*.09)-.5)*16.;w=1.-smoothstep(wr-3.,wr,d);rand=(1.-smoothstep(0.,26.,abs(d-wr+13.)));}
  vec3 col=vec3(0);if(w<1.)col+=(1.-w)*seite(fA,gA,rA,pA,u,q,px);if(w>0.)col+=w*seite(fB,gB,rB,pB,u,q,px);
  col+=rand*w*.10*(u.x>.3?1.:0.);
  col=pow(clamp(col,0.,1.),vec3(1./2.2));col+=(ign(px+7.)-.5)/255.;o=vec4(col,1);}`;

  // --- WebGL vorbereiten
  const programm = gl.createProgram();
  for (const [art, text] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(art);
    gl.shaderSource(s, text);
    gl.compileShader(s);
    gl.attachShader(programm, s);
  }
  gl.bindAttribLocation(programm, 0, 'p');
  gl.linkProgram(programm);
  if (!gl.getProgramParameter(programm, gl.LINK_STATUS)) return;
  gl.useProgram(programm);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const orte = {};
  const U = (n) => (orte[n] ??= gl.getUniformLocation(programm, n));
  const textur = (quelle) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };

  // --- Bilder laden: je Zustand (0, 1, 2, 12) Farbe, Geometrie, Bereiche
  const lade = async (url, versuche = 2) => {
    try {
      const antwort = await fetch(url, versuche < 2 ? { cache: 'reload' } : {});
      if (!antwort.ok) throw new Error(url + ' ' + antwort.status);
      return await createImageBitmap(await antwort.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    } catch (e) {
      if (!versuche) throw e;
      await new Promise((r) => setTimeout(r, 400));
      return lade(url, versuche - 1);
    }
  };
  const saetze = {};
  const satz = (zustand) => {
    const name = form() + '-' + (zustand || '0');
    return (saetze[name] ??= (async () => {
      const bilder = await Promise.all(['f', 'g', 'r'].map((x) => lade(`bild/laden/${name}-${x}.webp`)));
      const [w, h] = [bilder[0].width, bilder[0].height];
      const k = document.createElement('canvas');
      k.width = 160;
      k.height = Math.round((160 * h) / w);
      const x = k.getContext('2d', { willReadFrequently: true });
      x.drawImage(bilder[1], 0, h, w, h, 0, 0, k.width, k.height); // Tiefe, klein, für den Ort des Lichts
      return { t: bilder.map(textur), tiefe: x.getImageData(0, 0, k.width, k.height).data, W: k.width, H: k.height };
    })());
  };

  // --- Zustand
  let jetzt, neu; // Bildsätze vor und nach der Farbwelle
  let gemaltJetzt = [0, 0, 0, 0];
  let gemaltNeu = [0, 0, 0, 0];
  let welle = [0, 0];
  let radius = 0;
  let nicht = 1; // 1 = „nicht“ steht als Relief da
  let hub = 0; // 0..1: untere Zeile rückt nach
  let zeilenhoehe = 0;
  let reliefBreite = 20;
  let rahmen = [0, 0, 1, 1];
  let dpr = 1;
  let texHoehe, texMaske;
  let guete = 1;

  const messe = () => {
    dpr = Math.min(devicePixelRatio || 1, hochkant.matches ? 2 : 1.5) * guete;
    const b = buehne.getBoundingClientRect();
    const m = modell.getBoundingClientRect();
    const w = Math.round(b.width * dpr);
    const h = Math.round(b.height * dpr);
    if (leinwand.width !== w || leinwand.height !== h) { leinwand.width = w; leinwand.height = h; }
    gl.viewport(0, 0, w, h);
    rahmen = [(m.left - b.left) * dpr, (m.top - b.top) * dpr, m.width * dpr, m.height * dpr];
  };

  // Überschrift in eine Textur schreiben: Maske (weiße Farbe) und weichgezeichnet als Höhe (Relief)
  const schreibe = () => {
    const p = platz.getBoundingClientRect();
    const b = buehne.getBoundingClientRect();
    const [X, Y, W, H] = [(p.left - b.left) * dpr, (p.top - b.top) * dpr, p.width * dpr, p.height * dpr];
    const maske = document.createElement('canvas');
    maske.width = leinwand.width;
    maske.height = leinwand.height;
    const x = maske.getContext('2d');
    const schrift = (g) => { x.font = `900 ${g}px Anybody`; };
    schrift(200);
    const g = 200 * Math.min(W / Math.max(...ZEILEN.map((t) => x.measureText(t).width)), H / 600);
    schrift(g);
    zeilenhoehe = g;
    x.fillStyle = '#000';
    x.fillRect(0, 0, maske.width, maske.height);
    x.globalCompositeOperation = 'lighter';
    ZEILEN.forEach((t, i) => { x.fillStyle = ['#f00', '#0f0', '#00f'][i]; x.fillText(t, X, Y + g * 0.8 + i * g); });
    const hoehe = document.createElement('canvas');
    hoehe.width = maske.width;
    hoehe.height = maske.height;
    const y = hoehe.getContext('2d');
    y.fillRect(0, 0, hoehe.width, hoehe.height);
    y.globalCompositeOperation = 'lighter';
    const s = g / dpr / 100;
    for (const [weite, anteil] of [[1.4, 0.45], [3.4, 0.34], [7.5, 0.25]]) {
      y.globalAlpha = anteil;
      y.filter = `blur(${Math.max(0.6, weite * s) * dpr}px)`;
      y.drawImage(maske, 0, 0);
    }
    if (texHoehe) { gl.deleteTexture(texHoehe); gl.deleteTexture(texMaske); }
    texHoehe = textur(hoehe);
    texMaske = textur(maske);
    reliefBreite = 18 * s;
  };

  // --- Licht: schwebt vor der Fläche, auf die der Zeiger zeigt
  let licht = [0, 0, -20];
  let zeiger = [0.2, 0.3];
  const lichtort = ([qx, qy]) => {
    const u = (qx * leinwand.width - rahmen[0]) / rahmen[2];
    const v = (qy * leinwand.height - rahmen[1]) / rahmen[3];
    const t = TAN[form()];
    let z = 26;
    if (jetzt) {
      const grenze = (w, max) => Math.max(0, Math.min(max - 1, w));
      const [X, Y] = [grenze(Math.round(u * jetzt.W), jetzt.W), grenze(Math.round(v * jetzt.H), jetzt.H)];
      let naechste = 99, summe = 0, n = 0;
      for (let j = -6; j <= 6; j += 3) for (let i = -6; i <= 6; i += 3) {
        const d = 19 + (12 * jetzt.tiefe[(grenze(Y + j, jetzt.H) * jetzt.W + grenze(X + i, jetzt.W)) * 4]) / 255;
        naechste = Math.min(naechste, d);
        summe += d;
        n++;
      }
      z = (naechste + summe / n) / 2;
    }
    z -= 1.75;
    return [(u - 0.5) * 2 * t[0] * z, (0.5 - v) * 2 * t[1] * z, -z];
  };

  const zeichne = () => {
    if (!jetzt || !texHoehe) return;
    const danach = neu || jetzt;
    [...jetzt.t, ...danach.t, texHoehe, texMaske].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    ['fA', 'gA', 'rA', 'fB', 'gB', 'rB', 'tH', 'tM'].forEach((n, i) => gl.uniform1i(U(n), i));
    gl.uniform4f(U('pA'), ...gemaltJetzt);
    gl.uniform4f(U('pB'), ...gemaltNeu);
    gl.uniform4f(U('mr'), ...rahmen);
    gl.uniform2f(U('res'), leinwand.width, leinwand.height);
    gl.uniform2f(U('tan2'), ...TAN[form()]);
    gl.uniform2f(U('wz'), ...welle);
    gl.uniform3f(U('base'), ...WAND);
    gl.uniform3f(U('L'), ...licht);
    gl.uniform1f(U('dpr'), dpr);
    gl.uniform1f(U('wr'), radius);
    gl.uniform1f(U('nicht'), nicht);
    gl.uniform1f(U('hub'), hub * zeilenhoehe);
    gl.uniform1f(U('zeilen'), reliefBreite);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  // --- Bildschleife: läuft nur, solange sich etwas bewegt und der Laden zu sehen ist
  const bewegungen = new Set();
  let laeuft = false;
  let sichtbar = true;
  let scharf = false;
  let ruheUhr;
  let letzte = 0;
  let langsam = 0;
  const neuZeichnen = () => { messe(); schreibe(); zeichne(); };
  const start = () => {
    if (laeuft || !sichtbar) return;
    laeuft = true;
    clearTimeout(ruheUhr);
    if (scharf) { scharf = false; neuZeichnen(); }
    requestAnimationFrame(bild);
  };
  const bild = (t) => {
    for (const b of [...bewegungen]) if (b(t) === false) bewegungen.delete(b);
    const ziel = lichtort(zeiger);
    const weg = Math.hypot(...licht.map((v, i) => v - ziel[i]));
    licht = licht.map((v, i) => v + (ziel[i] - v) * (ruhig ? 1 : 0.11));
    zeichne();
    // Langsame Geräte: Auflösung stufenweise senken statt ruckeln
    const dauer = t - letzte;
    letzte = t;
    if (dauer > 34 && dauer < 400) langsam++;
    else if (dauer < 24) langsam = Math.max(0, langsam - 1);
    if (langsam > 14 && guete > 0.5) { guete *= 0.75; langsam = 0; neuZeichnen(); }
    if ((bewegungen.size || weg > 0.004) && sichtbar) return requestAnimationFrame(bild);
    laeuft = false;
    // Steht alles still, einmal in voller Auflösung zeichnen
    if (guete < 1) ruheUhr = setTimeout(() => { if (laeuft) return; const g = guete; guete = 1; neuZeichnen(); guete = g; scharf = true; }, 180);
  };
  const bewege = (ms, schritt, ende) => {
    let anfang;
    bewegungen.add((t) => {
      anfang ??= t;
      const p = ruhig ? 1 : Math.min(1, (t - anfang) / ms);
      schritt(p);
      if (p < 1) return true;
      if (ende) ende();
      return false;
    });
    start();
  };
  const weich = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

  let vorfuehrung = true;
  buehne.addEventListener('pointermove', (e) => {
    vorfuehrung = false;
    const b = buehne.getBoundingClientRect();
    zeiger = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height];
    start();
  });
  // Auf dem Handy führt das Scrollen die Lampe
  addEventListener('scroll', () => {
    if (!hochkant.matches || !sichtbar) return;
    const p = scrollY / (buehne.offsetHeight - innerHeight * 0.3 || 1);
    zeiger = [0.5 + 0.42 * Math.sin(p * 5 + 0.6), 0.32 + 0.5 * Math.min(1, p)];
    vorfuehrung = false;
    start();
  }, { passive: true });

  // --- Anhänger: Farbe in den Laden bringen
  const TEXTE = {
    3: ['Schild gestrichen.', 'Kontrast vorher 1,0 : 1, jetzt 5,0 : 1. Genau das prüfen wir bei jedem Text in Ihrem Shop.'],
    2: ['Ausgepackt.', 'Im Onlineshop heißt das: Produktbilder bekommen Alternativtexte statt Dateinamen.'],
    1: ['Klinke dran, Rampe davor.', 'Im Onlineshop heißt das: Jeder Knopf hat einen Namen und lässt sich mit der Tastatur bedienen.'],
    4: ['Beschriftet.', 'Im Onlineshop heißt das: Jedes Feld im Checkout sagt, was hineingehört.']
  };
  const FERTIG = ['Jetzt stimmt der Satz.', 'Genau das machen wir mit Ihrem Shop: prüfen für 390\u00a0€, umsetzen ab 1.500\u00a0€, zum Festpreis.'];
  const melde = ([kopf, text]) => {
    const p = document.createElement('p');
    const s = document.createElement('strong');
    s.textContent = kopf;
    p.append(s, ' ' + text);
    status.replaceChildren(p);
  };
  const anhaenger = [...document.querySelectorAll('[data-k]')];
  const erledigt = new Set();
  const bildname = () => ['1', '2'].filter((k) => erledigt.has(k)).join('');
  const beschreibe = () => {
    leinwand.setAttribute('aria-label', erledigt.size === 4
      ? 'Derselbe Laden, jetzt in Farbe: lesbares Schild, Ware im Schaufenster, Rampe, Türgriff und beschriftete Klingeln.'
      : $('[data-ersatz] img').alt);
  };
  let welleFertig = null;
  anhaenger.forEach((a) => a.addEventListener('click', async () => {
    const k = a.dataset.k;
    if (erledigt.has(k)) return;
    erledigt.add(k);
    a.classList.add('fort');
    melde(TEXTE[k]);
    const r = a.getBoundingClientRect();
    const b = buehne.getBoundingClientRect();
    const von = [r.left + 16 - b.left, r.top + r.height / 2 - b.top];
    const naechster = anhaenger.find((x) => !erledigt.has(x.dataset.k));
    if (document.activeElement === a) (naechster || $('.buehne-text .knopf')).focus({ preventScroll: true });
    const s = await satz(bildname());
    if (welleFertig) welleFertig();
    neu = s;
    gemaltNeu = ['1', '2', '3', '4'].map((x) => (erledigt.has(x) ? 1 : 0));
    const max = Math.hypot(leinwand.width, leinwand.height) / dpr;
    let gueltig = true;
    welleFertig = () => { gueltig = false; jetzt = neu; neu = null; gemaltJetzt = [...gemaltNeu]; radius = 0; welleFertig = null; };
    bewege(2100, (p) => { if (gueltig) { welle = von.map((v) => v * dpr); radius = 8 + max * (p * 0.35 + p * p * 0.65); } }, () => { if (gueltig) welleFertig(); });
    if (erledigt.size === 4) setTimeout(() => {
      titel.textContent = 'Hier kommt jeder rein.';
      beschreibe();
      melde(FERTIG);
      bewege(900, (p) => { nicht = 1 - weich(p); }, () => bewege(800, (p) => { hub = weich(p); }));
    }, ruhig ? 0 : 2300);
  }));

  // --- Aufbau und Größenwechsel
  let fassung;
  const baueAuf = async () => {
    const f = form();
    messe();
    if (f !== fassung) {
      fassung = f;
      jetzt = await satz(bildname());
      messe();
    }
    schreibe();
    zeichne();
    start();
  };
  new IntersectionObserver(([e]) => { sichtbar = e.isIntersecting; if (sichtbar) start(); }).observe(buehne);
  (async () => {
    leinwand.hidden = false;
    leinwand.style.opacity = '0';
    try {
      await document.fonts.load('900 40px Anybody', ZEILEN.join(''));
      zeiger = ruhig ? [0.3, 0.3] : [-0.05, 0.05];
      await baueAuf();
    } catch (e) {
      leinwand.hidden = true; // Standbild bleibt
      return;
    }
    beschreibe();
    leinwand.style.opacity = '';
    buehne.classList.add('gemalt');
    $('[data-ersatz]').hidden = true;
    gruppe.hidden = false;
    $('[data-spielhinweis]').hidden = false;
    licht = lichtort(zeiger);
    if (!ruhig) bewege(3200, (p) => {
      if (!vorfuehrung) return;
      const e = weich(p);
      const h = hochkant.matches;
      zeiger = [-0.05 + e * (h ? 0.6 : 0.42), 0.05 + Math.sin(e * Math.PI) * 0.28 + e * (h ? 0.24 : 0.3)];
    });
    for (const k of ['1', '2', '12']) await satz(k).catch(() => {});
    dispatchEvent(new Event('laden-fertig'));
  })();
  let uhr;
  new ResizeObserver(() => { clearTimeout(uhr); uhr = setTimeout(baueAuf, 60); }).observe(buehne);
})();
