# A photo studio for the hero. shoot(name, look, views)
import bpy,sys,math,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from load import *
from mathutils import Vector,Matrix,Euler
import cv2; from paint import *
from maps import raster
HM=np.load('map-Medical_Male_02.npz'); OUT=os.path.dirname(os.path.abspath(__file__))+'/out/'; os.makedirs(OUT,exist_ok=True)
def lin(c): c=np.array([int(c[i:i+2],16) for i in(1,3,5)])/255; return tuple(np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4))+(1,)
def img(a,name,data=False): put(a,f'{OUT}{name}.png'); i=bpy.data.images.load(f'{OUT}{name}.png',check_existing=False); i.colorspace_settings.name='Non-Color' if data else 'sRGB'; return i
class Mat:
    def __init__(s,name): s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=next(n for n in s.t.nodes if n.type=='BSDF_PRINCIPLED')
    def tex(s,im): n=s.t.nodes.new('ShaderNodeTexImage'); n.image=im; return n
    def set(s,**k):
        for a,v in k.items(): s.b.inputs[a.replace('_',' ')].default_value=v
        return s
    def col(s,im): n=s.tex(im); s.t.links.new(n.outputs[0],s.b.inputs['Base Color']); return n
    def link(s,im,to): n=s.tex(im); s.t.links.new(n.outputs[0],s.b.inputs[to]); return n
    def nrm(s,im,k=1):
        n=s.tex(im); q=s.t.nodes.new('ShaderNodeSeparateColor'); c=s.t.nodes.new('ShaderNodeCombineColor'); i=s.t.nodes.new('ShaderNodeMath'); i.operation='SUBTRACT'; i.inputs[0].default_value=1; m=s.t.nodes.new('ShaderNodeNormalMap'); m.inputs[0].default_value=k
        L=s.t.links.new; L(n.outputs[0],q.inputs[0]); L(q.outputs[0],c.inputs[0]); L(q.outputs[1],i.inputs[1]); L(i.outputs[0],c.inputs[1]); L(q.outputs[2],c.inputs[2]); L(c.outputs[0],m.inputs[1]); L(m.outputs[0],s.b.inputs['Normal'])
    def glow(s,im,k): n=s.link(im,'Emission Color'); s.b.inputs['Emission Strength'].default_value=k
def shape_to(av,mask):
    """How the hero's head would have to move to have av's shape: mm-true, per vertex"""
    A=np.load(f'map-{av}.npz'); uv=HM['uv']; q=np.clip((uv*1024).astype(int),0,1023); H=HM['pos'][q[:,1],q[:,0]]; O=A['pos'][q[:,1],q[:,0]]; ok=A['hit'][q[:,1],q[:,0]]
    m2=lambda M:M[np.clip((uv[:,1]*N).astype(int),0,N-1),np.clip((uv[:,0]*N).astype(int),0,N-1)]
    f=m2(ell(.5,.30,.2,.14,.1))*ok; f=f/f.sum(); ch=(H*f[:,None]).sum(0); co_=(O*f[:,None]).sum(0); a,b=O-co_,H-ch; U,S_,Vt=np.linalg.svd((a*f[:,None]).T@b); R=(U@Vt).T; k=S_.sum()/((a**2).sum(1)*f).sum(); T=(a@R.T)*k+ch
    d=(T-H)*(m2(mask)*ok)[:,None]; return HM['vi'],d
def studio(res=(900,1125),samples=48):
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.max_bounces=6; sc.cycles.transparent_max_bounces=80; sc.render.resolution_x,sc.render.resolution_y=res; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.render.film_transparent=False
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.05,.06,.085,1); w.node_tree.nodes['Background'].inputs[1].default_value=1
    def area(at,to,size,e,c): l=bpy.data.lights.new('l','AREA'); l.size=size; l.energy=e; l.color=c; o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler()
    area((-1.5,-2.0,2.5),(0,0,1.5),1.1,75,(1,.94,.86)); area((2.2,-1.2,1.6),(0,0,1.3),1.6,16,(.75,.86,1)); area((1.3,1.6,2.4),(0,0,1.5),.7,85,(1,.72,.5)); area((-1.6,1.5,2.0),(0,0,1.4),.7,45,(.6,.8,1)); area((0,-2.8,.6),(0,0,.7),1.5,18,(1,.95,.9))
    if BACK: bpy.ops.mesh.primitive_plane_add(size=40,location=(0,-5.5,0),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(Mat('wall2').set(Base_Color=(.035,.04,.055,1),Roughness=.95).m); w.node_tree.nodes['Background'].inputs[1].default_value=.5; area((1.6,2.6,2.6),(0,0,1.2),1.4,70,(1,.93,.85)); area((-2,2.4,1.6),(0,0,1.1),1.6,22,(.7,.84,1))
    bpy.ops.mesh.primitive_plane_add(size=40,location=(0,0,0)); f=bpy.context.object; f.data.materials.append(Mat('floor').set(Base_Color=(.085,.08,.09,1),Roughness=.55).m); bpy.ops.mesh.primitive_plane_add(size=40,location=(0,4.5,0),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(Mat('wall').set(Base_Color=(.07,.075,.1,1),Roughness=.9).m)
def cam(at,to,mm):
    sc=bpy.context.scene; c=bpy.data.cameras.new('c'); c.lens=mm; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler(); sc.camera=o; return o
VIEW=dict(back=((.75,3.3,1.95),(0,0,1.33),72),half2=((.02,-2.6,1.55),(0,0,1.42),70),tall=((-.42,-1.75,1.70),(0,-.02,1.70),96),close=((-.42,-1.75,1.70),(0,-.02,1.64),122),face=((-.42,-1.75,1.70),(0,-.02,1.665),104),body=((-1.0,-5.0,1.25),(0,0,.93),84),side=((-1.3,-1.25,1.68),(0,0,1.66),88),half=((-.55,-2.6,1.5),(0,0,1.36),62))
def hero(head=None,body=None,strandsgray=0,shape=(),extra=None,headmat=None):
    """head: (color, normal). body: function that dresses him, or None: courier"""
    arm,ob=load(HERO); me=ob.data; c,n=head if head else headpic(); idx={('head' if 'head' in m.name else 'opacity' if 'opacity' in m.name else 'body'):i for i,m in enumerate(me.materials)}
    V=co(ob); add=np.zeros_like(V); cnt=np.zeros(len(V))
    for av,k,mask in shape: vi,d=shape_to(av,mask); np.add.at(add,vi,d*k); np.add.at(cnt,vi,1) if not cnt.any() else None
    if len(shape): V+=add/np.maximum(cnt,1)[:,None]
    sp=pic(HERO,'head_specular').max(2); ro=np.clip(.64-.42*sp**.8,.12,1); hh=hair(); ro=ro*(1-hh)+.62*hh; h=Mat('head'); h.col(img(c,'h-col')); h.nrm(img(n,'h-nrm',True),1.0); h.link(img(np.repeat(ro[...,None],3,2),'h-ro',True),'Roughness'); h.set(Subsurface_Weight=.22,Subsurface_Radius=(1,.35,.2),Subsurface_Scale=.012,Specular_IOR_Level=.42)
    e=Mat('eyes'); e.col(h.b.inputs[0].links[0].from_node.image); e.set(Roughness=.15,Coat_Weight=1,Coat_Roughness=.02,Specular_IOR_Level=.5)
    o=Mat('hair'); im=strands(strandsgray); put4=Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)); put4.save(OUT+'strands.png'); t=o.col(bpy.data.images.load(OUT+'strands.png',check_existing=False)); o.t.links.new(t.outputs[1],o.b.inputs['Alpha']); o.set(Roughness=.72,Specular_IOR_Level=.12)
    me.materials[idx['head']]=h.m; me.materials[idx['opacity']]=o.m; me.materials.append(e.m); ei=len(me.materials)-1; b=Mat('body'); me.materials[idx['body']]=b.m
    vg={g.index:g.name for g in ob.vertex_groups}; eye=np.array([any(vg[g.group] in('Bip01 REye','Bip01 LEye') and g.weight>.6 for g in v.groups) for v in me.vertices])
    for p in me.polygons:
        p.use_smooth=True
        if all(eye[v] for v in p.vertices): p.material_index=ei
    if me.shape_keys: 
        for k in list(me.shape_keys.key_blocks)[::-1]: ob.shape_key_remove(k)
    me.vertices.foreach_set('co',V.ravel()); me.update()
    H=dict(arm=arm,ob=ob,head=h,eyes=e,hair=o,body=b,idx=idx,V=V,eye=eye)
    return H
def pose(H,arms=36):
    arm=H['arm']; bpy.context.view_layer.objects.active=arm
    if not any(m.type=='ARMATURE' for m in H['ob'].modifiers): H['ob'].modifiers.new('a','ARMATURE')
    for m in H['ob'].modifiers:
        if m.type=='ARMATURE': m.object=arm
    def turn(b,axis,deg):
        p=arm.pose.bones[b]; R=Matrix.Rotation(math.radians(deg),4,axis); M=p.matrix.copy(); at=M.translation.copy(); p.matrix=Matrix.Translation(at)@R@Matrix.Translation(-at)@M; bpy.context.view_layer.update()
    for s,q in(('L',1),('R',-1)): turn(f'Bip01 {s} UpperArm','Y',arms*q*-1*SIGN); turn(f'Bip01 {s} UpperArm','X',6); turn(f'Bip01 {s} Forearm','X',-14)
    H['turn']=turn
SIGN=-1
BACK=False
def snap(name,view,res=None,samples=None):
    sc=bpy.context.scene; at,to,mm=VIEW[view] if isinstance(view,str) else view; cam(at,to,mm)
    if res: sc.render.resolution_x,sc.render.resolution_y=res
    if samples: sc.cycles.samples=samples
    sc.render.filepath=f'{OUT}{name}.png'; quiet(lambda:bpy.ops.render.render(write_still=True))
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True)

def shells(H,mask,long=.016,n=30,color=(.62,.60,.56),drop=.35,name='beard',dens=1.5):
    """A beard with depth: thin layers over the skin, each with fewer hairs than the one below."""
    ob=H['ob']; me=ob.data; uvl=me.uv_layers[0].data; hi=H['idx']['head']; m2=lambda u:float(mask[min(N-1,max(0,int((1-u[1])*N))),min(N-1,max(0,int(u[0]*N)))])
    F=[p for p in me.polygons if p.material_index==hi and max(m2(uvl[l].uv) for l in p.loop_indices)>.06]; key={}; P=[];nn=[];faces=[];uv=[];src=[]
    for p in F:
        f=[]
        for l,v in zip(p.loop_indices,p.vertices):
            u=tuple(np.round(uvl[l].uv,5)); k=(v,u)
            if k not in key: key[k]=len(P); P.append(me.vertices[v].co.copy()); nn.append(me.vertices[v].normal.copy()); uv.append((u,m2(u))); src.append(v)
            f.append(key[k])
        faces.append(f)
    rng=np.random.default_rng(4); S_=1024; a=np.zeros((S_,S_),np.float32); 
    pts=rng.random((int(S_*S_*dens*.11),2))*S_; L=.25+.75*rng.random(len(pts)); g=rng.random(len(pts))
    top=np.zeros((S_,S_),np.float32); tone=np.zeros((S_,S_),np.float32); top[pts[:,1].astype(int),pts[:,0].astype(int)]=L; tone[pts[:,1].astype(int),pts[:,0].astype(int)]=g
    for i in range(n):
        t=(i+1)/n; V=[]; 
        for q,w,(u,k) in zip(P,nn,uv): d=long*t*min(1,k*1.4); V.append(q+w*d+Vector((0,-.25*d*t,-drop*d*t*1.6)))
        m=bpy.data.meshes.new(name); m.from_pydata([tuple(v) for v in V],[],faces); U=m.uv_layers.new(); 
        for p in m.polygons:
            p.use_smooth=True
            for l,v in zip(p.loop_indices,p.vertices): U.data[l].uv=uv[v][0]
        o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o)
        for g_ in ob.vertex_groups: o.vertex_groups.new(name=g_.name)
        for j,v in enumerate(src):
            for g_ in me.vertices[v].groups: o.vertex_groups[g_.group].add([j],g_.weight,'REPLACE')
        M=o.modifiers.new('a','ARMATURE'); M.object=H['arm']
        big=cv2.resize(mask,(S_,S_)); al=((top>t*.98/np.maximum(big,.05)*np.clip(big*1.3,0,1)*.9)&(big>.12)).astype(np.float32); al=np.maximum(al,0); sh=(.45+.65*t); c=np.array(color,np.float32)*(sh*(.75+.5*tone))[...,None]; c=np.where(al[...,None]>0,c,np.array(color)*sh)
        # as big pixels: one hair is one pixel of 1024 (about a third of a millimeter)
        im=Image.fromarray((np.clip(np.dstack([c,al]),0,1)*255).astype(np.uint8)).resize((2048,2048),Image.BILINEAR); im.save(f'{OUT}{name}{i}.png'); B=Mat(name); T=B.tex(bpy.data.images.load(f'{OUT}{name}{i}.png',check_existing=False)); B.t.links.new(T.outputs[0],B.b.inputs[0]); B.t.links.new(T.outputs[1],B.b.inputs['Alpha']); B.set(Roughness=.7,Specular_IOR_Level=.15); m.materials.append(B.m)

def grow(H,mask,long=.03,count=14000,color=(.75,.72,.66),mix=.25,name='strands',curl=.0022,stand=.35,seed=3,thick=.00011,down=(0,-.12,-1)):
    """Hair by hair, from the skin, hanging down, in clumps."""
    ob=H['ob']; me=ob.data; uvl=me.uv_layers[0].data; hi=H['idx']['head']; rng=np.random.default_rng(seed); T=[]
    for p in me.polygons:
        if p.material_index!=hi: continue
        L=list(p.loop_indices); vs=list(p.vertices)
        for j in range(1,len(vs)-1): T.append(([me.vertices[vs[q]].co[:] for q in(0,j,j+1)],[me.vertices[vs[q]].normal[:] for q in(0,j,j+1)],[uvl[L[q]].uv[:] for q in(0,j,j+1)]))
    P=np.array([t[0] for t in T]);Nn=np.array([t[1] for t in T]);U=np.array([t[2] for t in T]); ar=np.linalg.norm(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]),axis=1); mu=U.mean(1); look=lambda u:mask[np.clip(((1-u[:,1])*N).astype(int),0,N-1),np.clip((u[:,0]*N).astype(int),0,N-1)]
    w=ar*np.maximum(np.maximum(look(mu),look(U[:,0])),np.maximum(look(U[:,1]),look(U[:,2]))); 
    def pick(n):
        i=rng.choice(len(P),n,p=w/w.sum()); a,b=rng.random((2,n)); f=a+b>1; a[f],b[f]=1-a[f],1-b[f]; c=np.stack([1-a-b,a,b],1)[...,None]; p=(P[i]*c).sum(1); q=(Nn[i]*c).sum(1); u=(U[i]*c).sum(1); k=look(u); ok=rng.random(n)<k*1.2; return p[ok],q[ok]/np.linalg.norm(q[ok],axis=1,keepdims=True),k[ok]
    p,q,k=pick(int(count*2.2)); p,q,k=p[:count],q[:count],k[:count]; cp,cq,_=pick(700); n=len(p); from mathutils.kdtree import KDTree; kd=KDTree(len(cp)); [kd.insert(v,i) for i,v in enumerate(cp)]; kd.balance(); near=np.array([kd.find(v)[1] for v in p])
    Lc=long*(.75+.5*rng.random(len(cp))); L=Lc[near]*(.6+.45*rng.random(n))*np.clip(k*1.3,.25,1); D=np.array(down,float); D/=np.linalg.norm(D); ph=rng.random(len(cp))*6.28; S_=9; Q=np.zeros((n,S_,3)); at=p-q*.0008; Q[:,0]=at; clump=(cp[near]-p)
    for s in range(1,S_):
        t=s/(S_-1); d=q*stand*(1-t)**1.2+D*(1-stand*.6)*(.35+t)+rng.normal(0,.10,(n,3)); d/=np.linalg.norm(d,axis=1,keepdims=True); at=at+d*(L/(S_-1))[:,None]; o=np.stack([np.cos(ph[near]+t*7),np.zeros(n),np.sin(ph[near]+t*7)],1)*curl*t; Q[:,s]=at+clump*(.55*t*min(1,long/.015)**2)+o*min(1,long/.015)
    hc=bpy.data.hair_curves.new(name); hc.add_curves([S_]*n); hc.position_data.foreach_set('vector',Q.astype(np.float32).ravel()); r=np.tile(np.linspace(1,.35,S_),n)*thick*np.repeat(.8+.5*rng.random(n),S_); ra=hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT'); ra.data.foreach_set('value',r.astype(np.float32))
    ca=hc.attributes.new('tone','FLOAT','CURVE'); ca.data.foreach_set('value',rng.random(n).astype(np.float32)); o=bpy.data.objects.new(name,hc); bpy.context.scene.collection.objects.link(o)
    M=Mat(name); a=M.t.nodes.new('ShaderNodeAttribute'); a.attribute_name='tone'; R=M.t.nodes.new('ShaderNodeValToRGB'); c=np.array(color); R.color_ramp.elements[0].color=(*(c*(1-mix*1.6)),1); R.color_ramp.elements[1].color=(*np.clip(c*(1+mix),0,1),1); M.t.links.new(a.outputs['Fac'],R.inputs[0]); M.t.links.new(R.outputs[0],M.b.inputs[0]); M.set(Roughness=.5,Specular_IOR_Level=.3); hc.materials.append(M.m); return o
