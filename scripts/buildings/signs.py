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
