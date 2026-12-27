# OVERHEAD: the courier's sword. Hull plates on a live wire. Usage: python3 model.py  -> src/assets/sword/sword.bin
# Space: x = thickness, y = width (cutting edge at +y), z = length (the hand holds it at 0, the tip is at +z). Meters.
# Every plate is made around its own beginning (z = 0): the game lines them up, spreads them and folds them (src/hero/swordFold.ts).
import sys,json,math,gzip,os,numpy as np,bpy,bmesh
from math import pi,sin,cos
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE+'/../ship-interior')
import geo
from geo import *
M=geo.M; TAG=[]                                # which plate each piece of the mesh belongs to: 0 = the hilt
N=10; LN=.094; GAP=.0066; W,T=.046,.0125; SLANT=-.62   # the same LN and SLANT as in swordFold.ts
HX,HZ=.80,.76                                  # the hilt was drawn larger
now=0; add0=M.add
def add(V,F,UV,mat):
    V=np.asarray(V,float).reshape(-1,3)
    if now==0: V=V*[HX,HX,HZ]
    TAG.append((now,len(V))); add0(V,F,UV,mat)
M.add=add
def both(half): return half+[(-x,y,v) for x,y,v in half[::-1]][0 if abs(half[-1][0])>1e-7 else 1:]
def loftz(zs,sec,mat,ends=False,uvz=lambda z:z):
    """sec(z) -> [(x, y, v)] around the outline. v: place in the picture, 0 = edge, 1 = spine."""
    G=[];U=[]
    for z in zs: q=sec(z); G.append([(x,y,z+SLANT*y) for x,y,v in q]); U.append([(uvz(z),v) for x,y,v in q])
    G=np.array(G); c=G.mean(1,keepdims=True)[:-1]; M.grid(G,U,mat,to=lambda k:k-c)
    if ends:
        for i,s in((0,-1),(-1,1)): r=G[i]; m=r.mean(0); M.grid([r,np.repeat(m[None],len(r),0)],[U[i],U[i]],mat,to=lambda k:np.array([0,0,s*1.])+0*k)
def plate(outlines,depth,bevel,mat,place,uvk=4,res=2):
    """A flat shape with holes, thickness and rounded edges. place(points n×3) -> points."""
    cu=bpy.data.curves.new('p','CURVE'); cu.dimensions='2D'; cu.fill_mode='BOTH'; cu.extrude=max(1e-5,depth/2-bevel); cu.bevel_depth=bevel; cu.bevel_resolution=res; cu.offset=-bevel
    for o in outlines:
        s=cu.splines.new('POLY'); s.points.add(len(o)-1); s.use_cyclic_u=True
        for q,(a,b) in zip(s.points,o): q.co=(a,b,0,1)
    ob=bpy.data.objects.new('p',cu); bpy.context.scene.collection.objects.link(ob); me=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V=np.array([v.co[:] for v in me.vertices]); F=[tuple(p.vertices) for p in me.polygons]
    M.add(place(V),F,V[:,:2]*uvk+V[:,2:]*uvk,mat); bpy.data.objects.remove(ob)
def circle(r,n=24,x=0,y=0): return [(x+r*cos(a),y+r*sin(a)) for a in np.linspace(0,2*pi,n,endpoint=False)]
def oval(prof,mat,ex=1.,ey=1.34,n=32,r=.0015,uvk=6):
    """Turned on a lathe, then squeezed: handles are oval. prof: (radius, z)."""
    p=fillet(prof,r,2); l=plen(p); G=np.array([[(q*ex*sin(a),q*ey*cos(a),z) for a in np.linspace(0,2*pi,n+1)] for q,z in p]); zc=(p[:,1].min()+p[:,1].max())/2
    M.grid(G,[[(k/n*.35*uvk,t*uvk) for k in range(n+1)] for t in l],mat,to=lambda k:np.stack([k[...,0],k[...,1],(k[...,2]-zc)*.25],-1))
def ribbon(path,width,normal,thick,mat,uvk=20):
    """A band of cloth along a path. normal(i) -> outwards."""
    path=np.array(path); D=np.gradient(path,axis=0); D/=np.linalg.norm(D,axis=1)[:,None]; l=plen(path); G=[];U=[]
    prof=[(-.5,-.4),(-.5,.3),(-.36,.75),(0,.95),(.36,.75),(.5,.3),(.5,-.4)]
    for i,p in enumerate(path): n=normal(i); b=np.cross(D[i],n); b/=np.linalg.norm(b); G.append([p+b*a*width+n*h*thick for a,h in prof]); U.append([(l[i]*uvk,(a+.5)*width*uvk) for a,h in prof])
    G=np.array(G); c=path[:-1,None,:]; M.grid(G,U,mat,to=lambda k:k-c)
Zs=np.linspace

# ── The plates. 1 to 7 are always there, 8 and 9 come with the longer blade, 10 is the tip ──
for i in range(1,N+1):
    now=i; last=i==N; f=1-.040*min(i-1,7); u0=(i-1)/N; a,b=0,LN-GAP; place=lambda z:u0+min(z/LN,.999)/N
    keep=lambda z:1 if not last else max(.02,1-max(0,z/b-.25)/.75)**.8     # how much of the edge is left near the tip
    # The wire, up to the next plate and into the last one: it glows in the gaps
    # (its own bone, 10 + i: it pulls in while the joint folds)
    now=N+i
    if not last: loftz(Zs(b-.012,LN+.010,3),lambda z:both([(0,W*.30*f,0),(.0022,W*.22*f,.2),(.0030,0,.5),(.0022,-W*.36*f,.8),(0,-W*.40*f,1)]),'wire',ends=True)
    now=i
    if i==1: loftz(Zs(-.012,.012,3),lambda z:both([(0,W*.30,0),(.0030,0,.5),(0,-W*.40,1)]),'wire',ends=True)
    def edge(z):
        k=keep(z); e=(W/2*f)*k-.002*(1-k); q=.35+.65*k; return both([(0,e,0),(T*.10*f,e-.0028*k,.10),(T*.27*f*q,e-(e-.001)*.45,.45),(T*.40*f*q,.0012*f,.85),(T*.36*f*q,-.0012*f,1),(0,-.0012*f,1)])
    zz=Zs(a,b,3 if not last else 18); loftz(zz,edge,'blade',ends=True,uvz=place)
    # What glows: a thin strip on the cutting edge, and the light around it
    def strip(z):
        q=edge(z); e=q[0][1]; k=keep(z); side=lambda y:np.interp(e-y,[0,.0028*k,(e-.001)*.45],[0,T*.10*f,q[2][0]])
        return both([(0,e+.0009,0)]+[(side(e-d*k)+.0005,e-d*k,v) for d,v in((.0026,.25),(.0055,.55),(.0098,1))])
    loftz(zz,strip,'heat',ends=True)
    for s in(-1,1):
        gz=Zs(a,b+(0 if last else GAP),4 if not last else 18)
        M.grid([[(s*.0066,edge(min(z,b))[0][1]-.002+q*.060,z+SLANT*(edge(min(z,b))[0][1]-.002)+SLANT*0) for q in Zs(-1,1,13)] for z in gz],[[((i-1+z/LN)/N,(q+1)/2) for q in Zs(-1,1,13)] for z in gz],'halo',to=lambda k,s=s:np.array([s*1.,0,0])+0*k)
    def back(z):
        y0=-.0004*f; y1=-W/2*f; h=T/2*f-max(0,.0011-min(z-a,b-z))*.8; d=.0010 if .010<z<b-.010 and not last else 0
        return both([(0,y0,0),(h*.86,y0,.02),(h,y0-.0012,.08),(h,y0+(y1-y0)*.24,.24),(h-d,y0+(y1-y0)*.27,.27),(h-d,y0+(y1-y0)*.70,.70),(h,y0+(y1-y0)*.73,.73),(h,y1+.0023,.90),(h*.62,y1,.97),(0,y1,1)])
    loftz(np.concatenate([[a,a+.0006,a+.0011,a+.0098,a+.0101],Zs(a+.02,b-.02,2),[b-.0101,b-.0098,b-.0011,b-.0006,b]]),back,'paint',ends=True,uvz=place)
    if not last:
        for s in(-1,1):
            for z in(.006,b-.006): y=-W*.40*f; zz_=z+SLANT*y; x=s*T/2*f; G=[[(x+s*h,y+r_*cos(c),zz_+r_*sin(c)) for c in Zs(0,2*pi,11)] for r_,h in((.0023,-.0004),(.0022,.0005),(.0016,.0009),(0,.0010))]; M.grid(G,[[(0,0)]*11]*4,'steel',to=lambda k,s=s,x=x,y=y,zz_=zz_:np.array([s*1.,0,0])+(k-np.array([x,y,zz_]))*20)

# ── The hilt: a guard that catches the plates, a ratchet strap to hold on to ──
now=0; G_=lambda V:np.stack([V[:,2],V[:,0],V[:,1]],1)
plate([[(-.030,.150),(-.036,.160),(-.036,.196),(-.026,.214),(.020,.186),(.040,.186),(.047,.176),(.047,.166),(.038,.157),(.024,.150)],circle(.0062,24,-.022,.182)],.026,.0028,'dark',G_)
for s in(-1,1): G=[[(s*(.0126+h),-.022+r_*cos(c),.182+r_*sin(c)) for c in Zs(0,2*pi,21)] for r_,h in((.0062,0),(.0050,.0009),(0,.0012))]; M.grid(G,[[(0,.5)]*21]*3,'wire',to=lambda k,s=s:np.array([s*1.,0,0])+0*k)
plate([[(-.024,.1685),(.034,.1685),(.034,.1735),(-.013,.1735)]],.0285,.0008,'brass',G_)
oval([(0,-.132),(.0135,-.132),(.0132,.150),(0,.150)],'dark',ex=1,ey=1.36)
turns=8.4; path=[];N_=[]
for k in range(300): u=k/299; a=u*turns*2*pi; e=np.array([.0142*sin(a),.0192*cos(a)]); m_=np.array([e[0]/.0142**2,e[1]/.0192**2]); m_/=np.linalg.norm(m_); path.append((e[0],e[1],-.112+.246*u)); N_.append(np.array([m_[0],m_[1],0]))
ribbon(path,.0318,lambda i:N_[i],.0026,'strap',uvk=30)
plate([[(-.012,.0),(-.012,.042),(.012,.042),(.012,0)],[(-.0085,.006),(-.0085,.013),(.0085,.013),(.0085,.006)]],.0050,.0010,'steel',lambda V:np.stack([V[:,2]+.0185,V[:,0],V[:,1]+.085],1)); tube([(.0215,-.0135,.112),(.0215,.0135,.112)],.0034,'steel',12)
plate([[(-.021,-.158),(-.025,-.150),(-.025,-.126),(.025,-.126),(.025,-.146),(.012,-.158)],circle(.0068,24,-.008,-.143)],.024,.0026,'dark',G_)

# ── To numbers: whole ones, zipped. Dark steel, brass and steel become one part with its own colors ──
GROUP={'dark':('metal',(.032,.036,.042)),'brass':('metal',(.42,.24,.075)),'steel':('metal',(.40,.42,.44))}
owner=np.concatenate([np.full(n,t) for t,n in TAG]); V=np.vstack(M.v); UV=np.vstack(M.uv); mats=list(dict.fromkeys(M.m)); done={}
for n in mats:
    F=[f for f,m in zip(M.f,M.m) if m==n]; used=sorted({i for f in F for i in f}); ix={v:i for i,v in enumerate(used)}
    me=bpy.data.meshes.new(n); shift=owner[used][:,None]*np.array([[0,0,3.]])                     # plates apart, or corners of different ones melt together
    me.from_pydata((V[used]+shift).tolist(),[],[[ix[i] for i in f] for f in F]); u=me.uv_layers.new(name='UV'); li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); u.data.foreach_set('uv',UV[used][li].ravel())
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-6); bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-7); bm.to_mesh(me); bm.free()
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(28)); me.update(); me.calc_loop_triangles(); nt=len(me.loop_triangles); tl=np.empty(nt*3,int); me.loop_triangles.foreach_get('loops',tl)
    get=lambda col,what,k,m: (lambda a:(col.foreach_get(what,a),a.reshape(-1,k))[1])(np.empty(m*k))
    li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); co=get(me.vertices,'co',3,len(me.vertices)); no=get(me.corner_normals,'vector',3,len(me.loops)); a=get(me.uv_layers['UV'].data,'uv',2,len(me.loops))
    D=np.round(np.concatenate([co[li[tl]],no[tl],a[tl]],1),6); q,inv=np.unique(D,axis=0,return_inverse=True); own=np.round(q[:,2]/3).astype(int); q[:,2]-=own*3
    name,rgb=GROUP.get(n,(n,None)); q=np.concatenate([q,own[:,None],np.tile(rgb or (1,1,1),(len(q),1))],1); inv=inv.ravel().reshape(-1,3)[:,::-1].ravel()                      # the game's space is mirrored
    if name in done: old,oi=done[name]; done[name]=(np.vstack([old,q]),np.concatenate([oi,inv+len(old)]))
    else: done[name]=(q,inv)
pad=lambda b:b+b'\0'*(-len(b)%4); parts=[]; blob=b''
for name,(q,ix) in done.items():
    assert len(q)<65536 and np.abs(q[:,:3]).max()<.3,name
    most=max(1e-3,float(np.abs(q[:,6:8]).max())); parts.append(dict(name=name,corners=len(q),indices=len(ix),most=round(most,4)+.0001))
    blob+=pad(np.round(q[:,:3]*1e5).astype(np.int16).tobytes()) if np.abs(q[:,:3]).max()<.32 else b''
    blob+=pad(np.round(q[:,3:6]*127).astype(np.int8).tobytes())+pad(np.round(q[:,6:8]/parts[-1]['most']*32767).astype(np.int16).tobytes())+pad(q[:,8].astype(np.uint8).tobytes())
    if name=='metal': blob+=pad(np.round(q[:,9:12]*255).astype(np.uint8).tobytes())
    blob+=pad(ix.astype(np.uint16).tobytes())
h=json.dumps(parts).encode(); h+=b' '*(-len(h)%4); z=gzip.compress(np.uint32(len(h)).tobytes()+h+blob,9,mtime=0); open(HERE+'/../../src/assets/sword/sword.bin','wb').write(z)
print({p['name']:p['indices']//3 for p in parts},sum(p['corners'] for p in parts),'corners',len(z)//1024,'KB')
