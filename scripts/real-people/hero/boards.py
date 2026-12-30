from PIL import Image,ImageDraw,ImageFont
O='/home/claude/hero-lab/out/F-'; f=lambda s,b=1: ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-'+('Bold' if b else 'Regular')+'.otf',s); BG=(18,19,25); W_=(240,232,214); G=(160,162,172); OR=(255,164,72)
def pic(k,w,h,box=None):
    im=Image.open(O+k+'.png').convert('RGB'); 
    if box: im=im.crop(tuple(int(v*s) for v,s in zip(box,(im.width,im.height)*2)))
    r=max(w/im.width,h/im.height); im=im.resize((round(im.width*r),round(im.height*r)),3); x=(im.width-w)//2; y=(im.height-h)//2; return im.crop((x,y,x+w,y+h))
def page(w,h,title,sub): im=Image.new('RGB',(w,h),BG); d=ImageDraw.Draw(im); d.text((40,30),title,font=f(44),fill=W_); d.text((40,88),sub,font=f(23,0),fill=G); return im,d
# 1. Ages
im,d=page(1920,1430,'Growing old','Same man, 22 to 70. He ages with the experience you spend, as in the game now.')
for r,(L,t,ks) in enumerate((('A','Ages well. Trimmed beard, laugh lines.',('age-a22','age-A38','age-A54','age-A70')),('B','Space takes its toll. Weathered skin, big beard.',('age-a22','age-B38','age-B54','age-B70')))):
    y=140+r*645; d.text((40,y),L,font=f(38),fill=OR); d.text((82,y+9),t,font=f(25,0),fill=W_)
    for i,k in enumerate(ks): im.paste(pic(k,450,565,(.10,.08,.90,.88)),(40+i*463,y+56)); d.text((56+i*463,y+72),('22','38','54','70')[i],font=f(30),fill=W_)
im.save('/home/claude/hero-1-growing-old.jpg',quality=90)
# 2. Good and evil
im,d=page(1920,1345,'Good and evil','Each pair at its strongest. Below: from behind, the way you see him while playing.')
for i,(L,t,s) in enumerate((('A','Halo and horns','Today’s idea, lifelike'),('B','What’s inside shows','Gold seams or glowing cracks'),('C','Customer rating','Five stars, or one'))):
    x=40+i*620; d.text((x,140),L,font=f(38),fill=OR); d.text((x+42,140),t,font=f(29),fill=W_); d.text((x+42,178),s,font=f(21,0),fill=G)
    for j,m in enumerate(('good','evil')): im.paste(pic(f'{L}_{m}',298,410,(.10,.03,.845,.93)),(x+j*304,222)); im.paste(pic(f'{L}_{m}-back',298,660,(.20,.08,.80,1)),(x+j*304,638)); d.rounded_rectangle((x+j*304+8,592,x+j*304+(78 if j==0 else 66),624),6,fill=BG); d.text((x+j*304+17,596),m.capitalize(),font=f(21),fill=W_)
im.save('/home/claude/hero-2-good-and-evil.jpg',quality=90)
# 3. The rest
im,d=page(1920,1510,'Marks, muscles and clothes','One version each: today’s rules, made lifelike.')
for i,(k,t,s,b) in enumerate((('k1','1 knockout','A scar. It’s not his.',(.1,.08,.9,.9)),('k3','3 knockouts','New eye, arm from a fridge',(.08,.1,.95,.98)),('k6','6 knockouts','Shoulder, jaw, antenna',(.05,.06,.97,.98)))): x=40+i*617; im.paste(pic(k,604,640,b),(x,140)); d.text((x+4,790),t,font=f(27),fill=W_); d.text((x+4,824),s,font=f(21,0),fill=G)
for i,(k,t,s,b) in enumerate((('lean','Start','Lean',(0,0,1,1)),('strong','All Strength upgrades','Broad shoulders, big arms',(0,0,1,1)),('tux','Tuxedo','Nessa’s, 220 credits',(.1,.12,.9,1)),('gold','Gold suit','Loud on purpose',(.1,.12,.9,1)))): x=40+i*463; im.paste(pic(k,450,555,b),(x,868)); d.text((x+4,1430),t,font=f(27),fill=W_); d.text((x+4,1464),s,font=f(21,0),fill=G)
im.save('/home/claude/hero-3-marks-and-clothes.jpg',quality=90)
