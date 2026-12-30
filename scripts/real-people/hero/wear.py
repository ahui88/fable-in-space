from moral import *
def bone(H,n): b=H['arm'].data.bones['Bip01 '+n]; return Vector(b.head_local),Vector(b.tail_local)
def metal(col=(.42,.43,.45),rough=.34,wear=.5,name='metal',grime=1):
    M=Mat(name); T=M.t; tc=T.nodes.new('ShaderNodeTexCoord'); n=T.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=55; n.inputs['Detail'].default_value=6; r=T.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.36; r.color_ramp.elements[0].color=(*(np.array(col)*.45),1); r.color_ramp.elements[1].position=.62; r.color_ramp.elements[1].color=(*col,1); L=T.links.new; L(tc.outputs['Object'],n.inputs[0]); L(n.outputs[0],r.inputs[0]); L(r.outputs[0],M.b.inputs['Base Color']); q=T.nodes.new('ShaderNodeMapRange'); q.inputs[3].default_value=rough+.18; q.inputs[4].default_value=rough-.06; L(n.outputs[0],q.inputs[0]); L(q.outputs[0],M.b.inputs['Roughness']); M.set(Metallic=1); b=T.nodes.new('ShaderNodeBump'); b.inputs[0].default_value=.12; b.inputs[1].default_value=.001; L(n.outputs[0],b.inputs['Height']); L(b.outputs[0],M.b.inputs['Normal']); return M
def painted(col,name='paint'): 
    M=metal(col,.42,name=name); M.set(Metallic=.0,Coat_Weight=.3,Coat_Roughness=.25); return M
def follow(o,H,weights):
    for b,w in weights.items(): g=o.vertex_groups.new(name='Bip01 '+b); g.add(range(len(o.data.vertices)),w,'REPLACE')
    M=o.modifiers.new('a','ARMATURE'); M.object=H['arm']; return o
def bevel(o,w=.0015): M=o.modifiers.new('b','BEVEL'); M.width=w; M.segments=2; M.limit_method='ANGLE'; o.modifiers.move(len(o.modifiers)-1,0)
def turned(a,b,prof,mat,name='part',seg=40):
    """a shape turned on a lathe between two points: (how far along 0..1, radius)"""
    return tube([a.lerp(b,t) for t,_ in prof],[r for _,r in prof],mat,name,seg)
def shell(H,test,off,thick,mat,name,which='body',smooth=4):
    """a plate, cut out of the body's own surface"""
    ob=H['ob']; me=ob.data; F=[p for p in me.polygons if p.material_index==H['idx'][which] and test(sum((me.vertices[v].co for v in p.vertices),Vector())/len(p.vertices),p.vertices[0])]; ids={}; P=[];f=[];src=[]
    for p in F:
        q=[]
        for v in p.vertices:
            k=tuple(round(x,4) for x in me.vertices[v].co)
            if k not in ids: ids[k]=len(P); P.append(me.vertices[v].co+me.vertices[v].normal*off); src.append(v)
            q.append(ids[k])
        len(set(q))>2 and f.append(q)
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(p) for p in P],[],f); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); m.materials.append(mat.m); [setattr(p,'use_smooth',True) for p in m.polygons]
    for g in ob.vertex_groups: o.vertex_groups.new(name=g.name)
    for j,v in enumerate(src):
        for g in me.vertices[v].groups: o.vertex_groups[g.group].add([j],g.weight,'REPLACE')
    s=o.modifiers.new('s','SMOOTH'); s.iterations=smooth; s.factor=.5; u=o.modifiers.new('u','SUBSURF'); u.levels=u.render_levels=2; t=o.modifiers.new('t','SOLIDIFY'); t.thickness=thick; t.offset=1; b=o.modifiers.new('b','BEVEL'); b.width=min(.0014,thick*.4); b.segments=2; a=o.modifiers.new('a','ARMATURE'); a.object=H['arm']; return o
def scar_paint(c,n,level):
    def cut(pts,w,depth=1,stitch=0):
        nonlocal c,n
        P=np.array(pts,np.float32); t=np.linspace(0,1,160); s=np.linspace(0,1,len(P)); r=np.random.default_rng(int(P.sum()*999)); wob=cv2.GaussianBlur(r.normal(0,1,(1,160)).astype(np.float32),(0,0),4)[0]*.0035; x=np.interp(t,s,P[:,0])+wob; y=np.interp(t,s,P[:,1]); q=(np.stack([x,y],1)*N*4).astype(np.int32)
        L=np.zeros((N,N),np.float32); 
        for i in range(159): cv2.line(L,tuple(int(v) for v in q[i]),tuple(int(v) for v in q[i+1]),1.,max(1,int(w*N*(.35+.65*math.sin(math.pi*(i+.5)/159)))),cv2.LINE_AA,2)
        if stitch:
            for i in range(10,150,int(140/stitch)): d=q[min(i+3,159)]-q[max(i-3,0)]; d=d/(np.linalg.norm(d)+1e-6); e=np.array([-d[1],d[0]])*w*N*4*2.0; cv2.line(L,tuple((q[i]-e).astype(int).tolist()),tuple((q[i]+e).astype(int).tolist()),.8,max(1,int(w*N*.28)),cv2.LINE_AA,2)
        s1=blur(L,1.5)[...,None]; red=blur(L,14)[...,None]; c=c*(1-np.clip(red*1.1,0,.45)*np.array([.05,.42,.38])); c=c*(1-s1*.85)+(np.array([.80,.52,.46])*(.55+.8*lum(c)[...,None]))*s1*.85
        h=blur(L,2.2)*depth; gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=5)*.05; gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=5)*.05; n=n.copy(); n[...,0]=np.clip(n[...,0]-gx,0,1); n[...,1]=np.clip(n[...,1]-gy,0,1)
    if level>=1: cut([(.392,.175),(.405,.225),(.396,.262)],.0052); cut([(.388,.305),(.375,.345),(.383,.392)],.0056,1,0)
    if level>=3: cut([(.545,.165),(.60,.185),(.625,.172)],.0036,1,5)
    if level>=6: cut([(.60,.315),(.615,.36),(.60,.40)],.0045); cut([(.505,.315),(.525,.322),(.548,.318)],.0035)
    return c,n
def robot_eye(H,c):
    """his left eye"""
    ob=H['ob']; me=ob.data; E=Mat('eye2'); C,m=eyes(c,(1,.10,.03),(.07,.07,.08)); rg=ss(-IR,-.036,-.033)*ss(IR,.027,.030); C=C*(1-rg[...,None])+np.array([.35,.35,.38])*rg[...,None]; I=img(C,'eye2'); E.col(I); E.set(Roughness=.12,Coat_Weight=1,Metallic=0); E.glow(img(np.array([1,.10,.03])*(m)[...,None],'eye2g'),2.2); me.materials.append(E.m); k=len(me.materials)-1; ei=k-1
    vs=[v.co for i,v in enumerate(me.vertices) if H['eye'][i] and v.co.x>0]; mid=sum(vs,Vector())/len(vs)
    for p in me.polygons:
        if p.material_index==ei and sum(me.vertices[v].co.x for v in p.vertices)>0: p.material_index=k
    M=metal((.40,.36,.30),.35); f=mid+Vector((.002,-.0195,.000)); z=Vector((.16,-1,.02)).normalized(); x=Vector((0,0,1)).cross(z).normalized(); y=z.cross(x); ring=lambda r,w,d,sq=1: tube([f+z*d+x*math.cos(t)*r+y*math.sin(t)*r*sq for t in [i*2*math.pi/60 for i in range(61)]],[w]*61,M,'ring',10)
    ring(.0212,.0030,0,.86); ring(.0245,.0016,-.004,.86)
    for i in range(6): t=i*math.pi/3+.3; tube([f+x*math.cos(t)*.0245+y*math.sin(t)*.0245*.86+z*d for d in(-.004,.0012)],[.0021]*2,M,'bolt',6)
def metal_arm(H):
    ob=H['ob']; me=ob.data; vg={g.index:g.name for g in ob.vertex_groups}; e,w=bone(H,'L Forearm')[0],bone(H,'L Hand')[0]; ax=(w-e).normalized(); W=np.array([sum(g.weight for g in v.groups if any(k in vg[g.group] for k in('L Forearm','L Hand','L Finger','L Foretwist','L ForeTwist'))) for v in me.vertices]); hd=np.array([sum(g.weight for g in v.groups if any(k in vg[g.group] for k in('L Hand','L Finger'))) for v in me.vertices])
    hi=metal((.36,.37,.40),.30,name='hand'); me.materials.append(hi.m); k=len(me.materials)-1; import bmesh as B; bm=B.new(); bm.from_mesh(me); bi=H['idx']['body']; gone=[]
    cut=e+ax*.035
    for f in bm.faces:
        if f.material_index!=bi: continue
        s=np.mean([W[v.index] for v in f.verts]); h=np.mean([hd[v.index] for v in f.verts]); along=np.mean([(v.co-e).dot(ax) for v in f.verts]); L=(w-e).length
        if s>.5 and along>L*.985: f.material_index=k
        elif s>.45 and along>.03: gone.append(f)
    B.ops.delete(bm,geom=gone,context='FACES'); bm.to_mesh(me); bm.free()
    metal_arm_parts(H)
def metal_arm_parts(H):
    e,w=bone(H,'L Forearm')[0],bone(H,'L Hand')[0]; ax=(w-e).normalized()
    M=metal((.46,.47,.50),.30); D=metal((.10,.10,.115),.45,name='dark'); O=painted((.80,.30,.05)); P=lambda t:e+ax*(w-e).length*t; add=lambda o,**k_: (bevel(o),follow(o,H,k_ or {'L Forearm':1}))
    add(turned(P(-.02),P(.10),[(0,.030),(.15,.046),(.5,.050),(.85,.046),(1,.030)],D)); add(turned(P(.05),P(.30),[(0,.036),(.08,.050),(.75,.047),(.86,.044),(.88,.036),(1,.036)],M)); add(turned(P(.27),P(.70),[(0,.026),(.04,.043),(.5,.040),(.52,.0375),(.55,.0375),(.57,.040),(.92,.036),(1,.024)],O)); add(turned(P(.60),P(1.0),[(0,.020),(.1,.030),(.5,.028),(.55,.033),(.75,.033),(.80,.027),(1,.026)],M))
    s=ax.orthogonal().normalized(); u=ax.cross(s)
    for a in range(4):
        q=(s*math.cos(a*math.pi/2+.6)+u*math.sin(a*math.pi/2+.6)); add(tube([P(.18)+q*.050,P(.24)+q*.052,P(.72)+q*.043,P(.80)+q*.035],[.0035,.0045,.0045,.003],D,'rod',10)); add(tube([P(.40)+q*.049,P(.66)+q*.0445],[.0062]*2,M,'rod',12))
    for t,r in((.30,.0445),(.55,.0395)): 
        for a in range(8): q=(s*math.cos(a*math.pi/4)+u*math.sin(a*math.pi/4)); add(tube([P(t)+q*(r-.003),P(t)+q*(r+.0016)],[.003]*2,D,'bolt',6))
def pauldron(H):
    a=bone(H,'R UpperArm')[0]; e=bone(H,'R Forearm')[0]; ax=(e-a).normalized(); up_=Vector((-.35,0,1)).normalized(); M=metal((.40,.41,.44),.36); O=painted((.80,.30,.05),'p2'); D=metal((.10,.10,.115),.45,name='dark')
    me=H['ob'].data; bi=H['idx']['body']; Vs=np.array([me.vertices[v].co for v in {v for p in me.polygons if p.material_index==bi for v in p.vertices}]); s_=ax.cross(up_).normalized(); u_=s_.cross(ax).normalized(); A=np.array(a); al=(Vs-A)@np.array(ax); X1=(Vs-A)@np.array(s_); X2=(Vs-A)@np.array(u_); X2=X2 if (np.array(u_)@np.array(up_))>0 else X2; u_=u_ if u_.dot(up_)>0 else -u_; X2=(Vs-A)@np.array(u_); th=np.arctan2(X1,X2); rr=np.hypot(X1,X2); ok_=(Vs[:,0]<-.09)&(np.abs(th)<1.7)&(rr<.16)
    def R(q,t): w=np.exp(-((al-q)/.03)**2-((th-t)/.45)**2)*ok_; return float((rr*w).sum()/max(w.sum(),1e-6)) if w.sum()>.02 else .075
    for i,(lo,hi,off,m,sp) in enumerate(((-.045,.075,.013,O,1.2),(.055,.125,.007,M,1.1),(.105,.170,.002,M,1.0))):
        bm=bmesh.new(); G=[]; nu,nv=22,14
        for x in range(nv+1):
            q=lo+(hi-lo)*x/nv; row=[]
            for y in range(nu+1): t=sp*(2*y/nu-1)*(1-.12*(2*x/nv-1)**2); rad=R(q,t)+off+.006*math.sin(math.pi*x/nv); row.append(bm.verts.new(a+ax*q+(s_*math.sin(t)+u_*math.cos(t))*rad))
            G.append(row)
        for x in range(nv):
            for y in range(nu): bm.faces.new((G[x][y],G[x][y+1],G[x+1][y+1],G[x+1][y]))
        o=obj(f'pad{i}',bm,m); f_=o.modifiers.new('s','SMOOTH'); f_.iterations=6; f_.factor=.5; k=o.modifiers.new('t','SOLIDIFY'); k.thickness=.005; k.offset=1; bb=o.modifiers.new('b','BEVEL'); bb.width=.0018; bb.segments=2; follow(o,H,{'R UpperArm':1}); 
        for y in(3,nu-3): t=sp*(2*y/nu-1); c_=a+ax*(lo+(hi-lo)*.5)+(s_*math.sin(t)+u_*math.cos(t))*(R((lo+hi)/2,t)+off+.010); d_=(s_*math.sin(t)+u_*math.cos(t)); bl=tube([c_-d_*.004,c_+d_*.0035],[.0055]*2,D,'bolt',6); follow(bl,H,{'R UpperArm':1})
def jaw(H):
    uvl=H['ob'].data.uv_layers[0].data; me=H['ob'].data; U={}
    for p in me.polygons:
        if p.material_index==H['idx']['head']:
            for l,v in zip(p.loop_indices,p.vertices): U[v]=uvl[l].uv[:]
    def t(c,v):
        if v not in U: return False
        x,y=U[v][0]-.5,1-U[v][1]; return -.225<x<.10 and y>np.interp(abs(x),[0,.05,.10,.17,.225],[.444,.44,.40,.352,.33]) and y<np.interp(abs(x),[0,.10,.2],[.505,.485,.425])
    shell(H,t,.0012,.0028,metal((.47,.48,.51),.30),'jaw','head',2)
    for x,y in((.315,.375),(.345,.405),(.395,.445),(.455,.478),(.545,.480)): p,q=at_uv(x,y); tube([p+q*.002,p+q*.0062],[.0030]*2,metal((.12,.12,.13),.4),'bolt',6)
def antenna(H):
    p,q=at_uv(.235,.29); q=Vector((-1,.12,.1)).normalized(); D=metal((.12,.12,.13),.4); M=metal((.55,.55,.57),.25); p=p+q*.008; tube([p-q*.004,p+q*.008],[.0125,.0115],D,'base',24); a=p+q*.006; b=a+Vector((-.020,.01,.05)); tube([a,a+Vector((-.012,.004,.012)),b],[.0032]*3,M,'ant',12); tube([b,b+Vector((-.012,.012,.115))],[.0016,.0010],M,'ant',10); e=b+Vector((-.012,.012,.118)); bpy.ops.mesh.primitive_uv_sphere_add(radius=.0045,location=e); bpy.context.object.data.materials.append(emit('tip',(1,.10,.03),2.6).m)
    coil=[a+(b-a)*(.25+.6*i/160)+Vector((math.cos(i*.5)*.0055,math.sin(i*.5)*.0055,0)) for i in range(160)]; tube(coil,[.0008]*160,M,'coil',6)
def knocked(level,**k):
    c,n=scar_paint(*headpic(),level); H=hero((c,n)); courier(H)
    if level>=3: robot_eye(H,c); metal_arm(H)
    if level>=6: pauldron(H); jaw(H); antenna(H)
    return H
# ── Clothes: the photographed body of somebody else, in other colors, under his own head ──
def suit(H,av,paint,rough=.7,sheen=0,no_tie=False,shine=0):
    a2,o2=load(av); me=o2.data; import bmesh as B; bi=next(i for i,m in enumerate(me.materials) if 'body' in m.name.lower()); bm=B.new(); bm.from_mesh(me)
    lay=bm.verts.layers.shape.keys(); B.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=bi],context='FACES'); 
    if me.shape_keys:
        for k in list(me.shape_keys.key_blocks)[::-1]: o2.shape_key_remove(k)
    L=bm.loops.layers.uv.active; 
    if no_tie:
        T=[f for f in bm.faces if all(.34<l[L].uv[0]%1<.61 and (1-l[L].uv[1]%1)>.84 for l in f.loops) and f.calc_center_median().z>1.2]; tv={v for f in T for v in f.verts}; me.materials.append(Mat('plastron').set(Base_Color=(.70,.69,.665,1),Roughness=.7).m); pi=len(me.materials)-1
        for f in T: f.material_index=pi
        for v in tv: v.co.x*=1.25; v.co.y+=.010
        B.ops.smooth_vert(bm,verts=list(tv),factor=.6,use_axis_x=False,use_axis_y=True,use_axis_z=False)
        for z in(1.385,1.34,1.295):
            near=[v.co.y for v in tv if abs(v.co.z-z)<.03 and abs(v.co.x)<.02]
            if not near: continue
            fr=min(near); bpy.ops.mesh.primitive_uv_sphere_add(radius=.0038,location=(0,fr+.0005,z)); bpy.context.object.data.materials.append(Mat('stud').set(Base_Color=(.01,.01,.012,1),Roughness=.15).m)
    bm.to_mesh(me); bm.free(); [setattr(p,'use_smooth',True) for p in me.polygons]
    c=paint(pic(av,'body_color')); M=Mat('suit'); M.col(img(c,'s-col')); M.nrm(img(pic(av,'body_normal'),'s-nrm',True)); M.set(Roughness=rough,Sheen_Weight=sheen,Specular_IOR_Level=.35,Metallic=shine); me.materials[bi]=M.m
    for m in o2.modifiers:
        if m.type=='ARMATURE': m.object=H['arm']
    o2.parent=None; bpy.data.objects.remove(a2); b=B.new(); b.from_mesh(H['ob'].data); B.ops.delete(b,geom=[f for f in b.faces if f.material_index==H['idx']['body']],context='FACES'); b.to_mesh(H['ob'].data); b.free(); H['suit']=M; H['sob']=o2; return H
def bowtie(col):
    c=Vector((0,-.066,1.478)); c=H_front(c); M=Mat('bow').set(Base_Color=(*col,1),Roughness=.38,Sheen_Weight=.4)
    for s in(-1,1):
        bm=bmesh.new(); R=[]
        for i in range(9):
            t=i/8; x=s*(.004+.036*t); h=.0065+.0125*t**.8-(.002 if i==8 else 0); d=.0045+.0035*math.sin(t*math.pi); R.append([bm.verts.new(c+Vector((x,-d+.010*t*t,h*a))) if True else 0 for a in(1,.45,0,-.45,-1)]+[bm.verts.new(c+Vector((x,.003+.010*t*t,h*a))) for a in(-1,-.45,0,.45,1)])
        for u,v in zip(R,R[1:]):
            for k in range(10): bm.faces.new((u[k],u[(k+1)%10],v[(k+1)%10],v[k]) if s>0 else (v[k],v[(k+1)%10],u[(k+1)%10],u[k]))
        bm.faces.new(R[-1]); o=obj('bow',bm,M); 
        S=o.modifiers.new('s','SUBSURF'); S.levels=S.render_levels=2
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1,location=c+Vector((0,-.004,0)),scale=(.0068,.0065,.0085)); bpy.context.object.data.materials.append(M.m)
FRONT={}
def H_front(c):
    dg=bpy.context.evaluated_depsgraph_get(); hit,p,*_=bpy.context.scene.ray_cast(dg,Vector((c.x,-1,c.z)),Vector((0,1,0))); return Vector((c.x,p.y-.004,c.z)) if hit else c
def skinmask(c): h=np.zeros((N,N),np.float32); h[int(N*.82):]=1; r,g,b=c[...,0],c[...,1],c[...,2]; return h*ss(r-b,.12,.22)*((X<.27)|(X>.73))
def tie(c): return ((X>.34)&(X<.61)&(Y>.845)).astype(np.float32)
def shirt(c): l=lum(c); box=((X>.27)&(X<.73)&(Y>.12)&(Y<.63)).astype(np.float32); return box*ss(l,.30,.42)
def tux(c): s=shirt(c); out=c*(1-s[...,None])+np.clip(.62+.55*(lum(c)-.55),0,.95)[...,None]*np.array([1,.99,.965])*s[...,None]; t=tie(c)*ss(c[...,0]-c[...,2],.05,.12); out=out*(1-t[...,None])+np.array([.80,.79,.77])*t[...,None]; cl=(1-s)*(1-skinmask(c))*(1-t); return out*(1-cl[...,None])+(out*.75+.012)*cl[...,None]
def gold(c):
    s=shirt(c)+0; sk=skinmask(c); shoes=((Y>.70)&(((X>.21)&(X<.34))|((X>.60)&(X<.73)))).astype(np.float32); t=tie(c); cl=(1-s)*(1-sk)*(1-shoes)*(1-t); l=np.clip(lum(c)/.21,.25,1.9)[...,None]; g=np.array([.86,.60,.17])*l**.85; plum=np.array([.23,.06,.15]); out=c*(1-cl[...,None])+np.clip(g,0,1)*cl[...,None]; out=out*(1-s[...,None])+plum*(.45+lum(c)[...,None])*s[...,None]*1.2; return out*(1-t[...,None])+np.array([.9,.72,.3])*(.5+lum(c)[...,None])*t[...,None]
def build_shape(H,k):
    """k>0 muscles, k<0 lean. Pushes out from each bone, like bodyShape.ts"""
    for ob in {H['ob'],H.get('sob')}-{None}:
        me=ob.data; vg={g.index:g.name for g in ob.vertex_groups}; A=H['arm'].data.bones; J={n:(np.array(A[n].head_local),np.array(A[n].tail_local)) for n in vg.values() if n in A}
        amt=lambda n:(.40 if 'UpperArm' in n else .20 if 'Forearm' in n else .11 if 'Thigh' in n else .08 if 'Calf' in n else .22 if 'Clavicle' in n else .24 if 'Spine2' in n else .10 if 'Spine1' in n else .00 if('Spine' in n or 'Pelvis' in n) else .15 if 'Nope' in n else 0)
        for v in me.vertices:
            p=np.array(v.co); d=np.zeros(3)
            for g in v.groups:
                n=vg[g.group]; a=amt(n)*g.weight
                if a and n in J: s,e=J[n]; q=e-s; t=np.clip((p-s)@q/(q@q+1e-9),0,1); d+=(p-(s+q*t))*a
            col=np.clip((np.hypot(p[0],p[1]+.02)-.075)/.06,0,1) if p[2]>1.42 else 1; v.co=Vector((p+d*k*(1 if k>0 else .8)*col).tolist())
WEAR=dict(k1=lambda:knocked(1),k3=lambda:knocked(3),k6=lambda:knocked(6))
def _tux(): H=hero(headpic()); return suit(H,'Business_Male_01',tux,.62,.15,True)
def _gold(): H=hero(headpic()); return suit(H,'Business_Male_02',gold,.38,.2,False,.45)
def _b(k): H=hero(headpic()); courier(H); build_shape(H,k); return H
WEAR.update(tux=_tux,gold=_gold,lean=lambda:_b(-1),mid=lambda:_b(0.25),strong=lambda:_b(1.15))
if __name__=='__main__':
    for k in sys.argv[2:]:
        fresh(); studio((720,900),24); H=WEAR[k](); pose(H); 
        if k[0]=='k' and k!='k1': H['turn']('Bip01 L Forearm','X',-58); H['turn']('Bip01 L UpperArm','X',8)
        if k=='tux': bowtie((.012,.012,.014))
        v={'k':'half'}.get(k[0],'body') if k in('k1','k3','k6','tux','gold') else 'body'
        if sys.argv[1]=='f': snap('w-'+k,'face' if k in('k1',) else 'half2' if k[0]=='k' else 'half' if k not in('lean','mid','strong') else 'body'); bloom('w-'+k,.4)
