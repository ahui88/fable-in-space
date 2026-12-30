import bpy,os,glob,numpy as np
SRC='/home/claude/humans/src/'
def quiet(f):
    n=os.open(os.devnull,1); o=os.dup(1); os.dup2(n,1)
    try: return f()
    finally: os.dup2(o,1); os.close(n)
def load(av):
    """arm, ob in meters"""
    before=set(bpy.data.objects); quiet(lambda:bpy.ops.import_scene.fbx(filepath=glob.glob(SRC+av+'/*_facial.fbx')[0])); new=[o for o in bpy.data.objects if o not in before]
    arm=[o for o in new if o.type=='ARMATURE'][0]; me=max([o for o in new if o.type=='MESH'],key=lambda o:len(o.data.vertices))
    for o in new:
        if o.type=='MESH' and o is not me: bpy.data.objects.remove(o)
    arm.animation_data_clear(); M=me.matrix_world.copy(); me.parent=None; me.matrix_world=M
    bpy.ops.object.select_all(action='DESELECT')
    for o in(arm,me): o.select_set(True); bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); return arm,me
def co(ob): V=np.empty(len(ob.data.vertices)*3); ob.data.vertices.foreach_get('co',V); return V.reshape(-1,3)
