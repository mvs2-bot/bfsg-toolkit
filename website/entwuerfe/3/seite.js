const c=document.querySelector('[data-blatt]'),gl=c.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true});
const VS=`#version 300 es
in vec2 p;out vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0,1);}`;
const FS=`#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D h,m;uniform vec2 r,l;uniform float ink,dpr,tief;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float faser(vec2 p){return n(p*.9)*.5+n(p*vec2(.18,.7))*.35+n(p*vec2(.7,.16)+9.)*.35+n(p*.05)*.5;}
float H(vec2 q){return texture(h,q).r;}
void main(){vec2 px=1./r,q=vec2(u.x,1.-u.y);float e=1.3;
 vec2 g=vec2(H(q+vec2(e*px.x,0))-H(q-vec2(e*px.x,0)),H(q+vec2(0,e*px.y))-H(q-vec2(0,e*px.y)));
 vec2 fp=q*r/dpr;float f0=faser(fp);vec2 fg=vec2(faser(fp+vec2(.8,0))-f0,faser(fp+vec2(0,.8))-f0);
 vec3 N=normalize(vec3(-g*13.*dpr/1.-fg*.28,1.));
 vec2 d=(l-q)*r/min(r.x,r.y);float dist=length(d);vec3 L=normalize(vec3(d,.30));
 float diff=max(dot(N,L),0.);float att=1./(1.+dist*dist*1.55);
 // weicher Schatten: zum Licht hin abtasten
 float sh=0.,h0=H(q);for(int i=1;i<=20;i++){float t=float(i)/20.;vec2 s=q+normalize(d*vec2(r.y/r.x,1.)*vec2(1.)+1e-5)*vec2(r.y/r.x*r.x/r.y,1.)*px*dpr*tief*t;sh=max(sh,(H(s)-h0-t*.55)*1.15*(1.-t*.7));}
 sh=clamp(sh,0.,1.);
 float lichtw=(.16+1.75*diff*att*(1.-.6*sh)/.62);
 vec3 blau=vec3(.0137,.0331,.578);vec3 tinte=vec3(.98);float mk=texture(m,q).r*ink;vec3 al=mix(blau,tinte,mk);
 vec3 V=vec3(0,0,1),Hh=normalize(L+V);float sp=pow(max(dot(N,Hh),0.),26.)*.16*att*(1.-sh);
 vec3 col=al*mix(lichtw,1.02,ink*.75)+vec3(.35,.45,1.)*sp;
 col=pow(clamp(col,0.,1.),vec3(1./2.2));o=vec4(col,1.);}`;
const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))console.log(gl.getShaderInfoLog(x));return x};
const P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,VS));gl.attachShader(P,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(P);gl.useProgram(P);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(P,0,'p');gl.vertexAttribPointer(gl.getAttribLocation(P,'p'),2,gl.FLOAT,false,0,0);
const U=n=>gl.getUniformLocation(P,n),tex=(i)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
tex(0);tex(1);gl.uniform1i(U('h'),0);gl.uniform1i(U('m'),1);
const BR={k:[1,3],'ö':[2,4,6],n:[1,3,4,5],e:[1,5],s:[2,3,4],i:[2,4],d:[1,4,5],a:[1],l:[1,2,3],'?':[2,6]};
const hoch0=()=>c.clientWidth<760;function baue(){const dpr=Math.min(devicePixelRatio||1,2),W=c.clientWidth,H=c.clientHeight;c.width=W*dpr;c.height=H*dpr;gl.viewport(0,0,c.width,c.height);
 const mach=()=>{const k=document.createElement('canvas');k.width=c.width;k.height=c.height;const x=k.getContext('2d');x.scale(dpr,dpr);return [k,x]};
 const [t,x]=mach();x.fillStyle='#000';x.fillRect(0,0,W,H);x.fillStyle='#fff';const hoch=W<760,z=hoch?['Können','Sie das','lesen?']:['Können Sie','das lesen?'],rand=hoch?16:44;
 let f=400;x.font=f+'px Gasoek';const w=Math.max(...z.map(s=>x.measureText(s).width));f=Math.min(f*(W-2*rand)/w,(H-(hoch?400:330))/z.length/.86);x.font=f+'px Gasoek';x.textBaseline='alphabetic';const y0=hoch?86:96;
 z.forEach((s,i)=>x.fillText(s,rand,y0+f*(.82+i*.9)));
 const [m,mx]=mach();mx.setTransform(1,0,0,1,0,0);mx.drawImage(t,0,0);
 // Punktschrift (Basisschrift) darunter
 const by=y0+f*(.82+(z.length-1)*.9)+f*.2,txt='können sie das lesen?',g=hoch?Math.min(8.2,(W-2*rand)/(11*2.45)):Math.min(12,(W-2*rand)/(txt.length*2.45)*.8);let cx=rand+g*.5,cy=by+g;
 for(const wrt of (hoch?['können sie','das lesen?']:[txt])){let px=cx;for(const ch of wrt){for(const d of BR[ch]||[]){const X=px+(d>3?g*.98:0),Y=cy+((d-1)%3)*g*.98;const gr=x.createRadialGradient(X,Y,0,X,Y,g*.36);gr.addColorStop(0,'#fff');gr.addColorStop(.6,'#bbb');gr.addColorStop(1,'#000');x.globalCompositeOperation='lighter';x.fillStyle=gr;x.beginPath();x.arc(X,Y,g*.36,0,7);x.fill()}px+=g*2.45}cy+=g*4}
 const [b,bx]=mach();bx.setTransform(1,0,0,1,0,0);bx.fillStyle='#000';bx.fillRect(0,0,b.width,b.height);for(const [bl,al] of (hoch0()?[[1,.5],[2.4,.34],[4.5,.2]]:[[1.6,.45],[4,.34],[9,.25]])){bx.globalCompositeOperation='lighter';bx.globalAlpha=al;bx.filter=`blur(${bl*dpr}px)`;bx.drawImage(t,0,0)}
 for(const [i,k] of [[0,b],[1,m]]){gl.activeTexture(gl.TEXTURE0+i);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,k)}
 gl.uniform2f(U('r'),c.width,c.height);gl.uniform1f(U('dpr'),dpr);gl.uniform1f(U('tief'),hoch0()?16:26);zeichne()}
let L=[.16,.2],Z=[.16,.2],ink=0,dran=false;
const zeichne=()=>{gl.uniform2f(U('l'),L[0],L[1]);gl.uniform1f(U('ink'),ink);gl.drawArrays(gl.TRIANGLES,0,3)};
const lauf=()=>{L=L.map((v,i)=>v+(Z[i]-v)*.12);zeichne();if(Math.hypot(L[0]-Z[0],L[1]-Z[1])>.0005)requestAnimationFrame(lauf);else dran=false};
const los=()=>{if(!dran){dran=true;requestAnimationFrame(lauf)}};
addEventListener('pointermove',e=>{const b=c.getBoundingClientRect();Z=[(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height];los()});
const F=document.querySelector('[data-farbe]'),wert=document.querySelector('[data-wert]'),urteil=document.querySelector('[data-urteil]');
const lum=h=>{const q=h.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*q[0]+.7152*q[1]+.0722*q[2]},A=[31/255,51/255,200/255];
const kontrast=t=>{const a=lum(A),b=lum(A.map(v=>v+(1-v)*t));return (b+.05)/(a+.05)};
const male=()=>{const t=F.value/100;ink=t;const k=kontrast(t);wert.textContent=k.toFixed(1).replace('.',',')+' : 1';urteil.textContent=k<1.05?'So wenig Kontrast hat hier die Überschrift. Bewegen Sie das Licht.':k<4.5?'Noch zu wenig. Viele Menschen lesen das nicht.':'Bestanden. Das kann fast jeder lesen.';zeichne()};
F.addEventListener('input',male);let g=0;while(kontrast(g)<4.5)g+=.005;document.querySelector('[data-marke]').style.setProperty('--m',`calc(20px + (100% - 40px) * ${g})`);
document.fonts.load('40px Gasoek').then(()=>{baue();male()});addEventListener('resize',baue);
