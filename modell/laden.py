import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from bl import *
import json
def scheibe():
    m=D.materials.new('scheibe'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    o=nt.nodes.new('ShaderNodeOutputMaterial'); mx=nt.nodes.new('ShaderNodeMixShader'); t=nt.nodes.new('ShaderNodeBsdfTransparent'); g=nt.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.02
    lw=nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value=.12
    nt.links.new(lw.outputs['Fresnel'],mx.inputs[0]); nt.links.new(t.outputs[0],mx.inputs[1]); nt.links.new(g.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],o.inputs[0]); return m
def bau(P):
    reset(); import bl; bl._m.clear(); random.seed(7)
    s=bpy.context.scene;     F=ANYBODY; A=ATKINSON
    C={}
    for n in ['vor1','nach1','vor2','nach2','vor3','nach3','vor4','nach4','overlay']:
        C[n]=D.collections.new(n); s.collection.children.link(C[n])
    sweep=mat('sweep',P['sweep'],.9,var=.02)
    pav=mat('pav','#b9b2a6',.8,bump=.35,scale=90,var=.12); kerb=mat('kerb','#8f8a82',.8,bump=.4,scale=70,var=.1)
    wood=mat('wood',P['front'],.38,bump=.12,scale=35,var=.05,coat=.25); woodd=mat('woodd',P['front2'],.45,bump=.12,scale=35,var=.05)
    plast=mat('plast',P['putz'],.85,bump=.5,scale=45,var=.05); trim=mat('trim',P['trim'],.5,bump=.1,var=.03)
    stone=mat('stone','#5d5a57',.6,bump=.3,scale=50,var=.15); glass=scheibe()
    brass=mat('brass','#d9a441',.22,metal=1); iron=mat('iron','#23262a',.4,metal=.6); inn=mat('inn',P['innen'],.8,var=.04); floorm=mat('floorm','#8a5a36',.45,bump=.15,scale=20,var=.15)
    karton=mat('karton','#b98a56',.85,bump=.25,scale=80,var=.08); weiss=mat('weiss','#fbfaf6',.6); schwarz=mat('schwarz','#16181a',.6); tape=mat('tape','#d8b67e',.3)
    red=mat('red',P['akzent'],.55,var=.03); creme=mat('creme','#fff4e0',.6)
    # Bühne (Hohlkehle)
    v=[];f=[];prof=[(-60,0),(6,0)]+[(6+7*math.sin(a*math.pi/2/10),7-7*math.cos(a*math.pi/2/10)) for a in range(1,11)]+[(13,60)]
    for x in (-90,90):
        v+= [(x,y,z-.3) for y,z in prof]
    k=len(prof); f=[(i,i+k,i+k+1,i+1) for i in range(k-1)]; mesh('sweep',v,f,sweep,True)
    # Gehweg als Modellplatte
    b2(-4.35,4.35,-3.5,2.9,-.3,-.03,kerb,.02)
    for i in range(14):
        for j in range(10):
            x=-4.3+i*.6145; y=-3.45+j*.36
            if y>.0: continue
            off=.3 if j%2 else 0
            b2(max(-4.3,x-off)+.008,min(4.3,x+.6-off),y+.008,y+.35,-.05,random.uniform(-.004,.004),pav,.012)
        
    b2(-4.3,4.3,.15,2.85,-.05,0,pav,.01)
    # Baukörper
    fz=.32
    b2(-3.5,3.5,.02,2.6,0,fz,stone,.01); b2(-3.42,3.42,.1,2.5,fz,fz+.02,floorm,0)
    b2(-3.5,3.5,2.5,2.6,fz,6.7,plast,.01); b2(-3.42,3.42,2.44,2.5,fz,3.6,inn,0)
    b2(-3.5,-3.38,0,2.6,fz,6.7,plast,.01); b2(3.38,3.5,0,2.6,fz,6.7,plast,.01)
    b2(-3.42,3.42,.05,2.5,3.45,3.6,inn,0); b2(-3.42,3.42,.05,2.5,6.45,6.6,plast,0)
    # Ladenfront Holz
    def pil(x0,x1):
        b2(x0,x1,-.1,.12,.0,3.15,wood,.015); b2(x0-.03,x1+.03,-.15,.12,0,.42,woodd,.015); b2(x0-.03,x1+.03,-.16,.12,3.0,3.15,wood,.02)
        b2(x0+.07,x1-.07,-.115,-.09,.6,2.85,woodd,.01)
    pil(-3.5,-3.12); pil(1.02,1.4); pil(2.86,3.5)
    b2(-3.12,1.02,-.06,.14,0,.72,woodd,.01)
    for i in range(4):
        x=-3.05+i*1.02; b2(x+.03,x+.95,-.085,-.05,.12,.6,wood,.015)
    b2(-3.14,1.04,-.17,.16,.72,.79,trim,.015)
    # Rahmen Schaufenster
    for x in (-3.12,-1.09,.94): b2(x,x+.08,-.03,.06,.79,3.0,wood,.01)
    b2(-3.12,1.02,-.03,.06,2.92,3.02,wood,.01); b2(-3.04,.94,-.0,.01,.79,2.92,glass,0)
    b2(-3.12,1.02,-.03,.06,2.42,2.47,wood,.008)
    # Sims und Schildträger
    b2(-3.5,3.5,-.14,.12,3.15,3.86,wood,.015); b2(-3.6,3.6,-.32,.12,3.86,3.96,trim,.02); b2(-3.55,3.55,-.24,.12,3.8,3.87,trim,.02); b2(-3.5,3.5,-.19,.1,3.12,3.17,trim,.012)
    b2(-3.36,3.36,-.165,-.13,3.24,3.74,woodd,.01)
    text('Ihr Onlineshop',.56,(0,-.185,3.47),mat('schildblass',P['blass'],.5),F,.02,bv=.004,col=C['vor3'])
    text('Ihr Onlineshop',.56,(0,-.185,3.47),mat('schildklar','#fff1cf',.35,emit=.35),F,.03,bv=.005,col=C['nach3'])
    for x in (-2.7,-.9,.9,2.7):
        tube([(x,-.1,4.12),(x,-.35,4.22),(x,-.55,4.08)],.014,iron,col=None); lathe([(.02,.1),(.03,.09),(.1,.0),(.105,-.02),(.1,-.02),(.0,.05)],(x,-.56,4.0),iron,32)
        l=point((x,-.55,3.95),7,'#ffd08a',.05,C['nach3'])
    # Obergeschoss
    def wand(z0,z1,oeff):
        xs=-3.5
        for (a,b,u,o) in oeff+[(3.5,3.5,0,0)]:
            b2(xs,a,-.02,.12,z0,z1,plast,0)
            if b>a: b2(a,b,-.02,.12,z0,u,plast,0); b2(a,b,-.02,.12,o,z1,plast,0)
            xs=b
    fen=[(-2.75,-1.75,4.55,6.0),(-.5,.5,4.55,6.0),(1.75,2.75,4.55,6.0)]
    wand(3.9,6.7,fen); stoff=mat('stoff','#f3e6d3',.9,bump=.2,scale=30)
    for a,b,u,o in fen:
        b2(a-.12,b+.12,-.09,0,o,o+.16,trim,.012); b2(a-.1,a,-.06,0,u,o,trim,.01); b2(b,b+.1,-.06,0,u,o,trim,.01); b2(a-.16,b+.16,-.17,.05,u-.08,u,trim,.015)
        b2(a,b,.1,.13,u,o,mat('dunkel','#2c2a33',.12,coat=.6),0)
        for x in (a,(a+b)/2-.025,b-.05): b2(x,x+.05,.04,.09,u,o,creme,.006)
        for z in (u,u+.95,o-.05): b2(a,b,.045,.085,z,z+.05,creme,.006)
        for x in (a+.06,b-.3):
            for q in range(4): cyl(.035,o-u-.1,(x+q*.065,.095,(u+o)/2),stoff,n=12,bv=0)
        b2(a-.02,b+.02,-.28,-.06,u,u+.18,red,.012)
        blatt=mat('blatt','#2f6b3a',.6,var=.25); bl2=mat('blatt2','#54934b',.6,var=.2)
        for q in range(46):
            x=random.uniform(a+.03,b-.03); ball(random.uniform(.035,.065),(x,random.uniform(-.25,-.1),u+.2+random.uniform(-.02,.09)),random.choice([blatt,bl2,blatt]),n=8)
        for q in range(14): ball(.032,(random.uniform(a+.03,b-.03),random.uniform(-.3,-.14),u+.27+random.uniform(-.05,.06)),random.choice([mat('bluete',P['bluete'],.6),creme]),n=8)
    b2(-3.62,3.62,-.2,2.72,6.7,6.82,trim,.02); b2(-3.7,3.7,-.3,2.8,6.82,6.92,trim,.02); b2(-3.56,3.56,-.1,2.66,6.6,6.7,trim,.015)
    for i in range(24): b2(-3.45+i*.3-.05,-3.45+i*.3+.05,-.17,0,6.52,6.7,trim,.01)
    # Markise
    n=18; W=4.24; x0=-3.17
    for i in range(n):
        a=x0+W*i/n; b=x0+W*(i+1)/n; m=red if i%2==0 else creme; yb,zb,yf,zf=-.17,3.12,-1.05,2.66
        mesh('m',[(a,yb,zb),(b,yb,zb),(b,yf,zf),(a,yf,zf),(a,yb,zb-.02),(b,yb,zb-.02),(b,yf,zf-.02),(a,yf,zf-.02)],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m)
        pts=[(a,yf,zf)]; g=8
        low=[(a+(b-a)*q/g, yf-.004, zf-.13-.06*math.sin(math.pi*q/g)) for q in range(g+1)]
        v=[(a,yf-.004,zf),(b,yf-.004,zf)]+low[::-1]; v2=[(x,y+.012,z) for x,y,z in v]; k=len(v)
        mesh('v',v+v2,[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i2,k+i2,k+(i2+1)%k,(i2+1)%k) for i2 in range(k)],m)
    rod((x0,-1.04,2.655),(x0+W,-1.04,2.655),.018,brass)
    for x in (x0+.03,x0+W-.03): rod((x,-.1,2.5),(x,-1.03,2.655),.013,iron)
    # Tür
    tx0,tx1=1.4,2.86
    b2(tx0,tx1,-.02,.1,2.62,3.0,wood,.01); b2(tx0+.1,tx1-.1,.02,.04,2.66,2.95,glass,0)
    for a,b in ((tx0,tx0+.1),(tx1-.1,tx1)): b2(a,b,-.04,.12,fz,3.0,wood,.01)
    dx0,dx1=tx0+.1,tx1-.1; tuer=mat('tuer',P['tuer'],.35,coat=.4,var=.04)
    for a,b,u,o in ((dx0,dx0+.14,fz+.03,2.6),(dx1-.14,dx1,fz+.03,2.6),(dx0+.139,dx1-.139,fz+.03,fz+.62),(dx0+.139,dx1-.139,2.44,2.6)): b2(a,b,.02,.08,u,o,tuer,.01)
    b2(dx0+.2,dx1-.2,.0,.03,fz+.14,fz+.52,tuer,.02); b2(dx0+.14,dx1-.14,.045,.052,fz+.62,2.44,glass,0)
    b2(tx0,tx1,-.12,.12,fz-.0,fz+.03,brass,.004)
    # Barriere 1: Tür ohne Klinke, nur Aufkleber "Button"; danach Griff
    mx=(dx0+dx1)/2
    b2(mx-.27,mx+.27,.03,.042,1.62,1.82,weiss,.004,col=C['vor1']); text('Button',.15,(mx,.026,1.72),schwarz,A,.001,col=C['vor1'])
    tube([(dx0+.075,.02,1.15),(dx0+.075,-.09,1.2),(dx0+.075,-.1,1.45),(dx0+.075,-.09,1.7),(dx0+.075,.02,1.75)],.026,brass,C['nach1'])
    b2(dx0+.03,dx0+.12,.005,.025,1.05,1.85,brass,.006,col=C['nach1'])
    b2(mx-.36,mx+.36,.03,.042,1.55,1.87,mat('gruen','#0c4a35',.5),.01,col=C['nach1']); text('Offen',.2,(mx,.026,1.71),creme,F,.001,col=C['nach1'])
    # Stufen (immer), Rampe (nachher)
    st=mat('stufe','#a49d92',.75,bump=.35,scale=60,var=.1)
    b2(1.2,3.06,-.62,-.1,0,.16,st,.015,col=C['vor1']); b2(1.2,3.06,-.36,-.1,.16,.32,st,.015,col=C['vor1'])
    # Podest + Rampe 5,3 m bei 0,32 m Höhe = 6 %
    b2(1.2,3.3,-1.75,-.18,0,.3,st,.015,col=C['nach1'])
    rx0,rx1=-4.1,1.2; y0,y1=-1.72,-.42
    mesh('rampe',[(rx0,y0,0.0),(rx1,y0,0),(rx1,y1,0),(rx0,y1,0),(rx1,y0,.3),(rx1,y1,.3)],[(0,1,4),(3,5,2),(0,4,5,3),(1,2,5,4)],st,col=C['nach1'])
    zr=lambda x: max(0,min(.3,(x-rx0)/(rx1-rx0)*.3))
    for i in range(20):
        x=rx0+.2+i*.26; b=b2(x,x+.05,y0+.1,y1-.1,zr(x)-.02,zr(x)+.014,mat('noppe','#e8e2d6',.6),.004,col=C['nach1'])
    gel=mat('gelaender',P['akzent'],.35,coat=.4)
    for yy in (y0+.04,):
        poly([(rx0+.1,yy,zr(rx0)+.9),(rx1,yy,1.2),(3.26,yy,1.2)],.026,gel,C['nach1']); poly([(rx0+.1,yy,zr(rx0)+.6),(rx1,yy,.9),(3.26,yy,.9)],.018,gel,C['nach1'])
        for x in (rx0+.1,-2.8,-1.5,-.2,1.2,2.2,3.26): rod((x,yy,zr(x)-.02),(x,yy,zr(x)+.9),.02,gel,C['nach1'])
    # Barriere 4: Klingelschild ohne Beschriftung
    kx,kz=3.18,1.55
    for c in ('vor4','nach4'):
        b2(kx-.24,kx+.24,-.15,-.11,kz-.48,kz+.48,brass,.012,col=C[c])
        for i,t in enumerate(['Vorname','Nachname','E-Mail','Straße']):
            z=kz+.33-i*.22
            cyl(.034,.03,(kx+.165,-.16,z),mat('knopfk','#efece4',.3),(math.pi/2,0,0),col=C[c])
            b2(kx-.2,kx+.105,-.156,-.148,z-.06,z+.06,weiss,.004,col=C[c])
            if c=='nach4': text(t,.074,(kx-.045,-.158,z-.002),schwarz,A,.001,col=C[c])
    # Barriere 2: Kartons mit Dateinamen / danach echte Ware
    b2(-3.04,.94,.1,1.15,.72,.8,creme,.006)
    def kart(x,y,z,w,d,h,t,ro=0,c='vor2',g=.105):
        o=box((w,d,h),(x,y,z+h/2),karton,.008,rot=(0,0,ro),col=C[c]); 
        def loc(px,py,pz): 
            ca,sa=math.cos(ro),math.sin(ro); return (x+px*ca-py*sa,y+px*sa+py*ca,z+h/2+pz)
        box((w+.002,.05,.002),loc(0,0,h/2+.001),tape,0,rot=(0,0,ro),col=C[c])
        ew=min(w*.88,len(t)*g*.56+.06)
        box((ew,.004,g*1.7),loc(0,-d/2-.003,0),weiss,0,rot=(0,0,ro),col=C[c])
        text(t,g,loc(0,-d/2-.007,-.004),schwarz,A,.0005,rot=(math.pi/2,0,ro),col=C[c])
    Z=.8
    kart(-2.45,.55,Z,.98,.6,.62,'IMG_4711.jpg',.06); kart(-2.5,.58,Z+.62,.74,.5,.46,'DSC_0042.JPG',-.09,g=.085)
    kart(-1.5,.5,Z,.66,.5,.88,'bild3.png',-.05); kart(-.55,.55,Z,.95,.6,.5,'Unbenannt-1',.04,g=.12); kart(-.5,.6,Z+.5,.78,.5,.52,'IMG_4712.jpg',-.07,g=.09)
    kart(.45,.5,Z,.7,.5,.74,'foto.jpeg',.09,g=.105); kart(-2.48,.6,Z+1.08,.55,.4,.34,'0815.png',.1,g=.09)
    # Ware: Kanne, Vase, Lampe, Ball, Koffer, Hocker, Teddy-Ersatz (Kreisel), Schuhe weggelassen
    c=C['nach2']
    def podest(x,y,w,h,m): b2(x-w/2,x+w/2,y-.25,y+.25,Z,Z+h,m,.012,col=c)
    pm=mat('podest',P['podest'],.6); podest(-2.55,.6,.7,.35,pm); podest(-1.5,.7,.6,.62,creme); podest(-.45,.6,.85,.22,pm); podest(.5,.65,.55,.45,creme)
    em=mat('email','#e8412c',.15,coat=1); bl_=mat('blau','#2a5bd0',.2,coat=.8); ge=mat('gelb','#f5b81d',.3,coat=.5); gr=mat('gruenw','#1d7a55',.25,coat=.8)
    # Kanne
    K=(-2.55,.55,Z+.35); lathe([(0,0),(.2,0),(.23,.03),(.235,.12),(.2,.3),(.14,.4),(.13,.42),(.135,.43),(.1,.46),(.03,.49),(.03,.52),(.045,.55),(.0,.585)],K,em,col=c)
    tube([(K[0]+.2,K[1],K[2]+.1),(K[0]+.32,K[1],K[2]+.2),(K[0]+.36,K[1],K[2]+.36),(K[0]+.42,K[1],K[2]+.41)],.028,em,c); tube([(K[0]-.17,K[1],K[2]+.36),(K[0]-.33,K[1],K[2]+.36),(K[0]-.35,K[1],K[2]+.2),(K[0]-.22,K[1],K[2]+.1)],.02,schwarz,c)
    # Vase mit Zweigen
    lathe([(0,0),(.11,0),(.17,.1),(.18,.22),(.1,.38),(.07,.46),(.1,.52),(.09,.52),(.06,.46)],(-1.5,.68,Z+.62),bl_,col=c)
    for a in range(6):
        w=a*1.05; e=(-1.5+.2*math.cos(w),.68+.15*math.sin(w),Z+1.45+.1*math.sin(a*2)); tube([(-1.5,.68,Z+1.05),(-1.5+.06*math.cos(w),.68+.05*math.sin(w),Z+1.25),e],.007,blatt,c)
        for q in range(5): ball(.035,(e[0]+random.uniform(-.06,.06),e[1]+random.uniform(-.05,.05),e[2]-random.uniform(0,.2)),ge,c,n=10)
    # Lampe
    L=(-.3,.62,Z+.22); lathe([(0,0),(.16,0),(.16,.02),(.02,.04),(.018,.5),(0,.5)],L,brass,col=c); lathe([(.28,.42),(.13,.75),(.125,.75),(.275,.42)],L,mat('schirm','#fff0cf',.8,emit=1.6),col=c)
    # Ball + Bauklötze
    ball(.2,(-.85,.35,Z+.2),em,c); ring=lathe([(.203,-.05),(.206,0),(.203,.05)],(-.85,.35,Z+.2),creme,rot=(.5,.3,0),col=c)
    for i,(m_,r_) in enumerate([(ge,.0),(bl_,.3),(gr,-.2)]): box((.2,.2,.2),(-2.02,.42,Z+.1+.2*i),m_,.015,rot=(0,0,r_),col=c)
    # Koffer
    ko=mat('leder','#7a3b22',.45,bump=.2,scale=60); box((.72,.26,.46),(.42,.32,Z+.23),ko,.04,rot=(0,0,.15),col=c); tube([(.3,.3,Z+.46),(.33,.3,Z+.54),(.52,.33,Z+.54),(.55,.33,Z+.46)],.018,schwarz,c)
    for q in (-.2,.2): box((.05,.275,.475),(.42+q,.32+q*.15,Z+.23),mat('riemen','#d9a15c',.5),.005,rot=(0,0,.15),col=c)
    # Standuhr-Wecker
    U=(.52,.68,Z+.45+.2); cyl(.19,.12,U,gr,(math.pi/2,0,0),n=48,bv=.02,col=c); cyl(.16,.01,(U[0],U[1]-.063,U[2]),weiss,(math.pi/2,0,0),n=48,bv=0,col=c)
    rod((U[0],U[1]-.075,U[2]),(U[0]+.07,U[1]-.075,U[2]+.06),.008,schwarz,c); rod((U[0],U[1]-.075,U[2]),(U[0]-.03,U[1]-.075,U[2]+.12),.006,schwarz,c)
    for q in (-.1,.1): ball(.055,(U[0]+q,U[1],U[2]+.21),brass,c)
    # Preisschilder nachher
    for x,t in ((-2.85,'Teekanne, rot'),(-1.5,'Vase, blau'),(-.35,'Lampe, 40 cm'),(.4,'Koffer, braun')):
        w=len(t)*.05+.06; box((w,.01,.13),(x if x>-2.8 else -2.6,.13,Z+.075),weiss,.003,rot=(-.25,0,0),col=c); text(t,.085,(x if x>-2.8 else -2.6,.12,Z+.075),schwarz,A,.0005,rot=(math.pi/2-.25,0,0),col=c)
    # Rückwand-Regal
    for z in (1.5,2.1,2.7):
        b2(-3.2,3.2,2.12,2.44,z,z+.04,floorm,.004)
        x=-3.05
        while x<3.0:
            w=random.uniform(.16,.34); h=random.uniform(.18,.42)
            box((w,.2,h),(x+w/2,2.26,z+.04+h/2),karton,.006,col=C['vor2'])
            box((w,.2,h),(x+w/2,2.26,z+.04+h/2),random.choice([em,bl_,ge,gr,creme,ko]),.02,col=C['nach2']); x+=w+random.uniform(.03,.16)
    for x in (-2.4,-.8,.8,2.2):
        point((x,1.2,3.1),P['innenlicht'],'#ffc777',.1)
        rod((x,1.2,3.15),(x,1.2,3.45),.008,iron); ball(.09,(x,1.2,3.1),mat('birne','#ffe2ae',.5,emit=6))
    for x in (-2.1,-.1):
        l=area((x,.35,2.95),(x,.7,.8),.9,P['innenlicht']*1.1,'#ffdfae',.3)
    # Laterne, Fahrradbügel, Pflanzkübel
    tm=mat('topf',P['topf'],.7,bump=.2)
    lathe([(0,0),(.2,0),(.27,.45),(.3,.45),(.3,.5),(.24,.5),(.22,.42),(0,.42)],(3.75,-.55,0),tm)
    for q in range(90):
        a=random.uniform(0,6.28); h=random.uniform(0,1); r=.3*math.sqrt(random.random())*(1.15-h*.75); ball(random.uniform(.05,.09),(3.75+r*math.cos(a),-.55+r*math.sin(a),.6+h*.95),random.choice([blatt,bl2]),n=8)
    return C
def zustand(C,nach=(),overlay=False):
    for i in '1234':
        C['vor'+i].hide_render=(i in nach); C['nach'+i].hide_render=(i not in nach)
    C['overlay'].hide_render=not overlay
PALETTEN={
 'gruen':dict(sweep='#0f4a39',front='#e79aa0',front2='#d98088',putz='#f3ddcf',trim='#fff3e2',innen='#f5e2c0',blass='#e3959b',akzent='#e2412b',bluete='#f07a8c',tuer='#e2412b',podest='#f0a7ab',topf='#e2412b',innenlicht=38),
 'rosa':dict(sweep='#f2aeb0',front='#0f4a39',front2='#0c3d2f',putz='#f7e3d0',trim='#fff3e2',innen='#f5e2c0',blass='#1b5a47',akzent='#e2412b',bluete='#f07a8c',tuer='#e2412b',podest='#f0a7ab',topf='#e2412b',innenlicht=38),
 'himmel':dict(sweep='#8fc7e8',front='#c8321f',front2='#a92716',putz='#f7e9d4',trim='#fff6e8',innen='#f5e2c0',blass='#c0402f',akzent='#f5b81d',bluete='#f5b81d',tuer='#123a63',podest='#8fc7e8',topf='#123a63',innenlicht=38),
}
def licht(P):
    w=D.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True
    bg=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    o=w.node_tree.nodes.get('World Output') or w.node_tree.nodes.new('ShaderNodeOutputWorld'); w.node_tree.links.new(bg.outputs[0],o.inputs[0])
    bg.inputs[0].default_value=hexrgb('#dfe9f5'); bg.inputs[1].default_value=.45
    area((-11,-13,12),(0,0,2),3.2,3600,'#ffe6c4'); area((12,-12,7),(0,0,2),9,700,'#cfe0ff')
# Holzfiguren (Kegelfiguren), blicken zur Tür
def figur(x,y,z,kleid,haar,haut,col,h=1.0,rot=0,art='kurz'):
    kl=mat('kl'+kleid,kleid,.45,coat=.3,var=.03); hr=mat('hr'+haar,haar,.5,coat=.3); ht=mat('ht'+haut,haut,.5,coat=.3)
    body=[(0,0),(.2,0),(.215,.03),(.21,.3),(.185,.62),(.15,.84),(.1,.95),(.07,.99),(0,1.0)]
    lathe([(r*h,q*h) for r,q in body],(x,y,z),kl,48,col=col,sub=1)
    ball(.165*h,(x,y,z+1.12*h),ht,col)
    c,s=math.cos(rot),math.sin(rot)
    # Haar: Halbkugel, zum Betrachter hin tiefer
    lathe([(.172*h*math.sin(a*math.pi/2/12*(1.15)),.172*h*math.cos(a*math.pi/2/12*1.15)) for a in range(13)],(x,y,z+1.12*h),hr,48,rot=(.45*c,.45*s,0),col=col)
    if art=='dutt': ball(.075*h,(x-.02*s,y-.1*c,z+1.29*h),hr,col)
def arm(a,b,m,col,r=.042): 
    rod(a,b,r,m,col); ball(r*1.05,a,m,col,n=16); ball(r*1.15,b,m,col,n=16)
def rollstuhl(x,y,z,dx,dz,col):
    # Blickrichtung +x
    ir=mat('rs','#22262b',.35,metal=.3); ch=mat('chrom','#cfd3d6',.15,metal=1); ro=mat('rsitz','#0f4a39',.6)
    def p(a,b,c): return (x+a,y+b,z+c+a*dz)
    for sy in (-.27,.27):
        o=lathe([(.285,-.02),(.31,-.02),(.31,.02),(.285,.02),(.285,-.02)],p(-.04,sy,.31),ir,48,rot=(math.pi/2,0,0),col=col)
        lathe([(.25,-.006),(.262,-.006),(.262,.006),(.25,.006),(.25,-.006)],p(-.04,sy*1.13,.31),ch,48,rot=(math.pi/2,0,0),col=col)
        for q in range(8):
            a=q*math.pi/8; rod(p(-.04-.28*math.cos(a),sy,.31-.28*math.sin(a)),p(-.04+.28*math.cos(a),sy,.31+.28*math.sin(a)),.005,ch,col,8)
        cyl(.07,.03,p(.36,sy*.8,.07),ir,(math.pi/2,0,0),col=col); poly([p(-.28,sy*.8,1.02),p(-.22,sy*.8,.46),p(.26,sy*.8,.46),p(.36,sy*.8,.12)],.016,ch,col)
        rod(p(-.38,sy*.8,1.02),p(-.28,sy*.8,1.02),.02,ir,col)
    box((.48,.42,.05),p(0,0,.47),ro,.015,col=col); box((.05,.42,.42),p(-.25,0,.75),ro,.015,rot=(0,-.1,0),col=col); box((.2,.34,.02),p(.42,0,.12),ir,.005,col=col)
def sitzend(x,y,z,kleid,haar,haut,col,dz=0):
    kl=mat('kl'+kleid,kleid,.45,coat=.3,var=.03); hr=mat('hr'+haar,haar,.5,coat=.3); ht=mat('ht'+haut,haut,.5,coat=.3); ho=mat('hose','#33415c',.5,coat=.2)
    lathe([(0,0),(.17,0),(.185,.1),(.17,.3),(.13,.45),(.08,.52),(0,.54)],(x-.06,y,z+.48),kl,48,col=col,sub=1)
    for sy in (-.09,.09): arm((x+.02,y+sy,z+.57),(x+.33,y+sy,z+.56),ho,col,.075); arm((x+.33,y+sy,z+.56),(x+.4,y+sy,z+.2),ho,col,.06)
    ball(.16,(x-.06,y,z+1.16),ht,col)
    lathe([(.168*math.sin(a*math.pi/24*1.15),.168*math.cos(a*math.pi/24*1.15)) for a in range(13)],(x-.06,y,z+1.16),hr,48,rot=(0,-.45,0),col=col)
    for sy in (-.2,.2): arm((x-.05,y+sy*.8,z+.86),(x+.12,y+sy*1.25,z+.6),kl,col,.045)
def hund(x,y,z,col,ang=0):
    f=mat('fell','#d9a45f',.7,bump=.3,scale=80); g=mat('geschirr','#e2412b',.5); w=mat('nase','#1b1b1d',.4)
    c,s=math.cos(ang),math.sin(ang)
    P=lambda a,b,h:(x+a*c-b*s,y+a*s+b*c,z+h)
    arm(P(-.2,0,.4),P(.2,0,.42),f,col,.125); ball(.12,P(.34,0,.62),f,col); arm(P(.38,0,.59),P(.5,0,.57),f,col,.055); ball(.026,P(.56,0,.59),w,col); arm(P(.2,0,.45),P(.31,0,.58),f,col,.08)
    for sy in (-.1,.1): 
        ball(.05,P(.3,sy,.63),mat('ohr','#a8743a',.7),col,sq=1.6)
        for a in (-.24,.2): arm(P(a,sy*.7,.35),P(a,sy*.7,.05),f,col,.045)
    tube([P(-.31,0,.45),P(-.42,0,.55),P(-.44,0,.68)],.028,f,col)
    lathe([(.134,-.03),(.138,0),(.134,.03)],P(.1,0,.415),g,32,rot=(0,math.pi/2,ang),col=col)
    return P(.05,0,.55)
def figuren(C):
    v,n=C['vor1'],C['nach1']
    # vorher: beide stehen vor den Stufen
    for col,(x,y,z,hx,hy,ha) in ((v,(1.45,-1.45,0,1.05,-1.75,.9)),(n,(1.72,-.62,.3,0,0,0))):
        figur(x,y,z,'#f5b81d','#4a2b1a','#f0c39b',col,1.12,art='dutt'); g=mat('klf5b81d','#f5b81d',.45)
        ws=mat('stock','#ffffff',.3); rt=mat('stockr','#e2412b',.4)
        a=(x+.2,y-.08,z+.86); b=(x+.36,y+.12,z+.66); arm(a,b,g,col); e=(x+.55,y+.52,z+.03); e2=tuple(b[i]+(e[i]-b[i])*.8 for i in range(3)); rod(b,e2,.014,ws,col); rod(e2,e,.014,rt,col)
        if col is v:
            q=hund(x-.62,y-.05,z,col,1.1); arm((x-.2,y-.08,z+.86),(x-.36,y-.05,z+.7),g,col); rod((x-.36,y-.05,z+.7),q,.012,mat('leine','#22262b',.5),col)
    q=hund(1.32+.0,-.95,.3,n,1.2); arm((1.52,-.7,1.16),(1.44,-.8,1.0),mat('klf5b81d','#f5b81d'),n); rod((1.44,-.8,1.0),q,.012,mat('leine','#22262b',.5),n)
    rollstuhl(-.35,-2.25,0,1,0,v); sitzend(-.35,-2.25,0,'#2a5bd0','#1c1c1f','#8a5a3c',v)
    X=-.75; zr=(X+4.1)/5.3*.3; rollstuhl(X,-1.02,zr,1,.0566,n); sitzend(X,-1.02,zr,'#2a5bd0','#1c1c1f','#8a5a3c',n)
KAM={'breit':((-8.2,-22.6,4.9),(-2.55,0,3.3),58,(2400,1350)),'hoch':((-7.0,-24,6.2),(.15,0,4.75),66,(1000,1500))}
def start(k):
    P=PALETTEN['gruen']; C=bau(P); figuren(C); licht(P); a,b,l,g=KAM[k]; camera(a,b,l); return C,g
