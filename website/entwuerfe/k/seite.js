// Entwurf „Laden im Licht“: Blender liefert Farbe, Normale, Tiefe, Regionen und Grundlicht, das bewegte Licht rechnet der Shader.
const $=s=>document.querySelector(s),B=$('[data-buehne]'),c=$('[data-bild]'),M=$('[data-modell]'),PL=$('[data-platz]'),S=$('[data-status]');
const gl=c.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true});
const ruhig=matchMedia('(prefers-reduced-motion:reduce)').matches,hoch=()=>matchMedia('(max-width:820px),(max-aspect-ratio:11/10)').matches;
const FARBEN={Ultramarin:'#1f33c8',Petrol:'#00616b',Himbeere:'#b0154a',Tanne:'#0b5a43'},SCHRIFTEN={Gasoek:['400','Gasoek',1],Dela:['400','Dela',1.02],Anybody:['900','Anybody',1]};
let farbe='Ultramarin',schrift='Gasoek';
const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0,1);}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2D;out vec4 o;
uniform sampler2D fA,gA,rA,fB,gB,rB,tH,tM;
uniform vec4 pA,pB,mr;uniform vec2 res,tan2,wz;uniform vec3 base,L;uniform float dpr,wr,nicht,hub,zeilen,licht;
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
  // Relief und Papier nur auf der Wand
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
  float att=1./(1.+dist*dist*.1),pl=nl*att*(1.-.88*occ)*(1.-.6*sT)*licht;
  vec3 V=normalize(-P),H=normalize(l+V);float sp=pow(max(dot(N,H),0.),30.)*att*(1.-occ)*(1.-sT);
  vec3 a0=mix(base,vec3(.96),ink);
  vec3 cm=a0*(mix(E*.92,max(E,.72)*1.25,ink)+pl*mix(2.7,.8,ink))+(base*.6+.12)*sp*.55*(1.-ink);
  vec3 warm=mix(vec3(1.),vec3(1.,.86,.66),smoothstep(.7,1.9,E));
  vec3 cb=al*(1.9*E/(1.+.9*E)*warm+pl*1.2*vec3(1.,.97,.92))+sp*.10;
  vec3 ck=al*(.55+E*.45+pl*.6);
  return cm*mono+cb*bem+ck*kleb;}
void main(){vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y),q=px/res,u=(px-mr.xy)/mr.zw;
  float w=0.,rand=0.;if(wr>0.){float d=length(px-wz)/dpr+ (ns(px/dpr*.02)-.5)*70.+(ns(px/dpr*.09)-.5)*16.;w=1.-smoothstep(wr-3.,wr,d);rand=(1.-smoothstep(0.,26.,abs(d-wr+13.)));}
  vec3 col=vec3(0);if(w<1.)col+=(1.-w)*seite(fA,gA,rA,pA,u,q,px);if(w>0.)col+=w*seite(fB,gB,rB,pB,u,q,px);
  col+=rand*w*.10*(u.x>.3?1.:0.);
  col=pow(clamp(col,0.,1.),vec3(1./2.2));col+=(ign(px+7.)-.5)/255.;o=vec4(col,1);}`;
const mk=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.log(gl.getShaderInfoLog(x));return x};
const P=gl.createProgram();gl.attachShader(P,mk(gl.VERTEX_SHADER,VS));gl.attachShader(P,mk(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(P,0,'p');gl.linkProgram(P);gl.useProgram(P);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
const ul={},U=n=>ul[n]??=gl.getUniformLocation(P,n);
const neu=q=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,q);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
const TAN={breit:[18/52,18/52*900/1600],hoch:[18/64*900/1350,18/64]};
const lade=async(url,noch=2)=>{try{const a=await fetch(url,noch<2?{cache:'reload'}:{});if(!a.ok)throw new Error(url+' '+a.status);return await createImageBitmap(await a.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'})}catch(e){if(!noch)throw e;await new Promise(r=>setTimeout(r,400));return lade(url,noch-1)}};
const saetze={};const satz=k=>{const id=(hoch()?'hoch-':'breit-')+(k||'0');return saetze[id]??=(async()=>{const bl=await Promise.all(['f','g','r'].map(x=>lade(`m/${id}-${x}.webp`)));
  const kl=document.createElement('canvas'),W=kl.width=160,H=kl.height=Math.round(160*bl[0].height/bl[0].width),x=kl.getContext('2d',{willReadFrequently:true});x.drawImage(bl[1],0,bl[0].height,bl[0].width,bl[0].height,0,0,W,H);
  return {t:bl.map(neu),tiefe:x.getImageData(0,0,W,H),W,H}})()};
let A,Bn,pA=[0,0,0,0],pB=[0,0,0,0],wz=[0,0],wr=0,nicht=1,hub=0,hubZiel=0,R=[0,0,1,1],dpr=1,tH,tM;
function mass(){const h=hoch();dpr=Math.min(devicePixelRatio||1,h?2:1.5)*guete;const b=B.getBoundingClientRect(),m=M.getBoundingClientRect();const W=Math.round(b.width*dpr),H=Math.round(b.height*dpr);if(c.width!==W||c.height!==H){c.width=W;c.height=H}gl.viewport(0,0,W,H);R=[(m.left-b.left)*dpr,(m.top-b.top)*dpr,m.width*dpr,m.height*dpr]}
function schreibe(){const p=PL.getBoundingClientRect(),b=B.getBoundingClientRect(),X=(p.left-b.left)*dpr,Y=(p.top-b.top)*dpr,W=p.width*dpr,H=p.height*dpr;const [g,f,lz]=SCHRIFTEN[schrift],Z=['Hier kommt','nicht','jeder rein.'];
  const k=document.createElement('canvas');k.width=c.width;k.height=c.height;const x=k.getContext('2d');const ft=s=>x.font=`${g} ${s}px ${f}`;ft(200);let s=200*Math.min(W/Math.max(...Z.map(t=>x.measureText(t).width)),H/(200*1.0*3));ft(s);const zh=s*1.0;hubZiel=zh;
  const rgb=['#f00','#0f0','#00f'];const mal=(cx,i)=>{cx.fillStyle=rgb[i];cx.fillText(Z[i],X,Y+s*.8+i*zh)};x.globalCompositeOperation='source-over';x.fillStyle='#000';x.fillRect(0,0,k.width,k.height);x.globalCompositeOperation='lighter';Z.forEach((_,i)=>mal(x,i));
  const b2=document.createElement('canvas');b2.width=k.width;b2.height=k.height;const y=b2.getContext('2d');y.fillStyle='#000';y.fillRect(0,0,b2.width,b2.height);y.globalCompositeOperation='lighter';const gr=s/dpr/100;for(const [bl,al] of [[1.4,.45],[3.4,.34],[7.5,.25]]){y.globalAlpha=al;y.filter=`blur(${Math.max(.6,bl*gr)*dpr}px)`;y.drawImage(k,0,0)}
  if(tH){gl.deleteTexture(tH);gl.deleteTexture(tM)}tH=neu(b2);tM=neu(k);zeilenH=18*gr}
let zeilenH=20;
let L=[0,0,-20],Ziel=[0,0,-20],mx=.2,my=.3;
// Das Licht schwebt vor der Fläche, auf die der Zeiger zeigt
function lichtort(qx,qy){const u=(qx*c.width-R[0])/R[2],v=(qy*c.height-R[1])/R[3],T=TAN[hoch()?'hoch':'breit'];let z=26;if(A){const X=Math.max(0,Math.min(A.W-1,Math.round(u*A.W))),Y=Math.max(0,Math.min(A.H-1,Math.round(v*A.H)));let mi=99,su=0,n=0;for(let j=-6;j<=6;j+=3)for(let i=-6;i<=6;i+=3){const a=Math.max(0,Math.min(A.W-1,X+i)),b=Math.max(0,Math.min(A.H-1,Y+j)),d=19+12*A.tiefe.data[(b*A.W+a)*4]/255;mi=Math.min(mi,d);su+=d;n++}z=(mi+su/n)/2}
  z-=1.75;return [(u-.5)*2*T[0]*z,(.5-v)*2*T[1]*z,-z]}
function zeichne(){if(!A||!tH)return;const T=TAN[hoch()?'hoch':'breit'],b=Bn||A;[...A.t,...b.t,tH,tM].forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)});['fA','gA','rA','fB','gB','rB','tH','tM'].forEach((n,i)=>gl.uniform1i(U(n),i));
  gl.uniform4f(U('pA'),...pA);gl.uniform4f(U('pB'),...pB);gl.uniform4f(U('mr'),...R);gl.uniform2f(U('res'),c.width,c.height);gl.uniform2f(U('tan2'),...T);gl.uniform2f(U('wz'),...wz);
  const h=FARBEN[farbe];gl.uniform3f(U('base'),...[1,3,5].map(i=>Math.pow(parseInt(h.slice(i,i+2),16)/255,2.2)));gl.uniform3f(U('L'),...L);gl.uniform1f(U('dpr'),dpr);gl.uniform1f(U('wr'),wr);gl.uniform1f(U('nicht'),nicht);gl.uniform1f(U('hub'),hub*hubZiel);gl.uniform1f(U('zeilen'),zeilenH);gl.uniform1f(U('licht'),1);gl.drawArrays(gl.TRIANGLES,0,3)}
// Langsame Geräte: Auflösung stufenweise senken statt ruckeln
let guete=1,alt=0,langsam=0;const takt=t=>{const d=t-alt;alt=t;if(d>34&&d<400)langsam++;else if(d<24)langsam=Math.max(0,langsam-1);if(langsam>14&&guete>.5){guete*=.75;langsam=0;mass();schreibe()}};
const anim=new Set();let lauft=false,scharf=false,rb;
const start=()=>{if(lauft)return;lauft=true;clearTimeout(rb);if(scharf){scharf=false;mass();schreibe()}requestAnimationFrame(bild)};
// Steht das Licht still, einmal in voller Auflösung zeichnen
const standbild=()=>{if(guete===1)return;rb=setTimeout(()=>{if(lauft)return;const g=guete;guete=1;mass();schreibe();zeichne();guete=g;scharf=true},180)};
function bild(t){let n=false;for(const a of [...anim]){if(a(t)===false)anim.delete(a);else n=true}Ziel=lichtort(mx,my);const d=Math.hypot(...L.map((v,i)=>v-Ziel[i]));L=L.map((v,i)=>v+(Ziel[i]-v)*(ruhig?1:.11));zeichne();takt(t);if(n||anim.size||d>.004)requestAnimationFrame(bild);else{lauft=false;standbild()}}
const tween=(ms,f,ende)=>{let t0;anim.add(t=>{t0??=t;const p=ruhig?1:Math.min(1,(t-t0)/ms);f(p);if(p===1){ende&&ende();return false}});start()};
B.addEventListener('pointermove',e=>{intro=false;const b=B.getBoundingClientRect();mx=(e.clientX-b.left)/b.width;my=(e.clientY-b.top)/b.height;start()});
let intro=true;const weich=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
addEventListener('scroll',()=>{if(hoch()){const p=scrollY/(B.offsetHeight-innerHeight*.3||1);mx=.5+.42*Math.sin(p*5+.6);my=.32+.5*Math.min(1,p);intro=false;start()}},{passive:true});
const TEXT={3:['Schild gestrichen.','Kontrast vorher 1,0 : 1, jetzt 5,0 : 1. Genau das prüfen wir bei jedem Text in Ihrem Shop.'],2:['Ausgepackt.','Im Onlineshop heißt das: Produktbilder bekommen Alternativtexte statt Dateinamen.'],1:['Klinke dran, Rampe davor.','Im Onlineshop heißt das: Jeder Knopf hat einen Namen und lässt sich mit der Tastatur bedienen.'],4:['Beschriftet.','Im Onlineshop heißt das: Jedes Feld im Checkout sagt, was hineingehört.']};
const an=new Set();let fertigWelle=null;const melde=(a,b)=>{S.textContent='';const s=document.createElement('strong');s.textContent=a;S.append(s,b)};
document.querySelectorAll('[data-k]').forEach(t=>t.addEventListener('click',async()=>{const k=t.dataset.k;if(an.has(k))return;an.add(k);t.classList.add('fort');melde(...TEXT[k]);const r=t.getBoundingClientRect(),b=B.getBoundingClientRect();const o=[(r.left+16-b.left)*dpr,(r.top+r.height/2-b.top)*dpr];
  const s=await satz(['1','2'].filter(x=>an.has(x)).join(''));if(fertigWelle)fertigWelle();Bn=s;pB=['1','2','3','4'].map(x=>an.has(x)?1:0);wz=o;const max=Math.hypot(c.width,c.height)/dpr;let gueltig=true;fertigWelle=()=>{gueltig=false;A=Bn;Bn=null;pA=[...pB];wr=0;fertigWelle=null};
  tween(2100,p=>{if(gueltig)wr=8+max*(p*.35+p*p*.65)},()=>{if(gueltig)fertigWelle()});
  if(an.size===4)setTimeout(()=>{$('[data-titel]').textContent='Hier kommt jeder rein.';c.setAttribute('aria-label','Derselbe Laden, jetzt in Farbe: lesbares Schild, Ware im Schaufenster, Rampe, Türgriff und beschriftete Klingeln.');melde('Jetzt stimmt der Satz.','Genau das machen wir mit Ihrem Shop: prüfen für 390\u00a0€, umbauen ab 1.500\u00a0€, zum Festpreis.');tween(900,p=>nicht=1-weich(p),()=>tween(800,p=>hub=weich(p)))},ruhig?0:2300);
  const n=[...document.querySelectorAll('[data-k]')].find(x=>!an.has(x.dataset.k));if(n&&document.activeElement===t)n.focus({preventScroll:true})}));
// Umschalter nur für den Entwurf
const knopf=(ort,namen,wert,setze,stil)=>namen.forEach(n=>{const b=document.createElement('button');b.type='button';b.title=n;b.setAttribute('aria-label',n);b.setAttribute('aria-pressed',n===wert());stil(b,n);b.onclick=()=>{setze(n);ort.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))};ort.append(b)});
knopf($('[data-farben]'),Object.keys(FARBEN),()=>farbe,n=>{farbe=n;document.documentElement.style.setProperty('--grund',FARBEN[n]);start();zeichne()},(b,n)=>b.style.setProperty('--c',FARBEN[n]));
knopf($('[data-schriften]'),Object.keys(SCHRIFTEN),()=>schrift,async n=>{const [g,f]=SCHRIFTEN[n];await document.fonts.load(`${g} 40px ${f}`,'Hier');schrift=n;schreibe();zeichne()},(b,n)=>{b.textContent='a';b.style.fontFamily=SCHRIFTEN[n][1];b.style.fontWeight=SCHRIFTEN[n][0]});
let fassung;async function auf(){const f=hoch();mass();if(f!==fassung){fassung=f;A=await satz(['1','2'].filter(x=>an.has(x)).join(''));mass()}schreibe();zeichne();start()}
(async()=>{await document.fonts.load('400 40px Gasoek','Hier');mx=ruhig?.3:-.05;my=ruhig?.3:.05;await auf();L=lichtort(mx,my);if(!ruhig)tween(3200,p=>{if(!intro)return;const e=weich(p);const h=hoch();mx=-.05+e*(h?.6:.42);my=.05+Math.sin(e*Math.PI)*.28+e*(h?.24:.3)});document.documentElement.dataset.fertig='1';for(const k of ['1','2','12'])await satz(k)})();
let rz;new ResizeObserver(()=>{clearTimeout(rz);rz=setTimeout(auf,60)}).observe(B);
