# The robots for the game. python3 game.py <kind> [size of the pictures]: writes robot-<kind>.bin (shapes) and its pictures into out/game/.
# hard = everything solid, painted from the studio materials onto one picture; cloth = the photographed clothes; neon, hot, eye = plain light; holo = pictures made of light.
import sys; A=sys.argv[1:]; sys.argv=sys.argv[:1]
from neon import *
import json,struct,gzip,os,time
kind=A[0]; SIZE=int(A[1]) if len(A)>1 else 1024; G_=OUT+'game/'; os.makedirs(G_,exist_ok=True); T0=time.time()
paints(); MAKE[kind]['N'](); JT=joints(kind); BONES=[n for n in JT]; bpy.context.view_layer.update()
LIGHT=dict(neon='neon',mint='neon',ice='neon',hot='hot',ledred='hot',eye='eye',shine='eye')
dg=bpy.context.evaluated_depsgraph_get(); groups={}
def group_of(o): m=o.data.materials[0].name if o.data.materials else ''; return 'cloth' if o.get('part')=='cloth' else 'holo' if m.startswith('holo') else 'field' if m=='field' else LIGHT.get(m.split('.')[0],'hard')
for o in list(OBS):
    g=group_of(o)
    if g=='cloth': groups.setdefault(g,[]).append(o); continue
    e=o.evaluated_get(dg); me=bpy.data.meshes.new_from_object(e,preserve_all_data_layers=True,depsgraph=dg); M=o.matrix_world.copy()
    if M.determinant()<0: me.flip_normals()
    me.transform(M); n=bpy.data.objects.new('g',me); sc.collection.objects.link(n); n['part']=o.get('part','body'); a=me.attributes.new('bone','INT','POINT'); b=BONES.index(n['part']) if n['part'] in BONES else BONES.index('body'); a.data.foreach_set('value',[b]*len(me.vertices)); groups.setdefault(g,[]).append(n); bpy.data.objects.remove(o)
def join(L,name):
    bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in L]; bpy.context.view_layer.objects.active=L[0]; bpy.ops.object.join() if len(L)>1 else None; o=bpy.context.object; o.name=name; return o
OB={g:join(L,g) for g,L in groups.items()}
if 'neon' in OB:
    o=OB['neon']; o.data.calc_loop_triangles(); d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,(3600 if kind=='boss' else 2600)/len(o.data.loop_triangles)); bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='d')
for g,o in OB.items(): o.data.calc_loop_triangles(); print(g,len(o.data.loop_triangles),'triangles',flush=True)
# ── Painting the solid parts ──
h=OB['hard']; bpy.ops.object.select_all(action='DESELECT'); h.select_set(True); bpy.context.view_layer.objects.active=h
for l in list(h.data.uv_layers): h.data.uv_layers.remove(l)
h.data.uv_layers.new(name='atlas'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=math.radians(58),island_margin=.0025,area_weight=.2,correct_aspect=True,scale_to_bounds=False); bpy.ops.uv.pack_islands(margin=.0022,rotate=True); bpy.ops.object.mode_set(mode='OBJECT'); print('unwrapped',round(time.time()-T0),flush=True)
sc.render.engine='CYCLES'; sc.cycles.samples=10; sc.cycles.use_denoising=False; sc.render.bake.margin=4; sc.render.bake.use_clear=True
def bake(what,samples):
    im=bpy.data.images.new('b '+what,SIZE,SIZE,float_buffer=True,is_data=True); undo=[]
    for m in {s.material for s in h.material_slots}:
        t=m.node_tree; N=t.nodes; tx=N.new('ShaderNodeTexImage'); tx.image=im; [setattr(n,'select',False) for n in N]; tx.select=True; N.active=tx; undo.append((t,tx))
        if what in('col','rough','metal'):
            b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); out=next(n for n in N if n.type=='OUTPUT_MATERIAL'); s=b.inputs[{'col':'Base Color','rough':'Roughness','metal':'Metallic'}[what]]; e=N.new('ShaderNodeEmission'); was=out.inputs[0].links[0].from_socket
            if s.is_linked: t.links.new(s.links[0].from_socket,e.inputs[0])
            else: v=s.default_value; e.inputs[0].default_value=tuple(v) if what=='col' else (v,v,v,1)
            t.links.new(e.outputs[0],out.inputs[0]); undo.append((t,e,was,out))
    sc.cycles.samples=samples; quiet(lambda:bpy.ops.object.bake(type={'nrm':'NORMAL','ao':'AO'}.get(what,'EMIT')))
    for u in undo:
        if len(u)==4: u[0].links.new(u[2],u[3].inputs[0])
        u[0].nodes.remove(u[1])
    a=np.empty(SIZE*SIZE*4,np.float32); im.pixels.foreach_get(a); print(what,round(time.time()-T0),flush=True); return a.reshape(SIZE,SIZE,4)[::-1,:,:3]
w=bpy.data.worlds.new('w'); sc.world=w; w.light_settings.distance=22 if kind=='boss' else 12
srgb=lambda c: np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055)
def webp(a,name,size,q=88): im=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)); im=im if im.width==size else im.resize((size,round(size*im.height/im.width)),Image.LANCZOS); im.save(f'{G_}robot-{kind}-{name}.webp',quality=q,method=6)
if 'color' in A: # only the colors again
    ao=cv2.resize(np.asarray(Image.open(f'{G_}robot-{kind}-hard-spc.webp').convert('RGB')).astype(np.float32)/255,(SIZE,SIZE))[...,:1]; webp(srgb(bake('col',12))*(.45+.55*ao),'hard-col',SIZE)
elif 'shapes' not in A:
    ao=cv2.GaussianBlur(bake('ao',40),(0,0),1.); col=bake('col',12); rough=bake('rough',10)[...,0]; met=bake('metal',10)[...,0]; nr=bake('nrm',10)
    webp(srgb(col)*(.45+.55*ao),'hard-col',SIZE); webp(np.dstack([ao[...,0],rough,met]),'hard-spc',SIZE//2,90); webp(nr,'hard-nrm',SIZE,90)
    if 'cloth' in OB:
        m=OB['cloth'].data.materials[0]; I={n.outputs[0].links[0].to_socket.name if n.outputs[0].is_linked else '':n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE'}
        for i in m.node_tree.nodes:
            if i.type!='TEX_IMAGE': continue
            p=bpy.path.abspath(i.image.filepath); a=np.asarray(Image.open(p).convert('RGB')).astype(np.float32)/255; k=p[-5]; a=a.max(2)[...,None].repeat(3,2) if k=='e' else a; webp(a,{'c':'cloth-col','n':'cloth-nrm','e':'cloth-glo'}[k],{'c':1024,'n':1024,'e':1024}[k],88)
# the pictures made of light
for m in bpy.data.materials:
    if m.name.startswith('holo '): i=next(n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE'); a=np.asarray(Image.open(i.filepath).convert('RGB')).astype(np.float32)/255; H,W=a.shape[:2]; a=cv2.resize(a,(512,max(256,round(H/W*2)*256))); webp(a,'holo-col',512,90)  # packed pictures come in blocks of four
# ── The shapes ──
def arrays(o,g):
    me=o.data; me.calc_loop_triangles(); n=len(me.loop_triangles); L=np.empty(n*3,np.int32); me.loop_triangles.foreach_get('loops',L); V=np.empty(n*3,np.int32); me.loop_triangles.foreach_get('vertices',V)
    co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
    nl=np.empty(len(me.loops)*3,np.float32); me.corner_normals.foreach_get('vector',nl); nl=nl.reshape(-1,3)[L]; P_=co[V]
    uv=np.zeros((n*3,2),np.float32)
    if me.uv_layers: u=np.empty(len(me.loops)*2,np.float32); (me.uv_layers.get('atlas') or me.uv_layers.active).data.foreach_get('uv',u); uv=u.reshape(-1,2)[L]
    J_=np.zeros((n*3,4),np.uint8); W_=np.zeros((n*3,4),np.uint8)
    if g=='cloth':
        w=CL[CLOTH]; 
        for i,v in enumerate(V):
            q=sorted(w[v].items(),key=lambda x:-x[1])[:4]; s=sum(x for _,x in q); r=[int(round(x/s*255)) for _,x in q]; r[0]+=255-sum(r); J_[i,:len(q)]=[BONES.index(k) for k,_ in q]; W_[i,:len(q)]=r
    else: b=np.empty(len(me.vertices),np.int32); me.attributes['bone'].data.foreach_get('value',b); J_[:,0]=b[V]; W_[:,0]=255
    conv=lambda a: np.stack([a[:,0],a[:,2],-a[:,1]],1); P_=conv(P_)/100; N_=np.round(conv(nl)*32767).astype(np.int16); uv=np.stack([uv[:,0],uv[:,1]],1)
    key=np.concatenate([np.round(P_*20000).astype(np.int32),(N_//400).astype(np.int32),np.round(uv*8192).astype(np.int32),J_.astype(np.int32)],1); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); order=np.argsort(first); rank=np.empty_like(order); rank[order]=np.arange(len(order)); f=first[order]
    return dict(p=P_[f],n=N_[f],u=uv[f],j=J_[f],w=W_[f],i=rank[inv.reshape(-1)].astype(np.uint32))
CLOTH=next((k for k in CL),None); out={g:arrays(o,g) for g,o in OB.items()}
# What a shot can hit: a rough shape for every part, moving with it
hits={}
allp=[]; 
for g in('hard','cloth','eye','field'):
    if g in out: a=out[g]; b=a['j'][np.arange(len(a['j'])),a['w'].argmax(1)]; allp.append((g,a['p'],a['i'].reshape(-1,3),b))
for bi,name in enumerate(BONES+['eye']):
    V_=[];F_=[]
    for g,p,i,b in allp:
        if (name=='eye')!=(g=='eye'): continue
        t=i if name=='eye' else i[(b[i]==bi).any(1)]
        if len(t): F_.append(t+sum(len(x) for x in V_)); V_.append(p)
    if not F_: continue
    me=bpy.data.meshes.new('hit'); F=np.concatenate(F_); P_=np.concatenate(V_); used,inv=np.unique(F,return_inverse=True); me.from_pydata(P_[used].tolist(),[],inv.reshape(-1,3).tolist()); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.004); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new('hit',me); sc.collection.objects.link(o); d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,(500 if kind=='boss' else 320)/max(1,len(me.polygons))); bpy.context.view_layer.update(); m2=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m2.calc_loop_triangles(); c=JT[name][0] if name!='eye' else V((0,0,0)); jp=np.array([c.x,c.z,-c.y],np.float32)/100; hits[name]=dict(p=np.array([v.co[:] for v in m2.vertices],np.float32)-jp,i=np.array([t.vertices[:] for t in m2.loop_triangles],np.uint32).reshape(-1))
blob=b''; head=dict(bones=[dict(name=n,parent=JT[n][1],at=[JT[n][0].x/100,JT[n][0].z/100,-JT[n][0].y/100]) for n in BONES],parts={},hits={})
def add(a):
    global blob
    blob+=b'\0'*(-len(blob)%4); r=[len(blob),a.size]; blob+=a.tobytes(); return r
for g,a in out.items(): head['parts'][g]={k:add(v) for k,v in a.items()}; print(g,len(a['p']),'points')
for n,a in hits.items(): head['hits'][n]={k:add(v) for k,v in a.items()}
j=json.dumps(head).encode(); j+=b' '*(-len(j)%4); raw=struct.pack('<I',len(j))+j+blob; open(f'{G_}robot-{kind}.bin','wb').write(gzip.compress(raw,9)); print('done',kind,len(raw),os.path.getsize(f'{G_}robot-{kind}.bin'),round(time.time()-T0))
