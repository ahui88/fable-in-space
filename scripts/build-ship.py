# Models the Second Notice, the hero's ship (needs `pip install bpy`).
#   python3 scripts/build-ship.py
#
# The hull is a smooth shape, cut into plates that don't quite match. Every plate gets a
# color and a surface; the game adds the scratches, the rust or the shine.
# Blender's axes: x right, -y forward, z up. Meters.
import bpy  # first: it brings bmesh and mathutils along
import bmesh, json, math, random, struct
import numpy as np
from mathutils import Matrix, Vector
STYLE, BEV = "rich", 1.0
PAL = dict(hull="#d6c7a4", stripe="#d9692b", patch=["#4f8f8a", "#c99a3c", "#a8452f", "#8d9aa0", "#e4dcc4"], trim="#55483f", dark="#33343c", wood="#8a5a38", cream="#efe5cc")
R=random.Random(5); GROUPS={}
def lin(h):
    v=[int(h[i:i+2],16)/255 for i in(1,3,5)]; return [((c+.055)/1.055)**2.4 if c>.04 else c/12.92 for c in v]
def jit(h,a=.06):
    v=[int(h[i:i+2],16)/255 for i in(1,3,5)]; k=1+R.uniform(-a,a); return '#'+''.join('%02x'%int(max(0,min(1,c*k))*255) for c in v)
def put(bm,mat,color,M=None,smooth=True,uv=.5,ang=35,own=False):
    """Move into the pile of its material: painted by corner color, wrapped with box-shaped texture coordinates."""
    if M is not None: bm.transform(M)
    bm.normal_update()
    if BASE is not None: bm.transform(BASE)
    bm.normal_update()
    me=bpy.data.meshes.new('m'); 
    if not own: ul=bm.loops.layers.uv.new('UV')
    cl=bm.loops.layers.color.new('Col') if False else bm.loops.layers.float_color.new('Col')
    c=(*lin(color),1); off=(R.random(),R.random()); B=[[v.co[k] for v in bm.verts] for k in range(3)]; B=[max(q)-min(q) for q in B]; tall=mat=='wood' and B[2]>2.2*max(B[0],B[1])
    for f in bm.faces:
        f.smooth=smooth; n=f.normal; a=max(range(3),key=lambda i:abs(n[i]))
        for l in f.loops:
            p=l.vert.co
            if not own: l[ul].uv=((p.y,p.z) if a==0 else (p.x,p.z) if a==1 else (p.x,p.y)); l[ul].uv=(l[ul].uv.x*uv+off[0],l[ul].uv.y*uv+off[1])
            if tall and not own: l[ul].uv=(l[ul].uv.y,l[ul].uv.x)
            l[cl]=c
    bm.to_mesh(me); bm.free()
    if smooth: me.set_sharp_from_angle(angle=math.radians(ang))
    GROUPS.setdefault(mat,[]).append(me)
BASE=None
def T(at=(0,0,0),r=(0,0,0),s=(1,1,1)):
    return Matrix.Translation(at)@Matrix.Rotation(r[2],4,'Z')@Matrix.Rotation(r[1],4,'Y')@Matrix.Rotation(r[0],4,'X')@Matrix.Diagonal((*s,1))
def box(size,at,color,mat='paint',r=(0,0,0),b=.05,seg=3):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bm.transform(Matrix.Diagonal((*size,1)))
    w=min(b*BEV,min(size)*.45)
    if w>0: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=w,segments=2,profile=.5,affect='EDGES')
    put(bm,mat,color,T(at,r))
def lathe(prof,at,color,mat='paint',r=(0,0,0),n=22,ang=35):
    """prof: (radius, height) pairs, turned around z"""
    bm=bmesh.new(); rings=[]
    for rad,h in prof: rings.append([bm.verts.new((rad*math.cos(2*math.pi*i/n),rad*math.sin(2*math.pi*i/n),h)) for i in range(n)] if rad>1e-4 else [bm.verts.new((0,0,h))])
    for a,b in zip(rings,rings[1:]):
        for i in range(n):
            j=(i+1)%n
            v=[a[i%len(a)],a[j%len(a)],b[j%len(b)],b[i%len(b)]]; v=list(dict.fromkeys(v))
            if len(v)>2: bm.faces.new(v)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); put(bm,mat,color,T(at,r),ang=ang)
def cyl(rad,h,at,color,mat='paint',r=(0,0,0),n=14,top=None,b=.03):
    t=rad if top is None else top; b=min(b*BEV,rad*.4,h*.4)
    lathe([(0,-h/2),(rad-b,-h/2),(rad-b*.3,-h/2+b*.3),(rad,-h/2+b),(t,h/2-b),(t-b*.3,h/2-b*.3),(t-b,h/2),(0,h/2)],at,color,mat,r,n)
def pipe(pts,rad,color,mat='metal',n=6,sub=3):
    P=[Vector(p) for p in pts]; path=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]
        for k in range(sub):
            t=k/sub; path.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    path.append(P[-1]); bm=bmesh.new(); prev=None; up=Vector((0,0,1))
    for i,p in enumerate(path):
        t=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized(); s=t.cross(up); s=(s if s.length>.05 else t.cross(Vector((1,0,0)))).normalized(); u=s.cross(t); up=u
        ring=[bm.verts.new(p+rad*(s*math.cos(a)+u*math.sin(a))) for a in [2*math.pi*k/n for k in range(n)]]
        if prev:
            for k in range(n): bm.faces.new([prev[k],prev[(k+1)%n],ring[(k+1)%n],ring[k]])
        prev=ring
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); put(bm,mat,color,None)
def quad(w,h,at,mat,r=(0,0,0)):
    bm=bmesh.new(); ul=bm.loops.layers.uv.new('UV'); v=[bm.verts.new((x*w/2,0,y*h/2)) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))]; f=bm.faces.new(v)
    for l,u in zip(f.loops,((0,0),(1,0),(1,1),(0,1))): l[ul].uv=u
    put(bm,mat,'#ffffff',T(at,r),False,own=True)
def rock(size,at,seed,color='#ffffff',mat='rock',sub=4,rough=.35):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1)
    for v in bm.verts:
        p=v.co.copy(); d=1+rough*noise.fractal(p*1.3+Vector((seed*7.1,0,0)),1,2,4)+.12*noise.noise(p*4+Vector((seed,0,0))); q=p*d; v.co=Vector((q.x*size[0],q.y*size[1],q.z*size[2]))
    put(bm,mat,color,T(at,(0,0,seed)),ang=50)
P=PAL
# ───────────── the ship
def hull(u,v,off=0.0):
    """u 0 tail..1 nose, v 0..1 around, starting at the belly"""
    S=[(0,1.30,1.05,0,3.2),(.06,1.52,1.24,0,3.4),(.25,1.74,1.42,.04,3.6),(.5,1.78,1.46,.05,3.6),(.68,1.66,1.34,.0,3.2),(.82,1.42,1.08,-.14,2.8),(.92,1.12,.80,-.28,2.5),(.98,.72,.52,-.38,2.2),(1,.30,.24,-.42,2)]
    for a,b in zip(S,S[1:]):
        if u<=b[0]+1e-9: break
    t=(u-a[0])/(b[0]-a[0]); t=max(0,min(1,t)); t2=t*t*(3-2*t) if u<.9 else math.sqrt(max(t,0)) if False else t
    w,h,z,e=[a[i]+(b[i]-a[i])*t2 for i in(1,2,3,4)]
    if STYLE=='retro': e=2.2
    an=2*math.pi*v-math.pi/2; c,s=math.cos(an),math.sin(an); w+=off; h+=off
    return Vector((w*math.copysign(abs(c)**(2/e),c),5.2-11.2*u,z+h*math.copysign(abs(s)**(2/e),s)))
def nrm(u,v):
    e=.004; du=hull(min(1,u+e),v)-hull(max(0,u-e),v); dv=hull(u,(v+e)%1)-hull(u,(v-e)%1); n=dv.cross(du)
    n=n.normalized() if n.length>1e-6 else Vector((0,-1,0)); 
    c=hull(u,v); return n if n.dot(Vector((c.x,0,c.z)))>=0 else -n
def patch(u0,u1,v0,v1,h,color,mat,base=.0,gap=.012,bev=.022):
    nu=max(2,int((u1-u0)*26)); nv=max(2,int((v1-v0)*40)); bev*=min(BEV,1.4)
    lu=11.2; lv=9.5; gu,gv=gap/lu,gap/lv; bu,bv=bev/lu,bev/lv
    us=[u0+gu,u0+gu,u0+gu+bu*.3,u0+gu+bu]+[u0+(u1-u0)*i/nu for i in range(1,nu)]+[u1-gu-bu,u1-gu-bu*.3,u1-gu,u1-gu]
    vs=[v0+gv,v0+gv,v0+gv+bv*.3,v0+gv+bv]+[v0+(v1-v0)*i/nv for i in range(1,nv)]+[v1-gv-bv,v1-gv-bv*.3,v1-gv,v1-gv]
    lev=lambda i,n:[-1,0,.7,1][min(i,n-1-i,3)]
    bm=bmesh.new(); g=[]
    for i,u in enumerate(us):
        row=[]
        for j,v in enumerate(vs):
            l=min(lev(i,len(us)),lev(j,len(vs))); hh=-.09 if l<0 else base+h*(.45+.55*l)
            row.append(bm.verts.new(hull(min(1,max(0,u)),v%1)+nrm(min(.999,max(.001,u)),v%1)*hh))
        g.append(row)
    for i in range(len(us)-1):
        for j in range(len(vs)-1): bm.faces.new([g[i][j],g[i+1][j],g[i+1][j+1],g[i][j+1]])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); 
    if sum((f.normal.dot(f.calc_center_median()-hull((u0+u1)/2,0).lerp(hull((u0+u1)/2,.5),.5)) for f in bm.faces))<0: bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
    put(bm,mat,color,ang=50)
def surf(u,v,off=0): return hull(u,v)+nrm(u,v)*off
def rivets(pts,rad=.028):
    for p,n in pts:
        q=n.to_track_quat('Z','Y').to_matrix().to_4x4(); bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=5,v_segments=3,radius=rad); bm.transform(Matrix.Diagonal((1,1,.6,1))); put(bm,'metal','#b9b2a5',Matrix.Translation(p)@q)
def ship():
    retro=STYLE=='retro'
    # dark skeleton under the plates
    bm=bmesh.new(); rows=[[bm.verts.new(surf(.002+.996*i/40,j/48,-.03)) for j in range(48)] for i in range(41)]
    for a,b in zip(rows,rows[1:]):
        for j in range(48): bm.faces.new([a[j],b[j],b[(j+1)%48],a[(j+1)%48]])
    bm.faces.new(rows[0]); bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); put(bm,'metal',P['dark'])
    U=[0,.07,.16,.27,.36,.47,.56,.66,.74,.82,.89,.95,.992]; V=[0,.09,.18,.27,.33,.42,.5,.58,.67,.73,.82,.91,1]
    for i in range(12):
        j=0
        while j<12:
            step=2 if R.random()<.28 and j<11 and j not in(3,4,7,8) else 1
            v0,v1=V[j],V[j+step]; mid=(v0+v1)/2; stripe=(.25<mid<.33) or (.67<mid<.75)
            miss=not retro and R.random()<.045 and i<9 and not stripe
            col=P['stripe'] if stripe else P['hull']; m='paint'
            if R.random()<(.0 if retro else .20) and i<10 and not stripe: col=R.choice(P['patch']); m='metal' if R.random()<.25 else 'paint'
            if not miss: patch(U[i],U[i+1],v0,v1,.035+R.random()*(.01 if retro else .03),jit(col,.02 if retro else .07),m)
            j+=step
    # riveted repair patches, one with a big plaster on it
    if not retro:
        for u0,u1,v0,v1,c in((.30,.42,.335,.40,P['patch'][0]),(.60,.70,.60,.66,P['patch'][2]),(.12,.22,.36,.41,P['patch'][1]),(.78,.86,.30,.36,P['patch'][3]),(.42,.50,.70,.76,P['patch'][1])):
            patch(u0,u1,v0,v1,.03,c,'paint',.075); pts=[]
            for t in range(7):
                k=t/6
                for a,b in((u0+(u1-u0)*k,v0+.006),(u0+(u1-u0)*k,v1-.006)): pts.append((surf(a,b,.105),nrm(a,b)))
            rivets(pts)
    # the cockpit: a greenhouse of old window frames
    cz,cy=.98,-2.55; prof=lambda a,b,o=0:Vector(((1.18+o)*math.cos(a)*math.cos(b)**.6,cy-(1.75+o)*math.sin(b) if b>0 else cy-(1.2+o)*math.sin(b),cz+(1.02+o)*abs(math.sin(a))**.8*max(0,math.cos(b))**.7))
    for o,mat,col in((0,'glass','#ffffff'),):
        bm=bmesh.new(); g=[[bm.verts.new(prof(math.pi*i/28,-1.45+2.95*j/28)) for i in range(29)] for j in range(29)]
        for a,b in zip(g,g[1:]):
            for i in range(28): bm.faces.new([a[i],a[i+1],b[i+1],b[i]])
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); put(bm,mat,col)
    fr='metal' if not retro else 'chrome'
    for k in range(7): pipe([prof(math.pi*(k)/6,-1.45+2.95*j/12,.015) for j in range(13)],.05,P['trim'],fr,8,2)
    for b in(-.95,-.3,.35,.95): pipe([prof(math.pi*i/12,b,.015) for i in range(13)],.055,P['trim'],fr,8,2)
    pipe([prof(math.pi*i/2.0 if False else 0,-1.45+2.95*j/16,.03) for j in range(17)],.085,P['trim'],fr); pipe([prof(math.pi,-1.45+2.95*j/16,.03) for j in range(17)],.085,P['trim'],fr)
    box((1.7,.7,.35),(0,-3.25,1.12),P['dark'],'paint',b=.08); 
    for x,c in((-.5,'5fe0ff'),(-.2,'ffb347'),(.15,'ff5f5f'),(.45,'7dff9a')): box((.2,.03,.13),(x,-3.05,1.34),'#ffffff','lamp_'+c,b=.01)
    for x in(-.42,.42): box((.55,.2,.95),(x,-2.0,1.35),P['patch'][2],'cloth',b=.12); box((.55,.6,.18),(x,-2.25,1.05),P['patch'][2],'cloth',b=.08)
    cyl(.09,.05,(0,-2.4,1.86),'#ffffff','lamp_ffcf87')
    pipe([(-.1,-3.0,1.75),(-.1,-3.0,1.62)],.01,P['dark']); [box((.09,.05,.09),(-.1+d,-3.0,1.57),c,'cloth',(0,.78,0),.01) for d,c in((-.04,'#e23b4a'),(.04,'#f3efe6'))]
    # engines: one original, one from another ship
    def engine(x,z,rad,L,col,ribs,nm,glow):
        a=(math.pi/2,0,0); y=2.7
        lathe([(rad*.55,-L*.5),(rad*.82,-L*.5+.06),(rad*.98,-L*.40),(rad,-L*.1),(rad,L*.22),(rad*.9,L*.36),(rad*.9,L*.40)],(x,y,z),col,nm,(-math.pi/2,0,0) if False else (-math.pi/2,0,0),26)
        # intake (front) and nozzle (back)
        lathe([(rad*.56,0),(rad*.66,-.08),(rad*.60,-.13),(rad*.46,-.06),(rad*.42,.25),(0,.3)],(x,y-L*.5,z),P['dark'],'metal',(-math.pi/2,0,0),26)
        for k in range(9): box((.05,rad*.9,.04),(x,y-L*.5+.06,z),'#6b6f76','metal',(0,k*math.pi/9,0) if False else (0,0,0),.0) if False else None
        lathe([(rad*.86,0),(rad*.92,.08),(rad*.80,.55),(rad*.74,.58),(rad*.70,.52),(rad*.72,.1),(0,-.05)],(x,y+L*.40,z),'#8a7f78','metal',(-math.pi/2,0,0),26)
        lathe([(rad*.70,.12),(rad*.42,.30),(0,.34)],(x,y+L*.40-.05,z),'#ffffff','lamp_'+glow,(-math.pi/2,0,0),32)
        for t in ribs: lathe([(rad*1.0,-.05),(rad*1.07,-.035),(rad*1.07,.035),(rad*1.0,.05)],(x,y+t*L,z),P['trim'] if not retro else '#d8dce0','metal' if not retro else 'chrome',(-math.pi/2,0,0),26)
    engine(2.72,.12,.98,4.9,P['stripe'],(-.28,-.05,.18),'paint','6fd8ff')
    engine(-2.66,.02,.86 if not retro else .98,5.6 if not retro else 4.9,P['patch'][0] if not retro else P['stripe'],(-.32,-.2,.05,.24),'paint','6fd8ff')
    for s in(1,-1):
        box((1.3,2.4,.34),(s*2.0,2.6,.05),P['hull'],'paint',(0,0,0),.12); box((.9,.5,.5),(s*1.95,1.2,.0),P['dark'],'metal',b=.06)
        pipe([(s*1.7,.9,.55),(s*2.1,1.2,.95),(s*2.5,1.6,1.02),(s*2.65,2.4,1.12)],.07,'#a0785a' if not retro else '#d8dce0'); pipe([(s*1.7,1.1,.45),(s*2.15,1.5,.75),(s*2.4,2.0,.9),(s*2.5,2.8,.98)],.045,P['dark'])
        if retro: # fins
            bm=bmesh.new(); f=[(0,0),(0,2.6),(1.5,3.6),(1.7,2.9)]; vs=[[bm.verts.new((d,1.6+y,.5+z)) for z,y in f] for d in(-.07,.07)]
            bm.faces.new(vs[0]); bm.faces.new(vs[1][::-1]); [bm.faces.new([vs[0][i],vs[0][(i+1)%4],vs[1][(i+1)%4],vs[1][i]]) for i in range(4)]; bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.05,segments=3,affect='EDGES'); put(bm,'paint',P['patch'][0],T((s*2.75,0,.5),(0,s*.5,0)))
        # headlights, one of them a replacement; portholes with warm light and curtains; skids
        rr=.21 if s>0 or retro else .16; lathe([(rr*.6,.2),(rr*1.1,.15),(rr*1.15,-.05),(rr,-.08)],(s*1.12,-4.95,-.12),'#c9c2b4','metal' if not retro else 'chrome',(-math.pi/2,0,0)); lathe([(rr*.98,-.03),(rr*.6,-.09),(0,-.11)],(s*1.12,-4.95,-.12),'#ffffff','lamp_fff0c8',(-math.pi/2,0,0))
        pipe([(s*.9,-4.5,-.2),(s*1.12,-4.7,-.12)],.09,P['trim']) 
        for y in(-.9,.35) if s>0 else (-.9,.35,1.4):
            u=(5.2-y)/11.2; p=surf(u,.30 if s>0 else .70,.05); lathe([(.36,-.06),(.36,.05),(.30,.08),(.25,.05),(.25,-.02)],p+Vector((0,0,.32)),'#b98a4a' if not retro else '#e0e3e6','metal' if not retro else 'chrome',(0,s*math.pi/2,0),28); lathe([(.255,.02),(0,.03)],p+Vector((0,0,.32)),'#ffffff','lamp_ffc46b',(0,s*math.pi/2,0),24)
            for d in(-1,1): box((.03,.14,.34),p+Vector((s*.05,d*.13,.35)),P['patch'][2],'cloth',(d*.25,0,0),.02)
        pipe([(s*1.15,-3.0,-1.1),(s*1.3,-2.8,-1.75),(s*1.3,-1,-1.85),(s*1.3,1.5,-1.85),(s*1.3,2.1,-1.7)],.09,P['trim']); [pipe([(s*1.0,y,-1.2),(s*1.3,y,-1.82)],.07,P['trim'],sub=2) for y in(-2,.8)]
    # nose: a tow hook, a bumper with two old tires
    pipe([(-1.0,-5.1,-.75),(-.7,-5.75,-.8),(0,-5.98,-.82),(.7,-5.75,-.8),(1.0,-5.1,-.75)],.12,P['trim'],'metal' if not retro else 'chrome')
    if not retro:
        for x in(-.62,.62):
            lathe([(.16,-.1),(.30,-.12),(.36,-.06),(.36,.06),(.30,.12),(.16,.1),(.14,0),(.16,-.1)],(x,-5.95,-.82),'#2a2a2e','rubber',(math.pi/2,0,x*.4),28)
    # on the roof
    if not retro:
        for x in(-.95,.95): pipe([(x,-1.2,1.72),(x,3.2,1.72)],.05,P['trim'],sub=1)
        for y in(-1.2,.2,1.7,3.2): pipe([(-.95,y,1.72),(.95,y,1.72)],.045,P['trim'],sub=1); [pipe([(x,y,1.35),(x,y,1.72)],.045,P['trim'],sub=1) for x in(-.95,.95)]
        box((.95,1.05,.8),(-.38,.5,2.16),P['wood'],'wood',(0,0,.06),.04); box((.7,.8,.6),(.5,-.1,2.06),P['patch'][1],'paint',(0,0,-.15),.06); box((.6,.6,.45),(-.35,.5,2.78),P['cream'],'cloth',(0,0,.3),.1); cyl(.33,.95,(.45,1.35,2.12),P['patch'][2],r=(0,math.pi/2,.2)); [lathe([(.33,-.03),(.365,-.02),(.365,.02),(.33,.03)],(.45+d*math.cos(.2),1.35+d*math.sin(.2),2.12),P['trim'],'metal',(0,math.pi/2,.2)) for d in(-.25,.25)]
        cyl(.30,1.3,(-.45,2.4,2.08),'#b86a4c','cloth',(0,math.pi/2,.05)); [pipe([(-.98,y,1.75),(-.9,y,z),(0,y+.05,z+.35),(.85,y,z-.1),(.98,y,1.75)],.022,'#d8c49a','cloth',6) for y,z in((.35,2.65),(.75,2.6),(2.4,2.35))]
    lathe([(.0,0),(.25,.03),(.5,.14),(.66,.3),(.68,.3),(.5,.1),(.25,-.02),(0,-.05)],(.5,3.3,2.55),P['cream'],'paint',(-.7,.35,0),36); pipe([(.5,3.45,1.4),(.5,3.35,2.5)],.06,P['trim']); pipe([(.5,3.3,2.55),(.62,2.95,2.98)],.025,P['trim'],sub=2)
    pipe([(-.7,-.95,1.4),(-.72,-.95,2.6),(-.7,-.9,3.6)],.03,P['trim']); pipe([(-.95,-.95,3.1),(-.45,-.95,3.1)],.018,P['trim'],sub=1); box((.09,.09,.09),(-.7,-.9,3.62),'#ffffff','lamp_ff5a3a',b=.03)
    # Nan's washing line, and her flower box
    if not retro or True:
        line=lambda t:Vector((-.7+1.2*t,-.9+4.2*t,3.3-.85*t-.9*t*(1-t))); pipe([line(k/8) for k in range(9)],.014,'#e9e2d0','cloth',6,3)
        for t,c,w,h in((.16,P['stripe'],.42,.5),(.3,P['cream'],.16,.36),(.38,P['patch'][0],.16,.36),(.52,P['patch'][1],.55,.42),(.68,P['patch'][2],.16,.36),(.8,P['cream'],.34,.5)):
            p=line(t); bm=bmesh.new(); g=[[bm.verts.new((.05*math.sin(i*1.3+t*9)*j/6+.10*(j/6)**2,(i/6-.5)*w,-j/6*h)) for i in range(7)] for j in range(7)]
            for a,b in zip(g,g[1:]):
                for i in range(6): bm.faces.new([a[i],a[i+1],b[i+1],b[i]])
            put(bm,'cloth',c,T(p,(0,0,-.28)))
        p=surf(.42,.30,.08); box((.3,1.25,.24),(1.98,.35,.42),P['wood'],'wood',b=.03)
        for k in range(26):
            q=Vector((1.98+R.uniform(-.1,.12),-.2+R.random()*1.1,.60+R.random()*.17)); c=R.choice(['#e8445a','#ffd35c','#f59ac0','#fff3e0']); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.055); put(bm,'cloth',c,T(q))
            bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.075); put(bm,'cloth','#4f7a3c',T(q+Vector((R.uniform(-.06,.06),R.uniform(-.06,.06),-.09))))
    # the name, on a plate bent to the hull; and a snout with a grille
    for v0,v1,flip in((.17,.245,False),(.755,.83,True)):
        bm=bmesh.new(); ul=bm.loops.layers.uv.new('UV'); a,b=.50,.735; g=[[bm.verts.new(surf(a+(b-a)*i/24,v0+(v1-v0)*j/8,.085)) for j in range(9)] for i in range(25)]
        for i in range(24):
            for j in range(8):
                f=bm.faces.new([g[i][j],g[i+1][j],g[i+1][j+1],g[i][j+1]])
                for l,(p,q) in zip(f.loops,((i,j),(i+1,j),(i+1,j+1),(i,j+1))): l[ul].uv=((p/24,1-q/8) if flip else (1-p/24,q/8))
        if bm.faces[:][0] and sum(f.normal.x*f.calc_center_median().x if f.normal_update() is None else 0 for f in bm.faces)<0: bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
        put(bm,'sign_ship','#ffffff',own=True)
    lathe([(0,-.12),(.26,-.12),(.40,-.02),(.44,.12),(.42,.3)],(0,-5.93,-.42),P['trim'],'metal' if not retro else 'chrome',(-math.pi/2,0,0),36); [box((.56-abs(k)*.07,.06,.035),(0,-6.06,-.42+k*.085),'#c9c2b4','metal' if not retro else 'chrome',b=.012) for k in range(-3,4)]
    # the tail: a cargo door, lights, and the plate the repo men read
    y=5.22; box((2.5,.12,2.0),(0,y,0),P['hull'],'paint',b=.05); box((1.7,.1,1.55),(0,y+.07,-.08),P['patch'][1],'paint',b=.06); [box((1.5,.06,.05),(0,y+.13,z),P['trim'],'metal',b=.015) for z in(-.62,-.35,-.08,.19,.46)]; box((.34,.1,.1),(.55,y+.16,.32),'#c9c2b4','metal',b=.03)
    for s in(-1,1): lathe([(.13,-.02),(.16,.03),(.12,.07),(0,.09)],(s*1.03,y+.06,.62),'#ffffff','lamp_ff3b26',(-math.pi/2,0,0),20); lathe([(.10,-.02),(.12,.03),(.09,.06),(0,.07)],(s*1.03,y+.06,.30),'#ffffff','lamp_ffb347',(-math.pi/2,0,0),20); box((.2,.1,.9),(s*1.03,y+.05,-.42),P['stripe'],'paint',b=.03)
    quad(1.05,.24,(0,y+.19,-.215),'sign_ship',(0,0,math.pi)); cyl(.05,.06,(0,y+.1,.84),'#ffffff','lamp_ffe0a0',(math.pi/2,0,0),12)

KIND = {"paint": 0, "metal": 1, "wood": 2, "cloth": 6, "rubber": 7}

def pack(path, models=None):
    """Corners as small whole numbers: a tenth of the size of a normal model file. models: several in one file, {name: (groups, steps in a meter)}"""
    parts, blob = [], b""
    def add(name, meshes, uv=False, unit=2000):
        nonlocal blob
        P, NN, C, U, I = [], [], [], [], []
        seen = {}
        for mat, me in meshes:
            me.calc_loop_triangles(); col = me.color_attributes[0].data; uvs = me.uv_layers[0].data if uv else None; corner = me.corner_normals
            for t in me.loop_triangles:
                tri = []
                for l in t.loops:
                    v = me.vertices[me.loops[l].vertex_index].co; n = corner[l].vector; c = col[l].color
                    g = [round((12.92 * x if x < .0031308 else 1.055 * x ** (1 / 2.4) - .055) * 255) for x in c[:3]]
                    key = (round(-v.x * unit), round(v.z * unit), round(-v.y * unit), round(-n.x * 127), round(n.z * 127), round(-n.y * 127), *g, KIND.get(mat, 0), *((round(uvs[l].uv.x * 255), round(uvs[l].uv.y * 255)) if uv else (0, 0)))
                    if key not in seen: seen[key] = len(P); P.append(key[:3]); NN.append(key[3:6]); C.append(key[6:10]); U.append(key[10:])
                    tri.append(seen[key])
                if len(set(tri)) == 3: I += tri
        data = [np.array(P, "<i2").tobytes(), np.array(NN, "i1").tobytes(), np.array(C, "u1").tobytes(), np.array(U, "u1").tobytes() if uv else b"", np.array(I, "<u4" if len(P) > 65535 else "<u2").tobytes()]
        parts.append({"name": name, "corners": len(P), "indices": len(I), "wide": len(P) > 65535, "uv": uv, **({"unit": unit} if unit != 2000 else {})}); blob += b"".join(d + b"\0" * (-len(d) % 4) for d in data)
    for model, (groups, unit) in (models or {"": (GROUPS, 2000)}).items():
        add(f"{model} solid".strip(), [(m, me) for m, list_ in groups.items() if m in KIND for me in list_], unit=unit)
        for m, list_ in groups.items():
            if m not in KIND: add(f"{model} {m}".strip(), [(m, me) for me in list_], m.startswith("sign"), unit)
    head = json.dumps(parts).encode(); head += b" " * (-len(head) % 4)
    open(path, "wb").write(struct.pack("<I", len(head)) + head + blob)
    print([(p["name"], p["corners"], p["indices"] // 3) for p in parts], len(blob) // 1024, "KB")

if __name__ == "__main__":
    ship()
    pack("src/assets/models/second-notice.bin")
