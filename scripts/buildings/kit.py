# KIT: carpentry for buildings. Space: X out of the front door, Y along the street, Z up. Meters. The front wall is at X = 0.
import math,random,json,os,glob; import numpy as np, bpy
from mathutils import Vector,Matrix,Euler
HERE=os.path.dirname(os.path.abspath(__file__)); PH=os.environ.get('POLYHAVEN','/home/claude/ph'); WHERE=json.load(open(HERE+'/out/layers.json')); R=random.Random(4)
STANDS={'worn','panel','wall','ceil','beam','roof'}  # their boards run up and down in the picture
class Part:
    """Triangles and quads that belong together: corners, where on which picture, and whether they shine."""
    def __init__(s): s.v=[];s.f=[];s.uv=[];s.l=[];s.g=[]
    def quad(s,P,UV,layer,glow=0): o=len(s.v); s.v+=[tuple(map(float,p)) for p in P]; s.f.append(tuple(range(o,o+len(P)))); s.uv.append([tuple(map(float,q)) for q in UV]); s.l.append(layer); s.g.append(glow)
PARTS={}
def part(n): return PARTS.setdefault(n,Part())
class Frame:
    """Everything made while this is on is moved and turned."""
    M=Matrix.Identity(4)
    def __init__(s,at=(0,0,0),turn=(0,0,0),scale=1): s.m=Matrix.LocRotScale(Vector(at),Euler(turn),Vector((scale,)*3) if not hasattr(scale,'__len__') else Vector(scale))
    def __enter__(s): s.old=Frame.M; Frame.M=Frame.M@s.m
    def __exit__(s,*a): Frame.M=s.old
def T(p): return tuple(Frame.M@Vector(p))
def board(to,size,at,mat,turn=(0,0,0),grain=None,cut=.006,seg=0,shift=None,glow=0,open_=()):
    """A piece of wood (or metal) with its edges taken off. grain: along which side its fibers run (0,1,2), else the longest."""
    s=np.array(size,float)/2; g=int(np.argmax(s)) if grain is None else grain; w=WHERE[mat]; m=w['meters']; L=w['layer']; c=min(cut,*(s*.45)); sh=(R.random()*3,R.random()*3) if shift is None else shift
    q=Matrix.LocRotScale(Vector(at),Euler(turn),None); P=part(to); cuts=np.linspace(-s[g],s[g],max(1,int(math.ceil(2*s[g]/seg)))+1) if seg else np.array([-s[g],s[g]])
    a,b=[i for i in range(3) if i!=g]
    fit=lambda along,across: ((across/m+sh[1],along/m+sh[0]) if mat in STANDS else (along/m+sh[0],across/m+sh[1]))
    # The outline across the grain: eight corners. Pushed along the grain, with a small cap.
    ring=[(s[a],s[b]-c),(s[a]-c,s[b]),(-s[a]+c,s[b]),(-s[a],s[b]-c),(-s[a],-s[b]+c),(-s[a]+c,-s[b]),(s[a]-c,-s[b]),(s[a],-s[b]+c)]
    def pt(r,z): p=[0,0,0]; p[a],p[b],p[g]=r[0],r[1],z; return p
    def put(ps,us): 
        n=(Vector(ps[1])-Vector(ps[0])).cross(Vector(ps[2])-Vector(ps[0])); mid=sum((Vector(p) for p in ps),Vector())/len(ps); mid[g]*=.0 if abs(mid[g])<s[g]-1e-6 else 1
        if n.dot(mid)<0: ps=ps[::-1];us=us[::-1]
        P.quad([T(q@Vector(p)) for p in ps],us,L,glow)
    around=[0]
    for i in range(8): around.append(around[-1]+math.dist(ring[i],ring[(i+1)%8]))
    for i in range(8):
        r0,r1=ring[i],ring[(i+1)%8]
        for z0,z1 in zip(cuts[:-1],cuts[1:]): put([pt(r0,z0),pt(r1,z0),pt(r1,z1),pt(r0,z1)],[fit(z0,around[i]),fit(z0,around[i+1]),fit(z1,around[i+1]),fit(z1,around[i])])
    for z in(-s[g],s[g]):
        if (0 if z<0 else 1) in open_: continue
        put([pt(r,z) for r in ring],[fit(r[0],r[1]) for r in ring])
def sheet(to,P,mat,uv=None,glow=0,scale=1,turn=False):
    """A flat piece with four corners (counterclockwise from its front)."""
    w=WHERE[mat]; m=w['meters']*scale; a,b,d=Vector(P[0]),Vector(P[1]),Vector(P[3]); u=(b-a).length; n=(b-a).cross(d-a).normalized(); ex=(b-a).normalized(); ey=n.cross(ex); us=[((Vector(p)-a).dot(ex)/m,(Vector(p)-a).dot(ey)/m) for p in P] if uv is None else uv
    if turn: us=[(y,x) for x,y in us]
    part(to).quad([T(p) for p in P],us,w['layer'],glow)
def world_sheet(to,P,mat,ax,ay,flip=False):
    """Like sheet, but the picture runs on from piece to piece. ax, ay: which coordinates go across and up."""
    w=WHERE[mat]; m=w['meters']; part(to).quad([T(p) for p in P],[(p[ax]/m,p[ay]/m) for p in P],w['layer'])
def sign(to,P,cell,glow=0):
    """Words. P: lower left, lower right, upper right, upper left, seen from the front."""
    n=next(k for k in WHERE if k.startswith('sign') and cell in WHERE[k]['cells']); x,y,w,h=WHERE[n]['cells'][cell]; q=.0015; part(to).quad([T(p) for p in P],[(x+q,1-y-h+q),(x+w-q,1-y-h+q),(x+w-q,1-y-q),(x+q,1-y-q)],WHERE[n]['layer'],glow)
def rod(to,path,r,mat,k=10,caps=True,uvk=None,glow=0):
    path=[Vector(p) for p in path]; w=WHERE[mat]; m=w['meters']; P=part(to); n=len(path); rr=r if hasattr(r,'__len__') else [r]*n; t=[(path[min(i+1,n-1)]-path[max(i-1,0)]).normalized() for i in range(n)]; up=Vector((0,0,1)) if abs(t[0].z)<.9 else Vector((1,0,0)); a=t[0].cross(up).normalized(); G=[];l=0;U=[]
    for i,p in enumerate(path):
        a=(a-t[i]*a.dot(t[i])).normalized(); b=t[i].cross(a); G.append([p+(a*math.cos(q)+b*math.sin(q))*rr[i] for q in [2*math.pi*j/k for j in range(k)]]); l+=(p-path[i-1]).length if i else 0; U.append(l/m)
    for i in range(n-1):
        for j in range(k):
            j2=(j+1)%k; c=2*math.pi*max(rr)/m/k; ps=[G[i][j],G[i][j2],G[i+1][j2],G[i+1][j]]; us=[(U[i],j*c),(U[i],(j+1)*c),(U[i+1],(j+1)*c),(U[i+1],j*c)]; P.quad([T(p) for p in ps],us,w['layer'],glow)
    if caps:
        for g,fl in((G[0],True),(G[-1],False)): g=g[::-1] if fl else g; P.quad([T(p) for p in g],[(.5+(p-g[0]).dot(a)/m,.5+(p-g[0]).dot(b)/m) for p in g],w['layer'],glow)
def lathe(to,prof,at,mat,k=14,glow=0,cell=None,arc=None):
    """Turned on a lathe: prof = [(radius, height)...]. arc: a label wrapped around this much of it."""
    w=WHERE[mat]; m=w.get('meters',1); P=part(to); n=len(prof); 
    for i in range(n-1):
        for j in range(k):
            A=[2*math.pi*(j+d)/k for d in(0,1)]; ps=[(at[0]+prof[i+e][0]*math.cos(q),at[1]+prof[i+e][0]*math.sin(q),at[2]+prof[i+e][1]) for e,q in((0,A[0]),(0,A[1]),(1,A[1]),(1,A[0]))]; us=[((j+d)/k*2*math.pi*.05/m,prof[i+e][1]/m) for e,d in((0,0),(0,1),(1,1),(1,0))]
            if prof[i][0]<1e-5: ps=ps[1:];us=us[1:]
            elif prof[i+1][0]<1e-5: ps=ps[:3];us=us[:3]
            P.quad([T(p) for p in ps],us,w['layer'],glow)
def suit(to,at=(0,0,0),yaw=0,scale=1):
    """Clothes with nobody in them (suit.py)."""
    import pickle; P=part(to); w=WHERE['suit']; x,y,s=w['box']
    with Frame(at,(0,0,yaw),scale):
        rot=Frame.M.to_3x3().inverted().transposed()
        for ps,us,ns in pickle.load(open(HERE+'/out/suit.pkl','rb')): NORMALS[(to,len(P.f))]=[tuple((rot@Vector(v)).normalized()) for v in ns]; P.quad([T(p) for p in ps],[(x+min(.999,max(.001,u%1))*s,1-y-s+min(.999,max(.001,v%1))*s) for u,v in us],w['layer'])
def wrap(to,at,r,z0,z1,cell,turn=0,arc=1.9,k=5):
    """A label around something round."""
    n=next(q for q in WHERE if q.startswith('sign') and cell in WHERE[q]['cells']); x,y,w,h=WHERE[n]['cells'][cell]; P=part(to); A=[turn-arc/2+arc*i/k for i in range(k+1)]
    for i in range(k): P.quad([T((at[0]+r*math.cos(a),at[1]+r*math.sin(a),at[2]+z)) for a,z in((A[i],z0),(A[i+1],z0),(A[i+1],z1),(A[i],z1))],[(x+w*u,1-y-h+h*v) for u,v in((i/k,.02),((i+1)/k,.02),((i+1)/k,.98),(i/k,.98))],WHERE[n]['layer'])
_cache={}
def _asset(name,keep,only,skip):
    key=(name,keep,only,skip)
    if key in _cache: return _cache[key]
    f=glob.glob(f'{PH}/models-*/{name}/1k/*.gltf')[0]; old=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new=[o for o in bpy.data.objects if o not in old]; out=[]
    for o in new:
        if o.type=='MESH' and (not only or any(k in o.name for k in only)) and not any(k in o.name for k in skip):
            me=o.data; me.transform(o.matrix_world); o.parent=None; o.matrix_world=Matrix.Identity(4)
            if keep<1 and len(me.polygons)>150: 
                bpy.context.view_layer.objects.active=o; d=o.modifiers.new('d','DECIMATE'); d.ratio=keep; d.use_collapse_triangulate=True; o2=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me=bpy.data.meshes.new_from_object(o2)
            me.calc_loop_triangles(); uv=me.uv_layers[0].data; no=me.corner_normals
            for t in me.loop_triangles:
                mt=me.materials[t.material_index].name.split('.')[0] if me.materials else name
                if 'mat:'+mt in skip: continue
                if mt.endswith('glass') or mt.endswith('_lamp') and False: 
                    if 'keepglass' not in skip: continue
                out.append((mt,[tuple(me.vertices[me.loops[l].vertex_index].co) for l in t.loops],[tuple(uv[l].uv) for l in t.loops],[tuple(no[l].vector) for l in t.loops]))
    for o in new: bpy.data.objects.remove(o)
    _cache[key]=out; return out
NORMALS={}  # corner normals of scanned things, by part and face
def thing(to,name,at,yaw=0,scale=1,keep=1.,tilt=(0,0),only=None,skip=(),glow={}):
    """A scanned thing from Poly Haven. keep: how much of its detail stays."""
    P=part(to); n=0
    with Frame(at,(tilt[0],tilt[1],yaw),scale):
        rot=Frame.M.to_3x3().inverted().transposed()
        for mt,ps,us,ns in _asset(name,keep,tuple(only) if only else None,tuple(skip)):
            w=WHERE.get(mt) or WHERE.get(name) or WHERE.get(mt.replace('_02','_01'))
            if not w: raise SystemExit(f'no picture for {name}: {mt}')
            x,y,s=w['box']; q=.001; f=lambda t: min(1-q,max(q,t-math.floor(t) if not 0<=t<=1 else t)); NORMALS[(to,len(P.f))]=[tuple((rot@Vector(v)).normalized()) for v in ns]
            P.quad([T(p) for p in ps],[(x+f(u)*s,1-y-s+f(v)*s) for u,v in us],w['layer'],glow.get(mt,0)); n+=1
    return n
def cushion(to,size,at,mat,e=.35,n=12,bend=None,turn=0):
    """Something soft: between a box and an egg. bend(point) -> point, in its own space."""
    w=WHERE[mat]; m=w['meters']; P=part(to); sg=lambda x,k:math.copysign(abs(x)**k,x); G=[];U=[]
    with Frame(at,(0,0,turn)):
        for i in range(n+1):
            v=-math.pi/2+math.pi*i/n; row=[];ur=[]
            for j in range(2*n+1):
                u=-math.pi+math.pi*j/n; p=[size[0]/2*sg(math.cos(v),e)*sg(math.cos(u),e),size[1]/2*sg(math.cos(v),e)*sg(math.sin(u),e),size[2]/2*sg(math.sin(v),e)]
                if bend: p=bend(p)
                row.append(p); ur.append(((p[0]+p[2]*.7)/m,(p[1]+p[2]*.7)/m))
            G.append(row); U.append(ur)
        nr=lambda i,j:(Vector(G[min(i+1,n)][j])-Vector(G[max(i-1,0)][j])).cross(Vector(G[i][(j+1)%(2*n) if j<2*n else 1])-Vector(G[i][j-1 if j else 2*n-1]))
        N=[[None]*(2*n+1) for _ in range(n+1)]; rot=Frame.M.to_3x3().inverted().transposed()
        for i in range(n+1):
            for j in range(2*n+1): q=-nr(i,j); q=Vector((0,0,1 if i==n else -1)) if q.length<1e-9 or i in(0,n) else q.normalized(); N[i][j]=tuple((rot@q).normalized())
        for i in range(n):
            for j in range(2*n):
                k=[(i,j),(i,j+1),(i+1,j+1),(i+1,j)]
                if i==0: k=k[1:] if False else [k[0],k[2],k[3]]
                elif i==n-1: k=k[:3]
                NORMALS[(to,len(P.f))]=[N[a][b] for a,b in k]; P.quad([T(G[a][b]) for a,b in k],[U[a][b] for a,b in k],w['layer'])
def drape(to,path,z0,z1,mat,wave=.16,deep=.035,rows=5):
    """A curtain hanging from a rail: path = where the rail goes. Both sides."""
    w=WHERE[mat]; m=w['meters']; P=part(to); path=[Vector((*p,0)) for p in path]; L=[0]
    for a,b in zip(path,path[1:]): L.append(L[-1]+(b-a).length)
    n=int(L[-1]/wave*6); pts=[]
    for i in range(n+1):
        s=L[-1]*i/n; k=max(0,min(len(path)-2,next((j-1 for j,q in enumerate(L) if q>=s and j),0))); d=(path[k+1]-path[k]).normalized(); p=path[k]+d*(s-L[k]); pts.append((p,Vector((-d.y,d.x,0)),s))
    for i in range(n):
        for j in range(rows):
            q=[]
            for a,b in((i,j),(i+1,j),(i+1,j+1),(i,j+1)):
                p,o,s=pts[a]; h=z0+(z1-z0)*b/rows; amp=deep*(1.15-.45*b/rows); f=s/wave*2*math.pi; q.append(((p.x+o.x*amp*math.sin(f+.6*math.sin(s*3)),p.y+o.y*amp*math.sin(f+.6*math.sin(s*3)),h),(s*1.5/m,h/m)))
            c=[T(x[0]) for x in q]; u=[x[1] for x in q]; P.quad(c,u,w['layer']); P.quad(c[::-1],u[::-1],w['layer'])
