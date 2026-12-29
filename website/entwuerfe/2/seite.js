const B=document.querySelector('[data-buehne]'),r=document.getElementById('r');
const passe=()=>document.querySelectorAll('.w').forEach(w=>{let s=w.firstElementChild;if(!s){s=document.createElement('span');s.textContent=w.textContent;w.textContent='';w.append(s)}
 const W=w.clientWidth,H=w.clientHeight;if(!W||!H)return;const f=H/.78;s.style.fontSize=f+'px';s.style.top=(-f*.135)+'px';s.style.transform='none';
 let lo=50,hi=150;for(let i=0;i<7;i++){const m=(lo+hi)/2;s.style.fontStretch=m+'%';s.offsetWidth>W?hi=m:lo=m}
 s.style.fontStretch=lo+'%';const n=s.offsetWidth;s.style.transform=`scaleX(${W/n})`});
document.fonts.ready.then(()=>Promise.all([document.fonts.load('800 40px Anybody')])).then(passe);addEventListener('resize',passe);
const setze=v=>{v=Math.max(0,Math.min(100,v));B.style.setProperty('--t',v+'%');r.value=v};
let zieht=false;const pos=e=>setze((e.clientX-B.getBoundingClientRect().left)/B.clientWidth*100);
B.addEventListener('pointerdown',e=>{if(e.target.closest('a,button'))return;zieht=true;B.setPointerCapture(e.pointerId);pos(e)});
B.addEventListener('pointermove',e=>{if(zieht)pos(e)});addEventListener('pointerup',()=>zieht=false);r.addEventListener('input',()=>setze(+r.value));
const ton=document.querySelector('[data-ton]');let a=null,stop=true;
const ende=()=>{stop=true;a&&a.pause();document.querySelectorAll('.an').forEach(x=>x.classList.remove('an'));ton.lastElementChild.textContent='Shop vorlesen lassen'};
const gleite=(ziel)=>{const s=+r.value,t0=performance.now();const f=t=>{const p=Math.min(1,(t-t0)/900),q=1-Math.pow(1-p,4);setze(s+(ziel-s)*q);if(p<1)requestAnimationFrame(f)};requestAnimationFrame(f)};
ton.addEventListener('click',()=>{if(!stop)return ende();stop=false;ton.lastElementChild.textContent='Stopp';gleite(6);let i=0;
 const naechstes=()=>{document.querySelectorAll('.an').forEach(x=>x.classList.remove('an'));if(stop||i>9)return ende();const e=document.querySelector(`[data-t="${i}"]`);e&&e.classList.add('an');a=new Audio(`t${i}.mp3`);i++;a.onended=()=>setTimeout(naechstes,120);a.play().catch(ende)};naechstes()});
setze(50);
