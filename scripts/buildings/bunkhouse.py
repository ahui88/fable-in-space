# THE BUNKHOUSE (sleep is a privilege): people in drawers. X = out of the front door, Y = up the street, Z = up. Same numbers as src/config/townData.ts.
from rooms import *
W,D,CE,H=4.0,7.8,3.15,4.05; DOOR=(-.95,.95,F,2.5); WIN=[(-3.3,-1.75,1.0,2.3),(1.75,3.3,1.0,2.3)]
SIGN=front(W,D,H,'plum','beam',DOOR,WIN,'bunkname',5.6,1024/176,2.1); HINGE=doors(.95,2.5,'beam','plum'); PORCH=porch_lamps(1.32)
# ── The porch: a roof on posts, everybody's boots, and the washing ──
P=lambda x:2.98-.16*x
for yy in(-W+.12,-1.55,1.55,W-.12): board('out',(.13,.13,P(1.95)-F-.1),(1.95,yy,(P(1.95)+F)/2-.05),'beam',seg=.6,cut=.016,grain=2)
board('out',(.11,2*W+.2,.15),(1.95,0,P(1.95)-.07),'beam',seg=.8)
for i in range(9): yy=-W+.1+i*(2*W-.2)/8; board('out',(2.3,.06,.09),(1.12,yy,P(1.12)+.03),'beam',turn=(0,math.atan(.16),0),grain=0,seg=.8)
for y0 in np.arange(-W-.15,W+.1,1.1): y1=min(y0+1.13,W+.15); a,b=.05,2.4; q=r(-.006,.006); world_sheet('out',[(a,y0,P(a)+.1+q),(b,y0,P(b)+.1+q),(b,y1,P(b)+.1),(a,y1,P(a)+.1)],'roof',1,0); world_sheet('out',[(a,y1,P(a)+.09),(b,y1,P(b)+.09),(b,y0,P(b)+.09+q),(a,y0,P(a)+.09+q)],'roof',1,0)
thing('out','Rockingchair_01',(1.05,2.75,F),yaw=1.2,keep=.35); thing('out','painted_wooden_bench',(.52,-2.55,F),yaw=math.pi/2,keep=.4)
for y,q in((-1.42,1.4),(-1.68,1.7),(1.5,1.3),(1.78,1.6)): thing('out','rubber_boots',(.32,y,F),yaw=q,keep=.12)
rod('out',[(1.95,-W+.1,2.3),(1.95,-2.7,2.2),(1.95,-1.55,2.3)],.006,'cloth',5)
for y,m,w,h in((-3.6,'cloth',.5,.6),(-2.9,'olive',.45,.8),(-2.25,'quilt',.45,.5)): drape('out',[(1.95,y),(1.95,y+w)],2.21-h,2.22,m,wave=.17,deep=.018,rows=3)
on_wall('rate',.10,1.40,1.18,.40,.497,'+x','beam',to='out'); on_wall('lights',.10,-1.42,1.6,.42,.161,'+x','beam',to='out')
thing('out','wine_barrel_01',(2.75,3.5,0),yaw=1.1,keep=.25); thing('out','wooden_crate_01',(-1.6,W+.45,0),yaw=.1,keep=.3); bin_('out',-3.0,W+.45,0); thing('out','exterior_aircon_unit',(-5.2,-W-.24,1.7),yaw=0,only=('ruste',),keep=.2)
rod('out',[(-2.2,-W-.06,.0),(-2.2,-W-.06,3.5),(-1.9,-W-.06,3.75),(-1.9,-W-.06,4.1)],.03,'rust',8)
# ── Inside ──
room(W,D,CE,'steel','lino','white','steel',front=[DOOR]+WIN)
Y=1.62; X0=-1.55; w,h=1.18,.93; OUT={(1,2,0):1.2,(-1,3,1):.78,(-1,1,0):.55,(1,4,2):.22,(1,0,2):.12}   # which drawers are open, and how far
def face(place,yaw,num,on):
    """A drawer's front, standing at `place`, looking along -y in its own space."""
    with Frame(place,(0,0,yaw)):
        W_,H_,b=w-.05,h-.05,.062   # a frame and a panel, not a panel on a board: what's hidden behind another piece is dark, and would show as a black rim
        for q in(-1,1): board('in',(W_,.05,b),(0,0,q*(H_-b)/2),'steel',cut=.012,shift=(0,0),grain=0,seg=.4); board('in',(b,.05,H_-2*b+.01),(q*(W_-b)/2,0,0),'steel',cut=.012,shift=(0,0),grain=2,seg=.4)
        board('in',(W_-2*b+.012,.034,H_-2*b+.012),(0,-.001,0),'steel',cut=.006,grain=0,seg=.4)
        rod('in',[(-.17,-.015,-h*.22),(-.17,-.07,-h*.22),(.17,-.07,-h*.22),(.17,-.015,-h*.22)],.014,'brass',8); board('in',(.24,.012,.18),(0,-.024,h*.2),'brass',cut=.003); sign('in',[(-.1,-.032,h*.2-.074),(.1,-.032,h*.2-.074),(.1,-.032,h*.2+.074),(-.1,-.032,h*.2+.074)],f'n{num}')
        [board('in',(w*.4,.01,.012),(0,-.022,-h*.36+q*.03),'rust',cut=.002) for q in(0,1,2)]; lathe('in',[(0,.02),(.018,.018),(.024,0)],(w/2-.13,-.02,h*.3),'redpeel' if on else 'steel',10,glow=6 if on else 0)
n=0
for s in(-1,1):
    for i in range(5):
        for k in range(3):
            n+=1; x=X0-w*(i+.5); z=F+.12+h*(k+.5); out=OUT.get((s,i,k),0); face((x,s*(Y+.03-out),z),0 if s>0 else math.pi,(n-1)%12+1,n%4==1 or (s,i,k) in((1,2,0),(-1,3,1)))
            if out:
                for q in(-1,1): board('in',(.02,out+.3,h*.42),(x+q*(w/2-.07),s*(Y+.18-out/2),z-h*.24),'steel',grain=1,seg=.4)
                board('in',(w-.14,out+.9,.02),(x,s*(Y+.48-out/2),z-h*.42),'steel',grain=1,seg=.4)
                if out>.4: bedding(L=1.95,w=.92,z=z-h*.40,blanket='quilt' if s>0 else 'olive',someone=out>.6,at=(x,s*(Y+1.0-out)),yaw=math.pi if s>0 else 0)
    L=5*w; mid=X0-L/2; top=F+.12+3*h
    board('in',(L,.1,.12),(mid,s*(Y+.05),F+.06),'rust',seg=.6); board('in',(L,.12,CE-top),(mid,s*(Y+.05),(CE+top)/2),'steel',seg=.6); rod('in',[(X0-.1,s*(Y-.1),top-.02),(X0-L+.1,s*(Y-.1),top-.02)],.018,'brass',8); [rod('in',[(x,s*(Y-.1),top-.02),(x,s*(Y+.02),top-.02)],.012,'brass',6) for x in(X0-.3,mid,X0-L+.3)]
    for i in range(6): board('in',(.03,.08,3*h),(X0-i*w,s*(Y+.04),F+.12+1.5*h),'rust',grain=2,seg=.6)
    # The end of the cabinet, toward the door
    y0,y1=Y-.01,W-TH; board('in',(.04,y1-y0,CE-F),(X0+.02,s*(y0+y1)/2,(CE+F)/2),'steel',grain=1,seg=.5,shift=(0,0)); board('in',(.05,y1-y0,.12),(X0+.03,s*(y0+y1)/2,F+.06),'rust',grain=1,seg=.6); board('in',(.06,.06,CE-F),(X0+.02,s*(Y+.01),(CE+F)/2),'rust',grain=2,seg=.6)
    board('in',(.04,2*W-2*TH if s>0 else .01,.1),(-D+TH+.03,0,CE-.12),'steel',seg=.8) if s>0 else None
EX=X0+.045
on_wall('rate',EX,2.72,1.12,.8,.994,'+x','rust'); on_wall('closeit',EX,2.72,.78,.8,.29,'+x'); on_wall('shared',EX,-2.35,1.72,.72,.284,'+x'); on_wall('lost',EX,-3.2,1.35,.5,.432,'+x'); on_wall('dream',EX,-2.35,1.3,.84,.28,'+x')
# A coin box: no coin, no drawer
board('in',(.16,.30,.42),(X0+.12,1.93,1.42),'redpeel',cut=.016); lathe('in',[(0,.03),(.016,.026),(.022,.0)],(X0+.2,1.93,1.62),'brass',10); board('in',(.012,.012,.055),(X0+.204,1.93,1.50),'top',cut=.002); board('in',(.012,.10,.012),(X0+.204,1.93,1.33),'brass',cut=.002); rod('in',[(X0+.1,1.93,1.62),(X0+.1,1.93,CE)],.012,'rust',6)
# The ladder on its rail
LX=X0-w*4.45
for q in(-.22,.22): rod('in',[(LX+q,-Y+.12,top-.02),(LX+q,-Y+.60,F)],.02,'redpeel',8)
for j in range(9): t=.08+j*.105; rod('in',[(LX-.22,-Y+.60-.48*t,F+(top-F)*t),(LX+.22,-Y+.60-.48*t,F+(top-F)*t)],.015,'redpeel',8)
TUBES=[(-1.0,0),(-3.0,0),(-5.0,0),(-6.9,0)]
for x,y in TUBES: tube(x,y,CE)
BX=-D+TH
board('in',(.05,3.0,.6),(BX+.03,0,2.52),'rust'); on_wall('filed',BX+.062,0,2.28,2.9,.481,'+x'); on_wall('wakeup',BX+.03,-.9,1.5,.72,.327,'+x','rust',glow=2); thing('in','wall_clock',(BX+.01,.95,1.85),yaw=math.pi/2,keep=.5); thing('in','security_camera_01',(BX+.1,-1.45,2.75),yaw=.6,keep=.1)
thing('in','tool_cart',(-7.15,1.0,F),yaw=math.pi/2,keep=.12,scale=.75); [cushion('in',(.4,.55,.1),(-7.15,1.0,F+.77+j*.1),m,e=.4,n=8,turn=r(-.1,.1)) for j,m in enumerate(('cloth','olive','cloth','quilt'))]
thing('in','WetFloorSign_01',(-6.2,.85,F),yaw=2.2); thing('in','rubber_boots',(-5.55,-1.12,F),yaw=1.9,keep=.12); thing('in','rubber_boots',(-5.4,.82,F),yaw=.4,keep=.12); thing('in','alarm_clock_01',(-3.68,1.2,F),yaw=2.4,keep=.3)
# By the door: a bench, for whoever waits for a drawer
thing('in','painted_wooden_bench',(-.62,-2.9,F),yaw=-math.pi/2,keep=.35,scale=(.9,.9,.9)); thing('in','vintage_suitcase',(-.62,2.75,F),yaw=.3,keep=.1,only=('suitcase_01',)); thing('in','vintage_suitcase',(-.95,3.15,F),yaw=1.5,keep=.1,only=('suitcase_01',),scale=.9); thing('in','wooden_crate_02',(-.55,3.45,F),yaw=.1,keep=.3,scale=.7); thing('in','vintage_oil_lamp',(-.55,3.45,F+.34),keep=.12,scale=.8)
bin_('in',-1.2,3.5,F,scale=.6)
LAMPS=dict(inside=[(x,y,CE-.24,88,COOL) for x,y in TUBES],porch=PORCH,sign=SIGN)
VIEWS=dict(a=((-.5,-.2,1.75),(-7,.1,1.4),1.3),b=((-3.2,-.6,1.75),(-4.6,1.4,.7),1.1),c=((-3.9,.7,1.7),(-5.8,-1.6,1.5),1.0),d=((-3.3,.2,1.7),(-1.0,2.4,1.2),1.35),e=((-1.2,3.3,1.7),(-1.5,-3.0,1.3),1.35),f=((10.2,-6.0,1.75),(0,.1,2.75),.86))
