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
# Added for the clinic. New ones always go at the end: buildings remember their layers by number
TILES2=dict(white=('weathered_brown_planks',2.5,0,1,(1,1,1)),redpeel=('wood_peeling_paint_weathered',1.0,0,1.15,(1,1,1)),tiles=('long_white_tiles',1.6,0,.92,(.98,1,.98)),lino=('floor_tiles_08',2.4,0,.88,(.86,.95,.92)),mint=('blue_plaster_weathered',2.4,0,.9,(1,1,.96)),cloth=('cotton_jersey',.7,0,1,(1,1,1)),curtain=('crepe_georgette',.8,0,.72,(.9,1,.95)))
PROPS2=dict(old_bed_frame=512,lambert1=512,metal_office_desk=512,tool_cart=512,painted_wooden_cabinet=512,portable_welding_cart=512,vintage_crutches_01=256,medical_box=256,old_gas_mask=256,metal_toolbox=256,Drill_01=256,handsaw_wood=256,wooden_hammer_01=256,plunger=256,vintage_microscope=256,wall_clock=256,desk_lamp_arm_01=256,
 clipboard=256,bleach_bottle=256,drain_cleaner=256,plastic_monobloc_chair_01=256,television_02=256,hand_truck=512,korean_fire_extinguisher_01_body=256,BarberShopChair_01=256,chemistry_set=256)
# Added for the Company Store
TILES3=dict(teal=('weathered_brown_planks',2.5,0,1,(1,1,1)),checks=('checkered_pavement_tiles',2.2,0,1.15,(1.05,1,.93)),cream=('distressed_painted_planks',2.0,0,1.22,(1.2,1.03,.93)),shutter=('painted_metal_shutter',1.2,1,.8,(1,1,.96)))
PROPS3=dict(worn_metal_rack=512,wooden_bookshelf_worn=512,standing_chalkboard_01=512,wooden_crate_02=512,vintage_suitcase_01=512,cardboard_box_01=512,suit=512,painted_wooden_table=512,
 lubricant_spray=256,all_purpose_cleaner=256,multi_cleaner_5_litre=256,leather_cleaner_can=256,cleaner_tin_01=256,oil_tin=256,spray_paint_bottles=256,cement_bag=256,wooden_axe=256,wooden_axe_02=256,hatchet=256,picke_dirty_01=256,sledgehammer_01=256,rusted_spade_01=256,wooden_broom=256,fishermans_hat=256,
 rubber_boots=256,pot_enamel_01=256,vintage_oil_lamp=256,alarm_clock_01=256,rubber_duck_toy=256,food_apple_01=256,bananas=256,wicker_basket_01=256,watering_can_metal_01=256,Megaphone_01=256,wooden_ladder=256,vintage_electric_kettle=256,plastic_jerrycan=256,metal_tool_chest=256,binoculars=256,modified_thermos=256)
# Added for the bunkhouse and the regional office
TILES4=dict(plum=('weathered_brown_planks',2.5,0,1,(1,1,1)),blue=('weathered_brown_planks',2.5,0,1,(1,1,1)),navy=('weathered_brown_planks',2.5,0,1,(1,1,1)),carpet=('cotton_jersey',.7,0,1,(1,1,1)),felt=('cotton_jersey',.7,0,1,(1,1,1)),quilt=('cotton_jersey',.7,0,1,(1,1,1)),olive=('cotton_jersey',.7,0,1,(1,1,1)),steel=('painted_metal_shutter',1.4,0,1,(1,1,1)),brass=('painted_metal_shutter',1.0,1,1,(1,1,1)))
PAINT4=dict(plum=((86,66,82.),.8),blue=((112,132,150.),.55),navy=((38,72,112.),.45),carpet=(40,74,118.),felt=(92,120,146.),quilt=(150,70,52.),olive=(104,104,70.),steel=(108,130,146.),brass=(214,166,86.))
def dyed(k):
    """Cloth in another color, painted steel, brass."""
    p=np.array(PAINT4[k]); rg=np.random.default_rng(1)
    if k in('carpet','felt','quilt','olive'): c,x=pair('cotton_jersey',N,0); l=c.astype(np.float32).mean(-1,keepdims=True); l=l/l.mean(); return np.clip(l**1.6*p*(1+.05*rg.normal(size=(N,N,1))),0,255).astype(np.uint8),x
    q=np.asarray(Image.open(find('rusty_metal_04','diff')).convert('L').resize((N,N))).astype(np.float32)/255; soft=cv2.GaussianBlur(q,(0,0),6)[...,None]/q.mean(); x=np.zeros((N,N,4),np.float32); x[...,:2]=128
    if k=='brass': x[...,2]=70+40*q; x[...,3]=230; c=p*(.8+.3*q[...,None])
    else: chip=np.clip((q-.62)*7,0,1)[...,None]; x[...,2]=105+60*chip[...,0]; c=p*(.93+.07*soft)*(1-chip)+chip*np.array([96,66,48.])
    return np.clip(c,0,255).astype(np.uint8),np.clip(x,0,255).astype(np.uint8)
def white(c,paint=(206,200,186.),bare_=1):
    """Old boards, painted white a long time ago."""
    f=c.astype(np.float32); g=f.mean(-1,keepdims=True); l=g/g.mean(); r=(f[...,0:1]-f[...,2:3])/g; bare=np.clip((r-.42)*4.5,0,1)*.75+np.clip((.72-l)*3,0,1)*.5; bare=np.clip(bare,0,1)*bare_; return np.clip(np.array(paint)*np.clip(.55+.45*l,.3,1.15)*(1-bare)+f*.95*bare,0,255).astype(np.uint8)
ALIAS=dict(lambert1='wheelchair_01',bleach_bottle='bleach_bottle_01',korean_fire_extinguisher_01_body='korean_fire_extinguisher_01_body',standing_chalkboard_01='standing_chalkboard_01_frame',garden_gnome_01='garden_gnome',Barrel_01='Barrel_01_explosive',brass_goblets_01='brass_goblet_01')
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
    if name=='suit':
        import suit_src as q; return q.pair(s)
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
    def fill(PROPS):
     todo=sorted(PROPS.items(),key=lambda q:-q[1])
     slots=[]
     for n,s in todo:
         if not slots:
             i=len(L); L.append((np.zeros((N,N,3),np.uint8),np.dstack([np.full((N,N,3),128,np.uint8),np.zeros((N,N),np.uint8)]))); slots=[(i,x_,y_,512) for y_ in(0,512) for x_ in(0,512)]
         i,px,py,q=slots.pop(0)
         if s<q: slots=[(i,px+a,py+b,256) for b in(0,256) for a in(0,256)][1:]+slots
         c,x=pair(n,s); L[i][0][py:py+s,px:px+s]=c; L[i][1][py:py+s,px:px+s]=x; where[n]=dict(layer=i,box=[px/N,py/N,s/N])
    fill(PROPS)
    for k,(n,m,me,g,t) in TILES2.items():
        c,x=pair(n,N,me,g,t)
        if k=='white': c=white(c)
        if k=='redpeel': f=c.astype(np.float32); blue=np.clip((f[...,2]-f[...,0]+12)/30,0,1)[...,None]; l=f.mean(-1,keepdims=True); c=np.clip(f*(1-blue)*1.05+blue*np.array([1.95,.42,.34])*l*1.25,0,255).astype(np.uint8)
        if k=='cloth': l=c.astype(np.float32).mean(-1,keepdims=True); c=np.clip(l/l.mean()*np.array([205,206,200.]),0,255).astype(np.uint8)
        where[k]=dict(layer=len(L),meters=m); L.append((c,x))
    c,cells=signs.clinic(N); x=np.zeros((N,N,4),np.uint8); x[...,:2]=128; x[...,2]=170; where['sign2']=dict(layer=len(L),cells=cells); L.append((c,x))
    fill(PROPS2); 
    for k,(n,m,me,g,t) in TILES3.items():
        c,x=pair(n,N,me,g,t)
        if k=='teal': c=white(c,(56,102,98.),.8)
        where[k]=dict(layer=len(L),meters=m); L.append((c,x))
    c,cells=signs.store(N); x=np.zeros((N,N,4),np.uint8); x[...,:2]=128; x[...,2]=165; where['sign3']=dict(layer=len(L),cells=cells); L.append((c,x))
    fill(PROPS3)
    for k,(n,m,me,g,t) in TILES4.items():
        if k in('plum','blue','navy'): c,x=pair(n,N,me,g,t); c=white(c,*PAINT4[k])
        else: c,x=dyed(k)
        where[k]=dict(layer=len(L),meters=m); L.append((c,x))
    for k,f in(('sign4',signs.bunkhouse),('sign5',signs.office)): c,cells=f(N); x=np.zeros((N,N,4),np.uint8); x[...,:2]=128; x[...,2]=165; where[k]=dict(layer=len(L),cells=cells); L.append((c,x))
    small={w['layer'] for w in where.values() if 'box' in w}|{w['layer'] for k,w in where.items() if k.startswith('sign')}; assert len(L)<=64  # pack.py and built.ts count that far
    for f in glob.glob('out/col-*')+glob.glob('out/n*-*.webp')+glob.glob('out/met-*'): os.remove(f)
    tot=0
    for i,(c,x) in enumerate(L):
        for k,a in(('col',c),('nrm',x[...,:3]),('met',x[...,3])):
            if k=='met' and a.max()<9: continue
            if k=='nrm' and i in small: a=np.asarray(Image.fromarray(a).resize((N//2,N//2),Image.BOX))
            if k=='met': a=np.asarray(Image.fromarray(a).resize((N//2,N//2)))
            p=f'out/{k}-{i:02d}.webp'; Image.fromarray(a).convert('RGB').save(p,quality=dict(col=82,nrm=76,met=60)[k],method=5); tot+=os.path.getsize(p)
    json.dump(where,open('out/layers.json','w')); print(len(L),'layers',tot//1024,'KB')
