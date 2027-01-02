# HEAD OFFICE, THE HAPPY CAMPUS: what stands where. Same plan, same walls to bump into as src/world/headOffice.ts.
# X right, Y = the game's z (north), Z up. South to north: visitor parking, glass front, the open floor, the boardroom.
# Usage: PLACE=$PWD python3 campus.py      (counts triangles; light.py and pack.py in ../casino do the rest)
import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); os.environ.setdefault('PLACE',HERE); sys.path.insert(0,HERE+'/../casino')
from kit import *
NOLIGHT={'lit'}; THIN={'glass','leaves','lit','emptyChair','view'}; GROUND=(.62,.68,.66); PX=20
GLOW.update(smile=5,lampwhite=5,exit=3,ledteal=4,redlight=4,warm=5,letter=0)
H=9.0; W_=1.12; HD=.62   # ceiling; one drawer
_pic=pic
def pic(name,w,h,p,yaw=0,glow=0,tilt=0,**k):
    """A little off the wall: seen from far away, two centimeters are nothing."""
    n=(math.sin(yaw)*math.cos(tilt),-math.cos(yaw)*math.cos(tilt),-math.sin(tilt)); return _pic(name,w,h,tuple(a+b*.025 for a,b in zip(p,n)),yaw,glow,tilt=tilt,**k) if glow else _pic(name,w,h,tuple(a+b*(.025 if tilt==0 else .004) for a,b in zip(p,n)),yaw,tilt=tilt,**k)
def rbox(s,p,mat,r=.12,rot=(0,0,0),n=3):
    """A box with round edges: everything here is friendly."""
    hx,hy,hz=[v/2 for v in s]; r=min(r,hx*.98,hy*.98,hz*.98)
    with at(*p,turn=rot):
        P=[]
        for sx,sy,a0 in((1,1,0),(-1,1,PI/2),(-1,-1,PI),(1,-1,1.5*PI)):
            for k in range(n+1): a=a0+PI/2*k/n; P.append((sx*(hx-r),sy*(hy-r),math.cos(a),math.sin(a)))
        m=len(P); rows=[(-hz+r-r*math.cos(PI/2*k/n),r*math.sin(PI/2*k/n),-math.cos(PI/2*k/n)) for k in range(n+1)]+[(hz-r+r*math.sin(PI/2*k/n),r*math.cos(PI/2*k/n),math.sin(PI/2*k/n)) for k in range(n+1)]
        pt=lambda i,j:(P[i][0]+P[i][2]*rows[j][1],P[i][1]+P[i][3]*rows[j][1],rows[j][0]); nm=lambda i,j:(P[i][2]*math.sqrt(max(0,1-rows[j][2]**2)),P[i][3]*math.sqrt(max(0,1-rows[j][2]**2)),rows[j][2])
        for j in range(len(rows)-1):
            for i in range(m): i2=(i+1)%m; (abs(rows[j][0]-rows[j+1][0])+abs(rows[j][1]-rows[j+1][1])<1e-6) or emit([pt(i,j),pt(i2,j),pt(i2,j+1),pt(i,j+1)],[nm(i,j),nm(i2,j),nm(i2,j+1),nm(i,j+1)],mat)
        for j,sg in((0,-1),(len(rows)-1,1)):
            Q=[pt(i,j) for i in range(m)]
            for i in range(1,m-1): emit([Q[0],Q[i],Q[i+1]],[(0,0,sg)]*3,mat)
def drawer(open_=0,color=None):
    """Its front looks toward -y."""
    w,h=W_/2-.02,HD/2-.02; y=-.06-open_; c=.02
    emit([(-w+c,y,-h+c),(w-c,y,-h+c),(w-c,y,h-c),(-w+c,y,h-c)],[(0,-1,0)]*4,'white')
    for a,b,n in(((-w,-h),(w,-h),(0,0,-1)),((w,-h),(w,h),(1,0,0)),((w,h),(-w,h),(0,0,1)),((-w,h),(-w,-h),(-1,0,0))):
        q=lambda p:(p[0]*(w-c)/w,y,p[1]*(h-c)/h); emit([(a[0],y+c,a[1]),(b[0],y+c,b[1]),q(b),q(a)],[n,n,(0,-1,0),(0,-1,0)],'white'); emit([(a[0],0,a[1]),(b[0],0,b[1]),(b[0],y+c,b[1]),(a[0],y+c,a[1])],[n]*4,'white')
    emit([(-W_*.3,y-.03,.16),(W_*.3,y-.03,.16),(W_*.3,y-.03,.19),(-W_*.3,y-.03,.19)],[(0,-1,0)]*4,'chrome'); emit([(-W_*.3,y,.19),(W_*.3,y,.19),(W_*.3,y-.03,.19),(-W_*.3,y-.03,.19)],[(0,0,1)]*4,'chrome')
    if color: lathe([(0,0),(.05,0),(.05,.012),(0,.012)],(.38,y,-.08),color,10,rot=(PI/2,0,0),cap=False)
    if open_>0:
        for i in range(8): box((.9,.012,.42+.05*(i%3)),(0,y+.06+i*(open_-.08)/8,.06),'paper',(.1*((i%3)-1),0,0),cut=0)
def cabinets(x,y,n,yaw,rows,seed,z0=.12):
    q=random.Random(seed)
    with at(x,y,0,yaw):
        for i in range(n):
            X=(i-(n-1)/2)*W_
            for r in range(rows):
                hide=q.random(); o=.5 if hide<.02 and r>2 else .28 if hide<.035 else 0
                with at(X,0,z0+HD*(r+.5)): drawer(o,('pink','teal','sun',None)[min(3,int(q.random()*4.6))])
        L=n*W_; grid((-L/2,.0,z0-.12),(L,0,0),(0,0,.12),'dark',3); grid((-L/2,.09,z0),(L,0,0),(0,0,rows*HD),'steel',3); box((L+.1,1.3,.22),(0,.55,z0+rows*HD+.11),'gloss',cut=.05,step=2)
        top=z0+rows*HD+.22
        if top<H-.3: grid((-L/2,.1,top),(L,0,0),(0,0,H-top),'concrete',1.6) # the strip under the ceiling
def plant(x,y,h=1.9,n=13,z=0,pot='gloss',into='leaves'):
    q=random.Random(int(x*7+y*3)+5)
    with at(x,y,z):
        lathe([(.22,0),(.30,.05),(.42,.62),(.40,.68),(.34,.64),(.33,.56)],(0,0,0),pot,20); lathe([(0,.56),(.33,.56)],(0,0,0),'soil',16,cap=False)
        with part(into):
            for i in range(n):
                a=i*2.4+q.random(); l=h*(.6+.5*q.random()); w=.085+.05*q.random(); G=[]
                for k in range(7): t=k/6; r=.10+l*.42*t**1.5; z_=.55+l*.75*t-l*.28*t**3; ww=w*math.sin(PI*min(1,t*.93+.07)); G.append([(r*math.cos(a)-s*ww*math.sin(a),r*math.sin(a)+s*ww*math.cos(a),z_-(.02 if s==0 else 0)) for s in(-1,0,1)])
                for k in range(6):
                    for j in(0,1): face([G[k][j],G[k][j+1],G[k+1][j+1],G[k+1][j]],'leaf2' if i%3 else 'leaf')
def smiley(x,y,z,r,yaw=0,mat='smile',t=.05):
    with part('lit'):
        with at(x,y,z,yaw):
            tube([(r*math.cos(TAU*i/56),0,r*math.sin(TAU*i/56)) for i in range(56)],t,mat,True,7); tube([(r*.58*math.cos(PI*1.12+PI*.76*i/22),0,r*.58*math.sin(PI*1.12+PI*.76*i/22)) for i in range(23)],t,mat,False,7)
            for s in(-1,1): ball(t*2.1,(s*r*.33,0,r*.28),mat,10)
def chair(x,y,yaw,mat='feltteal'):
    with at(x,y,0,yaw):
        rbox((.56,.54,.12),(0,0,.5),mat,.05); rbox((.52,.1,.6),(0,.27,.92),mat,.045,(-.12,0,0)); cyl(.03,.34,(0,0,.3),'chrome',n=10); box((.06,.04,.3),(0,.27,.62),'chrome',(-.1,0,0))
        for i in range(5): a=i*TAU/5; box((.3,.045,.035),(.16*math.cos(a),.16*math.sin(a),.1),'chrome',(0,0,a),cut=.008); ball(.036,(.31*math.cos(a),.31*math.sin(a),.036),'rubber',8)
        for s in(-1,1): box((.05,.34,.035),(s*.31,0,.74),'gloss',cut=.012); cyl(.014,.22,(s*.31,.02,.63),'chrome',n=8)
def mug(x,y,z,mat): lathe([(.0,0),(.042,0),(.045,.01),(.045,.1),(.039,.1),(.037,.02),(0,.02)],(x,y,z),mat,14); tube([(x+.045,y,z+.08),(x+.075,y,z+.075),(x+.08,y,z+.045),(x+.045,y,z+.025)],.007,mat,False,6)
def sheets(x,y,z,n,seed):
    q=random.Random(seed)
    for i in range(n): box((.30,.22,.010),(x+q.uniform(-.02,.02),y+q.uniform(-.02,.02),z+.005+i*.0105),'paper',(0,0,q.uniform(-.2,.2)),cut=0,skip=('z-',))
    pic('memo',.22,.30,(x,y,z+.004+n*.0105+.004),q.uniform(-.2,.2)+PI/2,tilt=-PI/2)
def cubicle(x,y,yaw,seed):
    q=random.Random(seed); f=('feltteal','feltpink')[seed%2]
    with at(x,y,0,yaw):
        rbox((3.0,.1,1.5),(0,1.2,.78),f,.045); [rbox((.1,2.4,1.5),(s*1.5,0,.78),f,.045) for s in(-1,1)]; rbox((2.8,1.0,.055),(0,.66,.76),'oak',.025)
        for s in(-1,1): box((.06,.8,.73),(s*1.32,.66,.37),'gloss',cut=.02)
        rbox((.44,.6,.62),(1.02,.62,.36),'gloss',.04); [box((.3,.012,.02),(1.02,.315,.2+i*.2),'chrome',cut=0) for i in range(3)]
        rbox((.62,.05,.4),(-.1,.9,1.14),'gloss',.022); cyl(.02,.2,(-.1,.92,.88),'chrome',n=8); cyl(.12,.02,(-.1,.92,.8),'chrome',n=18); pic(f'screen{q.randint(0,3)}',.56,.34,(-.1,.872,1.14),glow=1.0 and 1)
        rbox((.46,.16,.022),(-.1,.42,.80),'gloss',.01); [box((.4,.018,.006),(-.1,.37+.03*i,.814),'steel',cut=0) for i in range(4)]; rbox((.06,.1,.03),(.26,.42,.8),'mugpink',.014)
        sheets(.72,.5,.79,q.randint(5,26),seed); mug(-.75,.55,.79,('mugpink','mugteal','sun')[seed%3]); [pic(f'note{i}',.14,.14,(-1.0+i*.2,1.145,1.18+.07*(i%2)),q.uniform(-.1,.1)*0) for i in range(3)]
        if seed%3==0: plant(1.15,.95,.5,7,.79)
        # a desk lamp that smiles
        cyl(.07,.02,(.55,.95,.8),'gloss',n=16); tube([(.55,.95,.8),(.55,1.0,1.02),(.5,.84,1.16)],.012,'chrome',False,7); lathe([(.085,0),(.05,.08),(.02,.1)],(.5,.82,1.10),'sun',16)
        with part('lit'): ball(.045,(.5,.82,1.1),'warm',8)
    chair(x+.25*math.sin(yaw),y-.3*math.cos(yaw),yaw+PI+q.uniform(-.5,.5),('feltpink','feltteal')[seed%2])
def pipe(pts,r=.24,seed=1):
    """The mail: glass tubes with collars, and capsules under way."""
    q=random.Random(seed)
    for a,b in zip(pts[:-1],pts[1:]):
        v=Vector(b)-Vector(a); l=v.length; rot=tuple(v.to_track_quat('Z','Y').to_euler()); m=tuple((Vector(a)+Vector(b))/2)
        with part('glass'): lathe([(r,-l/2),(r,l/2)],m,'glassy',18,rot=rot,cap=False)
        n=max(1,round(l/2.2))
        for i in range(n+1): cyl(r*1.14,.1,tuple(Vector(a).lerp(Vector(b),i/n)),'pink',rot,18)
        for i in range(max(1,int(l/5))): p=tuple(Vector(a).lerp(Vector(b),(i+.2+.6*q.random())/max(1,int(l/5)))); cyl(r*.7,.5,p,('capsule','teal','sun')[i%3],rot,14,cut=.07); cyl(r*.74,.06,p,'gloss',rot,14)
    for p in pts[1:-1]: ball(r*1.25,p,'pink',16)
def disc(x,y,r,color,power=150):
    """A ceiling lamp as big as a room."""
    with part('lit'): lathe([(0,0),(r,0)],(x,y,H-.06),'lampwhite',48,rot=(PI,0,0),cap=False); lathe([(r,0),(0,0)],(x,y,H-.06),'lampwhite',48,rot=(PI,0,0),cap=False)
    lathe([(r,0),(r+.14,0),(r+.16,.03),(r+.16,.16)],(x,y,H-.14),color,48,cap=False); lathe([(r,0),(r,.1)],(x,y,H-.14),'gloss',48,cap=False)
    for i in range(3): a=TAU*i/3+x; lamp((x+r*.5*math.cos(a),y+r*.5*math.sin(a),H-.5),'#fff8f0',power/3,1.0)
def hall():
    for s in(-1,1): cabinets(s*23.9,1,38,-s*PI/2,12,3+s)
    # the wall to the boardroom: it's alive
    for s in(-1,1):
        x0,x1=(4.4,24.6) if s>0 else (-24.6,-4.4); grid((x0,21.98,.5),(x1-x0,0,0),(0,0,H-.5),'moss',1.0); box((x1-x0,.5,.5),((x0+x1)/2,21.9,.25),'gloss',cut=.06,step=1.6); grid((x1,22.5,0),(x0-x1,0,0),(0,0,H),'white',1.4)
        with part('leaves'):
            q=random.Random(4+s)
            for i in range(1500): # leaves that stand out from it
                x,z=q.uniform(x0+.1,x1-.1),q.uniform(.6,H-.2); a=q.random()*TAU; r=.09+.09*q.random(); o=Vector((x,21.96-q.random()*.16,z)); n=Vector((q.uniform(-.5,.5),-1,q.uniform(-.1,.8))).normalized(); u=n.cross(Vector((0,0,1))).normalized(); w=n.cross(u); e=u*math.cos(a)+w*math.sin(a); f=u*-math.sin(a)+w*math.cos(a); emit([o-e*r,o+f*r*.5+n*.02,o+e*r,o-f*r*.5+n*.02],[n]*4,('leaf','leaf2')[i%2])
        rbox((1.1,1.1,6.4),(s*3.8,22,3.2),'white',.1); ball(.45,(s*3.8,22,6.8),'pink',24)
        rbox((.1,.3,.9),(s*3.2,21.4,1.5),'chrome',.03) if False else None
    rbox((8.6,.9,.8),(0,22,5.6),'white',.08); grid((-4.4,21.98,6.0),(8.8,0,0),(0,0,H-6.0),'moss',1.0); grid((4.4,22.5,5.2),(-8.8,0,0),(0,0,H-5.2),'white',1.2); rbox((6.5,.16,1.4),(0,21.42,6.85),'pink',.06); pic('board',6.2,1.2,(0,21.33,6.85),glow=1); [tube([(x,21.5,7.5),(x,21.5,H)],.015,'chrome',False,6) for x in(-2.6,2.6)]
    smiley(-13,21.5,4.9,2.1,t=.07); lamp((-13,20.6,4.9),'#ff8cc8',60,1.2); rbox((5.6,.12,.8),(14,21.6,5.0),'pink',.05); pic('smileq',5.4,.6,(14,21.53,5.0),glow=1)
    # ceiling
    grid((-24.6,22.5,H),(49.2,0,0),(0,-43,0),'white',1.8)
    for i in range(-2,3):
        for j in range(-2,3): disc(i*9.2,1+j*8.3,2.9,('pink','teal')[(i+j)%2])
    for k,(x,y) in enumerate([(-19.6,-9),(-19.6,2),(-19.6,9),(-15.8,-9),(19.6,-9),(19.6,-4),(19.6,1),(15.8,-9),(15.8,-4)]): cubicle(x,y,PI if k%2 else 0,k+40)
    # Memos: where every tube ends, and begins
    with at(-10.6,2.6):
        rbox((1.2,5,.98),(0,0,.52),'gloss',.08); rbox((1.42,5.2,.08),(0,0,1.04),'oak',.035); q=random.Random(12); [box((.02,4.6,.02),(.61,0,.3+i*.25),'chrome',cut=0) for i in range(3)]
        for i in range(6): sheets(0,-2.1+i*.82,1.08,q.randint(4,30),i+70)
        pic('memosin',1.6,.4,(.625,-1.4,.62),PI/2,1); pic('memosalso',2.0,.4,(.625,1.2,.62),PI/2,1)
        for y in(-1.6,0,1.6): pipe([(-.9,y,2.5),(-.9,y,8.3)],.24,int(y*3)+9); lathe([(.25,0),(.38,-.2),(.35,-.2),(.23,0)],(-.9,y,2.5),'pink',20,cap=False)
    pipe([(-11.5,-18,8.3),(-11.5,20,8.3)],seed=2); pipe([(-11.5,1,8.3),(21,1,8.3)],seed=3); pipe([(-11.5,4.2,8.3),(21,4.2,8.3)],seed=4)
    for x in(-5,4,13): 
        for y in(1,4.2): tube([(x,y,8.54),(x,y,H)],.012,'chrome',False,5)
    # Happiness Research
    with at(12.6,7.4):
        rbox((2.6,4.4,1.0),(.6,0,.5),'gloss',.1); rbox((.14,4.8,3.6),(1.9,0,1.8),'white',.05); rbox((.06,4.2,.74),(1.80,0,3.1),'pink',.02); pic('happy',3.9,.62,(1.765,0,3.1),-PI/2,1); pic('frown',2.8,.42,(1.82,0,2.5),-PI/2)
        for y in(-1.5,0,1.5):
            rbox((.62,.56,.56),(.4,y,1.3),'gloss',.14); rbox((.66,.6,.1),(.4,y,1.3),'pink',.04); cyl(.05,.16,(.4,y,1.64),'chrome',n=10); ball(.05,(.4,y,1.74),'pink',10)
            with part('lit'): [ball(.05,(.075,y+s*.12,1.38),'warm',8) for s in(-1,1)]; tube([(.07,y+.11*math.cos(PI*1.15+PI*.7*i/8),1.31+.11*math.sin(PI*1.15+PI*.7*i/8)) for i in range(9)],.014,'warm',False,6)
            tube([(.9,y,1.1),(1.3,y+.1,1.2),(1.83,y,1.7)],.02,('teal','pink','sun')[int(y)%3],False,7)
    with at(8,-6.4): rbox((.52,.52,1.05),(0,0,.54),'gloss',.08); cyl(.17,.1,(0,0,1.11),'teal',n=20); [cyl(.02,.06,(s*.08,-.28,.86),('teal','pink')[s>0],(PI/2,0,0),10) for s in(-1,1)]; rbox((.3,.12,.03),(0,-.3,.66),'steel',.01)
    with part('glass'):
        with at(8,-6.4): lathe([(.10,1.14),(.235,1.28),(.24,1.9),(.0,1.98)],(0,0,0),'glassy',20)
    with at(5.6,17.6): lathe([(.0,0),(.19,0),(.25,.42),(.23,.42),(.18,.04)],(0,0,0),'sun',20); cyl(.02,1.6,(.16,0,.9),'oakdark',(.1,.14,0),8); [box((.5,.02,.64),(-.9,s*.13,.32),'sun',(s*.34,0,0),cut=.006) for s in(-1,1)]; pic('floor',.42,.35,(-.9,-.17,.36),tilt=-.34)
    for x,y in((-5.4,-9),(5.4,-9),(-5.4,14),(22,18),(-22,18)): plant(x,y,2.0,15)
    # somewhere to be happy together: soft round seats
    for x,y,c in((-8.6,-5.4,'sofa'),(-7.2,-4.2,'sofa2'),(-9.2,-3.6,'feltteal'),(9.4,14.6,'sofa'),(10.9,15.6,'feltteal'),(-14.4,14.4,'sofa2'),(-13.0,15.4,'feltteal')): lathe([(0,0),(.42,0),(.55,.08),(.58,.24),(.50,.40),(.3,.44),(0,.445)],(x,y,0),c,22,crease=1.2)
    for n,w,h,p,yaw in(('hang',2.6,1.3,(22.98,-14,3.6),-PI/2),('team',4.2,1.3,(22.98,-1,3.6),-PI/2),('lunch',2.6,.7,(22.98,14,3.4),-PI/2),('valued',4.2,.8,(-22.98,13,3.6),PI/2),('breathe',3.4,1.1,(-22.98,-12,3.6),PI/2)):
        with at(*p,yaw): rbox((w+.14,.05,h+.14),(0,.035,0),'gloss',.02)
        pic(n,w,h,p,yaw)
    with at(-22.95,-4,0,PI/2): rbox((4.4,.16,5.4),(0,.02,4.6),'brass',.06); pic('portrait',3.9,4.7,(0,-.075,4.65)); pic('backsoon',2.2,.6,(0,-.08,1.55)); rbox((2.3,.06,.7),(0,-.03,1.55),'brass',.02)
def front():
    """The glass front, the desk behind it, and a clinic for whoever reads the contract."""
    for s in(-1,1):
        rbox((14,.3,.35),(s*13.6,-20.4,.17),'gloss',.05); rbox((14,.3,.35),(s*13.6,-20.4,5.3),'gloss',.05)
        for i in range(8): rbox((.1,.22,5),(s*(6.6+i*2),-20.4,2.8),'gloss',.03)
        with part('glass'): grid((s*13.6-7,-20.4,.35),(14,0,0),(0,0,4.8),'glassy',7)
        rbox((1.1,1.1,7),(s*6,-20.4,3.5),'white',.12); rbox((18.2,.5,H-5.4),(s*15.6,-20.4,(H+5.4)/2),'white',.05)
        plant(s*7.6,-22,1.9,15)
    rbox((13.2,.9,H-7),(0,-20.4,(H+7)/2),'white',.1); letters('CONSOLIDATED EVERYTHING',1.0,(0,-20.88,8.15),'pink',depth=.05,ff=RNDF); rbox((6.1,.06,.56),(0,-20.9,7.35),'gloss',.02); pic('motto',6,.5,(0,-20.94,7.35)); smiley(-10.4,-20.75,7.2,1.0,t=.05); smiley(10.4,-20.75,7.2,1.0,t=.05)
    grid((24.7,-20.15,0),(-17.6,0,0),(0,0,0.01),'white',9)
    with at(0,-14.6):
        rbox((7,1.1,1.12),(0,0,.58),'gloss',.25,n=4); rbox((7.3,1.35,.1),(0,0,1.19),'oak',.045)
        with part('lit'): tube([(x/10*3.3,-.56,.3) for x in range(-10,11)],.025,'smile',False,6)
        lamp((0,-1.0,.4),'#ff8cc8',8,.3); rbox((2.7,.05,.56),(0,-.57,.74),'pink',.02); pic('reception',2.6,.5,(0,-.60,.74),glow=1)
        rbox((.5,.05,.34),(1.6,.1,1.52),'gloss',.02); cyl(.02,.14,(1.6,.1,1.3),'chrome',n=8); lathe([(.0,0),(.1,0),(.09,.05),(.02,.08),(.02,.1),(0,.1)],(-1.7,-.1,1.24),'brass',16); sheets(2.7,0,1.24,14,5); plant(-3,0,.55,8,1.24)
    for i,x in enumerate((-15.2,-12.6,-10)):
        with at(x,-17.6,0,PI): rbox((1.3,1.1,.36),(0,0,.34),('sofa','feltteal','sofa')[i],.16); rbox((1.3,.3,.8),(0,.42,.78),('sofa','feltteal','sofa')[i],.14,(-.1,0,0)); [cyl(.03,.18,(a*.5,b*.4,.08),'oakdark',n=8) for a in(-1,1) for b in(-1,1)]
    rbox((1.5,.05,.4),(-12.6,-18.22,1.6),'gloss',.02); pic('nobody',1.4,.32,(-12.6,-18.19,1.6),PI); tube([(-12.6,-18.24,0),(-12.6,-18.24,1.4)],.02,'chrome',False,6)
    with at(14.6,-18.4): rbox((3,1.4,.34),(0,0,.42),'gloss',.12); rbox((2.9,1.3,.16),(0,0,.64),'feltteal',.07); rbox((.6,1.1,.18),(1.05,0,.78),'paper',.08); [cyl(.03,.28,(a*1.2,b*.5,.13),'chrome',n=8) for a in(-1,1) for b in(-1,1)]
    with part('lit'): box((.7,.05,.2),(14.6,-20.1,2.4),'redlight',cut=.02); box((.2,.05,.7),(14.6,-20.1,2.4),'redlight',cut=.02)
RNDF='Poppins:bold'
def parking():
    """Outside: white paving, hedges, and the other towers, all of them smiling."""
    for s in(-1,1):
        rbox((1.5,26.6,2.2),(s*24.6,-33.7,1.1),'moss',.3,n=3) if False else None
        grid((s*23.9,-20.7 if s>0 else -47,0),(0,-26.3 if s>0 else 26.3,0),(0,0,3.2),'moss',1.1); grid((s*23.9,-20.7 if s<0 else -47,3.2) if False else (s*23.9,-47,3.2),(0,26.3,0),(s*1.4,0,0),'moss',1.3); box((.4,26.3,.4),(s*23.75,-33.85,.2),'gloss',cut=.06,step=2)
        for i in range(4): box((.16,6,.02),(s*(10+i*3.4),-38,.035),'gloss',cut=0)
        for y in(-26,-36): tube([(s*8.6,y,0),(s*8.6,y,3.6),(s*8.3,y,4.1),(s*7.7,y,4.2)],.05,'gloss',False,8); lathe([(.26,0),(.24,.06),(.05,.1)],(s*7.6,y,4.1),'pink',18); lamp((s*7.6,y,3.9),'#fff2e0',20,.2)
    grid((-24,-46.3,0),(48,0,0),(0,0,3.2),'moss',1.1) if False else grid((24,-46.3,0),(-48,0,0),(0,0,3.2),'moss',1.1); grid((-24,-46.3,3.2),(48,0,0),(0,-1.4,0),'moss',1.3); box((48,.4,.4),(0,-46.2,.2),'gloss',cut=.06,step=2)
    with part('leaves'):
        q=random.Random(9)
        for i in range(1500):
            k=q.random(); x,y,n=(q.uniform(-23.5,23.5),-46.28,Vector((0,1,.4))) if k<.46 else ((-1 if k<.73 else 1)*23.88,q.uniform(-46,-21),Vector((1 if k<.73 else -1,0,.4))); z=q.uniform(.45,3.3); a=q.random()*TAU; r=.09+.09*q.random(); n=(n+Vector((q.uniform(-.4,.4),q.uniform(-.4,.4),q.uniform(-.1,.5)))).normalized(); o=Vector((x,y,z))+n*.06; u=n.cross(Vector((0,0,1))).normalized(); w=n.cross(u); e=u*math.cos(a)+w*math.sin(a); f=u*-math.sin(a)+w*math.cos(a); emit([o-e*r,o+f*r*.5,o+e*r,o-f*r*.5],[n]*4,('leaf','leaf2')[i%2])
    for n,w,h,p in(('parking',6.0,1.2,(-14,-46.1,2.3)),('reserved',4,.6,(15.2,-46.1,2.2))): rbox((w+.16,.06,h+.14),(p[0],p[1]-.05,p[2]),'gloss',.02); pic(n,w,h,(p[0],p[1]-.01,p[2]),PI); [tube([(p[0]+s*w*.4,p[1]-.06,0),(p[0]+s*w*.4,p[1]-.06,p[2])],.03,'chrome',False,7) for s in(-1,1)]
    # his boat. Of course he had a boat.
    with at(15.2,-38):
        S=[(-2.9,.25,.55),(-2.6,1.0,.25),(-1,1.25,.12),(1,1.15,.14),(2.3,.62,.3),(2.95,.04,.62)]
        for (y0,w0,k0),(y1,w1,k1) in zip(S[:-1],S[1:]):
            for s in(-1,1):
                A=[(0,y0,.3+k0*.3),(s*w0*.72,y0,.55+k0*.3),(s*w0,y0,1.25+k0*.2)]; B=[(0,y1,.3+k1*.3),(s*w1*.72,y1,.55+k1*.3),(s*w1,y1,1.25+k1*.2)]
                for i in(0,1): n=Vector((s*(.5+i*.4),0,-.6+i*.5)).normalized(); emit([A[i],B[i],B[i+1],A[i+1]],[n]*4,('wine','gloss')[i])
                emit([A[2],B[2],(0,y1,1.3+k1*.2),(0,y0,1.3+k0*.2)],[(0,0,1)]*4,'oak'); tube([A[2],B[2]],.04,'oakdark',False,6)
        rbox((1.3,1.5,.8),(0,-.6,1.7),'gloss',.12); [box((.02,1.0,.3),(s*.655,-.6,1.82),'teal',cut=0) for s in(-1,1)]; cyl(.045,4.4,(0,.7,3.3),'oakdark',n=8); tube([(0,.7,1.9),(0,-2.4,2.0)],.035,'oakdark',False,6); tube([(0,.72,2.1),(.05,-.9,2.16),(0,-2.3,2.1)],.10,'paper',False,8); pic('wife',1.0,.25,(1.13,-.3,1.02),PI/2)
        for y in(-1.7,1.6): box((1.9,.18,.5),(0,y,.25),'oakdark',cut=.02); [box((.16,.2,.9),(s*.8,y,.5),'oakdark',(0,s*.25,0),cut=.02) for s in(-1,1)]
    # the towers
    for x,y,r,h in((-46,-62,9,34),(-14,-84,12,46),(26,-76,10,38),(56,-52,9,30),(-62,-30,8,24),(64,-20,9,27)):
        with part('towers'):
            N_=28; X0,(bx,by,bw,bh)=PC['tower']
            for i in range(N_):
                a,b=TAU*i/N_,TAU*(i+1)/N_
                for z in range(int(h//9)): zz=z*9; zt=min(h,zz+9); emit([(x+r*math.cos(a),y+r*math.sin(a),zz),(x+r*math.cos(b),y+r*math.sin(b),zz),(x+r*math.cos(b),y+r*math.sin(b),zt),(x+r*math.cos(a),y+r*math.sin(a),zt)],[(math.cos(a),math.sin(a),0),(math.cos(b),math.sin(b),0),(math.cos(b),math.sin(b),0),(math.cos(a),math.sin(a),0)],X0,[(bx+.01,1-by-bh+.004),(bx+bw-.01,1-by-bh+.004),(bx+bw-.01,1-by-.004),(bx+.01,1-by-.004)],0)
            lathe([(r,h),(r*.8,h+2.4),(0,h+2.6)],(x,y,0),'gloss',28,cap=False)
        d=math.atan2(-y-20,-x); smiley(x+math.cos(d)*(r+.3),y+math.sin(d)*(r+.3),h-4.4,2.8,d+PI/2,t=.28)
    # the landing pad
    with at(0,-38): lathe([(0,.055),(7.4,.055),(7.5,0)],(0,0,0),'concrete',40,cap=False); lathe([(5.2,.062),(5.6,.062)],(0,0,0),'pink',48,cap=False); [ball(.13,(6.7*math.cos(TAU*i/8+.39),6.7*math.sin(TAU*i/8+.39),.12),'warm',8) for i in range(8)]
def board():
    for s in(-1,1):
        cabinets(s*18.9,34.9,22,-s*PI/2,12,13+s); cabinets(s*12.5,47.4,11,0,12,15+s)
    grid((-20,49,H),(40,0,0),(0,-26.5,0),'white',1.8); rbox((12.6,.8,H),(0,48.2,H/2),'white',.06)
    l,(bx,by,bw,bh)=PC['window']; grid((-4.2,47.74,2.3),(8.4,0,0),(0,0,4.6),l,1.4,(bx+.002,1-by-bh+.002,bw-.004,bh-.004),2)
    for x in(-4.25,-1.42,1.42,4.25): rbox((.16,.2,5),(x,47.66,4.6),'gloss',.03)
    for z in(2.25,4.6,6.95): rbox((8.7,.2,.16),(0,47.66,z),'gloss',.03)
    lamp((0,46.9,4.6),'#fff0dc',160,1.5); rbox((3.34,.08,.7),(0,47.72,7.75),'sun',.03); pic('founder',3.2,.56,(0,47.67,7.75))
    rbox((12,7.4,.24),(0,44.6,.12),'oak',.04)
    with at(0,43.8,.24):
        rbox((4.7,1.75,.12),(0,0,1.0),'oak',.05); [rbox((1.3,1.4,.94),(s*1.5,0,.47),'gloss',.08) for s in(-1,1)]; rbox((1.8,.06,.7),(0,-.62,.55),'gloss',.02); pic('gone',1.5,.34,(0,-.66,.62)); pic('memo',.3,.42,(-.2,-.3,1.066),.1,tilt=-PI/2); cyl(.012,.3,(.35,-.3,1.08),'pink',(0,PI/2,.7),8)
        rbox((.5,.05,.34),(1.5,.15,1.34),'gloss',.02); cyl(.02,.14,(1.5,.15,1.12),'chrome',n=8); mug(-1.6,.1,1.06,'mugpink'); plant(-1.9,.4,.5,7,1.06)
    with part('emptyChair'):
        with at(0,45.9,.24):
            rbox((1.4,1.2,.34),(0,0,.72),'wine',.14,n=4); rbox((1.5,.34,2.2),(0,.58,1.86),'wine',.16,(-.08,0,0),4); cyl(.07,.5,(0,0,.3),'brass',n=14); [box((.5,.09,.07),(.28*math.cos(i*TAU/5),.28*math.sin(i*TAU/5),.07),'brass',(0,0,i*TAU/5),cut=.02) for i in range(5)]
            for s in(-1,1): rbox((.2,1.1,.2),(s*.78,0,1.2),'wine2',.08); ball(.12,(s*.66,.74,3.02),'brass',12)
            for i in range(4):
                for j in range(4): ball(.024,(-.4+.25*i+.06*(j%2),.395-.026*j,1.2+j*.36),'brass',6)
    for x,y,r,l in((-6.4,32.4,.25,4.2),(6.6,33.8,-.3,4.2),(-11.8,38.4,1.2,3.4),(11.8,28.6,1.3,3.4),(5,27.8,.1,3)):
        with at(x,y,0,-r):
            rbox((l+.2,1.5,.12),(0,0,1.06),'oak',.05); [rbox((.5,1.0,.98),(s*l*.33,0,.5),'gloss',.08) for s in(-1,1)]; box((l*.6,.1,.5),(0,0,.7),'gloss',cut=.02); q=random.Random(int(x*3)+50)
            for k in range(9): a=-.66+k*.165; box((.10+.2*q.random(),.13,.05),(l/2+.13,a,1.06+q.uniform(-.02,.02)),'oakdark',(0,q.uniform(-.3,.3),q.uniform(-.25,.25)),cut=.004) # where it broke
            pic('memo',.3,.42,(l*.2,.2,1.126),.4,tilt=-PI/2); pic('memo',.3,.42,(l*.05,-.3,1.126),-.5,tilt=-PI/2)
        with part('glass'):
            with at(x,y,0,-r): lathe([(.05,1.12),(.09,1.16),(.09,1.3),(.045,1.42),(.05,1.45)],(-l*.25,.1,0),'glassy',14)
    for x,y,r in((-9.6,30.6,.6),(9.4,36.4,2.2),(-3.4,28,3),(13.6,34,1.1),(-14.6,29.6,.2)):
        with at(x,y,0,-r): rbox((.78,.74,.18),(0,0,.52),'sofa2',.08); rbox((.76,.18,1.0),(0,.38,1.08),'sofa2',.08,(-.12,0,0)); cyl(.04,.34,(0,0,.28),'chrome',n=10); [box((.36,.05,.045),(.2*math.cos(i*TAU/5),.2*math.sin(i*TAU/5),.07),'chrome',(0,0,i*TAU/5),cut=.01) for i in range(5)]
    for i in range(7): z=.5+i*.45; rbox((.1,.6,z),(-17.95,30+i,1.3+z/2),('teal','pink','sun')[i%3],.045)
    with at(-17.9,33,0,PI/2): rbox((2.5,.05,.6),(0,.02,5.4),'pink',.02); pic('profits',2.4,.5,(0,-.01,5.4),glow=1)
    for s in(-1,1): rbox((1.5,1.5,H),(s*19.0,47.8,H/2),'white',.1); rbox((1.3,1.3,H),(s*19.3,23.05,H/2),'white',.1)
    for i,(r,c) in enumerate(((6.6,'smile'),(5.0,'lampwhite'),(3.4,'smile'))):
        z=H-1.0-.55*i
        with part('lit'): ring(r,.10,(0,34.5,z),c,72,8)
        for a in range(6): an=TAU*a/6+i*.5; lamp((r*math.cos(an),34.5+r*math.sin(an),z-.3),('#ff9cd0','#fffaf4','#ff9cd0')[i],(26,80,20)[i],.5); tube([(r*math.cos(an),34.5+r*math.sin(an),z+.08),(r*.96*math.cos(an),34.5+r*.96*math.sin(an),H)],.01,'chrome',False,5)
    for x in(-13,13):
        for y in(28,41): disc(x,y,2.2,('pink','teal')[(x+y)%2>0],150)
    plant(-7.3,46.1,1.8,13); plant(7.3,46.1,1.8,13)
def painting():
    with part('view'):
        with at(-20.7,-17.6,0,PI/2): [cyl(.035,2.7,(s*1.2,.1,1.35),'oakdark',(.08,0,s*.0),8) for s in(-1,1)]; rbox((3.4,.1,2.1),(0,0,1.95),'brass',.04); pic('view2',3,1.75,(0,-.06,1.95)); pic('view',2.4,.42,(0,-.07,.72)); box((2.5,.04,.5),(0,-.04,.72),'gloss',cut=.01)
def banner(k): [cyl(.06,5.4,(s*5,15.4,2.7),'gloss',n=12) or ball(.11,(s*5,15.4,5.45),'pink',12) for s in(-1,1)]; rbox((9.3,.07,1.25),(0,15.42,4.8),'gloss',.03); pic(k,9.0,1.1,(0,15.375,4.8)); pic(k,9.0,1.1,(0,15.465,4.8),PI) if False else None
def endings():
    q=random.Random(19)
    with part('end close'):
        banner('end close')
        for i in range(12):
            with at(-10+q.random()*20,-6+q.random()*18,0,q.random()*3): box((.7,.5,.42),(0,0,.21),'cardboard',cut=.01); box((.72,.06,.43),(0,0,.212),'tape',cut=0); plant(.15,0,.4,5,.40,into='end close') if i%2 else mug(.1,.05,.42,'mugpink')
    with part('end chair'):
        banner('end chair')
        for x,y,yaw in((-22.9,5,PI/2),(22.9,7,-PI/2)):
            with at(x,y,0,yaw): rbox((2.6,.14,3.2),(0,.02,4),'brass',.05); pic('hero',2.1,2.8,(0,-.06,4)); rbox((2.5,.05,.5),(0,.0,2.1),'sun',.02); pic('sees',2.4,.4,(0,-.035,2.1))
    with part('end loop'):
        banner('end loop')
        for i in range(150): box((.30,.42,.004),(-14+q.random()*28,-10+q.random()*28,.03+q.random()*.03),'paper',(q.uniform(-.06,.06),q.uniform(-.06,.06),q.random()*6),cut=0,skip=('z-',))
        for x,y in((-7,9),(7.6,1),(-6.6,-4)): [box((.34,.46,.05),(x+(q.random()-.5)*.3,y+(q.random()-.5)*.3,.025+i*.05),'paper',(0,0,q.random()*6),cut=0) for i in range(26)]
    with part('end nan'):
        banner('end nan')
        for x,y in((-6.6,9),(6.8,1.4)):
            with at(x,y): lathe([(0,.74),(.74,.74),(.76,.78),(.74,.82),(0,.82)],(0,0,0),'wood',24); lathe([(.24,0),(.06,.1),(.06,.74)],(0,0,0),'wood',12); lathe([(0,.82),(.28,.82),(.31,.86),(.32,1.2),(.34,1.22),(.31,1.22),(.30,1.16),(0,1.16)],(0,0,0),'pot',22); lathe([(0,1.165),(.3,1.165)],(0,0,0),'soup',18,cap=False); cyl(.012,.5,(.14,.05,1.3),'wood',(.5,.4,0),7)
        for i in range(9): c=f'shoe{i%3}'; rbox((.13,.32,.10),(-3.6+(i%3)*.5,-18+i//3*.5,.06),c,.045,(0,0,q.random()*.6)); rbox((.12,.14,.12),(-3.6+(i%3)*.5,-17.94+i//3*.5,.14),c,.04)
        box((3.4,1.4,.03),(0,-22,.045),'shoe0',cut=.01); pic('wipe',2.6,.6,(0,-22,.066),tilt=-PI/2)
REGIONS=dict(hall=(-24.6,-20.4,49.2,42.4),lot=(-24.6,-47.0,49.2,26.6),board=(-20,22,40,26.5))
def floors():
    with part('floor'):
        for n,m in(('hall','resin'),('lot','pave'),('board','carpet')): x,y,w,d=REGIONS[n]; grid((x,y,.01),(w,0,0),(0,d,0),m,9)
        grid((-2.5,-20.4,.022),(5,0,0),(0,42.4,0),'walk',9); [grid((s*2.5-.03,-20.4,.026),(.06,0,0),(0,42.4,0),'brass',9) for s in(-1,1)]; grid((-2.5,-31,.022),(5,0,0),(0,10.6,0),'walk',9)
def build():
    with part('hall'): hall(); front()
    with part('lot'): parking()
    with part('board'): board()
    endings(); floors(); painting()
if __name__=='__main__':
    import time; t=time.time(); build(); print(round(time.time()-t,1),'s',{k:sum(s-2 for s in p.size) for k,p in PARTS.items()},sum(sum(s-2 for s in p.size) for p in PARTS.values()),len(LAMPS),'lamps')
