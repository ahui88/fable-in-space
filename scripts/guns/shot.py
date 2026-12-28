# python3 shot.py <A..E> <hot 0|1> <spp> <w> <h> <out> [view]
import sys; from designs import *
K,hot,spp,w,h,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]),sys.argv[6]; view=sys.argv[7] if len(sys.argv)>7 else 'side'
ALL[K](hot); sc.render.engine='CYCLES'; sc.cycles.samples=spp; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.03; sc.cycles.max_bounces=6; sc.cycles.sample_clamp_indirect=4
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.010,.011,.013,1)
def area(at,to,size,p,col=(1,1,1),sy=None):
    l=bpy.data.lights.new('l','AREA'); l.energy=p*100; l.size=size; l.color=col
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler(); return o
T=(11,0,6.5); area((5,-50,60),T,40,420,(1,.96,.9)); area((-45,-30,8),T,30,130,(.75,.86,1)); area((60,25,30),T,18,380,(1,.72,.45),50); area((10,55,40),T,60,260,(.6,.78,1),14); area((15,-60,-25),T,50,60,(1,.9,.8))
bpy.ops.mesh.primitive_plane_add(size=600,location=(0,70,0),rotation=(pi/2,0,0)); pm=bpy.data.materials.new('bg'); pm.use_nodes=True; b=next(n for n in pm.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(.03,.033,.04,1); b.inputs['Roughness'].default_value=.9; bpy.context.object.data.materials.append(pm)
c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); sc.collection.objects.link(co); sc.camera=co; c.lens=85; c.sensor_width=36
pos={'side':((25,-124,22),(11.6,0,4.6)),'back':((-52,-46,32),(8,0,7.5))}[view]; co.location=pos[0]; co.rotation_euler=(Vector(pos[1])-Vector(pos[0])).to_track_quat('-Z','Y').to_euler()
sc.render.resolution_x,sc.render.resolution_y=w,h; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.45
sc.use_nodes=True if hasattr(sc,'use_nodes') else False
import cv2
def go(f): sc.render.filepath=f; bpy.ops.render.render(write_still=True); return cv2.imread(f).astype(np.float32)/255
GL=[m for m in MAT.values() if 'glow' in m]; E=lambda m:next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Emission Strength']
for m in GL: E(m).default_value=m['glow']*.25
im=go(out)
for l in bpy.data.lights: l.energy=0
wd.node_tree.nodes['Background'].inputs[1].default_value=0; sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'; sc.view_settings.exposure=0; sc.cycles.samples=max(8,spp//2)
for m in GL: E(m).default_value=1.0
if 'bulb' in MAT: E(MAT['bulb']).default_value=.04
g=go('/tmp/glow.png'); im=1-(1-im*(1-np.clip(g.max(-1,keepdims=True)*1.3-.25,0,.85)))*(1-g)
b=g*np.clip(g.max(-1,keepdims=True)*1.6-.55,0,1); f=1.5 if hot else 1.0
for q,a in((w/200,.7),(w/70,.6),(w/24,.6)): im=1-(1-im)*(1-np.clip(cv2.GaussianBlur(b,(0,0),q)*a*f,0,1))
cv2.imwrite(out,(np.clip(im,0,1)*255).astype(np.uint8))
