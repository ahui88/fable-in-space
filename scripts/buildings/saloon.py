# THE LAST STRAW, inside and out. X = out of the front door, Y = up the street, Z = up. Same numbers as src/config/townData.ts.
from kit import *
W,D,F,TH=5.3,9.2,.16,.18              # half the width, depth, floor, thickness of the walls
DOOR=(-.85,.85,F,2.62); WIN=[(-4.35,-1.95,1.05,2.75),(1.95,4.35,1.05,2.75)]; SIDE=(-6.4,-5.0,1.2,2.6); SKY=(-3.7,-2.3,-.75,.75)
roof=lambda x:4.6+.085*x              # how high the roof is, x meters behind the front (x is negative there)
r=R.uniform
# ── Outside walls: boards, each a little crooked, overlapping like scales ──
def siding(to,at,turn,length,top,holes,pitch=.19):
    """In its own space: the wall runs along x from 0, z up, and faces -y."""
    row=0; z=.1
    with Frame(at,(0,0,turn)):
        while z<max(top(0),top(length)):
            h=pitch; spans=[(0,length)]
            for a,b,c,d in holes:
                if c-.02<z+h*.6 and z+h*.4<d+.02: spans=[q for s,e in spans for q in((s,min(e,a)),(max(s,b),e)) if q[1]-q[0]>.03]
            for s,e in spans:
                x=s
                while x<e-.01:
                    x2=min(e,x+r(1.6,3.6)); x2=e if e-x2<.5 else x2; hh=min(h+.025,top((x+x2)/2)-z)
                    if hh>.04:
                        q=(R.randrange(13)+.12)*.0765; w=WHERE['siding']; m=w['meters']; u0=r(0,3); dz=r(-.004,.004); dy=r(0,.006); lean=.022; n=max(1,int((x2-x)/.7)); P=part(to); gap=.0015
                        for i in range(n):
                            a,b=x+(x2-x-gap)*i/n,x+(x2-x-gap)*(i+1)/n; za,zb=min(z+hh,top(a)),min(z+hh,top(b)); v=q+.066
                            P.quad([T((a,-lean-dy,z+dz)),T((b,-lean-dy,z+dz)),T((b,-dy,zb+dz)),T((a,-dy,za+dz))],[(u0+a/m,q),(u0+b/m,q),(u0+b/m,v),(u0+a/m,v)],w['layer'])
                            P.quad([T((a,0,z+dz)),T((b,0,z+dz)),T((b,-lean-dy,z+dz)),T((a,-lean-dy,z+dz))],[(u0+a/m,q-.008),(u0+b/m,q-.008),(u0+b/m,q),(u0+a/m,q)],w['layer'])
                        P.quad([T((x2-gap,-lean-dy,z+dz)),T((x2-gap,0,z+dz)),T((x2-gap,-dy,za+dz))],[(u0,q),(u0+.01,q),(u0,v)],w['layer'])
                    x=x2
            z+=h; row+=1
siding('out',(0,-W,0),math.pi/2,2*W,lambda x:4.5,[(a+W,b+W,c,d) for a,b,c,d in[DOOR]+WIN])           # front (faces +X)
siding('out',(-D,-W,0),0,D,lambda x:roof(x-D),[(SIDE[0]+D,SIDE[1]+D,SIDE[2],SIDE[3])])                  # faces -Y
siding('out',(0,W,0),math.pi,D,lambda x:roof(-x),[(-SIDE[1],-SIDE[0],SIDE[2],SIDE[3])])                 # faces +Y
siding('out',(-D,W,0),-math.pi/2,2*W,lambda x:roof(-D),[(2.0,3.0,F,2.3)])                               # the back
for x,y in((0,-W),(0,W),(-D,-W),(-D,W)): board('out',(.16,.16,(4.5 if x==0 else roof(x))),(x+(.0 if x==0 else -.0),y,(4.5 if x==0 else roof(x))/2),'beam',seg=.9)
for y in(-W,W): board('out',(D,.05,.22),(-D/2,y+math.copysign(.04,y),.1),'beam',seg=1)
board('out',(.06,2*W,.24),(.045,0,.06),'beam',seg=1)
# The back door, for deliveries nobody asked about
with Frame((-D-.03,-2.5+W-W-.0,0)):
    pass
board('out',(.06,1.0,2.12),(-D-.02,2.8,F+1.08),'peel',grain=2,seg=.6)
# ── The false front: taller than the house, like the ambitions of whoever built it ──
y=-W-.2
while y<W+.2:
    w=r(.17,.25); w=min(w,W+.2-y); t=6.15+(.42 if abs(y+w/2)<3.75 else 0)+r(-.035,.03); b=4.28+r(-.02,.02); board('out',(.035,w-.006,t-b),(.075+r(-.004,.004),y+w/2,(t+b)/2),'worn',seg=.7,cut=.004); y+=w
for z,a in((4.42,2*W+.4),(6.02,2*W+.36)): board('out',(.05,a,.13),(.012,0,z),'beam',seg=1)
for s in(-1,1):
    board('out',(.14,1.7,.09),(.09,s*(3.75+.82),6.2),'beam',seg=.8); board('out',(.12,.10,.5),(.09,s*3.77,6.42),'beam')
    for k in(1.2,4.4): board('out',(.09,.09,2.5),(-.62,s*k,5.25),'beam',turn=(0,.55,0),grain=2) # props behind it
board('out',(.16,7.7,.10),(.09,0,6.66),'beam',seg=.8); board('out',(.12,2*W+.5,.10),(.11,0,4.32),'beam',seg=.8)
# The name, with two lamps leaning over it
board('out',(.05,6.5,1.36),(.125,0,5.36),'beam',grain=1,seg=1,cut=.012); sign('out',[(.156,-3.12,4.79),(.156,3.12,4.79),(.156,3.12,5.95),(.156,-3.12,5.95)],'name')
for a,b,c,d in((-3.2,3.2,4.72,4.80),(-3.2,3.2,5.94,6.02)): board('out',(.03,b-a,d-c),(.165,0,(c+d)/2),'beam',seg=1)
for s in(-1,1): board('out',(.03,.08,1.3),(.165,s*3.17,5.37),'beam')
for yy in(-1.9,1.9):
    rod('out',[(.08,yy,6.3),(.3,yy,6.5),(.62,yy,6.52),(.78,yy,6.38),(.80,yy,6.3)],.016,'rust',8); lathe('out',[(.03,.16),(.05,.12),(.19,.0),(.2,-.012),(.18,-.005),(.04,.1)],(.80,yy,6.16),'rust',18); lathe('out',[(.0,.0),(.045,.02),(.05,.05),(.03,.09)],(.80,yy,6.15),'top',10,glow=7)
# ── Roof ──
o=.28
for y0 in np.arange(-W-o,W+o-.01,1.1):
    y1=min(y0+1.13,W+o); 
    for x0,x1,l in((-.02,-3.2,.0),(-3.1,-6.4,.006),(-6.3,-D-.35,.012)):
        z=lambda x:roof(x)+.10+.018-l+r(-.006,.006); q=[(x1,y0,z(x1)),(x0,y0,z(x0)),(x0,y1,z(x0)),(x1,y1,z(x1))]; 
        if y1>SKY[2]-.1 and y0<SKY[3]+.1 and x1<SKY[1] and x0>SKY[0]:   # around the skylight
            for a,b,c,d in((x1,x0,y0,min(y1,SKY[2])),(x1,x0,max(y0,SKY[3]),y1),(x1,min(x0,SKY[0]),max(y0,SKY[2]),min(y1,SKY[3])),(max(x1,SKY[1]),x0,max(y0,SKY[2]),min(y1,SKY[3]))):
                if b-a>.01 and d-c>.01: world_sheet('out',[(a,c,z(a)),(b,c,z(b)),(b,d,z(b)),(a,d,z(a))],'roof',1,0)
        else: world_sheet('out',q,'roof',1,0)
for s in(-1,1): board('out',(D+.35,.035,.17),(-D/2-.17,s*(W+o-.02),roof(-D/2-.17)+.04),'beam',turn=(0,-.085,0),seg=1)
board('out',(.035,2*W+2*o,.17),(-D-.35,0,roof(-D-.35)+.04),'beam',seg=1)
for y0,y1,x0,x1 in((SKY[2]-.06,SKY[2],SKY[0],SKY[1]),(SKY[3],SKY[3]+.06,SKY[0],SKY[1])): board('out',(x1-x0+.12,.06,.3),((x0+x1)/2,(y0+y1)/2,roof((x0+x1)/2)+.1),'peel',turn=(0,-.085,0))
for x in(SKY[0]-.03,SKY[1]+.03,(SKY[0]+SKY[1])/2): board('out',(.05,SKY[3]-SKY[2],.3 if x!=(SKY[0]+SKY[1])/2 else .05),(x,0,roof(x)+(.1 if x!=(SKY[0]+SKY[1])/2 else .22)),'peel',grain=1)
rod('out',[(-7.95,4.35,3.5),(-7.95,4.35,5.6)],.09,'rust',14); lathe('out',[(.0,.2),(.2,.05),(.2,.03),(.0,.03)],(-7.95,4.35,5.68),'rust',14); lathe('out',[(.17,.0),(.1,.12)],(-7.95,4.35,4.0),'rust',14)
rod('out',[(-7.2,-3.6,3.9),(-7.2,-3.6,6.6)],.02,'rust',6)
for z,l in((6.5,.9),(6.2,.7),(5.9,.5)): rod('out',[(-7.2,-3.6-l/2,z),(-7.2,-3.6+l/2,z)],.009,'rust',5)
# ── Windows and doors ──
def window(a,b,c,d,at,turn,n=3,m=2,sill=True):
    """The opening from x=a to b, z=c to d. In its own space the wall faces -y and is TH thick."""
    with Frame(at,(0,0,turn)):
        cx,cz=(a+b)/2,(c+d)/2
        for s,x in((-1,a),(1,b)): board('out',(.13,.045,d-c+.26),(x+s*.06,-.045,cz),'peel',grain=2,seg=.7,shift=(r(0,1),r(0,1))); board('in',(.12,.03,d-c+.24),(x+s*.055,TH+.02,cz),'beam',grain=2)
        board('out',(b-a+.34,.05,.15),(cx,-.05,d+.07),'peel',seg=.7); board('in',(b-a+.3,.035,.13),(cx,TH+.02,d+.06),'beam')
        board('out',(b-a+.4,.17,.05),(cx,-.07,c-.025),'peel',seg=.7,turn=(.08,0,0)); board('in',(b-a+.3,.16,.04),(cx,TH+.06,c-.02),'beam',seg=.8)
        for s,x in((-1,a),(1,b)): board('in',(.03,TH,d-c),(x-s*.0-s*.01,TH/2,cz),'peel',grain=2)
        board('in',(b-a,TH,.03),(cx,TH/2,d-.01),'peel'); board('in',(b-a,TH,.03),(cx,TH/2,c+.005),'peel')
        for i in range(n+1): 
            x=a+.03+(b-a-.06)*i/n; board('out',(.05 if i in(0,n) else .028,.045,d-c),(x,.06,cz),'peel',grain=2,seg=.6)
        for j in range(m+1): 
            z=c+.03+(d-c-.06)*j/m; board('out',(b-a,.045,.06 if j in(0,m) else .028),(cx,.06,z),'peel',seg=.6)
        for i in range(n):
            for j in range(m):
                x0,x1=a+(b-a)*i/n,a+(b-a)*(i+1)/n; z0,z1=c+(d-c)*j/m,c+(d-c)*(j+1)/m; t=r(-.004,.004); sheet('glass',[(x0,.06+t,z0),(x1,.06-t,z0),(x1,.06,z1),(x0,.06,z1)],'top',uv=[(0,0),(1,0),(1,1),(0,1)])
for a,b,c,d in WIN: window(a,b,c,d,(0,0,0),math.pi/2,4,3)
window(*SIDE,(0,-W,0),0,2,2); window(-SIDE[1],-SIDE[0],SIDE[2],SIDE[3],(0,W,0),math.pi,2,2)
sheet('glass',[(SKY[0],SKY[2],roof(SKY[0])+.21),(SKY[1],SKY[2],roof(SKY[1])+.21),(SKY[1],SKY[3],roof(SKY[1])+.21),(SKY[0],SKY[3],roof(SKY[0])+.21)],'top',uv=[(0,0),(1,0),(1,1),(0,1)])
for s in(-1,1): board('out',(TH+.1,.09,DOOR[3]-F+.1),(-TH/2+.02,s*.89,(DOOR[3]+F)/2),'peel',grain=2,seg=.6); board('out',(.05,.15,DOOR[3]-F+.15),(.05,s*.98,(DOOR[3]+F)/2+.05),'peel',grain=2,seg=.6)
board('out',(TH+.1,1.95,.10),(-TH/2+.02,0,DOOR[3]+.03),'peel',seg=.6); board('out',(.06,2.3,.18),(.055,0,DOOR[3]+.14),'peel',seg=.6); board('out',(TH+.14,1.7,.03),(-TH/2,0,F+.008),'top',seg=.6)
sign('out',[(.092,-1.0,2.85+.12),(.092,1.0,2.85+.12),(.092,1.0,3.05+.12),(.092,-1.0,3.05+.12)],'sub'); board('out',(.03,2.08,.26),(.075,0,3.07),'beam')
# The two swinging doors: made around their hinge, at y=0, running to +y
for n,s in(('doorL',1),('doorR',-1)):
    w=.815; z0,z1=0,1.2
    f=lambda y:s*y
    for y in(.045,w-.045): board(n,(.036,.09,z1),(0,f(y),z1/2+(.05 if y>.1 else 0)),'top',grain=2,shift=(r(0,1),r(0,1)))
    for z,h in((.09,.18),(.62,.09),(1.13,.11)): board(n,(.034,w-.1,h),(0,f(w/2),z),'top')
    for a,b in((.2,.57),(.68,1.07)):
        k=int((b-a)/.042)
        for i in range(k): board(n,(.034,w-.17,.012),(0,f(w/2),a+(i+.5)*(b-a)/k),'top',turn=(0,.6,0),cut=.003)
    for z in(.12,1.1): rod(n,[(0,f(-.005),z-.04),(0,f(-.005),z+.04)],.016,'rust',8)
# ── Porch ──
PX=2.0
for i in range(11): board('out',(.184,2*W,.035),(.1+i*.186,0,F-.018+r(-.003,.003)),'porch',grain=1,seg=.8,shift=(r(0,2),(R.randrange(13)+.05)/13*2-.0))
board('out',(.04,2*W,.16),(PX+.05,0,F-.1),'beam',seg=1); board('out',(.30,2.4,.05),(PX+.24,0,.075),'beam',grain=1,seg=.8); board('out',(.03,2.4,.08),(PX+.38,0,.03),'beam')
prf=lambda x:3.42-.21*x
for yy in(-W+.12,-1.75,1.75,W-.12):
    board('out',(.13,.13,prf(1.9)-F-.1),(1.9,yy,(prf(1.9)+F)/2-.05),'beam',seg=.6,cut=.012); board('out',(.18,.18,.12),(1.9,yy,F+.06),'beam')
    for s in(-1,1):
        if abs(yy+s*.4)<W: board('out',(.07,.07,.62),(1.9,yy+s*.21,prf(1.9)-.35),'beam',turn=(-s*.78,0,0),grain=2)
board('out',(.12,2*W+.2,.16),(1.9,0,prf(1.9)-.07),'beam',seg=.8,cut=.012)
for i in range(12): yy=-W+.1+i*(2*W-.2)/11; board('out',(2.3,.07,.10),(1.1,yy,prf(1.1)+.03),'beam',turn=(0,math.atan(.21),0),seg=.8)
for y0 in np.arange(-W-.15,W+.1,1.1):
    y1=min(y0+1.13,W+.15); a,b=.05,2.42; t=r(-.006,.006)
    world_sheet('out',[(a,y0,prf(a)+.105+t),(b,y0,prf(b)+.105+t),(b,y1,prf(b)+.105),(a,y1,prf(a)+.105)],'roof',1,0); world_sheet('out',[(a,y1,prf(a)+.095),(b,y1,prf(b)+.095),(b,y0,prf(b)+.095+t),(a,y0,prf(a)+.095+t)],'roof',1,0)
board('out',(.02,2*W+.3,.03),(2.42,0,prf(2.42)+.1),'roof',seg=1)
for s in(-1,1): # railing
    a,b=1.82,W-.19; m=(a+b)/2
    board('out',(.10,b-a,.05),(1.9,s*m,F+.95),'beam',seg=.7); board('out',(.05,b-a,.06),(1.9,s*m,F+.2),'beam',seg=.7)
    n=int((b-a)/.16)
    for i in range(n): board('out',(.035,.035,.72),(1.9+r(-.004,.004),s*(a+(i+.5)*(b-a)/n),F+.57),'beam',turn=(r(-.02,.02),0,0),cut=.003)
# ── What stands around outside ──
thing('out','Rockingchair_01',(.95,3.75,F-.1),yaw=2.0,keep=.45); thing('out','painted_wooden_bench',(.42,-3.2,F),yaw=math.pi/2)
thing('out','wine_barrel_01',(.55,1.35+.25,F),yaw=.4,keep=.4); thing('out','Lantern_01',(.5,1.55,F+.87),yaw=.5,keep=.12,scale=1.2)
thing('out','wine_barrel_01',(2.75,-4.6,.0),yaw=1.4,keep=.4); thing('out','wooden_barrels_01',(1.1,-4.75,F),only=('barrel01',),keep=0) if False else None
thing('out','wine_barrel_01',(1.35,-4.75,F),yaw=2.4,keep=.4); thing('out','wooden_bucket_01',(2.45,-3.85,0),yaw=.7,keep=.5)
thing('out','wooden_crate_01',(1.3,4.75,F),yaw=1.75,keep=.5); thing('out','metal_jerrycan_green',(1.35,4.72,F+.33),yaw=.9,keep=.3)
thing('out','industrial_wall_lamp',(.055,-1.45,2.35),yaw=math.pi/2,keep=.7); thing('out','industrial_wall_lamp',(.055,1.45,2.35),yaw=math.pi/2,keep=.7)
for s in(-1,1): lathe('out',[(.0,-.1),(.05,-.06),(.055,.05),(.0,.09)],(.115,s*1.45,2.36),'top',10,glow=6)
thing('out','security_camera_01',(1.72,-1.6,2.62),yaw=2.5,keep=.3); sign('out',[(1.97,-2.62,1.28),(1.97,-1.98,1.28),(1.97,-1.98,1.55),(1.97,-2.62,1.55)],'morale') if False else None
thing('out','exterior_aircon_unit',(-3.2,-W-.24,1.9),yaw=0,only=('rusted',),keep=.5) if False else None
with Frame((-2.6,-W-.22,1.75)): thing('out','exterior_aircon_unit',(-.51,0,0),only=('ruste',),keep=.6)
thing('out','utility_box_01',(-1.2,W+.27,.0),yaw=math.pi); thing('out','propane_tank',(-2.1,W+.35,0),yaw=.6,keep=.5); thing('out','propane_tank',(-2.5,W+.32,0),yaw=2.6,keep=.5); thing('out','metal_trash_can',(-7.6-.0,-W-.5,0),only=('rust',),keep=.4)
rod('out',[(-1.2,W+.06,1.1),(-1.2,W+.06,3.1),(-.9,W+.06,3.3),(-.9,W+.06,4.3)],.02,'rust',8); rod('out',[(-2.1,W+.35,.5),(-2.1,W+.3,.7),(-2.1,W+.05,.8)],.014,'rust',6)
sheet('out',[(1.1,-.55,F+.012),(1.75,-.55,F+.012),(1.75,.55,F+.012),(1.1,.55,F+.012)],'top',uv=None) if False else sign('out',[(1.7,-.6,F+.014),(1.7,.6,F+.014),(1.12,.6,F+.014),(1.12,-.6,F+.014)],'mat')
# ── Inside: walls, floor, ceiling (these get their own picture of the light) ──
def rects(a,b,c,d,holes):
    """The wall from a to b and c to d, in pieces around its holes."""
    xs=sorted({a,b,*[h for q in holes for h in q[:2] if a<h<b]}); zs=sorted({c,d,*[h for q in holes for h in q[2:] if c<h<d]})
    for x0,x1 in zip(xs,xs[1:]):
        for z0,z1 in zip(zs,zs[1:]):
            if not any(q[0]<=x0+1e-6 and q[1]>=x1-1e-6 and q[2]<=z0+1e-6 and q[3]>=z1-1e-6 for q in holes): yield x0,x1,z0,z1
CH=1.12
def inner(place,a,b,top,holes):
    for lo,hi,mat in((F,CH,'panel'),(CH,None,'wall')):
        for x0,x1,z0,z1 in rects(a,b,lo,hi or 3.7,holes): P=[place(x0,z0),place(x1,z0),place(x1,z1),place(x0,z1)]; m=WHERE[mat]['meters']; part('room').quad(P,[(x/m,z/m) for x,z in((x0,z0),(x1,z0),(x1,z1),(x0,z1))],WHERE[mat]['layer'])
        if hi is None:
            m=WHERE[mat]['meters']; part('room').quad([place(a,3.7),place(b,3.7),place(b,top(b)),place(a,top(a))],[(a/m,3.7/m),(b/m,3.7/m),(b/m,top(b)/m),(a/m,top(a)/m)],WHERE[mat]['layer'])
inner(lambda y,z:(-TH,-y,z),-W+TH,W-TH,lambda y:roof(-TH),[(-b,-a,c,d) for a,b,c,d in[DOOR]+WIN])      # the front wall, from inside
inner(lambda y,z:(-D+TH,y,z),-W+TH,W-TH,lambda y:roof(-D+TH),[])
inner(lambda x,z:(-x-0,-W+TH,z) if False else (-x,-W+TH,z),TH,D-TH,lambda x:roof(-x),[(-SIDE[1],-SIDE[0],SIDE[2],SIDE[3])])
inner(lambda x,z:(x,W-TH,z),-D+TH,-TH,roof,[SIDE])
world_sheet('room',[(-D+TH,-W+TH,F),(-TH,-W+TH,F),(-TH,W-TH,F),(-D+TH,W-TH,F)],'floor',1,0)
cz=lambda x:roof(x)-.02
for x0,x1,y0,y1 in rects(-D+TH,-TH,-W+TH,W-TH,[SKY]): world_sheet('room',[(x0,y1,cz(x0)),(x1,y1,cz(x1)),(x1,y0,cz(x1)),(x0,y0,cz(x0))],'ceil',1,0)
for x in(SKY[0],SKY[1]): 
    q=[(x,SKY[2],cz(x)),(x,SKY[3],cz(x)),(x,SKY[3],roof(x)+.2),(x,SKY[2],roof(x)+.2)]; sheet('room',q if x==SKY[0] else [q[1],q[0],q[3],q[2]],'wall')
for y in(SKY[2],SKY[3]): q=[(SKY[1],y,cz(SKY[1])),(SKY[0],y,cz(SKY[0])),(SKY[0],y,roof(SKY[0])+.2),(SKY[1],y,roof(SKY[1])+.2)]; sheet('room',q if y==SKY[2] else [q[1],q[0],q[3],q[2]],'wall')
# Timbers
for x in(-1.35,-4.25,-6.0,-7.75): board('in',(.12,2*W-2*TH,.17),(x,0,roof(x)-.11),'beam',seg=.35,cut=.012)
for x in(-3.0,-6.0): 
    if x==-6.0: board('in',(.2,2*W-2*TH,.22),(x,0,roof(x)-.3),'beam',seg=.35,cut=.016)
for a,b,at,ax in((-W+TH,W-TH,-D+TH+.015,1),(-W+TH,W-TH,-TH-.015,1)):
    for s0,s1 in(((a,b),) if at<-1 else ((a,WIN[0][0]-.12),(WIN[0][1]+.12,DOOR[0]-.13),(DOOR[1]+.13,WIN[1][0]-.12),(WIN[1][1]+.12,b))): board('in',(.035,s1-s0,.075),(at,(s0+s1)/2,CH+.02),'beam',seg=.8); 
    for s0,s1 in(((a,b),) if at<-1 else ((a,DOOR[0]-.1),(DOOR[1]+.1,b))): board('in',(.025,s1-s0,.14),(at,(s0+s1)/2,F+.07),'beam',seg=.8)
for s in(-1,1):
    for s0,s1 in((-D+TH,SIDE[0]-.12),(SIDE[1]+.12,-TH)): board('in',(s1-s0,.035,.075),((s0+s1)/2,s*(W-TH-.015),CH+.02),'beam',seg=.8)
    board('in',(D-2*TH,.025,.14),(-D/2,s*(W-TH-.012),F+.07),'beam',seg=.8)
for s in(-1,1): board('in',(.03,.14,DOOR[3]-F+.12),(-TH-.015,s*.95,(DOOR[3]+F)/2),'beam',grain=2)
board('in',(.035,2.2,.15),(-TH-.015,0,DOOR[3]+.1),'beam')
# ── The bar ──
BX,B0,B1,BH=-6.75,-3.9,2.3,F+1.08
board('room',(.68,B1-B0,.06),(BX,(B0+B1)/2,BH-.03),'top',grain=1,seg=.0,cut=.018); board('in',(.05,B1-B0-.02,.09),(BX+.33,(B0+B1)/2,BH-.1),'beam',seg=.6)
m=WHERE['panel']['meters']; part('room').quad([(BX+.25,B0,F),(BX+.25,B1,F),(BX+.25,B1,BH-.05),(BX+.25,B0,BH-.05)],[(a/m,b/m) for a,b in((B0,.1),(B1,.1),(B1,1.1),(B0,1.1))],WHERE['panel']['layer'])
part('room').quad([(BX-.22,B1,F),(BX-.22,B0,F),(BX-.22,B0,BH-.05),(BX-.22,B1,BH-.05)],[(a/m,b/m) for a,b in((B1,.1),(B0,.1),(B0,1.1),(B1,1.1))],WHERE['panel']['layer'])
for y,s in((B0,-1),(B1,1)): q=[(BX+.25,y,F),(BX-.22,y,F),(BX-.22,y,BH-.05),(BX+.25,y,BH-.05)]; sheet('room',q[::-1] if s<0 else q,'panel') if False else sheet('room',[q[0],q[1],q[2],q[3]] if s>0 else [q[1],q[0],q[3],q[2]],'panel')
n=9
for i in range(n+1): y=B0+.05+(B1-B0-.1)*i/n; board('in',(.03,.09,BH-F-.1),(BX+.265,y,(BH+F)/2-.03),'beam',grain=2,cut=.005)
for z,h in((F+.09,.18),(BH-.13,.1)): board('in',(.03,B1-B0,h),(BX+.268,(B0+B1)/2,z),'beam',seg=.6)
rod('in',[(BX+.46,B0+.05,F+.2),(BX+.46,B1-.05,F+.2)],.022,'rust',10)
for i in range(6): y=B0+.3+(B1-B0-.6)*i/5; rod('in',[(BX+.28,y,F+.2),(BX+.46,y,F+.2)],.014,'rust',6)
# Taps: brown, and clear
for y,cell in((-1.95,'brown'),(-1.55,'clear')):
    lathe('in',[(.075,0),(.075,.02),(.04,.035),(.035,.33),(.05,.35),(.05,.38),(.0,.41)],(BX-.12,y,BH),'rust',14); rod('in',[(BX-.12,y,BH+.27),(BX-.0,y,BH+.27),(BX+.05,y,BH+.23),(BX+.05,y,BH+.18)],[.018,.018,.016,.013],'rust',8)
    rod('in',[(BX-.12,y,BH+.38),(BX-.09,y,BH+.56)],[.012,.024],'top',8); sign('in',[(BX-.07,y-.09,BH+.42),(BX-.07,y+.09,BH+.42),(BX-.075,y+.09,BH+.50),(BX-.075,y-.09,BH+.50)],cell); board('in',(.012,.19,.09),(BX-.081,y,BH+.46),'beam')
board('in',(.2,.75,.012),(BX+.05,-1.75,BH+.006),'rust',cut=.003)
thing('in','CashRegister_01',(BX-.02,1.35,BH),yaw=-math.pi/2+.0,keep=.45,scale=.85); sign('in',[(BX+.2,.62,BH+.004),(BX+.2,.86,BH+.004),(BX+.06,.86,BH+.004),(BX+.06,.62,BH+.004)],'tab')
def glass(at,full='brown',h=.13,r0=.032,r1=.038):
    """A tumbler: thick bottom, and what's left in it."""
    lathe('glassy',[(r0,0),(r1,h),(r1-.004,h),(r0-.004,.012),(0,.012)],at,'top',12); 
    if full: lathe('in',[(r0-.005,.014),(r0-.002,h*.55),(0,h*.55)],at,'rust' if full=='brown' else 'peel',12)
for y,f in((-2.9,'brown'),(-2.75,None),(-.95,'brown'),(.2,'brown'),(.95,None),(1.9,'clear')): glass((BX+r(-.05,.18),y,BH),f)
def bottle(at,mat,h=.3,w=.036,label=None,lean=0):
    w*=r(.92,1.1); h*=r(.92,1.08); lathe('in',[(0,.004),(w*.9,0),(w,.012),(w,h*.55),(w*.75,h*.66),(w*.34,h*.76),(w*.32,h*.95),(w*.42,h*.955),(w*.42,h),(0,h)],at,mat,10)
    if label:
        x,y,ww,hh=WHERE['sign']['cells'][label]; A=[-.9+1.8*i/5 for i in range(6)]; t=r(-.5,.5); P=part('in')
        for i in range(5): q=[(at[0]+(w+.001)*math.cos(a+t),at[1]+(w+.001)*math.sin(a+t),at[2]+z) for a,z in((A[i],h*.14),(A[i+1],h*.14),(A[i+1],h*.44),(A[i],h*.44))]; P.quad([T(p) for p in q],[(x+ww*u,1-y-hh+hh*v) for u,v in((i/5,0),((i+1)/5,0),((i+1)/5,1),(i/5,1))],WHERE['sign']['layer'])
# The wall behind it: cupboards, three shelves, a mirror that has seen things
SX=-D+TH
board('room',(.5,5.7,.05),(SX+.27,-.85,F+.98),'top',grain=1,cut=.012); sheet('room',[(SX+.5,-3.68,F),(SX+.5,1.98,F),(SX+.5,1.98,F+.955),(SX+.5,-3.68,F+.955)],'panel')
sheet('room',[(SX+.5,1.98,F),(SX+.0,1.98,F),(SX+.0,1.98,F+.955),(SX+.5,1.98,F+.955)],'panel')
for i in range(8): y=-3.63+i*5.56/7; board('in',(.025,.08,.95),(SX+.51,y,F+.48),'beam',grain=2,cut=.004)
for z in(F+.07,F+.9): board('in',(.025,5.64,.1),(SX+.51,-.85,z),'beam',seg=.8,cut=.004)
for i in range(7): lathe('in',[(0,.02),(.016,.014),(.016,.004),(.008,0)],(0,0,0),'rust',8) if False else rod('in',[(SX+.52,-3.35+i*5.56/7+.12,F+.5),(SX+.55,-3.35+i*5.56/7+.12,F+.5)],.014,'rust',8)
SH=[1.62,2.02,2.42]
for a,b in((-3.7,-1.55),(-.15,2.0)):
    for z in SH: board('in',(.24,b-a,.03),(SX+.13,(a+b)/2,z),'beam',grain=1,seg=.6)
    for y in(a+.02,b-.02,(a+b)/2): board('in',(.24,.035,1.32),(SX+.13,y,2.0),'beam',grain=2,cut=.004)
    board('in',(.3,b-a+.12,.07),(SX+.15,(a+b)/2,2.7),'beam',seg=.6)
    for z in[F+1.005]+[q+.015 for q in SH]:
        y=a+.1
        while y<b-.1:
            if abs(y-(a+b)/2)>.06 and R.random()<.82: k=R.choice(['rust','top','peel','peel','roof','top']); bottle((SX+.13+r(-.05,.05),y,z),k,h=r(.24,.33),w=r(.032,.045),label=R.choice(['label1','label2','label3','label1',None]))
            y+=r(.09,.17)
thing('in','ornate_mirror_01',(SX+.01,-.85,1.98),yaw=math.pi/2,scale=1.75,keep=.35); 
thing('in','bull_head',(SX+.24,-.85,2.86),yaw=math.pi/2,keep=.3,scale=1.05); board('in',(.05,.5,.62),(SX+.03,-.85,3.02),'top',grain=2)
board('in',(.34,.9,.04),(SX+.17,2.95-.0,2.25),'beam',grain=1)
for y in(2.62,3.28): board('in',(.28,.03,.03),(SX+.15,y,2.14),'rust',turn=(0,.6,0))
thing('in','Television_01',(SX+.24,2.95,2.27),yaw=math.pi/2+.25,scale=1.15)
sign('in',[(-D+TH+.03,3.75,1.45),(-D+TH+.03,4.65,1.45),(-D+TH+.03,4.65,2.35),(-D+TH+.03,3.75,2.35)],'menu'); board('in',(.03,.98,.98),(-D+TH+.014,4.2,1.9),'top')
thing('in','jug_01',(SX+.25,1.7,F+1.005),yaw=1,keep=.4); thing('in','brass_goblets',(SX+.2,-1.2,F+1.005),only=('_01',),yaw=.4,keep=.25); thing('in','vintage_radio_transceiver',(SX+.25,-.6,F+1.005),only=('transceiver_radio','transceiver'),yaw=math.pi/2,keep=.12) if False else thing('in','mantel_clock_01',(SX+.2,-.55,F+1.005),yaw=math.pi/2,keep=.12,scale=1.3)
# Two barrels on their sides under the shelves, piped to the taps
for y in(-3.1,-2.2):
    with Frame((SX+.42,y,F+.42),(0,math.pi/2,0)): pass
# ── Stools, tables, chairs ──
for i,y in enumerate((-3.35,-2.55,.75,1.55)): thing('in','metal_stool_01',(BX+.83+r(-.05,.05),y+r(-.05,.05),F),yaw=r(0,6),keep=.22,scale=.9)
def table(x,y,chairs,a0):
    thing('in','round_wooden_table_01',(x,y,F),yaw=a0,scale=(.80,.80,.77),keep=.35)
    for k,(n,a,d) in enumerate(chairs): a+=a0; thing('in',n,(x+d*math.cos(a),y+d*math.sin(a),F),yaw=a-math.pi/2+r(-.18,.18) if False else a-math.pi/2,scale=.93 if n.endswith('1') else .74)
C1,C2='painted_wooden_chair_01','painted_wooden_chair_02'
table(-2.55,3.2,[(C2,0,.80),(C1,2.2,.80),(C2,4.1,.92)],.3); table(-2.35,-3.05,[(C1,.4,.80),(C2,2.9,.80)],-.4); table(-5.05,3.75,[(C2,-.6,.80),(C1,1.9,.86)],.8)
TZ=F+.785
glass((-2.4,3.45,TZ)); glass((-2.7,2.95,TZ),None); glass((-2.3,-2.8,TZ)); glass((-5.2,3.5,TZ),'clear'); bottle((-2.62,3.2,TZ),'peel',.31,.04,'label1'); bottle((-2.5,-3.25,TZ),'top',.3,.04,'label2')
thing('in','chess_set',(-5.0,3.85,TZ),yaw=.5,keep=.12,scale=.8); 
# ── The rest of it ──
thing('in','barrel_stove',(-7.95,4.35,F),yaw=-1.2,keep=.5); rod('in',[(-7.95,4.35,F+.8),(-7.95,4.35,2.0),(-7.95,4.35,3.95)],.085,'rust',14); lathe('in',[(.12,0),(.12,.03),(.088,.03)],(-7.95,4.35,1.9),'rust',14)
for x,y in((-2.55,2.9),(-2.35,-2.9),(-5.9,-2.4),(-5.9,1.2)): thing('in','hanging_industrial_lamp',(x,y,roof(x)-.1),keep=.4,yaw=r(0,6),glow={'hanging_industrial_lamp_glass':5},skip=('keepglass',)); lathe('in',[(0,-.05),(.05,-.03),(.055,.03),(.02,.09)],(x,y,roof(x)-.1-1.27),'top',10,glow=7)
thing('in','dartboard',(-2.6,-W+TH+.01,1.85),yaw=math.pi); thing('in','fancy_picture_frame_02',(-7.6,W-TH-.02,2.1),yaw=0,keep=.08); thing('in','fancy_picture_frame_01',(-3.0,W-TH-.02,2.05),yaw=0,scale=1.5,tilt=(0,.07))
for z,(a,b,h,c) in((0,(-1.55,-.95,1.5,'poster')),): sign('in',[(b,-W+TH+.012,h),(a,-W+TH+.012,h),(a,-W+TH+.012,h+.9),(b,-W+TH+.012,h+.9)],c)
sign('in',[(-TH-.03,1.75,2.98),(-TH-.03,1.05,2.98) if False else (-TH-.03,.8,2.98),(-TH-.03,.8,3.5),(-TH-.03,1.75,3.5)],'rules') if False else sign('in',[(-8.55,-W+TH+.012,1.5),(-9.0+.05,-W+TH+.012,1.5),(-9.0+.05,-W+TH+.012,1.9),(-8.55,-W+TH+.012,1.9)],'staff')
sign('in',[(-3.35,-W+TH+.012,1.55),(-4.35,-W+TH+.012,1.55),(-4.35,-W+TH+.012,2.28),(-3.35,-W+TH+.012,2.28)],'rules')
sign('in',[(-4.45,W-TH-.012,1.5),(-3.75,W-TH-.012,1.5),(-3.75,W-TH-.012,1.8),(-4.45,W-TH-.012,1.8)],'morale'); thing('in','security_camera_01',(-4.1,W-TH-.12,3.55),yaw=.0,keep=.3)
thing('in','Ukulele_01',(-1.1,W-TH-.03,1.75),yaw=0,keep=.4); thing('in','WetFloorSign_01',(-5.0,-3.9,F),yaw=.6); thing('in','garden_gnome',(SX+.18,-3.4,2.735),yaw=math.pi/2+.4,keep=.12,scale=.75)
thing('in','wine_barrel_01',(-8.35,3.0-.1,F),yaw=1,keep=.4); thing('in','wine_barrel_01',(-.75,-4.55,F),yaw=1,keep=.4); thing('in','wooden_crate_01',(-1.45,-4.72,F),yaw=.15,keep=.5); thing('in','boombox',(-.75,-4.6,F+.87),yaw=2.2,keep=.4,scale=.8)
thing('in','can_rusted',(BX-.08,-3.5,BH),keep=.4); thing('in','wooden_bucket_01',(-7.35,3.7,F),yaw=2,keep=.5); thing('in','plastic_crate_02',(-8.3,-4.5,F),yaw=.3,keep=.5); thing('in','plastic_crate_02',(-8.33,-4.52,F+.25),yaw=.5,keep=.5)
# "OPEN-ISH", seen through the window
sign('out',[(-.08,2.35,1.22),(-.08,3.45,1.22),(-.08,3.45,1.62),(-.08,2.35,1.62)],'neon',glow=3); board('in',(.03,1.12,.42),(-.11,2.9,1.42),'roof',grain=1)
sign('in',[(SX+.47,2.70,2.36),(SX+.38,3.12,2.36),(SX+.38,3.12,2.70),(SX+.47,2.70,2.70)],'tv',glow=1) if False else None
with Frame((SX+.24,2.95,2.27),(0,0,math.pi/2+.25),1.15): sign("in",[(-.265,-.222,.09),(.105,-.222,.09),(.105,-.212,.40),(-.265,-.212,.40)],"tv",glow=2)
# The fan: its own part, around its axle. The rod stays.
thing('fan','ceiling_fan',(0,0,0),only=('blades',),keep=.5); thing('in','ceiling_fan',(-4.6,0,3.72),only=('ceiling_fan',),skip=('blades',),keep=.25); rod('in',[(-4.6,0,3.6),(-4.6,0,roof(-4.6))],.013,'rust',8)
LAMPS=dict(inside=[(x,y,roof(x)-1.52,170) for x,y in((-2.55,2.9),(-2.35,-2.9),(-5.9,-2.4),(-5.9,1.2))]+[(-7.6,4.05,F+.45,22)],porch=[(.27,-1.45,2.36,22),(.27,1.45,2.36,22),(.5,1.6,F+1.32,7)],sign=[(.80,-1.9,6.1,34),(.80,1.9,6.1,34)],neon=[(.05,2.9,1.42,6)])
