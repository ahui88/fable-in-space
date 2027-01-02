# ROBOT KIT: centimeters. x = the robot's left, -y = where it looks, z = up. Joints as in scripts/build-enemies.py, so today's poses fit.
import sys,os; sys.path.insert(0,'/home/claude/cast-lab'); sys.argv=[sys.argv[0]]+sys.argv[1:]
from gk import *; import gk
from load import load,co,quiet
OUT='/home/claude/cast-lab/out/'
J=dict(
 rusher=dict(body=(0,62,0,None),head=(0,124,3,'body'),arm=(42,113,0,'body'),fore=(45,84,0,'arm'),leg=(17,62,0,None),shin=(17,35,0,'leg'),foot=(17,9,0,'shin')),
 drone=dict(body=(0,45,0,None)),
 shield=dict(body=(0,82,0,None),head=(0,144,0,'body'),arm=(42,136,0,'body'),fore=(43,105,0,'arm'),leg=(16,82,0,None),shin=(16,44,0,'leg'),foot=(16,10,0,'shin'),shield=(43,75,0,'fore_l'),baton=(-43,75,0,'fore_r')),
 boss=dict(body=(0,125,0,None),head=(0,250,5,'body'),arm=(92,232,0,'body'),fore=(98,170,0,'arm'),leg=(28,125,0,None),shin=(28,70,0,'leg'),foot=(28,18,0,'shin')))
def joints(kind):
    out={}
    for n,(x,y,z,p) in J[kind].items():
        if n in('arm','fore','leg','shin','foot'):
            for s,q in(('l',1),('r',-1)): out[f'{n}_{s}']=(Vector((x*q,-z,y)),(p if p in(None,'body') else f'{p}_{s}'))
        else: out[n]=(Vector((x,-z,y)),p)
    return out
KINDS={}
def begin(kind): KINDS['now']=kind; del OBS[:]; part('root')
P=part
def pose(kind,at=(0,0),turn=0,lean=0,twist=0,crouch=0,nod=0,left=(0,.3,.12),right=(0,.3,.12),legs=(0,0,0,0),up=0,tilt=0):
    """The game's numbers (enemyPose.ts): raise, elbow, out. legs: left thigh, left knee, right thigh, right knee."""
    JT=joints(kind); R=lambda a,ax:Matrix.Rotation(a,4,ax); loc={}
    loc['body']=R(twist,'Z')@R(lean,'X')@R(tilt,'Y'); loc['head']=R(nod,'X')
    for s,(r,e,o),q in(('l',left,1),('r',right,-1)): loc[f'arm_{s}']=R(-o*q,'Y')@R(-r,'X'); loc[f'fore_{s}']=R(-e,'X')
    for s,(t,k) in(('l',legs[:2]),('r',legs[2:])): loc[f'leg_{s}']=R(-t,'X'); loc[f'shin_{s}']=R(k,'X'); loc[f'foot_{s}']=R(t-k,'X')
    W={None:Matrix(),'root':Matrix()}
    def world(n):
        if n in W: return W[n]
        a,p=JT[n]; b=JT[p][0] if p else Vector(); T=Matrix.Translation(a-b+(Vector((0,0,-crouch)) if n=='body' or (p is None and n.startswith('leg')) else Vector())); extra=Matrix()
        if n=='shield': M=world(p)@T; q=M.to_translation(); W[n]=Matrix.Translation(q)@world('body').to_quaternion().to_matrix().to_4x4()@R(-lean*.8,'X'); return W[n]
        W[n]=world(p)@T@loc.get(n,Matrix()); return W[n]
    G=Matrix.Translation((at[0],at[1],up))@R(turn,'Z'); names=set(JT)
    bpy.context.view_layer.update(); W0={o.name:o.matrix_world.copy() for o in OBS}
    for o in OBS:
        n=o.get('part','root'); 
        if n in names: M=world(n)@Matrix.Translation(-JT[n][0])
        else: M=Matrix()
        o.matrix_world=G@M@W0[o.name]
    return lambda n: G@world(n)
def mirror(f):
    for s,q in(('l',1),('r',-1)): f(s,q)
# ── Cloth: the photographed body of somebody, on a skeleton that follows the robot's joints ──
import glob
from PIL import Image
SRC='/home/claude/humans/src/'
def image(a,name,data=False): p=f'{OUT}{name}.png'; Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(p); i=bpy.data.images.load(p,check_existing=False); i.colorspace_settings.name='Non-Color' if data else 'sRGB'; return i
def picture(av,k): return np.asarray(Image.open(glob.glob(f'{SRC}{av}/*{k}*.tga')[0]).convert('RGB')).astype(np.float32)/255
def clothmat(name,col,nrm,rough=.8,sheen=.25,emit=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); L=t.links.new; a=t.nodes.new('ShaderNodeTexImage'); a.image=col; L(a.outputs[0],b.inputs['Base Color']); n=t.nodes.new('ShaderNodeTexImage'); n.image=nrm; s=t.nodes.new('ShaderNodeSeparateColor'); c=t.nodes.new('ShaderNodeCombineColor'); i=t.nodes.new('ShaderNodeMath'); i.operation='SUBTRACT'; i.inputs[0].default_value=1; q=t.nodes.new('ShaderNodeNormalMap'); L(n.outputs[0],s.inputs[0]); L(s.outputs[0],c.inputs[0]); L(s.outputs[1],i.inputs[1]); L(i.outputs[0],c.inputs[1]); L(s.outputs[2],c.inputs[2]); L(c.outputs[0],q.inputs[1]); L(q.outputs[0],b.inputs['Normal']); b.inputs['Roughness'].default_value=rough; b.inputs['Sheen Weight'].default_value=sheen
    if emit is not None: e=t.nodes.new('ShaderNodeTexImage'); e.image=emit; L(e.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=1.5
    return m
def clothes(av,kind,paint=None,emit=None,sheen=.25,drop=('Head','Hand','Finger','Foot','Toe'),wide=1.,deep=1.,limb=1.,rough=.8,keep=None,neck=.5,cuff=None,belly=0):
    """Takes somebody's clothes, without the somebody, and fits them to a robot's joints. Returns the object, unposed."""
    arm,ob=load(av); me=ob.data; bi=next(i for i,m in enumerate(me.materials) if 'body' in m.name.lower())
    if me.shape_keys:
        for k in list(me.shape_keys.key_blocks)[::-1]: ob.shape_key_remove(k)
    vg={g.index:g.name for g in ob.vertex_groups}; bm=bmesh.new(); bm.from_mesh(me); dl=bm.verts.layers.deform.verify()
    share=lambda v,ks: sum(w for g,w in v[dl].items() if any(k in vg[g] for k in ks))
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=bi or sum(share(v,drop) for v in f.verts)/len(f.verts)>neck],context='FACES'); bm.to_mesh(me); bm.free()
    B=arm.data.bones; at=lambda n: Vector(B['Bip01 '+n].head_local)*100; JT=joints(kind); g=lambda n:JT[n][0]
    # where each of his bones begins and ends, and where the robot's do
    H={}
    for s,q in(('l','L'),('r','R')):
        hand=g(f'fore_{s}')+Vector((0,0,-(g(f'arm_{s}')-g(f'fore_{s}')).length*1.0))
        H[f'{q} UpperArm']=(at(f'{q} UpperArm'),at(f'{q} Forearm'),g(f'arm_{s}'),g(f'fore_{s}'),f'arm_{s}'); H[f'{q} Forearm']=(at(f'{q} Forearm'),at(f'{q} Hand'),g(f'fore_{s}'),hand,f'fore_{s}'); H[f'{q} Thigh']=(at(f'{q} Thigh'),at(f'{q} Calf'),g(f'leg_{s}'),g(f'shin_{s}'),f'leg_{s}'); H[f'{q} Calf']=(at(f'{q} Calf'),at(f'{q} Foot'),g(f'shin_{s}'),g(f'foot_{s}'),f'shin_{s}')
    pel,nk=at('Pelvis'),at('Neck'); top=g('head'); base=g('leg_l'); sz=(top.z-base.z)/(nk.z-pel.z); sx=(g('arm_l').x)/(at('L UpperArm').x)*wide
    def torso(p): u=min(1,max(0,(p.z-pel.z)/(nk.z-pel.z)*1.25)); w=.66+.34*u*u*(3-2*u); b=math.exp(-((u-.42)/.34)**2)*belly; yy=p.y-pel.y; return Vector((p.x*sx*(w+b*.55),yy*sx*deep*.8*(w*.5+.5)*(1+b*(1.5 if yy<0 else .3)),(p.z-pel.z)*sz+base.z))
    def limbfit(p,a,b,c,d):
        u=(b-a); L=u.length; u=u/L; w=(d-c); M=w.length; w=w/M; t=(p-a).dot(u); r=p-a-u*t; Q=u.rotation_difference(w); k=limb*(sx**.5)*((M/L)**.35); return c+w*(t/L*M)+(Q@r)*k
    bone_of=lambda n: next((h for h in H if h in n),'L UpperArm' if 'L Upper' in n else 'R UpperArm' if 'R Upper' in n else 'L Forearm' if 'L Fore' in n or 'L Hand' in n or 'L Finger' in n else 'R Forearm' if 'R Fore' in n or 'R Hand' in n or 'R Finger' in n else 'L Calf' if 'L Foot' in n or 'L Toe' in n else 'R Calf' if 'R Foot' in n or 'R Toe' in n else None)
    W=[]
    for v in me.vertices:
        p=Vector(v.co)*100; q=Vector(); tot=0; ws={}
        for gr in v.groups:
            n=bone_of(vg[gr.group]); w=gr.weight
            if w<=0: continue
            q+=(limbfit(p,*H[n][:4]) if n else torso(p))*w; tot+=w; k=H[n][4] if n else 'body'; ws[k]=ws.get(k,0)+w
        v.co=q/max(tot,1e-6); W.append({k:w/max(tot,1e-6) for k,w in ws.items()})
    ob.vertex_groups.clear()
    for m in list(ob.modifiers): ob.modifiers.remove(m)
    ob.parent=None; bpy.data.objects.remove(arm); c=picture(av,'body_color'); c=paint(c) if paint else c; nm=picture(av,'body_normal'); me.materials.clear(); me.materials.append(clothmat('cloth '+kind,image(c,f'{kind}-{av}-c'),image(nm,f'{kind}-{av}-n',True),rough,sheen,image(emit(c),f'{kind}-{av}-e') if emit else None)); 
    for p in me.polygons: p.use_smooth=True; p.material_index=0
    ob['weights']=1; ob['part']='cloth'; CL[ob.name]=W; OBS.append(ob); return ob
CL={}
_pose=pose
def pose(kind,**k):
    cl=[o for o in OBS if o.get('part')=='cloth']; [OBS.remove(o) for o in cl]; f=_pose(kind,**k); JT=joints(kind); M={}
    for o in cl:
        W=CL[o.name]; 
        for v,ws in zip(o.data.vertices,W):
            q=Vector()
            for n,w in ws.items():
                if n not in M: M[n]=f(n)@Matrix.Translation(-JT[n][0])
                q+=(M[n]@v.co)*w
            v.co=q
        o.data.update(); s=o.modifiers.new('sub','SUBSURF'); s.levels=s.render_levels=1; t=o.modifiers.new('sol','SOLIDIFY'); t.thickness=.5; t.offset=-1; OBS.append(o)
    return f
# ── Studio ──
def studio(res=(900,1000),samples=40,size=1.,floor='#5a4636'):
    sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=True; sc.cycles.max_bounces=6; sc.render.resolution_x,sc.render.resolution_y=res; sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(.10,.12,.16,1); bg.inputs[1].default_value=1
    def area(at,to,s,e,c): l=bpy.data.lights.new('l','AREA'); l.size=s; l.energy=e; l.color=c; o=bpy.data.objects.new('l',l); sc.collection.objects.link(o); o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler()
    k=size; area((-260*k,-330*k,380*k),(0,0,90*k),150*k,1.9e6*k*k,(1,.93,.84)); area((330*k,-200*k,200*k),(0,0,90*k),220*k,4.2e5*k*k,(.75,.86,1)); area((200*k,280*k,330*k),(0,0,110*k),110*k,1.7e6*k*k,(1,.74,.5)); area((-260*k,240*k,240*k),(0,0,100*k),110*k,9e5*k*k,(.6,.8,1)); area((0,-420*k,120*k),(0,0,80*k),260*k,4.5e5*k*k,(1,.95,.9))
    m=bpy.data.materials.new('floor'); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(.10,.095,.10,1); b.inputs['Roughness'].default_value=.6
    bpy.ops.mesh.primitive_plane_add(size=6000); bpy.context.object.data.materials.append(m); bpy.ops.mesh.primitive_plane_add(size=6000,location=(0,900,0),rotation=(pi/2,0,0)); bpy.context.object.data.materials.append(m)
def snap(name,at,to,mm):
    c=bpy.data.cameras.new('c'); c.lens=mm; c.clip_end=1e5; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); o.location=at; o.rotation_euler=(Vector(to)-Vector(at)).to_track_quat('-Z','Y').to_euler(); sc.camera=o; sc.render.filepath=f'{OUT}{name}.png'; quiet(lambda:bpy.ops.render.render(write_still=True)); print(name,flush=True)

import cv2
def bloom(name,k=.5,thr=.70):
    """The glow the game adds around lights."""
    a=np.asarray(Image.open(f'{OUT}{name}.png').convert('RGB')).astype(np.float32)/255; m=a.max(2); w=(np.clip(m-thr,0,1)/(1-thr)*np.clip((m-a.min(2))*2.4,0,1))[...,None]; hot=(a-a.min(2)[...,None]*.7)*w; z=a.shape[0]/900; g=sum(cv2.GaussianBlur(hot,(0,0),s*z)*q for s,q in((3,.8),(9,.8),(26,.9))); a=1-(1-a)*(1-np.clip(g*k,0,1)); Image.fromarray((a.clip(0,1)*255).astype(np.uint8)).save(f'{OUT}{name}.png')
