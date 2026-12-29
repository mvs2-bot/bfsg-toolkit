# Oberflächen-Daten (Farbe, Normale, Tiefe, Regionen) und neutrales Grundlicht für die Licht-Berechnung im Browser
import sys,time; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import laden
from laden import *
from bpy_extras.object_utils import world_to_camera_view
PAL=dict(sweep='#808080',front='#d42f17',front2='#b92510',putz='#f4ece0',trim='#ffffff',innen='#ffe9c4',blass='#d42f17',akzent='#ffc814',bluete='#ff8fa3',tuer='#ffc814',podest='#9fc4ff',topf='#ffc814',innenlicht=1)
LICHT=0.0
def tag(o,r): o['r']=r
def ort(o):
    bpy.context.view_layer.update(); bb=[o.matrix_world@Vector(c) for c in o.bound_box]; return [sum(v[i] for v in bb)/8 for i in range(3)]
def szene(kam,extra=None):
    C=laden.bau(PAL); laden.figuren(C)
    G=ANYBODY
    for m in D.materials:
        b=m.node_tree.nodes.get('Principled BSDF')
        if b: b.inputs['Metallic'].default_value=0
    for n,c in (('kl#2a5bd0','#2f6bff'),('rsitz','#ffffff'),('hose','#f4ece0'),('schildklar','#ffffff'),('gruen','#ffffff')):
        if n in D.materials: D.materials[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=hexrgb(c); [D.materials[n].node_tree.links.remove(l) for l in list(D.materials[n].node_tree.nodes['Principled BSDF'].inputs['Base Color'].links)]
    # Punktlichter aus dem alten Modell raus, neue weiße Lichter unten
    for o in list(D.objects):
        if o.type=='LIGHT': D.objects.remove(o)
    # Bühne entfernen, Wand dicht hinter dem Haus
    for o in list(D.objects):
        if o.type=='MESH' and o.name.startswith('sweep'): D.objects.remove(o)
    sw=mat('sweep'); prof=[(-60,-.3),(2.6,-.3)]+[(2.6+1.6*math.sin(a*math.pi/28),1.3-1.6*math.cos(a*math.pi/28)) for a in range(1,15)]+[(4.2,60)]
    v=[]
    for x in (-90,90): v+=[(x,y,z) for y,z in prof]
    k=len(prof); w=mesh('sweep',v,[(i,i+k,i+k+1,i+1) for i in range(k-1)],sw,True)
    bpy.context.view_layer.update()
    for o in list(D.objects):
        if o.type not in ('MESH','CURVE','FONT'): continue
        ms=[m.name for m in o.data.materials if m]
        if any(m.startswith('scheibe') for m in ms): D.objects.remove(o); continue
        n=o.users_collection[0].name if o.users_collection else ''
        x,y,z=ort(o); m0=ms[0] if ms else ''
        r=0
        if m0 in ('weiss','schwarz') and n[:3]=='vor': r=5        # Aufkleber: immer weiß, Text schwarz
        elif m0.startswith(('kl','hr','ht','rs','chrom','rsitz','hose','stock','fell','geschirr','nase','ohr','leine')) and n[-1:]=='1' : r=6
        elif m0=='sweep': r=0
        elif n[-1:] in '1234' and n: r=int(n[-1])
        elif z>4.0 or (3.1<z<4.05): r=3
        elif x>2.86 and z>.0 and y<.3 and m0!='kerb': r=4
        elif m0 in ('topf','blatt','blatt2') and x>3: r=4
        elif 1.38<x<2.87 and y<.3 and z>.1 and m0 not in ('pav','kerb'): r=1
        elif m0 in ('pav','kerb','plast','stone'): r=1
        else: r=2
        if m0 in ('blatt','blatt2') and x>3: r=4
        o['r']=r
    # Schild und Beschriftung in der wuchtigen Schrift
    f=D.fonts.load(G)
    for o in D.objects:
        if o.type=='FONT' and o.data.body=='Ihr Onlineshop': o.data.font=f; o.data.size=.54; o.data.space_character=1.0; o.data.extrude=.035; o['r']=3
        if o.type=='FONT' and o.data.body=='Offen': o.data.font=f; o.data.size=.19; o.data.materials[0]=mat('schwarz')
    for o in list(C['vor3'].objects): D.objects.remove(o)
    for o in list(C['vor4'].objects): D.objects.remove(o)
    C['nach3'].hide_render=C['nach4'].hide_render=False; C['overlay'].hide_render=True
    if extra: extra(C)
    regionen()
    a,b,l,g=kam; cam=camera(a,b,l)
    grundlicht()
    return C,cam,g
def regionen():
    # Regionen als eigene Ausgabekanäle
    vl=bpy.context.view_layer
    for i in range(1,7):
        a=vl.aovs.add(); a.name=f'R{i}'; a.type='VALUE'
    zw={}
    for o in D.objects:
        if 'r' not in o.keys(): continue
        r=o['r']
        for i,m in enumerate(o.data.materials):
            if not m: continue
            if (m.name,r) not in zw:
                c=m.copy(); zw[(m.name,r)]=c
                if r:
                    q=c.node_tree.nodes.new('ShaderNodeOutputAOV'); q.aov_name=f'R{r}'; q.inputs['Value'].default_value=1
            o.data.materials[i]=zw[(m.name,r)]
def grundlicht():
    # Grundlicht, neutral
    wo=D.worlds.new('w'); bpy.context.scene.world=wo; wo.use_nodes=True; bg=wo.node_tree.nodes.get('Background'); bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=.30
    welt(); ladenlicht()
def ladenlicht():
    for x in (-2.1,-.1): area((x,.35,2.95),(x,.7,.8),.9,55,sy=.3)
    for x in (-2.4,-.8,.8,2.2): point((x,1.2,3.1),14,'#ffffff',.1)
    for x in (-2.7,-.9,.9,2.7): point((x,-.55,3.95),4.5,'#ffffff',.05)
def welt():
    area((-10,-14,12),(0,0,2),6,900); area((12,-10,8),(0,0,2),9,260)
KAMS={'breit':((-8.2,-22.6,4.9),(-3.05,0,3.25),52,(1600,900)),'hoch':((-6.2,-24,6.4),(.15,0,5.1),64,(900,1350))}
def daten(name,k,w,h,skal):
    sc=bpy.context.scene; vl=bpy.context.view_layer
    vl.use_pass_z=vl.use_pass_normal=vl.use_pass_diffuse_color=True
    out=AUS+f'/g/{name}-{k}'
    r=sc.render; r.engine='CYCLES'; sc.cycles.device='CPU'; r.resolution_x=int(w*skal); r.resolution_y=int(h*skal); r.resolution_percentage=100
    sc.view_settings.view_transform='Raw'; sc.view_settings.look='None'
    # 1. Datenkanäle
    sc.cycles.samples=40; sc.cycles.use_adaptive_sampling=False; sc.cycles.max_bounces=0; sc.cycles.use_denoising=False; vl.material_override=None
    r.image_settings.media_type='MULTI_LAYER_IMAGE' if hasattr(r.image_settings,'media_type') else None
    r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'; r.filepath=out+'-g.exr'; bpy.ops.render.render(write_still=True)
    # 2. Grundlicht auf weißem Modell, entrauscht
    ov=D.materials.get('ov') or D.materials.new('ov'); ov.use_nodes=True; b=ov.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.62,.62,.62,1); b.inputs['Roughness'].default_value=1; b.inputs['Specular IOR Level'].default_value=0
    vl.material_override=ov; sc.cycles.samples=40; sc.cycles.max_bounces=5; sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'
    if hasattr(r.image_settings,'media_type'): r.image_settings.media_type='IMAGE'
    r.image_settings.file_format='OPEN_EXR'; r.filepath=out+'-e.exr'; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    import os; os.makedirs(AUS+'/g',exist_ok=True)
    name,teile,skal=sys.argv[1],sys.argv[2],float(sys.argv[3]); C,cam,g=szene(KAMS[name])
    import json
    sc=bpy.context.scene; sc.render.resolution_x,sc.render.resolution_y=g
    json.dump(dict(lens=cam.data.lens,sensor=cam.data.sensor_width,w=g[0],h=g[1],m=[list(q) for q in cam.matrix_world]),open(AUS+f'/g/{name}.json','w'))
    for k in teile.split(','):
        t=time.time()
        for i in '12': C['vor'+i].hide_render=i in k; C['nach'+i].hide_render=i not in k
        daten(name,k,*g,skal); print('zeit',name,k,time.time()-t,flush=True)
