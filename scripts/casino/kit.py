# KIT: shapes for the casino. X right, Y = the game's z (north), Z up, meters, from the casino's own middle.
# Everything lands in a PART (what the game can show by itself) as triangles and quads with their corners' normals, their place on a picture, and whether they shine.
import bpy,math,json,os,random; import numpy as np; from mathutils import Vector,Matrix,Euler
HERE=os.environ.get('PLACE') or os.path.dirname(os.path.abspath(__file__)); W=json.load(open(HERE+'/out/layers.json')); R=random.Random(7); PI,TAU=math.pi,2*math.pi
SW=W['swatch']['cells']; PC={n:(w['layer'],c['box']) for w in W.values() if 'cells' in w for n,c in w['cells'].items() if 'box' in c}
class Part:
    def __init__(s): s.P=[];s.N=[];s.U=[];s.size=[];s.L=[];s.G=[]
PARTS={}; NOW=['hall']; M=[Matrix.Identity(4)]; LAMPS=[]
class part:
    """Everything made while this is on goes into that part."""
    def __init__(s,n): s.n=n
    def __enter__(s): NOW.append(s.n)
    def __exit__(s,*a): NOW.pop()
class at:
    def __init__(s,x,y,z=0,yaw=0,k=1,turn=None): s.m=Matrix.LocRotScale(Vector((x,y,z)),Euler(turn or (0,0,yaw)),Vector((k,k,k)))
    def __enter__(s): M.append(M[-1]@s.m)
    def __exit__(s,*a): M.pop()
GLOW=dict(warm=3,letter=1,redlight=3,bluelight=2,greenlight=2) # 5 and up: a lamp. 1 to 4: a picture that shines
def emit(ps,ns,mat,uv=None,glow=None):
    """One flat piece. mat: a surface ('stone'), a plain color ('red'), or 'pic' with its own uv."""
    T=M[-1]; n3=T.to_3x3(); P=[T@Vector(p) for p in ps]; Q=[(n3@Vector(n)).normalized() for n in ns]
    if (P[1]-P[0]).cross(P[2]-P[0]).dot(sum(Q,Vector()))<0: P=P[::-1];Q=Q[::-1];uv=uv and list(uv)[::-1] # corners run the way the piece looks
    p=PARTS.setdefault(NOW[-1],Part()); g=GLOW.get(mat,0) if glow is None else glow
    if not isinstance(mat,int) and mat in SW: l=W['swatch']['layer']; c=SW[mat]['at']; U=[(c[0],1-c[1])]*len(P)
    elif uv is not None: l=mat; U=uv
    else:
        w=W[mat]; l=w['layer']; a=sum(Q,Vector()); k=max(range(3),key=lambda i:abs(a[i])); i,j=((1,2),(0,2),(0,1))[k]; mx,my=w.get('size') or (w['meters'],)*2; U=[(q[i]/mx,q[j]/my) for q in P]; b=(math.floor(U[0][0]),math.floor(U[0][1])); U=[(u-b[0],v-b[1]) for u,v in U]
    p.P+=[tuple(q) for q in P]; p.N+=[tuple(q) for q in Q]; p.U+=U; p.size.append(len(P)); p.L.append(l); p.G.append(g)
def face(ps,mat,uv=None,glow=None): n=(Vector(ps[1])-Vector(ps[0])).cross(Vector(ps[2])-Vector(ps[0])); emit(ps,[n]*len(ps),mat,uv,glow)
def grid(o,a,b,mat,step=.8,uv=None,glow=None):
    """A flat piece from corner o along a and b, in small squares, so that light can change across it."""
    o,a,b=Vector(o),Vector(a),Vector(b); n,m=max(1,round(a.length/step)),max(1,round(b.length/step)); nn=a.cross(b).normalized()
    for i in range(n):
        for j in range(m): emit([o+a*(i+d)/n+b*(j+e)/m for d,e in((0,0),(1,0),(1,1),(0,1))],[nn]*4,mat,None if uv is None else [(uv[0]+(uv[2])*(i+d)/n,uv[1]+uv[3]*(j+e)/m) for d,e in((0,0),(1,0),(1,1),(0,1))],glow)
def box(s,p,mat,rot=(0,0,0),cut=.015,step=.9,skip=()):
    """Edges taken off. skip: sides nobody sees ('z-','y+',...)."""
    h=[x/2 for x in s]; c=min(cut,min(h)*.45)
    with at(*p,turn=rot):
        for k in range(3):
            i,j=(k+1)%3,(k+2)%3
            for sg in(-1,1):
                if 'xyz'[k]+'-+'[sg>0] in skip: continue
                o=[0,0,0]; o[k]=sg*h[k]; a=[0,0,0]; b=[0,0,0]; e1,e2=(i,j) if sg>0 else (j,i); o[e1]=-h[e1]+c; o[e2]=-h[e2]+c; a[e1]=2*(h[e1]-c); b[e2]=2*(h[e2]-c); grid(o,a,b,mat,step)
        if c<=0: return
        for k in range(3): # the twelve edges
            i,j=(k+1)%3,(k+2)%3
            for si in(-1,1):
                for sj in(-1,1):
                    if 'xyz'[i]+'-+'[si>0] in skip or 'xyz'[j]+'-+'[sj>0] in skip: continue
                    def q(z,near): v=[0,0,0]; v[k]=z*(h[k]-c); v[i]=si*(h[i] if near else h[i]-c); v[j]=sj*(h[j]-c if near else h[j]); return v
                    n1=[0,0,0]; n1[i]=si; n2=[0,0,0]; n2[j]=sj; n=max(1,round(2*h[k]/max(step,.9)))
                    for t in range(n):
                        z0,z1=-1+2*t/n,-1+2*(t+1)/n; ps=[q(z0,1),q(z1,1),q(z1,0),q(z0,0)]; ns=[n1,n1,n2,n2]
                        if (Vector(ps[1])-Vector(ps[0])).cross(Vector(ps[2])-Vector(ps[0])).dot(Vector(n1)+Vector(n2))<0: ps=ps[::-1];ns=ns[::-1]
                        emit(ps,ns,mat)
        if c>.01: # the corners
            for a in(-1,1):
                for b in(-1,1):
                    for d in(-1,1): any(k+'-+'[v>0] in skip for k,v in zip('xyz',(a,b,d))) or emit([(a*h[0],b*(h[1]-c),d*(h[2]-c)),(a*(h[0]-c),b*h[1],d*(h[2]-c)),(a*(h[0]-c),b*(h[1]-c),d*h[2])],[(a,0,0),(0,b,0),(0,0,d)],mat)
def lathe(prof,p,mat,n=20,rot=(0,0,0),scale=(1,1,1),crease=.7,a0=0,a1=TAU,glow=None,cap=True):
    """Turned on a lathe: prof = [(radius, height)...], from the bottom up."""
    T=Matrix.LocRotScale(Vector(p),Euler(rot),Vector(scale)); M.append(M[-1]@T); k=len(prof); seg=[]
    for (r0,z0),(r1,z1) in zip(prof[:-1],prof[1:]): d=Vector((z1-z0,-(r1-r0))); seg.append(d.normalized() if d.length>1e-9 else Vector((1,0)))
    full=abs(a1-a0-TAU)<1e-6
    for i in range(k-1):
        (r0,z0),(r1,z1)=prof[i],prof[i+1]; e=seg[i]; lo=(seg[i-1]+e).normalized() if i>0 and seg[i-1].dot(e)>math.cos(crease) else e; hi=(seg[i+1]+e).normalized() if i<k-2 and seg[i+1].dot(e)>math.cos(crease) else e
        if abs(z1-z0)+abs(r1-r0)<1e-6: continue
        for j in range(n):
            A,B=a0+(a1-a0)*j/n,a0+(a1-a0)*(j+1)/n; c=lambda a,r,z:(r*math.cos(a),r*math.sin(a),z); m=lambda a,d:(d.x*math.cos(a),d.x*math.sin(a),d.y); ps=[c(A,r0,z0),c(B,r0,z0),c(B,r1,z1),c(A,r1,z1)]; ns=[m(A,lo),m(B,lo),m(B,hi),m(A,hi)]
            if r0<1e-5: ps=ps[:1]+ps[2:];ns=ns[:1]+ns[2:]
            elif r1<1e-5: ps=ps[:3];ns=ns[:3]
            emit(ps,ns,mat,glow=glow)
    if cap and full:
        for q,s in((0,-1),(k-1,1)):
            r,z=prof[q]
            if r>1e-4:
                for j in range(n): A,B=TAU*j/n,TAU*(j+1)/n; t=[(0,0,z),(r*math.cos(A),r*math.sin(A),z),(r*math.cos(B),r*math.sin(B),z)]; emit(t if s>0 else t[::-1],[(0,0,s)]*3,mat,glow=glow)
    M.pop()
def cyl(r,h,p,mat,rot=(0,0,0),n=16,cut=.008,r2=None,cap=True,glow=None): q=r if r2 is None else r2; c=min(cut,r*.3,h*.3); lathe([(r,-h/2),(q,h/2)] if c<=0 or not cut else [(r-c,-h/2),(r,-h/2+c),(q,h/2-c),(q-c,h/2)],p,mat,n,rot,crease=.9 if c else .1,cap=cap,glow=glow)
def ball(r,p,mat,n=8,scale=(1,1,1),glow=None): k=max(2,n//2); lathe([(r*math.sin(PI*i/k),-r*math.cos(PI*i/k)) for i in range(k+1)],p,mat,n,scale=scale,crease=3,glow=glow)
def tube(path,r,mat,closed=False,n=6,glow=None,caps=True):
    P=[Vector(q) for q in path]; k=len(P); rr=r if hasattr(r,'__len__') else [r]*k; tan=[((P[(i+1)%k] if closed else P[min(i+1,k-1)])-(P[(i-1)%k] if closed else P[max(i-1,0)])).normalized() for i in range(k)]; up=Vector((0,0,1)) if abs(tan[0].z)<.9 else Vector((1,0,0)); a=up.cross(tan[0]).normalized(); G=[]
    for i in range(k): a=(a-tan[i]*a.dot(tan[i])).normalized(); b=tan[i].cross(a); G.append([(a*math.cos(TAU*j/n)+b*math.sin(TAU*j/n)) for j in range(n)])
    for i in range(k if closed else k-1):
        i2=(i+1)%k
        for j in range(n): j2=(j+1)%n; ns=[G[i][j],G[i][j2],G[i2][j2],G[i2][j]]; emit([P[i]+ns[0]*rr[i],P[i]+ns[1]*rr[i],P[i2]+ns[2]*rr[i2],P[i2]+ns[3]*rr[i2]],ns,mat,glow=glow)
    if caps and not closed:
        for i,s in((0,-1),(k-1,1)): ps=[P[i]+g*rr[i] for g in G[i]]; emit(ps if s>0 else ps[::-1],[tan[i]*s]*n,mat,glow=glow)
def ring(R_,r,p,mat,n=40,k=6,glow=None): tube([(p[0]+R_*math.cos(TAU*i/n),p[1]+R_*math.sin(TAU*i/n),p[2]) for i in range(n)],r,mat,True,k,glow)
def pic(name,w,h,p,yaw=0,glow=0,step=9,tilt=0):
    """A small picture that looks toward -y, turned by yaw."""
    l,(x,y,cw,ch)=PC[name]; e=.002
    with at(*p,turn=(tilt,0,yaw)): grid((-w/2,0,-h/2),(w,0,0),(0,0,h),l,step,(x+e,1-y-ch+e,cw-2*e,ch-2*e),glow)
def lamp(p,color,power,r=.18): q=M[-1]@Vector(p); LAMPS.append((*q,color,power,r))
_font={}
def letters(text,size,p,mat,yaw=0,depth=.012,ff='Caladea:bold',res=3,glow=None):
    """Letters cut out of gold. The word's middle is at p, looking toward -y."""
    import bpy,subprocess
    key=(text,size,depth,ff)
    if key not in _font:
        f=subprocess.run(['fc-match','-f','%{file}',ff],capture_output=True,text=True).stdout; cu=bpy.data.curves.new('f','FONT'); cu.body=text; cu.font=next((q for q in bpy.data.fonts if q.filepath==f),None) or bpy.data.fonts.load(f); cu.size=size; cu.align_x='CENTER'; cu.align_y='CENTER'; cu.extrude=depth; cu.resolution_u=res; o=bpy.data.objects.new('f',cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles(); _font[key]=([tuple(v.co) for v in me.vertices],[tuple(t.vertices) for t in me.loop_triangles],[tuple(t.normal) for t in me.loop_triangles]); bpy.data.objects.remove(o)
    V,F,N=_font[key]
    with at(*p,yaw):
        with at(0,0,0,turn=(PI/2,0,0)):
            for f,n in zip(F,N):
                if n[2]<-.5: continue # their backs are against the wall
                emit([V[i] for i in f],[n]*3,mat,glow=glow)
