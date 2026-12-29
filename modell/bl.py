# Hilfsfunktionen für Blender-Szenen
import bpy, math, random, os
from mathutils import Vector
D=bpy.data
HIER=os.path.dirname(os.path.abspath(__file__)); AUS=HIER+'/aus'   # Rechenergebnisse, nicht im Repo
ANYBODY=HIER+'/aus/schrift/anybody.ttf'; ATKINSON=HIER+'/aus/schrift/atkinson.ttf'   # erzeugt schrift.py
for o in ('g','h','o'): os.makedirs(AUS+'/'+o,exist_ok=True)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def hexrgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for x in c)+(1,)
_m={}
def mat(name,col='#888888',rough=.55,metal=0,bump=0,scale=60,emit=0,trans=0,coat=0,var=0,alpha=1,ior=1.45):
    if name in _m: return _m[name]
    m=D.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes.get('Principled BSDF')
    if b is None:
        b=nt.nodes.new('ShaderNodeBsdfPrincipled'); o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(b.outputs[0],o.inputs[0])
    c=hexrgb(col); b.inputs['Base Color'].default_value=c
    b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['IOR'].default_value=ior
    if trans: b.inputs['Transmission Weight'].default_value=trans
    if coat: b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12
    if emit: b.inputs['Emission Color'].default_value=c; b.inputs['Emission Strength'].default_value=emit
    if bump or var:
        tc=nt.nodes.new('ShaderNodeTexCoord'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=6
        nt.links.new(tc.outputs['Object'],n.inputs['Vector'])
        if bump:
            bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.01
            nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
        if var:
            n2=nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=1.7; n2.inputs['Detail'].default_value=5
            nt.links.new(tc.outputs['Object'],n2.inputs['Vector'])
            r=nt.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=.3; r.inputs[2].default_value=.7; r.inputs[3].default_value=1-var; r.inputs[4].default_value=1+var
            nt.links.new(n2.outputs[0],r.inputs[0])
            mx=nt.nodes.new('ShaderNodeVectorMath'); mx.operation='SCALE'; mx.inputs[0].default_value=c[:3]
            nt.links.new(r.outputs[0],mx.inputs['Scale']); nt.links.new(mx.outputs[0],b.inputs['Base Color'])
    _m[name]=m; return m
def link(o,col=None):
    (col or bpy.context.scene.collection).objects.link(o); return o
def mesh(name,v,f,m=None,smooth=False,col=None):
    me=D.meshes.new(name); me.from_pydata(v,[],f); me.update()
    if smooth:
        for p in me.polygons: p.use_smooth=True
    o=D.objects.new(name,me)
    if m: me.materials.append(m)
    return link(o,col)
def bevel(o,w=.01,seg=3):
    if w:
        b=o.modifiers.new('b','BEVEL'); b.width=w; b.segments=seg; b.limit_method='ANGLE'
        for p in o.data.polygons: p.use_smooth=True
        w2=o.modifiers.new('n','WEIGHTED_NORMAL'); w2.keep_sharp=True
    return o
def box(size,loc,m,bv=.01,name='box',rot=(0,0,0),col=None):
    x,y,z=[s/2 for s in size]
    v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    f=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    o=mesh(name,v,f,m,col=col); o.location=loc; o.rotation_euler=rot; return bevel(o,min(bv,min(size)*.45) if bv else 0)
def b2(x0,x1,y0,y1,z0,z1,m,bv=.01,**k):
    return box((x1-x0,y1-y0,z1-z0),((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),m,bv,**k)
def cyl(r,h,loc,m,rot=(0,0,0),n=32,bv=.004,r2=None,name='cyl',col=None):
    r2=r if r2 is None else r2; v=[];f=[]
    for i in range(n):
        a=2*math.pi*i/n; v.append((r*math.cos(a),r*math.sin(a),-h/2))
    for i in range(n):
        a=2*math.pi*i/n; v.append((r2*math.cos(a),r2*math.sin(a),h/2))
    f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
    o=mesh(name,v,f,m,col=col); o.location=loc; o.rotation_euler=rot; return bevel(o,bv,2)
def rod(a,b,r,m,col=None,n=16):
    a=Vector(a);b=Vector(b);d=b-a
    o=cyl(r,d.length,(a+b)/2,m,n=n,bv=0,col=col); o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    return o
def tube(pts,r,m,col=None,cyc=False):
    c=D.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=5; c.resolution_u=10; c.use_fill_caps=True
    s=c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1); s.use_cyclic_u=cyc
    for p,q in zip(s.bezier_points,pts): p.co=q; p.handle_left_type=p.handle_right_type='AUTO'
    c.materials.append(m); return link(D.objects.new('t',c),col)
def poly(pts,r,m,col=None):
    c=D.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=5; c.use_fill_caps=True
    s=c.splines.new('POLY'); s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts): p.co=(*q,1)
    c.materials.append(m); return link(D.objects.new('t',c),col)
def lathe(prof,loc,m,n=64,scale=1,rot=(0,0,0),col=None,sub=0):
    v=[];f=[];k=len(prof)
    for i in range(n):
        a=2*math.pi*i/n
        for r,z in prof: v.append((max(r,.0002)*math.cos(a)*scale,max(r,.0002)*math.sin(a)*scale,z*scale))
    for i in range(n):
        j=(i+1)%n
        for q in range(k-1): f.append((i*k+q,j*k+q,j*k+q+1,i*k+q+1))
    o=mesh('lathe',v,f,m,True,col=col); o.location=loc; o.rotation_euler=rot
    if sub:
        s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    return o
def ball(r,loc,m,col=None,sq=1,n=48):
    pr=[(r*math.sin(math.pi*i/24),-r*sq*math.cos(math.pi*i/24)) for i in range(25)]
    return lathe(pr,loc,m,n,col=col)
def text(s,size,loc,m,font,ext=.01,rot=(math.pi/2,0,0),align='CENTER',bv=0,col=None,space=1,valign='CENTER'):
    c=D.curves.new('txt','FONT'); c.body=s; c.size=size; c.extrude=ext; c.align_x=align; c.align_y=valign; c.space_character=space
    c.bevel_depth=bv; c.bevel_resolution=2
    c.font=next((f for f in D.fonts if f.filepath==font),None) or D.fonts.load(font); c.materials.append(m)
    o=D.objects.new('txt',c); o.location=loc; o.rotation_euler=rot; return link(o,col)
def area(loc,target,size,power,col='#ffffff',sy=None):
    l=D.lights.new('a','AREA'); l.energy=power; l.color=hexrgb(col)[:3]; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=link(D.objects.new('a',l)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def point(loc,power,col='#ffd9a0',r=.08,c=None):
    l=D.lights.new('p','POINT'); l.energy=power; l.color=hexrgb(col)[:3]; l.shadow_soft_size=r
    o=link(D.objects.new('p',l),c); o.location=loc; return o
def camera(loc,target,lens=70,fstop=None,focus=None,shift=(0,0)):
    c=D.cameras.new('c'); c.lens=lens; c.shift_x,c.shift_y=shift; c.clip_end=500
    o=link(D.objects.new('c',c)); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=(Vector(focus or target)-Vector(loc)).length
    bpy.context.scene.camera=o; return o
def render(path,w,h,spp=64,view='AgX',look='AgX - Medium High Contrast',exp=0,transparent=False,q=95):
    s=bpy.context.scene; r=s.render; r.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=spp; s.cycles.use_denoising=True; s.cycles.denoiser='OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.03; s.cycles.max_bounces=8; s.cycles.transparent_max_bounces=12; s.cycles.caustics_reflective=False; s.cycles.caustics_refractive=False
    r.resolution_x=w; r.resolution_y=h; r.resolution_percentage=100; r.film_transparent=transparent; r.use_persistent_data=True
    s.view_settings.view_transform=view
    if look: s.view_settings.look=look
    s.view_settings.exposure=exp
    r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA' if transparent else 'RGB'; r.filepath=path; bpy.ops.render.render(write_still=True)
