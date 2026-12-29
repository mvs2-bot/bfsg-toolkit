# Szene "aufgemalte Rampe": von vorn eine Rampe, von der Seite nur Farbe auf Stufen
import sys,time; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import laden
from laden import *
from mathutils import Matrix
TANNE='#0b5a43'
A=ANYBODY
W,H=1440,810
V0=((9.4,-11.6,4.3),(0,-3.1,.75))
LINSE=40
ZENTRUM=Vector((0,-1.35,.95))
def tuerfront():
    global FLUEGEL
    g=mat('tanne',TANNE,.75,bump=.12,scale=40); g2=mat('tanne2','#094c39',.7); g3=mat('tanne3','#0d664c',.6)
    mesh('boden',[(-60,-60,0),(60,-60,0),(60,60,0),(-60,60,0)],[(0,1,2,3)],g)
    h=HH
    b2(-60,-1.05,0,.4,-.2,14,g,0); b2(1.05,60,0,.4,-.2,14,g,0); b2(-1.05,1.05,0,.4,3.35,14,g,0); b2(-1.05,1.05,0,.4,-.2,h,g,0)
    b2(-60,-1.35,-.06,.05,0,.3,g2,.02); b2(1.35,60,-.06,.05,0,.3,g2,.02)
    for s in (-1,1):
        b2(min(s*1.05,s*1.4),max(s*1.05,s*1.4),-.12,.1,0,3.55,g3,.02); b2(min(s*1.0,s*1.45),max(s*1.0,s*1.45),-.17,.1,0,.4,g2,.02); b2(min(s*1.0,s*1.45),max(s*1.0,s*1.45),-.17,.1,3.42,3.58,g3,.02)
        b2(min(s*1.13,s*1.32),max(s*1.13,s*1.32),-.14,-.1,.6,3.2,g2,.015)
    b2(-1.6,1.6,-.24,.1,3.58,3.7,g3,.02); b2(-1.45,1.45,-.14,.1,3.7,4.3,g3,.02); b2(-1.65,1.65,-.3,.1,4.3,4.42,g3,.02)
    text('Ihr Onlineshop',.33,(0,-.15,3.99),g3,A,.03,bv=.004)
    b2(-1.05,1.05,.0,.25,2.8,2.88,g3,.01)
    # Türflügel mit Angel, dahinter der helle Laden
    FLUEGEL=[]
    for sg in (-1,1):
        c=D.collections.new('fl'); bpy.context.scene.collection.children.link(c); x0,x1=(-1.05,-.002) if sg<0 else (.002,1.05)
        for a,b,u,o in ((x0,x0+.16,h+.01,2.8),(x1-.16,x1,h+.01,2.8),(x0+.16,x1-.16,h+.03,h+.62),(x0+.16,x1-.16,2.62,2.78)): b2(a,b,.12,.2,u,o,g3,.012,col=c)
        b2(x0+.23,x1-.23,.1,.14,h+.14,h+.5,g3,.02,col=c); q=-sg*.09+(x1 if sg<0 else x0)
        q=(x1-.09) if sg<0 else (x0+.09)
        tube([(q,.12,h+.95),(q,.02,h+1.0),(q,.02,h+1.4),(q,.12,h+1.45)],.022,g3,c)
        b2(x0+.1,x1-.1,.15,.17,h+.1,2.7,mat('dunkel2','#063a2b',.25),0,col=c)
        e=link(D.objects.new('an',None)); e.location=(sg*1.05,.2,0)
        for o in list(c.objects): o.parent=e; o.matrix_parent_inverse=Matrix.Translation((-sg*1.05,-.2,0))
        FLUEGEL.append((e,sg))
    hell=mat('hell','#ffe9c4',.8); b2(-3,3,3.4,3.5,h,4,hell,0); b2(-3,3,.4,3.5,h-.1,h,mat('dielen','#c98a4f',.5),0); b2(-3,-2.9,.4,3.5,h,4,hell,0); b2(2.9,3,.4,3.5,h,4,hell,0); b2(-3,3,.4,3.5,3.4,3.5,hell,0)
    for x,z,f,r in ((-.75,1.6,'#d42f17',.2),(-.3,1.6,'#2f6bff',.16),(.2,1.6,'#ffc814',.22),(.7,1.6,'#ff8fb8',.18),(-.6,2.2,'#ffc814',.16),(0,2.2,'#d42f17',.2),(.55,2.2,'#2f6bff',.2)): lathe([(0,0),(r,0),(r*1.05,.1),(r*.6,.34),(r*.35,.4),(r*.45,.44),(0,.44)],(x,3.1,z),mat('w'+f,f,.4))
    for z in (1.56,2.16): b2(-1.3,1.3,2.85,3.4,z,z+.04,mat('dielen','#c98a4f',.5),0)
    b2(-1.05,1.05,.3,.34,2.85,3.4,mat('dunkel2','#063a2b',.25),0)
    # Kübel rechts
    for x in (2.3,):
        lathe([(0,0),(.24,0),(.32,.52),(.36,.52),(.36,.6),(.28,.6),(.26,.5),(0,.5)],(x,-.5,0),g3)
        random.seed(5)
        for q in range(170):
            a=random.uniform(0,6.28); z=random.uniform(0,1); r=.36*math.sqrt(random.random())*(1.1-z*.75); ball(random.uniform(.05,.09),(x+r*math.cos(a),-.5+r*math.sin(a),.7+z*1.15),random.choice([g,g3]),n=8)
    st=mat('stufe2',TANNE,.8,bump=.2,scale=50)
    for i in range(3): b2(-1.7,1.7,-.4-.4*(3-i),0,.12*i,.12*(i+1),st,.012)
HH=.36; YA,YP=-7.6,-1.6   # Rampe 6 m bei 0,36 m Höhe (6 Prozent), davor Podest
def rz(y): return max(0,min(HH,(y-YA)/(YP-YA)*HH))
def rampe(c=None,echt=False):
    gelb=mat('rgelb','#ffc814',.6); weiss=mat('rweiss','#ffffff',.5); dkl=mat('rseite','#ffc814' if echt else '#dfa300',.7)
    x0,x1,yb=-.95,.95,-.02
    v=[(x0,YA,0),(x1,YA,0),(x1,YP,HH),(x0,YP,HH),(x1,yb,HH),(x0,yb,HH),(x1,yb,0),(x0,yb,0)]
    mesh('r',v,[(0,1,2,3),(3,2,4,5)],gelb,col=c); mesh('r',v,[(1,6,4,2),(0,3,5,7)],dkl,col=c)
    n=8
    for i in range(n):
        a=YA+.35+i*(YP-YA-.3)/n; b=a+.3; e=.004
        mesh('p',[(x0+.16,a,rz(a)+e),(0,a+.25,rz(a+.25)+e),(x1-.16,a,rz(a)+e),(x1-.16,b,rz(b)+e),(0,b+.25,rz(b+.25)+e),(x0+.16,b,rz(b)+e)],[(0,1,4,5),(1,2,3,4)],weiss,col=c)
    for x in (x0+.03,x1-.03):
        for q,r in ((.88,.036),(.55,.022)): poly([(x,YA+.05,q),(x,YP,HH+q),(x,yb-.05,HH+q)],r,weiss,c)
        for y in (YA+.05,-6.1,-4.6,-3.1,YP,-.1): rod((x,y,rz(y)),(x,y,rz(y)+.88),.028,weiss,c)
def himmel(st=.55):
    wo=D.worlds.new('w'); bpy.context.scene.world=wo; wo.use_nodes=True; bg=wo.node_tree.nodes.get('Background'); bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=st
def sonne(ort,ziel,kraft,winkel=.06):
    l=D.lights.new('s','SUN'); l.energy=kraft; l.angle=winkel; o=link(D.objects.new('s',l)); o.rotation_euler=(Vector(ort)-Vector(ziel)).to_track_quat('Z','Y').to_euler(); return o
def rs(w,h,spp):
    s=bpy.context.scene; r=s.render; r.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=spp; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'; s.cycles.max_bounces=3; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.08
    r.resolution_x=w; r.resolution_y=h; r.resolution_percentage=100; r.use_persistent_data=True; s.view_settings.view_transform='Standard'; s.view_settings.look='None'
    r.image_settings.file_format='PNG'
def kam(ort,ziel,linse=LINSE,shift=(-.15,.0)):
    c=bpy.context.scene.camera
    if not c: c=camera(ort,ziel,linse,shift=shift)
    c.location=ort; c.rotation_euler=(Vector(ziel)-Vector(ort)).to_track_quat('-Z','Y').to_euler(); c.data.lens=linse; c.data.shift_x,c.data.shift_y=shift; bpy.context.view_layer.update(); return c
def farbbild(skal=1.4):
    reset(); laden._m if hasattr(laden,'_m') else None
    import bl; bl._m.clear(); bpy.context.scene.camera=None
    rampe(); himmel(.75); sonne((6,-8,9),(0,0,0),1.1,.4); rs(int(W*skal),int(H*skal),32); s=bpy.context.scene
    s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'
    kam(*V0); s.render.filepath=AUS+'/o/farbe.png'; bpy.ops.render.render(write_still=True)
def male():
    global DECK; DECK=[]
    # Projektion des Rampenbilds aus dem Blickpunkt V0 auf Stufen, Boden und Wand
    c=kam(*V0); e=D.objects.new('proj',None); link(e); e.matrix_world=c.matrix_world.copy(); f=c.data.lens/c.data.sensor_width; sx,sy=c.data.shift_x,c.data.shift_y
    img=D.images.load(AUS+'/o/farbe.png',check_existing=False); knoten=[]
    for name in ('tanne','tanne2','tanne3','stufe2'):
        m=D.materials[name]; nt=m.node_tree; b=nt.nodes['Principled BSDF']; out=[n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'][0]
        N=nt.nodes.new; L=nt.links.new
        tc=N('ShaderNodeTexCoord'); tc.object=e; sp=N('ShaderNodeSeparateXYZ'); L(tc.outputs['Object'],sp.inputs[0])
        def mth(op,a,bb,**k):
            n=N('ShaderNodeMath'); n.operation=op
            for i,v in enumerate((a,bb)):
                if isinstance(v,(int,float)): n.inputs[i].default_value=v
                else: L(v,n.inputs[i])
            return n.outputs[0]
        nz=mth('MULTIPLY',sp.outputs[2],-1.0)
        u=mth('ADD',mth('MULTIPLY',mth('DIVIDE',sp.outputs[0],nz),f),.5-sx)
        v=mth('ADD',mth('MULTIPLY',mth('DIVIDE',sp.outputs[1],nz),f*W/H),.5-sy*W/H)
        cb=N('ShaderNodeCombineXYZ'); L(u,cb.inputs[0]); L(v,cb.inputs[1])
        t=N('ShaderNodeTexImage'); t.image=img; t.extension='CLIP'; L(cb.outputs[0],t.inputs[0])
        em=N('ShaderNodeEmission'); L(t.outputs[0],em.inputs[0]); em.inputs[1].default_value=1
        di=N('ShaderNodeBsdfDiffuse'); L(t.outputs[0],di.inputs[0])
        mx=N('ShaderNodeMixShader'); L(em.outputs[0],mx.inputs[1]); L(di.outputs[0],mx.inputs[2]); mx.inputs[0].default_value=0; knoten.append(mx)
        dk=N('ShaderNodeMath'); dk.operation='MULTIPLY'; L(t.outputs[1],dk.inputs[0]); dk.inputs[1].default_value=1; DECK.append(dk); m2=N('ShaderNodeMixShader'); L(dk.outputs[0],m2.inputs[0]); L(b.outputs[0],m2.inputs[1]); L(mx.outputs[0],m2.inputs[2]); L(m2.outputs[0],out.inputs[0])
    return knoten
def person():
    import bl
    col=D.collections.new('pers'); bpy.context.scene.collection.children.link(col)
    rollstuhl(0,0,0,1,0,col); sitzend(0,0,0,'#2f6bff','#1c1c1f','#8a5a3c',col)
    for n,c in (('rsitz','#ffffff'),('hose','#f4ece0'),('chrom','#dfe5e8')):
        if n in D.materials: D.materials[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=hexrgb(c); D.materials[n].node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=0
    e=link(D.objects.new('pe',None))
    for o in list(col.objects): o.parent=e
    e.scale=(1.1,)*3; return e
def glatt(x): x=max(0,min(1,x)); return x*x*(3-2*x)
def misch(a,b,t): return tuple(p+(q-p)*t for p,q in zip(a,b))
N1,N2,N3=30,10,14     # Rundgang, Rampe hebt sich, Fahrt zur Tür
def stand(i):
    t=glatt(i/(N1-1)); u=glatt((i-N1+1)/N2); w=glatt((i-N1-N2+3)/(N3-2))
    d=Vector(V0[0])-Vector(V0[1]); a0=math.atan2(d.y,d.x); r0=math.hypot(d.x,d.y); a1=math.radians(-90-47)
    z=Vector(misch(V0[1],(-.1,-1.55,.8),t)); a=a0+(a1-a0)*t; r=r0+(7.4-r0)*t; ort=(z.x+r*math.cos(a),z.y+r*math.sin(a),V0[0][2]+(1.95-V0[0][2])*t)
    v=glatt((i-N1+1)/(N2+N3)); ort=misch(ort,(-7.4,-11.0,3.0),v); ziel=misch(tuple(z),(0,-1.9,1.25),v)
    py=-6.9+(4.35)*glatt((i-2)/(N1-6)); 
    auf=u*rz(py); py2=py+(-.75-py)*w; hz=u*rz(py2); neig=u*(.06 if py2<YP-.3 else 0)
    return dict(ort=ort,ziel=ziel,licht=min(1,t*3.5),farbe=1-glatt((i-N1+1)/5),hub=u,py=py2,pz=hz,neig=neig,tuer=glatt((i-N1-N2+2)/8))
def alles():
    reset(); import bl; bl._m.clear()
    tuerfront(); p=person(); himmel(.5); s=sonne((-7,-6,7.5),(0,0,0),1.7,.05); k=male()
    c=D.collections.new('echt'); bpy.context.scene.collection.children.link(c); rampe(c,True); e=link(D.objects.new('re',None))
    for o in list(c.objects): o.parent=e
    il=area((0,2.2,3.3),(0,1.8,0),2.4,260,'#fff0d8')
    def setze(i):
        q=stand(i); kam(q['ort'],q['ziel'])
        for n in k: n.inputs[0].default_value=q['licht']
        for n in DECK: n.inputs[1].default_value=q['farbe']
        s.data.energy=1.7*min(1,.35+q['licht']); c.hide_render=q['hub']<=0; e.location=(0,0,.006-1.5*(1-q['hub'])); 
        p.location=(-.1,q['py'],q['pz']+.004); p.rotation_euler=(0,-math.atan(q['neig']),math.radians(90))
        for f,sg in FLUEGEL: f.rotation_euler=(0,0,sg*-1.45*q['tuer'])
        il.data.energy=330*q['tuer']; bpy.context.view_layer.update()
    return setze
if __name__=='__main__':
    was=sys.argv[1]; skal=float(sys.argv[2]); spp=int(sys.argv[3]); pre=sys.argv[5]
    if 'f' in was: farbbild(3.0 if skal>.6 else .8)
    setze=alles(); rs(int(W*skal),int(H*skal),spp); s=bpy.context.scene; s.render.image_settings.color_mode='RGB'; s.render.film_transparent=False
    for i in map(int,sys.argv[4].split(',')) if sys.argv[4]!='alle' else range(N1+N2+N3):
        t0=time.time(); setze(i)
        s.render.filepath=AUS+f'/o/{pre}{i:02d}.png'; bpy.ops.render.render(write_still=True); print('bild',i,round(time.time()-t0,1),flush=True)
