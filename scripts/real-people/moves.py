# RECORDED MOVEMENT from the Microsoft Rocketbox library (MIT) -> src/assets/real/moves.bin (+ moves.json)
# Every bone's turn inside its parent, 20 or 30 times a second. Usage: python3 moves.py
import bpy,os,json,subprocess,gzip,numpy as np
from mathutils import Matrix,Quaternion
from cast import REPO
SRC=os.environ.get('ROCKETBOX','/home/claude/humans/src')+'/moves/'; os.makedirs(SRC,exist_ok=True); HERE=os.path.dirname(os.path.abspath(__file__)); OUT=HERE+'/../../src/assets/real/'
G='Assets/Animations/all_animations_max_motextr_'
M='static:idle_neutral_01 idle_neutral_02 idle_neutral_05 idle_look_around_01 idle_waiting_01 idle_scratch_head_01 idle_touch_face_01 gestic_talk_neutral_01 gestic_talk_neutral_02 gestic_talk_relaxed_01 gestic_talk_excited_01 gestic_listen_neutral_01 gestic_listen_neutral_02 gestic_listen_accept_01 gestic_listen_deny_01 gestic_laugh_low gestic_shrug_01 gestic_thoughtful_01 cell_phone_textmessage dancing_silly sit_chair_idle_neutral_01 sit_chair_idle_look_around crouch_idle crouch_gestic cheer_01 cheer_02 claphands_01 take_picture idle_nervous_01 listen_door|xy:walk_neutral walk_slow_01 walk_fast_01 run_slow_01 run_neutral run_fast_01|xyz:gestic_talk_angry_01 turn_left_90 turn_right_90'
F='static:idle_neutral_01 idle_neutral_02 idle_look_around_01 idle_waiting_01 idle_touch_hair_01 gestic_talk_neutral_01 gestic_talk_neutral_02 gestic_talk_relaxed_01 gestic_listen_neutral_01 gestic_listen_neutral_02 cell_phone_textmessage crouch_idle cheer_01 cheer_02 claphands_01 take_picture idle_nervous_01|xy:walk_neutral run_fast_01'
tree=subprocess.run(['git','-C','/home/claude/humans/Microsoft-Rocketbox','ls-tree','-r','--name-only','HEAD','Assets/Animations'],capture_output=True,text=True).stdout.split('\n')
jobs=[(s+'_'+n) for s,l in(('m',M),('f',F)) for g in l.split('|') for n in g.split(':')[1].split()]
clips=[];blob=b'';names=None
for j in jobs:
    p=[t for t in tree if t.endswith('/'+j+'.max.fbx')]
    if not p: print('missing',j); continue
    f=SRC+j+'.fbx'
    if not os.path.exists(f): subprocess.run(['curl','-s','-f','-L','-o',f,REPO+p[0]],check=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); nul=os.open(os.devnull,1); old=os.dup(1); os.dup2(nul,1)
    try: bpy.ops.import_scene.fbx(filepath=f)
    finally: os.dup2(old,1); os.close(nul); os.close(old)
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; sc=bpy.context.scene; acts=[a for a in bpy.data.actions]; a0,a1=min(a.frame_range[0] for a in acts),max(a.frame_range[1] for a in acts); fps=sc.render.fps/sc.render.fps_base
    want=30 if any(k in j for k in('walk','run','turn')) else 15; sec=(a1-a0)/fps; n=max(2,int(round(sec*want))+1)
    B=[b.name for b in arm.data.bones if not any(k in b.name for k in('Eye','Jaw','Lip','Tongue','Mouth','Masseter','Caninus','Cheek','brow','Nose','Nub'))]
    if names is None: names=B; print(len(B),B[:6],fps)
    if set(B)!=set(names): print(j,'other bones',set(B)^set(names))
    Q=np.zeros((n,len(names),4)); P=np.zeros((n,3)); lead=np.zeros(n)
    for i in range(n):
        fr=a0+(a1-a0)*i/(n-1); sc.frame_set(int(fr),subframe=fr-int(fr)); pb=arm.pose.bones; W=arm.matrix_world
        for k,b in enumerate(names):
            if b not in pb: Q[i,k]=(0,0,0,1); continue
            x=pb[b]; m=(x.parent.matrix.inverted()@x.matrix) if x.parent else (Matrix.Rotation(-np.pi/2,4,'X')@W@x.matrix)   # the first one as seen from the floor, y up
            q=m.to_quaternion().normalized(); Q[i,k]=(q.x,q.y,q.z,q.w)
            if not x.parent: P[i]=m.to_translation()
        lead[i]=-((W@pb['Bip01 L Foot'].matrix).to_translation().y-(W@pb['Bip01 R Foot'].matrix).to_translation().y)   # left foot in front
    for i in range(1,n): s=np.sign((Q[i]*Q[i-1]).sum(1)); s[s==0]=1; Q[i]*=s[:,None]
    way=(P[-1]-P[0])/sec; gap=np.degrees(2*np.arccos(np.clip(np.abs((Q[0]*Q[-1]).sum(1)),0,1))).max()
    clips.append(dict(name=j,frames=n,fps=round((n-1)/sec,4),speed=round(float(np.hypot(way[0],way[2])),3),gap=round(float(gap),1),lead=round(float(np.angle((lead[:-1]*np.exp(-2j*np.pi*np.arange(n-1)/(n-1))).sum()*-1)/(2*np.pi)%1),3)))
    t=np.linspace(0,1,n)[:,None]; P2=P.copy(); P2[:,[0,2]]-=P[0][[0,2]]+t*(P[-1]-P[0])[[0,2]]
    print(j,'sec',round(sec,2),'speed',clips[-1]['speed'],'gap',clips[-1]['gap'],'hip',P[:,1].min().round(3),P[:,1].max().round(3),'way',way.round(2))
    blob+=np.round(P2*2000).astype(np.int16).tobytes()+(b'\0\0' if n%2 else b'')+np.round(Q*32767).astype(np.int16).tobytes()
z=gzip.compress(blob,9,mtime=0); open(OUT+'moves.bin','wb').write(z); json.dump(dict(bones=names,clips=clips),open(OUT+'moves.json','w')); print(len(z)//1024,'KB')
