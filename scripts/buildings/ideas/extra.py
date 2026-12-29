# Extra pictures for these previews only: signs, plum and blue boards, carpet, painted steel, polished stone
import json,os,sys,numpy as np,cv2,cairocffi as cairo
sys.path.insert(0,'/home/claude/real-lab/scripts/buildings'); from PIL import Image; import layers
N=1024; W=json.load(open('/home/claude/real-lab/scripts/buildings/out/layers.json')); n=max(w['layer'] for w in W.values())+1
def add(k,c,x,m=None,**e):
    global n; W[k]=dict(layer=n,**({'meters':m} if m else {}),**e); Image.fromarray(c).save(f'out/col-{n:02d}.webp',quality=90); Image.fromarray(x[...,:3].astype(np.uint8)).save(f'out/nrm-{n:02d}.webp',quality=90)
    if x[...,3].max()>9: Image.fromarray(x[...,3].astype(np.uint8)).convert('RGB').save(f'out/met-{n:02d}.webp')
    n+=1
for k,p,b in(('plum',(86,66,82.),.8),('blue',(112,132,150.),.55),('navy',(38,72,112.),.45)): c,x=layers.pair('weathered_brown_planks',N,0,1,(1,1,1)); add(k,layers.white(c,p,b),x,2.5)
c,x=layers.pair('cotton_jersey',N,0,1,(1,1,1)); l=c.astype(np.float32).mean(-1,keepdims=True); l=l/l.mean(); rg=np.random.default_rng(1)
for k,p,m in(('carpet',(40,74,118.),.7),('felt',(92,120,146.),.7),('quilt',(150,70,52.),.7),('olive',(104,104,70.),.7),('canvas',(188,170,132.),.7)): add(k,np.clip(l**1.6*np.array(p)*(1+.05*rg.normal(size=(N,N,1))),0,255).astype(np.uint8),x,m)
c,x=layers.pair('painted_metal_shutter',N,0,1,(1,1,1)); q=np.asarray(Image.open(layers.find('rusty_metal_04','diff')).convert('L').resize((N,N))).astype(np.float32)/255; chip=np.clip((q-.62)*7,0,1)[...,None]
flat=np.zeros((N,N,4),np.float32); flat[...,:2]=128; flat[...,2]=105+60*chip[...,0]; 
for k,p in(('steel',(108,130,146.)),('green',(64,104,88.)),('orange',(196,96,36.))): add(k,np.clip(np.array(p)*(.93+.14*cv2.GaussianBlur(q,(0,0),6)[...,None]/q.mean()*.5+.0)*(1-chip)+chip*np.array([96,66,48.]),0,255).astype(np.uint8),flat,1.4)
br=flat.copy(); br[...,2]=70+40*q; br[...,3]=230; add('brass',np.clip(np.array([214,166,86.])*(.8+.3*q[...,None]),0,255).astype(np.uint8),br,1.0)
# polished stone in big squares, white and gray-blue
g=np.zeros((N,N,3),np.float32); v=cv2.GaussianBlur(rg.normal(size=(N,N)).astype(np.float32),(0,0),9); v/=v.std(); vein=np.exp(-np.abs(v+.6*cv2.resize(rg.normal(size=(9,9)).astype(np.float32),(N,N),interpolation=cv2.INTER_CUBIC))*7)
for i in(0,1):
    for j in(0,1): s=512; a=np.array([214,212,204.]) if (i+j)%2 else np.array([70,88,106.]); g[i*s:i*s+s,j*s:j*s+s]=a*(1-.22*vein[i*s:i*s+s,j*s:j*s+s,None])
for i in(0,512): g[i:i+3]=60; g[:,i:i+3]=60
x=flat.copy(); x[...,2]=34; add('stone',np.clip(g,0,255).astype(np.uint8),x,2.0)
# ── signs ──
SA,SE,RY='DejaVu Sans','DejaVu Serif','Rye'; RED,INK,CR,BL,GO='#a8301f','#2a2420','#efe6d2','#24507a','#ffd27a'
S={}; s=cairo.ImageSurface(cairo.FORMAT_RGB24,2048,3072); c=cairo.Context(s); at=[0,0,0]
def col(h): c.set_source_rgb(*[int(h[i:i+2],16)/255 for i in(1,3,5)])
def sign(k,w,h,bg,*L,edge=None):
    if at[0]+w>2048: at[0]=0; at[1]+=at[2]+6; at[2]=0
    x,y=at[0],at[1]; at[0]+=w+6; at[2]=max(at[2],h); assert at[1]+h<=3072,k
    S[k]=[x/2048,y/3072,w/2048,h/3072]; col(bg); c.rectangle(x,y,w,h); c.fill()
    if edge: col(edge); c.set_line_width(5); c.rectangle(x+11,y+11,w-22,h-22); c.stroke()
    for t,dy,z,k2,f,b in L:
        c.select_font_face(f,0,b); c.set_font_size(z); e=c.text_extents(t); mx=w-(50 if edge else 20)
        if e[2]>mx: c.set_font_size(z*mx/e[2]); e=c.text_extents(t)
        col(k2); c.move_to(x+w/2-e[2]/2-e[0],y+dy); c.show_text(t); c.new_path()
sign('bunkname',1400,240,'#3f2c42',('BUNKHOUSE',140,124,'#e9d3a2',RY,0),('Sleep is a privilege',200,40,'#d8c39a',SE,0),edge='#b98f4e')
sign('officename',2040,250,BL,('CONSOLIDATED EVERYTHING',150,122,'#eaf6ff',SA,1),('REGIONAL OFFICE   ·   We’re here to be here',212,40,'#a8cbe4',SA,0),edge='#eaf6ff')
sign('rate',420,520,CR,('SLEEP',90,84,RED,RY,0),('1 hour ........ 8',170,38,INK,SE,0),('8 hours ..... 80',225,38,INK,SE,0),('Dreams ..... 5 ea.',280,38,INK,SE,0),('Snoring ..... free',335,38,INK,SE,0),('(to the snorer)',375,24,INK,SE,0),('Weekends: see Form 0',460,28,RED,SA,1),edge='#8a7448')
sign('lights',520,200,'#e8c23a',('LIGHTS OUT',80,66,INK,SA,1),('when the coin runs out',140,36,INK,SE,0)); sign('shift',520,200,CR,('BED 4 IS SHARED',70,48,RED,SA,1),('by three people. Take turns.',130,32,INK,SE,0))
sign('filed',900,150,BL,('YOU ARE FILED UNDER:  TIRED',95,54,'#eaf6ff',SA,1)); sign('local',440,560,'#d9c79a',('LOCAL 404',100,72,RED,RY,0),('BED IS NOT',220,60,INK,SA,1),('A BENEFIT.',290,60,INK,SA,1),('BED IS BED.',390,64,RED,SA,1),('Meeting tonight. Bring soup.',500,26,INK,SE,0))
sign('home',560,170,'#4a2a1e',('HOME, SORT OF',105,60,'#e8cf9c',RY,0))
for i in range(12): sign(f'n{i+1}',120,90,'#eaf0f2',(str(i+1),70,64,INK,SA,1))
for i in range(7): sign(f'w{i+1}',240,90,'#33201a',(f'WINDOW {i+1}',60,40,'#e2b05c',RY,0))
sign('closed',240,120,CR,('CLOSED',55,46,RED,SA,1),('for lunch since May',95,20,INK,SE,0)); sign('openw',240,120,'#2f6a48',('OPEN',62,54,'#f0f0e0',SA,1),('briefly',98,24,'#f0f0e0',SE,0)); sign('number',520,250,'#101418',('NOW SERVING',65,36,'#ff8a4a',SA,1),('0004',200,140,'#ff5a2a','DejaVu Sans Mono',1)); sign('take',300,220,'#a8301f',('TAKE',80,58,CR,SA,1),('A NUMBER',135,44,CR,SA,1),('Yours is 9,117',190,28,CR,SE,0))
sign('water',360,240,'#eaf6ff',('WATER',80,64,BL,SA,1),('10 credits to look',130,30,INK,SE,0),('20 to be seen looking',175,26,INK,SE,0)); sign('synergy',700,300,BL,('TOGETHER WE ARE',90,48,'#a8cbe4',SA,0),('REPLACEABLE',185,88,'#eaf6ff',SA,1),('ConEv · Morale Department',250,28,'#a8cbe4',SA,0)); sign('forms',500,120,CR,('FORMS ABOUT FORMS',72,40,INK,SA,1))
sign('manager',760,150,'#1c1c22',('REGIONAL MANAGER',66,52,GO,RY,0),('By appointment. There are no appointments.',116,24,'#d8cfae',SE,0)); sign('portrait',420,560,'#2a3a4a',('',0,10,INK,SA,1)); sign('graph',560,380,'#f4f2ea',('MORALE',50,36,INK,SA,1)); sign('screen',300,220,'#0c2a20',('PLEASE HOLD',90,34,'#7dffb0','DejaVu Sans Mono',1),('hour 6',150,28,'#7dffb0','DejaVu Sans Mono',0)); sign('paper',160,210,'#f6f2e6',('FORM 1',40,26,INK,SA,1)); sign('wait',620,130,CR,('PLEASE WAIT HERE. AND THERE.',78,34,INK,SA,1))
def R(k): x,y,w,h=S[k]; return [x*2048,y*3072,w*2048,h*3072]
x,y,w,h=R('paper'); col('#8a8478'); [c.rectangle(x+16,y+60+i*17,128-(i%3)*24,3) for i in range(8)]; c.fill()
x,y,w,h=R('graph'); col('#b8b4a8'); [c.rectangle(x+50,y+80+i*50,w-90,2) for i in range(6)]; c.fill(); col(RED); c.set_line_width(9); c.move_to(x+60,y+120); [c.line_to(x+60+i*70,y+q) for i,q in enumerate((120,170,160,230,250,300,330))]; c.stroke()
x,y,w,h=R('portrait'); col('#d8c9a0'); c.rectangle(x,y,w,h); c.fill(); col('#33475c'); c.rectangle(x+24,y+24,w-48,h-48); c.fill(); col('#aebac4'); c.rectangle(x+130,y+110,160,150); c.fill(); col('#1c2a36'); c.move_to(x+60,y+536); c.line_to(x+110,y+300); c.line_to(x+310,y+300); c.line_to(x+360,y+536); c.fill(); col('#ff5a2a'); [c.rectangle(x+q,y+160,34,14) for q in(160,226)]; c.fill(); col('#6a7a88'); c.rectangle(x+165,y+215,90,16); c.fill(); col(CR); c.move_to(x+170,y+300); c.line_to(x+250,y+300); c.line_to(x+210,y+400); c.fill(); col(RED); c.move_to(x+198,y+300); c.line_to(x+222,y+300); c.line_to(x+230,y+410); c.line_to(x+210,y+440); c.line_to(x+190,y+410); c.fill()
a=np.frombuffer(bytes(s.get_data()),np.uint8).reshape(3072,2048,4)[:,:,2::-1]; x=flat.copy(); x[...,2]=165; add('sign4',np.ascontiguousarray(a),x,cells=S); json.dump(W,open('out/layers.json','w')); print(n,'layers'); Image.fromarray(a).resize((1024,1536),3).save('/tmp/t/signs4.png')
