# One tall sheet per look: readable on a phone.
from PIL import Image,ImageDraw,ImageFont
import subprocess
ff=lambda q:subprocess.run(['fc-match','-f','%{file}',q],capture_output=True,text=True).stdout
DI,IN=ff('Archivo Black'),ff('Inter'); O='/home/claude/casino-lab/out/'
T=dict(A=('A','Neon after rain','Black marble, bent glass, everything reflects',('The way in','The casino floor','The High Roller Pit: The House is a wall of LEDs')),
 B=('B','Faded glory','Worn carpet, old wallpaper, every fifth bulb dead',('The way in','The casino floor: the carpet is worn where people queue to leave','The High Roller Pit: The House is an old bulb scoreboard')),
 C=('C','The palace','Marble, velvet and a lot of gold, all of it on credit',('The way in','The casino floor','The High Roller Pit: The House is a wall of gold discs')))
T=dict(D=('D','The lake','A villa, dancing fountains, glass and flowers',('The way in: the fountains dance on both sides','The casino floor: silk awnings, mosaic, and a cloud of glass. Each piece is an unpaid bill','The High Roller Pit: The House is a face in falling water')))
for L,(k,t,s,cs) in T.items():
    W,h=1280,720; H=150+3*(h+64)+10; im=Image.new('RGB',(W,H),(16,12,20)); d=ImageDraw.Draw(im); d.text((34,28),f'{k}: {t}',font=ImageFont.truetype(DI,62),fill=(255,214,140)); d.text((36,102),s,font=ImageFont.truetype(IN,33),fill=(226,216,226))
    for i,(v,c) in enumerate(zip(('way','floor','pit'),cs)): y=156+i*(h+64); im.paste(Image.open(f'{O}{L}-{v}.png').resize((W,h)),(0,y)); d.text((36,y+h+10),c,font=ImageFont.truetype(IN,29),fill=(200,188,204))
    im.save(f'/home/claude/casino-{k}-{t.lower().replace(" ","-")}.jpg',quality=90)
