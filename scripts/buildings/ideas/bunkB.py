# THE FILING CABINET: people in drawers
from base import *
W,D,CE=4,7.6,3.3; room(W,D,CE,'steel','steel','lino','white',mid=F,step=1.9,beams='steel')
Y=1.62; n=0
def front(place,yaw,w,h,num,lamp=False,ghost=False):
    """One drawer's front, standing at `place` (its middle), looking along -y in its own space."""
    with Frame(place,(0,0,yaw)):
        board('in',(w-.05,.05,h-.05),(0,0,0),'steel',cut=.014,shift=(0,0)); board('in',(w-.17,.012,h-.17),(0,-.03,0),'steel',cut=.005)
        rod('in',[(-.17,-.03,-h*.22),(-.17,-.085,-h*.22),(.17,-.085,-h*.22),(.17,-.03,-h*.22)],.014,'brass',8)
        board('in',(.24,.012,.17),(0,-.04,h*.2),'brass',cut=.003); sign('in',[(-.1,-.048,h*.2-.07),(.1,-.048,h*.2-.07),(.1,-.048,h*.2+.07),(-.1,-.048,h*.2+.07)],f'n{num}')
        [board('in',(w*.4,.01,.012),(0,-.038,-h*.36+q*.03),'rust',cut=.002) for q in(0,1,2)]
        lathe('in',[(0,.02),(.018,.018),(.024,0)],(w/2-.13,-.036,h*.3),'quilt',10,glow=6 if lamp else 0)
w,h=1.18,.93
for s in(-1,1):
    for i in range(6):
        for k in range(3):
            n+=1; x=-.85-i*w; z=F+.12+h*(k+.5); out={(1,3,0):1.2,(-1,2,0):.55,(-1,4,2):.22}.get((s,i,k),0)
            front((x,s*(Y+.03-out),z),0 if s>0 else math.pi,w,h,(n-1)%12+1,lamp=n%4==1)
            if out:
                for q in(-1,1): board('in',(.02,out,h*.42),(x+q*(w/2-.07),s*(Y+.03-out/2),z-h*.24),'steel',grain=1)
                board('in',(w-.14,out+.9,.02),(x,s*(Y+.48-out/2),z-h*.42),'steel',grain=1)
                if out>.4: bedding(L=1.95,w=.92,z=z-h*.40,blanket='quilt' if out>1 else 'olive',someone=out<1,at=(x,s*(Y+1.0-out)),yaw=0 if s<0 else math.pi)
    board('in',(D-.3,.1,.12),(-D/2,s*(Y+.05),F+.06),'rust',seg=1); board('in',(D-.3,.12,CE-F-.12-3*h),(-D/2,s*(Y+.05),(CE+F+.12+3*h)/2),'steel',seg=1); rod('in',[(-.3,s*(Y-.1),F+3*h+.2),(-D+.3,s*(Y-.1),F+3*h+.2)],.018,'brass',8)
    for i in range(7): board('in',(.03,.08,3*h),(-.85+w/2-i*w,s*(Y+.04),F+.12+1.5*h),'rust',grain=2)
# the ladder on its rail
for q in(-.22,.22): rod('in',[(-2.05+q,-Y+.12,F+3*h+.2),(-2.05+q,-Y+.62,F)],.02,'orange',8)
for j in range(9): t=.08+j*.105; rod('in',[(-2.27,-Y+.62-.5*t,F+(3*h+.2)*t),(-1.83,-Y+.62-.5*t,F+(3*h+.2)*t)],.015,'orange',8)
for x in(-1.5,-3.6,-5.8): tube(x,0,CE,1,1.5)
board('in',(.06,3.0,.62),(-D+TH+.03,0,2.55),'rust'); on_wall('filed',-D+TH+.065,0,2.29,2.9,.5,'+x')
on_wall('rate',-D+TH+.02,.95,1.0,.82,1.01,'+x','rust'); thing('in','wall_clock',(-D+TH+.01,-.95,1.75),yaw=math.pi/2); thing('in','security_camera_01',(-D+TH+.1,-1.45,2.75),yaw=.6,keep=.6)
thing('in','tool_cart',(-6.6,-.95,F),yaw=math.pi/2,keep=.2,scale=.75); [cushion('in',(.4,.55,.1),(-6.6,-.95,F+.77+j*.1),m,e=.4,turn=r(-.1,.1)) for j,m in enumerate(('cloth','olive','cloth','quilt'))]
thing('in','WetFloorSign_01',(-4.9,.62,F),yaw=2.2); thing('in','rubber_boots',(-3.5,-.95,F),yaw=1.9,keep=.6)
LAMPS=dict(a=[(x,0,CE-.3,75,COOL) for x in(-1.5,-3.6,-5.8)])
VIEW=((-.4,-.25,1.7),(-6.5,.12,1.4),1.3); TITLE='B  The filing cabinet'
