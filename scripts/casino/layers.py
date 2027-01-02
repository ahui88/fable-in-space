# LAYERS: every surface of the casino, as 1024x1024 pictures that one material uses together. -> out/col-NN.webp (color), nrm-NN.webp (normal x, normal y, roughness), met-NN.webp (metal), layers.json
# Scans are from Poly Haven (CC0), in $POLYHAVEN/<any folder>/<name>/<1k|2k>/. Marble, mosaic, gold and the small pictures are made here.   Usage: python3 layers.py
from make import *
# ── the mosaic: the game's own circles, set by hand in little stones. One picture = 3.822 x 3.8 m ──
def mosaic():
    k=8; n=N//k; S=4; im=Image.new('RGB',(n*S,n*S),(206,184,146)); d=ImageDraw.Draw(im); q=n*S/512; gold,teal,clay,rose=(206,146,56),(24,82,88),(168,64,44),(196,104,84)
    def circ(x,y,r,c,w): d.ellipse((x-(r+w/2)*q,y-(r+w/2)*q,x+(r+w/2)*q,y+(r+w/2)*q),outline=c,width=max(2,int(w*q)))
    for x,y in((0,0),(512,0),(0,512),(512,512),(256,256)):
        x,y=x*q,y*q; circ(x,y,150,gold,8); circ(x,y,120,teal,36); circ(x,y,90,gold,6); circ(x,y,50,clay,44); circ(x,y,16,gold,12)
    for x,y in((256,0),(0,256),(512,256),(256,512)):
        x,y=x*q,y*q
        for r,c in((34,gold),(24,teal)): r*=q; d.polygon([(x,y-r),(x+r,y),(x,y+r),(x-r,y)],fill=c)
    a=np.asarray(im.resize((n,n),Image.BOX)).astype(np.float32); g=np.random.default_rng(5); a*=(.86+.26*g.random((n,n,1)))*(1+.05*g.normal(size=(n,n,3))); a=np.repeat(np.repeat(a,k,0),k,1); y,x=np.mgrid[0:N,0:N]%k; edge=np.minimum(np.minimum(x,k-1-x),np.minimum(y,k-1-y)); joint=(x==0)|(y==0); a[joint]=a[joint]*.35+np.array([96,82,66])*.4
    tx=np.repeat(np.repeat(g.normal(size=(n,n)),k,0),k,1)*5; ty=np.repeat(np.repeat(g.normal(size=(n,n)),k,0),k,1)*5; nx=128+tx+np.where(x==1,-26,0)+np.where(x==k-1,26,0); ny=128+ty+np.where(y==1,26,0)+np.where(y==k-1,-26,0)
    gl=np.abs(a-np.array(gold)).sum(-1)<70; add('mosaic',a,nx,ny,np.where(joint,170,np.where(gl,70,52)),metal=np.where(gl&~joint,120,0),size=[34.4/9,3.8])
mosaic()
marble('stone','#d9c8a8','#9a7c56',3.0,11); marble('wine','#5a1a22','#b8806a',2.6,23,40); marble('deep','#0e2a34','#4f8a92',3.2,37,34); marble('blood','#7c1a22','#c48a70',3.2,41,34)
scan('stucco','white_stucco',2.2,(1.10,.83,.60),gain=.88,relief=1.4,age=81); scan('clay','white_stucco',2.2,(.80,.38,.27),gain=.86,relief=1.4,age=91); scan('tiles','clay_roof_tiles_02',2.2,(1.05,.78,.66),relief=1.2); scan('pave','checkered_pavement_tiles',2.4,(.92,.76,.80),gray=.35,gain=.72,rough=(.55,0))
scan('velvet','velour_velvet',.9,(1.38,.13,.19),gray=1,even=.9,rough=(0,225)); scan('wood','black_walnut_veneer_01',1.3,(.80,.52,.38),gain=.52,rough=(.5,0)); scan('leather','leather_red_02',.7,(.72,.5,.5),rough=(.8,0))
# gold that many hands have polished
s=waves(71,20,500,.9); big=waves(72,2,30,1.4); g=hexc('#d8a04a'); add('gold',g*(.82+.26*big[...,None]+.10*(s[...,None]-.5)),*lean(s,3),rough=58+70*big+30*(s-.5),metal=np.full((N,N),236),meters=1.0)
# ── swatches: 8 x 8 plain colors for everything small. (name, color, roughness, metal) ──
SW=[('red','#8c1626',90,0),('blue','#1c2468',90,0),('cream','#e6dcc4',120,0),('dark','#17100f',110,0),('black','#050406',60,0),('felt','#10623a',235,0),('leaf','#1d4a22',150,0),('leaf2','#2f6a2c',140,0),
 ('petal0','#c83a62',170,0),('petal1','#e89a2c',170,0),('petal2','#efe4cc',170,0),('petal3','#8a42b8',170,0),('petal4','#d2502a',170,0),('silk0a','#7e2430',150,0),('silk0b','#a4404a',140,0),('silk1a','#a87830',150,0),
 ('silk1b','#cc9c50',140,0),('silk2a','#24525a',150,0),('silk2b','#3a7478',140,0),('chipred','#a8182c',80,0),('chipblue','#1e2f8c',80,0),('chipgreen','#14683c',80,0),('chipgold','#b8862c',80,0),('chipviolet','#4a1e7c',80,0),
 ('glass0','#e8701a',60,0),('glass1','#d83a20',60,0),('glass2','#c81e62',60,0),('glass3','#6a2ac0',60,0),('glass4','#1a7a9a',60,0),('glass5','#e8a030',60,0),('glass6','#d8582a',60,0),('shutter','#1f4a44',130,0),
 ('chrome','#c9c9d2',45,240),('warm','#ffb258',120,0),('letter','#ffcf8a',120,0),('canvas','#e4dac6',200,0),('redlight','#ff3a2a',120,0),('paper','#e8dfc8',190,0),('soil','#1a1210',230,0),('bluelight','#58c8ff',120,0),('greenlight','#58ff9a',120,0),('cloth','#7c6f62',220,0)]
c=np.zeros((N,N,3),np.float32); r=np.full((N,N),150,np.float32); m=np.zeros((N,N),np.float32); cells={}
for i,(n,h,ro,me) in enumerate(SW): y,x=i//8*128,i%8*128; c[y:y+128,x:x+128]=hexc(h); r[y:y+128,x:x+128]=ro; m[y:y+128,x:x+128]=me; cells[n]=dict(at=[(x+64)/N,(y+64)/N],color=[round(float(v)/255,3) for v in hexc(h)],metal=me)
add('swatch',c,rough=r,metal=m,cells=cells)
# ── pictures: windows with somebody's evening behind them, reels, a fallen card, dice, job slips ──
im=Image.new('RGB',(N,N),(20,14,12)); d=ImageDraw.Draw(im); box={}; ST=dict(reels=(1.6,60),window0=(1.1,90),window1=(1.1,90),window2=(1.1,90),window3=(1.1,90)); R=np.random.default_rng(3); SER=lambda s:font('Cardo:bold',s)
def cell(n,x,y,w,h): box[n]=[x/N,y/N,w/N,h/N]; return x,y,w,h
for i in range(4):
    x,y,w,h=cell(f'window{i}',i*200,0,200,380); g=np.linspace(0,1,h)[:,None,None]; a=np.array([255,190,104])*(1-.38*g)+np.array([255,226,170])*.25*np.exp(-((g-.25)/.2)**2); a=np.repeat(a,w,1); xx=np.linspace(-1,1,w)[None,:,None]; a=a*(1-.35*np.abs(xx)**3); im.paste(Image.fromarray(np.clip(a,0,255).astype(np.uint8)),(x,y))
    for s in(-1,1): # curtains, and what stands on the sill
        cx=x+w/2+s*w/2; P=[(cx,y)]+[(cx-s*(70-38*math.sin(t*1.5)),y+t*h) for t in np.linspace(0,1,14)]+[(cx,y+h)]; d.polygon(P,fill=(196,98,44)); [d.line((cx-s*q,y,cx-s*q*.62,y+h),fill=(168,78,36),width=3) for q in(10,24,40,54)]
    if i==0: d.ellipse((x+82,y+250,x+118,y+290),fill=(70,40,30)); d.polygon([(x+62,y+380),(x+72,y+300),(x+128,y+300),(x+138,y+380)],fill=(70,40,30)) # somebody looks out
    if i==1: d.rectangle((x+88,y+330,x+112,y+380),fill=(120,60,36)); [d.ellipse((x+70+a,y+282+b,x+98+a,y+310+b),fill=(90,110,50)) for a,b in((0,10),(20,0),(34,14),(14,24))]
    if i==2: d.rectangle((x+94,y+300,x+106,y+380),fill=(110,60,34)); d.polygon([(x+62,y+304),(x+80,y+250),(x+120,y+250),(x+138,y+304)],fill=(255,240,200))
x,y,w,h=cell('reels',0,400,600,340); d.rectangle((x,y,x+w,y+h),fill=(132,118,94))
for i in range(3):
    X=x+30+i*188; d.rectangle((X,y+8,X+164,y+h-8),fill=(150,138,112),outline=(60,40,40),width=5); cy=y+h/2; cx=X+82
    for j in(-1,0,1):
        c_=cy+j*148
        if c_<y+40 and j<0 or c_>y+h-40 and j>0: pass
        k=(i+j)%3
        if k==0: [d.ellipse((cx+s*26-26,c_,cx+s*26+26,c_+52),fill=(200,24,40)) for s in(-1,1)]; [d.line((cx+s*26,c_+8,cx+6,c_-46),fill=(40,110,50),width=6) for s in(-1,1)]
        elif k==1: d.text((cx,c_),'9',font=SER(150),fill=(190,130,20),anchor='mm')
        else: d.polygon([(cx,c_-52),(cx+46,c_),(cx,c_+52),(cx-46,c_)],fill=(70,40,140)); d.polygon([(cx,c_-52),(cx+17,c_),(cx,c_+52),(cx-17,c_)],fill=(130,90,210))
d.rectangle((x,y-20,x+w,y-1),fill=(20,14,12)); d.rectangle((x,y+h+1,x+w,y+h+60),fill=(20,14,12)); d.rectangle((x,y+h/2-3,x+w,y+h/2+3),fill=(200,20,40))
x,y,w,h=cell('card',0,800,600,200); d.rectangle((x-9,y-9,x+w+9,y+h+20),fill=(228,218,196)); d.rounded_rectangle((x+5,y+5,x+w-5,y+h-5),16,outline=(150,24,44),width=4)
for X,ro in((40,90),(560,-90)): t=Image.new('L',(80,80),0); ImageDraw.Draw(t).text((40,40),'9',font=SER(76),fill=255,anchor='mm'); im.paste((150,24,44),(x+X-40,y+60),t.rotate(ro))
for i in range(9): cx,cy=(x+300,y+100) if i==8 else (x+135+(i//2)*110,y+(62,138)[i%2]); d.polygon([(cx,cy-24),(cx+18,cy),(cx,cy+24),(cx-18,cy)],fill=(160,26,46))
P=[[(2,2)],[(1,1),(3,3)],[(1,1),(2,2),(3,3)],[(1,1),(1,3),(3,1),(3,3)],[(1,1),(1,3),(3,1),(3,3),(2,2)],[(1,1),(1,2),(1,3),(3,1),(3,2),(3,3)]]
for i in range(6):
    x,y,w,h=cell(f'die{i}',620+(i%3)*130,400+(i//3)*130,126,126); d.rectangle((x-2,y-2,x+w+2,y+h+2),fill=(236,228,208)); [d.ellipse((x+a*w/4-13,y+b*h/4-13,x+a*w/4+13,y+b*h/4+13),fill=(140,20,40)) for a,b in P[i]]
for i in range(4):
    x,y,w,h=cell(f'slip{i}',620+i*100,680,92,112); d.rectangle((x-4,y-4,x+w+4,y+h+4),fill=(232,224,204)); d.rectangle((x+12,y+12,x+w-12,y+50),fill=((150,40,40),(40,60,120),(150,110,40),(60,100,70))[i]); [d.line((x+12,y+62+k*12,x+w-12-(k==3)*26,y+62+k*12),fill=(90,80,74),width=4) for k in range(4)]
a=np.asarray(im).astype(np.float32); add('picture',a,rough=120,cells={k:dict(box=v) for k,v in box.items()})
save()
