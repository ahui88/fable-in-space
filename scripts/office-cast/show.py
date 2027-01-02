import sys; A=sys.argv[1:]; sys.argv=sys.argv[:1]
from cast import *
import json
mode,smp=A[0],int(A[1]); ALL={}
def place(kind,at,turn,floor=0,**k):
    paints_once(); CAST[kind](); f=pose(kind,at=at,turn=turn,**{**STAND[kind],**k}); ALL[kind]=f
    if kind!='hrd':
        bpy.context.view_layer.update(); z=min((o.matrix_world@v.co).z for o in OBS if str(o.get('part','')).startswith(('foot','shin')) for v in o.data.vertices)-floor
        for o in OBS: M=o.matrix_world.copy(); M.translation.z-=z; o.matrix_world=M
if mode=='line':
    place('mgr',(-395,30),.20); place('sales',(-262,-60),.10); place('hrd',(-150,-20),.05,up=105); place('intern',(-55,-95),.02); place('officer',(85,-40),-.02); place('chair',(262,30),-.16)
    studio((1920,860),smp,1.95); sc.world.node_tree.nodes['Background'].inputs[1].default_value=.75; snap('line',(-52,-1500,205),(-52,0,146),54); bloom('line')
else:
    J_=json.load(open(A[2]+'.txt')); m=J_['world']; if_=lambda v:V((v[0],v[2],v[1])); pl=lambda x,z:(x*100,z*100)
    place('mgr',pl(1.6,-15.6),pi-.02,-5,left=(.35,.7,.2),right=(1.5,1.2,.4),lean=.06); place('sales',pl(4.35,-13.1),pi+.30,-5,left=(.6,1.2,.3),right=(1.3,1.5,.4),legs=(.45,.35,-.35,.35),lean=.18,twist=-.25); place('hrd',pl(5.7,-15.8),pi+.32,up=165,lean=.12); place('officer',pl(.35,-12.7),pi-.28,-5,right=(1.15,1.2,.35),legs=(.25,.15,-.2,.2)); place('intern',pl(3.1,-14.3),pi+.12,-5); place('chair',pl(-1.7,-15.2),pi-.32,-5)
    for mt in bpy.data.materials: # light needs something to sit on in this picture
        if mt.name.startswith('holo '): nd=next(q for q in mt.node_tree.nodes if q.type=='BSDF_TRANSPARENT'); nd.inputs[0].default_value=(.62,.62,.62,1)
    sc.render.engine='CYCLES'; sc.cycles.samples=smp; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5; sc.render.film_transparent=True; sc.cycles.film_transparent_glass=True; sc.render.resolution_x,sc.render.resolution_y=1920,1080; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=-.35
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; t=w.node_tree; bg=t.nodes['Background']; tc=t.nodes.new('ShaderNodeTexCoord'); r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(.42,.20,.10,1); r.color_ramp.elements[1].color=(.45,.62,.95,1); r.color_ramp.elements[0].position=.40; r.color_ramp.elements[1].position=.62; s=t.nodes.new('ShaderNodeSeparateXYZ'); u=t.nodes.new('ShaderNodeMapRange'); u.inputs[1].default_value=-1; t.links.new(tc.outputs['Generated'],s.inputs[0]); t.links.new(s.outputs[2],u.inputs[0]); t.links.new(u.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.8
    d=next(l[2] for l in J_['L'] if l[0]=='sun'); l=bpy.data.lights.new('s','SUN'); l.energy=4.6; l.angle=.02; l.color=(1,.88,.72); o=bpy.data.objects.new('s',l); sc.collection.objects.link(o); o.rotation_euler=if_(d).to_track_quat('-Z','Y').to_euler()
    bpy.ops.mesh.primitive_plane_add(size=20000,location=(0,0,-5)); bpy.context.object.is_shadow_catcher=True
    R_,U_,F_,P_=[if_(m[i*4:i*4+3]) for i in range(4)]; c=bpy.data.cameras.new('c'); c.sensor_fit='VERTICAL'; c.angle_y=J_['fov']; c.clip_end=1e5; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); M=Matrix((R_,U_,-F_)).transposed().to_4x4(); M.translation=P_*100; o.matrix_world=M; sc.camera=o; sc.render.filepath=OUT+'street.png'; quiet(lambda:bpy.ops.render.render(write_still=True))
    b=Image.open(A[2]+'.png').convert('RGB').resize((1920,1080),3); f=Image.open(OUT+'street.png'); b.paste(f,(0,0),f); b.save(OUT+'street-on.png'); bloom('street-on',.3,.82); print('street')
