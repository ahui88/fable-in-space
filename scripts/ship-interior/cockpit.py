import sys; from geo import *
ST=int(sys.argv[1]) if len(sys.argv)>1 and sys.argv[1].isdigit() else 3
import random; RN=random.Random(3)
W,D,FL,DK,ME,RU,LE='wall','dark','floor','desk','metal','rubber','leather'
LW=lambda dead=False:'dead' if (dead and ST==1) else 'lwarm'
LC=lambda dead=False:'dead' if (dead and ST==1) else 'lcool'
Y0,Y1=.98,2.72
def dw(y): t=(y-Y0)/(Y1-Y0); return .20+.50*t+.10*t*t          # the glass leans in, more and more
# ── wall below the windows, sill, header, ceiling: all along the curve ──
sweep(fillet([(.80,-.02),(.80,.035),(.66,.05),(.62,.10),(.52,.16)],.02),D)
sweep(fillet([(.52,.16),(.40,.42),(.42,.66),(.66,.80),(.70,.86),(.66,.905)],[0,.10,.10,.05,.025,0]),W)
sweep(fillet([(.66,.905),(.34,.965),(.24,.955),(dw(Y0)-.02,Y0)],[0,.02,.02,0]),D)
sweep([(.735,.012),(.70,.012)],LW(),s0=.8,s1=L-.8,n=110)
sweep(fillet([(dw(Y1)-.02,Y1),(.86,2.735),(.96,2.70),(1.02,2.74),(1.02,2.80),(1.10,2.86)],[0,.02,.03,.03,.02,0]),D)
sweep(fillet([(1.10,2.86),(1.18,2.98),(1.44,3.12),(1.62,3.20)],[0,.08,.10,0]),W)
sweep([(1.045,2.792),(1.085,2.832)],LC(),s0=1.2,s1=L-1.2,n=110)
Rr=lambda s:np.linalg.norm(C-P(s))
sweep(fillet([(.30,3.22),(.36,3.30),(.44,3.34)],.03),D,f=True); sweep(fillet([(.44,3.34),(.46,3.40),(.545,3.40),(.56,3.34)],.015),D,f=True); sweep([(.475,3.392),(.535,3.392)],LW(True),f=True,s0=1.0,s1=L*.46,n=70); sweep([(.475,3.392),(.535,3.392)],LW(),f=True,s0=L*.54,s1=L-1.0,n=70)
sweep(fillet([(.56,3.34),(.60,3.36),(.72,3.40)],.03),W,f=True)
for f,y,r,m in((.345,3.17,.055,ME),(.385,3.19,.032,D),(.41,3.20,.032,ME),(.60,3.27,.045,ME),(.63,3.29,.028,D)):
    tube([ptf(s,f,y) for s in np.linspace(.2,L-.2,120)],r,m,k=12)
    for s in np.linspace(.9,L-.9,9): p=np.array(ptf(s,f,y)); q=np.array(ptf(s+.05,f,y)); tube([p,(p+q)/2,q],r*1.32,D,k=12)
# Hub over the pit
cx,cy=0,2.62
def ell(k,y,a0=0,a1=2*pi,n=80,ax=1.62,az=1.05): return [(cx+ax*k*cos(a),cy+az*k*sin(a),y) for a in np.linspace(a0,a1,n)]
hp=fillet([(1.18,3.42),(1.16,3.26),(1.08,3.16),(.94,3.14),(.90,3.20),(.86,3.30),(.40,3.34),(.36,3.28),(.0,3.28)],[0,.03,.04,.04,.02,.04,.03,.03,0]); lh=plen(hp)
M.grid([[(cx+1.62*k*cos(a),cy+1.05*k*sin(a),y) for a in np.linspace(0,2*pi,97)] for k,y in hp],[[(a*4,t*.5) for a in np.linspace(0,1,97)] for t in lh],D,to=lambda c:np.array([0,0,-1.])+0*c)
M.grid([ell(k,3.128) for k in(.985,1.035)],[[(0,0)]*80]*2,LC(),to=lambda c:np.array([0,0,-1.])+0*c)
M.grid([ell(k,3.31) for k in(.50,.74)],[[(0,0)]*80]*2,LW(),to=lambda c:np.array([0,0,-1.])+0*c)
# ── Windows ──
edges=list(np.array([.62,.62+(L-1.24)*.19,.62+(L-1.24)*.375,.62+(L-1.24)*.625,.62+(L-1.24)*.81,L-.62])); sill=(Y0+Y1)/2
for i in range(5):
    a,b=edges[i],edges[i+1]; m=(a+b)/2; w,h=b-a,Y1-Y0
    surf=lambda x,y,e,m=m:pt(m+x,dw(sill+y)+e,sill+y)
    rings(surf,w,h,.30,[(0,0),(.17,0),(.18,.022),(.235,.022),(.25,-.005),(.262,-.12),(.30,-.16)],W,square=True); rings(surf,w,h,.30,[(.30,-.16),(.305,-.10),(.325,-.10),(.33,-.17)],RU)
    n=int(w/.2); 
    for sx in np.linspace(-w/2+.42,w/2-.42,n):
        for sy in(-1,1): q=np.array(surf(sx,sy*(h/2-.085),.003)); r=np.array(surf(sx,sy*(h/2-.085),.017)); tube([q,r],.013,ME,k=6)
    iw,ih=w-.66,h-.66; g=[[surf(x,y,-.135) for y in np.linspace(-ih/2-.02,ih/2+.02,8)] for x in np.linspace(-iw/2-.02,iw/2+.02,24)]; M.grid(g,[[(x,y) for y in np.linspace(0,1,8)] for x in np.linspace(0,1,24)],'glass')
# ── Ribs: up the wall, over the head, into the hub ──
def rib(s,w=.17,out=.105,taper=.42,light=False):
    base=smooth([(.60,.02),(.50,.30),(.50,.62),(.62,.88),(.42,1.02),(dw(1.5)+.02,1.5),(dw(2.2)+.02,2.2),(dw(2.7)+.04,2.72),(1.06,2.98),(1.50,3.16),(Rr(s)*.44,3.24),(Rr(s)*.62,3.25)],80); T=np.gradient(base,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; N=np.stack([T[:,1],-T[:,0]],1)
    sec=fillet([(-1,-.6),(-1,.10),(-.62,1),(-.24,1),(-.17,.55),(.17,.55),(.24,1),(.62,1),(1,.10),(1,-.6)],[0,.25,.22,.06,.05,.05,.06,.22,.25,0],4); ls=plen(sec*np.array([w,out])); p=P(s); q=C-p; q/=np.linalg.norm(q); t=np.array([-q[1],q[0]]); lp=plen(base); G=[]
    for (d,y),n,l in zip(base,N,lp):
        k=1-(1-taper)*min(1,max(0,(l-2.7)/2.4)); G.append([(*(p+q*(d+n[0]*o*out)+t*u*w*k),y+n[1]*o*out) for u,o in sec])
    M.grid(G,[[(l*.5,x*.5+s) for x in ls] for l in lp],W); mid=len(sec)//2
    if light: M.grid([[(*(p+q*(d+n[0]*.62*out)+t*u*w),y+n[1]*.62*out) for u in(-.10,.10)] for (d,y),n in list(zip(base,N))[22:52]],[[(0,0)]*2]*30,LC(),to=INWARD)
for i,e in enumerate(edges): rib(e,light=ST==3 or (ST==2 and i in(1,4)))
# ── Portal: the arch you come through ──
def arch(z,depth,off=0,mat=W,x=5.02,h=3.40,r=.95,inn=.42):
    cl=fillet([(-x,-.05),(-x+.10,1.2),(-x+.18,h),(x-.18,h),(x-.10,1.2),(x,-.05)],[0,2,r,r,2,0],10); T=np.gradient(cl,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; N=np.stack([T[:,1],-T[:,0]],1); lc=plen(cl)
    sec=fillet([(-depth/2,-.4),(-depth/2,.16),(-depth/2+.12,inn),(-.07,inn),(-.05,inn-.06),(.05,inn-.06),(.07,inn),(depth/2-.12,inn),(depth/2,.16),(depth/2,-.4)],[0,.04,.05,.015,.015,.015,.015,.05,.04,0],3); ls=plen(sec); M.grid([[(c[0]+n[0]*(o+off),z+u,c[1]+n[1]*(o+off)) for u,o in sec] for c,n in zip(cl,N)],[[(l*.5,q*.5) for q in ls] for l in lc],mat,to=lambda c:np.stack([-c[...,0],0*c[...,0],1.6-c[...,2]],-1))
    M.grid([[(c[0]+n[0]*(inn-.052+off),z+u,c[1]+n[1]*(inn-.052+off)) for u in(-.042,.042)] for c,n in zip(cl,N)],[[(0,0)]*2]*len(cl),LW(),to=lambda c:np.stack([-c[...,0],0*c[...,0],1.6-c[...,2]],-1))
arch(-.28,.62)
box((10.6,5.2,.06),(0,2.0,3.47),D,.01)
for a,b in((0,.80),(L-.80,L)): sweep([(dw(y)+.03,y) for y in np.linspace(Y0-.08,Y1+.08,12)],W,s0=a,s1=b,n=10)
# Beams from the arch to the hub, and panels between them
for x0,x1 in((-3.4,-1.35),(-1.15,-.62),(1.15,.62),(3.4,1.35)):
    c=smooth([(x0,-.05,3.36),(x0*.92,.6,3.30),(x1*1.1,1.45,3.25),(x1,1.95,3.24)],24); sec=fillet([(-.11,.10),(-.11,-.03),(-.06,-.075),(.06,-.075),(.11,-.03),(.11,.10)],[0,.03,.03,.03,.03,0],3); M.grid([[(p[0]+u,p[1],p[2]+o) for u,o in sec] for p in c],[[(i*.06,j*.02) for j in range(len(sec))] for i in range(24)],W)
for x in(-2.3,2.3): box((1.5,1.3,.05),(x,.95,3.41),W,.02); [box((1.5-.3,.02,.03),(x,.5+.12*i,3.375),D,.006) for i in range(8)]
for x,r in((-.28,.05),(-.12,.032),(.10,.04),(.24,.03)): tube([(x,z,3.30) for z in np.linspace(-.2,1.7,20)],r,ME if r>.035 else D,k=12)
# ── Floor and pit ──
px,pz0,pz1,pr,pd=2.25,1.42,4.02,.55,.50; pc=np.array([0,(pz0+pz1)/2]); pw,ph=2*px,pz1-pz0
R=rrect(pw,ph,pr,10); RF=np.stack([np.interp(np.linspace(0,1,700),np.linspace(0,1,len(R)),R[:,k]) for k in(0,1)],1); ang=np.arctan2(RF[:,1],RF[:,0]); 
def hit(a):
    d=np.array([cos(a),sin(a)]); ss=np.linspace(0,L,900); Q=np.array([pt(s,.66,0)[:2] for s in ss])-pc; Q=np.vstack([Q,[Q[0][0],-.62-pc[1]]][:1]+[[Q[-1][0],-.62-pc[1]]]+[[Q[0][0],-.62-pc[1]]]+[Q[0]]); 
    best=0; a1,b1=Q[:-1],Q[1:]; e=b1-a1; den=d[0]*e[:,1]-d[1]*e[:,0]; den=np.where(abs(den)<1e-9,1e-9,den); t=(a1[:,0]*e[:,1]-a1[:,1]*e[:,0])/den; u=(a1[:,0]*d[1]-a1[:,1]*d[0])/den; ok=(t>0)&(u>=-1e-6)&(u<=1+1e-6); return t[ok].max()*d
OUTR=np.array([hit(a) for a in ang]); up=lambda c:np.array([0,0,1.])+0*c
inner=RF*((np.array([pw,ph])+.30)/np.array([pw,ph])); G=[[(*(pc+i+(o-i)*k),0) for i,o in zip(inner,OUTR)] for k in np.linspace(0,1,8)]; M.grid(G,[[(v[0]*.5,v[1]*.5) for v in r] for r in G],FL,to=up)
lip=fillet([(.18,0),(.165,.045),(.03,.05),(0,.03),(0,-.07),(-.05,-.09),(-.05,-.14),(0,-.16),(.02,-pd+.08),(-.06,-pd)],[0,.02,.02,.02,.02,.015,.015,.02,.05,0],3); ll=plen(lip); al=plen(R)
M.grid([[(*(pc+p*(1+np.array([o/(pw/2),o/(ph/2)]))),y) for p in R] for o,y in lip],[[(s*.5,t*.5) for s in al] for t in ll],D,to=lambda c:np.stack([-c[...,0],pc[1]-c[...,1],0*c[...,0]+.6],-1))
M.grid([[(*(pc+p*(1+np.array([-.047/(pw/2),-.047/(ph/2)]))),y) for p in R] for y in(-.10,-.13)],[[(0,0)]*len(R)]*2,LW(),to=lambda c:np.stack([-c[...,0],pc[1]-c[...,1],0*c[...,0]],-1))
G=[[(*(pc+p*k*.975),-pd) for p in R] for k in(0,.33,.66,1)]; M.grid(G,[[(v[0]*.5+.25,v[1]*.5+.25) for v in r] for r in G],FL,to=up)
for i in range(2): box((1.5,.34,.18),(0,pz0+.16+i*.0+(.30-.30*i),-pd+.09+.17*i-.0),FL,.02); box((1.3,.012,.022),(0,pz0+.16+(.30-.30*i)+.175,-pd+.14+.17*i),LW(),.004)
for sg in(-1,1): M.grid([[pt(s,q,.004) for q in(1.62,1.67)] for s in(np.linspace(.5,3.0,40) if sg<0 else np.linspace(L-3.0,L-.5,40))],[[(0,0)]*2]*40,LW(sg<0),to=up)
# ── Consoles ──
PROF=[(.10,0),(.60,0),(.66,.16),(.80,1.00),(.735,1.17),(.62,1.185),(.335,.835),(-.20,.715),(-.255,.665),(-.20,.625),(.04,.565)]
def console(pos,t0,t1,cells,keys,n=40,k=1):
    """pos(t, u, y): t meters along, u away from the seat."""
    sec=fillet(PROF,[.03,.05,.12,.06,.05,.05,.07,.035,.03,.03,.06],4,closed=True); sec=np.vstack([sec,sec[:1]]); cen=sec[:-1].mean(0); ls=plen(sec); w=t1-t0
    def ring(t,i): q=sec-cen; ln=np.linalg.norm(q,axis=1)[:,None]; q=q*np.maximum(0,(ln-i)/ln)+cen; return [pos(t,u,y) for u,y in q]
    ts=[(t0+.045,.4),(t0+.0,.05),(t0+.004,.028),(t0+.014,.010),(t0+.032,0)]; ts=[(t0,.05),(t0+.005,.026),(t0+.016,.009),(t0+.036,0)]+[(t,0) for t in np.linspace(t0+.036,t1-.036,n)[1:-1]]+[(t1-.036,0),(t1-.016,.009),(t1-.005,.026),(t1,.05)]
    G=[ring(t,i) for t,i in ts]; ctr=np.array(G)[:,:-1].mean(1,keepdims=True)[:-1]; ctr=np.array([[pos(t,*cen)] for t,_ in ts])[:-1]; M.grid(G,[[(t*.7,q*.7) for q in ls] for t,_ in ts],DK,to=lambda c:c-ctr)
    for e in(0,-1): R_=G[e][:-1]; n_=len(R_); M.add(R_,[tuple(range(n_))] if e else [tuple(range(n_))[::-1]],[(t*.7,q*.7) for t,q in sec[:-1]],DK)
    def face(a,b,lift):
        a,b=np.array(a,float),np.array(b,float); d=(b-a)/np.linalg.norm(b-a); nn=np.array([-d[1],d[0]]); mid=(a+b)/2; return lambda x,y,e,x0=0:pos(x0+x,*(mid+d*y+nn*(e+lift)))
    sf=face((.355,.86),(.615,1.18),.0); nl=(w-.16)/len(cells)
    for i,c in enumerate(cells):
        x0=t0+.08+(i+.5)*nl; su=lambda x,y,e,x0=x0:sf(x,y,e,x0); rings(su,nl-.03,.40,.035,[(0,-.004),(.002,.018),(.012,.022),(.026,.020),(.034,.006)],RU,fill=None); screen(su,nl-.095,.335,.009,c)
    df=face((-.19,.722),(.33,.838),0); kl=(w-.20)/len(keys)
    for i,c in enumerate(keys):
        x0=t0+.10+(i+.5)*kl; su=lambda x,y,e,x0=x0:df(x,y,e,x0); rings(su,kl-.03,.43,.03,[(0,-.003),(.002,.008),(.012,.010),(.020,.003)],RU); screen(su,kl-.07,.39,.005,c)
        if c!='board':
            for j in range(4): q=np.array(su(-kl*.28+j*.055,-.12,.004)); r=np.array(su(-kl*.28+j*.055,-.12+(j%2)*.02-.01,.045)); tube([q,(q+r)/2,r],[.006,.005,.009],ME,k=8)
    q=lambda x,y,e:df(x,y,e,(t0+t1)/2-.02)
    for o in(-.035,.035): a=[np.array(q(o,.02,z)) for z in(0,.06,.12)]; a[1]+=[0,0,.004]; tube(a,.009,ME,k=10); pad((.05,.05,.035),tuple(np.array(q(o,.02,.135))),RU if o<0 else 'accent',.5,n=10)
    lit=[[pos(t,-.02,.588) for t in np.linspace(t0+.1,t1-.1,n)],[pos(t,.01,.578) for t in np.linspace(t0+.1,t1-.1,n)]]; M.grid(lit,[[(0,0)]*n]*2,LC(True),to=lambda c:np.array([0,0,-1.])+0*c)
RAD=3.1; yc=2.95-RAD+.42
def dash(t,u,y): a=t/RAD; r=RAD+u; return (r*sin(a),yc+r*cos(a),y-pd)
console(dash,-1.98,-.05,['planet','bars','warn' if ST==1 else 'dials'],['keysA','keysB']); console(dash,.05,1.98,['radar','dead' if ST==1 else 'ship','waves'],['keysC','keysA'])
def side(s0,sg): return lambda t,u,y:pt(s0+t,1.42-u,y)
console(side(0,1),2.95,4.85,['log','lost' if ST==1 else 'strip'],['board','keysB'],n=50); console(side(0,1),L-4.95,L-2.9,['map','amber' if ST==1 else 'waves','strip'],['keysB','board'],n=50)
for i,c in enumerate(['strip','waves','dead' if ST==1 else 'map','bars']):
    s=L/2+(-1.5+i)*.78; su=lambda x,y,e,s=s:pt(s+x,.50+y*.92-e*.35+.02,.93+.022-y*.18+e+.02); rings(su,.62,.30,.035,[(0,-.02),(.003,.014),(.013,.018),(.024,.006)],RU); screen(su,.555,.245,.008,c)
# Overhead: three curved screens on one arm
R0=2.05; oc=np.array([0,1.55])
def over(x,y,e,a0=0): a=a0+x/R0; t=-.30; r=R0-y*sin(-t)*1.0-e; return (oc[0]+r*sin(a),oc[1]+r*cos(a)*.98,2.82+y*cos(t)+e*sin(t))
for a0,c in((-.50,'lost' if ST==1 else 'radar'),(0,'map'),(.50,'ship')):
    su=lambda x,y,e,a0=a0:over(x,y,e,a0); rings(su,.96,.58,.05,[(.0,-.07),(-.004,-.05),(.0,.0),(.010,.012),(.030,.012),(.038,.0)],RU); screen(su,.89,.51,.003,c,n=14); bk=lambda x,y,e,a0=a0:over(x,y,-.07-e,a0); M.grid([[bk(x,y,0) for y in np.linspace(-.29,.29,4)] for x in np.linspace(-.48,.48,10)],[[(x*.055+a0*.7,y*.1) for y in range(4)] for x in range(10)],D,to=lambda c:np.array([0,-1,0.])+0*c)
    tube([over(0,.2,-.09,a0),over(0,.33,-.13,a0),np.array(over(0,.33,-.13,a0))+[0,0,.16],np.array(over(0,.33,-.13,a0))*[.9,.94,0]+[0,0,3.24]],.03,ME)
tube([np.array(over(x,.36,-.14)) for x in np.linspace(-1.45,1.45,40)],.026,ME,k=12)
# ── Chairs ──
def chair(x,z,y,yaw,cloth=LE):
    f0=frame((x,z,y),yaw); bend=lambda p:p+np.array([0,-.10*(p[2]-.45)**2-.13*(p[2]-.45),0])+np.array([0,.35*p[0]**2,0]) if p[2]>.5 else p
    lathe([(0,0),(.33,0),(.33,.035),(.12,.075),(.075,.11),(.06,.30),(.14,.345),(.14,.36),(0,.36)],(0,0,0),D,r=.02) if False else None
    n0=len(M.v); lathe([(0,.0),(.33,0),(.32,.04),(.13,.075),(.07,.12),(.055,.29),(.15,.33),(.15,.36),(0,.36)],(0,0,0),D,r=.02); M.v[-1]=f0(M.v[-1])
    pad((.50,.52,.13),(0,.03,.43),cloth,.38,f0); [pad((.12,.50,.17),(q*.26,.03,.445),cloth,.45,f0) for q in(-1,1)]
    for h,hh in((.62,.22),(.85,.22),(1.07,.20)): pad((.42,.12,hh),(0,-.24,h),cloth,.42,f0,bend)
    for q in(-1,1): pad((.11,.19,.70),(q*.245,-.20,.82),cloth,.5,f0,bend)
    pad((.32,.12,.19),(0,-.25,1.29),cloth,.45,f0,bend); pad((.60,.10,.98),(0,-.315,.86),D,.28,f0,bend,n=24); pad((.40,.08,.55),(0,-.37,.86),ME,.25,f0,bend)
    for q in(-1,1): tube([f0([q*.30,-.18,.40]),f0([q*.355,-.17,.46]),f0([q*.36,-.13,.62]),f0([q*.355,.0,.655])],.022,ME); pad((.095,.40,.05),(q*.355,.02,.675),RU,.4,f0); pad((.05,.09,.02),(q*.355,.16,.705),ME,.4,f0,n=8)
def nans(x,z,y,yaw):
    f0=frame((x,z,y),yaw)
    for a in(-.25,.25):
        for b in(-.22,.24): tube([f0([a,b,0]),f0([a*.92,b*.92,.2]),f0([a*.9,b*.9,.36])],[.018,.024,.03],'wood')
    pad((.64,.62,.24),(0,0,.40),'cloth',.42,f0); pad((.62,.22,.72),(0,-.28,.80),'cloth',.42,f0); [pad((.17,.60,.24),(q*.34,0,.60),'cloth',.5,f0) for q in(-1,1)]; pad((.38,.14,.36),(.04,-.14,.70),'cushion',.6,f0)
def dseat(t): a=t/RAD; r=RAD-.62; return r*sin(a),yc+r*cos(a),a
for i,t in enumerate((-1.02,1.02)):
    x,z,a=dseat(t); (nans if ST==1 and i else chair)(x,z,-pd,a)
p=pt(3.9,1.74,0); chair(p[0],p[1],0,-.95+.25); 
if ST>1: p=pt(L-3.9,1.74,0); chair(p[0],p[1],0,.95-.25)
# ── Rails ──
def rail(pts,post):
    for h,r in((1.0,.030),(.66,.016),(.34,.016)): c=fillet(pts,.45,10); tube([(x,z,h) for x,z in c],r,ME if h==1 else D,k=12)
    c=fillet(pts,.45,10); l=plen(c)
    for q in np.linspace(.04,l[-1]-.04,post): x,z=np.interp(q,l,c[:,0]),np.interp(q,l,c[:,1]); tube([(x,z,.0),(x,z,.5),(x,z,.985)],[.026,.022,.024],D,k=12); lathe([(0,.045),(.055,.045),(.05,.07),(0,.07)],(x,z,0),ME,n=16,r=.006)
for q in(-1,1): rail([(q*.86,pz0-.09),(q*(px+.09),pz0-.09),(q*(px+.09),pz1-.55)],6)
# Table
lathe([(0,0),(.46,0),(.44,.05),(.22,.11),(.17,.30),(.20,.55),(.42,.74),(.66,.80),(.70,.83),(.70,.885),(.665,.90),(.60,.90),(.59,.885),(0,.885)],(0,-1.25,0),DK,n=48,r=.025); M.grid([[(.575*k*cos(a),-1.25+.575*k*sin(a),.89) for a in np.linspace(0,2*pi,49)] for k in(0,1)],[[(.25+.125+.125*k*cos(a)*.98,5/6+1/12+1/12*k*sin(a)*.98) for a in np.linspace(0,2*pi,49)] for k in(0,1)],'screen',to=up)
M.grid([[(.705*cos(a),-1.25+.705*sin(a),y) for a in np.linspace(0,2*pi,49)] for y in(.845,.868)],[[(0,0)]*49]*2,LC(),to=lambda c:c-np.array([0,-1.25,.85]))
# ── What time did to it ──
if ST==1:
    for a,b,sg,r,m in(((-3.0,1.2,3.3),(-.9,1.9,3.2),.55,.017,RU),((-2.9,1.3,3.3),(-.7,2.4,3.2),.34,.012,'accent'),((1.6,3.4,3.2),(3.3,2.3,3.2),.5,.017,RU),((1.4,1.0,3.3),(2.3,1.9,3.25),.75,.012,'wire'),((-1.0,3.45,2.95),(-2.5,3.4,3.1),.25,.014,RU)):
        a,b=np.array(a),np.array(b); tube([a+(b-a)*t-np.array([0,0,sg*sin(pi*t)*(.8+.2*t)]) for t in np.linspace(0,1,40)],r,m,k=8)
    for s,d,y,w,ro in((3.05,.40,.55,.55,.35),(3.05,.40,.55,.55,-.5),(L/2+.4,.42,.60,.7,.1),(L-3.2,.40,.5,.6,-.3)): 
        G=[[pt(s+x*cos(ro)-q*sin(ro),.425+.012+abs(y+x*sin(ro)+q*cos(ro)-.52)*.12,y+x*sin(ro)+q*cos(ro)) for q in(-.035,.035)] for x in np.linspace(-w/2,w/2,12)]; M.grid(G,[[(0,0),(0,1)]]*12,'tape')
    for t,v,ro in((-1.62,.12,.1),(-1.50,.02,-.2),(1.25,.10,.15)): 
        su=lambda x,y,e,t=t:dash(t+x*cos(ro)-y*sin(ro),.485+(y*cos(ro)+x*sin(ro)+v)*.63,1.02+(y*cos(ro)+x*sin(ro)+v)*.776+.045+e); M.grid([[su(x,y,(x+.045)*.12) for y in(-.045,.045)] for x in(-.045,0,.045)],[[(0,0)]*2]*3,'note')
    lathe([(0,0),(.12,0),(.165,.30),(.175,.30),(.17,.285),(.125,.02),(0,.02)],(4.0,1.35,0),ME,r=.008); M.grid([[(4.0+.15*k*cos(a),1.35+.15*k*sin(a),.2) for a in np.linspace(0,2*pi,25)] for k in(0,1)],[[(0,0)]*25]*2,'water',to=up)
x,_,z=0,0,0; q=dash(-.5,-.02,.76); lathe([(0,0),(.038,0),(.043,.10),(.038,.10),(.034,.012),(0,.012)],q,'accent' if ST==1 else 'mug',n=24,r=.005)
