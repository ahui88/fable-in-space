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
