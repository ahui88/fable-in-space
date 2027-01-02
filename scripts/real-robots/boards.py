from PIL import Image,ImageDraw,ImageFont
O='out/'; f=lambda s,b=1: ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-'+('Bold' if b else 'Regular')+'.otf',s); BG=(18,19,25); W_=(240,232,214); G=(160,162,172); OR=(255,164,72)
T=dict(A=('Old office machines','A cash register, a desk-fan camera, a filing cabinet and a safe. Chipped paint, bolts, springs.'),B=('Machines in real clothes','Bare metal inside a real blazer, uniform and suit. The cloth is from photographs and bends with them.'),C=('This year’s model','A company product: glossy shells and screens for faces. The salesman smiles while he hits you.'))
for i,(k,(t,s)) in enumerate(T.items()):
    im=Image.new('RGB',(1920,1640),BG); d=ImageDraw.Draw(im); d.text((40,26),k,font=f(58),fill=OR); d.text((98,26),t,font=f(58),fill=W_); d.text((40,104),s,font=f(26,0),fill=G)
    l=Image.open(f'{O}{k}-line.png').convert('RGB'); im.paste(l.resize((1840,881),3),(40,154))
    for j,(q,n) in enumerate((('rusher','Rusher (sales)'),('drone','HR drone'),('shield','Compliance officer'),('boss','Regional Manager'))): x=40+j*463; im.paste(Image.open(f'{O}{k}-close-{q}.png').convert('RGB').resize((451,451),3),(x,1048)); d.text((x,1510),n,font=f(27),fill=W_)
    d.text((40,1570),'Studio pictures of the models. Sizes match the game: the salesman is 1.5 m, the manager 3 m.',font=f(22,0),fill=G); im.save(f'/home/claude/robots-{i+1}-{t.lower().replace("’","").replace(" ","-")}.jpg',quality=90)
im=Image.new('RGB',(1920,2560),BG); d=ImageDraw.Draw(im); d.text((40,26),'How they look while you play',font=f(50),fill=W_); d.text((40,92),'A real picture of the preview’s street, with the new robots placed into it at true size and distance.',font=f(26,0),fill=G); B=(330,150,1690,1000)
y=150
for k,(t,_) in T.items():
    s=Image.open(f'{O}{k}-street-on.png').convert('RGB').crop((250,130,1650,725)); s=s.resize((1840,782),3); im.paste(s,(40,y)); d.rounded_rectangle((56,y+16,56+d.textlength(k+'  '+t,font=f(32))+36,y+74),10,fill=BG); d.text((74,y+25),k,font=f(32),fill=OR); d.text((112,y+25),t,font=f(32),fill=W_); y+=798
im.save('/home/claude/robots-4-in-the-street.jpg',quality=90)
