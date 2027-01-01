# PICTURES: floors, reels, cards, faces. Drawn here, for one look at a time.
from base import *
SANS=fontfile('Anton'); DISP=fontfile('Archivo Black'); SER=fontfile('Cardo:bold'); INTER=fontfile('Inter Display:weight=210'); BASK=fontfile('GFS Baskerville')
COM=fontfile('Comic Relief'); SLAB=fontfile('Bitter:weight=210')
PX=90
def save(im,n): p=f'{OUT}/{n}.png'; im.save(p); return p
def noise(w,h,cell,seed,octs=4):
    import cv2; g=np.random.default_rng(seed); a=np.zeros((h,w),np.float32); k=1
    for o in range(octs): c=max(2,cell/(2**o)); a+=k*cv2.resize(g.random((int(h/c)+2,int(w/c)+2),np.float32),(w,h),interpolation=cv2.INTER_CUBIC); k*=.5
    return (a-a.min())/(a.max()-a.min())
def casino_floor(L):
    """34.4 x 38 m. The circles are the game's own carpet: 9 x 10 tiles of it. Returns color and where there's metal."""
    f=f'{OUT}/floor-{L}.png'; g=f'{OUT}/floor-{L}-m.png'
    if os.path.exists(f) and '--fresh' not in sys.argv: return f,g
    import cv2
    W,H=int(34.4*PX),int(38*PX); tx,ty=W/9,H/10; col=dict(A=((13,11,18),(200,150,70),(38,14,52),(64,10,36)),B=((74,20,34),(188,142,62),(36,32,84),(150,52,70)),C=((222,208,182),(206,160,70),(92,20,34),(30,24,34)),D=((214,192,152),(214,150,52),(30,92,96),(176,66,46)))[L]; ground,gold,c1,c2=col
    im=Image.new('RGB',(W,H),ground); m=Image.new('L',(W,H),0); d=ImageDraw.Draw(im); e=ImageDraw.Draw(m); q=tx/512
    def circ(x,y,r,c,w,metal): 
        b=(x-(r+w/2)*q,y-(r+w/2)*q,x+(r+w/2)*q,y+(r+w/2)*q); d.ellipse(b,outline=c,width=max(2,int(w*q))); metal and e.ellipse(b,outline=255,width=max(2,int(w*q)))
    for i in range(-1,20):
        for j in range(-1,22):
            if (i+j)%2: continue
            x,y=i*tx/2,j*ty/2
            if L=='B':
                for r,c,w in((150,gold,9),(118,c1,24),(84,gold,6),(50,c2,26),(18,gold,14)): circ(x,y,r,c,w,False)
                for a in range(12): an=a*math.pi/6; d.line((x+128*q*math.cos(an),y+128*q*math.sin(an),x+108*q*math.cos(an),y+108*q*math.sin(an)),fill=gold,width=int(5*q))
            elif L=='A': circ(x,y,118,c1,52,False); circ(x,y,150,gold,3.2,True); circ(x,y,92,gold,2.4,True); circ(x,y,30,gold,2.4,True)
            else: circ(x,y,150,gold,5,True); circ(x,y,122,c1,44,False); circ(x,y,96,gold,4,True); circ(x,y,40,c3:=c2,40,False); circ(x,y,18,gold,8,True)
    for i in range(-1,20):
        for j in range(-1,22):
            if (i+j)%2==0: continue
            x,y=i*tx/2,j*ty/2; k=26*q*1.41
            for k2,c,mt in((k,gold,L!='B'),(k*.72 if L!='B' else k*.58,c1,False)):
                P=[(x,y-k2),(x+k2,y),(x,y+k2),(x-k2,y)]; d.polygon(P,fill=c); L!='B' and e.polygon(P,fill=255 if mt else 0)
    a=np.asarray(im).astype(np.float32); mm=np.asarray(m).astype(np.float32)/255
    if L=='B':
        # Thirty years of shoes: the pile is flat and gray on the way to the one desk, and where people stand
        wear=np.zeros((H,W),np.float32); P=lambda x,z:(int((x+17.2)*PX),int((22-z)*PX))
        for path,w in(([(0,-16),(-1,-10),(-1.5,-4),(-3,3),(-6,6),(-11.5,6)],1.5),([(0,-16),(1.5,-8),(4,-3),(9.5,-3)],1.0),([(0,-16),(.5,-9),(3.2,-1),(3,8),(0,22)],1.3),([(9.9,-8.5),(9.9,1)],.8),([(-9.9,-10),(-9.9,-3)],.8),([(-3,6),(-11.5,6)],2.4),([(3,8),(11.6,12.5)],.9)): cv2.polylines(wear,[np.array([P(*p) for p in path])],False,1,int(w*PX),cv2.LINE_AA)
        wear=cv2.GaussianBlur(wear,(0,0),38)*(.75+.6*noise(W,H,240,3)); wear=np.clip(wear,0,1)[...,None]; gray=a.mean(2,keepdims=True)*.5+np.array([96,80,72]); a=a*(1-wear*.95)+gray*wear*.95
        st=noise(W,H,420,9); a*=(1-.34*np.clip((st-.6)*6,0,1))[...,None]; a*=(.86+.28*noise(W,H,5,4,1))[...,None]
    else:
        n=noise(W,H,520,5,6); v=1-np.clip(np.abs(n-.5)*26,0,1); v2=1-np.clip(np.abs(noise(W,H,260,8,6)-.5)*34,0,1); s=(v*.8+v2*.45)*noise(W,H,300,2); stone=(1-mm)[...,None]
        a=a+stone*s[...,None]*(np.array([70,58,84]) if L=='A' else np.array([-70,-76,-84])); 
        # slabs: every 1.91 m, each cut from another block
        g2=np.random.default_rng(3).random((21,19)); ij=(np.minimum(np.arange(H)*20//H,19),np.minimum(np.arange(W)*18//W,17)); a*=(.9+.2*g2[ij[0]][:,ij[1]])[...,None]
        for k in range(1,20): y=int(k*H/20); a[y-1:y+1]*=.55
        for k in range(1,18): x=int(k*W/18); a[:,x-1:x+1]*=.55
    if L=='D':
        # Mosaic: little stones, each its own shade, set by hand
        k=5; h2,w2=H//k+1,W//k+1; g3=np.random.default_rng(8); tone=np.kron((.88+.22*g3.random((h2,w2))),np.ones((k,k)))[:H,:W]; small=np.asarray(Image.fromarray(np.clip(a,0,255).astype(np.uint8)).resize((w2,h2),Image.BOX)).astype(np.float32); a=np.repeat(np.repeat(small,k,0),k,1)[:H,:W]*tone[...,None]; yy,xx=np.arange(H)%k,np.arange(W)%k; a[yy==0]*=.8; a[:,xx==0]*=.8; m=Image.new('L',(W,H),0)
    Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(f); m.save(g); return f,g
def roulette(L):
    f=f'{OUT}/wheel-{L}.png'; g=f'{OUT}/wheel-{L}-m.png'
    N=3072; c0,c1,c2,gold=dict(A=((14,9,20),(96,8,34),(12,10,16),(206,156,74)),B=((58,34,24),(122,30,34),(30,22,22),(184,140,66)),C=((226,212,186),(112,18,32),(24,20,26),(212,168,80)),D=((206,186,150),(128,34,30),(16,34,42),(212,160,72)))[L]
    im=Image.new('RGB',(N,N),c0); m=Image.new('L',(N,N),0); d=ImageDraw.Draw(im); e=ImageDraw.Draw(m); k=N/1024; c=N/2
    for i in range(24):
        a,b=i*15,(i+1)*15; d.pieslice((c-490*k,c-490*k,c+490*k,c+490*k),a,b,fill=(24,98,62) if i==0 else c1 if i%2 else c2)
        an=math.radians(a); ln=((c+164*k*math.cos(an),c+164*k*math.sin(an),c+490*k*math.cos(an),c+490*k*math.sin(an))); d.line(ln,fill=gold,width=int(3*k)); e.line(ln,fill=255,width=int(3*k))
        t=Image.new('L',(260,260),0); ImageDraw.Draw(t).text((130,130),'0' if i==0 else '9',font=font(SER,210),fill=255,anchor='mm'); an=math.radians((a+b)/2); t=t.rotate(-(a+b)/2-90 ,resample=3); p=(int(c+438*k*math.cos(an)-130),int(c+438*k*math.sin(an)-130)); im.paste(gold,p,t); m.paste(255,p,t)
    for r,w in((490,10),(388,5),(168,9)): b=(c-r*k,c-r*k,c+r*k,c+r*k); d.ellipse(b,outline=gold,width=int(w*k)); e.ellipse(b,outline=255,width=int(w*k))
    d.ellipse((c-163*k,c-163*k,c+163*k,c+163*k),fill=dict(A=(30,8,30),B=(70,24,40),C=(70,14,28),D=(14,44,54))[L]); a=np.asarray(im).astype(np.float32); mm=np.asarray(m)/255.
    if L=='B':
        yy,xx=np.mgrid[0:N,0:N].astype(np.float32); th=np.arctan2(yy-c,xx-c); gr=noise(N,N,26,6,4); a*=(.72+.5*noise(N,N,9,7,2)*.5+.3*gr)[...,None]; import cv2; s=np.zeros((N,N),np.float32); q=np.random.default_rng(4)
        for _ in range(520): x,y,l,an=q.random()*N,q.random()*N,40+q.random()*260,q.random()*6.3; cv2.line(s,(int(x),int(y)),(int(x+l*math.cos(an)),int(y+l*math.sin(an))),float(.3+q.random()*.6),1,cv2.LINE_AA)
        a=a*(1-.5*s[...,None])+np.array([120,96,80])*.5*s[...,None]; a=a*(1-.35*np.clip((noise(N,N,500,12)-.55)*5,0,1)[...,None])
    else: n=noise(N,N,420,15,6); v=(1-np.clip(np.abs(n-.5)*28,0,1))*noise(N,N,260,16); a+=(1-mm)[...,None]*v[...,None]*(np.array([80,60,90]) if L=='A' else np.array([60,50,52]))
    Image.fromarray(np.clip(a,0,255).astype(np.uint8)).save(f); m.save(g); return f,g
def reels():
    im=Image.new('RGB',(900,520),(246,236,212)); d=ImageDraw.Draw(im)
    for i in range(3):
        x=60+i*280; d.rectangle((x,20,x+220,500),fill=(252,247,232),outline=(60,40,40),width=6)
        for j in(-1,0,1):
            cx,cy=x+110,260+j*200
            if (i+j)%3==0: 
                for s in(-1,1): d.ellipse((cx+s*34-34,cy+2,cx+s*34+34,cy+70),fill=(200,24,40)); d.line((cx+s*34,cy+10,cx+8,cy-62),fill=(40,110,50),width=8)
            elif (i+j)%3==1: d.text((cx,cy),'9',font=font(SER,210),fill=(190,130,20),anchor='mm')
            else: d.polygon([(cx,cy-70),(cx+62,cy),(cx,cy+70),(cx-62,cy)],fill=(70,40,140)); d.polygon([(cx,cy-70),(cx+22,cy),(cx,cy+70),(cx-22,cy)],fill=(130,90,210))
        for k in range(60): sh=int(120*(1-k/60)**2); 
    a=np.asarray(im).astype(np.float32); y=np.abs(np.linspace(-1,1,520)); a*=(1-.75*y**3)[:,None,None]; a[255:265]=a[255:265]*.3+np.array([200,20,40])*.7; return save(Image.fromarray(a.astype(np.uint8)),'reels')
def card():
    im=Image.new('RGB',(1600,540),(238,228,206)); d=ImageDraw.Draw(im); d.rounded_rectangle((14,14,1586,526),44,outline=(150,24,44),width=8)
    t=Image.new('L',(200,200),0); ImageDraw.Draw(t).text((100,100),'9',font=font(SER,190),fill=255,anchor='mm')
    for x,r in((110,90),(1490,-90)): im.paste((150,24,44),(x-100,170),t.rotate(r))
    for x in(420,650,880,1110,1270-90): pass
    for i in range(9): cx,cy=360+(i//2)*220+(110 if i==8 else 0)*0,(170,370)[i%2]; cx,cy=(800,270) if i==8 else (cx,cy); d.polygon([(cx,cy-62),(cx+48,cy),(cx,cy+62),(cx-48,cy)],fill=(160,26,46))
    a=np.asarray(im).astype(np.float32)*(.86+.2*noise(1600,540,160,21))[...,None]; return save(Image.fromarray(np.clip(a,0,255).astype(np.uint8)),'card')
def die():
    P=[[(2,2)],[(1,1),(3,3)],[(1,1),(2,2),(3,3)],[(1,1),(1,3),(3,1),(3,3)],[(1,1),(1,3),(3,1),(3,3),(2,2)],[(1,1),(1,2),(1,3),(3,1),(3,2),(3,3)]]; out=[]
    for n,L in enumerate(P):
        im=Image.new('RGB',(256,256),(240,232,214)); d=ImageDraw.Draw(im)
        for x,y in L: d.ellipse((x*64-25,y*64-25,x*64+25,y*64+25),fill=(150,22,44))
        out.append(save(im,f'die{n}'))
    return out
def rules():
    """The wheel of house rules, with the game's own words and colors."""
    import re; src=open('/home/claude/real-lab/src/config/casinoData.ts').read(); src=src[src.index('HOUSE_RULES'):]; got=re.findall(r'title:\s*"([^"]+)".*?color:\s*"(#[0-9a-fA-F]{6})"',src,re.S)[:8]
    N=1400; im=Image.new('RGB',(N,N),(196,148,64)); c=N/2; n=len(got); d=ImageDraw.Draw(im)
    for i,(t,co) in enumerate(got):
        a,b=i/n*360-90,(i+1)/n*360-90; d.pieslice((40,40,N-40,N-40),a,b,fill=tuple(int(int(co[q:q+2],16)*.8) for q in(1,3,5)),outline=(196,148,64),width=10)
        t2=Image.new('L',(N,N),0); q=ImageDraw.Draw(t2)
        for k,w in enumerate(t.split(' ')): q.text((c,c-470+k*90),w.upper(),font=font(SANS,80),fill=255,anchor='mm')
        im.paste((28,18,34),(0,0),t2.rotate(-((a+b)/2+90),resample=3))
    d.ellipse((c-90,c-90,c+90,c+90),fill=(196,148,64)); return save(im,'rules'),got
def sky():
    import cv2
    H=1400; W=3200; y=np.linspace(0,1,H)[:,None]; top,mid,hor=[np.array(rgb(h)) for h in('#090a1e','#2c1c4c','#7a4468')]; a=np.where(y[...,None]<.6,top+(mid-top)*(y[...,None]/.6)**1.3,mid+(hor-mid)*((y[...,None]-.6)/.4)**1.5); a=np.repeat(a,W,1).astype(np.float32)
    cl=noise(W,H,500,31,6); cl2=cv2.resize(noise(W//4,H,120,32,6),(W,H)); c=np.clip((cl*.5+cl2*.5-.5)*3.2,0,1)*np.clip(y*1.6,0,1); a+=c[...,None]*np.array(rgb('#7a4a72'))*.5; q=np.random.default_rng(5); s=np.zeros((H,W),np.float32)
    for _ in range(3400): s[q.integers(0,int(H*.8)),q.integers(0,W)]=q.random()**9*4
    s=cv2.GaussianBlur(s,(0,0),.55)*2.2; a+=(s*(1-c))[...,None]; np.save(f'{OUT}/sky.npy',a); return a

def posters():
    """Four show cards without a word on them: the wheel, the cherries, the nine, the drink."""
    out=[]
    for n in range(4):
        W,H=640,1190; bg,fg,hi=[((116,24,52),(232,182,84),(250,232,196)),((28,30,86),(222,64,70),(246,214,140)),((196,128,38),(96,18,40),(252,236,200)),((20,74,80),(240,170,80),(252,236,200))][n]; im=Image.new('RGB',(W,H),bg); d=ImageDraw.Draw(im); cx,cy=W/2,H*.46
        for i in range(24): a=i/24*6.283; b=a+.131; d.polygon([(cx,cy),(cx+1400*math.cos(a),cy+1400*math.sin(a)),(cx+1400*math.cos(b),cy+1400*math.sin(b))],fill=tuple(int(c*1.35) if c*1.35<255 else 255 for c in bg))
        if n==0: 
            for r_,c in((230,fg),(205,(30,18,30)),(190,fg)): d.ellipse((cx-r_,cy-r_,cx+r_,cy+r_),fill=c)
            for i in range(16): d.pieslice((cx-180,cy-180,cx+180,cy+180),i*22.5,(i+1)*22.5,fill=((170,30,44),(26,20,28))[i%2])
            d.ellipse((cx-70,cy-70,cx+70,cy+70),fill=fg); d.ellipse((cx+120,cy-100,cx+160,cy-60),fill=hi)
        if n==1:
            for s in(-1,1): d.ellipse((cx+s*105-100,cy+20,cx+s*105+100,cy+220),fill=fg); d.ellipse((cx+s*105-50,cy+60,cx+s*105-10,cy+105),fill=hi); d.line((cx+s*105,cy+40,cx+20,cy-220),fill=(70,150,80),width=16)
            d.ellipse((cx+20,cy-250,cx+190,cy-170),fill=(70,150,80))
        if n==2: d.ellipse((cx-240,cy-240,cx+240,cy+240),fill=fg); d.text((cx,cy),'9',font=font(SER,520),fill=hi,anchor='mm')
        if n==3: d.polygon([(cx-220,cy-200),(cx+220,cy-200),(cx,cy+60)],fill=hi); d.polygon([(cx-170,cy-165),(cx+170,cy-165),(cx,cy+30)],fill=fg); d.rectangle((cx-10,cy+40,cx+10,cy+260),fill=hi); d.ellipse((cx-120,cy+245,cx+120,cy+285),fill=hi); d.ellipse((cx+40,cy-250,cx+120,cy-170),fill=(200,40,50))
        d.rectangle((26,26,W-26,H-26),outline=fg,width=10); [d.rectangle((80,y,W-80,y+(26 if k else 60)),fill=(fg,hi)[k]) for k,y in((0,H-300),(1,H-205),(1,H-155))]
        a=np.asarray(im).astype(np.float32)*(.72+.36*noise(W,H,200,40+n))[...,None]; out.append(save(Image.fromarray(np.clip(a,0,255).astype(np.uint8)),f'poster{n}'))
    return out

def damask():
    """Wallpaper from a better decade: a pattern of our own, half a meter wide, flocked wine on wine."""
    N=900; m=Image.new('L',(N,N),0); d=ImageDraw.Draw(m)
    def motif(cx,cy,k):
        for s in(-1,1):
            for a,b,w in((.0,.9,.34),(.25,.6,.3),(.5,.32,.22)): x=cx+s*(w*k*.55); y=cy-k*(.5-a); d.chord((x-w*k*.5,y-b*k*.42,x+w*k*.5,y+b*k*.42),90 if s<0 else 270,270 if s<0 else 90,fill=255)
            d.arc((cx+s*.45*k-.3*k,cy+.1*k,cx+s*.45*k+.3*k,cy+.7*k),180,360,fill=255,width=int(k*.07))
        d.ellipse((cx-.11*k,cy-.62*k,cx+.11*k,cy-.12*k),fill=255); d.polygon([(cx,cy+.72*k),(cx-.13*k,cy+.3*k),(cx+.13*k,cy+.3*k)],fill=255); d.ellipse((cx-.09*k,cy+.02*k,cx+.09*k,cy+.22*k),fill=0)
    for x,y in((0,0),(N,0),(0,N),(N,N),(N/2,N/2)): motif(x,y,N*.33)
    a=(np.asarray(m)/255.)[...,None]; n=noise(N,N,7,3,2)[...,None]; im=(np.array([104,22,36])*(1-a)+np.array([168,92,62])*a*.8+np.array([60,12,24])*a*.2)*(.8+.35*n); return save(Image.fromarray(np.clip(im,0,255).astype(np.uint8)),'damask')
def boxpic(name,path,meters,rough):
    m=M[name]; t=m.node_tree; b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED'); 
    for n in [n for n in t.nodes if n.type=='TEX_IMAGE']: n.image=bpy.data.images.load(path,check_existing=True) if n.image.colorspace_settings.name=='sRGB' else n.image
    for n in t.nodes:
        if n.type=='MAPPING': n.inputs['Scale'].default_value=(1/meters,)*3
    for l in list(b.inputs['Roughness'].links): t.links.remove(l)
    b.inputs['Roughness'].default_value=rough
