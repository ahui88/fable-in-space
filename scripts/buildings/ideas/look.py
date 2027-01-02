import sys,os,math,time; NAME,SAM,ONLY=sys.argv[1],int(sys.argv[2]),(sys.argv[3:]+[None])[0]
src=open('/home/claude/real-lab/scripts/buildings/light.py').read(); t0=time.time()
import bpy,numpy as np; bpy.ops.wm.read_factory_settings(use_empty=True)
import kit; from kit import *
ns={}; exec(open(f'{NAME}.py').read(),ns); LAMPS=ns['LAMPS']; HINGE=ns.get('HINGE',{}); MODE='look'; print('built',round(time.time()-t0,1),{k:sum(len(f)-2 for f in p.f) for k,p in PARTS.items()},flush=True)
exec(src[src.index('sc=bpy.context.scene'):src.index("HINGE=ns['HINGE']")])
exec(src[src.index('for n,p in PARTS.items():\n    if n.startswith'):src.index("w=bpy.data.worlds.new('w')")])
gl=bpy.data.materials.new('glas'); gl.use_nodes=True; b=next(n for n in gl.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=ns.get('GLASS',(.75,.88,.95,1)); b.inputs['Roughness'].default_value=.05; b.inputs['Transmission Weight'].default_value=1; b.inputs['IOR'].default_value=1.05
for n,p in PARTS.items():
    if n.startswith('glass'):
        me=bpy.data.meshes.new(n); me.from_pydata(p.v,[],p.f); me.materials.append(gl); o=bpy.data.objects.new(n,me); sc.collection.objects.link(o); o.visible_shadow=False
SL=WHERE['sign4']['layer']; sg=mats[SL].copy(); q=sg.node_tree; e=q.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value=2.2; q.links.new(next(n for n in q.nodes if n.type=='TEX_IMAGE' and n.image.colorspace_settings.name=='sRGB').outputs[0],e.inputs[0]); q.links.new(e.outputs[0],next(n for n in q.nodes if n.type=='OUTPUT_MATERIAL').inputs[0])
for n,o in OBS.items():
    p=PARTS[n]; o.data.materials.append(sg); k=len(o.data.materials)-1
    for i,(l,g) in enumerate(zip(p.l,p.g)):
        if g and l==SL: o.data.polygons[i].material_index=k
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; out=ns.get('OUTSIDE'); bg.inputs[0].default_value=(.42,.6,.95,1); bg.inputs[1].default_value=.9 if out else 1.2
bpy.ops.mesh.primitive_plane_add(size=120,location=(0,0,0)); gr=bpy.context.object; gm=bpy.data.materials.new('g'); gm.use_nodes=True; next(n for n in gm.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=(.42,.22,.13,1); gr.data.materials.append(gm)
if out: s=bpy.data.lights.new('s','SUN'); s.energy=4.5; s.angle=.01; s.color=(1,.86,.66); so=bpy.data.objects.new('s',s); sc.collection.objects.link(so); so.rotation_euler=(Vector(ns.get('SUN',(-.6,-.5,-.6)))).to_track_quat('-Z','Y').to_euler()
for L in LAMPS.values():
    for x,y,z,p,tone in L: l=bpy.data.lights.new('p','POINT'); l.color=tone; l.energy=p; l.shadow_soft_size=.08; o=bpy.data.objects.new('p',l); sc.collection.objects.link(o); o.location=(x,y,z)
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=ns.get('EXPOSURE',.7); sc.cycles.samples=SAM; sc.cycles.max_bounces=6
try: sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'
except Exception as e: print('no denoiser',e)
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; sc.render.resolution_x,sc.render.resolution_y=960,540; cam.clip_start=.05
a,b,f=ns['VIEW']; co.location=a; co.rotation_euler=(Vector(b)-Vector(a)).to_track_quat('-Z','Y').to_euler(); cam.angle=f; sc.render.resolution_percentage=int(ONLY or 100); sc.render.filepath=f'/tmp/t/N-{NAME}.png'; bpy.ops.render.render(write_still=True); print('rendered',round(time.time()-t0,1))
