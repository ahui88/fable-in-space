# LIGHT: builds the cockpit and the rooms in Blender, works out where the light goes, and saves both. Slow: 40 minutes for each condition.
# Usage: python3 light.py <condition 1..3> look|bake|mirrors <samples>      Needs: pip install bpy numpy, tex.py first, and furniture.json (see README.md)
import sys,os,json,math,time; import bpy,bmesh; import numpy as np
from mathutils import Vector
ST=int(sys.argv[1]); MODE=sys.argv[2]; N_=int(sys.argv[3]) if len(sys.argv)>3 else 32
sys.argv=[sys.argv[0],str(ST)]
import geo
exec(open('cockpit.py').read()); COCKPIT=geo.M
geo.M=geo.Mesh(); exec(open('rooms.py').read()); ROOMS=geo.M
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=N_; sc.cycles.use_denoising=False; sc.cycles.max_bounces=4; sc.cycles.diffuse_bounces=3; sc.cycles.sample_clamp_indirect=4; sc.cycles.caustics_reflective=False
sc.view_settings.view_transform='AgX' if MODE=='look' else 'Raw'
E={1:dict(lwarm=((1,.70,.42),17),lcool=((1,.80,.52),12),screen=3.0),2:dict(lwarm=((1,.80,.58),19),lcool=((.72,.90,1),16),screen=2.4),3:dict(lwarm=((1,.86,.70),19),lcool=((.60,.84,1),21),screen=2.6)}[ST]
SCR=[(1,.55,.18),(.25,.85,.80),(.30,.70,1)][ST-1]
TEX=dict(wall=.5,dark=.5,floor=1,desk=1,metal=1,rubber=1,leather=3,plank=1,panel=1,soft=1)
FLAT=dict(accent=([.42,.17,.07],[.62,.24,.09],[.72,.26,.07]),cloth=([.26,.07,.055],)*3,cushion=([.55,.36,.09],)*3,wood=([.20,.10,.05],)*3,wire=([.30,.28,.12],)*3,tape=([.55,.52,.42],)*3,note=([.86,.72,.30],)*3,water=([.05,.10,.13],)*3,trim=([.17,.10,.055],[.19,.11,.055],[.22,.13,.07]),stripe=([.46,.33,.07],[.55,.40,.08],[.62,.45,.09]),mug=([.12,.30,.28],)*3,dead=([.10,.10,.09],)*3)
def mat(n):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); o=t.nodes.new('ShaderNodeOutputMaterial')
    if n in('lwarm','lcool','screen'):
        e=t.nodes.new('ShaderNodeEmission'); c,k=(SCR,E['screen']) if n=='screen' else E[n]; e.inputs[0].default_value=(*c,1); e.inputs[1].default_value=k*(.22 if n=='screen' else 1); t.links.new(e.outputs[0],o.inputs[0]); return m
    b=t.nodes.new('ShaderNodeBsdfPrincipled'); t.links.new(b.outputs[0],o.inputs[0])
    if n in TEX:
        uv=t.nodes.new('ShaderNodeUVMap'); uv.uv_map='UV'; mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(TEX[n] if n!='wall' and n!='dark' else 1,)*3; t.links.new(uv.outputs[0],mp.inputs[0])
        def im(k,cs): i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(os.path.abspath(f'tex/{n}{ST}-{k}.webp')); i.image.colorspace_settings.name=cs; t.links.new(mp.outputs[0],i.inputs[0]); return i
        t.links.new(im('col','sRGB').outputs[0],b.inputs['Base Color'])
        if MODE!='bake': 
            s=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(im('orm','Non-Color').outputs[0],s.inputs[0]); t.links.new(s.outputs[1],b.inputs['Roughness']); t.links.new(s.outputs[2],b.inputs['Metallic']); nm=t.nodes.new('ShaderNodeNormalMap'); nm.uv_map='UV'; t.links.new(im('nrm','Non-Color').outputs[0],nm.inputs[1]); t.links.new(nm.outputs[0],b.inputs['Normal'])
    else: b.inputs['Base Color'].default_value=(*FLAT[n][ST-1],1); b.inputs['Roughness'].default_value=.6
    return m

def build(M,label):
    names=[n for n in dict.fromkeys(M.m) if n!='glass']; V=np.vstack(M.v); UV=np.vstack(M.uv); keep=[i for i,m in enumerate(M.m) if m!='glass']; F=[M.f[i] for i in keep]
    me=bpy.data.meshes.new(label); me.from_pydata(V.tolist(),[],F); ob=bpy.data.objects.new(label,me); sc.collection.objects.link(ob)
    mats={n:mat(n) for n in names}
    for n in names: me.materials.append(mats[n])
    me.polygons.foreach_set('material_index',[names.index(M.m[i]) for i in keep]); u=me.uv_layers.new(name='UV'); li=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',li); u.data.foreach_set('uv',UV[li].ravel())
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-4); bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=1e-5); bm.to_mesh(me); bm.free()
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(38)); me.update(); print(label,'polys',len(me.polygons),flush=True)
    return dict(M=M,V=V,UV=UV,names=names,mats=mats,me=me,ob=ob,label=label)
A=build(COCKPIT,'cockpit'); B=build(ROOMS,'rooms')
# The furniture, as the game built it: it blocks light and gives some of its color back.
F=json.load(open('furniture.json')); fm=bpy.data.meshes.new('furniture'); fv=np.array(F['p'],float).reshape(-1,3); fv=np.stack([fv[:,0],fv[:,2]-8.6,fv[:,1]-3.1],1); fi=np.array(F['i']).reshape(-1,3); fm.from_pydata(fv.tolist(),[],fi.tolist()); fo=bpy.data.objects.new('furniture',fm); sc.collection.objects.link(fo)
ca=fm.color_attributes.new(name='c',type='FLOAT_COLOR',domain='POINT'); fc=np.ones((len(fv),4),np.float32); fc[:,:3]=np.array(F['c'],np.float32).reshape(-1,3)**2.2; ca.data.foreach_set('color',fc.ravel())
m=bpy.data.materials.new('furniture'); m.use_nodes=True; t=m.node_tree; at=t.nodes.new('ShaderNodeVertexColor'); at.layer_name='c'; b_=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); t.links.new(at.outputs[0],b_.inputs['Base Color']); b_.inputs['Roughness'].default_value=.8; fm.materials.append(m)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.010,.012,.03,1)
def area(at,to,size,col,power): l=bpy.data.lights.new('a','AREA'); l.size=size; l.color=col; l.energy=power; o=bpy.data.objects.new('a',l); sc.collection.objects.link(o); o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler()
area((-3.5,13,.5),(0,2,1),5,(1,.50,.24),900); area((9,8,4),(0,2,1),4,(.42,.44,1),260); area((0,-4.6,9),(0,-4.6,0),5,(.50,.58,1),240)
for q in F['lamps']: # x, height, z, color, power
    l=bpy.data.lights.new('p','POINT'); l.color=[c**2.2 for c in q[3:6]]; l.energy=q[6]*(6 if q[2]>.5 and q[1]<3 else 2.8); l.shadow_soft_size=.12; o=bpy.data.objects.new('p',l); sc.collection.objects.link(o); o.location=(q[0],q[2]-8.6,q[1]-3.1)
def camera(at,to=None): 
    cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; co.location=at
    co.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler() if to else (math.pi/2,0,0); return cam
if MODE=='look':
    sc.render.resolution_x,sc.render.resolution_y=960,540; g=lambda x,y,z:(x,z-8.6,y-3.1)
    for i,(a,b) in enumerate(((g(-1.5,2.3,-9.2),g(1.0,2.6,0)),(g(1.5,1.7,1.2),g(-.6,1.1,9)),(g(-3.9,4.9,1.2),g(1.8,4.2,8)),((-4.0,-1.3,2.35),(1.2,3.8,.65)))): camera(a,b).angle=1.45; sc.render.filepath=f'/tmp/t/look{ST}{i}.png'; bpy.ops.render.render(write_still=True)
elif MODE=='mirrors':
    sc.render.image_settings.file_format='HDR'
    for room,at,wide in(('cockpit',(0,2.2,1.7),512),('hold',(0,-13.2,-.4),256),('below',(0,-3.9,-1.6),256),('above',(0,-4.4,1.5),256)):
        cam=camera(at); cam.type='PANO'; cam.panorama_type='EQUIRECTANGULAR'; sc.render.resolution_x,sc.render.resolution_y=wide,wide//2; sc.render.filepath=os.path.abspath(f'out/mirror-{room}{ST}.hdr'); bpy.ops.render.render(write_still=True)
else:
    N=3072; data=[]
    for K in(A,B):
        me,ob,mats,label=K['me'],K['ob'],K['mats'],K['label']; bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=ob; ob.select_set(True)
        u2=me.uv_layers.new(name='LM'); me.uv_layers.active=u2; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.0012,area_weight=.2); bpy.ops.uv.pack_islands(rotate=True,margin=.0008); bpy.ops.object.mode_set(mode='OBJECT')
        img=bpy.data.images.new('lm'+label,N,N,float_buffer=True,is_data=True)
        for m in mats.values(): i=m.node_tree.nodes.new('ShaderNodeTexImage'); i.image=img; m.node_tree.nodes.active=i
        t0=time.time(); bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=6,uv_layer='LM'); print('bake',label,time.time()-t0,flush=True)
        px=np.empty(N*N*4,np.float32); img.pixels.foreach_get(px); np.save(f'out/light-{label}{ST}.npy',px.reshape(N,N,4)[::-1,:,:3].astype(np.float16))
        # Shapes, by room and material. Game space: x, height, forward
        me.calc_loop_triangles(); nt=len(me.loop_triangles); tl=np.empty(nt*3,int); me.loop_triangles.foreach_get('loops',tl); tm=np.empty(nt,int); me.loop_triangles.foreach_get('material_index',tm); vi=np.empty(len(me.loops),int); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); no=np.empty(len(me.loops)*3); me.corner_normals.foreach_get('vector',no); no=no.reshape(-1,3); a=np.empty(len(me.loops)*2); me.uv_layers['UV'].data.foreach_get('uv',a); a=a.reshape(-1,2); l=np.empty(len(me.loops)*2); me.uv_layers['LM'].data.foreach_get('uv',l); l=l.reshape(-1,2)
        co=np.stack([co[:,0],co[:,2]+3.1,co[:,1]+8.6],1); no=no[:,[0,2,1]]; tri=tl.reshape(-1,3); mid=co[vi[tri]].mean(1)
        room=np.array(['cockpit']*nt) if label=='cockpit' else np.where(mid[:,2]<.36,'hold',np.where(mid[:,1]<3.0,'below','above'))
        for k,n in enumerate(K['names']):
            for r in('cockpit','hold','below','above'):
                t=tri[(tm==k)&(room==r)][:,::-1].ravel()
                if len(t): D8=np.concatenate([co[vi[t]],no[t],a[t],l[t]],1); q,inv=np.unique(np.round(D8,5),axis=0,return_inverse=True); data.append((r,label,n,q,inv.ravel()))
        GV=[];GI=[]
        for i in[i for i,m in enumerate(K['M'].m) if m=='glass']: f=K['M'].f[i]; o=len(GV); GV+=[(K['V'][j][0],K['V'][j][2]+3.1,K['V'][j][1]+8.6,0,0,-1,*K['UV'][j],0,0) for j in f]; GI+=[o,o+1,o+2,o,o+2,o+3]
        if GV: data.append(('cockpit' if label=='cockpit' else 'above',label,'glass',np.array(GV),np.array(GI)))
    import pickle; pickle.dump(data,open(f'out/shapes{ST}.pkl','wb')); print('done',flush=True)
