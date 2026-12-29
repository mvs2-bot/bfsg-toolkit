# Rechnet die Daten aus relief.py in die drei Bilder je Zustand um: -f Farbe, -g Normale/Tiefe/Licht, -r Bereiche
import OpenEXR,numpy as np,sys,json,subprocess,os
from PIL import Image
name,k,ziel=sys.argv[1:4]
n=f'{name}-{k}'; g={}
for p in OpenEXR.File(os.path.dirname(os.path.abspath(__file__))+'/aus'+f'/g/{n}-g.exr',separate_channels=True).parts: g.update(p.channels)
c=lambda s:g['ViewLayer.'+s].pixels.astype('f4')
E=OpenEXR.File(os.path.dirname(os.path.abspath(__file__))+'/aus'+f'/g/{n}-e.exr',separate_channels=True).channels()['R'].pixels.astype('f4')/.62
KAMS={'breit':((-8.2,-22.6,4.9),(-3.05,0,3.25)),'hoch':((-6.2,-24,6.4),(.15,0,5.1))}
o,t=map(np.array,KAMS[name]); b=(o-t)/np.linalg.norm(o-t); r=np.cross([0,0,1],b); r/=np.linalg.norm(r); M=np.stack([r,np.cross(b,r),b],1)
N=np.stack([c('Normal.'+q) for q in 'XYZ'],-1); L=np.linalg.norm(N,axis=-1,keepdims=True); N=N/np.maximum(L,1e-4); Nc=N@M   # Weltraum -> Kameraraum
z=c('Depth.Z'); z0,z1=19.0,31.0
al=np.stack([c('Diffuse Color.'+q) for q in 'RGB'],-1)
# Kleid der Frau: Rosa statt Gelb, hebt sich von Tür und Geländer ab
h=lambda s:np.array([int(s[i:i+2],16)/255 for i in (0,2,4)])**2.2
gelb=np.clip(1-np.linalg.norm(al-h('f5b81d'),axis=-1)/.16,0,1)*np.clip(c('R6.X'),0,1); gelb=np.clip(gelb*3,0,1)[...,None]; al=al*(1-gelb)+h('ff8fb8')*gelb
srgb=lambda x:np.where(x<=.0031308,12.92*x,1.055*np.clip(x,0,None)**(1/2.4)-.055)
b8=lambda x:(np.clip(x,0,1)*255+.5).astype('u1')
R=[c(f'R{i}.X') for i in range(1,7)]
q=lambda x:(np.round(np.clip(x,0,1)*15)*17).astype('u1')
def spei(a,f,arg):
    t=f'/tmp/{n}-{os.path.basename(f)}.png'; Image.fromarray(a).save(t); subprocess.run(['cwebp','-quiet',*arg,t,'-o',f],check=True); os.remove(t); print(f,os.path.getsize(f)//1024,'KB')
d=(z-z0)/(z1-z0)
G=np.concatenate([np.concatenate([b8(Nc[...,0]*.5+.5),b8(Nc[...,1]*.5+.5)],1),np.concatenate([b8(d),b8(np.sqrt(np.clip(E,0,3)/3))],1)],0)
os.makedirs(ziel,exist_ok=True)
spei(b8(srgb(al)),f'{ziel}/{n}-f.webp',['-q','78','-sharp_yuv'])
spei(G,f'{ziel}/{n}-g.webp',['-q','86'])
spei(np.concatenate([np.stack([q(R[0]),q(R[1]),q(R[2])],-1),np.stack([q(R[3]),q(R[4]),q(R[5])],-1)],1),f'{ziel}/{n}-r.webp',['-lossless','-z','9'])
