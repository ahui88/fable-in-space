# SIGNS: words on wood, drawn with cairo. One 1024 picture; cells = where each one is (x, y, w, h as parts of the picture).
import cairocffi as cairo, numpy as np, cv2, glob, os
from PIL import Image
S=[('name',0,0,1024,196),('sub',0,200,640,64),('brown',0,270,160,70),('clear',170,270,160,70),('menu',0,350,300,300),('rules',310,350,300,220),('morale',620,350,400,170),('tab',310,580,220,120),('neon',650,200,370,140),('label1',540,540,110,110),('label2',655,540,110,110),('label3',770,540,110,110),('poster',800,680,220,330),('tv',540,660,250,190),('staff',0,660,300,90),('mat',0,760,520,250),('cork',545,860,240,150)]
def draw(N):
    s=cairo.ImageSurface(cairo.FORMAT_RGB24,N,N); c=cairo.Context(s); C={}
    F=lambda n,z,b=1:(c.select_font_face(n,0,b),c.set_font_size(z))
    def col(h): c.set_source_rgb(*[int(h[i:i+2],16)/255 for i in(1,3,5)])
    def text(t,cx,y,z,h,font='Rye',w=None,b=0):
        F(font,z,b); e=c.text_extents(t); 
        if w and e[2]>w: z*=w/e[2]; F(font,z,b); e=c.text_extents(t)
        col(h); c.move_to(cx-e[2]/2-e[0],y); c.show_text(t)
    for n,x,y,w,h in S: C[n]=[x/N,y/N,w/N,h/N]
    R={n:(x,y,w,h) for n,x,y,w,h in S}
    def ground(n,h): x,y,w,hh=R[n]; col(h); c.rectangle(x,y,w,hh); c.fill(); return x,y,w,hh
    x,y,w,h=ground('name','#33201a'); col('#c08a3c'); c.set_line_width(5); c.rectangle(x+14,y+14,w-28,h-28); c.stroke(); c.set_line_width(2); c.rectangle(x+24,y+24,w-48,h-48); c.stroke(); text('THE LAST STRAW',512+3,140+4,118,'#120a08',w=900); text('THE LAST STRAW',512,140,118,'#e2b05c',w=900)
    x,y,w,h=ground('sub','#4a2a1e'); text('DRINKS  ·  REGRETS  ·  NO REFUNDS',320,246,36,'#e8cf9c',w=590)
    x,y,w,h=ground('brown','#3a2212'); text('BROWN',80,322,44,'#e0a45a',w=130); x,y,w,h=ground('clear','#c9d4d2'); text('CLEAR',250,322,44,'#28434a',w=130)
    x,y,w,h=ground('menu','#1c2420'); 
    for i,(t,z) in enumerate((('MENU',46),('Brown ....... 10',30),('Clear ....... 12',30),('Talk ........ free',30),('Change ...... no',30),('Soup is a rumor.',24))): text(t,150,y+58+i*46,z,'#e9e6d8','DejaVu Serif',250,1 if i==0 else 0)
    x,y,w,h=ground('rules','#d8c49a'); 
    for i,t in enumerate(('NO FIGHTING','NO CREDIT','NO SINGING','NO, REALLY')): text(t,460,y+50+i*46,34,'#6a1f16',w=250)
    x,y,w,h=ground('morale','#24507a'); text('SMILE. YOU ARE BEING COUNTED.',820,y+72,30,'#eaf6ff','DejaVu Sans',370,1); text('ConEv  ·  Morale Department',820,y+122,20,'#a8cbe4','DejaVu Sans',370)
    x,y,w,h=ground('tab','#ece0c0'); text('YOUR TAB',420,y+44,30,'#3a2a20','DejaVu Serif',200,1); text('See other side.',420,y+84,20,'#3a2a20','DejaVu Serif',200)
    x,y,w,h=ground('neon','#0a0606'); 
    for z,h_ in((13,'#5a1408'),(7,'#ff5a2a'),(3,'#ffd9b0')):
        F('DejaVu Sans',84,1); e=c.text_extents('OPEN-ISH'); k=330/e[2]; F('DejaVu Sans',84*k,1); c.move_to(x+20-e[0]*k,y+92); c.text_path('OPEN-ISH'); col(h_); c.set_line_width(z); c.set_line_join(1); c.stroke()
    for n,g,i,t,u in(('label1','#e8d9ae','#5a2a14','BROWN','aged 9 days'),('label2','#c44a2c','#ffe9c0','RED','mostly'),('label3','#2f5a4a','#f0e6c0','NO. 7','of 1')): x,y,w,h=ground(n,g); text(t,x+55,y+54,30,i,w=96); text(u,x+55,y+86,15,i,'DejaVu Serif',96)
    x,y,w,h=ground('poster','#dcc596'); text('LOST',x+110,y+62,54,'#3a2416',w=180); text('ONE PARCEL',x+110,y+232,26,'#3a2416',w=190); text('Do not shake.',x+110,y+262,18,'#3a2416','DejaVu Serif',190); text('Do not listen.',x+110,y+286,18,'#3a2416','DejaVu Serif',190); col('#f4efe4'); c.rectangle(x+62,y+90,96,84); c.fill(); col('#ff5fa2'); c.rectangle(x+104,y+90,12,84); c.fill(); c.rectangle(x+62,y+126,96,12); c.fill()
    x,y,w,h=ground('tv','#1b5a78'); col('#e9d8b4'); c.rectangle(x,y+130,w,60); c.fill(); text('MORALE UP 400%',x+125,y+156,22,'#a3261c','DejaVu Sans',230,1); text('MINERS "THRILLED", SAY NON-MINERS',x+125,y+178,13,'#2a2a30','DejaVu Sans',236,1); c.new_path(); col('#e8b48c'); c.arc(x+125,y+66,26,0,7); c.fill(); c.new_path(); col('#24507a'); c.arc(x+125,y+146,52,3.14,6.29); c.fill(); col('#e9d8b4'); c.rectangle(x,y+130,w,1); c.fill()
    x,y,w,h=ground('staff','#e8dcc0'); text('STAFF ONLY (GUS)',150,y+58,34,'#33201a',w=270)
    x,y,w,h=ground('mat','#4a3a2c'); text('WIPE YOUR FEET',260,y+110,52,'#1f1610',w=440); text('OR DON\'T. WHO AM I.',260,y+178,34,'#1f1610',w=440)
    x,y,w,h=ground('cork','#8a5f3a')
    a=np.frombuffer(bytes(s.get_data()),np.uint8).reshape(N,N,4)[:,:,2::-1].astype(np.float32).copy()
    # Wood grain and wear go through the paint
    PH=os.environ.get('POLYHAVEN','/home/claude/ph'); g=np.asarray(Image.open(glob.glob(PH+'/*/weathered_brown_planks/1k/*diff*')[0]).convert('L')).astype(np.float32)/255; g=g/cv2.GaussianBlur(g,(0,0),60); r=np.asarray(Image.open(glob.glob(PH+'/*/rusty_metal_04/1k/*diff*')[0]).convert('L').resize((N,N))).astype(np.float32)/255
    m=np.zeros((N,N),np.float32); 
    for n in('name','sub','staff','morale','rules'): x,y,w,h=R[n]; m[y:y+h,x:x+w]=1
    out=a*(1+m*(np.clip(g,.55,1.35)-1)*.9)[...,None]; chip=np.clip((r-.55)*5,0,1)*m*.55; out=out*(1-chip[...,None])+np.array([92,70,54.])*g[...,None]*chip[...,None]
    n=np.random.default_rng(3).normal(0,5,(N,N,1)); return np.clip(out+n,0,255).astype(np.uint8),C

S2=[('clinic',0,0,1024,190),('license',0,200,340,250),('cert',350,200,240,180),('eyes',600,200,200,330),('drawer',810,200,210,90),('now',810,300,210,150),('ticket',810,460,120,90),('parts',350,390,240,70),('quiet',0,460,340,110),('ecg',350,470,240,190),('ambulance',0,580,340,80),('price',600,540,250,300),('cross',860,560,160,160),('bag',860,730,120,170),('chart',0,670,300,230),('oxygen',310,670,280,70),('pill1',310,750,130,90),('pill2',450,750,130,90),('push',310,850,270,60),('visit',600,850,250,60)]
def clinic(N):
    s=cairo.ImageSurface(cairo.FORMAT_RGB24,N,N); c=cairo.Context(s); C={n:[x/N,y/N,w/N,h/N] for n,x,y,w,h in S2}; R={n:(x,y,w,h) for n,x,y,w,h in S2}
    def col(h): c.set_source_rgb(*[int(h[i:i+2],16)/255 for i in(1,3,5)])
    def text(t,cx,y,z,h,font='DejaVu Sans',w=None,b=1):
        c.select_font_face(font,0,b); c.set_font_size(z); e=c.text_extents(t)
        if w and e[2]>w: z*=w/e[2]; c.set_font_size(z); e=c.text_extents(t)
        col(h); c.move_to(cx-e[2]/2-e[0],y); c.show_text(t); c.new_path()
    def ground(n,h): x,y,w,hh=R[n]; col(h); c.rectangle(x,y,w,hh); c.fill(); return x,y,w,hh
    def plus(cx,cy,r,h,dim=False):
        """Two sticking plasters, crossed. (The red cross belongs to the Red Cross.)"""
        for turn in(.785,-.785):
            c.save(); c.translate(cx,cy); c.rotate(turn); q=r*.36; c.new_path(); c.arc(r-q,0,q,-1.571,1.571); c.arc(-r+q,0,q,1.571,4.713); c.close_path(); col('#8c3f1c' if dim else '#e08a5c'); c.fill_preserve(); col('#5a2510' if dim else '#a85a34'); c.set_line_width(max(1.5,r*.035)); c.stroke(); col('#a9825c' if dim else '#f4d9b8'); c.rectangle(-q*.95,-q*.8,q*1.9,q*1.6); c.fill(); col('#a85a34')
            for sx in(-1,1):
                for i in range(2):
                    for j in(-1,1): c.arc(sx*(r*.56+i*r*.17),j*q*.4,r*.03,0,7); c.fill()
            c.restore()
    x,y,w,h=ground('clinic','#efe6d2'); col('#a8301f'); c.set_line_width(6); c.rectangle(x+13,y+13,w-26,h-26); c.stroke(); text('WALK-IT-OFF CLINIC',560,y+118,84,'#a8301f','Rye',760,0); text('Dr. Maybe  ·  falls, bangs, regrets',560,y+158,27,'#5a4a3c','DejaVu Serif',740,0); plus(100,y+95,62,'')
    x,y,w,h=ground('license','#efe4c4'); col('#8a7448'); c.set_line_width(4); c.rectangle(x+12,y+12,w-24,h-24); c.stroke(); text('MEDICAL LICENSE',x+170,y+62,30,'#3a2c1c','Rye',290,0); text('This certifies that Dr. Maybe',x+170,y+104,17,'#3a2c1c','DejaVu Serif',290,0); text('probably can.',x+170,y+130,17,'#3a2c1c','DejaVu Serif',290,0); text('Valid until: last time',x+170,y+176,15,'#3a2c1c','DejaVu Serif',290,0)
    c.save(); c.translate(x+215,y+170); c.rotate(-.28); col('#c0261a'); c.set_line_width(5); c.rectangle(-95,-32,190,58); c.stroke(); text('EXPIRED',0,14,40,'#c0261a','DejaVu Sans',170); c.restore()
    x,y,w,h=ground('cert','#f2ead2'); text('BEST EFFORT',x+120,y+70,26,'#24507a','Rye',200,0); text('awarded to',x+120,y+100,14,'#4a4a4a','DejaVu Serif',200,0); text('everyone involved',x+120,y+128,18,'#24507a','DejaVu Serif',200,0)
    x,y,w,h=ground('eyes','#f4f1e6')
    for i,(t,z) in enumerate((('I',58),('F  Y',44),('O U C',34),('A N R E',27),('A D T H I',21),('S  Y O U',16),('A R E   F I N E',12),('go home',9))): text(t,x+100,y+[64,116,160,196,226,252,274,292][i],z,'#1c1c20','DejaVu Serif',180)
    x,y,w,h=ground('drawer','#e8c23a'); text('DO NOT OPEN',x+105,y+44,24,'#2a1c10',w=190); text('(I mean it. Again.)',x+105,y+70,14,'#2a1c10','DejaVu Serif',190,0)
    x,y,w,h=ground('now','#16181a'); text('NOW SERVING',x+105,y+36,19,'#d8d8d0',w=190); text('0003',x+105,y+116,62,'#ff5a3a','DejaVu Sans Mono',180)
    x,y,w,h=ground('ticket','#f2ead2'); text('4016',x+60,y+58,34,'#2a2a2a','DejaVu Sans Mono',100)
    x,y,w,h=ground('parts','#c9b48a'); text('SPARE PARTS',x+120,y+36,25,'#3a2416','Rye',220,0); text('(washed, mostly)',x+120,y+58,13,'#3a2416','DejaVu Serif',220,0)
    x,y,w,h=ground('quiet','#dfe9e4'); text('QUIET PLEASE',x+170,y+46,34,'#1f5c4a','Rye',300,0); text('Scream into the pillow provided.',x+170,y+82,16,'#1f5c4a','DejaVu Serif',300,0)
    x,y,w,h=ground('ecg','#04140e'); c.set_line_width(1); col('#0c3a2a')
    for i in range(0,241,24): c.move_to(x+i,y); c.line_to(x+i,y+190); c.move_to(x,y+min(i,190)); c.line_to(x+240,y+min(i,190))
    c.stroke(); col('#54ffa8'); c.set_line_width(3.4); c.move_to(x,y+96); 
    for b in range(3):
        for dx,dy in((22,0),(30,-9),(38,0),(44,9),(50,-62),(57,38),(64,0),(80,0)): c.line_to(x+b*80+dx,y+96+dy)
    c.stroke(); text('PULSE: YES',x+66,y+170,17,'#54ffa8','DejaVu Sans Mono',110); text('HUMMING: A BIT',x+176,y+170,13,'#ffd05a','DejaVu Sans Mono',112)
    x,y,w,h=ground('ambulance','#a8301f'); text('AMBULANCE',x+170,y+42,32,'#f6efe0',w=300); text('(needs a push)',x+170,y+66,15,'#f6efe0','DejaVu Serif',300,0)
    x,y,w,h=ground('price','#f0ead8'); text('PRICES',x+125,y+42,30,'#a8301f','Rye',220,0)
    for i,t in enumerate(('Bandage ........ 4','Second opinion . 9','First opinion . 15','New knee ...... 80','Old knee ...... 40','Sticker ..... free')): text(t,x+125,y+84+i*34,17,'#2a2a30','DejaVu Sans Mono',222,0)
    x,y,w,h=ground('cross','#a39d90'); plus(x+80,y+80,66,'',True) # it shines, so it's painted darker
    x,y,w,h=ground('bag','#d9e6e2'); text('BROWN',x+60,y+54,24,'#5a3a1c','Rye',100,0); text('500 ml',x+60,y+80,14,'#3a3a3a','DejaVu Sans',100,0); text('from Gus',x+60,y+104,13,'#3a3a3a','DejaVu Serif',100,0)
    x,y,w,h=ground('chart','#efe9d8'); text('THE HUMAN BODY',x+150,y+34,21,'#2a2a30','DejaVu Serif',270); col('#c98f6b'); c.arc(x+88,y+72,17,0,7); c.fill(); c.rectangle(x+70,y+92,36,58); c.rectangle(x+52,y+94,14,56); c.rectangle(x+110,y+94,14,56); c.rectangle(x+70,y+152,15,60); c.rectangle(x+91,y+152,15,60); c.fill(); c.set_line_width(1.5)
    for yy,t in((72,'thinks'),(108,'beats'),(136,'gurgles'),(186,'gets you here')): col('#2a2a30'); c.move_to(x+112,y+yy); c.line_to(x+168,y+yy); c.stroke(); text(t,x+226,y+yy+5,15,'#2a2a30','DejaVu Serif',110,0)
    x,y,w,h=ground('oxygen','#2f6a48'); text('OXYGEN (GREEN)',x+140,y+32,22,'#f0f0e0',w=250); text('NOT OXYGEN (RED)',x+140,y+58,16,'#ffd0c0',w=250)
    x,y,w,h=ground('pill1','#f3efe2'); text('FOR PAIN',x+65,y+40,20,'#a8301f',w=116); text('causes it',x+65,y+66,14,'#444444','DejaVu Serif',110,0)
    x,y,w,h=ground('pill2','#dfeaf0'); text('PLACEBO',x+65,y+40,20,'#24507a',w=116); text('extra strong',x+65,y+66,14,'#444444','DejaVu Serif',110,0)
    x,y,w,h=ground('push','#efe6d2'); text('DOOR STICKS. SO DO WE.',x+135,y+38,18,'#5a3a2c','DejaVu Serif',250)
    x,y,w,h=ground('visit','#24507a'); text('VISITING HOURS: WHY',x+125,y+38,18,'#eaf6ff','DejaVu Sans',230)
    a=np.frombuffer(bytes(s.get_data()),np.uint8).reshape(N,N,4)[:,:,2::-1].astype(np.float32).copy(); PH=os.environ.get('POLYHAVEN','/home/claude/ph'); r=np.asarray(Image.open(glob.glob(PH+'/*/rusty_metal_04/1k/*diff*')[0]).convert('L').resize((N,N))).astype(np.float32)/255; m=np.zeros((N,N),np.float32)
    for n in('clinic','ambulance','quiet','oxygen','drawer'): x,y,w,h=R[n]; m[y:y+h,x:x+w]=1
    chip=np.clip((r-.6)*5,0,1)*m*.5; a=a*(1-chip[...,None])+np.array([110,86,66.])*chip[...,None]; return np.clip(a+np.random.default_rng(3).normal(0,4,(N,N,1)),0,255).astype(np.uint8),C

S3=[('storename',0,0,1024,190),('refunds',0,200,300,90),('back5',0,300,300,130),('sale',310,200,340,230),('open3',660,200,360,90),('looking',660,300,175,130),('bags',845,300,175,130),('tux',0,440,200,250),('hats',210,440,250,110),('tache',210,560,250,250),('shades',470,440,250,110),('warranty',470,560,250,330),('lunch',730,440,140,120),('choco',880,440,140,120),('form27',730,570,140,190),('axes',880,570,140,80),('fitting',880,660,140,100),('break3',730,770,290,120),('beans',0,700,100,100),('water3',105,700,100,100),('soup',0,810,100,100),('paste',105,810,100,100),('fresh',210,820,250,70),('month',0,920,200,104),('flowers',210,900,250,60),('fits',470,900,250,60),('barcode',730,900,140,60),('sold',880,900,140,60)]
def store(N):
    s=cairo.ImageSurface(cairo.FORMAT_RGB24,N,N); c=cairo.Context(s); C={n:[x/N,y/N,w/N,h/N] for n,x,y,w,h in S3}; R={n:(x,y,w,h) for n,x,y,w,h in S3}; SE,SA,RY='DejaVu Serif','DejaVu Sans','Rye'
    def col(h): c.set_source_rgb(*[int(h[i:i+2],16)/255 for i in(1,3,5)])
    def text(t,cx,y,z,h,font=SA,w=None,b=1):
        c.select_font_face(font,0,b); c.set_font_size(z); e=c.text_extents(t)
        if w and e[2]>w: z*=w/e[2]; c.set_font_size(z); e=c.text_extents(t)
        col(h); c.move_to(cx-e[2]/2-e[0],y); c.show_text(t); c.new_path()
    def ground(n,h,*lines,edge=None):
        """lines: (words, height from the top, size, color, font, bold)"""
        x,y,w,hh=R[n]; col(h); c.rectangle(x,y,w,hh); c.fill()
        if edge: col(edge); c.set_line_width(4); c.rectangle(x+9,y+9,w-18,hh-18); c.stroke()
        for t,dy,z,k,f,b in lines: text(t,x+w/2,y+dy,z,k,f,w-(30 if edge else 14),b)
        return x,y,w,hh
    RED,INK,CR,BL,TE='#a8301f','#2a2420','#efe6d2','#24507a','#1d4a48'
    ground('storename',TE,('COMPANY STORE',112,92,'#f0dfae',RY,0),('Everything you need, at prices you’ll remember',158,27,'#d8cfae',SE,0),edge='#c9a24e')
    ground('refunds',RED,('REFUNDS',62,50,CR,RY,0)); ground('back5',CR,('BACK IN',48,30,INK,SA,1),('5 YEARS',98,46,RED,SA,1))
    ground('sale','#e8c23a',('SALE!',84,76,RED,RY,0),('WAS 10',140,38,INK,SA,1),('NOW 12',196,48,RED,SA,1)); ground('open3',CR,('YES, WE’RE OPEN',42,32,BL,SA,1),('So is your wallet.',72,20,INK,SE,0))
    ground('looking',CR,('LOOKING',42,26,INK,SA,1),('3 credits',88,34,RED,RY,0),('(was a joke)',114,14,INK,SE,0)); ground('bags',CR,('BAGS: 8',50,32,INK,SA,1),('The bag is for',86,16,INK,SE,0),('the receipt.',108,16,INK,SE,0))
    ground('tux','#f2ead2',('TUXEDO',64,38,INK,RY,0),('barely',104,24,INK,SE,0),('haunted',132,24,INK,SE,0),('220',196,48,RED,SA,1),('Do not make eye contact.',228,12,INK,SE,0),edge='#8a7448')
    ground('hats','#e8c23a',('HARD HATS  30',48,29,INK,SA,1),('Protects your image.',84,19,INK,SE,0)); ground('shades','#1c1c22',('EXECUTIVE SHADES  45',46,22,'#f0dfae',SA,1),('Management wears two pairs.',82,16,'#d8cfae',SE,0))
    x,y,w,h=ground('tache','#f2ead2',('PREMIUM MOUSTACHES',40,20,INK,RY,0),('60 each. No returns. No questions.',232,13,INK,SE,0))
    for i in range(3):
        for j,k in enumerate(('#2a1c14','#7a4a24')):
            cx,cy=x+68+j*114,y+78+i*50; col(k); c.new_path(); q=1-.12*i; c.move_to(cx,cy-6*q)
            for sx in(1,-1): c.move_to(cx,cy-6*q); c.curve_to(cx+sx*14*q,cy-20*q,cx+sx*30*q,cy-2*q,cx+sx*(44 if i!=1 else 40)*q,cy-(12 if i!=1 else -10)*q); c.curve_to(cx+sx*36*q,cy+14*q,cx+sx*12*q,cy+16*q,cx,cy+5*q); c.close_path()
            c.fill()
    ground('warranty',BL,('EXTENDED',58,34,'#eaf6ff',SA,1),('WARRANTY',98,34,'#eaf6ff',SA,1),('+25 health',150,28,'#ffd27a',SA,1),('Covers most of what will',196,16,'#cfe2f0',SE,0),('happen to you.',218,16,'#cfe2f0',SE,0),('150',276,46,'#ffd27a',SA,1),('Small print: all of it.',310,11,'#cfe2f0',SE,0))
    ground('lunch','#d8642c',('MOTIVATIONAL',38,17,'#fff2d8',SA,1),('LUNCH',70,30,'#fff2d8',RY,0),('Don’t ask.',100,14,'#fff2d8',SE,0)); ground('choco','#5a2c1c',('CHOCOLATES',50,18,'#f0cf8a',RY,0),('mostly',84,18,'#f0cf8a',SE,0))
    x,y,w,h=ground('form27','#f6f2e6',('FORM 27',38,24,INK,SA,1),('LAST ONE',172,20,RED,SA,1)); col('#8a8478'); [c.rectangle(x+16,y+56+i*13,108-(i%3)*18,2) for i in range(7)]; c.fill()
    ground('axes',CR,('AXES',42,34,RED,RY,0),('In case of no emergency.',66,11,INK,SE,0)); ground('fitting',CR,('FITTING ROOM',42,18,INK,SA,1),('Nothing fits.',76,17,INK,SE,0))
    ground('break3',CR,('YOU BREAK IT,',36,24,INK,SA,1),('YOU OWE IT,',66,24,INK,SA,1),('YOU STAY.',100,30,RED,SA,1))
    for n,g,i,t,u in(('beans','#c4452c','#ffe9c0','BEANS','allegedly'),('water3','#3a7a9a','#eaf6ff','WATER','just add water'),('soup','#e0b040','#3a2010','SOUP','40% soup'),('paste','#6a8a4a','#f4f0d8','PASTE','(lunch)')): ground(n,g,(t,50,26,i,RY,0),(u,80,14,i,SE,0))
    ground('fresh','#2f6a48',('FRESH(ISH)',48,38,'#f0f0e0',RY,0)); ground('month',CR,('EMPLOYEE OF THE MONTH',30,13,INK,SA,1),('NESSA',64,30,BL,RY,0),('(There is one employee.)',90,12,INK,SE,0)); ground('flowers','#f2d8e0',('FLOWERS  15',28,22,'#8a2c4a',SA,1),('plastic, eternal',50,15,'#8a2c4a',SE,0))
    ground('fits',CR,('ONE SIZE FITS MOST',26,19,INK,SA,1),('MOST FITS BADLY',50,19,RED,SA,1)); x,y,w,h=ground('barcode','#f6f2e6'); rg=np.random.default_rng(5); col('#1c1c20'); q=x+10
    while q<x+126: b=int(rg.integers(1,5)); c.rectangle(q,y+8,b,38); q+=b+int(rg.integers(2,5))
    c.fill(); ground('sold',RED,('SOLD (9)',40,26,CR,SA,1))
    a=np.frombuffer(bytes(s.get_data()),np.uint8).reshape(N,N,4)[:,:,2::-1].astype(np.float32).copy(); PH=os.environ.get('POLYHAVEN','/home/claude/ph'); r=np.asarray(Image.open(glob.glob(PH+'/*/rusty_metal_04/1k/*diff*')[0]).convert('L').resize((N,N))).astype(np.float32)/255; m=np.zeros((N,N),np.float32)
    for n in('storename','refunds','sale','fresh','axes'): x,y,w,h=R[n]; m[y:y+h,x:x+w]=1
    chip=np.clip((r-.6)*5,0,1)*m*.5; a=a*(1-chip[...,None])+np.array([110,86,66.])*chip[...,None]; return np.clip(a+np.random.default_rng(3).normal(0,4,(N,N,1)),0,255).astype(np.uint8),C

# ── The bunkhouse and the regional office. Here every sign says where it goes by itself: next to the last one ──
class Sheet:
    def __init__(s,N): s.N=N; s.s=cairo.ImageSurface(cairo.FORMAT_RGB24,N,N); s.c=cairo.Context(s.s); s.at=[0,0,0]; s.S={}
    def col(s,h): s.c.set_source_rgb(*[int(h[i:i+2],16)/255 for i in(1,3,5)])
    def sign(s,k,w,h,bg,*L,edge=None):
        """L: (words, height from the top, size, color, font, bold)"""
        if s.at[0]+w>s.N: s.at=[0,s.at[1]+s.at[2]+3,0]
        x,y=s.at[0],s.at[1]; s.at[0]+=w+3; s.at[2]=max(s.at[2],h); assert y+h<=s.N,k; s.S[k]=[x/s.N,y/s.N,w/s.N,h/s.N]; c=s.c; s.col(bg); c.rectangle(x,y,w,h); c.fill()
        if edge: s.col(edge); c.set_line_width(3); c.rectangle(x+7,y+7,w-14,h-14); c.stroke()
        for t,dy,z,k2,f,b in L:
            c.select_font_face(f,0,b); c.set_font_size(z); e=c.text_extents(t); mx=w-(32 if edge else 12)
            if e[2]>mx: c.set_font_size(z*mx/e[2]); e=c.text_extents(t)
            s.col(k2); c.move_to(x+w/2-e[2]/2-e[0],y+dy); c.show_text(t); c.new_path()
        return x,y,w,h
    def done(s): return np.clip(np.frombuffer(bytes(s.s.get_data()),np.uint8).reshape(s.N,s.N,4)[:,:,2::-1].astype(np.float32)+np.random.default_rng(3).normal(0,3,(s.N,s.N,1)),0,255).astype(np.uint8),s.S
SF,SR,RYE_='DejaVu Sans','DejaVu Serif','Rye'; RED_,INK_,CR_,BL_,GO_='#a8301f','#2a2420','#efe6d2','#24507a','#ffd27a'
def bunkhouse(N):
    q=Sheet(N); s=q.sign
    s('bunkname',1024,176,'#3f2c42',('BUNKHOUSE',103,92,'#e9d3a2',RYE_,0),('Sleep is a privilege',148,30,'#d8c39a',SR,0),edge='#b98f4e')
    s('filed',760,126,BL_,('YOU ARE FILED UNDER:  TIRED',80,46,'#eaf6ff',SF,1)); s('lights',250,96,'#e8c23a',('LIGHTS OUT',40,32,INK_,SF,1),('when the coin runs out',72,18,INK_,SR,0))
    s('rate',330,410,CR_,('SLEEP',72,66,RED_,RYE_,0),('1 hour ........ 8',134,30,INK_,SR,0),('8 hours ..... 80',178,30,INK_,SR,0),('Dreams ..... 5 ea.',222,30,INK_,SR,0),('Snoring ..... free',266,30,INK_,SR,0),('(to the snorer)',296,19,INK_,SR,0),('Weekends: see Form 0',360,22,RED_,SF,1),edge='#8a7448')
    s('shared',330,130,CR_,('DRAWER 7 IS SHARED',48,30,RED_,SF,1),('by three people. Take turns.',90,21,INK_,SR,0)); s('wakeup',330,150,'#101418',('WAKE-UP CALL',50,26,'#ff8a4a',SF,1),('04:00',118,60,'#ff5a2a','DejaVu Sans Mono',1))
    s('closeit',330,120,'#e8c23a',('MIND YOUR FINGERS',48,30,INK_,SF,1),('Drawers close at eight. All of them.',86,18,INK_,SR,0)); s('lost',220,190,'#dcc596',('LOST',56,48,'#3a2416',RYE_,0),('ONE NIGHT’S SLEEP',92,20,'#3a2416',SF,1),('Reward: a smaller one.',124,16,'#3a2416',SR,0),('Ask for number 11.',166,16,RED_,SR,0))
    s('dream',330,110,BL_,('DREAM RESPONSIBLY',50,28,'#eaf6ff',SF,1),('Your dreams belong to ConEv. See clause 9.',82,15,'#a8cbe4',SF,0))
    for i in range(30): s(f'n{i+1}',60,45,'#eaf0f2',(str(i+1),36,35,INK_,SF,1))
    return q.done()
def office(N):
    q=Sheet(N); s=q.sign; c=q.c; col=q.col
    s('officename',1024,126,BL_,('CONSOLIDATED EVERYTHING',76,62,'#eaf6ff',SF,1),('REGIONAL OFFICE   ·   We’re here to be here',108,21,'#a8cbe4',SF,0),edge='#eaf6ff')
    for i in range(12): s(f'd{i+1}',72,54,'#eaf0f2',(str(i+1),43,38,INK_,SF,1))
    s('manager',470,94,'#1c1c22',('REGIONAL MANAGER',44,34,GO_,RYE_,0),('By appointment. There are no appointments.',74,16,'#d8cfae',SR,0)); s('synergy',430,184,BL_,('TOGETHER WE ARE',56,28,'#a8cbe4',SF,0),('REPLACEABLE',116,54,'#eaf6ff',SF,1),('ConEv · Morale Department',156,17,'#a8cbe4',SF,0))
    x,y,w,h=s('portrait',270,350,'#d8c9a0'); col('#33475c'); c.rectangle(x+15,y+15,w-30,h-30); c.fill(); col('#aebac4'); c.rectangle(x+84,y+70,102,94); c.fill(); col('#1c2a36'); c.move_to(x+38,y+334); c.line_to(x+70,y+190); c.line_to(x+200,y+190); c.line_to(x+232,y+334); c.fill(); col('#ff5a2a'); [c.rectangle(x+k,y+101,22,9) for k in(102,145)]; c.fill(); col('#6a7a88'); c.rectangle(x+106,y+136,58,10); c.fill(); col(CR_); c.move_to(x+109,y+190); c.line_to(x+161,y+190); c.line_to(x+135,y+254); c.fill(); col(RED_); c.move_to(x+127,y+190); c.line_to(x+143,y+190); c.line_to(x+148,y+260); c.line_to(x+135,y+280); c.line_to(x+122,y+260); c.fill()
    x,y,w,h=s('graph',360,244,'#f4f2ea',('MORALE',34,25,INK_,SF,1)); col('#b8b4a8'); [c.rectangle(x+32,y+52+i*32,w-58,1.5) for i in range(6)]; c.fill(); col(RED_); c.set_line_width(6); c.move_to(x+38,y+76); [c.line_to(x+38+i*45,y+k) for i,k in enumerate((76,108,102,146,160,192,212))]; c.stroke()
    s('screen',190,140,'#0c2a20',('PLEASE HOLD',58,24,'#7dffb0','DejaVu Sans Mono',1),('hour 6',94,20,'#7dffb0','DejaVu Sans Mono',0)); s('screen2',190,140,'#0c1c2a',('LOADING',52,24,'#8fd0ff','DejaVu Sans Mono',1),('99 %',84,24,'#8fd0ff','DejaVu Sans Mono',1),('since March',114,15,'#8fd0ff','DejaVu Sans Mono',0))
    x,y,w,h=s('paper',116,152,'#f6f2e6',('FORM 1',28,19,INK_,SF,1)); col('#8a8478'); [c.rectangle(x+12,y+44+i*12,92-(i%3)*18,2) for i in range(8)]; c.fill()
    s('water',230,150,'#eaf6ff',('WATER',50,40,BL_,SF,1),('10 credits to look',86,20,INK_,SR,0),('20 to be seen looking',118,17,INK_,SR,0)); s('ideas',230,90,'#2f6a48',('SUGGESTIONS',42,28,'#f0f0e0',SF,1),('Thank you. Both of you.',72,15,'#f0f0e0',SR,0))
    s('days',300,200,'#f4f2ea',('DAYS WITHOUT',42,25,INK_,SF,1),('A COMPLAINT',72,25,INK_,SF,1),('0',156,76,RED_,SF,1),('(new record)',184,16,INK_,SR,0),edge=BL_); s('waithere',440,88,CR_,('PLEASE WAIT HERE. AND THERE.',54,25,INK_,SF,1)); s('formsof',240,56,CR_,('FORMS ABOUT FORMS',36,19,INK_,SF,1))
    return q.done()
