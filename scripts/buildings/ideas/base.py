# What all six rooms share. X out of the front door, Y along the street, Z up. The front wall is at X = 0.
from kit import *
from shell import *
F,TH=.16,.18
def room(W,D,CE,low,high,floor,ceil,mid=1.15,holes=(),front=(),beams='beam',step=1.75):
    """holes: windows in the side walls (side, x0, x1, z0, z1)."""
    def inner(place,a,b,h):
        for lo,hi,mat in((F,mid,low),(mid,CE,high)):
            m=WHERE[mat]['meters']
            for x0,x1,z0,z1 in rects(a,b,lo,hi,h): part('room').quad([place(x0,z0),place(x1,z0),place(x1,z1),place(x0,z1)],[(x/m,(z-F)/m) for x,z in((x0,z0),(x1,z0),(x1,z1),(x0,z1))],WHERE[mat]['layer'])
    inner(lambda y,z:(-TH,-y,z),-W+TH,W-TH,[(-b,-a,c,d) for a,b,c,d in front]); inner(lambda y,z:(-D+TH,y,z),-W+TH,W-TH,[])
    inner(lambda x,z:(-x,-W+TH,z),TH,D-TH,[(-b,-a,c,d) for s,a,b,c,d in holes if s<0]); inner(lambda x,z:(x,W-TH,z),-D+TH,-TH,[(a,b,c,d) for s,a,b,c,d in holes if s>0])
    world_sheet('room',[(-D+TH,-W+TH,F),(-TH,-W+TH,F),(-TH,W-TH,F),(-D+TH,W-TH,F)],floor,1,0); world_sheet('room',[(-D+TH,W-TH,CE),(-TH,W-TH,CE),(-TH,-W+TH,CE),(-D+TH,-W+TH,CE)],ceil,1,0)
    for s in(-1,1): board('in',(D-2*TH,.03,.16),(-D/2,s*(W-TH-.012),F+.08),beams,seg=.8); mid>F and board('in',(D-2*TH,.035,.07),(-D/2,s*(W-TH-.014),mid),beams,seg=.8) if not any(q[0]==s for q in holes) else None
    board('in',(.03,2*W-2*TH,.16),(-D+TH+.012,0,F+.08),beams,seg=.8); board('in',(.035,2*W-2*TH,.07),(-D+TH+.014,0,mid),beams,seg=.8)
    x=-step*.8
    while x>-D+.4: board('in',(.16,2*W-2*TH,.18),(x,0,CE-.07),beams,seg=.7,cut=.012,grain=1); x-=step
    for s,a,b,c,d in holes: window(a if s<0 else -b,b if s<0 else -a,c,d,(0,s*W,0),0 if s<0 else math.pi,3,2,out=beams,inn=beams)
def bedding(L=1.9,w=.84,z=0,blanket='olive',someone=False,at=(0,0),yaw=0):
    """Mattress, pillow at +y, blanket, and maybe a person under it."""
    with Frame((at[0],at[1],z),(0,0,yaw)):
        cushion('in',(w,L,.15),(0,0,.075),'cloth',e=.28); cushion('in',(w*.66,.34,.13),(r(-.03,.03),L/2-.24,.2),'cloth',e=.5)
        lump=(lambda p:.26*math.exp(-((p[0]-.03)/.24)**2)*(1 if p[1]<.35 else .8)*(1+.18*math.sin(p[1]*5))) if someone else (lambda p:0)
        cushion('in',(w+.1,L*.68,.12),(0,-L*.14,.125),blanket,e=.22,n=16,bend=lambda p:(p[0]*(1+.02*math.sin(p[1]*9)),p[1]+.03*math.sin(p[0]*7),p[2]+(lump(p) if p[2]>0 else 0)+.012*math.sin(p[0]*11+p[1]*8)-(.10 if abs(p[0])>w*.49 else 0)))
def pendant(x,y,CE,z,scale=1): rod('in',[(x,y,CE),(x,y,z+.3)],.012,'rust',6); lathe('in',[(.03,.3),(.07,.26),(.1,.16),(.3,.02),(.31,.0),(.29,.01),(.08,.14)],(x,y,z),'green',20); lathe('in',[(0,.0),(.05,.02),(.06,.07),(.03,.13)],(x,y,z+.0),'top',10,glow=7)
def tube(x,y,CE,along=0,L=1.4):
    size=(L+.05,.2,.05) if along==0 else (.2,L+.05,.05); board('in',size,(x,y,CE-.045),'white',cut=.01)
    for s in(-1,1): a=(x-L/2,y+s*.05) if along==0 else (x+s*.05,y-L/2); b=(x+L/2,y+s*.05) if along==0 else (x+s*.05,y+L/2); rod('in',[(*a,CE-.095),(*b,CE-.095)],.018,'cloth',8,glow=8)
def on_wall(cell,where,a,z,w,h,face,frame=None,glow=0):
    """A sign on a wall. face: '-x','+x','-y','+y' = which way it looks. a: its middle along the wall."""
    P={'+x':[(where,a-w/2,z),(where,a+w/2,z),(where,a+w/2,z+h),(where,a-w/2,z+h)],'-x':[(where,a+w/2,z),(where,a-w/2,z),(where,a-w/2,z+h),(where,a+w/2,z+h)],'-y':[(a-w/2,where,z),(a+w/2,where,z),(a+w/2,where,z+h),(a-w/2,where,z+h)],'+y':[(a+w/2,where,z),(a-w/2,where,z),(a-w/2,where,z+h),(a+w/2,where,z+h)]}[face]
    sign('in',P,cell,glow)
    if frame:
        o=.012*(1 if face[0]=='+' else -1)
        for zz in(z-.02,z+h+.02): board('in',(.035,w+.1,.05) if face[1]=='x' else (w+.1,.035,.05),(where-o*.6,a,zz) if face[1]=='x' else (a,where-o*.6,zz),frame)
        for q in(-1,1): board('in',(.035,.05,h+.09) if face[1]=='x' else (.05,.035,h+.09),(where-o*.6,a+q*(w/2+.02),z+h/2) if face[1]=='x' else (a+q*(w/2+.02),where-o*.6,z+h/2),frame,grain=2)
WARM=(1,.62,.32); COOL=(.78,.92,1.0)
