# GUN KIT: models in centimeters. x = to the muzzle, y = to the left side, z = up. The hand holds it at 0,0,0; the barrel is at about z=9.
import bpy,bmesh,math,sys,os,numpy as np
from mathutils import Vector,Matrix,Euler
from math import pi,sin,cos
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; HOT=0
def hx(s): return tuple(((int(s[i:i+2],16)/255+.055)/1.055)**2.4 if int(s[i:i+2],16)>10 else int(s[i:i+2],16)/255/12.92 for i in(1,3,5))+(1,)
MAT={}; ASK={}
def mat(name,col='#888888',rough=.4,metal=0,wear=0,under='#9a9a9c',undermetal=1,dirt=.35,grain=0,glow=0,bump=.02,coat=0,scale=1,alpha=1,col2=None):
    """Paint with worn edges, dirt in the corners, small scratches."""
    if name in MAT: return MAT[name]
    ASK[name]=dict(col=col,col2=col2,rough=rough,metal=metal,glow=glow)
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; N=t.nodes; L=t.links; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); MAT[name]=m; new=N.new
    if glow:
        lw=new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.45; c=hx(col); x=new('ShaderNodeMix'); x.data_type='RGBA'; L.new(lw.outputs['Facing'],x.inputs[0]); x.inputs[6].default_value=(min(1,c[0]*1.0+.05),min(1,c[1]*1.35+.07),min(1,c[2]*1.6+.02),1); x.inputs[7].default_value=c
        L.new(x.outputs[2],b.inputs['Emission Color']); b.inputs['Base Color'].default_value=hx(col); b.inputs['Emission Strength'].default_value=glow; b.inputs['Roughness'].default_value=.4; m['glow']=glow; return m
    tc=new('ShaderNodeTexCoord'); 
    def noise(s,d=5,st=None,w=0): n=new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=s*scale; n.inputs['Detail'].default_value=d; mp=new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=st or(1,1,1); mp.inputs['Location'].default_value=(w,w*2,0); L.new(tc.outputs['Object'],mp.inputs[0]); L.new(mp.outputs[0],n.inputs['Vector']); return n.outputs['Fac']
    def ramp(f,a,c): r=new('ShaderNodeMapRange'); r.inputs[1].default_value=a; r.inputs[2].default_value=c; r.clamp=True; L.new(f,r.inputs[0]); return r.outputs[0]
    def mix(f,a,c):
        x=new('ShaderNodeMix'); x.data_type='RGBA'; L.new(f,x.inputs[0]) if not isinstance(f,float) else setattr(x.inputs[0],'default_value',f)
        for s,v in((6,a),(7,c)): L.new(v,x.inputs[s]) if hasattr(v,'links') else setattr(x.inputs[s],'default_value',v)
        return x.outputs[2]
    def mth(op,a,c): x=new('ShaderNodeMath'); x.operation=op; x.use_clamp=True; [L.new(v,x.inputs[i]) if hasattr(v,'links') else setattr(x.inputs[i],'default_value',v) for i,v in enumerate((a,c))]; return x.outputs[0]
    big,fine,scr=noise(.12),noise(1.6,8,w=3),noise(.7,3,(.12,2.2,2.2),7)
    c=hx(col); color=mix(ramp(big,.3,.75),tuple(x*.80 for x in c[:3])+(1,),tuple(min(1,x*1.12) for x in c[:3])+(1,))
    if col2: color=mix(ramp(noise(.35,6,(.12,1.4,1.4),2),.42,.62),color,hx(col2))
    ao=new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=1.2; ao.samples=8; dark=mth('MULTIPLY',ramp(ao.outputs['AO'],.85,.25),dirt*2); color=mix(dark,color,tuple(x*.18 for x in c[:3])+(1,))
    rgh=new('ShaderNodeMapRange'); rgh.inputs[1].default_value=.25; rgh.inputs[2].default_value=.75; rgh.inputs[3].default_value=max(.05,rough-.1); rgh.inputs[4].default_value=min(1,rough+.14); L.new(mth('ADD',mth('MULTIPLY',fine,.6),mth('MULTIPLY',scr,.4)),rgh.inputs[0]); R=rgh.outputs[0]; ME=None
    if wear:
        bv=new('ShaderNodeBevel'); bv.samples=6; bv.inputs['Radius'].default_value=.55; g=new('ShaderNodeNewGeometry'); d=new('ShaderNodeVectorMath'); d.operation='DOT_PRODUCT'; L.new(bv.outputs[0],d.inputs[0]); L.new(g.outputs['Normal'],d.inputs[1]); edge=ramp(d.outputs['Value'],.992,.90)
        w=ramp(mth('ADD',mth('MULTIPLY',edge,.75),mth('MULTIPLY',ramp(fine,.30,.70),.62)),1.0-wear*.42,1.06-wear*.42); s2=mth('MULTIPLY',ramp(scr,.60-.04*wear,.64-.04*wear),ramp(noise(.22,4,w=11),.50,.62)); w=mth('MAXIMUM',w,mth('MULTIPLY',s2,.6*wear)); color=mix(w,color,hx(under)); q=new('ShaderNodeMix'); L.new(w,q.inputs[0]); q.inputs[2].default_value=metal; q.inputs[3].default_value=undermetal; ME=q.outputs[0]; bmp=mth('SUBTRACT',mth('MULTIPLY',fine,.25),mth('MULTIPLY',w,.5))
    else: bmp=mth('ADD',mth('MULTIPLY',fine,.5),mth('MULTIPLY',scr,.5 if not grain else 1))
    L.new(color,b.inputs['Base Color']); L.new(R,b.inputs['Roughness']); L.new(ME,b.inputs['Metallic']) if ME else setattr(b.inputs['Metallic'],'default_value',metal)
    bp=new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; bp.inputs['Distance'].default_value=bump; L.new(bmp,bp.inputs['Height']); L.new(bp.outputs[0],b.inputs['Normal']); b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12
    return m
def glass(name,col,glow=0):
    if name in MAT: return MAT[name]
    ASK[name]=dict(col=col,rough=.1)
    m=bpy.data.materials.new(name); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=hx(col); b.inputs['Roughness'].default_value=.05; b.inputs['Transmission Weight'].default_value=.9; b.inputs['IOR'].default_value=1.3
    if glow: b.inputs['Emission Color'].default_value=hx(col); b.inputs['Emission Strength'].default_value=glow
    MAT[name]=m; return m
OBS=[]; PART=['']; GAME='game.py' in sys.argv[0]     # in the game parts are lit and moved by code
def part(name=''): PART[0]=name
PIVOT={}
def pivot(name,at): PIVOT[name]=at     # what a part turns around
def put(me,m,at=(0,0,0),rot=(0,0,0),bevel=.12,seg=3,angle=32,smooth=True,sub=0,name='p'):
    if GAME: seg=1; sub=min(sub,1); bevel=0 if bevel and bevel<.13 else bevel
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); o.location=at; o.rotation_euler=rot; me.materials.append(m if not isinstance(m,str) else MAT[m]); OBS.append(o); o['part']=PART[0]
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(angle); b.harden_normals=True; b.use_clamp_overlap=True
    if smooth: me.shade_smooth()
    if not bevel and smooth: 
        w=o.modifiers.new('e','EDGE_SPLIT'); w.split_angle=math.radians(40)
    return o
def mesh(V,F): me=bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in V],[],F); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); return me
def curve(P,n=40):
    """A soft outline for the lathe."""
    return [(float(a),max(0.,float(r))) for a,r,_ in smoothpath([(a,r,0) for a,r in P],n)]
def box(s,at,m,rot=(0,0,0),bevel=.12,**k): a,b,c=[x/2 for x in s]; return put(mesh([(x,y,z) for x in(-a,a) for y in(-b,b) for z in(-c,c)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]),m,at,rot,bevel,**k)
def prism(P,w,m,y=0,bevel=.15,taper=None,**k):
    """A side view, given thickness. taper(x,z) -> how much of the thickness there."""
    n=len(P); f=taper or(lambda x,z:1); V=[(x,y+s*w/2*f(x,z),z) for s in(-1,1) for x,z in P]; return put(mesh(V,[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]),m,bevel=bevel,**k)
AX=dict(x=(0,pi/2,0),y=(-pi/2,0,0),z=(0,0,0))
def lathe(prof,at,m,axis='x',n=40,bevel=.08,**k):
    """prof: (how far along, radius)."""
    if GAME and n>=40: n=max(10,min(32,int(9+max(r for _,r in prof)*1.7)))
    V=[];F=[]; rows=[]
    for a,r in prof:
        if r<1e-4: rows.append([len(V)]); V.append((0,0,a))
        else: rows.append(list(range(len(V),len(V)+n))); V+=[(r*cos(2*pi*j/n),r*sin(2*pi*j/n),a) for j in range(n)]
    for p,q in zip(rows,rows[1:]):
        for j in range(n):
            i=(j+1)%n; f=[p[j%len(p)],p[i%len(p)],q[i%len(q)],q[j%len(q)]]; f=list(dict.fromkeys(f)); F.append(tuple(f)) if len(f)>2 else 0
    if len(rows[0])>1: F.append(tuple(rows[0]))
    if len(rows[-1])>1: F.append(tuple(rows[-1]))
    return put(mesh(V,F),m,at,AX[axis] if isinstance(axis,str) else axis,bevel,**k)
def cyl(r,l,at,m,axis='x',**k): return lathe([(-l/2,r),(l/2,r)],at,m,axis,**k)
def smoothpath(P,n=60):
    P=np.array(P,float); d=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]); t=np.linspace(0,d[-1],n); out=[]
    from mathutils import geometry
    k=len(P); Q=[P[0]*2-P[1],*P,P[-1]*2-P[-2]]
    for x in t:
        i=min(k-2,max(0,int(np.searchsorted(d,x)-1))); u=(x-d[i])/(d[i+1]-d[i]); a,b,c,e=Q[i],Q[i+1],Q[i+2],Q[i+3]; out.append(.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-e)*u*u+(-a+3*b-3*c+e)*u**3))
    return np.array(out)
def tube(P,r,m,k=14,smooth=True,n=60,**kw):
    if GAME: k=min(k,8 if (r(0) if callable(r) else r)>1.1 else 6); n=min(n,13)
    P=smoothpath(P,n) if smooth else np.array(P,float); V=[];F=[]; T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; a=np.cross(T[0],(0,0,1) if abs(T[0][2])<.9 else (0,1,0)); a/=np.linalg.norm(a); rr=r if callable(r) else lambda t:r
    for i,p in enumerate(P): a=a-T[i]*a.dot(T[i]); a/=np.linalg.norm(a); b=np.cross(T[i],a); q=rr(i/(len(P)-1)); V+=[p+(a*cos(w)+b*sin(w))*q for w in np.linspace(0,2*pi,k,endpoint=False)]
    for i in range(len(P)-1): F+=[(i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j) for j in range(k)]
    F+=[tuple(range(k)),tuple(range((len(P)-1)*k,len(P)*k))]; return put(mesh(V,F),m,bevel=0,**kw)
def loft(secs,m,sub=0,**k):
    """secs: rings of the same number of points."""
    n=len(secs[0]); V=[p for s in secs for p in s]; F=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(secs)-1) for j in range(n)]+[tuple(range(n)),tuple(range((len(secs)-1)*n,len(secs)*n))]; return put(mesh(V,F),m,sub=sub,**k)
def oval(c,ax,ay,dirx,diry,n=28,p=2.4):
    f=lambda x:math.copysign(abs(x)**(2/p),x); return [Vector(c)+Vector(dirx)*ax*f(cos(a))+Vector(diry)*ay*f(sin(a)) for a in np.linspace(0,2*pi,n,endpoint=False)]
def grip(m,secs,lean=.26,**k):
    """The part the hand holds. secs: (how far down, half length front to back, half thickness, how far forward)."""
    return loft([oval((f-d*lean,0,-d),a,b,(cos(lean),0,-sin(lean)) if False else (1,0,0),(0,1,0)) for d,a,b,f in secs],m,bevel=.12,**k)
def text(t,size,at,m,rot=(pi/2,0,0),font='/usr/share/fonts/opentype/inter/Inter-Black.otf',depth=.02,align='CENTER'):
    if GAME and size<1.3: return  # nobody can read that in the game
    c=bpy.data.curves.new('t','FONT'); c.body=t; c.size=size; rye=GAME and 'rye' in font.lower(); c.resolution_u=1 if GAME else 12; c.extrude=0 if GAME else depth; c.align_x=align; c.align_y='CENTER'; c.font=bpy.data.fonts.load(font,check_existing=True); o=bpy.data.objects.new('t',c); sc.collection.objects.link(o); me=bpy.data.meshes.new_from_object(o); bpy.data.objects.remove(o)
    if 0: pass  # the game's left is Blender's right: words must be written backwards here to read right there
    return put(me,m,at,rot,bevel=0,smooth=False)
def bolt(at,m,r=.35,axis='y',l=.3): 
    o=lathe([(-l/2,r),(l/2,r)],at,m,axis,n=6,bevel=.05); return o
def guard(m,x0=1.6,x1=7.2,top=6.2,low=1.6,r=.28): return tube([(x1,0,top),(x1+.15,0,top-1.6),(x1-.9,0,low+.4),((x0+x1)/2,0,low),(x0+1.0,0,low+.1),(x0+.1,0,low+.5)],r,m,k=12)
def trigger(m,x=4.4,top=6.4): return prism([(x-.5,top),(x+.7,top),(x+.35,top-1.4),(x+.75,top-2.9),(x+.35,top-3.0),(x-.25,top-1.5)],.7,m,bevel=.1)
