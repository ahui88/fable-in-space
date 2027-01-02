# LAYERS: every surface of Head Office, the happy campus. Usage: PLACE=$PWD python3 layers.py   (helpers: ../casino/make.py)
import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); os.environ.setdefault('PLACE',HERE); sys.path.insert(0,HERE+'/../casino')
from make import *
PINK,TEAL,SUN,MINT=(255,111,175),(70,194,184),(255,214,92),(176,228,206)
# ── the floor: poured resin with big soft dots. One picture = 7 x 7 m ──
def resin():
    S=2; im=Image.new('RGB',(N*S,N*S),(233,239,239)); d=ImageDraw.Draw(im); q=N*S/7; g=np.random.default_rng(4); got=[]
    for r,n in((.95,5),(.62,8),(.36,14),(.18,22)):
        for _ in range(900):
            if sum(1 for a in got if a[2]==r)>=n: break
            x,y=g.random(2)*7
            if all(min(abs(x-a),7-abs(x-a))**2+min(abs(y-b),7-abs(y-b))**2>(r+c+.14)**2 for a,b,c in got): got.append((x,y,r))
    for i,(x,y,r) in enumerate(got):
        col=((244,176,208),(160,218,212),(250,226,150),(255,255,255),(196,212,240))[i%5]
        for a in(-7,0,7):
            for b in(-7,0,7): d.ellipse(((x+a-r)*q,(y+b-r)*q,(x+a+r)*q,(y+b+r)*q),fill=col)
    a=np.asarray(im.resize((N,N),Image.LANCZOS)).astype(np.float32); a=(a/255)**1.7*218*(.965+.05*waves(3,1,30,1.4))[...,None]; h=waves(5,2,24,1.2); add('resin',a,*lean(h,1.6),rough=40+34*waves(8,2,90,1.1),meters=7.0)
resin()
def terrazzo(name,base,chips,meters,seed,rough=44):
    g=np.random.default_rng(seed); im=Image.new('RGB',(N,N),base); d=ImageDraw.Draw(im)
    for i in range(2600):
        x,y=g.random(2)*N; r=2+9*g.random()**3; c=chips[int(g.integers(len(chips)))]; k=int(g.integers(4,7)); t=g.random()*6; P=[(r*(.6+.6*g.random())*math.cos(t+j*TAU_/k),r*(.6+.6*g.random())*math.sin(t+j*TAU_/k)) for j in range(k)]
        for a in(-N,0,N):
            for b in(-N,0,N): d.polygon([(x+a+u,y+b+v) for u,v in P],fill=c)
    a=np.asarray(im).astype(np.float32)*(.97+.05*waves(seed+1,1,20,1.3))[...,None]; add(name,a,rough=rough+16*waves(seed+2,2,80,1.1),meters=meters)
TAU_=2*math.pi
terrazzo('walk',(196,186,172),[(196,118,132),(112,172,166),(228,228,224),(166,146,122),(214,172,90)],2.4,11)
terrazzo('pave',(158,160,158),[(132,136,136),(186,188,186),(150,142,134)],2.0,21,150)
# ── walls ──
s=waves(31,30,400,.7); add('white',hexc('#e4e8e9')*(.985+.02*waves(30,1,12,1.4)[...,None]),*lean(s,.5),rough=52+22*waves(33,2,60,1.1),meters=3.0)
scan('oak','herringbone_parquet',2.2,(1.30,1.12,.92),gray=.35,gain=1.45,rough=(.55,0))
def concrete():
    g=np.random.default_rng(6); h=waves(36,2,300,1.1); im=Image.new('L',(N,N),0); d=ImageDraw.Draw(im)
    for _ in range(420): x,y=g.random(2)*N; r=.6+3.2*g.random()**4; d.ellipse((x-r,y-r,x+r,y+r),fill=int(120+120*g.random()))
    p=np.asarray(im).astype(np.float32)/255; add('concrete',hexc('#d3d6d6')*(.90+.18*waves(37,1,30,1.3))[...,None]*(1-.45*p)[...,None],*lean(h*.5-p*.6,4),rough=150+40*h,meters=3.0)
concrete()
def felt(name,c,seed): h=waves(seed,40,480,.55); add(name,hexc(c)*(.90+.2*h[...,None])*(.95+.1*waves(seed+1,1,14,1.3)[...,None]),*lean(h,2.2),rough=232,meters=.9)
felt('feltteal','#8ad0c8',41); felt('feltpink','#f2a0c6',51)
# ── the living wall: thousands of leaves, lit from above ──
def moss():
    S=2; im=Image.new('RGB',(N*S,N*S),(20,40,22)); hh=Image.new('L',(N*S,N*S),20); d=ImageDraw.Draw(im); e=ImageDraw.Draw(hh); g=np.random.default_rng(9)
    for i in range(9000):
        t=i/9000; x,y=g.random(2)*N*S; r=(16+26*g.random())*S*(.8 if i%3 else 1.1); a=g.normal(math.pi/2,.7); w=r*(.30+.2*g.random()); base=np.array([(44,104,44),(66,134,52),(92,160,70),(40,92,62),(132,176,74)][int(g.integers(5))])*(.42+.72*t); P=[]
        for k in range(9): u=k/8; P.append((r*(u-.5),w*math.sin(math.pi*min(1,u*.95+.02))**.8))
        P=P+[(p[0],-p[1]) for p in P[::-1]]; ca,sa=math.cos(a),math.sin(a); Q=[(p*ca-q*sa,p*sa+q*ca) for p,q in P]
        for ox in(-N*S,0,N*S):
            for oy in(-N*S,0,N*S):
                if -r<x+ox<N*S+r and -r<y+oy<N*S+r: d.polygon([(x+ox+u,y+oy+v) for u,v in Q],fill=tuple(int(v) for v in base)); d.line((x+ox-r*.45*ca,y+oy-r*.45*sa,x+ox+r*.45*ca,y+oy+r*.45*sa),fill=tuple(int(min(255,v*1.25)) for v in base),width=S); e.polygon([(x+ox+u,y+oy+v) for u,v in Q],fill=int(40+200*t))
    a=np.asarray(im.resize((N,N),Image.LANCZOS)).astype(np.float32); h=cv2.GaussianBlur(np.asarray(hh.resize((N,N),Image.LANCZOS)).astype(np.float32)/255,(0,0),1.2); add('moss',a,*lean(h,5),rough=150,meters=2.2)
moss()
# ── the boardroom: a carpet that means well ──
def carpet():
    im=Image.new('RGB',(N,N),(74,160,154)); d=ImageDraw.Draw(im); k=N//8
    for i in range(8):
        for j in range(8):
            x,y=i*k+k//2+(j%2)*k//2,j*k+k//2; 
            for a in(-N,0): 
                d.arc((x+a-k*.26,y-k*.30,x+a+k*.26,y+k*.22),20,160,fill=(214,240,234),width=7); [d.ellipse((x+a+s*k*.13-6,y-k*.18-6,x+a+s*k*.13+6,y-k*.18+6),fill=(214,240,234)) for s in(-1,1)]
    h=waves(61,60,500,.5); a=np.asarray(im).astype(np.float32)*(.84+.3*h[...,None]); add('carpet',a,*lean(h,2.4),rough=236,meters=4.2)
carpet()
# ── plain colors ──
SW=[('pink','#ff6faf',70,0),('teal','#46c2b8',70,0),('sun','#ffd35c',80,0),('mint','#b6e4d0',90,0),('gloss','#f6f8f8',45,0),('dark','#23272b',110,0),('black','#08090b',60,0),('rubber','#3a4046',200,0),
 ('chrome','#d4dadd',40,240),('steel','#a9b1b6',80,230),('brass','#d0a05a',70,236),('paper','#f3eee0',200,0),('cardboard','#b98f62',220,0),('tape','#d8c090',90,0),('leaf','#3b8a42',140,0),('leaf2','#62ab4e',140,0),
 ('soil','#2a201a',235,0),('stem','#4a6a34',170,0),('mugpink','#f59ac4',80,0),('mugteal','#5ab8b0',80,0),('capsule','#ff8a3c',80,0),('wine','#7a1d33',110,0),('wine2','#5a1426',130,0),('oakdark','#9a6a42',120,0),
 ('lampwhite','#ffffff',120,0),('smile','#ff8cc8',120,0),('exit','#58e0a0',120,0),('redlight','#ff3a2a',120,0),('ledteal','#7af0e6',120,0),('warm','#ffe0b0',120,0),('pot','#3c4048',80,40),('soup','#c8742c',90,0),
 ('shoe0','#8c3f3a',120,0),('shoe1','#3a4450',120,0),('shoe2','#e0b03a',120,0),('wood','#8a5a36',140,0),('glassy','#dbe7ea',30,0),('sofa','#f2a6c8',190,0),('sofa2','#e48ab4',200,0),('hull','#f2f2ee',90,0)]
c=np.zeros((N,N,3),np.float32); r=np.full((N,N),150,np.float32); m=np.zeros((N,N),np.float32); cells={}
for i,(n,h,ro,me) in enumerate(SW): y,x=i//8*128,i%8*128; c[y:y+128,x:x+128]=hexc(h); r[y:y+128,x:x+128]=ro; m[y:y+128,x:x+128]=me; cells[n]=dict(at=[(x+64)/N,(y+64)/N],color=[round(float(v)/255,3) for v in hexc(h)],metal=me)
add('swatch',c,rough=r,metal=m,cells=cells)
# ── signs: every word on the walls ──
RND='Poppins:bold'; RNDM='Poppins:medium'; box={}; im=Image.new('RGB',(N*2,N*2),(240,240,240)); d=ImageDraw.Draw(im); pen=[0,0,0]
def sign(key,text,w,h,ink='#ffffff',paper='#ff6faf',ff=RND,px=150,pad=.1,border=None):
    """w x h in meters. Laid side by side, row after row."""
    px=px*1.28; W_,H_=int(w*px),int(h*px)
    if pen[0]+W_+8>N*2: pen[0]=0; pen[1]+=pen[2]+8; pen[2]=0
    x,y=pen[0],pen[1]; assert y+H_<=N*2,(key,'no room'); d.rectangle((x-3,y-3,x+W_+3,y+H_+3),fill=paper); L=text.split('\n'); s=int(H_*.95/len(L))
    while s>6:
        f=font(ff,s)
        if max(d.textlength(t,font=f) for t in L)<W_*(1-pad) and s*1.15*len(L)<H_*(.9 if len(L)>1 else .98): break
        s-=1
    for i,t in enumerate(L): d.text((x+W_/2,y+H_/2+(i-(len(L)-1)/2)*s*1.15),t,font=f,fill=ink,anchor='mm')
    if border: d.rounded_rectangle((x+H_*.07,y+H_*.07,x+W_-H_*.07,y+H_-H_*.07),H_*.1,outline=border,width=max(2,int(H_*.025)))
    box[key]=[x/N/2,y/N/2,W_/N/2,H_/N/2]; pen[0]+=W_+8; pen[2]=max(pen[2],H_)
W1,INK,LT='#f7f9f9','#3a4a58','#dff3f0'
sign('board','BOARDROOM\nMEETING IN PROGRESS SINCE 12:10',6.2,1.2,px=130); sign('happy','HAPPINESS RESEARCH',3.9,.62); sign('motto','YOUR WORLD. OUR PROPERTY.',6,.5,INK,W1,RNDM)
sign('parking','VISITOR PARKING\n(MAX. 10 MINUTES, MIN. 3 FORMS)',6.0,1.2,INK,W1,px=120); sign('team','THERE IS NO “I” IN TEAM\nWE HAD IT REMOVED',4.2,1.3,'#ffffff','#46c2b8',px=120); sign('valued','YOU ARE A VALUED NUMBER',4.2,.8,INK,'#ffd35c',px=120)
sign('hang','HANG IN THERE.\nOR ELSE.',2.6,1.3,'#ffffff','#ff6faf',px=120); sign('lunch','LUNCH: 12:10 – ',2.6,.7,INK,W1); sign('reserved','RESERVED FOR THE FOUNDER',4,.6,INK,W1); sign('reception','RECEPTION',2.6,.5)
sign('nobody','NOBODY SITS HERE',1.4,.32,INK,W1); sign('memosin','MEMOS: IN',1.6,.4); sign('memosalso','MEMOS: ALSO IN',2.0,.4); sign('frown','DAYS SINCE LAST FROWN: 0',2.8,.42,INK,W1)
sign('founder','THE FOUNDER',3.2,.56,INK,'#ffd35c'); sign('gone','GONE TO LUNCH',1.5,.34,INK,W1); sign('backsoon','OUR FOUNDER\nBACK SOON',2.2,.6,INK,W1); sign('wife','“WIFE”',1.2,.3,INK,W1); sign('floor','MIND THE FLOOR',.6,.5,'#2a1608','#ffd23d',px=200)
sign('profits','PROFITS',2.4,.5); sign('view','A VIEW\n(PLEASE DON’T ENJOY IT DURING WORKING HOURS)',2.4,.42,INK,W1); sign('breathe','BREATHE.\nIT’S BEING COUNTED',3.4,1.1,'#ffffff','#46c2b8',px=120); sign('smileq','SMILING IS IN YOUR CONTRACT',5.4,.6,px=120)
sign('end close','LUNCH IS OVER. GO HOME',9.0,1.1,'#1f5c3a','#fdf3cf',px=100); sign('end chair','UNDER OLD MANAGEMENT. NEW BOSS',9.0,1.1,px=100); sign('end loop','RE: RE: RE: RE: RE: RE: WELCOME',9.0,1.1,INK,W1,px=100); sign('end nan','SHOES OFF. THIS MEANS YOU',9.0,1.1,'#7a2f1c','#f0dfb4',px=100)
sign('sees','HE SEES YOU SMILING',2.4,.4,INK,'#ffd35c'); sign('wipe','WIPE YOUR FEET',2.6,.6,'#f0dfb4','#8c3f3a')
print('signs reach',pen[1]+pen[2],'of',N*2); a=np.asarray(im.resize((N,N),Image.LANCZOS)).astype(np.float32); add('signs',a,rough=90,cells={k:dict(box=v) for k,v in box.items()})
# ── pictures: screens, the founder's window, his portrait, cats, charts ──
im=Image.new('RGB',(N,N),(220,226,228)); d=ImageDraw.Draw(im); box={}; g=np.random.default_rng(2)
def cell(n,x,y,w,h): box[n]=[x/N,y/N,w/N,h/N]; return x,y,w,h
x,y,w,h=cell('window',0,0,1024,560); hz=int(h*.64); sk=np.linspace(0,1,hz)[:,None,None]; a=(np.array([96,178,226])*(1-sk)+np.array([255,232,212])*sk); im.paste(Image.fromarray(np.repeat(a,w,1).astype(np.uint8)),(x,y))
cl=waves(77,1,60,1.5)[:hz]; ca=np.asarray(im.crop((0,0,w,hz))).astype(np.float32); k=np.clip((cl-.55)*4,0,1)[...,None]*.85; im.paste(Image.fromarray((ca*(1-k)+np.array([255,250,246])*k).astype(np.uint8)),(0,0))
se=np.linspace(0,1,h-hz)[:,None,None]; a=np.repeat(np.array([126,206,206])*(1-se)+np.array([40,140,160])*se,w,1); rip=waves(78,4,200,1.0)[:h-hz]; a=a+((rip-.5)*90)[...,None]*(.3+.7*se); im.paste(Image.fromarray(np.clip(a,0,255).astype(np.uint8)),(0,hz)); d.ellipse((650,210,730,290),fill=(255,252,236))
for i in range(60): yy=hz+int(4+(h-hz-10)*g.random()**1.4); ww=6+50*(yy-hz)/(h-hz); xx=690+g.normal()*22*(1+3*(yy-hz)/(h-hz)); d.line((xx-ww/2,yy,xx+ww/2,yy),fill=(255,250,232),width=2)
bx,by=330,hz+8; d.polygon([(bx-46,by),(bx+46,by),(bx+32,by+18),(bx-32,by+18)],fill=(150,60,40)); d.polygon([(bx-2,by-6),(bx-2,by-82),(bx+40,by-8)],fill=(252,250,244)); d.line((bx-4,by,bx-4,by-88),fill=(90,54,36),width=4); d.ellipse((bx-24,by-16,bx-12,by-4),fill=(90,60,44)) # somebody's having a nice lunch
for i in range(4):
    x,y,w,h=cell(f'screen{i}',i*200,568,196,140); top=((70,180,210),(250,130,180),(90,190,150),(250,190,90))[i]; d.rectangle((x,y,x+w,y+h),fill=(246,250,252)); d.rectangle((x,y,x+w,y+20),fill=top)
    if i==0: [d.rectangle((x+14,y+32+k*17,x+14+60+int(100*g.random()),y+41+k*17),fill=(150,190,205)) for k in range(6)]
    if i==1: [d.rectangle((x+20+k*24,y+h-14-int(20+80*g.random()),x+38+k*24,y+h-14),fill=(250,150,190)) for k in range(7)]
    if i==2: d.ellipse((x+60,y+34,x+136,y+110),outline=(90,190,150),width=8); d.arc((x+78,y+50,x+118,y+94),20,160,fill=(90,190,150),width=6); [d.ellipse((x+80+s*26,y+56,x+90+s*26,y+66),fill=(90,190,150)) for s in(0,1)]
    if i==3: d.line([(x+14,y+110)]+[(x+14+k*17,y+104-k*7+int(16*g.random())) for k in range(1,11)],fill=(240,150,60),width=6)
# the founder, slightly out of focus: beard, cap, sunburn
x,y,w,h=cell('portrait',0,716,250,300); p=Image.new('RGB',(w,h),(120,196,214)); q=ImageDraw.Draw(p); q.rectangle((0,200,w,h),fill=(70,150,160)); q.ellipse((30,210,220,420),fill=(246,246,240)); [q.rectangle((40,232+k*22,210,241+k*22),fill=(60,90,140)) for k in range(4)]
q.ellipse((66,64,184,214),fill=(222,148,112)); q.polygon([(66,140),(184,140),(176,204),(125,236),(74,204)],fill=(150,132,112)); q.ellipse((100,160,150,178),fill=(170,70,60)); q.rectangle((58,62,192,92),fill=(44,62,96)); q.ellipse((66,28,184,110),fill=(44,62,96)); q.ellipse((50,84,200,104),fill=(34,48,76)); [q.ellipse((96+s*44,116,110+s*44,128),fill=(40,26,22)) for s in(0,1)]; q.ellipse((114,128,138,156),fill=(206,124,92)); im.paste(p.filter(__import__('PIL.ImageFilter',fromlist=['x']).GaussianBlur(2.2)),(x,y))
x,y,w,h=cell('hero',256,716,200,300); d.rectangle((x,y,x+w,y+h),fill=(120,40,58)); d.ellipse((x+56,y+60,x+144,y+176),fill=(208,154,122)); d.pieslice((x+50,y+44,x+150,y+150),180,360,fill=(58,38,28)); d.rectangle((x+30,y+196,x+170,y+h),fill=(236,234,226)); d.rectangle((x+30,y+222,x+170,y+238),fill=(226,110,50)); [d.ellipse((x+78+s*34,y+106,x+90+s*34,y+116),fill=(255,60,40)) for s in(0,1)]; d.arc((x+80,y+118,x+122,y+150),20,160,fill=(120,50,44),width=5)
# a view, framed: somebody's planet
x,y,w,h=cell('view2',462,716,300,175); k=np.linspace(0,1,h)[:,None,None]; im.paste(Image.fromarray(np.repeat(np.array([240,200,150])*(1-k)+np.array([250,226,180])*k,w,1).astype(np.uint8)),(x,y)); d.polygon([(x,y+110),(x+90,y+86),(x+190,y+108),(x+300,y+80),(x+300,y+175),(x,y+175)],fill=(106,150,76)); d.ellipse((x+120,y+118,x+230,y+146),fill=(96,160,190)); d.rectangle((x+40,y+78,x+78,y+112),fill=(240,234,216)); d.polygon([(x+34,y+80),(x+59,y+58),(x+84,y+80)],fill=(184,90,60))
for i in range(3):
    x,y,w,h=cell(f'note{i}',462+i*72,900,68,68); d.rectangle((x,y,x+w,y+h),fill=((255,226,110),(255,160,200),(150,224,214))[i]); [d.line((x+9,y+14+k*12,x+w-9-int(24*g.random()),y+14+k*12),fill=(90,80,90),width=3) for k in range(4)]
x,y,w,h=cell('memo',690,900,92,120); d.rectangle((x,y,x+w,y+h),fill=(250,248,240)); d.rectangle((x+10,y+10,x+w-10,y+24),fill=(255,111,175)); [d.line((x+10,y+36+k*11,x+w-10-(k%3)*12,y+36+k*11),fill=(120,120,130),width=3) for k in range(7)]
x,y,w,h=cell('tower',800,716,220,300); d.rectangle((x,y,x+w,y+h),fill=(238,243,245)); [d.rounded_rectangle((x+6,y+8+k*30,x+w-6,y+26+k*30),8,fill=(120+int(30*g.random()),178,200)) for k in range(10)]
add('picture',np.asarray(im).astype(np.float32),rough=90,cells={k:dict(box=v) for k,v in box.items()})
save()
