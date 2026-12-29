# THE OPEN PLAN: a maze of low walls, and a glass box above it
from base import *
W,D,CE=5.6,9.0,3.7; room(W,D,CE,'blue','blue','carpet','cream',mid=F,step=2.2,beams='steel')
def low(a,b,h=1.28):
    (x0,y0),(x1,y1)=a,b; L=math.dist(a,b); s=(L,.06,h-.1) if y0==y1 else (.06,L,h-.1); c=((x0+x1)/2,(y0+y1)/2); g=0 if y0==y1 else 1
    board('in',s,(*c,F+(h+.1)/2),'felt',seg=.8,cut=.01,grain=g); board('in',(L,.075,.045) if g==0 else (.075,L,.045),(*c,F+h+.015),'steel',grain=g,seg=1); board('in',(L,.075,.08) if g==0 else (.075,L,.08),(*c,F+.05),'steel',grain=g,seg=1)
def desk(x,y,yaw,num):
    with Frame((x,y,F),(0,0,yaw)):
        thing('in','metal_office_desk',(0,0,0),scale=.82,only=('metal_office_desk',),skip=('tray_01',)); Z=.655
        board('in',(.44,.40,.36),(-.05,.1,Z+.2),'cloth',cut=.03); board('in',(.36,.02,.28),(-.05,-.105,Z+.21),'top',cut=.004); sign('in',[(-.21,-.118,Z+.1),(.11,-.118,Z+.1),(.11,-.118,Z+.33),(-.21,-.118,Z+.33)],'screen',glow=2); board('in',(.4,.15,.03),(-.05,-.27,Z+.02),'cloth',turn=(.08,0,0))
        for k in range(R.randrange(4,16)): board('in',(.21,.28,.012),(.52+r(-.02,.02),.05+r(-.02,.02),Z+.008+k*.013),'cloth' if k%4 else 'canvas',turn=(0,0,r(-.2,.2)),cut=.001)
        thing('in','desk_lamp_arm_01',(-.6,.12,Z+.08),yaw=2.6,keep=.1) if num%3==1 else thing('in','modified_thermos',(-.52,.0,Z),keep=.3,scale=.8)
        sign('in',[(.3,-.42,Z+.0),(.46,-.42,Z+.0),(.46,-.41,Z+.13),(.3,-.41,Z+.13)],f'n{num}') if False else None
        thing('in','plastic_monobloc_chair_01',(-.02,-.82,0),yaw=r(-.4,.4)+math.pi,keep=.35,scale=.92) if False else thing('in','metal_stool_01',(-.02,-.72,0),yaw=r(0,6),keep=.4,scale=.62)
n=0
for i,x in enumerate((-2.0,-3.9,-5.8)):
    for s in(-1,1):
        for j,y in enumerate((1.9,3.95)):
            n+=1; c=2.0; low((x-.95,s*(y-1.0)),(x-.95,s*(y+1.0))); low((x-.95,s*(y+1.0)),(x+.55,s*(y+1.0))) if j==0 else None; low((x-.95,s*(y-1.0)),(x-.05,s*(y-1.0)))
            desk(x-.5,s*y,math.pi/2,n)
            board('in',(.006,.2,.15),(x-.95+.036,s*(y+.62),F+1.12),'cloth',cut=.001); on_wall(f'n{n}',x-.95+.0405,s*(y+.62),F+1.05,.18,.135,'+x')
            if n%2: on_wall('paper',x-.95+.0405,s*(y-.55),F+.88,.2,.27,'+x')
for x in(-1.2,-3.4,-5.6):
    for y in(-3.4,0,3.4): tube(x,y,CE,1,1.7)
# The glass box, two steps up
GX=-6.95; GZ=F+.55; board('in',(1.9,5.2,.5),(-7.9,0,F+.25),'navy',seg=.9); board('in',(1.95,5.3,.05),(-7.9,0,GZ-.02),'top',seg=.9,grain=1); [board('in',(.3,1.3,.05+.18*k),(GX+.15+.3*(1-k),0,F+.02+.09*k),'top',grain=1) for k in(0,1)]
for y in(-2.6,-1.3,0-.65,.65,1.3,2.6): board('in',(.06,.06,CE-GZ),(GX,y,(CE+GZ)/2),'brass',grain=2,cut=.01)
for z in(GZ+.03,GZ+1.0,2.75): [board('in',(.05,b-a,.05),(GX,(a+b)/2,z),'brass',grain=1) for a,b in(((-2.6,-.65),(.65,2.6)) if z<2.7 else ((-2.6,2.6),))]
for a,b in((-2.6,-.65),(.65,2.6)): sheet('glass',[(GX,a,GZ),(GX,b,GZ),(GX,b,CE),(GX,a,CE)],'top',uv=[(0,0),(1,0),(1,1),(0,1)])
for s in(-1,1): board('in',(1.8,.06,CE-GZ),(GX-.9,s*2.6,(CE+GZ)/2),'navy',seg=.8,grain=2)
board('in',(1.0,2.3,.08),(-7.85,0,GZ+.86),'panel',cut=.02,grain=1); board('in',(.7,1.9,.8),(-7.85,0,GZ+.42),'panel',cut=.02,grain=2,seg=.6); board('in',(.2,1.0,1.7),(-8.45,0,GZ+1.0),'quilt',cut=.08); thing('in','vintage_oil_lamp',(-7.8,.8,GZ+.9),keep=.4); thing('in','Megaphone_01',(-7.7,-.6,GZ+.9),yaw=.5,keep=.4)
on_wall('manager',GX+.05,0,2.83,2.3,.45,'+x',glow=0); on_wall('portrait',-D+TH+.02,0,GZ+1.75,.8,1.05,'+x','brass')
on_wall('graph',-D+TH+.02,-4.1,1.6,1.5,1.02,'+x','steel'); on_wall('synergy',-D+TH+.02,4.2,1.7,1.75,.75,'+x','steel')
# Water, ten credits to look
lathe('in',[(.17,0),(.17,.95),(.13,1.0)],(-1.35,-.55-.0,F),'white',16) if False else None
wx,wy=-7.0+.35,-3.2; board('in',(.34,.34,1.0),(wx,wy,F+.5),'cloth',cut=.03); lathe('glassw',[(.05,1.0),(.06,1.06),(.15,1.12),(.155,1.42),(.13,1.5),(0,1.51)],(wx,wy,F),'top',18); lathe('in',[(0,1.08),(.12,1.13),(.12,1.3),(0,1.3)],(wx,wy,F),'steel',16); on_wall('water',wx+.175,wy,F+.55,.3,.2,'+x')
thing('in','WetFloorSign_01',(-6.3,.75,F),yaw=1.2); thing('in','security_camera_01',(-.9,-5.2,3.2),yaw=.5,keep=.5)
LAMPS=dict(a=[(x,y,CE-.3,52,COOL) for x in(-1.2,-3.4,-5.6) for y in(-3.4,0,3.4)]+[(-7.7,0,3.2,45,WARM)])
EXPOSURE=.45; VIEW=((-.35,.25,2.15),(-6.8,-.05,1.35),1.36); TITLE='B  The open plan'
