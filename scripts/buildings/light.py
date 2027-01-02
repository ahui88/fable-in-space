# LIGHT: puts a building together in Blender and works out how much sky and how much lamplight reaches every corner.
# Usage: python3 light.py saloon look|bake <samples>
import sys,json,time,math,os,pickle; NAME,MODE,SAM=sys.argv[1],sys.argv[2],int(sys.argv[3])
import bpy,numpy as np; bpy.ops.wm.read_factory_settings(use_empty=True)
import kit; from kit import *
ns={}; t0=time.time(); exec(open(f'{NAME}.py').read(),ns); LAMPS=ns['LAMPS']; print('built',round(time.time()-t0,1),{k:sum(len(f)-2 for f in p.f) for k,p in PARTS.items()},flush=True)
sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine='CYCLES'; sc.cycles.samples=SAM; sc.cycles.use_denoising=False; sc.cycles.max_bounces=5; sc.cycles.diffuse_bounces=4; sc.cycles.sample_clamp_indirect=3; sc.cycles.caustics_reflective=sc.cycles.caustics_refractive=False
NL=max(w['layer'] for w in WHERE.values())+1; mats=[]; imgs=[]
for i in range(NL):
    m=bpy.data.materials.new(f'L{i}'); m.use_nodes=True; t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); uv=t.nodes.new('ShaderNodeUVMap'); uv.uv_map='UV'
    def im(k,cs): n=t.nodes.new('ShaderNodeTexImage'); n.image=bpy.data.images.load(os.path.abspath(f'out/{k}-{i:02d}.webp')); n.image.colorspace_settings.name=cs; n.image.alpha_mode='CHANNEL_PACKED'; t.links.new(uv.outputs[0],n.inputs[0]); return n
    t.links.new(im('col','sRGB').outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.6
    if MODE=='look':
        q=im('nrm','Non-Color'); s=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(q.outputs[0],s.inputs[0]); t.links.new(s.outputs[2],b.inputs['Roughness']); os.path.exists(f'out/met-{i:02d}.webp') and t.links.new(im('met','Non-Color').outputs[0],b.inputs['Metallic']); c=t.nodes.new('ShaderNodeCombineColor'); c.inputs[2].default_value=1; t.links.new(s.outputs[0],c.inputs[0]); t.links.new(s.outputs[1],c.inputs[1]); nm=t.nodes.new('ShaderNodeNormalMap'); nm.uv_map='UV'; t.links.new(c.outputs[0],nm.inputs[1]); t.links.new(nm.outputs[0],b.inputs['Normal'])
    mats.append(m)
glow=bpy.data.materials.new('glow'); glow.use_nodes=True; g=glow.node_tree; g.nodes.clear(); e=g.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,.6,.3,1); e.inputs[1].default_value=6 if MODE=='look' else 0; go=g.nodes.new('ShaderNodeOutputMaterial'); g.links.new(e.outputs[0],go.inputs[0])
OBS={}
def make(n,p):
    me=bpy.data.meshes.new(n); me.from_pydata(p.v,[],p.f); ob=bpy.data.objects.new(n,me); sc.collection.objects.link(ob)
    for m in mats+[glow]: me.materials.append(m)
    me.polygons.foreach_set('material_index',[NL if q else l for l,q in zip(p.l,p.g)]); u=me.uv_layers.new(name='UV'); u.data.foreach_set('uv',np.array([c for f in p.uv for c in f],np.float32).ravel())
    # Scanned things bring their own corner normals; ours are flat
    cn=np.zeros((len(me.loops),3),np.float32); fn=np.empty(len(me.polygons)*3,np.float32); me.polygons.foreach_get('normal',fn); fn=fn.reshape(-1,3); at=0
    for i,f in enumerate(p.f):
        k=len(f); cn[at:at+k]=NORMALS.get((n,i),[fn[i]]*k); at+=k
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.normals_split_custom_set(cn.tolist()); OBS[n]=ob; return ob
HINGE=ns['HINGE']  # where moving parts are fastened
for n,p in PARTS.items():
    if n.startswith('glass'): continue
    ob=make(n,p); ob.location=HINGE.get(n,(0,0,0))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']
# The ground throws light back up (only in the test pictures: in the game, the sky light has a lower half for that)
if MODE=='look':
  bpy.ops.mesh.primitive_plane_add(size=80,location=(0,0,0)); gr=bpy.context.object; gm=bpy.data.materials.new('g'); gm.use_nodes=True; next(n for n in gm.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=(.42,.24,.15,1); gr.data.materials.append(gm)
lights=[]
def lamps(on):
    for o in lights: bpy.data.objects.remove(o)
    lights.clear()
    for k,L in LAMPS.items():
        for x,y,z,p,*tone in L if on else():
            l=bpy.data.lights.new('p','POINT'); l.color=tone[0] if tone else (1,.25,.10) if k=='neon' else (1,.60,.30); l.energy=p; l.shadow_soft_size=.06; o=bpy.data.objects.new('p',l); sc.collection.objects.link(o); o.location=(x,y,z); lights.append(o)
def sky(on): bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=1 if on else 0
if MODE=='look':
    sc.view_settings.view_transform='AgX'; sc.view_settings.exposure=.6; sc.cycles.use_denoising=False; sky(True); bg.inputs[0].default_value=(.5,.62,.9,1); bg.inputs[1].default_value=.8; lamps(True)
    s=bpy.data.lights.new('s','SUN'); s.energy=5; s.angle=.01; s.color=(1,.85,.65); so=bpy.data.objects.new('s',s); sc.collection.objects.link(so); so.rotation_euler=(Vector((-.55,-.55,-.62))).to_track_quat('-Z','Y').to_euler()
    cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; sc.render.resolution_x,sc.render.resolution_y=960,540
    V=ns.get('VIEWS') or dict(a=((11,-6,1.8),(0,.2,3.0),.95),b=((5.2,1.6,1.7),(-2,.0,1.75),1.2),c=((-.5,.35,1.75),(-8,.2,1.6),1.35),d=((-5.4,-1.2,1.7),(-9,-.6,1.55),1.25),e=((-6.0,-3.4,1.75),(-2.8,4.4,1.3),1.35),f=((-.7,4.6,2.0),(-7,-3.6,1.0),1.35))
    if len(sys.argv)>4 and sys.argv[4]=='mirror':
        # What the mirror behind the bar shows: the room, from as far behind the wall as you'd stand in front of it
        SX=-9.02; bpy.data.objects.remove(so); cam.clip_start=2.32; co.location=(SX-2.2,-.85,1.93); co.rotation_euler=(math.pi/2,0,-math.pi/2); sc.render.resolution_x,sc.render.resolution_y=480,768; cam.sensor_fit='VERTICAL'; cam.angle=2*math.atan(.575/2.25); sc.view_settings.view_transform='Standard'; sc.view_settings.exposure=.9; sc.render.filepath='/tmp/t/mirror.png'; bpy.ops.render.render(write_still=True)
        import cv2; im=cv2.imread('/tmp/t/mirror.png')[:,::-1]; im=cv2.bilateralFilter(cv2.GaussianBlur(im,(0,0),1.6),9,30,9); g=cv2.resize(np.random.default_rng(2).random((24,15),np.float32),(480,768),interpolation=cv2.INTER_CUBIC); im=im*(.72+.28*g[...,None])*np.array([.86,.95,1.0]); cv2.imwrite('../../src/assets/town/saloon-mirror.webp',np.clip(im,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86]); sys.exit()
    for k in(sys.argv[4] if len(sys.argv)>4 else 'abcdef'): a,b,f=V[k]; co.location=a; co.rotation_euler=(Vector(b)-Vector(a)).to_track_quat('-Z','Y').to_euler(); cam.angle=f; sc.render.filepath=f'/tmp/t/s-{k}.png'; bpy.ops.render.render(write_still=True)

else:
    t0=time.time(); LM=1536; ob=OBS['room']; me=ob.data
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=ob; ob.select_set(True); u2=me.uv_layers.new(name='LM'); me.uv_layers.active=u2; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.002,area_weight=0,scale_to_bounds=False); bpy.ops.uv.pack_islands(rotate=True,margin=.0015); bpy.ops.object.mode_set(mode='OBJECT')
    img=bpy.data.images.new('lm',LM,LM,float_buffer=True,is_data=True)
    for m in mats: n=m.node_tree.nodes.new('ShaderNodeTexImage'); n.image=img; m.node_tree.nodes.active=n
    light={}; sheets={}; PROBE={}; white=bpy.data.materials.new('white'); white.use_nodes=True
    def probe(n,o):
        p=PARTS[n]; V=np.array(p.v,np.float32); size=np.array([len(f) for f in p.f]); cor=np.array([c for f in p.f for c in f]); at=np.concatenate([[0],np.cumsum(size)[:-1]]); C=V[cor]; mid=np.add.reduceat(C,at)/size[:,None]; fn=np.empty(len(size)*3,np.float32); o.data.polygons.foreach_get('normal',fn); fn=fn.reshape(-1,3)
        # Each corner moves a quarter of the way along both its edges, but never far
        start=np.repeat(at,size); k=np.arange(len(C))-start; sz=np.repeat(size,size); Q=C.copy()
        for step in(1,-1): e=C[start+(k+step)%sz]-C; l=np.linalg.norm(e,axis=1,keepdims=True); Q+=e*np.minimum(.25,.14/np.maximum(l,1e-5))*np.where(sz==4,1,.7)[:,None]
        Q+=np.repeat(fn,size,0)*.006
        me=bpy.data.meshes.new('probe '+n); me.from_pydata(Q.tolist(),[],[tuple(range(a,a+s)) for a,s in zip(at,size)]); q=bpy.data.objects.new('probe '+n,me); sc.collection.objects.link(q); q.location=o.location; me.materials.append(white)
        for v in('visible_diffuse','visible_glossy','visible_transmission','visible_shadow','visible_volume_scatter','visible_camera'): setattr(q,v,False)
        PROBE[n]=q; return q
    for what in('sky','lamps'):
        sky(what=='sky'); lamps(what=='lamps')
        for n,o in OBS.items():
            bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=o; o.select_set(True); d=o.data
            if n=='room':
                sc.cycles.samples=SAM; d.uv_layers.active=d.uv_layers['LM']; bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=8,uv_layer='LM'); px=np.empty(LM*LM*4,np.float32); img.pixels.foreach_get(px); sheets[what]=px.reshape(LM,LM,4)[::-1,:,:3].copy()
            else:
                # Light is felt a little inside each face and just above it. Right at a corner, something else is usually in the way
                sc.cycles.samples=SAM*2; q=PROBE.get(n) or probe(n,o); o=q; d=q.data; bpy.ops.object.select_all(action='DESELECT'); q.hide_render=False; bpy.context.view_layer.objects.active=q; q.select_set(True)
                a=d.color_attributes.get('b') or d.color_attributes.new(name='b',type='FLOAT_COLOR',domain='CORNER'); d.color_attributes.active_color=a; bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target='VERTEX_COLORS'); c=np.empty(len(d.loops)*4,np.float32); a.data.foreach_get('color',c); light[(n,what)]=c.reshape(-1,4)[:,:3].copy(); q.hide_render=True
            print(what,n,round(time.time()-t0),flush=True)
    uv2=np.empty(len(me.loops)*2,np.float32); me.uv_layers['LM'].data.foreach_get('uv',uv2)
    shapes={}
    for n,p in PARTS.items():
        cor=np.array([c for f in p.f for c in f]); P=np.array(p.v,np.float32)[cor]; size=np.array([len(f) for f in p.f]); U=np.array([c for f in p.uv for c in f],np.float32); l=np.repeat(p.l,size); g=np.repeat(p.g,size)
        if n in OBS: d=OBS[n].data; no=np.empty(len(d.loops)*3,np.float32); d.corner_normals.foreach_get('vector',no); no=no.reshape(-1,3)
        else:
            v=np.array(p.v,np.float32); no=np.concatenate([[(lambda q:q/(np.linalg.norm(q)+1e-9))(np.cross(v[f[1]]-v[f[0]],v[f[2]]-v[f[0]]))]*len(f) for f in p.f])
        shapes[n]=dict(pos=P,normal=no,uv=U,layer=l,glow=g,size=size,sky=light.get((n,'sky')),lamps=light.get((n,'lamps')),uv2=uv2.reshape(-1,2) if n=='room' else None,at=HINGE.get(n,(0,0,0)))
    pickle.dump((shapes,sheets),open(f'out/{NAME}.pkl','wb')); print('done',round(time.time()-t0))
