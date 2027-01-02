# THE GOLDEN EXIT, by the lake. What stands where comes from src/world/casino.ts: everything you use, bump into or fight around keeps its place.
from kit import *
u_=R.uniform
def column(x,y,h,r=.2,n=14):
    with at(x,y):
        box((r*2.7,r*2.7,.3),(0,0,.15),'wine',skip=('z-',)); k=max(2,round(h/.9)); mid=[(r*(1-.10*i/k),.52+(h-1.0)*i/k) for i in range(k+1)]
        lathe([(r*1.25,.3),(r*1.3,.38),(r*1.05,.46)]+mid+[(r*.98,h-.44),(r*1.3,h-.28),(r*1.45,h-.12),(r*1.45,h)],(0,0,0),'stone',n,cap=False); ring(r*1.02,.032,(0,0,h-.46),'gold',n,4)
def flowers(pts,seed=0):
    q=random.Random(seed)
    for p in pts:
        k=q.randrange(5); r=.055+.03*q.random(); ball(r,p,f'petal{k}',5,(1,1,.7))
        with part('leaves'):
            for _ in range(3): a=q.random()*TAU; d=Vector((math.cos(a)*.17,math.sin(a)*.17,-.04-.12*q.random())); s=Vector((-math.sin(a)*.045,math.cos(a)*.045,0)); c=Vector(p); emit([c+d*.2-s,c+d*.2+s,c+d],[(0,0,1)]*3,'leaf2' if q.random()<.5 else 'leaf')
def arch(x,y,z,w,h,win,yaw=0,rim=.08,bars=True):
    """An arched window with somebody's evening behind it. Looks toward -y, turned by yaw."""
    with at(x,y,z,yaw):
        n=12; P=[(-w/2,0),(w/2,0)]+[(w/2*math.cos(PI*k/n),h-w/2+w/2*math.sin(PI*k/n)) for k in range(n+1)]; bx,by,bw,bh=PC[f'window{win}'][1]; U=[(bx+.004+(a/w+.5)*(bw-.008),1-by-bh+.004+b/h*(bh-.008)) for a,b in P]; c=(0,h*.45); uc=(bx+bw/2,1-by-bh+.45*bh)
        for i in range(len(P)): j=(i+1)%len(P); emit([(c[0],-.02,c[1]),(P[i][0],-.02,P[i][1]),(P[j][0],-.02,P[j][1])],[(0,-1,0)]*3,PC['window0'][0],[uc,U[i],U[j]],1)
        tube([(-w/2,-.05,0)]+[(-w/2*math.cos(PI*k/n),-.05,h-w/2+w/2*math.sin(PI*k/n)) for k in range(n+1)]+[(w/2,-.05,0)],rim,'stone',n=6,caps=False); box((w+.3,.2,.1),(0,-.08,-.04),'stone')
        if bars: [box((.04,.05,h-.12),(k*w*.25,-.06,h/2-.05),'shutter',cut=0,skip=('y+','z-','z+')) for k in(-1,0,1)]; [box((w-.05,.05,.04),(0,-.06,h*.24*(k+1)),'shutter',cut=0,skip=('y+','x-','x+')) for k in range(3)]
def sign(text,w,h,x,y,z,yaw=0,back='wine',k=1.0,frame=True):
    """Gilded letters on marble, lit from behind. Looks toward -y."""
    L=text.split('\n'); n=len(L); s=min(h*.80/n,w*1.62/max(len(t) for t in L))*1.12*k
    with at(x,y,z,yaw):
        box((w,.12,h),(0,.06,0),back,cut=.02); [letters(t,s,(0,-.03,((n-1)/2-i)*h*.46),'letter',depth=0,res=2) for i,t in enumerate(L)]
        if frame: [box((w+.1,.16,.05),(0,.05,q*h/2),'gold') for q in(-1,1)]; [box((.05,.16,h+.05),(q*w/2,.05,0),'gold') for q in(-1,1)]
def bulbs(pts,r=.018):
    with part('lit'): [ball(r,p,'warm',5) for p in pts]
def post(x,y): lathe([(.19,0),(.19,.03),(.08,.07),(.032,.1),(.032,.92),(.055,.97),(.035,1.0),(.05,1.04),(0,1.09)],(x,y,0),'gold',12)
def rope(x0,y0,x1,y1,z=.9): tube([(x0+(x1-x0)*t/8,y0+(y1-y0)*t/8,z-.22*(1-(t/4-1)**2)) for t in range(9)],.028,'velvet',n=6)
# ── the way in ──
def villa(s):
    X=s*11; box((12.4,.8,6),(X,-16,3),'stucco',cut=.02,skip=('z-','y+')); box((12.4,.02,6),(X,-15.59,3),'stucco',cut=0,skip=('z-','y-','x-','x+')); box((12.5,1.0,.7),(X,-16.02,.35),'stone',cut=.04,skip=('z-',)); box((12.6,1.14,.16),(X,-16,3.55),'stone'); box((12.8,1.5,.22),(X,-16,6.1),'stone',cut=.04)
    with at(X,-16.45,6.38): box((12.9,1.0,.1),(0,0,0),'tiles',(.28,0,0),cut=0)
    with at(X,-15.55,6.38): box((12.9,1.0,.1),(0,0,0),'tiles',(-.28,0,0),cut=0)
    for i in range(5):
        x=s*(6.5+i*2.3); arch(x,-16.42,.7,1.25,2.5,(i+(s>0)*2)%4); 
        with at(x,-16.42,4.07): pic(f'window{(i*3+1+(s>0))%4}',.62,1.35,(0,-.02,.68),glow=1); box((.8,.14,.1),(0,-.03,1.4),'stone'); [box((.36,.07,1.35),(k*.52,-.04,.68),'shutter',cut=.01) for k in(-1,1)]; [box((.30,.02,.05),(k*.52,-.085,.16+.13*j),'dark',(.5,0,0),cut=0,skip=('y+','x-','x+')) for k in(-1,1) for j in range(9)]; box((1.1,.42,.07),(0,-.18,-.09),'stone'); [box((.06,.3,.2),(k*.42,-.12,-.2),'stone',cut=.01) for k in(-1,1)]
        flowers([(x+u_(-.5,.5),-16.72+u_(-.1,.08),4.12+R.random()*.2) for _ in range(16)],i); lamp((x,-17.3,1.1),'#ffb868',34); lamp((x+1.15*s,-17.1,.5),'#ffa850',46)
    box((1.5,1.5,7.6),(s*4.7,-16,3.8),'stucco',skip=('z-',)); box((1.9,1.9,.3),(s*4.7,-16,7.65),'stone',cut=.05); lathe([(1.3,0),(.85,.35),(.4,.62),(.1,.75),(0,.95)],(s*4.7,-16,7.8),'tiles',4,rot=(0,0,PI/4),crease=.2,cap=False)
    for k in range(13):
        for e in(-1,1): w=.34 if k%2 else .22; box((w,.1,.42),(s*4.7+e*(.77-w/2),-16.77,.75+k*.53),'stone',cut=.02); box((.1,w,.42),(s*4.7-s*.77,-16-e*(.77-w/2)*-1,.75+k*.53),'stone',cut=.02)
    arch(s*4.7,-16.76,1.2,.62,2.4,(s>0)*3,rim=.06,bars=False); arch(s*4.7,-16.76,4.5,.62,2.0,1,rim=.06,bars=False); lamp((s*4.7,-18.1,.6),'#ffb868',150); lamp((s*3.3,-16,1.2),'#ffb868',40)
def front():
    for s in(-1,1): villa(s)
    with part('hall'): # a tower in each far corner, where the cliffs lean in
        for s in(-1,1):
            x,y=s*16.45,20.95; box((2.6,2.6,5.7),(x,y,2.85),'stucco',skip=('z-',)); box((2.9,2.9,.28),(x,y,5.75),'stone',cut=.05); box((2.75,2.75,.3),(x,y,.15),'stone',cut=.03,skip=('z-',)); box((2.7,2.7,.14),(x,y,3.9),'stone',cut=.02); lathe([(1.95,0),(1.3,.5),(.6,.95),(.12,1.2),(0,1.5)],(x,y,5.88),'tiles',4,rot=(0,0,PI/4),crease=.2,cap=False); arch(x,y-1.32,1.1,.95,2.2,int(s>0),rim=.07); arch(x-s*1.32,y,1.1,.95,2.2,2,yaw=-s*PI/2,rim=.07); arch(x,y-1.32,4.3,.7,1.1,1,rim=.06,bars=False); arch(x-s*1.32,y,4.3,.7,1.1,0,yaw=-s*PI/2,rim=.06,bars=False); lamp((x-s*2.0,y-2.0,2.4),'#ffb868',60)
    with part('hall'): # the same wall from inside
        for s in(-1,1):
            for i in range(4): column(s*(6.3+i*3.3),-15.38,3.3,.17,10)
            for i in range(3): x=s*(7.95+i*3.3); arch(x,-15.58,.9,1.5,2.3,(i+(s>0)*2)%4,yaw=PI); [box((.6,.06,1.9),(x+k*1.15,-15.54,1.85),'shutter',cut=.01) for k in(-1,1)]; box((2.0,.42,.42),(x,-15.3,.22),'stone',cut=.03); flowers([(x+u_(-.85,.85),-15.3+u_(-.14,.14),.47+R.random()*.3) for _ in range(20)],i); lamp((x+1.65*s,-14.7,2.6),'#ffb868',44)
    box((8.4,1.2,.6),(0,-16,6.4),'stone',cut=.03); sign('NO REFUNDS  ·  NO CLOCKS  ·  NO WINDOWS',6.6,.5,0,-16.72,5.75); box((6.7,.5,.5),(0,-16.35,5.75),'stone')
    with at(0,-16.3,9.2):
        box((10.9,.36,2.0),(0,.2,0),'clay',cut=.03); [box((11.2,.6,.16),(0,.2,q*1.04),'stone',cut=.03) for q in(-1,1)]; box((11.5,.9,.1),(0,.2,1.17),'tiles',cut=0); [box((.3,.5,.5),(q*4.7,.2,-1.3),'stone') for q in(-1,1)]
        letters('THE GOLDEN EXIT',1.5,(0,-.0,0),'gold',depth=.05,res=4,ff='Cardo:bold')
        with part('lit'): letters('THE GOLDEN EXIT',1.44,(0,-.07,0),'letter',depth=.006,res=4,ff='Cardo:bold',glow=2)
        lamp((0,-2.4,-.4),'#ffe0b0',150)
        for s in(-1,1): box((.2,.14,1.3),(s*.42,-.02,-1.95),'gold',(0,s*.7,0)) # the arrow, pointing in
def cypress(x,y):
    with at(x,y):
        lathe([(.42,0),(.5,.08),(.62,.6),(.7,.7),(.64,.72),(.56,.6)],(0,0,0),'clay',18,cap=False); cyl(.56,.02,(0,0,.6),'soil',cut=0); q=random.Random(int(x*9+y)); lathe([(.1,.6),(.42,1.0),(.5,2.2),(.36,3.8),(.1,5.2),(0,5.5)],(0,0,0),'leaf',9,cap=False); P=[]
        with part('leaves'):
            for i in range(1500):
                z=q.random()**1.1*4.9; rr=(.62*math.sin(PI*min(1,.18+z/5.2*.86))**.8)*(1-.25*z/4.9)*(.86+.22*q.random()); a=q.random()*TAU; out=Vector((math.cos(a),math.sin(a),.25)); c=Vector((rr*math.cos(a),rr*math.sin(a),.75+z)); u=Vector((math.cos(a)*.38,math.sin(a)*.38,1)).normalized(); sd=Vector((-math.sin(a),math.cos(a),0)); l=.16+.18*q.random(); emit([c-sd*.045,c+sd*.045,c+u*l],[out]*3,'leaf' if q.random()<.6 else 'leaf2'); i%19==0 and P.append(tuple(c+out*.07))
        bulbs(P); lamp((0,0,3),'#ffc890',10)
def pool(s):
    cx,cy,w,h=s*12.2,-24,7.2,13
    for a,b,ww,d in((0,-h/2,w+.5,.45),(0,h/2,w+.5,.45),(-w/2,0,.45,h-.4),(w/2,0,.45,h-.4)): box((ww,d,.55),(cx+a,cy+b,.27),'stone',cut=.04,skip=('z-',)); box((ww+.08,d+.1,.08),(cx+a,cy+b,.58),'stone',cut=.03)
    grid((cx-w/2,cy-h/2,.06),(w,0,0),(0,h,0),'deep',1.2)
    for y in ARCH:
        for k in(-1,1): cyl(.06,.22,(s*9.5,y+k*.17,.42),'gold',(0,-s*.79,0),10); lamp((s*9.5,y,.9),'#ffc890',46)
    for i in range(6): y=cy+(i*1.0-2.6)*2; cyl(.07,.2,(cx+s*1.5,y,.4),'gold',n=10); lamp((cx+s*1.5,y,1.2),('#ffb0c8','#ffd8a0','#b8d0ff')[i%3],70)
ARCH=(-30.2,-26.6,-25.6,-22.9,-21.9,-18.3)
def way():
    for s in(-1,1):
        box((.12,14.5,.055),(s*2.1,-23.6,.036),'gold',cut=.01)
        for y in(-29,-25,-21,-18): post(s*2.6,y)
        for a,b in((-29,-25),(-25,-21),(-21,-18)): rope(s*2.6,a,s*2.6,b)
        for y in(-28,-20.5): cypress(s*7.6,y)
        pool(s)
    for y in ARCH: lamp((0,y,4.6),'#ffd8b0',60)
    with at(-5.6,-23.4,0,.3):
        for s in(-1,1): box((.1,.1,2.3),(s*1.25,0,1.15),'wood')
        box((2.6,.1,1.5),(0,0,1.45),'wood'); box((2.75,.2,.1),(0,0,2.25),'wood'); [pic(f'slip{(i*3)%4}',.36,.44,(-.95+(i%5)*.47,-.055-.002*(i%3),1.55-(i//5)*.56+.03*((i*7)%3)),tilt=.02) for i in range(10)]; sign('HELP WANTED',2.2,.4,0,-.09,2.03); lamp((0,-1.0,2.6),'#ffd8a0',26)
    with at(6.6,-18.8):
        with part('leaves'):
            for s in(-1,1): emit([(0,-1.35,2.1),(s*1.55,-1.35,.03),(s*1.55,1.3,.03),(0,1.3,2.1)],[(s*.8,0,.58)]*4,'canvas')
        box((.06,2.75,.06),(0,0,2.1),'wood'); [grid((0,-1.3,0),(s*1.5,0,0),(0,0,.01),'canvas',2) for s in()]; emit([(-1.54,-1.25,.03),(1.54,-1.25,.03),(0,-1.25,2.09)],[(0,-1,0)]*3,'paper'); emit([(1.54,1.2,.03),(-1.54,1.2,.03),(0,1.2,2.09)],[(0,1,0)]*3,'paper'); [box(((.5,.03,.15),(.15,.03,.5))[h],(0,-1.28,1.1),'redlight',cut=0) for h in(0,1)]; sign('WALK-IT-OFF, WEST BRANCH',2.4,.34,0,-1.42,2.4); lamp((0,-2.0,1.2),'#ff8060',14)
# ── the casino floor ──
def arcade(s):
    x,X=s*17.2,s*16.9; face_=-s*PI/2  # looks into the hall
    box((.5,38,4.6),(x,3,2.3),'stucco',cut=0,skip=('z-','z+','y-','y+')); box((1.0,38,.24),(x-s*.1,3,4.68),'stone',cut=.03); box((1.1,38,.08),(x-s*.3,3,4.95),'tiles',(0,s*.3,0),cut=0)
    for i in range(8): column(X-s*.12,-15.5+i*5.25,3.3,.2)
    for i in range(7):
        y=-12.9+i*5.25; n=10; tube([(X-s*.12,y-2.45*math.cos(PI*k/n),3.3+.95*math.sin(PI*k/n)) for k in range(n+1)],.13,'stone',n=6,caps=False); hide=i==3 and s<0 or i==5 and s>0
        if not hide: arch(X+s*.04,y,.9,1.7,2.3,(i+(s>0))%4,yaw=-face_ if False else (PI/2 if s<0 else -PI/2)); [box((.06,.72,2.0),(X-s*.05,y+k*1.3,1.85),'shutter',cut=.01) for k in(-1,1)]; box((.45,2.4,.45),(X-s*.32,y,.24),'stone',cut=.03); flowers([(X-s*.32+u_(-.18,.18),y+u_(-1.1,1.1),.5+R.random()*.35) for _ in range(34)],i)
        lamp((X-s*.9,y+2.6,2.7),'#ffb060',60)
def fountain(x,y,r):
    with at(x,y):
        lathe([(r*.96,0),(r,.06),(r*.97,.12),(r*.94,.4),(r,.48),(r*1.02,.56),(r*.9,.57),(r*.88,.5),(r*.86,.1)],(0,0,0),'stone',36,cap=False); lathe([(.36,.1),(.3,.5),(.17,.6),(.13,.9),(.2,1.25),(.3,1.38),(.85,1.55),(.9,1.62),(.84,1.62),(.3,1.5),(0,1.5)],(0,0,0),'stone',20,cap=False); q=random.Random(5)
        for i in range(70): a=q.random()*TAU; b=.3+q.random()*(r*.55); cyl(.06,.012,(b*math.cos(a),b*math.sin(a),.44),'gold',(q.random()*.3,q.random()*.3,0),8,cut=0)
        cyl(.07,.7,(0,0,1.95),'gold',n=10); lathe([(0,-.07),(.3,-.07),(.56,-.07),(.75,-.07),(.78,-.04),(.78,.04),(.75,.07),(.56,.07),(.3,.07),(0,.07)],(0,0,2.85),'gold',40,(PI/2,0,-.35)); cyl(r*.9,.02,(0,0,.06),'deep',n=24,cut=0)
        for t in(-.35,-.35+PI):
            with at(0,0,2.85,t): letters('9',1.15,(0,-.10,0),'letter',depth=.02,res=5); tube([(.70*math.cos(a/32*TAU),-.075,.70*math.sin(a/32*TAU)) for a in range(32)],.022,'wine',True,5)
        lamp((0,-r*.5,1.0),'#ffd090',50); lamp((0,0,2.2),'#ffd090',26); lamp((-.5,-1.5,3.3),'#ffd8a0',110); lamp((.5,1.5,3.3),'#ffd8a0',110)
        for k in range(4):
            a0=k*PI/2+.35; P=[(2.5*math.cos(a0+t*.87/6),2.5*math.sin(a0+t*.87/6)) for t in range(7)]
            for a,b in zip(P[:-1],P[1:]): box((math.dist(a,b)+.05,.42,.34),((a[0]+b[0])/2,(a[1]+b[1])/2,.17),'stone',(0,0,math.atan2(b[1]-a[1],b[0]-a[0])),cut=.02,skip=('z-',))
            flowers([(p[0]+u_(-.16,.16),p[1]+u_(-.16,.16),.4+R.random()*.3) for p in P for _ in range(8)],k)
GL=7
def bills(x,y,name):
    """A cloud of blown glass. Look closer: every piece is an unpaid bill, curled at the ends."""
    q=random.Random(int(x*3+y*5)+60)
    with part(name):
        for i in range(210):
            a=q.random()*TAU; rr=2.5*math.sqrt(q.random()); z=6.25+.55*q.random()+.75*(1-(rr/2.5)**2)*(1 if q.random()<.5 else -.55); k=int((a/TAU*4+rr*1.3+q.random()*1.6))%GL; w,l=.24+.12*q.random(),.46+.30*q.random(); n,mm=8,2; c1,c2=q.uniform(1.5,3.4),q.uniform(-3.2,3.2); ang=[]
            for j in range(n+1): t=j/n*2-1; ang.append((c1 if t>0 else c2)*max(0,abs(t)-.3)**1.4*(1 if t>0 else -1)*1.6)
            pts=[(0,0)]
            for j in range(n): pts.append((pts[-1][0]+math.cos(ang[j])*l*1.5/n,pts[-1][1]+math.sin(ang[j])*l*1.5/n))
            mx=pts[n//2]; G=[[Vector((u-mx[0],f*w,v-mx[1]+.03*math.sin(f*3+j*.8+i))) for f in(-1,0,1)] for j,(u,v) in enumerate(pts)]; no=[Vector((-math.sin(ang[min(j,n)]),0,math.cos(ang[min(j,n)]))) for j in range(n+1)]
            with at(x+rr*math.cos(a),y+rr*math.sin(a),z,turn=(q.uniform(-.7,.7),q.uniform(-.7,.7),q.random()*TAU)):
                for j in range(n):
                    for e in range(mm): emit([G[j][e],G[j+1][e],G[j+1][e+1],G[j][e+1]],[no[j],no[j+1],no[j+1],no[j]],f'glass{k}')
    for k,c in enumerate(('#ff7a30','#ff3a70','#a050ff','#30b0d0','#ffb040')): a=k*TAU/5+x; lamp((x+1.5*math.cos(a),y+1.5*math.sin(a),5.3),c,120)
    lamp((x,y,5.2),'#ffb88a',260)
def canopy(x,y,c):
    """A silk awning over each table. It hangs from nothing."""
    with at(x,y,3.45):
        n,m=16,4; 
        with part('leaves'):
            for i in range(n*m):
                def row(i): a=i/(n*m)*TAU; u=(i%m)/m; sag=.10*math.sin(PI*u); s_=.16*abs(math.sin(PI*u)); return a,[(.16,.78),(.7,.5-.3*sag),(1.3,.3-.7*sag),(1.95,.14-sag),(1.98,-.02-s_*.7)]
                (a,A),(b,B)=row(i),row(i+1)
                if (i+1)%m==0: B=[(.16,.78),(.7,.5),(1.3,.3),(1.95,.14),(1.98,-.02)]
                for k in range(4): P=[(A[k][0]*math.cos(a),A[k][0]*math.sin(a),A[k][1]),(A[k+1][0]*math.cos(a),A[k+1][0]*math.sin(a),A[k+1][1]),(B[k+1][0]*math.cos(b),B[k+1][0]*math.sin(b),B[k+1][1]),(B[k][0]*math.cos(b),B[k][0]*math.sin(b),B[k][1])]; h=.95 if k<3 else .1; no=lambda a:(math.cos(a)*(.35 if k<3 else 1),math.sin(a)*(.35 if k<3 else 1),h); emit(P,[no(a),no(a),no(b),no(b)],f"silk{c}{'ab'[(i//m)%2]}")
        ring(1.97,.022,(0,0,.12),'gold',48,5); lathe([(0,.74),(.17,.77),(.12,.87),(.05,.93),(.08,1.02),(0,1.12)],(0,0,0),'gold',12)
        for i in range(n): a=i/n*TAU; ball(.035,(1.99*math.cos(a),1.99*math.sin(a),-.05),'gold',6); cyl(.016,.18,(1.99*math.cos(a),1.99*math.sin(a),-.15),'gold',n=5,cut=0)
        lathe([(0,-.32),(.07,-.3),(.1,-.22),(.07,-.12),(0,-.1)],(0,0,0),'warm',10); lamp((0,0,-.5),'#ffc888',170)
def slot(x,y,yaw,c,name,i):
    with at(x,y,0,yaw):
        b=('wine','wood')[c]; box((1.1,.9,.95),(0,0,.48),b,cut=.05,skip=('z-',)); box((1.1,.6,1.2),(0,.15,1.5),b,cut=.05); box((1.18,1.02,.07),(0,-.02,.97),'gold',cut=.02); box((1.0,.5,.05),(0,-.22,1.06),'black',(.25,0,0)); cyl(.5,.55,(0,.15,2.1),b,(PI/2,0,0),28); tube([(.52*math.cos(a),-.14,2.1+.52*math.sin(a)) for a in [PI*k/14 for k in range(15)]],.03,'gold'); box((.98,.05,.62),(0,-.16,1.56),'gold',cut=.015); pic('reels',.88,.5,(0,-.19,1.56),glow=1)
        for s in(-1,1): box((.05,.07,1.15),(s*.53,-.15,1.5),'gold'); box((.05,.07,.9),(s*.53,-.44,.48),'gold')
        bulbs([(.43*math.cos(a),-.15,2.1+.43*math.sin(a)) for a in [PI*k/9 for k in range(10)]],.032); [cyl(.035,.03,(-.3+k*.2,-.3,1.1),('redlight','warm','greenlight','bluelight')[k],(.25,0,0),8,cut=0) for k in range(4)]
        cyl(.05,.12,(.58,-.05,1.15),'gold',(0,PI/2,0),10); tube([(.64,-.05,1.15),(.65,-.1,1.4),(.65,-.17,1.68)],.022,'chrome'); ball(.075,(.65,-.18,1.73),'red',10); box((.5,.16,.05),(0,-.5,.32),'gold',cut=.02); sign(name,.92,.22,0,-.5,.72)
        stool(0,-1.05); lamp((0,-.75,1.7),'#ffe0b0',13)
def stool(x,y,h=.55):
    with at(x,y): cyl(.25,.03,(0,0,.015),'gold',n=18); cyl(.032,h,(0,0,h/2),'gold',n=8,cut=0); ring(.17,.014,(0,0,.25),'gold',16,5); lathe([(0,h-.01),(.23,h-.01),(.27,h+.05),(.25,h+.12),(.19,h+.15),(0,h+.16)],(0,0,0),'leather',18)
def table(x,y,roul):
    with at(x,y):
        lathe([(.7,0),(.72,.08),(.5,.14),(.42,.4),(.6,.68),(1.2,.78),(1.34,.82)],(0,0,0),'wine',32,cap=False); lathe([(1.34,.8),(1.43,.86),(1.44,.93),(1.38,.985),(1.28,.99),(1.22,.95)],(0,0,0),'leather',40,cap=False); ring(1.44,.018,(0,0,.86),'gold',40,5); q=random.Random(int(x*10))
        for rr in((0,.62),(.62,1.24)): lathe([(rr[1],.95),(rr[0],.95)],(0,0,0),'felt',40,cap=False)
        ring(.95,.004,(0,0,.952),'cream',48,4)
        if roul:
            lathe([(.56,.95),(.6,1.0),(.58,1.06),(.5,1.07),(.46,1.03),(.34,1.0),(.3,1.0)],(0,0,0),'wood',32,cap=False)
            for i in range(37): a=i/37*TAU; box((.11,.055,.01),(.4*math.cos(a),.4*math.sin(a),1.012),('red','dark')[i%2] if i else 'felt',(0,0,a),cut=0,skip=('z-',))
            lathe([(.33,1.0),(.2,1.04),(.05,1.08),(.045,1.18),(.07,1.2),(0,1.24)],(0,0,0),'gold',16,cap=False); [box((.3,.018,.018),(0,0,1.15),'gold',(0,0,a)) for a in(0,1.57)]
        else:
            for i in range(9): a=i*.7+.4; rr=.62*(.8+.3*q.random()); box((.09,.13,.004),(rr*math.cos(a),.62*math.sin(a),.955+i*.0006),'cream' if i%3 else 'red',(0,0,a*1.3),cut=0,skip=('z-',))
            box((.16,.22,.12),(0,.75,1.0),'black')
        for i in range(13): a=i*2.1; rr=1.0+.1*q.random(); n=3+(i*5)%9; cyl(.032,.0112*n,(rr*math.cos(a),rr*math.sin(a),.952+.0056*n),('red','blue','gold','cream','dark')[i%5],n=12,cut=.002)
        for a in(.5,2.2,3.8,5.4): stool(1.95*math.cos(a),1.95*math.sin(a),.6)
def plant(x,y):
    with at(x,y):
        lathe([(.34,0),(.38,.05),(.48,.7),(.54,.76),(.48,.78),(.44,.7)],(0,0,0),'clay',18,cap=False); cyl(.44,.02,(0,0,.68),'soil',cut=0); q=random.Random(int(x*7+y))
        with part('leaves'):
            for i in range(26):
                a=q.random()*TAU; ln=.9+q.random()*.9; lean=.15+q.random()*.75; w=.05+.02*q.random(); s=Vector((-math.sin(a),math.cos(a),0)); C=[]
                for k in range(6): t=k/5; c=Vector((math.cos(a)*(lean*t*t*ln*.9+.1),math.sin(a)*(lean*t*t*ln*.9+.1),.7+ln*(t-.35*lean*t*t))); ww=w*math.sin(PI*min(1,.25+t*.75)); C.append((c-s*ww,c+s*ww))
                for (p,q_),(r_,t_) in zip(C[:-1],C[1:]): emit([p,q_,t_,r_],[(math.cos(a)*.3,math.sin(a)*.3,1)]*4,'leaf2' if i%3 else 'leaf')
        flowers([(u_(-.35,.35),u_(-.35,.35),.85+R.random()*.3) for _ in range(20)],7)
def inside():
    names=['SAD CHERRIES','NOT TODAY','SO CLOSE','THE BOOT','ONE MORE GO',"MUM'S RING",'RENT MONEY']
    for i,y in enumerate((-8,-5.2,-2.4,.4)): slot(11.6,y,-PI/2,i%2,names[i],i)
    for i,y in enumerate((-9.4,-6.6,-3.8)): slot(-11.6,y,PI/2,1-i%2,names[i+4],i+4)
    for X,Y in((14.6,-9.5),(-14.6,-11)): # too broken to play, under a cloth
        for i in range(3):
            with at(X,Y+i*1.3,0,.1*i): box((1,.85,1.9),(0,0,.95),'cloth',cut=.09,skip=('z-',)); box((1.06,.9,.5),(0,0,1.72),'cloth',cut=.16)
    for a in((5.6,6.4,True),(-4.8,-7.9,False),(5,-8.6,False)): table(*a)
    for x,y,c in((5.6,6.4,0),(-4.8,-7.9,1),(5,-8.6,2)): canopy(x,y,c)
    fountain(0,1,2.1)
    for i,(x,y) in enumerate(((-8,0),(8,3),(0,13))): bills(x,y,f'bills{i}')
    with at(-13.2,6):
        box((1.1,5,1.1),(0,0,.55),'wine',cut=.03,skip=('z-',)); box((1.35,5.2,.09),(0,0,1.14),'stone',cut=.03); [box((.06,.08,1.0),(.57,-2.2+i*.88,.55),'gold') for i in range(6)]; lathe([(0,0),(.08,0),(.09,.02),(.07,.07),(.01,.1),(0,.12)],(.25,-.7,1.19),'gold',12); [box((.3,.4,.03),(-.05,-1.7,1.2+i*.035),'paper',(0,0,i*.12),cut=.003) for i in range(6)]; box((.05,.5,.36),(-.1,1.2,1.42),'black',(0,.2,0)); box((.2,.2,.1),(-.12,1.2,1.22),'black'); lamp((.9,0,2.9),'#ffd090',60)
    sign('CHECK-OUT',3.4,.9,-16.40,6,3.6,PI/2)
    for y in(4.1,7.9):
        for i in range(6): post(-10.8+i*1.6,y); i<5 and rope(-10.8+i*1.6,y,-9.2+i*1.6,y)
    with at(14.2,12.5,0,-PI/2):
        box((5.5,1.6,3),(0,.9,1.5),'clay',skip=('z-',)); box((5.9,1.7,.14),(0,-.3,3.05),'tiles',(.12,0,0),cut=0); box((4.6,.6,.95),(0,-.75,.48),'wood',skip=('z-',)); box((4.8,.8,.07),(0,-.75,.98),'stone',cut=.02)
        for k,x in enumerate((-1.6,0,1.6)): box((1.3,.05,.9),(x,.08,2.1),'gold'); pic(f'window{(k+1)%4}',1.2,.8,(x,.045,2.1),glow=1)
        for i in range(9): cyl(.09,.24,(-1.9+i*.24,-.7,1.14),('red','blue','gold')[i%3],n=12); ring(.05,.012,(-1.9+i*.24+.1,-.7,1.14),'cream',10,4)
        cyl(.26,.03,(1.1,-.75,1.03),'dark',n=16); cyl(.16,.3,(1.1,-.75,1.17),'dark',n=16); ball(.15,(1.75,-.75,1.17),'glass4',12); lamp((0,-1.1,2.6),'#ffb060',70); sign('EXIT THROUGH THE GIFT SHOP',5.2,.7,0,-.12,3.65)
    for p in((-14.8,14.5),(-14.8,.6),(14.8,6),(6.4,19.4),(-6.4,19.4)): plant(*p)
    for s in(-1,1): box((.14,.14,5.4),(s*5,16.6,2.7),'gold'); ball(.13,(s*5,16.6,5.48),'gold',10)
    sign('COMPLIMENTARY SHRIMP\n(PHOTOGRAPH)',3,.9,-10.5,21.16,2.75); sign('YOU ARE ALMOST WINNING',3.6,.6,10.5,21.16,2.75); lamp((-10.5,20.3,3.4),'#ffd090',30); lamp((10.5,20.3,3.4),'#ffd090',30); lamp((0,15,5.4),'#ffd8a8',60)
    for x in(-10,10): lamp((x,-4,5.2),'#ffd8a8',170)
    lamp((0,-9,7.5),'#ffe0b8',420); lamp((-9,14,5),'#ffd8a8',140); lamp((9,16,5),'#ffd8a8',140)
def endings():
    """What changes with how it ended."""
    for e,b,desk in(('queueing',"EVERYONE'S A WINNER  (THE HOUSE IS EVERYONE)",'NOW SERVING: 9'),('open','THANK YOU FOR LEAVING','CLOSED. PEOPLE HAVE HOMES'),('partner','UNDER NEW MANAGEMENT  (10%)','NOW SERVING: 9'),('swindle','THE HOUSE IS CURRENTLY A GUEST','NOW SERVING: THE BUILDING')):
        with part(f'end {e}'):
            sign(b,9.4,1.0,0,16.55,4.85,back='deep' if e=='open' else 'wine'); sign(desk,2.6,.5,-16.40,6,2.75,PI/2,back='deep' if e=='open' else 'wine')
            if e=='open':
                q=random.Random(8)
                for i in range(14): x,y,a=-9+q.random()*18,-14+q.random()*28,q.random()*3; y=y if math.hypot(x,y-1)>3.3 else y-5; c=('leather','shutter','red')[i%3]; box((.5,.2,.36),(x,y,.19),c,(0,0,a),cut=.03); box((.16,.03,.05),(x,y,.4),'dark',(0,0,a),cut=.005)
# ── the gate and the pit ──
def gatewall():
    for s in(-1,1):
        x=s*11.75; box((15.4,.6,4.2),(x,22,2.1),'stucco',cut=0,skip=('z-','z+')); box((15.5,.85,.25),(x,22,4.3),'stone',cut=.04); box((15.5,.5,.08),(x,21.78,4.5),'tiles',(.3,0,0),cut=0); box((15.5,.5,.08),(x,22.22,4.5),'tiles',(-.3,0,0),cut=0); box((1.2,1.2,6),(s*3.8,22,3),'stucco',skip=('z-',)); box((1.5,1.5,.3),(s*3.8,22,6.1),'stone',cut=.04); [box((1.3,1.3,.3),(s*3.8,22,z),'stone',cut=.04) for z in(.15,3.9)]
        for f in(-1,1):
            for i in range(6): column(x-7.55+i*3.02,22+f*.45,4.1,.17,10)
            for i in range(5):
                X=x-6.04+i*3.02; box((2.0,.42,.42),(X,22+f*.55,.22),'stone',cut=.03,skip=('z-',)); flowers([(X+u_(-.85,.85),22+f*.55+u_(-.15,.15),.47+R.random()*.3) for _ in range(16)],i)
            for i in(0,2,4): X=x-6.04+i*3.02; arch(X,22+f*.32,1.0,1.1,2.2,(i+(f>0))%4,yaw=0 if f<0 else PI,rim=.06); 
            lamp((x-4.5,22+f*1.5,2.6),'#ffb868',46); lamp((x+1.5,22+f*1.5,2.6),'#ffb868',46)
        with part('lit'): ball(.42,(s*3.8,22,6.72),'warm',16)
        lathe([(.3,6.2),(.34,6.28),(.2,6.34),(.22,6.4)],(s*3.8,22,0),'gold',14); lamp((s*3.8,20.8,5.6),'#ffc888',70); lamp((s*3.8,23.2,5.6),'#ffc888',70)
    box((8.6,.9,.7),(0,22,5.4),'stone',cut=.03); sign('HIGH ROLLER PIT\nLEAVE YOUR FUTURE AT THE DOOR',6.4,1.2,0,21.55,6.4); box((6.6,.3,1.3),(0,21.8,6.4),'clay')
    with part('gate'):
        for i in range(-10,11): tube([(i*.29,22,0),(i*.29,22,4.9)],.022,'gold',n=5); lathe([(.022,4.9),(.05,4.95),(0,5.06)],(i*.29,22,0),'gold',5,cap=False)
        for z in(.35,2.5,4.6): box((6.2,.05,.07),(0,22,z),'gold')
        ring(.62,.03,(0,22,2.5),'gold',3) if False else tube([(.8*math.cos(a/24*TAU),21.96,2.5+.8*math.sin(a/24*TAU)) for a in range(24)],.035,'gold',True,5); letters('9',1.0,(0,21.95,2.5),'gold',depth=.03,res=3)
def chips(x,y,n,c,size=2.2):
    for i in range(n):
        dx,dy=.07*math.sin(i*2.3),.07*math.cos(i*1.7); r=size/2; cc,ss=('cream',c) if i%2 else (c,'cream')
        with at(x+dx,y+dy,.16+i*.32,i*.37):
            top=i==n-1; k=24; lathe([(r-.05,-.15),(r,-.11),(r,.11),(r-.05,.15)]+([(r*.8,.15),(r*.78,.125),(r*.5,.125),(r*.48,.15),(0,.15)] if top else []),(0,0,0),cc,k,cap=False)
            if not top: lathe([(r-.05,.15),(r-.14,.15)],(0,0,0),cc,k,cap=False)
            for j in range(6):
                a0=j*PI/3; A=[a0-.15+.1*e for e in range(4)]; C=lambda a,q,z:(q*math.cos(a),q*math.sin(a),z); nn=lambda a:(math.cos(a),math.sin(a),0)
                for a,b in zip(A[:-1],A[1:]):
                    emit([C(a,r+.006,-.115),C(b,r+.006,-.115),C(b,r+.006,.115),C(a,r+.006,.115)],[nn(a),nn(b),nn(b),nn(a)],ss); emit([C(a,r+.006,.115),C(b,r+.006,.115),C(b,r-.05,.156),C(a,r-.05,.156)],[(nn(a)[0],nn(a)[1],1)]*4,ss); top and emit([C(a,r-.05,.156),C(b,r-.05,.156),C(b,r*.81,.156),C(a,r*.81,.156)],[(0,0,1)]*4,ss)
            top and ring(r*.49,.02,(0,0,.15),'gold',24,5)
def pit():
    for a in((-6,32.6,3,'chipred',2.6),(6.4,34.2,3,'chipblue',2.6),(-11.8,28.4,7,'chipblue'),(12.4,28.6,6,'chipgreen'),(12.8,38.6,7,'chipred'),(5,27.6,3,'chipgreen',2.4),(8.3,46.5,10,'chipgreen',2.9),(-7.9,46.5,9,'chipred',2.7)): chips(*a)
    with at(11.4,45,0,-.2): chips(0,0,12,'chipgold',2.4); chips(2.3,-.8,8,'chipviolet',2)
    for x,y,r in((-12.6,38,.4),(-5,40,-.35)):
        with at(x,y,0,-r): box((3.2,.46,1.05),(0,0,.53),'paper',cut=.05,skip=('z-',)); pic('card',3.1,.95,(0,-.235,.53)); pic('card',3.1,.95,(0,.235,.53),PI)
    # The House lives in the back wall: a face in falling water. The water itself is drawn by the game
    box((13,1,8.6),(0,47.2,4.3),'stucco',skip=('z-',)); box((12.9,1.4,.5),(0,46.9,8.5),'stone',cut=.05); box((13.3,1.7,.1),(0,46.9,8.85),'tiles',cut=0); box((10.9,.1,6.6),(0,46.66,4.6),'black',cut=0); [column(s*5.85,46.45,7.9,.34,18) for s in(-1,1)]; [box((.5,.5,8.2),(s*5.6,46.7,4.1),'stone') for s in(-1,1)]; box((11.4,.5,.4),(0,46.6,7.95),'stone')
    box((11.2,.22,.55),(0,45.55,.27),'stone',cut=.04,skip=('z-',)); [box((.22,1.0,.55),(s*5.5,46.1,.27),'stone',cut=.04,skip=('z-',)) for s in(-1,1)]; box((11.0,1.0,.04),(0,46.1,.06),'deep',cut=0); sign('THE HOUSE',4.4,.8,0,46.1,8.52); lamp((0,45.6,1.4),'#70a8ff',60)
    for x,z in((-2,5.4),(2,5.4),(0,3.1)): lamp((x,45.3,z),'#ffbf60',130)
    with at(-11,45.4):
        box((.4,.4,2.1),(0,.3,1.05),'stone'); box((3.2,1.2,.3),(0,.2,.15),'wine',skip=('z-',)); cyl(2.6,.16,(0,-.2,4.5),'gold',(PI/2,0,0),56,cut=.03); tube([(2.55*math.cos(i/48*TAU),-.33,4.5+2.55*math.sin(i/48*TAU)) for i in range(48)],.05,'gold',True,5); cyl(.24,.2,(0,-.42,4.5),'gold',(PI/2,0,0),20); box((.22,.1,.5),(0,-.45,7.05),'red'); bulbs([(2.55*math.cos(i/32*TAU),-.39,4.5+2.55*math.sin(i/32*TAU)) for i in range(32)],.055); sign('HOUSE RULES',2.6,.5,0,-.2,7.95); lamp((0,-2.4,5),'#ffd090',110)
    ring(11.65,.05,(0,34,.03),'gold',96,5); ring(4.0,.03,(0,34,.03),'gold',64,5); ring(9.15,.02,(0,34,.03),'gold',80,4)
    for a in range(24): an=a/24*TAU; box((7.6,.03,.02),(7.85*math.cos(an),34+7.85*math.sin(an),.03),'gold',(0,0,an),cut=0,skip=('z-',))
    for a in range(24): an=(a+.5)/24*TAU; 
    for i in range(23): # jets along the edge: the game makes them leap
        a=PI*(.04+.92*i/22); x,y=14.2*math.cos(a),33+12.2*math.sin(a)
        if abs(x)<6.3 or -13.7<x<-8 or 7<x<15 and y>42 or math.dist((x,y),(12.8,38.6))<1.7: continue
        cyl(.1,.06,(x,y,.04),'gold',n=12); JETS.append((round(x,2),round(y,2))); lamp((x,y,.9),('#ffc890','#ffa0b8','#a8c8ff')[i%3],60)
    for a in range(6): an=a/6*TAU+.5; lamp((13.5*math.cos(an),34+11*math.sin(an),5.5),'#ffca88',680)
JETS=[]
def numbers():
    """Every number on the wheel is 9. In gold, set into the floor."""
    import bpy
    for a in range(24):
        an=(a+.5)/24*TAU
        with at(10.35*math.cos(an),34+10.35*math.sin(an),.024,an-PI/2):
            with at(0,0,0,turn=(-PI/2,0,0)): letters('0' if a==0 else '9',1.15,(0,0,0),'gold',depth=.002,res=5)
# ── floors: these get a picture of light of their own ──
REGIONS=dict(hall=(-17.2,-16,34.4,38),way=(-20,-34,40,18),pit=(-20,22,40,28))  # x, y, width, depth
def floors():
    with part('floor'):
        x,y,w,d=REGIONS['hall']; grid((x,y,.012),(w,0,0),(0,d,0),'mosaic',9)
        x,y,w,d=REGIONS['way']; grid((x,y,.008),(w,0,0),(0,d,0),'pave',9); x,y,w,d=REGIONS['pit']; grid((x,y,.008),(w,0,0),(0,d,0),'deep',9)
        for a in range(24):
            for r0,r1 in((4,7.8),(7.8,11.6)):
                for e in range(3): A,B=(a+e/3)/24*TAU,(a+(e+1)/3)/24*TAU; face([(r0*math.cos(A),34+r0*math.sin(A),.02),(r1*math.cos(A),34+r1*math.sin(A),.02),(r1*math.cos(B),34+r1*math.sin(B),.02),(r0*math.cos(B),34+r0*math.sin(B),.02)],'felt' if a==0 else 'blood' if a%2 else 'deep')
        for a in range(48): A,B=a/48*TAU,(a+1)/48*TAU; face([(0,34,.02),(4*math.cos(A),34+4*math.sin(A),.02),(4*math.cos(B),34+4*math.sin(B),.02)],'wine')
    with part('carpet'): grid((-2.1,-30.85,.045),(4.2,0,0),(0,14.5,0),'velvet',9)
def die():
    with part('die'):
        box((.95,.95,.95),(0,0,0),'cream',cut=.1)
        for k in range(4):
            with at(0,0,0,k*PI/2): pic(f'die{(0,1,5,4)[k]}',.72,.72,(0,-.4765,0))
        with at(0,0,0,turn=(PI/2,0,0)): pic('die3',.72,.72,(0,-.4765,0))
        with at(0,0,0,turn=(-PI/2,0,0)): pic('die2',.72,.72,(0,-.4765,0))
def build():
    with part('way'): front(); way()
    for s in(-1,1): arcade(s)
    inside()
    with part('pit'): gatewall(); pit(); numbers()
    endings(); floors(); die()
if __name__=='__main__':
    import time; t=time.time(); build(); print(round(time.time()-t,1),'s',{k:sum(s-2 for s in p.size) for k,p in PARTS.items()},sum(sum(s-2 for s in p.size) for p in PARTS.values()),len(LAMPS),JETS)
