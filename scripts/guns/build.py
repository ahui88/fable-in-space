# A blaster for the game: python3 build.py <A..E> <name>  ->  src/assets/guns/<name>.bin and its three surfaces.
# The body is one mesh with one picture: the worn paint is worked out here (Blender, about two minutes) and baked into it.
# Parts the game lights or moves by itself (window, vents, meter, label...) stay apart. The meter's boxes come in order: the game draws the first few.
# Space in the game: x = left (kit's y), y = up (z), z = to the muzzle (x). Meters. The hand holds it at 0,0,0.
import sys,os,json,gzip; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from designs import *; import cv2
K,name=sys.argv[1:3]; SIZE=1024; SPP=int(sys.argv[3]) if len(sys.argv)>3 else 48; OUT=HERE+'/../../src/assets/guns/'; os.makedirs(OUT,exist_ok=True)
STEPS={'E':4}     # a ring and a piece of the tail light each
ALL[K](0); GLOWS={'window','vents','meter','wire','lamp'}
dg=bpy.context.evaluated_depsgraph_get
for o in OBS:                                             # fewer rounded corners than in the pictures
    for m in o.modifiers:
        if m.type=='BEVEL': m.segments=1 if m.width<.2 else 2
        if m.type=='SUBSURF': m.levels=m.render_levels=1
    part=o['part']; me=bpy.data.meshes.new_from_object(o.evaluated_get(dg())); me.transform(o.matrix_world); o.modifiers.clear(); o.matrix_world=Matrix(); o.data=me
    a=me.attributes.new('part','INT','FACE'); order=sorted({p['part'] for p in OBS}); a.data.foreach_set('value',[order.index(part)]*len(me.polygons))
solid=[o for o in OBS if o['part'] not in GLOWS]; glow=[o for o in OBS if o['part'] in GLOWS]
def join(l):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in l]; bpy.context.view_layer.objects.active=l[0]; bpy.ops.object.join(); return bpy.context.view_layer.objects.active
print(sorted(((len(o.data.polygons),i,o.data.materials[0].name,o['part']) for i,o in enumerate(solid)),reverse=True)[:7])
body=join(solid); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=.0025,area_weight=.3,correct_aspect=True); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.002,rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
# ── Bake: color, then roughness and metal, then the small bumps ──
sc.render.engine='CYCLES'; sc.cycles.samples=SPP; sc.view_settings.view_transform='Raw'; sc.render.bake.margin=6; IM={}
used=[m for m in body.data.materials]
def bake(kind,what):
    im=bpy.data.images.new(kind,SIZE,SIZE,float_buffer=True); im.colorspace_settings.name='Non-Color'; undo=[]
    for m in {m.name:m for m in used}.values():
        t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); n=t.nodes.new('ShaderNodeTexImage'); n.image=im; t.nodes.active=n
        if what=='NORMAL': continue
        out=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL'); e=t.nodes.new('ShaderNodeEmission')
        src=lambda i:b.inputs[i].links[0].from_socket if b.inputs[i].links else b.inputs[i].default_value
        def feed(v,s): t.links.new(v,s) if hasattr(v,'links') else setattr(s,'default_value',v if not isinstance(s.default_value,float) or isinstance(v,float) else v[0])
        if what=='color': feed(src('Base Color') if hasattr(src('Base Color'),'links') else tuple(src('Base Color')),e.inputs[0])
        else: c=t.nodes.new('ShaderNodeCombineColor'); c.inputs[0].default_value=1; feed(src('Roughness'),c.inputs[1]); feed(src('Metallic'),c.inputs[2]); t.links.new(c.outputs[0],e.inputs[0])
        t.links.new(e.outputs[0],out.inputs[0]); undo.append((t,b,out))
    bpy.ops.object.bake(type='NORMAL' if what=='NORMAL' else 'EMIT'); [t.links.new(b.outputs[0],out.inputs[0]) for t,b,out in undo]
    a=np.empty(SIZE*SIZE*4,np.float32); im.pixels.foreach_get(a); return a.reshape(SIZE,SIZE,4)[::-1,:,:3]
srgb=lambda a:np.where(a<.0031308,a*12.92,1.055*np.clip(a,.0031308,1)**(1/2.4)-.055)
def save(kind,a,q): cv2.imwrite(f'{OUT}{name}-{kind}.webp',(np.clip(a,0,1)[...,::-1]*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q])
save('col',srgb(bake('col','color')),88); save('orm',bake('orm','rough'),80); save('nrm',bake('nrm','NORMAL'),88)
# ── To numbers ──
def numbers(o,which=None):
    me=o.data; me.calc_loop_triangles(); nt=len(me.loop_triangles); g=lambda col,w,k,t=float:(lambda a:(col.foreach_get(w,a),a.reshape(-1,k))[1])(np.empty(len(col)*k,t))
    tl=g(me.loop_triangles,'loops',3,int); tp=g(me.loop_triangles,'polygon_index',1,int).ravel(); pa=np.array([d.value for d in me.attributes['part'].data])
    if which is not None: tl=tl[pa[tp]==which]
    li=g(me.loops,'vertex_index',1,int).ravel(); co=g(me.vertices,'co',3); no=g(me.corner_normals,'vector',3); uv=g(me.uv_layers.active.data,'uv',2) if me.uv_layers.active else np.zeros((len(li),2)); f=tl.ravel()
    p=co[li[f]][:,[1,2,0]]*.01; n=no[f][:,[1,2,0]]; q=np.round(np.concatenate([p,n,uv[f]],1),5); q=np.concatenate([np.round(q[:,:3]*2,4)/2,np.round(q[:,3:6],2),q[:,6:]],1)
    u,first,inv=np.unique(q,axis=0,return_index=True,return_inverse=True); return u,inv.ravel()
pad=lambda b:b+b'\0'*(-len(b)%4); parts=[]; blob=b''
def add(nm,q,ix,**k):
    global blob
    assert len(q)<65536 and np.abs(q[:,:3]).max()<.327; at=PIVOT.get(nm); parts.append(dict(name=nm,corners=len(q),indices=len(ix),at=[round(at[1]*.01,4),round(at[2]*.01,4),round(at[0]*.01,4)] if at else [round(float(v),4) for v in (q[:,:3].min(0)+q[:,:3].max(0))/2],**k))
    blob+=pad(np.round(q[:,:3]*1e5).astype(np.int16).tobytes())+pad(np.round(q[:,3:6]*127).astype(np.int8).tobytes())+pad(np.round(q[:,6:8]*65535).astype(np.uint16).tobytes())+pad(ix.astype(np.uint16).tobytes())
for i,p in enumerate(order):
    if p not in GLOWS: q,ix=numbers(body,i); add(p or 'body',q,ix)
for p in dict.fromkeys(o['part'] for o in glow):
    Q=[numbers(o) for o in glow if o['part']==p]; at=np.cumsum([0]+[len(q) for q,_ in Q]); add(p,np.vstack([q for q,_ in Q]),np.concatenate([ix+a for (_,ix),a in zip(Q,at)]),**({'steps':STEPS.get(K,len(Q))} if p=='meter' else {}))
h=json.dumps(parts).encode(); h+=b' '*(-len(h)%4); z=gzip.compress(np.uint32(len(h)).tobytes()+h+blob,9,mtime=0); open(f'{OUT}{name}.bin','wb').write(z)
print({p['name']:(p['corners'],p['indices']//3) for p in parts},len(z)//1024,'KB',[os.path.getsize(f'{OUT}{name}-{k}.webp')//1024 for k in('col','orm','nrm')])
