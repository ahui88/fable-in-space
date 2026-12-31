import sys; A=sys.argv[1:]; sys.argv=sys.argv[:1]
from neon import *
import json
mode,st,smp=A[0],A[1],int(A[2]); paints(); ALL={}
FLOOR=0
def ground(kind):
    if kind=='drone': return
    bpy.context.view_layer.update(); z=min((o.matrix_world@v.co).z for o in OBS if str(o.get('part','')).startswith(('foot','shin')) for v in o.data.vertices)-FLOOR
    for o in OBS:
        M=o.matrix_world.copy(); M.translation.z-=z; o.matrix_world=M
def bot(kind,**k): MAKE[kind][st](); f=pose(kind,**k); ALL[kind]=f; ground(kind); return f
if mode=='line':
    bot('rusher',at=(-205,-30),turn=.28,left=(.45,1.0,.22),right=(1.15,1.5,.30),legs=(.25,.15,-.2,.2),lean=.10,twist=-.18,nod=.05)
    bot('drone',at=(-70,-75),turn=.15,up=118,lean=.08)
    bot('shield',at=(75,-45),turn=.10,left=(.75,.9,.22),right=(.35,1.0,.18),legs=(.12,.1,-.1,.1))
    bot('boss',at=(290,70),turn=-.28,left=(.25,.7,.16),right=(.45,1.0,.18),legs=(.14,.08,-.12,.12),nod=.10)
    studio((1880,900),smp,1.7); sc.world.node_tree.nodes['Background'].inputs[1].default_value=.5 if st=='N' else 1; snap(f'{st}-line',(45,-1300,190),(62,0,143),52); bloom(f'{st}-line') if st=='N' else None
    # closer: faces
    sc.render.resolution_x,sc.render.resolution_y=620,620
    for kind,z,d,h in(('rusher',128,300,74),('drone',45,300,76),('shield',150,330,74),('boss',272,560,150)):
        c=ALL[kind]('head' if kind!='drone' else 'body').to_translation(); c.z+={'rusher':-2,'drone':0,'shield':4,'boss':16}[kind]; dx={'rusher':60,'drone':70,'shield':-70,'boss':-120}[kind]; n=V((dx,-d,12)); t=(c-V((0,0,h*.04))); L=n.length; snap(f'{st}-close-{kind}',t+n,t,36/2/(h*.62/L)); bloom(f'{st}-close-{kind}') if st=='N' else None
else:
    FLOOR=-5; J_=json.load(open(f'/tmp/hc/out/{A[3]}.txt')); m=J_['world']; if_=lambda v:V((v[0],v[2],v[1])); hx_,_,hz=J_['hero']; place=lambda x,z:(x*100,z*100)
    bot('rusher',at=place(4.0,-12.9),turn=pi+.32,left=(.5,1.1,.25),right=(1.3,1.6,.35),legs=(.45,.35,-.35,.35),lean=.22,twist=-.3)
    bot('shield',at=place(.55,-12.3),turn=pi-.30,left=(.75,.9,.22),right=(1.2,1.2,.35),legs=(.25,.15,-.2,.2),lean=.05)
    bot('drone',at=place(5.6,-16.5),turn=pi+.35,up=165,lean=.15)
    bot('boss',at=place(1.9,-17.2),turn=pi-.02,left=(.35,.7,.2),right=(1.7,1.3,.35),legs=(.2,.1,-.2,.2),lean=.08,twist=-.1)
    sc.render.engine='CYCLES'; sc.cycles.samples=smp; sc.cycles.use_denoising=True; sc.cycles.max_bounces=5; sc.render.film_transparent=True; sc.cycles.film_transparent_glass=True; sc.render.resolution_x,sc.render.resolution_y=1920,1080; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=-.35
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; t=w.node_tree; bg=t.nodes['Background']; g=t.nodes.new('ShaderNodeTexGradient'); tc=t.nodes.new('ShaderNodeTexCoord'); mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,pi/2,0); mp.inputs['Scale'].default_value=(.5,.5,.5); mp.inputs['Location'].default_value=(.5,0,0); r=t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color=(.42,.20,.10,1); r.color_ramp.elements[1].color=(.45,.62,.95,1); r.color_ramp.elements[0].position=.40; r.color_ramp.elements[1].position=.62; s=t.nodes.new('ShaderNodeSeparateXYZ'); u=t.nodes.new('ShaderNodeMapRange'); u.inputs[1].default_value=-1; t.links.new(tc.outputs['Generated'],s.inputs[0]); t.links.new(s.outputs[2],u.inputs[0]); t.links.new(u.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.75
    d=next(l[2] for l in J_['L'] if l[0]=='sun'); l=bpy.data.lights.new('s','SUN'); l.energy=4.6; l.angle=.02; l.color=(1,.88,.72); o=bpy.data.objects.new('s',l); sc.collection.objects.link(o); o.rotation_euler=if_(d).to_track_quat('-Z','Y').to_euler()
    bpy.ops.mesh.primitive_plane_add(size=20000,location=(0,0,-5)); p=bpy.context.object; p.is_shadow_catcher=True
    R_,U_,F_,P_=[if_(m[i*4:i*4+3]) for i in range(4)]; c=bpy.data.cameras.new('c'); c.sensor_fit='VERTICAL'; c.angle_y=J_['fov']; c.clip_end=1e5; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); M=Matrix((R_,U_,-F_)).transposed().to_4x4(); M.translation=P_*100; o.matrix_world=M; sc.camera=o; sc.render.filepath=f'{OUT}{st}-street.png'; quiet(lambda:bpy.ops.render.render(write_still=True))
    from PIL import Image as I
    b=I.open(f'/tmp/hc/out/{A[3]}.png').convert('RGB').resize((1920,1080),3); f=I.open(f'{OUT}{st}-street.png'); hero=b.copy(); b.paste(f,(0,0),f); b.save(f'{OUT}{st}-street-on.png'); bloom(f'{st}-street-on',.35,.8) if st=='N' else None; print('street',st)
