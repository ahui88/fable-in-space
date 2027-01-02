# SUIT: a tuxedo without anybody in it, for the Company Store. From a Microsoft Rocketbox person (MIT): the clothes stay, hands and head go.
# Usage: python3 suit.py   -> out/suit.pkl (triangles with corners, normals and places on the picture; feet at 0, facing -Y)
import bpy,glob,os,pickle; import numpy as np
SRC=os.environ.get('ROCKETBOX','/home/claude/humans/src'); AV='Business_Male_01'; bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=glob.glob(f'{SRC}/{AV}/*_facial.fbx')[0]); arm=next(o for o in bpy.data.objects if o.type=='ARMATURE'); ob=max((o for o in bpy.data.objects if o.type=='MESH'),key=lambda o:len(o.data.vertices)); arm.animation_data_clear()
for k in (ob.data.shape_keys.key_blocks if ob.data.shape_keys else ()): k.value=0
old=set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f'{SRC}/moves/m_idle_neutral_01.fbx'); other=next(o for o in bpy.data.objects if o not in old and o.type=='ARMATURE'); bpy.context.scene.frame_set(12); bpy.context.view_layer.update()
for b in arm.pose.bones:  # stands the way he would, arms down
    q=other.pose.bones.get(b.name)
    if q and q.parent and b.parent:
        L=lambda x:(x.parent.matrix.inverted()@x.matrix).to_quaternion(); rest=(b.parent.bone.matrix_local.inverted()@b.bone.matrix_local).to_quaternion(); b.rotation_mode='QUATERNION'; b.rotation_quaternion=rest.inverted()@L(q)
bpy.context.view_layer.update(); e=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); me=bpy.data.meshes.new_from_object(e); me.transform(ob.matrix_world); me.calc_loop_triangles(); uv=me.uv_layers[0].data; n=me.corner_normals; out=[]
for t in me.loop_triangles:
    if 'body' not in me.materials[t.material_index].name: continue
    U=[tuple(uv[l].uv) for l in t.loops]; mx,my=np.mean([u[0]%1 for u in U]),np.mean([u[1]%1 for u in U])
    if my<.178 and (mx<.255 or mx>.745): continue  # hands
    out.append(([tuple(me.vertices[me.loops[l].vertex_index].co) for l in t.loops],U,[tuple(n[l].vector) for l in t.loops]))
P=np.array([p for q in out for p in q[0]]); print('triangles',len(out),'from',P.min(0).round(2),'to',P.max(0).round(2)); mid=(P.min(0)+P.max(0))/2
pickle.dump([([(x-mid[0],y-mid[1],z-P[:,2].min()) for x,y,z in a],b,c) for a,b,c in out],open('out/suit.pkl','wb'))
