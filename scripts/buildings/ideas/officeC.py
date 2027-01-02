# THE LONG WALK: an empty room, a carpet, and a desk at the end of it
from base import *
W,D,CE=5.6,11.0,5.0; room(W,D,CE,'navy','navy','stone','cream',mid=1.3,step=50,beams='brass')
for x in(-1.6,-3.9,-6.2,-8.5):
    for s in(-1,1):
        y=s*(W-1.05); lathe('in',[(.42,0),(.42,.12),(.33,.2),(.29,.3),(.25,4.2),(.31,4.3),(.42,4.42),(.42,4.6)],(x,y,F),'cloth',24); lathe('in',[(.335,.2),(.35,.24),(.31,.29)],(x,y,F),'brass',24); lathe('in',[(.28,4.18),(.36,4.26),(.32,4.33)],(x,y,F),'brass',24)
        lathe('in',[(0,-.02),(.1,0),(.16,.12),(.14,.14)],(x,s*(W-TH-.18),2.6),'brass',12); lathe('in',[(0,.1),(.07,.13),(.06,.2),(0,.24)],(x,s*(W-TH-.18),2.6),'top',10,glow=7)
for s in(-1,1): board('in',(D-.3,.5,.3),(-D/2,s*(W-1.05),CE-.15),'cloth',seg=1)
# the carpet, and where you have to stand
board('in',(D-3.2,1.9,.014),(-D/2+1.2,0,F+.008),'carpet',seg=1,cut=.004)
for s in(-1,1): board('in',(D-3.2,.06,.018),(-D/2+1.2,s*.84,F+.009),'brass',seg=1,cut=.003)
# the platform
for k in range(3): board('in',(3.4-.35*k,7.2-.7*k,.17),(-D+TH+1.7-.17*k,0,F+.085+.17*k),'stone' if k<2 else 'top',seg=1,cut=.01); board('in',(.02,7.2-.7*k,.02),(-D+TH+3.4-.345*k,0,F+.16+.17*k),'brass',seg=1)
Z=F+.51; DX=-D+TH+1.75
board('in',(1.35,4.4,.12),(DX,0,Z+1.18),'panel',seg=.8,cut=.03,grain=1); board('in',(1.15,4.1,1.12),(DX,0,Z+.56),'panel',seg=.6,cut=.03,grain=2); board('in',(.03,4.12,.05),(DX+.585,0,Z+.2),'brass',seg=1); board('in',(.03,4.12,.05),(DX+.585,0,Z+1.0),'brass',seg=1)
for y in(-1.6,-.8,0,.8,1.6): board('in',(.04,.62,.62),(DX+.58,y,Z+.6),'beam',cut=.012)
on_wall('manager',DX+.615,0,Z+.42,1.9,.375,'+x')
# the chair: more of a throne
board('in',(.25,1.35,2.5),(-D+TH+.55,0,Z+1.5),'quilt',cut=.09,grain=2); board('in',(.3,1.55,.14),(-D+TH+.55,0,Z+2.8),'brass',cut=.03); [board('in',(.34,.11,2.7),(-D+TH+.55,s*.72,Z+1.4),'brass',cut=.03,grain=2) for s in(-1,1)]
for j,(x,y) in enumerate(((.1,1.3),(.1,1.62),(-.05,1.45))): 
    for k in range((26,14,33)[j]): board('in',(.3,.22,.012),(DX+x+r(-.015,.015),y+r(-.015,.015),Z+1.247+k*.0125),'cloth' if k%5 else 'canvas',turn=(0,0,r(-.12,.12)),cut=.001)
thing('in','vintage_oil_lamp',(DX+.1,-1.55,Z+1.24),keep=.5,scale=1.2); thing('in','CashRegister_01',(DX+.05,.75,Z+1.24),yaw=math.pi/2,keep=.4,scale=.8); thing('in','Megaphone_01',(DX+.2,-.75,Z+1.24),yaw=.4,keep=.4)
# your seat
thing('in','metal_stool_01',(-6.1,0,F+.015),yaw=.7,keep=.5,scale=.62); on_wall('wait',-5.0,-1.9,F+.95,1.15,.24,'+x'); [rod('in',[(-5.02,-1.9+q*.5,F),(-5.02,-1.9+q*.5,F+1.2)],.014,'brass',8) for q in(-1,1)]
# himself
on_wall('portrait',-D+TH+.04,0,Z+2.95-.0,1.35,1.4,'+x','brass') if False else None
for s in(-1,1): on_wall('portrait',-D+TH+.04,s*2.35,2.1,1.35,1.8,'+x','brass'); drape('in',[(-D+TH+.12,s*3.35-.32),(-D+TH+.12,s*3.35+.32)],F+.55,CE-.25,'quilt',wave=.2,deep=.05)
board('in',(.06,5.0,.62),(-D+TH+.05,0,4.42),'navy',cut=.02); on_wall('officename',-D+TH+.085,0,4.13,4.8,.59,'+x','brass')
rod('in',[(-5.6,0,CE),(-5.6,0,4.1)],.02,'brass',8)
for a in range(10): q=a*math.pi/5; x,y=-5.6+.75*math.cos(q),.75*math.sin(q); rod('in',[(-5.6,0,4.05),(-5.6+.4*math.cos(q),.4*math.sin(q),3.85),(x,y,3.95)],.014,'brass',6); lathe('in',[(0,.0),(.04,.03),(.035,.11),(0,.16)],(x,y,3.96),'top',8,glow=8)
LAMPS=dict(a=[(-5.6,0,3.7,150,(1,.8,.56))]+[(x,s*(W-TH-.42),2.95,24,WARM) for x in(-1.6,-3.9,-6.2,-8.5) for s in(-1,1)]+[(DX+1.5,0,4.2,90,(1,.86,.7)),(-1.2,0,4.2,50,(1,.85,.7))])
EXPOSURE=.8; VIEW=((-.35,.75,1.65),(-9.5,-.1,2.0),1.2); TITLE='C  The long walk'
