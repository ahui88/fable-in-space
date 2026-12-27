# THE ROOMS behind the cockpit: hold, home and lounge, with stairs and balcony. Run by light.py, after cockpit.py.
# Numbers are the game's: x, height, z from the middle of the ship. `S` turns them into the cockpit's space.
import geo
from geo import *
BACK,EDGE,END,PART,UP,W2=-10,.5,8.34,9.2,3.1,5.2
S=lambda x,y,z:(x,z-8.6,y-UP)
WO,SO='panel','soft'   # wood panels and padding: this is a home, too
def loft(rows,mat,uv,to): geo.M.grid([[S(*p) for p in r] for r in rows],uv,mat,to=to)
def look(x,y,z): q=np.array(S(x,y,z)); return lambda c:q-c
def along(prof,z0,z1,mat,sides=(-1,1),uvk=.5,step=1.2,r=None):
    """An outline (inward from the wall, height), pushed along the ship, on both sides."""
    if mat=='wall' and uvk==.5: uvk=.34
    prof=np.array(fillet(prof,r,3)) if r is not None else np.array(prof,float); l=plen(prof); zs=np.linspace(z0,z1,max(2,int((z1-z0)/step)+1)); mid=prof[:,1].mean()
    for s in sides: loft([[(s*(W2-d),y,z) for d,y in prof] for z in zs],mat,[[(z*uvk+(3.1 if s>0 else 0),q*uvk) for q in l] for z in zs],look(0,mid,(z0+z1)/2))
def rib(z,path,w,out,mat=None,light=False):
    """A frame around the room. Same outline as the cockpit's ribs."""
    cl=fillet(path,.42,8); cl=np.vstack([np.linspace(a,b,max(2,int(np.linalg.norm(b-a)/.3)+1))[:-1] for a,b in zip(cl[:-1],cl[1:])]+[cl[-1:]]); T=np.gradient(cl,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; N=np.stack([T[:,1],-T[:,0]],1); sec=np.array(fillet([(-1,-.8),(-1,.10),(-.62,1),(-.24,1),(-.17,.55),(.17,.55),(.24,1),(.62,1),(1,.10),(1,-.8)],[0,.25,.22,.06,.05,.05,.06,.22,.25,0],3)); ls=plen(sec*np.array([w,out])); lc=plen(cl); c0=cl.mean(0)
    loft([[(c[0]+n[0]*o*out,c[1]+n[1]*o*out,z+u*w) for u,o in sec] for c,n in zip(cl,N)],mat or 'wall',[[(l*.5,q*.5+z) for q in ls] for l in lc],look(0,3.4 if path[0][1]<1 and c0[1]>2.2 else c0[1],z))
    if light: 
        k=[i for i,c in enumerate(cl) if light[0]<c[1]<light[1]]
        for sd in (-1,1):
            q=[i for i in k if np.sign(cl[i][0])==sd]
            if len(q)>1: loft([[(cl[i][0]+N[i][0]*.62*out,cl[i][1]+N[i][1]*.62*out,z+u*w) for u in(-.11,.11)] for i in q],LC(),[[(0,0)]*2]*len(q),look(0,cl[q[0]][1],z))
def wbox(size,at,mat,r=.012,fr=None): x,y,z=size; box((x,z,y),S(*at),mat,r,fr)
def wtube(path,r,mat,k=10): tube([S(*p) for p in path],r,mat,k)
def flat(x0,x1,z0,z1,y,mat,up=True,uvk=.5,n=8,m=8): loft([[(x,y,z) for x in np.linspace(x0,x1,n)] for z in np.linspace(z0,z1,m)],mat,[[(x*uvk,z*uvk) for x in np.linspace(x0,x1,n)] for z in np.linspace(z0,z1,m)],look((x0+x1)/2,y+(50 if up else -50),(z0+z1)/2))
def wall(x0,x1,y0,y1,z,mat,face=1,uvk=.34): loft([[(x,y,z) for x in np.linspace(x0,x1,9)] for y in np.linspace(y0,y1,6)],mat,[[(x*uvk,y*uvk) for x in np.linspace(x0,x1,9)] for y in np.linspace(y0,y1,6)],look((x0+x1)/2,(y0+y1)/2,z+face*50))
def strip(a,b,w,mat,to):
    a,b,w=map(np.array,(a,b,w)); loft([[tuple(p-w/2),tuple(p+w/2)] for p in np.linspace(a,b,12)],mat,[[(0,0)]*2]*12,look(*to))
COVE=lambda y:[(.02,y),(.05,4.55),(.12,4.95),(.34,5.42),(.72,5.84),(1.18,6.08),(1.52,6.17)]
def crown(z0,z1,y):
    along(smooth(COVE(y),26),z0,z1,W); along([(1.50,6.165),(1.53,6.20),(1.55,6.30),(1.66,6.31),(1.72,6.24),(1.80,6.24),(1.80,6.44)],z0,z1,D,r=.02); along([(1.56,6.296),(1.65,6.300)],z0+.05,z1-.05,LC())
# ── The hold ──
Z0,Z1=BACK,EDGE
along([(.0,.0),(.16,.0),(.16,.20),(.06,.30)],Z0,Z1,D,r=.02); along([(.06,.30),(.04,.5),(.04,1.02)],Z0,Z1,W); along([(.04,1.02),(.15,1.07),(.15,1.17),(.04,1.23)],Z0,Z1,D,r=.015); along([(.153,1.095),(.153,1.145)],Z0+.05,Z1-.05,LW(),step=.6)
along([(.04,1.23),(.02,2.0),(.02,2.98)],Z0,Z1,W); along([(.02,2.98),(.10,3.04),(.10,3.10),(.05,3.12),(.05,3.50),(.10,3.52),(.10,3.58),(.02,3.64)],Z0,Z1,D,r=.012); crown(Z0,Z1,3.64)
for d,y,r,m in((.12,3.22,.055,ME),(.13,3.37,.036,'accent'),(.09,3.45,.022,RU)):
    for s in(-1,1): wtube([(s*(W2-d),y,z) for z in np.linspace(Z0+.05,Z1-.1,24)],r,m,12)
for s in(-1,1):
    for z in np.arange(-9.1,.3,1.75): wbox((.10,.44,.07),(s*(W2-.12),3.31,z),D,.02)
ROOM=[(-W2+.02,-.1),(-W2+.02,4.55),(-W2+.12,4.95),(-W2+.34,5.42),(-W2+.72,5.84),(-W2+1.18,6.08),(-W2+1.6,6.20)]
FULL=ROOM+[(0,6.30)]+[(-x,y) for x,y in ROOM[::-1]]
RIBS=(-9.55,-7.8,-6.05,-4.3,-2.55,-.8)
for i,z in enumerate(RIBS): rib(z,FULL,.15,.13,light=(1.35,4.4) if ST==3 or (ST==2 and i%2) else False)
flat(-3.42,3.42,Z0,Z1,6.44,D,up=False)
for i,z in enumerate(np.arange(-8.67,.3,1.75)):
    for s in(-1,1):
        wbox((1.45,.07,1.28),(s*2.5,6.41,z),W,.02); [wbox((1.1,.03,.022),(s*2.5,6.365,z-.4+.115*k),D,.006) for k in range(8)] if (i+s)%3==0 else None
        dead=ST==1 and (i*2+s)%5==0; wbox((.34,.05,1.22),(s*.62,6.40,z),D,.012); strip((s*.62,6.372,z-.55),(s*.62,6.372,z+.55),(.2,0,0),'dead' if dead else LW(),(s*.62,0,z))
for x,r in((-.12,.075),(.06,.05),(.17,.035),(1.35,.045),(-1.38,.045)): wtube([(x,6.33,z) for z in np.linspace(Z0,Z1,20)],r,ME if r>.045 else D,12)
wbox((.34,.2,2.4),(2.7,6.30,-5),D,.03); wbox((.12,.1,2.3),(2.7,6.17,-5),ME,.02)          # the crane's rail
flat(-W2,W2,Z0,Z1,0,FL,n=14,m=14)
for s in(-1,1): strip((s*1.05,.004,-9.0),(s*1.05,.004,-.2),(.05,0,0),LW(ST==1 and s>0),(0,9,-5))
for z in(-7.2,-3.6):                                                                          # where the cargo stands
    for x in(3.15,5.0): strip((x,.003,z-1.7),(x,.003,z+1.7),(.07,0,0),'stripe',(x,9,z))
    for q in(-1.7,1.7): strip((3.15,.003,z+q),(5.0,.003,z+q),(0,0,.07),'stripe',(4,9,z))
# The door, and the wall around it
def door(x,y,e): return S(x,1.25+y,BACK+e)
OW,OH=2.3+2.4,2.5+2.4
geo.M=geo.M
def ringsup(steps,mat,square=False):
    base=rrect(OW,OH,.55); st=np.array(steps); G=[];U=[]
    for i,e in st:
        q=base*np.array([(OW-2*i)/OW,(OH-2*i)/OH])
        if square and i==st[0][0]: t=np.minimum((OW/2-i)/np.maximum(1e-9,np.abs(base[:,0])),(OH/2-i)/np.maximum(1e-9,np.abs(base[:,1]))); q=base*t[:,None]
        G.append([door(x,y,e) for x,y in q]); U.append([(x*.5,y*.5) for x,y in q])
    geo.M.grid(G,U,mat,to=lambda c:np.array(S(0,1.25,BACK+3))-c)
ringsup(fillet([(0,.0),(.70,.0),(.74,.05),(.90,.05),(.92,.03)],[0,.02,.02,.01,0],3),W,True); ringsup(fillet([(.92,.03),(.93,.12),(1.12,.12),(1.18,.07),(1.2,-.10),(1.2,-.35)],[0,.02,.03,.03,.02,0],3),D); ringsup([(.985,.123),(1.045,.123)],LW())
for a in np.linspace(-1.9,1.9,9): wtube([(a,3.42,BACK+.0),(a,3.42,BACK+.02)],.018,ME,6)
wall(-W2,-OW/2,-.1,3.7,BACK+.001,W); wall(OW/2,W2,-.1,3.7,BACK+.001,W); wall(-W2,W2,3.7,6.46,BACK+.001,W)
for s in(-1,1): wbox((2.6,.34,.10),(s*3.8,4.6,BACK+.04),D,.03); strip((s*3.8-1.1,4.6,BACK+.095),(s*3.8+1.1,4.6,BACK+.095),(0,.08,0),LC(),(0,4,0))
# ── The balcony, its rail and the stairs ──
wbox((10.38,.40,.30),(0,UP-.21,EDGE+.0),W,.05); strip((-3.6,UP-.36,EDGE-.153),(5.1,UP-.36,EDGE-.153),(0,.045,0),LW(),(0,2,-9)); wbox((10.3,.05,.34),(0,UP+.0,EDGE),D,.02)
SX,SW,Sa,Sb=-4.35,1.3,-3.76,.4; RX=SX+SW/2+.02; n=13; run=Sb-Sa
for i in range(n):
    y,z=(i+1)*UP/n,Sa+(i+.5)*run/n; wbox((SW,.05,run/n+.05),(SX,y-.025,z),FL,.012); 
    if i%2==0: strip((SX-.5,y-.056,z-run/n/2-.012),(SX+.5,y-.056,z-run/n/2-.012),(0,.016,0),LW(ST==1 and i in(4,10)),(SX,y,-9))
sl=math.atan2(UP,run)
for x in(SX-SW/2-.02,RX):
    P0=[(x,.0,Sa-.12),(x,UP-.02,Sb+.02)]; 
    for dx in(0,): 
        prof=fillet([(-.028,-.17),(-.028,.17),(.028,.17),(.028,-.17),(-.028,-.17)],.01,2); G=[[(x+u,y0+v*cos(sl),z0-v*sin(sl)) for u,v in prof] for y0,z0 in zip(np.linspace(.03,UP-.03,10),np.linspace(Sa-.03,Sb,10))]; cc=np.array([S(*np.mean(g,0)) for g in G])[:-1,None,:]; loft(G,D,[[(i*.2,j*.03) for j in range(len(prof))] for i in range(10)],lambda c:c-cc)
wtube(smooth([(RX,.02,Sa-.05),(RX,.86,Sa-.06),(RX,1.02,Sa+.08)],10),.026,ME); wtube(smooth([(RX,1.0,Sa+.06),(RX,UP*.5+1,(Sa+Sb)/2),(RX,UP+.96,Sb-.02),(RX,UP+1.0,EDGE)],24),.030,ME,12); wtube([(RX,.56,Sa+.06),(RX,UP+.56,Sb)],.014,D,8)
for t in(.25,.5,.75): wtube([(RX,t*UP,Sa+t*run),(RX,t*UP+1,Sa+t*run)],.02,D,8)
for h,r in((1.0,.030),(.66,.016),(.34,.016)): wtube([(x,UP+h,EDGE) for x in np.linspace(RX,W2-.05,14)],r,ME if h==1 else D,12)
for x in np.linspace(RX,W2-.12,8): wtube([(x,UP,EDGE),(x,UP+.5,EDGE),(x,UP+.985,EDGE)],.023,D,10); lathe([(0,.015),(.055,.015),(.05,.045),(0,.045)],S(x,UP,EDGE),ME,n=16,r=.006)
for z,h in((-.75,1.75),(-1.75,1.0)):
    wbox((SW-.1,h,.96),(SX,h/2,z),W,.03); wbox((.03,h-.18,.80),(RX-.05,h/2+.02,z),D,.02); wbox((.03,h-.28,.70),(RX-.035,h/2+.02,z),W,.02); wtube(smooth([(RX-.01,h/2+.16,z-.24),(RX+.03,h/2+.14,z-.24),(RX+.03,h/2-.08,z-.24),(RX-.01,h/2-.10,z-.24)],10),.010,ME,8)
wbox((SW+.06,UP-.42,.08),(SX,(UP-.42)/2,EDGE-.02),W,.02); wbox((.9,1.5,.03),(SX,1.5,EDGE-.07),D,.02)
# ── Home: wood to the elbow, padding above, low ceiling ──
Y=lambda p,y0:[(d,y+y0) for d,y in p]
KICK=[(0,0),(.09,0),(.09,.12),(.05,.15)]; WAIN=[(.05,.15),(.05,.98)]; SHELF=[(.05,.98),(.12,1.01),(.12,1.06),(.04,1.09)]
def home(y0,z0,z1,top): along(Y(KICK,y0),z0,z1,D,r=.012); along(Y(WAIN,y0),z0,z1,WO,uvk=.8); along(Y(SHELF,y0),z0,z1,'trim',r=.012,uvk=.8); along([(.04,y0+1.09),(.03,top)],z0,z1,SO,uvk=.9)
home(0,EDGE-.02,PART,2.40); along([(.03,2.40),(.12,2.43),(.12,2.49),(.03,2.53)],EDGE-.02,PART,D,r=.012); along([(.123,2.44),(.123,2.48)],EDGE+.2,PART-.1,LW(),step=.6); along(smooth([(.03,2.53),(.06,2.66),(.16,2.80),(.36,2.90)],10),EDGE-.02,PART,W)
LOW=[(-W2+.02,-.1),(-W2+.02,2.45),(-W2+.16,2.78),(-W2+.40,2.89)]; LOWF=LOW+[(0,2.90)]+[(-x,y) for x,y in LOW[::-1]]
for z in(.98,2.62,4.40,6.05,8.98): rib(z,LOWF,.085,.075)
flat(-W2+.3,W2-.3,EDGE,PART,2.905,WO,up=False,uvk=.8)
flat(-W2,W2,EDGE,PART,0,'plank',uvk=.5,n=14); wbox((10.3,.016,.12),(0,.006,EDGE),ME,.006)
wall(-W2,W2,.0,1.0,PART-.03,WO,-1,.8); wall(-W2,W2,1.05,2.92,PART-.02,SO,-1,.9); wbox((10.3,.10,.10),(0,1.03,PART-.05),'trim',.02); strip((-4.9,2.56,PART-.09),(4.9,2.56,PART-.09),(0,.035,0),LW(),(0,2,0)); wbox((10.3,.10,.08),(0,2.56,PART-.045),D,.02)
for x in(-1.35,1.35): wbox((.10,2.9,.07),(x,1.45,PART-.045),W,.025)
# ── The lounge, under the skylight ──
home(UP,EDGE-.02,END,UP+1.5); along([(.03,UP+1.5),(.10,UP+1.52),(.10,UP+1.58),(.02,UP+1.62)],EDGE-.02,END,D,r=.012); along([(.103,UP+1.53),(.103,UP+1.57)],EDGE+.2,END-.2,LW(),step=.6)
UPR=[(d,y) for d,y in COVE(UP+1.62) if y>UP+1.7]; along(smooth([(.02,UP+1.62)]+UPR,24),EDGE,END,W); along([(1.50,6.165),(1.53,6.20),(1.55,6.30),(1.66,6.31),(1.72,6.24),(1.80,6.24),(1.80,6.62)],EDGE,END,D,r=.02); along([(1.56,6.296),(1.65,6.300)],EDGE+.05,END-.05,LC())
UPF=[(x,y) for x,y in FULL if y>4.6]; UPF=[(-W2+.02,UP-.05)]+UPF+[(W2-.02,UP-.05)]
for z in(1.0,4.0,7.0): rib(z,UPF,.12,.11)
for z in(2.5,5.5): 
    for s in(-1,1): q=[(-W2+.02,UP-.05)]+[(x,y) for x,y in ROOM if y>4.6]; rib(z,q if s<0 else [(-x,y) for x,y in q[::-1]],.10,.09)
for a,b in((EDGE-.1,1.0),(7.0,END)): flat(-3.42,3.42,a,b,6.44,D,up=False)
for a,b in((1.0,4.0),(4.0,7.0)): 
    loft([[(x,6.52,z) for x in np.linspace(-3.45,3.45,8)] for z in np.linspace(a,b,6)],'glass',[[(0,0)]*8]*6,look(0,0,4))
    for x in(-1.15,1.15): wbox((.07,.09,3.0),(x,6.50,(a+b)/2),D,.02)
flat(-W2,W2,EDGE,8.02,UP,'plank',uvk=.5,n=14); wbox((9.9,.022,.30),(0,UP+.006,8.0),ME,.008)
# ── Behind the cockpit's arch: nothing of space may show through the corners ──
for s_ in(-1,1):
    for a,b,y0,y1 in((7.9,11.4,5.86,6.7),(7.9,8.8,2.9,6.0)): loft([[(s_*5.33,y,z) for z in np.linspace(a,b,6)] for y in np.linspace(y0,y1,4)],D,[[(z*.5,y*.5) for z in np.linspace(a,b,6)] for y in np.linspace(y0,y1,4)],look(0,5,9))
    wbox((3.0,.04,5.6),(s_*3.95,UP-.035,11.2),D,.005)
wbox((5.2,.04,1.5),(0,UP-.035,9.05),D,.005); wbox((5.2,.04,1.3),(0,UP-.035,13.45),D,.005)
# ── Posts where hold and living rooms meet: their walls have different outlines ──
for s_ in(-1,1): wbox((.36,UP-.36,.15),(s_*5.08,(UP-.36)/2,EDGE),W,.03); wbox((.36,1.74,.15),(s_*5.08,UP+.85,EDGE),W,.03)
