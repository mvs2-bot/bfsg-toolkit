# Einzelteile für die Seite: Messingplatte, Klingelknöpfe, Schubladenfront, Schildrahmen (alle frontal, ohne Perspektive)
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import laden
from laden import *
from overlay import himmel,rs
def neu():
    reset(); import bl; bl._m.clear(); himmel(.55); area((-3.5,-4,5),(0,0,0),2.2,300); area((4,-5,1),(0,0,0),3,60)
def ortho(breite,w,h,name,spp=96):
    c=D.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=breite; o=link(D.objects.new('c',c)); o.location=(0,-10,0); o.rotation_euler=(math.pi/2,0,0); s=bpy.context.scene; s.camera=o
    rs(w,h,spp); s.render.film_transparent=True; s.render.image_settings.color_mode='RGBA'; s.render.filepath=AUS+f'/h/{name}.png'; bpy.ops.render.render(write_still=True)
def messing(rau=.34):
    m=mat('messing','#eabf5e',rau,metal=1); nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Anisotropic'].default_value=.6
    tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.2,1,90); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=3; n.inputs['Detail'].default_value=8
    bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.05; nt.links.new(tc.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],n.inputs['Vector']); nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal']); return m
was=sys.argv[1]
if was=='platte':
    neu(); m=messing(); box((2,.12,2),(0,0,0),m,.045); mesh('hint',[(-9,6,-9),(9,6,-9),(9,6,9),(-9,6,9)],[(0,1,2,3)],mat('w','#888888'))
    for x in (-.84,.84):
        for z in (-.84,.84):
            cyl(.05,.03,(x,-.07,z),m,(math.pi/2,0,0),bv=.01); box((.075,.02,.012),(x,-.09,z),mat('sw','#3a2a0c'),0,rot=(0,.6*x+z,0))
    D.objects.remove(D.objects['hint']); ortho(2.06,520,520,'platte')
if was in ('klingel0','klingel1'):
    an=was[-1]=='1'; neu(); m=messing(.22); lathe([(0,0),(.5,0),(.5,.05),(.47,.1),(.4,.1),(.37,.05),(0,.05)],(0,0,0),m,96,rot=(math.pi/2,0,0))
    if an: lathe([(.375,.055),(.375,.08),(.33,.08),(.33,.055)],(0,0,0),mat('gl','#ffdf6b',.3,emit=2.2),96,rot=(math.pi/2,0,0))
    k=.075 if an else .17; lathe([(.325,.0),(.325,k-.03),(.3,k),(.2,k+.018),(0,k+.024)],(0,0,0),mat('kn','#d42f17' if an else '#fbfaf6',.22,coat=.6),96,rot=(math.pi/2,0,0)); ortho(1.06,176,176,was)
if was=='lade':
    neu(); m=mat('holz','#0c5d45',.42,bump=.08,scale=26,var=.03,coat=.15); w,h=4.0,1.5
    box((w,.2,h),(0,0,0),m,.035); 
    # vertieftes Feld
    r=.17
    for x0,x1,z0,z1 in ((-w/2+.05+r,w/2-.05-r,h/2-.05-r,h/2-.05),(-w/2+.05+r,w/2-.05-r,-h/2+.05,-h/2+.05+r),(-w/2+.05,-w/2+.05+r,-h/2+.05,h/2-.05),(w/2-.05-r,w/2-.05,-h/2+.05,h/2-.05)): b2(x0,x1,-.16,-.05,z0,z1,m,.03)
    ortho(4.04,1010,384,'lade')
if was=='knauf':
    neu(); m=messing(.2); lathe([(0,0),(.3,0),(.3,.03),(.15,.06),(.12,.16),(.2,.24),(.3,.3),(.33,.38),(.3,.47),(.18,.53),(0,.55)],(0,0,0),m,96,rot=(math.pi/2,0,0)); ortho(.7,200,200,'knauf')
