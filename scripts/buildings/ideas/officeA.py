# WINDOW 7: an old counter with seven windows. One is open.
from base import *
W,D,CE=5.6,7.4,4.0; room(W,D,CE,'panel','cream','checks','cream',mid=1.3,step=1.8)
X=-4.7; N=7; w=(2*W-2*TH)/N; Y0=-W+TH; H=F+1.12
board('in',(.62,2*W-2*TH,.07),(X,0,H),'top',seg=.8,cut=.016,grain=1); board('in',(.05,2*W-2*TH,H-F),(X+.2,0,(H+F)/2),'panel',seg=.8,grain=2,shift=(0,0)); board('in',(.07,2*W-2*TH,.16),(X+.21,0,F+.08),'beam',seg=.8); rod('in',[(X+.36,-W+.3,F+.2),(X+.36,W-.3,F+.2)],.022,'brass',10)
board('in',(.3,2*W-2*TH,.42),(X-.04,0,2.93),'panel',seg=.8,grain=1); board('in',(.4,2*W-2*TH,.07),(X-.04,0,3.17),'beam',seg=.8); board('in',(.36,2*W-2*TH,.05),(X-.04,0,2.71),'brass',seg=.8,cut=.01)
for i in range(N+1): y=Y0+w*i; board('in',(.2,.13,2.72-H),(X-.04,y,(2.72+H)/2),'panel',grain=2,seg=.6,cut=.014); board('in',(.1,.18,H-F-.2),(X+.21,y,(H+F)/2+.05),'beam',grain=2)
for i in range(N):
    y=Y0+w*(i+.5); open_=i==4
    on_wall(f'w{i+1}',X+.13,y,2.79,.92,.3,'+x')
    for k in range(9): q=-w/2+.13+(w-.26)*k/8; rod('in',[(X-.04,y+q,H+.32 if abs(q)<.3 else H),(X-.04,y+q,2.7)],.0085,'brass',6)
    rod('in',[(X-.04,y-.3,H+.03),(X-.04,y-.3,H+.33),(X-.04,y+.3,H+.33),(X-.04,y+.3,H+.03)],.013,'brass',8); rod('in',[(X-.04,y-w/2+.07,H+.95),(X-.04,y+w/2-.07,H+.95)],.012,'brass',8)
    if not open_: board('in',(.02,w-.15,2.7-H),(X-.16,y,(2.7+H)/2),'shutter',grain=2,shift=(0,0)); on_wall('closed',X-.01,y,H+.52,.58,.29,'+x')
    else: on_wall('openw',X-.01,y+.0,H+.62,.5,.25,'+x'); lathe('in',[(.0,.0),(.055,.0),(.05,.02),(.012,.05),(.01,.08),(0,.09)],(X+.12,y+.42,H+.035),'brass',14)
# Behind the open one: pigeonholes, full
BX=-D+TH+.2
for z in np.arange(F+.3,3.0,.36): board('in',(.32,3.4,.025),(BX,1.6,z),'panel',grain=1)
for y in np.arange(-.1,3.31,.34): board('in',(.32,.025,2.65),(BX,y,F+1.55),'panel',grain=2)
for z in np.arange(F+.32,2.7,.36):
    for y in np.arange(.07,3.2,.34):
        if r(0,1)<.85: board('in',(.26,.24,r(.05,.27)),(BX+.01,y,z+.1),['cloth','canvas','cloth','olive'][R.randrange(4)],cut=.004)
# The queue: ropes that go nowhere useful
def post(x,y): lathe('in',[(0,.0),(.16,.0),(.16,.02),(.04,.05),(.022,.08),(.022,.9),(.04,.92),(.045,.95),(.0,1.0)],(x,y,F),'brass',16)
P=[(-3.55,.3),(-3.55,2.0),(-2.5,.3),(-2.5,2.0),(-1.5,.3),(-1.5,2.0),(-3.55,-1.4),(-2.5,-1.4)]; [post(*p) for p in P]
for a,b in((0,1),(2,3),(4,5),(1,3),(6,0),(7,2),(6,7)):
    a,b=Vector((*P[a],F+.86)),Vector((*P[b],F+.86)); rod('in',[a+(b-a)*t-Vector((0,0,.22*4*t*(1-t))) for t in np.linspace(0,1,11)],.022,'quilt',8)
for x in(-1.9,-4.0+.6): 
    for y in(-2.9,3.2): rod('in',[(x,y,CE),(x,y,3.35)],.014,'brass',6); lathe('in',[(.03,.2),(.1,.17),(.17,.08),(.19,0),(.17,-.08),(.1,-.16),(0,-.19)],(x,y,3.2),'cloth',18,glow=4)
board('in',(.09,1.3,.68),(X+.2,-.1,3.55),'rust',cut=.012); on_wall('number',X+.255,-.1,3.24,1.22,.6,'+x',glow=2)
# Take a number
board('in',(.3,.34,1.1),(-1.75,-2.5,F+.55),'quilt',cut=.03); board('in',(.32,.38,.34),(-1.75,-2.5,F+1.22),'rust',cut=.03); on_wall('take',-1.58,-2.5,F+1.09,.32,.235,'+x'); lathe('in',[(0,.28),(.16,.24),(.24,.13),(.27,0)],(-1.75,-2.5,F+1.38),'quilt',16)
for i in range(16): t=i*.11; board('in',(.07,.05,.002),(-1.56+.03*math.sin(t*3),-2.5+.02*math.sin(i),F+1.05-i*.066),'cloth',turn=(0,1.35,0),cut=.0005) if i<16 else None
thing('in','painted_wooden_bench',(-1.6,W-TH-.4,F),yaw=0,keep=.6); thing('in','painted_wooden_bench',(-3.3,W-TH-.4,F),yaw=0,keep=.6)
on_wall('synergy',W-TH-.02,-2.4,1.75,1.7,.73,'-y','brass'); on_wall('wait',-W+TH+.02,-2.6,2.0,1.7,.36,'+y','beam'); thing('in','WetFloorSign_01',(-3.9,3.6,F),yaw=.7)
thing('in','metal_trash_can',(-3.9,-4.6,F),only=('rust',),keep=.35,scale=.7)
for i in range(26): board('in',(.15,.2,.002),(-3.9+r(-.7,.8),-4.2+r(-.5,1.1),F+.004+i*.0004),'cloth',turn=(0,0,r(0,6)),cut=.0005)
on_wall('portrait',W-TH-.02,-4.0+.2,1.6,.75,1.0,'-y','brass')
LAMPS=dict(a=[(x,y,2.85,75,(1,.78,.52)) for x in(-1.9,-3.4) for y in(-2.9,3.2)]+[(-6.1,1.6,3.2,60,WARM),(-6.1,-1.5,3.2,20,WARM),(-1.2,0,3.4,70,(1,.8,.6))])
EXPOSURE=.75; VIEW=((-.35,-.9,1.75),(-4.9,.15,1.8),1.5); TITLE='A  Window 5 of 7'
