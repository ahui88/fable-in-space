# WALK-IT-OFF CLINIC, inside and out. X = out of the front door, Y = up the street, Z = up. Same numbers as src/config/townData.ts.
from kit import *
from shell import *
W,D,F,TH,CE=4.5,8.4,.16,.18,3.25       # half the width, depth, floor, thickness of the walls, ceiling
DOOR=(-.9,.9,F,2.5); WIN=[(-3.85,-2.15,1.0,2.55),(2.15,3.85,1.0,2.55)]; SOUTH=(-6.0,-4.6,1.25,2.5); NORTH=(-4.25,-3.15,1.65,2.6)
roof=lambda x:4.3+.085*x
# ── Outside: white boards, red trim ──
siding('out',(0,-W,0),math.pi/2,2*W,lambda x:4.2,[(a+W,b+W,c,d) for a,b,c,d in[DOOR]+WIN],mat='white')
siding('out',(-D,-W,0),0,D,lambda x:roof(x-D),[(SOUTH[0]+D,SOUTH[1]+D,SOUTH[2],SOUTH[3])],mat='white')
siding('out',(0,W,0),math.pi,D,lambda x:roof(-x),[(-NORTH[1],-NORTH[0],NORTH[2],NORTH[3])],mat='white')
siding('out',(-D,W,0),-math.pi/2,2*W,lambda x:roof(-D),[],mat='white')
for x,y in((0,-W),(0,W),(-D,-W),(-D,W)): t=4.2 if x==0 else roof(x); board('out',(.17,.17,t),(x,y,t/2),'redpeel',seg=.9)
for y in(-W,W): board('out',(D,.05,.22),(-D/2,y+math.copysign(.04,y),.1),'redpeel',seg=1)
board('out',(.06,2*W,.24),(.045,0,.06),'redpeel',seg=1)
# The false front
y=-W-.15
while y<W+.15:
    w=min(r(.18,.24),W+.15-y); t=5.1+(.38 if abs(y+w/2)<3.55 else 0)+r(-.02,.02); b=4.02+r(-.02,.02); board('out',(.035,w-.005,t-b),(.075+r(-.004,.004),y+w/2,(t+b)/2),'white',seg=.7,cut=.004); y+=w
board('out',(.17,7.3,.10),(.09,0,5.53),'redpeel',seg=.8); board('out',(.12,2*W+.4,.10),(.11,0,4.05),'redpeel',seg=.8)
for s in(-1,1): board('out',(.15,.75,.09),(.09,s*4.1,5.14),'redpeel',seg=.8); board('out',(.12,.10,.44),(.09,s*3.6,5.34),'redpeel'); board('out',(.09,.09,1.7),(-.45,s*2.6,4.75),'beam',turn=(0,.55,0),grain=2)
board('out',(.05,6.25,1.22),(.125,0,4.78),'beam',grain=1,seg=1,cut=.012); sign('out',[(.156,-3.03,4.22),(.156,3.03,4.22),(.156,3.03,5.34),(.156,-3.03,5.34)],'clinic')
for yy in(-1.7,1.7):
    rod('out',[(.08,yy,5.45),(.3,yy,5.68),(.6,yy,5.7),(.76,yy,5.58),(.78,yy,5.5)],.016,'rust',8); lathe('out',[(.03,.16),(.05,.12),(.19,.0),(.2,-.012),(.18,-.005),(.04,.1)],(.78,yy,5.36),'rust',18); lathe('out',[(.0,.0),(.045,.02),(.05,.05),(.03,.09)],(.78,yy,5.35),'top',10,glow=7)
# The light box on the corner: seen from both ends of the street
board('out',(.72,.15,.72),(.62,W-.55,3.62),'rust',cut=.02)
for s in(-1,1): y=W-.55+s*.078; q=[(.29,y,3.29),(.95,y,3.29),(.95,y,3.95),(.29,y,3.95)]; sign('out',q if s<0 else [q[1],q[0],q[3],q[2]],'cross',glow=2)
rod('out',[(.05,W-.55,3.9),(.28,W-.55,3.9)],.02,'rust',8)
# Roof
o=.25
for y0 in np.arange(-W-o,W+o-.01,1.1):
    y1=min(y0+1.13,W+o)
    for x0,x1,l in((-.02,-3.0,.0),(-2.9,-6.0,.006),(-5.9,-D-.3,.012)): z=lambda x:roof(x)+.118-l+r(-.006,.006); world_sheet('out',[(x1,y0,z(x1)),(x0,y0,z(x0)),(x0,y1,z(x0)),(x1,y1,z(x1))],'roof',1,0)
for s in(-1,1): board('out',(D+.3,.035,.17),(-D/2-.15,s*(W+o-.02),roof(-D/2-.15)+.04),'redpeel',turn=(0,-.085,0),seg=1)
board('out',(.035,2*W+2*o,.17),(-D-.3,0,roof(-D-.3)+.04),'redpeel',seg=1)
rod('out',[(-6.0,-2.4,3.7),(-6.0,-2.4,5.0)],.11,'rust',14); lathe('out',[(.0,.2),(.22,.05),(.22,.03),(.0,.03)],(-6.0,-2.4,5.06),'rust',14)
# Windows, and the frame of the door
for a,b,c,d in WIN: window(a,b,c,d,(0,0,0),math.pi/2,3,3,out='redpeel',inn='white')
window(*SOUTH,(0,-W,0),0,2,2,out='redpeel',inn='white'); window(-NORTH[1],-NORTH[0],NORTH[2],NORTH[3],(0,W,0),math.pi,2,1,out='redpeel',inn='white')
for s in(-1,1): board('out',(TH+.1,.09,DOOR[3]-F+.1),(-TH/2+.02,s*.94,(DOOR[3]+F)/2),'redpeel',grain=2,seg=.6); board('out',(.05,.15,DOOR[3]-F+.15),(.05,s*1.03,(DOOR[3]+F)/2+.05),'redpeel',grain=2,seg=.6)
board('out',(TH+.1,2.05,.10),(-TH/2+.02,0,DOOR[3]+.03),'redpeel',seg=.6); board('out',(.06,2.4,.18),(.055,0,DOOR[3]+.14),'redpeel',seg=.6); board('out',(TH+.2,1.8,.03),(-TH/2-.03,0,F+.008),'rust',seg=.6)
sign('out',[(.092,-.62,2.76),(.092,.62,2.76),(.092,.62,3.03),(.092,-.62,3.03)],'visit'); board('out',(.02,1.28,.32),(.08,0,2.895),'beam')
# Two sliding doors, inside the wall. Each around its own middle edge, at y=0
for n,s in(('doorL',-1),('doorR',1)):
    w=.96; h=2.32; f=lambda y:s*y
    for y in(.045,w-.045): board(n,(.045,.09,h),(0,f(y),h/2),'white',grain=2,seg=.6)
    for z,q in((.06,.12),(1.02,.12),(h-.06,.12)): board(n,(.044,w-.1,q),(0,f(w/2),z),'white')
    board(n,(.024,w-.16,.86),(0,f(w/2),.55),'redpeel',seg=.5); board(n,(.02,w-.16,.02),(.0,f(w/2),1.7),'white')
    for x in(-.04,.04): rod(n,[(x*.55,f(.13),1.18),(x*1.2,f(.13),1.2),(x*1.2,f(.13),1.5),(x*.55,f(.13),1.52)],.011,'rust',8)
    sheet('glassL' if s<0 else 'glassR',[(0,f(.09),1.08),(0,f(w-.09),1.08),(0,f(w-.09),h-.12),(0,f(.09),h-.12)],'top',uv=[(0,0),(1,0),(1,1),(0,1)])
    if s>0: sign(n,[(.0245,.2,1.55),(.0245,.76,1.55),(.0245,.76,1.675),(.0245,.2,1.675)],'push')
# ── Porch, with a ramp ──
PX=1.8
for i in range(10): board('out',(.18,2*W,.035),(.1+i*.184,0,F-.018+r(-.003,.003)),'porch',grain=1,seg=.8)
board('out',(.04,2*W,.16),(PX+.03,0,F-.1),'redpeel',seg=1)
for i in range(6): board('out',(.17,2.1,.03),(PX+.13+i*.172,0,F-.035-i*.024),'porch',grain=1,turn=(0,.138,0),seg=.7)
for s in(-1,1): board('out',(1.08,.05,.09),(PX+.54,s*1.07,F-.07),'redpeel',turn=(0,.138,0),seg=.6)
prf=lambda x:3.12-.19*x
for yy in(-W+.12,-1.5,1.5,W-.12): board('out',(.12,.12,prf(1.7)-F-.1),(1.7,yy,(prf(1.7)+F)/2-.05),'white',seg=.6,cut=.012,grain=2); board('out',(.17,.17,.12),(1.7,yy,F+.06),'redpeel')
board('out',(.11,2*W+.2,.15),(1.7,0,prf(1.7)-.07),'redpeel',seg=.8,cut=.012)
for i in range(10): yy=-W+.1+i*(2*W-.2)/9; board('out',(2.05,.06,.09),(1.0,yy,prf(1.0)+.03),'white',turn=(0,math.atan(.19),0),seg=.8,grain=0)
for y0 in np.arange(-W-.15,W+.1,1.1):
    y1=min(y0+1.13,W+.15); a,b=.05,2.15; t=r(-.006,.006); world_sheet('out',[(a,y0,prf(a)+.1+t),(b,y0,prf(b)+.1+t),(b,y1,prf(b)+.1),(a,y1,prf(a)+.1)],'roof',1,0); world_sheet('out',[(a,y1,prf(a)+.09),(b,y1,prf(b)+.09),(b,y0,prf(b)+.09+t),(a,y0,prf(a)+.09+t)],'roof',1,0)
for s in(-1,1):
    a,b=1.56,W-.18; board('out',(.09,b-a,.05),(1.7,s*(a+b)/2,F+.92),'redpeel',seg=.7)
    for z in(.3,.6): board('out',(.04,b-a,.05),(1.7,s*(a+b)/2,F+z),'white',seg=.7,grain=1)
    rod('out',[(1.7,s*1.42,F+.9),(2.0,s*1.12,F+.88),(2.75,s*1.12,F+.72),(2.75,s*1.12,.0)],.018,'rust',8)
for s in(-1,1): thing('out','industrial_wall_lamp',(.055,s*1.5,2.3),yaw=math.pi/2,keep=.7); lathe('out',[(.0,-.1),(.05,-.06),(.055,.05),(.0,.09)],(.115,s*1.5,2.31),'top',10,glow=6)
thing('out','wheelchair_01',(.95,3.1,F),yaw=1.0,keep=.2); thing('out','metal_trash_can',(-7.0,-W-.5,0),only=('rust',),keep=.4); thing('out','wooden_bucket_01',(.45,-2.1,F),yaw=.7,keep=.5)
# The ambulance
thing('out','hand_truck',(2.35,-3.1,0),yaw=1.2,keep=.4); board('out',(.03,1.36,.36),(1.76,-3.0,F+.62),'beam'); sign('out',[(1.779,-3.64,F+.47),(1.779,-2.36,F+.47),(1.779,-2.36,F+.77),(1.779,-3.64,F+.77)],'ambulance')
rod('out',[(-1.6,W+.06,.0),(-1.6,W+.06,3.6),(-1.3,W+.06,3.9),(-1.3,W+.06,4.1)],.03,'rust',8)
# ── Inside: tiles, old mint plaster, boards on the ceiling ──
TI=1.52
def inner(place,a,b,holes):
    for lo,hi,mat in((F,TI,'tiles'),(TI,CE,'mint')):
        m=WHERE[mat]['meters']
        for x0,x1,z0,z1 in rects(a,b,lo,hi,holes): part('room').quad([place(x0,z0),place(x1,z0),place(x1,z1),place(x0,z1)],[(x/m,(z-F)/m) for x,z in((x0,z0),(x1,z0),(x1,z1),(x0,z1))],WHERE[mat]['layer'])
inner(lambda y,z:(-TH,-y,z),-W+TH,W-TH,[(-b,-a,c,d) for a,b,c,d in[DOOR]+WIN]); inner(lambda y,z:(-D+TH,y,z),-W+TH,W-TH,[])
inner(lambda x,z:(-x,-W+TH,z),TH,D-TH,[(-SOUTH[1],-SOUTH[0],SOUTH[2],SOUTH[3])]); inner(lambda x,z:(x,W-TH,z),-D+TH,-TH,[NORTH])
world_sheet('room',[(-D+TH,-W+TH,F),(-TH,-W+TH,F),(-TH,W-TH,F),(-D+TH,W-TH,F)],'lino',1,0)
world_sheet('room',[(-D+TH,W-TH,CE),(-TH,W-TH,CE),(-TH,-W+TH,CE),(-D+TH,-W+TH,CE)],'white',1,0)
for s in(-1,1):
    for z,h,mat in((TI,.06,'curtain'),(F+.06,.12,'rust')):
        w0=[(-D+TH,-TH)] if z<1 else ([(-D+TH,SOUTH[0]-.12),(SOUTH[1]+.12,-TH)] if s<0 else [(-D+TH,-TH)])
        for a,b in w0: board('in',(b-a,.025,h),((a+b)/2,s*(W-TH-.01),z),mat if mat!='curtain' else 'white',seg=.8)
for x,f in((-D+TH+.01,0),(-TH-.01,1)):
    for z,h in((TI,.06),(F+.06,.12)):
        for a,b in(((-W+TH,W-TH),) if not f else ((-W+TH,WIN[0][0]-.12),(WIN[0][1]+.12,-1.0),(1.0,WIN[1][0]-.12),(WIN[1][1]+.12,W-TH)) if z>1 else ((-W+TH,-1.0),(1.0,W-TH))): board('in',(.025,b-a,h),(x,(a+b)/2,z),'white',seg=.8,grain=1)
for x in(-2.8,-5.6): board('in',(.14,2*W-2*TH,.12),(x,0,CE-.05),'white',seg=.5,cut=.012,grain=1)
board('in',(.06,3.9,.1),(-.27,0,2.56),'rust',cut=.01,seg=.8) # the doors' rail
board('in',(.05,1.1,.52),(-.2,0,2.94),'rust',cut=.01); sign('in',[(-.226,.52,2.7),(-.226,-.52,2.7),(-.226,-.52,3.18),(-.226,.52,3.18)],'now',glow=2)
# Lights: tubes in tin boxes
TUBES=[(-2.1,-2.3),(-2.1,2.3),(-6.0,-2.3),(-6.2,2.2)]
for x,y in TUBES:
    board('in',(.2,1.45,.05),(x,y,CE-.045),'white',cut=.01,grain=1)
    for s in(-1,1): rod('in',[(x+s*.05,y-.66,CE-.095),(x+s*.05,y+.66,CE-.095)],.017,'cloth',8,glow=7); [board('in',(.04,.04,.06),(x+s*.05,y+q*.68,CE-.08),'rust') for q in(-1,1)]
# ── Two beds ──
def bed(x,yaw=0,pillow=True):
    with Frame((x,3.18,F)):
        thing('in','old_bed_frame',(0,0,0),yaw=math.pi,keep=.09,scale=(1,1,.74)); cushion('in',(.86,1.88,.17),(0,0,.37),'cloth',e=.28); cushion('in',(.58,.36,.14),(.02,.70,.51),'cloth',e=.5)
        cushion('in',(.99,1.18,.14),(0,-.32,.415),'curtain',e=.22,bend=lambda p:(p[0]*(1+.02*math.sin(p[1]*9)),p[1]+.03*math.sin(p[0]*7),p[2]+.012*math.sin(p[0]*11+p[1]*8)-(.09 if abs(p[0])>.455 else 0))); cushion('in',(.92,.2,.15),(0,.30,.425),'cloth',e=.3)
B1,B2=-2.05,-5.35; bed(B1); bed(B2)
# The curtain between them, on its rail
rail=[(-3.72,W-TH-.02),(-3.72,1.95)]; rod('in',[(x,y,2.32) for x,y in rail],.014,'rust',8)
for y in(1.98,3.2): rod('in',[(-3.72,y,2.32),(-3.72,y,CE)],.008,'rust',6)
drape('in',[(-3.72,4.2),(-3.72,2.55)],.42,2.3,'curtain',wave=.15,deep=.045)
# A drip, for drip things
x,y=-2.8,3.85
rod('in',[(x,y,F+.05),(x,y,2.15)],.012,'rust',8); [rod('in',[(x,y,F+.06),(x+.24*math.cos(a),y+.24*math.sin(a),F+.03)],.011,'rust',6) for a in(.3,1.87,3.44,5.0)]
rod('in',[(x-.13,y,2.12),(x-.11,y,2.15),(x+.11,y,2.15),(x+.13,y,2.12)],.008,'rust',6)
for s in(-1,1): q=[(x+.12-.085,y-.02,1.80),(x+.12+.085,y-.02,1.80),(x+.12+.085,y-.02,2.06),(x+.12-.085,y-.02,2.06)]; sign('in',q if s<0 else [(p[0],y+.0,p[2]) for p in(q[1],q[0],q[3],q[2])],'bag')
rod('in',[(x+.12,y-.01,1.8),(x+.12,y-.02,1.5),(x+.2,y-.15,1.0),(x+.38,y-.4,.68)],.005,'cloth',5)
# The monitor
board('in',(.5,.34,.03),(-1.05,W-TH-.17,1.5),'white'); [board('in',(.025,.28,.03),(-1.05+q*.18,W-TH-.15,1.4),'rust',turn=(-.7,0,0)) for q in(-1,1)]
thing('in','television_02',(-1.05,W-TH-.24,1.515),yaw=0); sign('in',[(-1.225,W-TH-.367,1.60),(-.925,W-TH-.367,1.60),(-.925,W-TH-.36,1.84),(-1.225,W-TH-.36,1.84)],'ecg',glow=2)
rod('in',[(-1.05,W-TH-.03,1.5),(-1.2,W-TH-.02,1.0),(-1.5,W-TH-.1,.75)],.006,'rust',5)
thing('in','portable_welding_cart',(-.72,3.55,F),yaw=-1.2,keep=.18,scale=.8); sign('in',[(-1.0,W-TH-.012,2.35),(-.3,W-TH-.012,2.35),(-.3,W-TH-.012,2.53),(-1.0,W-TH-.012,2.53)],'oxygen')
sign('in',[(-2.5,W-TH-.012,1.75),(-1.6,W-TH-.012,1.75),(-1.6,W-TH-.012,2.04),(-2.5,W-TH-.012,2.04)],'quiet')
# ── The operating corner. It was a barber's ──
thing('in','BarberShopChair_01',(-6.7,.55,F),yaw=math.pi/2+.35,keep=.25); thing('in','tool_cart',(-7.55,1.75,F),yaw=math.pi/2,keep=.14,scale=.75)
with Frame((-7.55,1.75,F+.715),(0,0,math.pi/2)): thing('in','metal_toolbox',(.18,.02,0),yaw=.2,keep=.3); thing('in','Drill_01',(-.22,-.05,.0),yaw=2.1); thing('in','wooden_hammer_01',(-.05,-.17,.02),yaw=1.2,tilt=(math.pi/2,0),keep=.4)
rod('in',[(-6.35,.75,CE),(-6.35,.75,2.75),(-6.45,.72,2.5)],.018,'rust',8); lathe('in',[(.04,.16),(.12,.14),(.34,.02),(.35,.0),(.33,.005),(.1,.1)],(-6.47,.71,2.36),'white',22); lathe('in',[(0,.03),(.08,.035),(.09,.07),(0,.1)],(-6.47,.71,2.34),'cloth',12,glow=7)
SX=-D+TH
# Spare parts, on the wall where you can see them
board('in',(.03,1.75,1.0),(SX+.015,.85,1.98),'beam',grain=1,seg=.6); sign('in',[(SX+.034,.55,2.27),(SX+.034,1.17,2.27),(SX+.034,1.17,2.45),(SX+.034,.55,2.45)],'parts')
thing('in','handsaw_wood',(SX+.055,.75,2.08),yaw=0,keep=.5); thing('in','wooden_hammer_01',(SX+.05,1.35,1.95),yaw=math.pi/2,keep=.5); thing('in','plunger',(SX+.11,1.55,1.72),keep=.4,scale=.8); thing('in','old_gas_mask',(SX+.12,.12,2.33),yaw=math.pi/2,keep=.14,scale=.8)
for y,z in((.35,1.85),(.6,1.72),(.9,1.70),(1.12,1.78)): lathe('in',[(.05,0),(.05,.012),(.02,.02),(.02,.09),(0,.1)] if y!=.6 else [(.03,0),(.045,.03),(.03,.06),(.045,.09),(0,.1)],(SX+.06,y,z),'rust',10)
# The cupboard, and the drawer
thing('in','painted_wooden_cabinet',(SX+.28,3.35,F),yaw=math.pi/2); sign('in',[(SX+.60,3.42,F+.95),(SX+.60,3.80,F+.95),(SX+.60,3.80,F+1.09),(SX+.60,3.42,F+1.09)],'drawer')
for i,(y,n) in enumerate(((2.9,'pill1'),(3.02,'pill2'),(3.14,'pill1'),(3.55,'pill2'),(3.68,'pill1'))):
    x=SX+.26+r(-.04,.04); lathe('in',[(0,0),(.045,.0),(.045,.11),(.03,.125),(.032,.15),(0,.15)],(x,y,F+1.185),'cloth' if i%2 else 'peel',12); P=part('in'); a0,a1=-.8,.8; X,Y,ww,hh=next(WHERE[k]['cells'][n] for k in WHERE if k.startswith('sign') and n in WHERE[k]['cells'])
    for j in range(4): a,b=[a0+(a1-a0)*(j+e)/4 for e in(0,1)]; P.quad([T((x+.046*math.cos(q),y+.046*math.sin(q),F+1.185+z)) for q,z in((a,.02),(b,.02),(b,.09),(a,.09))],[(X+ww*u,1-Y-hh+hh*v) for u,v in((j/4,0),((j+1)/4,0),((j+1)/4,1),(j/4,1))],WHERE['sign2']['layer'])
thing('in','bleach_bottle',(SX+.22,3.32,F+1.185),yaw=math.pi/2,keep=.4)
thing('in','wall_clock',(SX+.01,-.75,2.6),yaw=math.pi/2)
# ── Doc's desk ──
with Frame((-6.75,-2.75,F),(0,0,math.pi/2)):
    thing('in','metal_office_desk',(0,0,0),scale=.88,only=('metal_office_desk',),skip=('tray_01',)); Z=.70
    thing('in','vintage_microscope',(-.55,.05,Z),yaw=.5,keep=.2); thing('in','clipboard',(.12,-.16,Z),yaw=.25,keep=.3); thing('in','desk_lamp_arm_01',(.72,.12,Z+.08),yaw=2.5,keep=.12); thing('in','medical_box',(-.1,.2,Z),yaw=-.1,keep=.5,scale=.8); thing('in','drain_cleaner',(.42,.2,Z),yaw=.4,keep=.4); thing('in','jug_01',(-.75,-.2,Z),yaw=2,keep=.3,scale=.6)
thing('in','metal_stool_01',(-7.65,-2.7,F),yaw=1.2,keep=.35,scale=.62)
for a,b,c,d,n,m in((-3.55,-2.72,1.95,2.56,'license','beam'),(-2.45,-1.85,2.0,2.45,'cert','top')): sign('in',[(SX+.035,a,c),(SX+.035,b,c),(SX+.035,b,d),(SX+.035,a,d)],n); [board('in',(.04,b-a+.1,.05),(SX+.025,(a+b)/2,z),m) for z in(c-.02,d+.02)]; [board('in',(.04,.05,d-c+.04),(SX+.025,y,(c+d)/2),m,grain=2) for y in(a-.02,b+.02)]
# ── The waiting room, all four square meters of it ──
SY=-W+TH
for i,x in enumerate((-1.35,-2.1,-2.85)): thing('in','plastic_monobloc_chair_01',(x,SY+.42,F),yaw=math.pi+r(-.08,.08),keep=.4,scale=.92)
thing('in','vintage_crutches_01',(-3.35,SY+.16,F),yaw=0,tilt=(-.09,0),keep=.25)
for a,b,c,d,n in((-1.85,-1.3,1.72,2.63,'eyes'),(-3.55,-2.55,1.78,2.55,'chart'),(-7.6,-6.75,1.72,2.74,'price')): sign('in',[(b,SY+.012,c),(a,SY+.012,c),(a,SY+.012,d),(b,SY+.012,d)],n)
rod('in',[(-.42,-3.9,F),(-.42,-3.9,1.05)],.02,'rust',8); board('in',(.16,.2,.24),(-.42,-3.9,1.15),'redpeel'); sign('in',[(-.52,-3.86,1.05),(-.52,-3.94,1.05),(-.525,-3.94,1.12),(-.525,-3.86,1.12)],'ticket')
thing('in','korean_fire_extinguisher_01',(-.42,-2.0,F),yaw=-math.pi/2,keep=.2,skip=('mat:korean_fire_extinguisher_01_paper',)); thing('in','metal_trash_can',(-4.35,-W+TH+.42,F),only=('rust',),keep=.35,scale=.7)
thing('in','WetFloorSign_01',(-3.3,-1.6,F),yaw=2.4)
COOL=(.80,.93,1.0)
LAMPS=dict(inside=[(x,y,CE-.24,95,COOL) for x,y in TUBES]+[(-6.47,.71,2.26,40,(1,.88,.66))],porch=[(.27,-1.5,2.31,20,(1,.72,.42)),(.27,1.5,2.31,20,(1,.72,.42))],sign=[(.78,-1.7,5.3,30,(1,.72,.42)),(.78,1.7,5.3,30,(1,.72,.42))],cross=[(.62,W-.4+.2,3.6,5,(1,.6,.45)),(.62,W-.7-.25,3.6,5,(1,.6,.45))])
HINGE=dict(doorL=(-.235,0,F),doorR=(-.235,0,F),glassL=(-.235,0,F),glassR=(-.235,0,F))
VIEWS=dict(a=((-4.6,1.2,1.35),(-1.9,3.6,.55),1.2),b=((-5.2,-1.3,1.6),(-8.2,1.6,1.1),1.2),c=((-4.4,-1.3,1.6),(-7.4,-3.4,1.1),1.2),d=((6,7.5,1.7),(.4,2,2.6),.9))
