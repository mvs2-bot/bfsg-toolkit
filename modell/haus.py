# Vier Etagen (Scan, Hand, Bericht, Umsetzung): je einmal dunkel in Tanne, einmal mit Licht und Farbe. Dazu die Aufzugkabine.
import sys,time; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import laden
from laden import *
from overlay import himmel,sonne,rs
from mathutils import Matrix
A=ANYBODY; T=ATKINSON
FARBE={1:'#2a5bd0',2:'#ff8fb8',3:'#ffc814',4:'#cf2c15'}
H=3.0   # Raumhöhe
class Raum:
    def __init__(s,n,x0,x1):
        reset(); import bl; bl._m.clear(); s.n=n; w=mat('wand',FARBE[n],.85,var=.01); s.w=w; w.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.1
        d=mat('diele','#e9dcc8',.6,bump=.1,var=.04); s.d=d
        mesh('w',[(-40,0,0),(40,0,0),(40,0,H+9),(-40,0,H+9)],[(0,1,2,3)],w)
        mesh('b',[(-40,-9,0),(40,-9,0),(40,0,0),(-40,0,0)],[(0,1,2,3)],d)
        b2(-40,40,-.05,.02,0,.14,mat('leiste','#ffffff',.5),.01)
def bild(x,z,w,h,m,rahm=None,y=-.03):
    b2(x-w/2-.05,x+w/2+.05,y-.02,.0,z-h/2-.05,z+h/2+.05,rahm or mat('rahm','#ffffff',.4),.01); b2(x-w/2,x+w/2,y-.026,y-.018,z-h/2,z+h/2,m,0)
def tisch(x0,x1,y0,y1,h,m,bein=None):
    b2(x0,x1,y0,y1,h-.06,h,m,.015); bein=bein or m
    for x in (x0+.08,x1-.08):
        for y in (y0+.08,y1-.08): b2(x-.035,x+.035,y-.035,y+.035,0,h-.06,bein,.01)
def lampe(x,z,m,y=-1.2,r=.34,oben=9):
    rod((x,y,z+.3),(x,y,oben),.01,mat('kabel','#16181a',.5)); lathe([(r,0),(r*.92,.1),(r*.5,.26),(.05,.32),(.0,.33)],(x,y,z),m); lathe([(r*.98,.005),(r*.9,.09),(r*.45,.24),(0,.3)],(x,y,z),mat('lampinnen','#fff6e0',.6,emit=.8)); ball(.07,(x,y,z+.06),mat('birne','#fff1cf',.4,emit=9))
def etage1():
    # Scan: ein großes Lesegerät fährt über einen Bildschirm mit dem Shop, Befunde fallen als Zettel heraus
    s=Raum(1,0,0); c=None; we=mat('ws','#ffffff',.4); ro=mat('ro','#d42f17',.35,coat=.5); ge=mat('ge','#ffc814',.35,coat=.5); sw=mat('sw','#16181a',.4); ra=mat('ra','#ff8fb8',.4); gr=mat('gr','#0b5a43',.45); bl_=mat('blh','#7ea2ff',.5)
    # Bildschirm auf Rollen
    b2(-1.55,1.45,-.95,-.75,.55,2.55,ro,.06); b2(-1.42,1.32,-.97,-.94,.68,2.42,we,.02)
    for x in (-1.2,1.1): rod((x,-.85,0.1),(x,-.85,.6),.04,ro); b2(x-.05,x+.05,-1.2,-.5,.05,.12,ro,.02); [cyl(.06,.05,(x,y,.06),sw,(0,math.pi/2,0)) for y in (-1.15,-.55)]
    y=-.985
    b2(-1.35,1.25,y,y+.01,2.2,2.34,gr,0)
    for i,m in enumerate((ge,ra,bl_)): b2(-1.3+i*.62,-1.3+i*.62+.52,y,y+.01,1.45,2.08,m,.01); b2(-1.3+i*.62,-1.3+i*.62+.4,y,y+.01,1.3,1.36,sw,0); b2(-1.3+i*.62,-1.3+i*.62+.25,y,y+.01,1.18,1.23,sw,0)
    lathe([(0,0),(.1,0),(.13,.1),(.07,.26),(.09,.3),(0,.3)],(-1.04,y,1.6),ro,24); ball(.13,(-.42,y,1.74),we); b2(.05,.35,y-.06,y,1.6,1.9,ge,.03)
    for i in range(3): b2(-1.3,-.4,y,y+.01,.98-i*.13,1.05-i*.13,mat('grau','#c9cfd2',.6),0)
    b2(.3,1.2,y,y+.01,.8,1.02,ro,.01); text('Kaufen',.15,(.75,y-.005,.91),we,A,.002)
    b2(.62,1.2,y,y+.01,1.18,2.08,mat('hellgrau','#e9eef0',.6),.005)
    # Scanbogen
    for x in (-1.95,1.85): b2(x-.09,x+.09,-1.75,-.35,0,.12,ge,.03); b2(x-.07,x+.07,-1.55,-.6,.1,2.95,ge,.04)
    b2(-2.02,1.92,-1.55,-.6,2.86,3.08,ge,.05)
    b2(-1.9,1.8,-1.4,-1.26,1.52,1.66,we,.03); b2(-1.85,1.75,-1.27,-1.24,1.56,1.62,mat('strahl','#ff5a3c',.4,emit=5),0)
    # Drucker mit Streifen
    b2(2.35,3.25,-1.2,-.45,0,.95,we,.05); b2(2.45,3.15,-1.22,-1.18,.62,.8,sw,.01); b2(2.45,2.6,-1.23,-1.19,.85,.9,ro,.01)
    p=[(-1.21,.7),(-1.3,.69),(-1.38,.6),(-1.42,.4),(-1.45,.15),(-1.55,.03),(-1.8,.012),(-2.05,.012),(-2.2,.05),(-2.25,.16),(-2.18,.24)]
    v=[];
    for x in (2.52,3.08): v+=[(x,a,b) for a,b in p]
    k=len(p); mesh('strf',v,[(i,i+k,i+k+1,i+1) for i in range(k-1)],we,True)
    for i in range(9):
        t=.35+i*.2; b2(2.58,2.58+[.3,.42,.25,.38,.2,.42,.3,.36,.22][i],-1.62-i*.055,-1.6-i*.055,.013,.016,ro if i%3==0 else sw,0)
    figur(4.1,-1.0,0,'#ff8fb8','#16181a','#8a5a3c',None,1.45,rot=-.5); arm((3.88,-1.12,1.12),(3.45,-1.25,.98),mat('klff8fb8','#ff8fb8'),None,.06)
    return s
def etage2():
    # Hand: Tastatur mit gedrückter Tab-Taste, Person mit Kopfhörern (Screenreader), Lautsprecher
    s=Raum(2,0,0); we=mat('ws','#ffffff',.4); ro=mat('ro','#d42f17',.35,coat=.5); ge=mat('ge','#ffc814',.35,coat=.5); sw=mat('sw','#16181a',.4); gr=mat('gr','#0b5a43',.45); bl_=mat('bl_','#2a5bd0',.4,coat=.4)
    # riesige Tastatur als Pult
    P=Matrix.Rotation(math.radians(36),4,'X'); e=link(D.objects.new('ta',None)); e.matrix_world=Matrix.Translation((-.1,-1.5,.62))@P
    c=D.collections.new('ta'); bpy.context.scene.collection.children.link(c)
    b2(-1.75,1.75,-.72,.72,-.1,.05,bl_,.05,col=c)
    reihen=[['Esc','1','2','3','4','5','6','7'],['Tab','Q','W','E','R','T','Z'],['Umschalt','A','S','D','F','G'],['Strg','Leertaste','Enter']]
    br={'Tab':.62,'Umschalt':.86,'Strg':.6,'Leertaste':1.75,'Enter':.86}
    for r,z in enumerate(reihen):
        x=-1.66
        rest=[t for t in z]; summe=sum(br.get(t,.385) for t in z)+.03*(len(z)-1); f=3.32/summe
        for t in z:
            w=br.get(t,.385)*f; yy=.66-r*.345; tief=t=='Tab'; m=ro if t=='Tab' else (ge if t=='Enter' else we)
            b2(x,x+w,yy-.315,yy,.05,.085 if tief else .15,m,.03,col=c); text(t,.125 if len(t)>1 else .15,(x+w/2,yy-.157,.087 if tief else .152),we if t=='Tab' else sw,A,.001,rot=(0,0,0),col=c); x+=w+.03*f
    for o in list(c.objects): o.parent=e
    for x in (-1.5,1.3): b2(x-.05,x+.05,-1.5,-1.0,0,.55,bl_,.02)
    px,py=-1.05,-.72; figur(px,py,0,'#d42f17','#4a2b1a','#f0c39b',None,1.5); arm((px-.2,py-.12,1.2),(-1.33,-1.38,1.0),mat('kld42f17','#d42f17'),None,.06)
    ball(.075,(-1.33,-1.38,.99),mat('htf0c39b','#f0c39b'))
    z=1.12*1.5; tube([(px-.275,py,z),(px-.25,py,z+.2),(px,py,z+.315),(px+.25,py,z+.2),(px+.275,py,z)],.028,sw)
    for q in (-1,1): cyl(.1,.09,(px+q*.27,py,z),ge,(0,math.pi/2,0),bv=.02)
    # Lautsprecher mit Sprechblase
    b2(2.35,3.05,-1.0,-.4,0,1.35,gr,.05)
    for z2,r in ((.45,.24),(1.0,.15)): cyl(r,.05,(2.7,-1.01,z2),sw,(math.pi/2,0,0),bv=.015); cyl(r*.45,.09,(2.7,-1.02,z2),ge,(math.pi/2,0,0),bv=.02)
    b2(2.05,4.35,-.34,-.24,1.72,2.72,we,.06); mesh('zipf',[(2.6,-.34,1.75),(3.0,-.34,1.75),(2.62,-.36,1.42),(2.6,-.24,1.75),(3.0,-.24,1.75),(2.62,-.26,1.42)],[(0,2,1),(3,4,5),(0,3,5,2),(1,2,5,4)],we)
    text('„Eingabefeld',.24,(3.2,-.36,2.4),sw,A,.002); text('ohne Namen“',.24,(3.2,-.36,2.06),sw,A,.002)
    return s
def etage3():
    # Bericht: Wand voller Befundblätter, geordnet nach Priorität, dickes Heft auf dem Tisch
    s=Raum(3,0,0); we=mat('ws','#ffffff',.5); ro=mat('ro','#d42f17',.35,coat=.5); ge=mat('ge','#ffc814',.35); sw=mat('sw','#16181a',.4); gr=mat('gr','#0b5a43',.45); bl_=mat('bl_','#2a5bd0',.4,coat=.4); ra=mat('ra','#ff8fb8',.4)
    b2(-2.5,1.6,-.08,-.0,.95,2.85,gr,.02); [text(t,.15,(-2.02,-.085,2.53-i*.62),we,A,.002) for i,t in enumerate(('Hoch','Mittel','Später'))]
    for r,(m,n) in enumerate(((ro,5),(bl_,4),(ra,2))):
        for i in range(n):
            random.seed(r*10+i); x=-1.32+i*.62; z=2.53-r*.62; w=random.uniform(-.05,.05)
            box((.52,.008,.54),(x,-.095,z),we,.002,rot=(0,w,0)); box((.52,.01,.1),(x+.22*math.sin(w),-.098,z+.22),m,0,rot=(0,w,0))
            for q in range(4): box(((.4,.34,.4,.22)[q],.01,.022),(x-.02+[0,-.03,0,-.09][q],-.099,z+.09-q*.075),sw,0,rot=(0,w,0))
            ball(.022,(x,-.11,z+.24),ge)
    tisch(1.9,4.1,-1.5,-.75,.86,ro)
    # Heft
    b2(2.1,2.95,-1.42,-.85,.86,.99,we,.008); b2(2.08,2.97,-1.44,-.83,.985,1.005,gr,.006); b2(2.08,2.12,-1.44,-.83,.86,1.0,gr,.006)
    text('Bericht',.15,(2.53,-1.1,1.007),we,A,.001,rot=(0,0,0))
    cyl(.09,.16,(3.35,-1.15,.94),bl_,bv=.01); [rod((3.35+a,-1.15+b,.95),(3.35+a*2.6,-1.15+b*2.2,1.22),.011,m) for a,b,m in ((.03,.02,ro),(-.03,.01,ge),(.0,-.03,sw))]
    figur(3.75,-.45,0,'#2a5bd0','#d9d3c6','#f0c39b',None,1.45,rot=.5); 
    figur(.2,-1.5,0,'#ff8fb8','#4a2b1a','#8a5a3c',None,1.45,rot=0,art='dutt'); arm((.35,-1.5,1.1),(.62,-.75,1.72),mat('klff8fb8','#ff8fb8'),None,.06)
    return s
def etage4():
    # Umsetzung: Werkstatt. Neue Tür mit Klinke, Rampe im Bau, Leiter, Farbeimer
    s=Raum(4,0,0); we=mat('ws','#ffffff',.5); ro=mat('ro','#d42f17',.35,coat=.5); ge=mat('ge','#ffc814',.35,coat=.4); sw=mat('sw','#16181a',.4); gr=mat('gr','#0b5a43',.45); bl_=mat('bl_','#2a5bd0',.4,coat=.4); ra=mat('ra','#ff8fb8',.4); ho=mat('holz','#e2b179',.6,bump=.15,scale=20,var=.1); me=mat('metall','#dfe5e8',.3)
    # Werkzeugwand
    b2(-2.1,.1,-.07,0,1.35,2.75,ho,.015)
    x=-1.85
    rod((x,-.1,1.5),(x,-.1,2.3),.03,ge); b2(x-.17,x+.17,-.16,-.06,2.28,2.44,me,.02)
    x=-1.35; rod((x,-.1,1.75),(x,-.1,2.45),.018,me); b2(x-.04,x+.04,-.14,-.06,1.5,1.82,ro,.02)
    x=-.85; mesh('saege',[(x-.1,-.1,1.55),(x+.12,-.1,1.55),(x+.05,-.1,2.25),(x-.03,-.1,2.25),(x-.1,-.08,1.55),(x+.12,-.08,1.55),(x+.05,-.08,2.25),(x-.03,-.08,2.25)],[(0,1,2,3),(4,7,6,5),(0,3,7,4),(1,5,6,2)],me); tube([(x-.05,-.1,2.25),(x-.1,-.1,2.45),(x+.05,-.1,2.52),(x+.1,-.1,2.3)],.035,bl_)
    x=-.3; cyl(.2,.04,(x,-.1,2.25),ge,(math.pi/2,0,0)); cyl(.09,.05,(x,-.11,2.25),sw,(math.pi/2,0,0)); 
    for q in range(3): b2(x-.22+q*.17,x-.12+q*.17,-.12,-.06,1.5,1.85-q*.07,[ro,bl_,ra][q],.01)
    # Werkbank mit Schild in Arbeit
    tisch(-2.2,.2,-1.35,-.6,.88,ho,gr)
    b2(-2.0,-.55,-1.1,-1.04,.88,1.28,gr,.02); text('Offen',.27,(-1.28,-1.105,1.08),we,A,.006); lathe([(0,0),(.12,0),(.12,.2),(.13,.2),(.13,.22),(.1,.22),(.1,.17),(0,.17)],(-.2,-1.0,.88),ge); rod((-.2,-1.0,1.02),(-.02,-1.08,1.32),.014,ho)
    # Tür auf Böcken / stehend mit Griff
    b2(.75,2.05,-.75,-.62,.0,2.6,we,.03); b2(.87,1.93,-.79,-.74,.12,2.48,bl_,.02); b2(1.02,1.78,-.81,-.78,1.35,2.3,mat('glasb','#bfe0ea',.1),.01); b2(1.02,1.78,-.81,-.78,.3,1.1,mat('bl2_','#234fb8',.4),.02)
    tube([(1.02,-.79,1.18),(1.02,-.9,1.18),(1.05,-.92,1.18),(1.28,-.92,1.18)],.032,ge); cyl(.06,.03,(1.02,-.8,1.18),ge,(math.pi/2,0,0))
    # Rampe im Bau
    mesh('ra',[(2.35,-1.9,0),(4.7,-1.9,.0),(4.7,-.9,0),(2.35,-.9,0),(2.35,-1.9,.34),(2.35,-.9,.34)],[(0,1,4),(3,5,2),(1,2,5,4),(0,4,5,3)],ge)
    for q in range(5): a=2.55+q*.42; z=.34*(4.7-a)/2.35; box((.16,.92,.006),(a+.06,-1.4,z-.006),we,0,rot=(0,math.atan(.34/2.35),0))
    figur(3.1,-.55,0,'#ffc814','#16181a','#f0c39b',None,1.45,rot=.4); arm((2.9,-.65,1.1),(2.12,-.8,1.32),mat('klffc814','#ffc814'),None,.06)
    # Leiter
    for sx in (3.95,4.55): rod((sx,-.55,0),(sx-.0,-.12,2.7),.035,ho)
    for q in range(6): z=.35+q*.42; yy=-.55+.43*z/2.7; rod((3.95,yy,z),(4.55,yy,z),.024,ho)
    return s
def kabine():
    reset(); import bl; bl._m.clear(); ge=mat('ge','#ffc814',.4,coat=.3); we=mat('ws','#ffffff',.45); ra=mat('ra','#ff8fb8',.6); ro=mat('ro','#d42f17',.4); sw=mat('sw','#16181a',.4); hz=mat('holz','#e2b179',.5,var=.08); me=mat('chromk','#dfe5e8',.3)
    b2(-.86,.86,.55,.62,0,2.3,ra,0); b2(-.86,-.8,-.7,.6,0,2.3,we,.01); b2(.8,.86,-.7,.6,0,2.3,we,.01); b2(-.86,.86,-.7,.6,-.1,0,hz,.01); b2(-.86,.86,-.7,.6,2.24,2.34,we,.01)
    for x in (-.9,.84): b2(x,x+.06,-.78,-.68,-.12,2.36,ge,.015)
    b2(-.9,.9,-.78,-.68,2.28,2.46,ge,.02); b2(-.9,.9,-.78,-.68,-.16,-.02,ge,.02)
    poly([(-.8,.45,.95),(.8,.45,.95)],.028,me); cyl(.16,.03,(0,0,2.225),mat('licht','#fff6de',.4,emit=5),bv=0)
    b2(.52,.72,.5,.55,1.0,1.42,me,.01); [cyl(.035,.02,(.62,.49,1.34-i*.09),ro if i==1 else we,(math.pi/2,0,0),bv=.003) for i in range(4)]
    b2(-.2,.2,-.45,.1,2.46,2.6,sw,.03); rod((0,-.2,2.6),(0,-.2,3.4),.02,sw)
    c=D.collections.new('p'); bpy.context.scene.collection.children.link(c); rollstuhl(0,0,0,1,0,c); sitzend(0,0,0,'#2f6bff','#1c1c1f','#8a5a3c',c)
    for n,co in (('rsitz','#ffffff'),('hose','#f4ece0'),('chrom','#dfe5e8')):
        if n in D.materials: b=D.materials[n].node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=hexrgb(co); b.inputs['Metallic'].default_value=0
    e=link(D.objects.new('pe',None)); [setattr(o,'parent',e) for o in list(c.objects)]; e.rotation_euler=(0,0,math.radians(-28)); e.scale=(1.12,)*3; e.location=(-.05,-.1,0)
    himmel(.6); area((-5,-7,5),(0,0,1),3,420); point((0,-.1,2.0),18,'#fff3dc',.15)
    camera((0,-15.5,1.4),(0,0,1.12),150); s=bpy.context.scene; rs(420,600,64); s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'; s.render.filepath=AUS+'/h/kabine.png'; bpy.ops.render.render(write_still=True)
ET={1:etage1,2:etage2,3:etage3,4:etage4}
KH={'breit':((-1.25,-15.5,2.0),(-1.25,0,1.98),41,(1760,800)),'hoch':((1.05,-15.5,2.2),(1.05,0,1.75),76,(960,760))}
def licht(an):
    himmel(.52 if an else .42)
    area((-7,-7,7),(1,0,1),5.0,430 if an else 230); area((5,-8,5),(1,0,1),5,170 if an else 60)
def tauche():
    # alles in Tanne: eine Farbe für jedes Material
    for m in D.materials:
        if m.use_nodes and 'Principled BSDF' in m.node_tree.nodes and m.name[:2] not in ('kl','hr','ht'):
            b=m.node_tree.nodes['Principled BSDF']
            for l in list(b.inputs['Base Color'].links): m.node_tree.links.remove(l)
            c=b.inputs['Base Color'].default_value; hell=(.2126*c[0]+.7152*c[1]+.0722*c[2])**.5
            t=hexrgb('#0b5a43'); f=.72+.5*hell
            if m.name in ('wand',): f=.95
            b.inputs['Base Color'].default_value=(t[0]*f,t[1]*f,t[2]*f,1); b.inputs['Emission Strength'].default_value=0; b.inputs['Coat Weight'].default_value=0; b.inputs['Specular IOR Level'].default_value=0 if m.name in ('wand','diele') else .3
if __name__=='__main__' and sys.argv[1]=='kabine': kabine()
elif __name__=='__main__':
    n,form,zust,skal,spp=int(sys.argv[1]),sys.argv[2],sys.argv[3],float(sys.argv[4]),int(sys.argv[5])
    r=ET[n](); lampe(-.3 if n!=3 else 2.9,3.35 if n!=3 else 2.75,mat('lschirm',{1:'#ffffff',2:'#0b5a43',3:'#d42f17',4:'#ffc814'}[n],.4),y=-1.7)
    o,z,l,g=KH[form]; camera(o,z,l); s=bpy.context.scene
    rs(int(g[0]*skal),int(g[1]*skal),spp); s.render.image_settings.color_mode='RGB'
    for q in zust.split(','):
        if q=='0': tauche()
        for ob in [x for x in D.objects if x.type=='LIGHT']: D.objects.remove(ob)
        licht(q=='1'); s.render.filepath=AUS+f'/h/{form}-{n}-{q}.png'; bpy.ops.render.render(write_still=True)
