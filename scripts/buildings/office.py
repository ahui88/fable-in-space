# CONEV'S REGIONAL OFFICE: a maze of low walls, and a glass box above it. X = out of the front door, Y = up the street, Z = up. Same numbers as src/config/townData.ts.
from rooms import *
W,D,CE,H=5.8,9.6,3.7,5.4; DOOR=(-1.0,1.0,F,2.6); WIN=[(-5.1,-3.3,1.0,2.65),(-3.0,-1.7,1.0,2.65),(1.7,3.0,1.0,2.65),(3.3,5.1,1.0,2.65)]; UP=[(y-.65,y+.65,3.85,4.9) for y in(-4.2,-2.1,0,2.1,4.2)]
SIGN=front(W,D,H,'blue','navy',DOOR,WIN,'officename',8.6,1024/126,2.0,UP); HINGE=doors(1.0,2.6,'navy','blue'); PORCH=porch_lamps(1.38)
# ── Columns, because a company has columns ──
for yy in(-W+.35,-1.85,1.85,W-.35): lathe('out',[(.3,0),(.3,.12),(.22,.2),(.19,.3),(.165,2.62),(.21,2.7),(.27,2.76),(.27,2.86)],(1.62,yy,F),'cloth',20); lathe('out',[(.225,.2),(.24,.23),(.2,.27)],(1.62,yy,F),'brass',20)
board('out',(2.0,2*W+.1,.28),(.94,0,3.16),'cloth',seg=.9,cut=.02,grain=1); board('out',(2.1,2*W+.25,.09),(.94,0,3.34),'navy',seg=.9,grain=1)
on_wall('waithere',.10,1.40,1.72,.5,.1,'+x','brass',to='out'); on_wall('synergy',.10,-1.40,1.55,.44,.188,'+x','brass',to='out')
for s in(-1,1):
    thing('out','security_camera_01',(.25,s*5.4,2.95),yaw=math.pi/2+s*.5,keep=.1); lathe('out',[(.22,0),(.26,.36),(.3,.4),(.27,.4),(.22,.33),(0,.32)],(1.25,s*4.15,F),'cloth',18)
    cushion('out',(.72,.72,.72),(1.25,s*4.15,F+.74),'olive',e=.72,n=9,bend=lambda p:tuple(c*(1+.05*math.sin(p[0]*31+p[1]*17)*math.sin(p[2]*27)) for c in p))   # a hedge, trimmed to policy
    for q in(0,1): thing('out','painted_wooden_bench',(.5,s*2.9,F),yaw=math.pi/2,keep=.3) if q==0 else None
for y in(-4.2,-2.1,0,2.1,4.2): sheet('out',[(-.24,y-.72,3.75),(-.24,y+.72,3.75),(-.24,y+.72,5.0),(-.24,y-.72,5.0)],'cream'); [board('out',(.02,1.3,.012),(-.22,y,3.92+k*.11),'cloth',grain=1) for k in range(9)]   # the blinds upstairs have never been up
rod('out',[(-2.5,4.3,H-.3),(-2.5,4.3,H+2.6)],.045,'steel',10); lathe('out',[(0,-.1),(.09,0),(0,.1)],(-2.5,4.3,H+2.7),'redpeel',12,glow=8)
thing('out','exterior_aircon_unit',(-4.0,-W-.24,2.0),yaw=0,only=('ruste',),keep=.2); thing('out','exterior_aircon_unit',(-5.6,-W-.24,2.0),yaw=0,only=('ruste',),keep=.2); bin_('out',-2.0,W+.5,0)
for i in range(5): board('out',(.3,.42,.26),(-3.1-(i%3)*.02,W+.36,.13+.27*(i%3)) if i<3 else (-3.55,W+.36,.13+.27*(i-3)),'cream',turn=(0,0,r(-.12,.12)),cut=.004) # old forms, waiting for the bin to be approved
# ── Inside: carpet, tubes, and walls just high enough to hide a colleague ──
room(W,D,CE,'blue','carpet','cream','steel',front=[DOOR]+WIN,step=2.3)
def low(a,b,h=1.28):
    (x0,y0),(x1,y1)=a,b; L=math.dist(a,b); g=0 if y0==y1 else 1; c=((x0+x1)/2,(y0+y1)/2); s=lambda t,z:(L,t,z) if g==0 else (t,L,z)
    board('in',s(.06,h-.1),(*c,F+(h+.1)/2),'felt',seg=.4,cut=.01,grain=g); board('in',s(.075,.045),(*c,F+h+.015),'steel',grain=g,seg=.6); board('in',s(.075,.08),(*c,F+.05),'steel',grain=g,seg=.6)
def desk(x,y,num,seat):
    with Frame((x,y,F),(0,0,math.pi/2)):
        thing('in','metal_office_desk',(0,0,0),scale=.82,only=('metal_office_desk',),skip=('tray_01',),keep=.3); Z=.655; a=r(-.12,.12)
        with Frame((-.05,.1,Z),(0,0,a)):
            board('in',(.44,.40,.36),(0,0,.2),'cloth',cut=.03); board('in',(.37,.02,.29),(0,-.2,.21),'top',cut=.004); sign('in',[(-.17,-.213,.09),(.17,-.213,.09),(.17,-.213,.33),(-.17,-.213,.33)],'screen' if num%3 else 'screen2',glow=2); board('in',(.4,.15,.03),(0,-.36,.02),'cloth',turn=(.08,0,0))
        for k in range(R.randrange(4,20)): board('in',(.21,.28,.012),(.52+r(-.02,.02),.05+r(-.02,.02),Z+.008+k*.013),'cloth' if k%4 else 'curtain',turn=(0,0,r(-.2,.2)),cut=.001)
        thing('in','desk_lamp_arm_01',(-.6,.12,Z+.08),yaw=2.6,keep=.07) if num%3==1 else thing('in','modified_thermos',(-.52,.0,Z),keep=.12,scale=.8) if num%3==2 else thing('in','clipboard',(-.52,-.1,Z),yaw=.4,keep=.2)
        if seat: thing('in','plastic_monobloc_chair_01',(-.02,-.98,0),yaw=math.pi+r(-.1,.1),keep=.35,scale=.92)
        else: thing('in','metal_stool_01',(-.02,-.74,0),yaw=r(0,6),keep=.2,scale=.62)
n=0
for i,x in enumerate((-2.1,-4.0,-5.9)):
    for s in(-1,1):
        for j,y in enumerate((1.95,4.0)):
            n+=1; low((x-.95,s*(y-1.0)),(x-.95,s*(y+1.0)))
            if j==0: low((x-.95,s*(y+1.0)),(x+.55,s*(y+1.0)))
            low((x-.95,s*(y-1.0)),(x-.05,s*(y-1.0))) if j==0 else None
            desk(x-.5,s*y,n,(i,s,j) in((0,-1,0),(1,1,0)))
            f=x-.95+.033; board('in',(.006,.2,.15),(f+.003,s*(y+.62),F+1.12),'cloth',cut=.001); on_wall(f'd{n}',f+.0075,s*(y+.62),F+1.05,.18,.135,'+x')
            if n%2: on_wall('paper',f+.004,s*(y-.55),F+.88,.2,.262,'+x')
    # On the back of each row, toward the glass box: more forms
    for s in(-1,1): on_wall('paper',x-.95-.034,s*(1.6+.5*i),F+.85,.2,.262,'-x')
TUBES=[(x,y) for x in(-1.2,-3.5,-5.8) for y in(-3.6,0,3.6)]
for x,y in TUBES: tube(x,y,CE,1,1.7)
# ── The glass box ──
GX=-7.55; BX=-D+TH; GZ=F+.55
board('in',(GX-BX,5.2,.5),((GX+BX)/2,0,F+.25),'navy',seg=.6); board('in',(GX-BX+.05,5.3,.05),((GX+BX)/2+.02,0,GZ-.02),'top',seg=.6,grain=1)
for k in(0,1): board('in',(.28,1.35,.183*(2-k)),(GX+.14+.27*k,0,F+.0915*(2-k)),'top',grain=1,seg=.5)
for y in(-2.6,-1.3,-.7,.7,1.3,2.6): board('in',(.06,.06,CE-GZ),(GX,y,(CE+GZ)/2),'brass',grain=2,cut=.01,seg=.7)
for z in(GZ+.03,GZ+1.0,2.78): [board('in',(.05,b-a,.05),(GX,(a+b)/2,z),'brass',grain=1,seg=.7) for a,b in(((-2.6,-.7),(.7,2.6)) if z<2.7 else ((-2.6,2.6),))]
for a,b in((-2.6,-.7),(.7,2.6)): sheet('glass',[(GX,a,GZ),(GX,b,GZ),(GX,b,CE),(GX,a,CE)],'top',uv=[(0,0),(1,0),(1,1),(0,1)])
for s in(-1,1): board('in',(GX-BX,.06,CE-GZ),((GX+BX)/2,s*2.6,(CE+GZ)/2),'navy',seg=.6,grain=2)
DX=-8.45; board('in',(.9,2.3,.08),(DX,0,GZ+.80),'panel',cut=.02,grain=1,seg=.6); board('in',(.62,1.9,.74),(DX,0,GZ+.40),'panel',cut=.02,grain=2,seg=.5); board('in',(.16,1.05,1.75),(-9.18,0,GZ+.98),'quilt',cut=.06,seg=.5); board('in',(.4,1.0,.16),(-9.0,0,GZ+.52),'quilt',cut=.06); [board('in',(.05,.05,1.85),(-9.14,s*.56,GZ+.95),'brass',grain=2) for s in(-1,1)]
thing('in','vintage_oil_lamp',(DX+.05,.85,GZ+.84),keep=.15); thing('in','Megaphone_01',(DX+.1,-.7,GZ+.86),yaw=.5,keep=.12); thing('in','alarm_clock_01',(DX+.1,.35,GZ+.84),yaw=math.pi/2,keep=.3)
board('in',(.03,2.36,.52),(GX+.04,0,3.02),'top',grain=1); on_wall('manager',GX+.06,0,2.79,2.25,.45,'+x'); on_wall('portrait',BX+.02,0,GZ+1.88,.78,1.01,'+x','brass')
# ── The corners beside it ──
on_wall('graph',BX+.02,-4.15,1.65,1.5,1.017,'+x','steel'); on_wall('days',BX+.02,4.15,1.65,1.4,.933,'+x','steel')
for y in(-3.35,-4.45): thing('in','painted_wooden_cabinet',(BX+.3,y,F),yaw=math.pi/2,keep=.5)
on_wall('formsof',BX+.61,-3.9,F+1.21,.7,.163,'+x')
for i in range(4):
    for k in range((5,3,6,2)[i]): board('in',(.32,.42,.2),(BX+.35+(i//3)*.45,3.2+(i%3)*.52+r(-.01,.01),F+.1+k*.203),'cream' if (i+k)%4 else 'panel',turn=(0,0,r(-.06,.06)),cut=.004)
thing('in','hand_truck',(-8.0,4.9,F),yaw=2.0,keep=.2); bin_('in',-7.2,-5.2,F,scale=.7)
for i in range(22): board('in',(.15,.2,.002),(-7.2+r(-.5,.6),-4.9+r(-.5,.8),F+.004+i*.0004),'cloth',turn=(0,0,r(0,6)),cut=.0005)
# ── By the door: water, and somewhere to put your ideas ──
CX,CY=-.45,-1.42; board('in',(.34,.34,1.0),(CX,CY,F+.5),'cloth',cut=.03,seg=.5); lathe('glassy',[(.05,1.0),(.06,1.06),(.15,1.12),(.155,1.42),(.13,1.5),(0,1.51)],(CX,CY,F),'top',18); lathe('in',[(0,1.08),(.12,1.13),(.13,1.26),(0,1.26)],(CX,CY,F),'steel',16); on_wall('water',CX-.176,CY,F+.52,.3,.196,'-x'); rod('in',[(CX-.17,CY,F+.86),(CX-.23,CY,F+.86),(CX-.23,CY,F+.82)],.012,'brass',8)
board('in',(.2,.42,.34),(-.31,1.42,F+1.15),'mint',cut=.012); board('in',(.012,.24,.02),(-.415,1.42,F+1.27),'top',cut=.002); on_wall('ideas',-.413,1.42,F+1.0,.4,.157,'-x'); bin_('in',-.45,1.42,F,scale=.8)
for i in range(9): board('in',(.12,.16,.002),(-.45+r(-.06,.06),1.42+r(-.06,.06),F+.40+i*.012),'cloth',turn=(r(-.6,.6),r(-.6,.6),r(0,6)),cut=.0005)
board('in',(.9,1.8,.012),(-.72,0,F+.007),'beam',cut=.003); thing('in','WetFloorSign_01',(-6.95,.98,F),yaw=1.2)
for x,y,a in((-.4,-5.35,.6),(-.4,5.35,2.5),(-9.2,-5.35,.4)): thing('in','security_camera_01',(x,y,3.25),yaw=a,keep=.07)
LAMPS=dict(inside=[(x,y,CE-.3,60,COOL) for x,y in TUBES]+[(-8.0,0,3.2,46,WARM),(-8.4,-4.2,3.2,40,COOL),(-8.4,4.2,3.2,40,COOL)],porch=PORCH,sign=SIGN)
VIEWS=dict(a=((-.4,.25,1.85),(-7,-.05,1.35),1.36),b=((-6.6,.5,1.75),(-8.9,-.3,1.5),1.3),c=((-1.0,.6,1.75),(-.6,-3.0,1.2),1.2),d=((-1.3,-.3,1.7),(-.2,1.6,1.1),1.1),e=((-7.0,-1.6,1.75),(-9.3,-4.4,1.3),1.2),f=((14.6,-9.0,1.75),(0,.1,3.6),.9))
