# PEOPLE from the Microsoft Rocketbox library (MIT) -> src/assets/real/<who>.glb and pictures.
# Usage: python3 build.py hero doc ...   (sources in $ROCKETBOX/<avatar>/, see cast.py)
import sys,os,glob,json,bpy,numpy as np,cv2
from cast import CAST
SRC=os.environ.get('ROCKETBOX','/home/claude/humans/src'); OUT=os.path.dirname(os.path.abspath(__file__))+'/../../src/assets/real/'; os.makedirs(OUT,exist_ok=True)
# The muscles the game uses, out of the 175 in the file
KEEP='''AK_01_BrowDownLeft AK_02_BrowDownRight AK_03_BrowInnerUp AK_04_BrowOuterUpLeft AK_05_BrowOuterUpRight AK_07_CheekSquintLeft AK_08_CheekSquintRight AK_09_EyeBlinkLeft AK_10_EyeBlinkRight
AK_19_EyeSquintLeft AK_20_EyeSquintRight AK_21_EyeWideLeft AK_22_EyeWideRight AK_25_JawOpen AK_30_MouthFrownLeft AK_31_MouthFrownRight AK_32_MouthFunnel AK_33_MouthLeft AK_36_MouthPressLeft AK_37_MouthPressRight
AK_38_MouthPucker AK_39_MouthRight AK_42_MouthShrugLower AK_44_MouthSmileLeft AK_45_MouthSmileRight AK_46_MouthStretchLeft AK_47_MouthStretchRight AK_48_MouthUpperUpLeft AK_49_MouthUpperUpRight AK_50_NoseSneerLeft AK_51_NoseSneerRight AA_VI_02_FF AU_12_L_LipCornerPuller AU_12_R_LipCornerPuller'''.split()
def read(p):
    from PIL import Image
    a=np.asarray(Image.open(p)); return cv2.cvtColor(a,cv2.COLOR_RGBA2BGRA if a.ndim==3 and a.shape[2]==4 else cv2.COLOR_RGB2BGR if a.ndim==3 else cv2.COLOR_GRAY2BGR)
def save(im,name,size,q): cv2.imwrite(OUT+name+'.webp',im if im.shape[0]==size else cv2.resize(im,(size,size),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,q])
BACK='COURIER'
def rough(sp,kind):
    a,b=dict(head=(.64,.42),body=(.92,.55)).get(kind,(.6,.45)); return np.clip((a-b*(sp/255.)**.8)*255,30,255).astype(np.uint8)
def uniform(im):
    """The hero's rescue jacket becomes the courier's: blue to off-white, white stripes to orange, badges gone soft."""
    f=im[:,:,:3].astype(np.float32)/255; b,g,r=f[...,0],f[...,1],f[...,2]; hi=f.max(2); lo=f.min(2); sat=(hi-lo)/np.maximum(hi,1e-3)
    blue=np.clip((b-np.maximum(r,g*.93)-.05)/.13,0,1)*np.clip((sat-.35)/.2,0,1); white=np.clip((lo-.52)/.14,0,1)*(1-blue)
    k=np.clip(b/.80,0,1.15)[...,None]; cloth=np.array([.80,.83,.84],np.float32)*(k**.72); orange=np.array([.10,.40,.88],np.float32)*(lo[...,None]/.9)
    n=f.shape[0]; hands=np.zeros((n,n),bool); hands[int(n*.835):]=True; hands[:,int(n*.31):int(n*.69)]=False; blue[hands]=0; white[hands]=0
    out=f*(1-blue[...,None])+cloth*blue[...,None]; out=out*(1-white[...,None])+orange*white[...,None]
    # The back says who he works for, the badges lose their star
    from PIL import Image,ImageDraw,ImageFont
    px=lambda *v:[int(x/1100*n) for x in v]; x0,y0,x1,y1=px(434,310,660,368); im=Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8)[:,:,::-1]); w,h=x1-x0,y1-y0
    t=Image.new('RGB',(w,h),(222,96,24)); d=ImageDraw.Draw(t); d.text((w//2,h//2),BACK,font=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Black.otf',int(h*.62)),fill=(28,30,36),anchor='mm'); im.paste(t.rotate(180),(x0,y0))
    d=ImageDraw.Draw(im)
    for cx,cy in((631,567),(939,597)):
        a,b,r=px(cx,cy,25); d.rounded_rectangle((a-r,b-int(r*1.15),a+r,b+int(r*1.15)),r//4,fill=(30,34,42),outline=(222,96,24),width=max(2,r//8)); q=int(r*.5); d.rectangle((a-q,b-q,a+q,b+q),fill=(214,206,190)); d.rectangle((a-q//4,b-q,a+q//4,b+q),fill=(222,96,24)); d.rectangle((a-q,b-q//4,a+q,b+q//4),fill=(222,96,24))
    out=np.asarray(im)[:,:,::-1].astype(np.float32)/255; return (np.clip(out,0,1)*255).astype(np.uint8)
def build(who):
    av=CAST[who]; d=f'{SRC}/{av}/'; bpy.ops.wm.read_factory_settings(use_empty=True); devnull=os.open(os.devnull,1); old=os.dup(1); os.dup2(devnull,1)
    try: bpy.ops.import_scene.fbx(filepath=glob.glob(d+'*_facial.fbx')[0])
    finally: os.dup2(old,1)
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; meshes=[o for o in bpy.data.objects if o.type=='MESH']; me_=max(meshes,key=lambda o:len(o.data.vertices))
    for o in meshes:
        if o is not me_: bpy.data.objects.remove(o)
    ob=me_; arm.animation_data_clear(); bpy.context.view_layer.objects.active=ob
    keys=ob.data.shape_keys.key_blocks; missing=[k for k in KEEP if k not in keys]
    for k in list(keys):
        if k.name!='Basis' and k.name not in KEEP: ob.shape_key_remove(k)
    # Meters, feet on the floor, no turned objects
    for o in (arm,ob):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    M=ob.matrix_world.copy(); A=arm.matrix_world.copy(); ob.parent=None; ob.matrix_world=M
    for o in (arm,ob): o.select_set(True)
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    V=np.empty(len(ob.data.vertices)*3); ob.data.vertices.foreach_get('co',V); V=V.reshape(-1,3); print(who,av,'height',round(V[:,2].max()-V[:,2].min(),3),'floor',round(V[:,2].min(),3),'missing',missing)
    # Eyes get their own material: they're wet
    vg={g.index:g.name for g in ob.vertex_groups}; eye=np.array([any(vg[g.group] in('Bip01 REye','Bip01 LEye') and g.weight>.6 for g in v.groups) for v in ob.data.vertices])
    em=bpy.data.materials.new('eyes'); ob.data.materials.append(em); ei=len(ob.data.materials)-1; n=0
    for p in ob.data.polygons:
        p.use_smooth=True
        if all(eye[v] for v in p.vertices): p.material_index=ei; n+=1
    print('  eyes',n,'faces',len(ob.data.polygons),[m.name for m in ob.data.materials])
    if who.startswith('sleeper'):   # nobody sleeps in a helmet
        import bmesh; bm=bmesh.new(); bm.from_mesh(ob.data); off={i for i,m in enumerate(ob.data.materials) if m and any(k in m.name.lower() for k in('helmet','tools'))}; bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index in off],context='FACES'); bm.to_mesh(ob.data); bm.free()
        for m in [ob.data.materials[i] for i in sorted(off)]: m.name='gone'
    parts=[]; pics={os.path.basename(p)[:-4].lower():p for p in glob.glob(d+'*.tga')}
    for m in list(ob.data.materials):
        if m.name.startswith(('eyes','gone')): continue
        base=m.name.lower(); base=base.split('.')[0]; kind='_'.join(base.split('_')[1:]) or base
        c=[k for k in pics if k.startswith(base) and '_color' in k] or [k for k in pics if base.split('_')[-1] in k and '_color' in k]
        if not c: print('  no picture for',m.name,list(pics)); continue
        c=c[0]; stem=c.split('_color')[0]; im=read(pics[c]); part=dict(name=kind,alpha=bool(im.shape[2]==4 and im[:,:,3].min()<250)); big=2048 if (kind=='head' or who=='hero') else 1024
        if who=='hero' and kind=='body': im=uniform(im)
        small=1024 if 'opacity' in kind or kind in('head','body') else 512
        save(im,f'{who}-{kind}-col',big if kind in('head','body') else small,86 if kind=='head' else 82)
        q=[k for k in pics if k==stem.replace('_opacity','')+'_normal' or k==stem+'_normal']; part['normal']=bool(q)
        if q: save(read(pics[q[0]])[:,:,:3],f'{who}-{kind}-nrm',small,84)
        s=[k for k in pics if k==stem.replace('_opacity','')+'_specular' or k==stem+'_specular']; part['shine']=bool(s)
        if s: sp=read(pics[s[0]])[:,:,:3].max(2); save(cv2.merge([sp*0,rough(sp,kind),sp*0]),f'{who}-{kind}-spc',512,84)
        m.name=kind; parts.append(part)
    for m in ob.data.materials: m.use_nodes=False
    for a in list(ob.data.color_attributes): ob.data.color_attributes.remove(a)   # masks for another program: here they'd paint lids and lips black
    ob['parts']=json.dumps(parts); ob.name=who; ob.parent=arm; mod=[x for x in ob.modifiers if x.type=='ARMATURE']; (mod[0] if mod else ob.modifiers.new('a','ARMATURE')).object=arm
    bpy.ops.export_scene.gltf(filepath=OUT+who+'.raw.glb',export_format='GLB',export_yup=True,export_animations=False,export_morph=True,export_morph_normal=False,export_try_sparse_sk=False,export_extras=True,export_image_format='NONE',export_all_influences=False,export_def_bones=False,export_rest_position_armature=True)
    json.dump(parts,open(OUT+who+'.json','w'))
if __name__=='__main__':
    for w in sys.argv[1:]: build(w)
