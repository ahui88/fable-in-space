# THE HERO WHO CHANGES: builds src/assets/real/hero.raw.glb, hero.json and his extra pictures. Then: node ../pack.mjs <folder>.
# First, once: python3 maps.py Medical_Male_02 Male_Adult_03 Male_Adult_05 Male_Adult_04 Business_Male_07 Male_Adult_13; python3 bodymap.py
# What each picture means is explained in src/real/heroSkin.ts.
import sys,os,json; from wear import *; from mathutils.kdtree import KDTree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/..'); sys.argv=sys.argv[:1]+sys.argv[1:]
import build as B0
DST=os.path.dirname(os.path.abspath(__file__))+'/../../../src/assets/real/'
what=set(sys.argv[1:]) or {'pictures','model'}
def webp(a,name,size,q=86,exact=False):
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)); im=im if im.width==size else im.resize((size,size),Image.LANCZOS if not exact else Image.BOX); im.save(f'{DST}hero-{name}.webp',lossless=exact,quality=100 if exact else q,method=6); print(name,os.path.getsize(f'{DST}hero-{name}.webp')//1024,'KB',flush=True)
FAR=.008 # meters: this far from a line is 1
ch=lambda *v: np.dstack([np.clip(x,0,1).astype(np.float32) for x in v])
def pictures():
    c,n=headpic(1,0,0); r=np.random.default_rng(2).random((N,N)).astype(np.float32); q=lambda s:(lambda b:(b-b.mean())/b.std())(blur(r,s)); a=np.clip(face()+neck(),0,1); spots=ss(q(9),1.7,2.6)*.15+ss(q(30),.3,1.6)*.16; bag=(ell(.43,.305,.045,.016,.7)+ell(.57,.305,.045,.016,.7))*.28; c=c*(1-(a*np.clip(spots+bag,0,.5))[...,None]*np.array([.45,.75,.8],np.float32))
    j,mo=beardline(); k=(np.clip(blur(np.maximum(j,mo),6),0,1))[...,None]; c=c*(1-k*.42); webp(c,'head-old',2048,86); webp(n,'head-oldnrm',1024,84)
    # Scars, as height maps: the first one, and what the later visits left
    m=np.zeros((N,N),np.float32)
    def line(L,pts,w,stitch=0):
        P=np.array(pts,np.float32); t=np.linspace(0,1,160); s=np.linspace(0,1,len(P)); g=np.random.default_rng(int(P.sum()*999)); wob=cv2.GaussianBlur(g.normal(0,1,(1,160)).astype(np.float32),(0,0),4)[0]*.0035; z=(np.stack([np.interp(t,s,P[:,0])+wob,np.interp(t,s,P[:,1])],1)*N*4).astype(np.int32)
        for i in range(159): cv2.line(L,tuple(int(v) for v in z[i]),tuple(int(v) for v in z[i+1]),1.,max(1,int(w*N*(.35+.65*math.sin(math.pi*(i+.5)/159)))),cv2.LINE_AA,2)
        for i in range(10,150,int(140/stitch)) if stitch else (): d=z[min(i+3,159)]-z[max(i-3,0)]; d=d/(np.linalg.norm(d)+1e-6); e=np.array([-d[1],d[0]])*w*N*8; cv2.line(L,tuple((z[i]-e).astype(int).tolist()),tuple((z[i]+e).astype(int).tolist()),.8,max(1,int(w*N*.28)),cv2.LINE_AA,2)
        return L
    s1=line(line(m.copy(),[(.392,.175),(.405,.225),(.396,.262)],.0052),[(.388,.305),(.375,.345),(.383,.392)],.0056); s2=line(line(line(m.copy(),[(.545,.165),(.60,.185),(.625,.172)],.0036,5),[(.60,.315),(.615,.36),(.60,.40)],.0045),[(.505,.315),(.525,.322),(.548,.318)],.0035)
    webp(ch(hair(),blur(s1,2),blur(s2,2)),'head-map',1024,exact=True)
    # Seams (good) and cracks (evil): how far to the nearest line, plus a little more where it should come later
    eyesafe=np.clip(ell(.43,.28,.042,.018,.3)+ell(.57,.28,.042,.018,.3)+ell(.5,.405,.055,.02,.3),0,1); skin=SK(); d=cracks(HP,.047,21,.55)[0]; keep=ss(noise3(HP,11,5)-.55*np.clip(1-np.abs(HP[...,0])/.03,0,1),-.25,.2)*(1-eyesafe)*skin; g=d/FAR+(1-keep)*.35
    lid=np.clip(ell(.43,.28,.038,.015,.3)+ell(.57,.28,.038,.015,.3),0,1); d=cracks(HP,.036,7)[0]; f=noise3(HP,7,2)*.5+noise3(HP,19,3)*.25; order=np.clip(.5+(-HP[...,0]*9+f+(1.63-HP[...,2])*4.2)*.34,0,1)*skin
    webp(ch(g*(HH>.5)+(HH<=.5),d/FAR+(1-skin)+lid,order*(1-lid*.0)),'head-lines',2048,exact=True)
    # The jacket: cloth, stripes, hands. And its lines
    _,white,hands=uniform(); src=pic(HERO,'body_color'); hi=src.max(2); lo=src.min(2); sat=(hi-lo)/np.maximum(hi,1e-3); blue=np.clip((src[...,2]-np.maximum(src[...,0],src[...,1]*.93)-.05)/.13,0,1)*np.clip((sat-.35)/.2,0,1); blue[hands]=0
    n_=N; px=lambda *v:[int(x/1100*n_) for x in v]; x0,y0,x1,y1=px(434,310,660,368); white[y0:y1,x0:x1]=1; blue[y0:y1,x0:x1]=0; white[hands]=0
    webp(ch(blue,white,hands.astype(np.float32)*BH),'body-map',1024,exact=True)
    d1=cracks(BP,.047,21,.55)[0]; d2=cracks(BP,.15,11,.55)[0]; g=np.where(hands,d1/FAR,d2/FAR+(1-ss(noise3(BP,4,6),-.1,.25))*.35); e1=cracks(BP,.036,7)[0]; e2=cracks(BP,.13,18,.5)[0]; e=np.where(hands,e1,e2)/FAR; o=np.clip(.5+(-BP[...,0]*3+noise3(BP,4,2)*.6)*.55,0,1); o=np.where(hands,.9,o)
    webp(ch(g+(BH<=.5),e+(BH<=.5),o),'body-lines',2048,exact=True)
    # Suits
    t=tux(pic('Business_Male_01','body_color')); k=(ss(tie(pic('Business_Male_01','body_color')),.4,.6))[...,None]; t=t*(1-k)+np.array([.86,.855,.84])*k; webp(t,'tux-col',2048,84); webp(pic('Business_Male_01','body_normal'),'tux-nrm',1024,84); webp(gold(pic('Business_Male_02','body_color')),'gold-col',2048,84); webp(pic('Business_Male_02','body_normal'),'gold-nrm',1024,84)
    beardstrips(); partsheet()
def beardstrips():
    """Eight locks of hair side by side, root at the top."""
    W,Hh=1024,512; S4=2; C=np.zeros((Hh*S4,W*S4),np.float32); A=np.zeros_like(C); r=np.random.default_rng(12)
    for lock in range(8):
        x0=(lock+.5)*W/8
        for h in range(34):
            big=h>=22; a=((h-22)/11*2-1)*.86+r.normal(0,.05) if big else r.uniform(-.95,.95); L=(.66+.34*r.random())*(1-.18*abs(a)); t=np.linspace(0,1,26); bend=r.normal(0,11); wave=r.normal(0,4.5)*np.sin(t*r.uniform(2,6)+r.random()*6); y0=r.random()*.16; x=x0+a*52*(1-.22*t)+bend*t*t+wave*t; y=(y0+t*max(.2,L-y0))*(Hh-14)+2; p=(np.stack([x,y],1)*S4*8).astype(np.int32); tone=float(.42+.58*r.random()); thick=r.uniform(4.6,7.0) if big else r.uniform(1.8,3.0)
            for i in range(25): w=max(1,int(round(thick*(1-t[i]*.62)*S4))); sh=tone*(.72+.28*t[i]); cv2.line(C,tuple(p[i].tolist()),tuple(p[i+1].tolist()),sh,w,cv2.LINE_AA,3); cv2.line(A,tuple(p[i].tolist()),tuple(p[i+1].tolist()),1.,w,cv2.LINE_AA,3)
    C=cv2.resize(C,(W,Hh),interpolation=cv2.INTER_AREA); A=cv2.resize(A,(W,Hh),interpolation=cv2.INTER_AREA); C=np.where(A>.02,C/np.maximum(A,.02),0); g=cv2.GaussianBlur(C*A,(0,0),5)/np.maximum(cv2.GaussianBlur(A,(0,0),5),1e-3); C=np.where(A>.05,C,g); out=(np.clip(np.dstack([C,C,C,A]),0,1)*255).astype(np.uint8); Image.fromarray(out).save(f'{DST}hero-beard-col.webp',quality=88,method=6,exact=True); print('beard-col',os.path.getsize(f'{DST}hero-beard-col.webp')//1024,'KB')
TILE=dict(steel=0,dark=1,paint=2,hand=3)
def partsheet():
    """Four finishes for what Dr. Maybe bolts on: bare steel, dark steel, orange paint, polished steel."""
    n=512; r=np.random.default_rng(5); q=lambda s,sd: (lambda b:(b-b.mean())/b.std())(cv2.GaussianBlur(np.tile(np.random.default_rng(sd).random((n,n)).astype(np.float32),(3,3)),(0,0),s)[n:2*n,n:2*n]); f=.5*q(22,1)+.4*q(7,2)+.3*q(1.4,3); scratch=np.zeros((n,n),np.float32)
    for _ in range(90): a=r.random(2)*n; d=r.normal(0,1,2); d/=np.linalg.norm(d); b=a+d*r.uniform(20,130); cv2.line(scratch,tuple(a.astype(int).tolist()),tuple(b.astype(int).tolist()),float(r.uniform(.3,1)),1,cv2.LINE_AA)
    def tile(base,var,ro,met,chips=None):
        c=np.array(base)*(1+var*f[...,None]); c=c*(1-scratch[...,None]*.15)+scratch[...,None]*.12; rough=np.clip(ro-.07*f-.1*scratch,.1,1); m=np.full((n,n),float(met),np.float32)
        if chips is not None: k=(f>1.05).astype(np.float32); k=cv2.GaussianBlur(k,(0,0),.8); c=c*(1-k[...,None])+np.array(chips)*k[...,None]; m=k; rough=rough*(1-k)+.38*k
        return np.clip(c,0,1),rough,m
    T=[tile((.80,.81,.83),.10,.36,.8),tile((.40,.40,.42),.16,.48,.85),tile((.86,.42,.13),.10,.46,0,(.62,.62,.64)),tile((.78,.79,.82),.08,.33,.8)]
    col=np.zeros((1024,1024,3)); spc=np.zeros((1024,1024,3))
    for i,(c,ro,m) in enumerate(T): y,x=i//2*512,i%2*512; col[y:y+512,x:x+512]=c; spc[y:y+512,x:x+512]=np.dstack([ro*0,ro,m])
    webp(col,'parts-col',1024,88); webp(spc,'parts-spc',512,88)
# ── The model ──
AMT=lambda n:(.40 if 'UpperArm' in n else .20 if 'Forearm' in n else .11 if 'Thigh' in n else .08 if 'Calf' in n else .22 if 'Clavicle' in n else .24 if 'Spine2' in n else .10 if 'Spine1' in n else 0)
def shaped(o,arm,k):
    """where build_shape would put every corner of this object"""
    A=arm.data.bones; vg={g.index:g.name for g in o.vertex_groups}; J={n:(np.array(A[n].head_local),np.array(A[n].tail_local)) for n in vg.values() if n in A}; out=np.empty((len(o.data.vertices),3))
    for i,v in enumerate(o.data.vertices):
        p=np.array(v.co); d=np.zeros(3)
        for g in v.groups:
            n=vg[g.group]; a=AMT(n)*g.weight
            if a and n in J: s,e=J[n]; q=e-s; t=np.clip((p-s)@q/(q@q+1e-9),0,1); d+=(p-(s+q*t))*a
        col=np.clip((np.hypot(p[0],p[1]+.02)-.075)/.06,0,1) if p[2]>1.42 else 1; out[i]=p+d*k*(1 if k>0 else .8)*col
    return out
def key(o,name,to):
    if not o.data.shape_keys: o.shape_key_add(name='Basis',from_mix=False)
    k=o.shape_key_add(name=name,from_mix=False); k.data.foreach_set('co',np.asarray(to,np.float32).ravel()); return k
def finish(o,tile,scale=6.):
    """box projection into one quarter of the parts picture"""
    me=o.data; U=me.uv_layers.active or me.uv_layers.new(name='UVMap'); x0,y0=(TILE[tile]%2)*.5,(TILE[tile]//2)*.5
    for p in me.polygons:
        a=max(range(3),key=lambda i:abs(p.normal[i])); i,j=[q for q in range(3) if q!=a]; c=[(me.vertices[v].co[i]*scale,me.vertices[v].co[j]*scale) for v in p.vertices]; bx,by=[math.floor(min(q[t] for q in c)) for t in(0,1)]
        for l,(u,v) in zip(p.loop_indices,c): U.data[l].uv=(x0+.02+.46*min(1,max(0,(u-bx)*.5)),1-(y0+.02+.46*min(1,max(0,(v-by)*.5))))
def bake(o):
    """modifiers become shape, except the skeleton"""
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    for m in list(o.modifiers):
        if m.type=='ARMATURE': o.modifiers.remove(m)
        else: bpy.ops.object.modifier_apply(modifier=m.name)
def join(objs,name):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active=objs[0]; len(objs)>1 and bpy.ops.object.join(); o=bpy.context.object; o.name=name; o.data.name=name; return o
def one(o,name): o.data.materials.clear(); m=bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes=False; o.data.materials.append(m); [setattr(p,'material_index',0) for p in o.data.polygons]
def nearest_face(ob,head_i):
    me=ob.data; ids=sorted({v for p in me.polygons if p.material_index==head_i for v in p.vertices}); kd=KDTree(len(ids)); [kd.insert(me.shape_keys.key_blocks['Basis'].data[i].co if me.shape_keys else me.vertices[i].co,i) for i in ids]; kd.balance(); return kd
def model():
    fresh(); arm,ob=load(HERO); me=ob.data; kb=me.shape_keys.key_blocks
    for k in list(kb):
        if k.name!='Basis' and k.name not in B0.KEEP: ob.shape_key_remove(k)
    idx={('head' if 'head' in m.name else 'opacity' if 'opacity' in m.name else 'body'):i for i,m in enumerate(me.materials)}; V=co(ob); vg={g.index:g.name for g in ob.vertex_groups}
    H=dict(arm=arm,ob=ob,idx=idx,V=V)
    eye=np.array([any(vg[g.group] in('Bip01 REye','Bip01 LEye') and g.weight>.6 for g in v.groups) for v in me.vertices]); H['eye']=eye
    names={}
    def mat(n): 
        if n not in names: m=bpy.data.materials.new(n); m.use_nodes=False; me.materials.append(m); names[n]=len(me.materials)-1
        return names[n]
    e,w=bone(H,'L Forearm')[0],bone(H,'L Hand')[0]; ax=(w-e).normalized(); LL=(w-e).length; W=np.array([sum(g.weight for g in v.groups if any(k in vg[g.group] for k in('L Forearm','L Hand','L Finger','L Foretwist','L ForeTwist'))) for v in me.vertices])
    for p in me.polygons:
        p.use_smooth=True
        if all(eye[v] for v in p.vertices): p.material_index=mat('eyeL' if sum(me.vertices[v].co.x for v in p.vertices)>0 else 'eyes')
        elif p.material_index==idx['body']:
            s=np.mean([W[v] for v in p.vertices]); al=np.mean([(me.vertices[v].co-e).dot(ax) for v in p.vertices])
            if s>.5 and al>LL*.985: p.material_index=mat('bodyHandL')
            elif s>.45 and al>.03: p.material_index=mat('bodySleeveL')
    for k,i in idx.items(): me.materials[i].name=k; me.materials[i].use_nodes=False
    # Older face, more or fewer muscles
    add=np.zeros_like(V); cnt=np.zeros(len(V)); vi,d=shape_to('Male_Adult_03',np.clip(face()+neck()*.7,0,1)); np.add.at(add,vi,d*.95); np.add.at(cnt,vi,1); key(ob,'Old',V+add/np.maximum(cnt,1)[:,None]); key(ob,'Strong',shaped(ob,arm,1.15)); key(ob,'Lean',shaped(ob,arm,-1))
    base=lambda o,n: np.array([k.co[:] for k in o.data.shape_keys.key_blocks[n].data]); D={k.name:base(ob,k.name)-V for k in me.shape_keys.key_blocks if k.name!='Basis'}; kd=nearest_face(ob,idx['head']); lids=[k for k in D if any(q in k for q in('Blink','Squint','Wide','Brow'))]
    def ride(o,skip=()):
        """moves with the face under it"""
        P=np.array([v.co[:] for v in o.data.vertices]); near=[kd.find_n(Vector(p.tolist()),3) for p in P]
        for n,dd in D.items():
            if n in('Strong','Lean') or n in skip: continue
            m=np.zeros_like(P)
            for i,q in enumerate(near): ws=np.array([1/(x[2]+1e-3) for x in q]); m[i]=(dd[[x[1] for x in q]]*ws[:,None]).sum(0)/ws.sum()
            if np.abs(m).max()>2e-5: key(o,n,P+m)
    def on_head(o): g=o.vertex_groups.new(name='Bip01 Head'); g.add(range(len(o.data.vertices)),1,'REPLACE')
    # ── Beard: locks, short at first, long at seventy ──
    j,mo=beardline(); uvl=me.uv_layers[0].data; T=[]
    for p in me.polygons:
        if p.material_index!=idx['head']: continue
        L=list(p.loop_indices); vs=list(p.vertices)
        for q in range(1,len(vs)-1): T.append(([V[vs[a]] for a in(0,q,q+1)],[me.vertices[vs[a]].normal[:] for a in(0,q,q+1)],[uvl[L[a]].uv[:] for a in(0,q,q+1)]))
    P3=np.array([t[0] for t in T]);N3=np.array([t[1] for t in T]);U3=np.array([t[2] for t in T]); area=np.linalg.norm(np.cross(P3[:,1]-P3[:,0],P3[:,2]-P3[:,0]),axis=1); rng=np.random.default_rng(9)
    def roots(mask,n,gap):
        look=lambda u:mask[np.clip(((1-u[:,1])*N).astype(int),0,N-1),np.clip((u[:,0]*N).astype(int),0,N-1)]; w=area*(look(U3.mean(1))+look(U3[:,0])+look(U3[:,1])+look(U3[:,2])); i=rng.choice(len(P3),60000,p=w/w.sum()); a,b=rng.random((2,60000)); f=a+b>1; a[f],b[f]=1-a[f],1-b[f]; c=np.stack([1-a-b,a,b],1)[...,None]; p=(P3[i]*c).sum(1); q=(N3[i]*c).sum(1); u=(U3[i]*c).sum(1); k=look(u); out=[]
        for z in np.nonzero(k>.45)[0]:
            if all(np.linalg.norm(p[z]-o[0])>gap for o in out): out.append((p[z],q[z]/np.linalg.norm(q[z]),k[z]))
            if len(out)>=n: break
        return out
    J=roots(j,900,.0047); M_=roots(mo,160,.0044); print('beard',len(J),len(M_),'locks'); S_,Lo,faces,uv,nn=[],[],[],[],[]
    for kind,R in((0,J),(1,M_)):
        for p,q,k in R:
            lock=int(rng.integers(8)); side=np.cross(np.array([0,0,1.]),q); side/=np.linalg.norm(side)+1e-6; tilt=rng.normal(0,.26); down=np.array([p[0]*(5 if kind else -1.2),-.10-(.15 if kind else 0),-1.]); down/=np.linalg.norm(down); wd=(.0066 if kind else .0088*np.interp(abs(p[0]),[.05,.075],[1,.7]))*(.85+.4*rng.random()); ln=(.0095,.018) if kind else (.0105*np.interp(abs(p[0]),[.05,.075],[1,.62]),.047*(.72+.42*rng.random())*(1 if abs(p[0])<.03 else np.interp(abs(p[0]),[.03,.06,.075],[.95,.5,.3]))); b0=len(S_)
            for arr,L_ in((S_,ln[0]),(Lo,ln[1])):
                at=p-q*.0012; 
                for r_ in range(5):
                    t=r_/4; s_=side*math.cos(tilt)+down*math.sin(tilt); wide=wd*(1+.15*t)*(.85 if arr is S_ and not kind else 1.15); arr.append(at-s_*wide); arr.append(at+s_*wide)
                    if r_<4: stand=(.62 if L_<.02 else .42)*(1-t)**1.1; d_=q*stand+down*(.55+t); d_/=np.linalg.norm(d_); at=at+d_*L_/4
            for r_ in range(5):
                for sd in(0,1): uv.append(((lock+.06+.88*sd)/8,1-(r_/4*.985+.006))); nn.append(q*.8+np.array([side[0]*(sd*2-1)*.35,side[1]*(sd*2-1)*.35,.18]))
            for r_ in range(4): a=b0+r_*2; faces.append((a,a+1,a+3,a+2))
    bm_=bpy.data.meshes.new('beard'); bm_.from_pydata([tuple(p) for p in S_],[],faces); U=bm_.uv_layers.new(name='UVMap'); nn=np.array(nn); nn/=np.linalg.norm(nn,axis=1,keepdims=True)
    for p in bm_.polygons:
        p.use_smooth=True
        for l,v in zip(p.loop_indices,p.vertices): U.data[l].uv=uv[v]
    bm_.normals_split_custom_set_from_vertices([tuple(x) for x in nn]); beard=bpy.data.objects.new('beard',bm_); bpy.context.scene.collection.objects.link(beard); one(beard,'beard'); on_head(beard)
    # each lock moves as one: like the skin at its root
    key(beard,'Long',np.array(Lo)); R_=np.array(S_).reshape(-1,10,3).mean(1)*0+np.array(S_).reshape(-1,10,3)[:,:2].mean(1); near=[kd.find_n(Vector(p.tolist()),3) for p in R_]
    for n,dd in D.items():
        if n in('Strong','Lean') or n in lids: continue
        m=np.array([(dd[[x[1] for x in q]]*np.array([1/(x[2]+1e-3) for x in q])[:,None]).sum(0)/sum(1/(x[2]+1e-3) for x in q) for q in near]); 
        if np.abs(m).max()>2e-5: key(beard,n,np.array(S_)+np.repeat(m,10,0))
    # ── Clinic parts. Built by the preview's functions, then baked ──
    out=[beard]
    def made(f):
        before=set(bpy.data.objects); f(); return [o for o in bpy.data.objects if o not in before]
    fin=lambda o:(o.data.materials[0].name.split('.')[0])
    KIND=dict(metal='steel',dark='dark',paint='paint',p2='paint',bolt='dark',hand='hand',rod='dark')
    wd=H['ob']; H2=dict(H); H2['ob']=ob; 
    def ring_eye():
        vs=[V[i] for i in range(len(V)) if eye[i] and V[i][0]>0]; mid=Vector(np.mean(vs,0).tolist()); M=metal((.4,.36,.3),.35); f=mid+Vector((.002,-.0195,0)); z=Vector((.16,-1,.02)).normalized(); x=Vector((0,0,1)).cross(z).normalized(); y=z.cross(x)
        for r,w_,d_ in((.0212,.0030,0),(.0245,.0016,-.004)): tube([f+z*d_+x*math.cos(t)*r+y*math.sin(t)*r*.86 for t in [i*2*math.pi/36 for i in range(37)]],[w_]*37,M,'ring',8)
        for i in range(6): t=i*math.pi/3+.3; tube([f+x*math.cos(t)*.0245+y*math.sin(t)*.0245*.86+z*d_ for d_ in(-.004,.0012)],[.0021]*2,metal(name='dark'),'bolt',6)
    def jawplate():
        """along his jaw, from the right ear past the chin: two plates, one over the other"""
        P_=HM['pos']; at=lambda x,y:np.array(P_[int(y*1024),int(x*1024)])
        def plate(a,b,top,bot,off,th,mat_,nu,nv,name):
            bm=bmesh.new(); G=[]
            for i in range(nu+1):
                x=a+(b-a)*i/nu; t0=float(np.interp(x,*top)); t1=float(np.interp(x,*bot)); row=[]
                for j_ in range(nv+1):
                    e_=min(1,min(i,nu-i)/2.); y=(t0+t1)/2+(j_/nv-.5)*(t1-t0)*(.45+.55*e_**.6); p=at(x,y); dx=at(min(x+.012,.98),y)-at(x-.012,y); dy=at(x,y+.012)-at(x,y-.012); q=np.cross(dx,dy); q/=np.linalg.norm(q)+1e-9; q=q if q@(p-np.array([0,-.02,1.66]))>0 else -q; row.append(bm.verts.new(tuple(p+q*(off+.0012*math.sin(math.pi*j_/nv)))))
                G.append(row)
            for i in range(nu):
                for j_ in range(nv): bm.faces.new((G[i][j_],G[i+1][j_],G[i+1][j_+1],G[i][j_+1]))
            bmesh.ops.recalc_face_normals(bm,faces=bm.faces); o=obj(name,bm,mat_); m=o.modifiers.new('s','SMOOTH'); m.iterations=3; m.factor=.5; m=o.modifiers.new('t','SOLIDIFY'); m.thickness=th; m.offset=1; m=o.modifiers.new('b','BEVEL'); m.width=.0009; m.segments=2; m.limit_method='ANGLE'
        T_=([.29,.33,.40,.45,.50,.56,.60],[.350,.392,.432,.452,.455,.452,.44]); B_=([.29,.33,.40,.45,.50,.56,.60],[.405,.448,.490,.505,.508,.505,.49])
        plate(.375,.605,T_,B_,.0010,.0026,metal(name='hand'),22,6,'plate'); plate(.292,.43,([.29,.36,.43],[.345,.402,.436]),([.29,.36,.43],[.398,.462,.490]),.0032,.0022,metal(),14,5,'plate2')
        for x,y in((.315,.383),(.345,.415),(.405,.452),(.415,.482),(.50,.482),(.575,.470),(.575,.492)): p,q=at_uv(x,y); d_=.0045 if x<.43 else .0028; tube([p+q*d_,p+q*(d_+.0022)],[.0026]*2,metal(name='dark'),'bolt',6)
    armparts=metal_arm_parts
    for scar,f in(('eye',ring_eye),('arm',lambda:armparts(H2)),('shoulder',lambda:pauldron(H2)),('jaw',jawplate),('ear',lambda:antenna(H2))):
        O=made(f); glow=[o for o in O if o.data.materials and o.data.materials[0].name.startswith('tip')]; O=[o for o in O if o.type=='MESH']
        for o in O:
            t=KIND.get(fin(o),'steel'); bake(o); finish(o,t); 
            if scar in('eye','jaw','ear') and scar!='jaw': on_head(o)
            if scar=='jaw': o.vertex_groups.clear(); on_head(o)
        tip=[o for o in O if o in glow]; rest=[o for o in O if o not in glow]
        for o in rest: one(o,f'mark {scar}')
        a=join(rest,f'mark {scar}'); [setattr(p,'use_smooth',True) for p in a.data.polygons]
        if scar=='jaw': ride(a)
        if scar in('arm','shoulder'): key(a,'Strong',shaped(a,arm,1.15)); key(a,'Lean',shaped(a,arm,-1))
        out.append(a); print(a.name,len(a.data.vertices),'corners')
        if tip: b=join(tip,'glow ear'); one(b,'glow ear'); out.append(b)
    # ── Suits ──
    for name,av in(('tux','Business_Male_01'),('gold','Business_Male_02')):
        a2,o2=load(av); m2=o2.data; bi=next(i for i,m in enumerate(m2.materials) if 'body' in m.name.lower())
        for k in list(m2.shape_keys.key_blocks)[::-1]: o2.shape_key_remove(k)
        v2={g.index:g.name for g in o2.vertex_groups}; hd=np.array([(sum(g.weight for g in v.groups if any(k in v2[g.group] for k in('Hand','Finger'))),v.co.x) for v in m2.vertices]); uv2=m2.uv_layers[0].data; bm=bmesh.new(); bm.from_mesh(m2); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=bi],context='FACES'); L=bm.loops.layers.uv.active; bm.verts.layers.deform.verify()
        ti=[]
        for f in bm.faces:
            f.smooth=True; f.material_index=0
            u=f.calc_center_median(); us=[l[L].uv for l in f.loops]
            if all((1-q[1]%1)>.82 and not .27<q[0]%1<.73 for q in us): f.material_index=1 if u.x>0 else 2
            elif name=='tux' and all(.34<q[0]%1<.61 and (1-q[1]%1)>.84 for q in us) and u.z>1.2: ti.append(f)
        if ti: 
            tv={v for f in ti for v in f.verts}
            for v in tv: v.co.x*=1.25; v.co.y+=.010
            bmesh.ops.smooth_vert(bm,verts=list(tv),factor=.6,use_axis_x=False,use_axis_y=True,use_axis_z=False)
        m2.materials.clear(); [m2.materials.append(bpy.data.materials.new(n)) for n in(name,name+'HandL',name+'HandR')]; bm.to_mesh(m2); bm.free(); o2.parent=None; bpy.data.objects.remove(a2)
        for m in list(o2.modifiers): o2.modifiers.remove(m)
        o2.name=name; m2.name=name; key(o2,'Strong',shaped(o2,arm,1.0)); key(o2,'Lean',shaped(o2,arm,-1)); out.append(o2)
        if name=='tux':
            bpy.context.view_layer.update(); B_=made(lambda:bowtie((.012,.012,.014)))
            for o in B_: bake(o)
            for o in B_:
                bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); (o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap'))
            b=join(B_,'bow'); one(b,'bow'); g=b.vertex_groups.new(name='Bip01 Neck'); g.add(range(len(b.data.vertices)),1,'REPLACE'); out.append(b)
    for o in list(bpy.data.objects):
        if o not in out and o not in(arm,ob): bpy.data.objects.remove(o)
    for o in out+[ob]:
        for c in list(o.data.color_attributes): o.data.color_attributes.remove(c)
        o.data.uv_layers.active and setattr(o.data.uv_layers.active,'name','UVMap'); o.parent=arm
        A=[m for m in o.modifiers if m.type=='ARMATURE']; m=A[0] if A else o.modifiers.new('a','ARMATURE'); m.object=arm
    ob.name='hero'; print({o.name:(len(o.data.vertices),len(o.data.shape_keys.key_blocks) if o.data.shape_keys else 0) for o in out+[ob]})
    bpy.ops.export_scene.gltf(filepath=DST+'hero.raw.glb',export_format='GLB',export_yup=True,export_animations=False,export_morph=True,export_morph_normal=False,export_try_sparse_sk=False,export_extras=False,export_image_format='NONE',export_all_influences=False,export_def_bones=False,export_rest_position_armature=True)
if 'pictures' in what: pictures()
if 'parts' in what: beardstrips(); partsheet()
if 'model' in what: model()
