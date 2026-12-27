# LAYERS: every surface and every object's picture, cut into 1024x1024 layers that one material can use together.
# -> out/col-NN.webp (color), out/nrm-NN.webp (normal x, normal y, roughness), out/met-NN.webp (metal, where there is any), out/layers.json (where everything is).
# Usage: python3 layers.py     Needs the Poly Haven files (CC0) in $POLYHAVEN/<any folder>/<name>/1k/, and signs.py
import os,sys,glob,json; import numpy as np,cv2
from PIL import Image
PH=os.environ.get('POLYHAVEN','/home/claude/ph'); N=1024
# name: (Poly Haven name, meters one picture covers, metal, brightness, tint)
TILES=dict(siding=('weathered_brown_planks',2.5,0,1.05,(1.06,.96,.90)),worn=('worn_planks',1.9,0,.95,(1,1,1)),panel=('wood_cabinet_worn_long',1.5,0,.80,(1,1,1)),wall=('wood_planks_dirt',2.0,0,.85,(1,.94,.86)),
 floor=('old_wooden_floor_02',2.2,0,1.0,(1,.95,.88)),ceil=('weathered_planks',2.0,0,.95,(1.05,.95,.85)),beam=('rough_wood',1.3,0,.62,(1.12,.94,.76)),porch=('plank_flooring_03',2.0,0,.78,(1.04,.95,.85)),
 top=('wood_table_worn',1.4,0,.9,(1,1,1)),roof=('worn_corrugated_iron',1.8,1,.72,(1.1,.92,.78)),rust=('rust_coarse_01',1.1,1,.95,(1,1,1)),peel=('wood_peeling_paint_weathered',1.0,0,1.05,(1,1,1)))
# object materials: size of its picture
PROPS=dict(metal_stool_01=512,round_wooden_table_01=512,painted_wooden_chair_01=512,painted_wooden_chair_02=512,wine_barrel_01=512,CashRegister_01=512,Television_01=512,boombox=512,bull_head=512,ornate_mirror_01=512,
 fancy_picture_frame_01=256,fancy_picture_frame_01_canvas=256,fancy_picture_frame_02=256,fancy_picture_frame_02_canvas=256,dartboard=256,hanging_industrial_lamp=512,Lantern_01_brass=256,barrel_stove=512,vintage_spacecraft_instrument=512,vintage_radio_transceiver=512,
 garden_gnome_01=512,WetFloorSign_01=256,jug_01=256,wooden_crate_01=512,metal_jerrycan_green=256,propane_tank=256,exterior_aircon_unit_rusted_01=512,security_camera_01=256,painted_wooden_bench=512,Rockingchair_01=512,industrial_wall_lamp=256,
 ceiling_fan=256,wooden_bucket_01=256,can_rusted=256,wooden_barrels_01_barrel01=512,Barrel_01=512,mantel_clock_01=256,metal_trash_can_rust=512,utility_box_01=512,Ukulele_01=256,chess_set_board=256,chess_set_pieces_black=256,chess_set_pieces_white=256,brass_goblets_01=256,long_life_food=256,plastic_crate_02=256)
ALIAS=dict(garden_gnome_01='garden_gnome',Barrel_01='Barrel_01_explosive',brass_goblets_01='brass_goblet_01')
def find(name,kind):
    """Pictures are named after the material, or nearly."""
    name=ALIAS.get(name,name)
    for n in(name,):
        f=[x for x in glob.glob(f'{PH}/*/*/1k/textures/*')+glob.glob(f'{PH}/*/*/1k/*.jpg') if os.path.basename(x).lower() in(f'{n}_{kind}_1k.jpg'.lower(),f'{n}_{kind}_1k.png'.lower())]
        if f: return f[0]
    return None
def load(p,s):
    a=np.asarray(Image.open(p).convert('RGB')); return a if a.shape[0]==s else cv2.resize(a,(s,s),interpolation=cv2.INTER_AREA)
def pair(name,s,metal=None,gain=1,tint=(1,1,1)):
    c=load(find(name,'diff') or find(name,'col'),s).astype(np.float32); arm=find(name,'arm'); nor=find(name,'nor_gl')
    if arm: q=load(arm,s); ao,ro,me=q[...,0]/255.,q[...,1],q[...,2]
    else:
        r=find(name,'rough'); m=find(name,'metal') or find(name,'metalness'); ao=np.ones((s,s)); ro=load(r,s)[...,0] if r else np.full((s,s),160); me=load(m,s)[...,0] if m else np.zeros((s,s)); 
        if not r: print('  no roughness:',name)
    n=load(nor,s) if nor else np.full((s,s,3),128,np.uint8)
    c=c*(.45+.55*ao[...,None])*np.array(tint)*gain; me=me if metal is None else np.where(me>8,me,0) if metal else np.zeros((s,s))
    return np.clip(c,0,255).astype(np.uint8),np.dstack([n[...,0],n[...,1],np.clip(ro,12,255),me]).astype(np.uint8)
if __name__=='__main__':
    import signs
    L=[];where={}; CALM=dict(wall=.5,peel=.15)  # some scans are too lively for a whole wall
    for k,(n,m,me,g,t) in TILES.items():
        c,x=pair(n,N,me,g,t); f=c.astype(np.float32); far=cv2.GaussianBlur(np.tile(f,(3,3,1)),(0,0),70)[N:2*N,N:2*N]; mean=f.mean((0,1)); c=np.clip(f+(mean-far)*CALM.get(k,.25)*1.0+(mean-f)*CALM.get(k,0)*.45,0,255).astype(np.uint8); where[k]=dict(layer=len(L),meters=m); L.append((c,x))
    c,cells=signs.draw(N); x=np.zeros((N,N,4),np.uint8); x[...,:2]=128; x[...,2]=190; where['sign']=dict(layer=len(L),cells=cells); L.append((c,x))
    todo=sorted(PROPS.items(),key=lambda q:-q[1]); cur=None; pos=(0,0)
    slots=[]
    for n,s in todo:
        if not slots:
            i=len(L); L.append((np.zeros((N,N,3),np.uint8),np.dstack([np.full((N,N,3),128,np.uint8),np.zeros((N,N),np.uint8)]))); slots=[(i,x_,y_,512) for y_ in(0,512) for x_ in(0,512)]
        i,px,py,q=slots.pop(0)
        if s<q: slots=[(i,px+a,py+b,256) for b in(0,256) for a in(0,256)][1:]+slots
        c,x=pair(n,s); L[i][0][py:py+s,px:px+s]=c; L[i][1][py:py+s,px:px+s]=x; where[n]=dict(layer=i,box=[px/N,py/N,s/N])
    for f in glob.glob('out/col-*')+glob.glob('out/n*-*.webp')+glob.glob('out/met-*'): os.remove(f)
    tot=0
    for i,(c,x) in enumerate(L):
        for k,a in(('col',c),('nrm',x[...,:3]),('met',x[...,3])):
            if k=='met' and a.max()<9: continue
            if k=='met': a=np.asarray(Image.fromarray(a).resize((N//2,N//2)))
            p=f'out/{k}-{i:02d}.webp'; Image.fromarray(a).convert('RGB').save(p,quality=dict(col=82,nrm=76,met=60)[k],method=5); tot+=os.path.getsize(p)
    json.dump(where,open('out/layers.json','w')); print(len(L),'layers',tot//1024,'KB')
