# BASE: everything the casino previews share. X right, Y = the game's z (north), Z up. Meters. Origin = the casino's own.
import bpy,math,random,json,glob,os,sys; import numpy as np; from mathutils import Vector,Matrix,Euler
from PIL import Image,ImageDraw,ImageFont
PH='/home/claude/ph'; REAL='/home/claude/real-lab/src/assets/real'; OUT='/home/claude/casino-lab/out'; R=random.Random(7)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; C=sc.collection
def rgb(h): 
    if not isinstance(h,str): return tuple(h)[:3]
    c=[int(h[i:i+2],16)/255 for i in(1,3,5)]; return tuple(x/12.92 if x<.04045 else((x+.055)/1.055)**2.4 for x in c)
M={}
def new(name): m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); return m,t,b
def plain(name,color,rough=.5,metal=0,coat=0,glow=0,bump=0,alpha=1,sheen=0,noise=0):
    m,t,b=new(name); b.inputs['Base Color'].default_value=(*rgb(color),1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.06
    if sheen: b.inputs['Sheen Weight'].default_value=sheen; b.inputs['Sheen Roughness'].default_value=.35
    if glow: b.inputs['Emission Color'].default_value=(*rgb(color),1); b.inputs['Emission Strength'].default_value=glow
    if noise: # smudges: what stops a surface from looking like plastic
        n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=noise; n.inputs['Detail'].default_value=8; g=t.nodes.new('ShaderNodeNewGeometry'); t.links.new(g.outputs['Position'],n.inputs['Vector']); r=t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value=.35; r.inputs[2].default_value=.7; r.inputs[3].default_value=rough*.6; r.inputs[4].default_value=min(1,rough*1.7+.08); t.links.new(n.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],b.inputs['Roughness'])
    M[name]=m; return m
def light(name,color,power,core=.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); c=rgb(color); e.inputs[0].default_value=(*[x*(1-core)+core for x in c],1); e.inputs[1].default_value=power; o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(e.outputs[0],o.inputs[0]); M[name]=m; return m
def find(tex,kind):
    f=glob.glob(f'{PH}/textures-*/{tex}/*/*{kind}*'); return max(f,key=os.path.getsize) if f else None
def scan(name,tex,meters,tint=None,rough=1,metal=0,coat=0,bump=.25,mix=1,gray=False,axis=None,lo=0,bright=1,coatr=.05,wet=0,uv=False):
    """A scanned surface laid over everything in world space."""
    m,t,b=new(name); N=t.nodes.new; L=t.links.new
    if uv: src=N('ShaderNodeUVMap').outputs[0]
    else: src=N('ShaderNodeNewGeometry').outputs['Position']
    mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/meters,)*3; L(src,mp.inputs[0])
    def im(k,cs):
        f=find(tex,k)
        if not f: return None
        n=N('ShaderNodeTexImage'); n.image=bpy.data.images.load(f,check_existing=True); n.image.colorspace_settings.name=cs; L(mp.outputs[0],n.inputs[0])
        if not uv: n.projection='BOX'; n.projection_blend=.15
        return n.outputs[0]
    c=im('diff','sRGB'); c=c or im('col','sRGB'); base=c
    if gray: h=N('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=0; h.inputs['Value'].default_value=bright; L(c,h.inputs['Color']); c=h.outputs[0]
    if tint: x=N('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=mix; L(c,x.inputs[6]); x.inputs[7].default_value=(*[q*(bright if not gray else 1) for q in rgb(tint)],1); c=x.outputs[2]
    L(c,b.inputs['Base Color']); r=im('rough','Non-Color') 
    if r: k=N('ShaderNodeMath'); k.operation='MULTIPLY_ADD'; k.inputs[1].default_value=rough; k.inputs[2].default_value=lo; L(r,k.inputs[0]); L(k.outputs[0],b.inputs['Roughness'])
    b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=coatr
    q=N('ShaderNodeBump'); q.inputs['Strength'].default_value=bump; q.inputs['Distance'].default_value=.02; L(base,q.inputs['Height']); L(q.outputs[0],b.inputs['Normal'])
    if wet: # puddles: where they lie, it's a mirror
        n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.33; n.inputs['Detail'].default_value=5; g=N('ShaderNodeNewGeometry'); L(g.outputs['Position'],n.inputs['Vector']); s=N('ShaderNodeMapRange'); s.inputs[1].default_value=.5-.14*wet; s.inputs[2].default_value=.56; L(n.outputs[0],s.inputs[0]); L(s.outputs[0],b.inputs['Coat Weight']); b.inputs['Coat Roughness'].default_value=.02; b.inputs['Coat IOR'].default_value=1.9
    M[name]=m; return m
def pic(name,path,glow=0,rough=.5,coat=0,alpha=False,metal=0):
    m,t,b=new(name); n=t.nodes.new('ShaderNodeTexImage'); n.image=bpy.data.images.load(path,check_existing=True); t.links.new(n.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat; b.inputs['Metallic'].default_value=metal
    if glow: t.links.new(n.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=glow
    if alpha: t.links.new(n.outputs[1],b.inputs['Alpha'])
    M[name]=m; return m
# ── shapes ──
AT=[Matrix.Identity(4)]
class at:
    def __init__(s,x,y,z=0,yaw=0,k=1): s.m=Matrix.LocRotScale(Vector((x,y,z)),Euler((0,0,yaw)),Vector((k,k,k)))
    def __enter__(s): AT.append(AT[-1]@s.m)
    def __exit__(s,*a): AT.pop()
def ob(me,mat,M4=None,smooth=False):
    o=bpy.data.objects.new('o',me); C.objects.link(o); o.matrix_world=AT[-1]@(M4 or Matrix.Identity(4)); 
    if mat is not None: me.materials.append(M[mat] if isinstance(mat,str) else mat)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return o
def box(s,p,mat,rot=(0,0,0),cut=.02,seg=2):
    a,b,c=[x/2 for x in s]; me=bpy.data.meshes.new('b'); me.from_pydata([(x,y,z) for x in(-a,a) for y in(-b,b) for z in(-c,c)],[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)])
    o=ob(me,mat,Matrix.LocRotScale(Vector(p),Euler(rot),None))
    if cut: d=o.modifiers.new('v','BEVEL'); d.width=min(cut,min(s)*.45); d.segments=seg; d.harden_normals=True; me.polygons.foreach_set('use_smooth',[True]*6)
    return o
def lathe(prof,p,mat,n=48,rot=(0,0,0),scale=(1,1,1),smooth=True,auto=.6):
    V=[];F=[]
    for r,z in prof: V+=[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z) for i in range(n)]
    for k in range(len(prof)-1): F+=[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for i in range(n)]
    for k,fl in((0,1),(len(prof)-1,0)):
        if prof[k][0]>1e-4: f=tuple(k*n+i for i in range(n)); F.append(f[::-1] if fl else f)
    me=bpy.data.meshes.new('l'); me.from_pydata(V,[],F); me.validate(); o=ob(me,mat,Matrix.LocRotScale(Vector(p),Euler(rot),Vector(scale)),smooth)
    if smooth: me.set_sharp_from_angle(angle=auto)
    return o
def cyl(r,h,p,mat,rot=(0,0,0),n=32,cut=.012,r2=None):
    c=min(cut,r*.4,h*.4); q=r if r2 is None else r2; return lathe([(r-c,-h/2),(r,-h/2+c),(q,h/2-c),(q-c,h/2)],p,mat,n,rot,auto=1.0)
def ball(r,p,mat,n=24,scale=(1,1,1)): return lathe([(r*math.sin(math.pi*i/(n//2)),-r*math.cos(math.pi*i/(n//2))) for i in range(n//2+1)],p,mat,n,scale=scale,auto=3)
def tube(path,r,mat,closed=False,res=3):
    cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=res; s=cu.splines.new('POLY'); s.points.add(len(path)-1)
    for q,a in zip(s.points,path): q.co=(*a,1)
    s.use_cyclic_u=closed; cu.use_fill_caps=True; s.use_smooth=True; o=bpy.data.objects.new('t',cu); C.objects.link(o); o.matrix_world=AT[-1].copy(); cu.materials.append(M[mat]); return o
def ring(R_,r,p,mat,n=72,a0=0,a1=2*math.pi): 
    full=abs(a1-a0-2*math.pi)<1e-6; return tube([(p[0]+R_*math.cos(a0+(a1-a0)*i/n),p[1]+R_*math.sin(a0+(a1-a0)*i/n),p[2]) for i in range(n+(0 if full else 1))],r,mat,full)
def quad(P,mat,uv=((0,0),(1,0),(1,1),(0,1))):
    me=bpy.data.meshes.new('q'); me.from_pydata([tuple(p) for p in P],[],[(0,1,2,3)]); u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',[c for q in uv for c in q]); return ob(me,mat)
def sheet(w,h,p,mat,yaw=0,tilt=0):
    """A flat picture that looks toward -y (south, where you come from), turned by yaw."""
    with at(*p,yaw):
        m=Matrix.Rotation(tilt,4,'X'); return quad([m@Vector(q) for q in((-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2))],mat)
SUN=[]
def lamp(p,color,power,r=.1,kind='POINT',size=None,to=None,spread=None):
    l=bpy.data.lights.new('l',kind); l.color=rgb(color); l.energy=power; o=bpy.data.objects.new('l',l); C.objects.link(o); o.location=AT[-1]@Vector(p)
    if kind=='POINT' or kind=='SPOT': l.shadow_soft_size=r
    if kind=='SPOT': l.spot_size=spread or 1; l.spot_blend=.6
    if kind=='AREA': l.shape='RECTANGLE'; l.size,l.size_y=size
    if to is not None: o.rotation_euler=((AT[-1]@Vector(to))-o.location).to_track_quat('-Z','Y').to_euler()
    o.visible_camera=False; o.visible_glossy=kind!='AREA' and False; return o
# ── words and pictures ──
def font(f,s): return ImageFont.truetype(f,s)
import subprocess
def fontfile(q): return subprocess.run(['fc-match','-f','%{file}',q],capture_output=True,text=True).stdout
def words(key,text,w,h,ff,ink,paper,px=220,border=None,pad=.12,lines=None):
    W,H=int(w*px),int(h*px); im=Image.new('RGB',(W,H),paper); d=ImageDraw.Draw(im); L=text.split('\n'); s=int(H*.9/len(L))
    while s>8:
        f=font(ff,s)
        if max(d.textlength(t,font=f) for t in L)<W*(1-pad) and s*1.12*len(L)<H*(.92 if len(L)>1 else 1.02): break
        s-=2
    for i,t in enumerate(L): d.text((W/2,H/2+(i-(len(L)-1)/2)*s*1.12),t,font=f,fill=ink,anchor='mm')
    if border: d.rounded_rectangle((H*.05,H*.05,W-H*.05,H-H*.05),H*.08,outline=border,width=max(2,int(H*.02)))
    p=f'{OUT}/w-{key}.png'; im.save(p); return p
_fo={}
def letters(text,ff,size,p,mat,yaw=0,depth=.0,tubes=0,align='CENTER',fill=True,offset=0):
    """Real letters: solid, or only their outline as a glass tube."""
    cu=bpy.data.curves.new('f','FONT'); cu.body=text; cu.font=_fo.setdefault(ff,bpy.data.fonts.load(ff)); cu.size=size; cu.align_x=align; cu.align_y='CENTER'; cu.extrude=depth; cu.offset=offset
    if tubes: cu.fill_mode='NONE'; cu.bevel_depth=tubes; cu.extrude=0
    o=bpy.data.objects.new('f',cu); C.objects.link(o); o.matrix_world=AT[-1]@Matrix.LocRotScale(Vector(p),Euler((math.pi/2,0,yaw)),None); cu.materials.append(M[mat]); return o
def stroke_points(text,ff,size,step):
    """Points along the middle of every letter's strokes: where the bulbs go."""
    from skimage.morphology import skeletonize
    px=100; f=font(ff,int(size*px)); L=int(f.getlength(text))+40; H=int(size*px*1.5); im=Image.new('L',(L,H)); ImageDraw.Draw(im).text((L/2,H/2),text,font=f,fill=255,anchor='mm'); sk=np.argwhere(skeletonize(np.array(im)>127)); got=[]
    for y,x in sk[np.lexsort((sk[:,0],sk[:,1]))]:
        if all((x-a)**2+(y-b)**2>(step*px)**2 for a,b in got[-160:]): got.append((x,y))
    return [((x-L/2)/px,(H/2-y)/px) for x,y in got]
def many(shape,pts,mat):
    """One shape at many places, as one mesh."""
    vs,fs=shape; V=[];F=[]
    for p in pts: o=len(V); V+=[(a+p[0],b+p[1],c+p[2]) for a,b,c in vs]; F+=[tuple(i+o for i in f) for f in fs]
    me=bpy.data.meshes.new('m'); me.from_pydata(V,[],F); return ob(me,mat,smooth=True)
def small_ball(r,n=10,sq=1):
    k=n//2; V=[(0,0,-r*sq)]; F=[]
    for i in range(1,k): V+=[(r*math.sin(math.pi*i/k)*math.cos(2*math.pi*j/n),r*math.sin(math.pi*i/k)*math.sin(2*math.pi*j/n),-r*sq*math.cos(math.pi*i/k)) for j in range(n)]
    V.append((0,0,r*sq)); F+=[(0,1+(j+1)%n,1+j) for j in range(n)]
    for i in range(k-2): F+=[(1+i*n+j,1+i*n+(j+1)%n,1+(i+1)*n+(j+1)%n,1+(i+1)*n+j) for j in range(n)]
    e=len(V)-1; F+=[(e,e-n+j,e-n+(j+1)%n) for j in range(n)]; return V,F
# ── people ──
PEOPLE={}
def load_people():
    for f in('cast','guests'):
        for o in json.load(open(f'{OUT}/{f}.json'))['out']: PEOPLE.setdefault(o['n'].split('_')[0],[]).append(o)
def person(name,x,y,yaw=0,keep=False):
    """Someone from the game, in the pose they stood in. yaw turns them from how they stood."""
    import bmesh
    for o in PEOPLE[name]:
        P=np.array(o['p']).reshape(-1,3)[:,[0,2,1]]; kind=next(k for k in('opacity','helmet','head','body','eyes') if k in o['mat']); pic_='head' if kind=='eyes' else kind; f=f'{REAL}/{name}-{pic_}-col.webp'
        if kind=='body': person.foot=getattr(person,'foot',{}); 
        key=f'{name}-{pic_}'
        if key not in M:
            png=f'{OUT}/{key}.png'; os.path.exists(png) or Image.open(f).save(png); m=pic(key,png,rough=.62 if pic_!='head' else .5,alpha=pic_=='opacity')
            if name=='hero' and pic_=='body': pass
        allP=np.concatenate([np.array(q['p']).reshape(-1,3)[:,[0,2,1]] for q in PEOPLE[name]]); mid=(allP.min(0)+allP.max(0))/2; mid[2]=allP[:,2].min(); me=bpy.data.meshes.new(name); I=np.array(o['i']).reshape(-1,3)[:,::-1]; me.from_pydata((P-mid).tolist(),[],I.tolist()); u=me.uv_layers.new(name='UVMap'); uv=np.array(o['uv']).reshape(-1,2); uv=uv.copy(); uv[:,1]=1-uv[:,1] if not o['inv'] else uv[:,1]; u.data.foreach_set('uv',uv[I.ravel()].ravel().tolist()); ob(me,key,Matrix.LocRotScale(Vector((x,y,0)),Euler((0,0,yaw)),None),True)
_things={}
def thing(name,x,y,z=0,yaw=0,k=1,mat=None,rot=(0,0,0),glow=None,skip=()):
    """A scanned object from Poly Haven."""
    if name not in _things:
        old=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{PH}/models-*/{name}/1k/*.gltf')[0]); _things[name]=[(o.data,o.matrix_world.copy(),o.name) for o in bpy.data.objects if o not in old and o.type=='MESH']
        for o in [o for o in bpy.data.objects if o not in old]: bpy.data.objects.remove(o)
    for d,mw,nm in _things[name]:
        if any(s in nm for s in skip): continue
        d2=d
        if mat: d2=d.copy(); d2.materials.clear(); d2.materials.append(M[mat])
        o=bpy.data.objects.new(name,d2); C.objects.link(o); o.matrix_world=AT[-1]@Matrix.LocRotScale(Vector((x,y,z)),Euler((rot[0],rot[1],yaw)),Vector((k,)*3))@mw
def size_of(name):
    thing(name,0,0,-99); return [tuple(round(c,2) for c in(mw@Vector(v))) for d,mw,n in _things[name] for v in d.copy().vertices[0:0]]
