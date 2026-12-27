# SHAPES for the ship's inside: one curve that everything follows, and tools that push outlines along it.
# Space: x to the right, z forward (Blender's y), height (Blender's z). Meters. The cockpit's arch is at z = 0, its floor at height 0.
import numpy as np, math
from math import pi,sin,cos
class Mesh:
    def __init__(s): s.v=[];s.f=[];s.uv=[];s.m=[];s.n=0
    def add(s,V,F,UV,mat):
        V=np.asarray(V,float).reshape(-1,3); s.v.append(V); s.uv.append(np.asarray(UV,float).reshape(-1,2)); o=s.n
        for f in F: s.f.append(tuple(int(i)+o for i in f)); s.m.append(mat)
        s.n+=len(V)
    def grid(s,G,UV,mat,flip=False,wrap=False,to=None):
        """to(centers) -> where faces should look. Decided once for the whole grid."""
        G=np.asarray(G,float); a,b=G.shape[:2]; F=[]
        c=(G[:-1,:-1]+G[1:,1:])/2; nn=np.cross(G[:-1,1:]-G[1:,:-1],G[1:,1:]-G[:-1,:-1]); w=(to or INWARD)(c); flip=float((nn*w).sum())<0
        for i in range(a-1):
            for j in range(b-1):
                q=(i*b+j,i*b+j+1,(i+1)*b+j+1,(i+1)*b+j); F.append(q[::-1] if flip else q)
        s.add(G,F,UV,mat)
INWARD=lambda c:np.array([0,2.6,1.75])-c
def OUT(ref): return lambda c:c-ref
M=Mesh()
def fillet(P,r,seg=4,closed=False):
    P=[np.array(p,float) for p in P]; n=len(P); out=[]; rr=r if isinstance(r,(list,tuple)) else [r]*n
    for i,p in enumerate(P):
        if not closed and i in(0,n-1): out.append(p); continue
        a,b=P[i-1],P[(i+1)%n]; u,v=a-p,b-p; lu,lv=np.linalg.norm(u),np.linalg.norm(v); q=min(rr[i],lu*.48,lv*.48)
        if q<1e-4: out.append(p); continue
        A,B=p+u/lu*q,p+v/lv*q
        for k in range(seg+1): t=k/seg; out.append((1-t)**2*A+2*t*(1-t)*p+t*t*B)
    return np.array(out)
def smooth(P,n):
    P=np.array(P,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); out=[]; m=len(P)-1
    for k in range(n):
        t=k/(n-1)*m; i=min(int(t),m-1); t-=i; a,b,c,d=Q[i:i+4]; out.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.array(out)
# ── One curve that everything follows ──
A,B,E0=5.15,5.65,.78; C=np.array([0,2.55])
th=np.linspace(0,pi,4001); X=-A*np.sign(np.cos(th))*np.abs(np.cos(th))**E0; Z=B*np.abs(np.sin(th))**E0
X=np.concatenate([[-A],X,[A]]); Z=np.concatenate([[-.5],Z,[-.5]]); S=np.concatenate([[0],np.cumsum(np.hypot(np.diff(X),np.diff(Z)))]); L=S[-1]
def P(s): return np.array([np.interp(s,S,X),np.interp(s,S,Z)])
def pt(s,d,y): p=P(s); q=C-p; q/=np.linalg.norm(q); p=p+q*d; return (p[0],p[1],y)
def ptf(s,f,y): p=P(s); p=p+(C-p)*f; return (p[0],p[1],y)
def plen(p): return np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(np.array(p),axis=0),axis=1))])
def sweep(prof,mat,s0=0,s1=None,n=130,f=False,uvk=.5,off=0):
    s1=L if s1 is None else s1; prof=np.array(prof); l=plen(prof); ss=np.linspace(s0,s1,n); fn=ptf if f else pt
    M.grid([[fn(s,*q) for q in prof] for s in ss],[[(s*uvk+off,t*uvk) for t in l] for s in ss],mat)
def tube(path,r,mat,k=10,uvk=1,caps=True):
    path=np.array(path,float); T=np.gradient(path,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-9; up=np.array([0,0,1.]) if abs(T[0][2])<.9 else np.array([1.,0,0]); G=[];U=[]; l=plen(path); a=np.cross(T[0],up); a/=np.linalg.norm(a)
    R=r if hasattr(r,'__len__') else [r]*len(path)
    for i,p in enumerate(path):
        a=a-T[i]*np.dot(a,T[i]); a/=np.linalg.norm(a); b=np.cross(T[i],a); G.append([p+R[i]*(a*cos(q)+b*sin(q)) for q in np.linspace(0,2*pi,k+1)]); U.append([(l[i]*uvk,q*r if not hasattr(r,'__len__') else q*.1) for q in np.linspace(0,1,k+1)*6])
    if caps: G=[[path[0]]*(k+1)]+G+[[path[-1]]*(k+1)]; U=[U[0]]+U+[U[-1]]
    ctr=np.array(G).mean(axis=1,keepdims=True)[:-1]; M.grid(G,U,mat,to=lambda c:c-(ctr+0))
def lathe(prof,at,mat,n=28,r=.012,uvk=1,sq=0):
    prof=fillet(prof,r,3); l=plen(prof); G=[[(at[0]+q*cos(a),at[1]+q*sin(a),at[2]+h) for a in np.linspace(0,-2*pi,n+1)] for q,h in prof]; M.grid(G,[[(a*max(.05,prof[:,0].max())*6.28*uvk,t*uvk) for a in np.linspace(0,1,n+1)] for t in l],mat,to=lambda c:np.stack([c[...,0]-at[0],c[...,1]-at[1],(c[...,2]-at[2]-prof[:,1].mean())*1.0],-1))
def frame(at,yaw=0,pitch=0,roll=0):
    cy,sy,cp,sp,cr,sr=cos(yaw),sin(yaw),cos(pitch),sin(pitch),cos(roll),sin(roll); Rz=np.array([[cy,sy,0],[-sy,cy,0],[0,0,1.]]); Rx=np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]]); Ry=np.array([[cr,0,sr],[0,1,0],[-sr,0,cr]]); Q=Rz@Rx@Ry; at=np.array(at,float); return lambda p:(np.asarray(p,float)@Q.T)+at
def pad(size,at,mat,e=.42,fr=None,bend=None,n=20,uvk=1):
    """A cushion: something between a box and an egg."""
    fr=fr or (lambda p:np.asarray(p)); sg=lambda x,k:np.sign(x)*np.abs(x)**k; G=[];U=[]
    for v in np.linspace(-pi/2,pi/2,n):
        row=[];ur=[]
        for u in np.linspace(-pi,pi,2*n+1):
            p=np.array([size[0]/2*sg(cos(v),e)*sg(cos(u),e),size[1]/2*sg(cos(v),e)*sg(sin(u),e),size[2]/2*sg(sin(v),e)]); p=p+np.array(at)
            if bend: p=bend(p)
            row.append(p); ur.append((u*.3*uvk*size[0],v*.3*uvk*size[2]+u*.05))
        G.append(fr(np.array(row))); U.append(ur)
    M.grid(G,U,mat,to=OUT(np.array(G).reshape(-1,3).mean(0)))
def box(size,at,mat,r=.012,fr=None,seg=3,uvk=.5):
    fr=fr or (lambda p:np.asarray(p)); h=np.array(size)/2; r=min(r,*(h*.95)); a=np.tan(np.linspace(-pi/4,pi/4,seg*2)); a=np.concatenate([a[:seg],[0,0],a[seg:]]) if seg==1 else np.concatenate([np.tan(np.linspace(-pi/4,0,seg+1)),np.tan(np.linspace(0,pi/4,seg+1))]); sg=np.concatenate([-np.ones(seg+1),np.ones(seg+1)])
    for ax in range(3):
        for s in (-1,1):
            u,v=(ax+1)%3,(ax+2)%3; G=[];U=[]
            for i in range(len(a)):
                R=[];Q=[]
                for j in range(len(a)):
                    d=np.zeros(3); d[ax]=s; d[u]=a[i]; d[v]=a[j]; d/=np.linalg.norm(d); k=np.zeros(3); k[ax]=s; k[u]=sg[i]; k[v]=sg[j]; p=k*(h-r)+r*d+np.array(at); R.append(p); w=p; Q.append(((w[0] if ax!=0 else w[1])*uvk,(w[2] if ax!=2 else w[1])*uvk))
                G.append(fr(np.array(R))); U.append(Q)
            M.grid(G,U,mat,to=OUT(fr(np.array([at],float))[0]))
def rrect(w,h,r,n=8):
    out=[]; r=min(r,w/2-1e-4,h/2-1e-4)
    for cx,cy,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,pi/2),(-w/2+r,-h/2+r,pi),(w/2-r,-h/2+r,1.5*pi)):
        for k in range(n+1): q=a+pi/2*k/n; out.append((cx+r*cos(q),cy+r*sin(q)))
    # more points on the long sides, so curved surfaces stay curved
    P=[]; m=len(out)
    for i in range(m):
        a,b=np.array(out[i]),np.array(out[(i+1)%m]); P.append(a); k=int(np.linalg.norm(b-a)/.12)
        for j in range(1,k+1): P.append(a+(b-a)*j/(k+1))
    P.append(P[0]); return np.array(P)
def rings(surf,w,h,r,steps,mat,fill=None,square=False,uvk=.5,flip=False):
    """Nested rounded rectangles on a surface. steps: (inset, raise). surf(x, y, e) -> point."""
    base=rrect(w,h,r); st=fillet(steps,.012,3) if len(steps)>2 else np.array(steps); G=[];U=[]; ll=plen(st)
    for (i,e) in st:
        R=base*np.array([(w-2*i)/w,(h-2*i)/h])
        if i<0 or (square and i==st[0][0]): t=np.minimum((w/2-i)/np.maximum(1e-9,np.abs(base[:,0])),(h/2-i)/np.maximum(1e-9,np.abs(base[:,1]))); R=base*t[:,None]
        G.append([surf(x,y,e) for x,y in R]); U.append([(x*uvk,y*uvk) for x,y in R])
    M.grid(G,U,mat,flip=not flip)
    if fill:
        i,e=st[-1]; W,H=w-2*i,h-2*i; n=max(2,int(W/.12)+1); M.grid([[surf(x,y,e) for y in np.linspace(-H/2,H/2,5)] for x in np.linspace(-W/2,W/2,n)],[[(x*uvk,y*uvk) for y in np.linspace(-H/2,H/2,5)] for x in np.linspace(-W/2,W/2,n)],fill,flip=flip)
CELL=dict(planet=0,map=1,bars=2,ship=3,radar=4,log=5,waves=6,dials=7,keysA=8,keysB=9,keysC=10,board=11,dead=12,lost=13,strip=14,amber=18,warn=19)
def screen(surf,w,h,e,cell,mat='screen',n=10,flip=False):
    i=CELL[cell]; u0,v1=(i%4)/4,1-(i//4)/6; q=.0015
    xs=np.linspace(-.5,.5,n); ys=np.linspace(-.5,.5,4); M.grid([[surf(x*w,y*h,e) for y in ys] for x in xs],[[(u0+q+(x+.5)*(.25-2*q),v1-q-(.5-y)*(1/6-2*q)) for y in ys] for x in xs],mat,flip=flip)
