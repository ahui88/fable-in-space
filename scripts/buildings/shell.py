# SHELL: walls, windows and small things that more than one building needs.
from kit import *
r=R.uniform
def siding(to,at,turn,length,top,holes,pitch=.19,mat='siding'):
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
                        q=(R.randrange(13)+.12)*.0765; w=WHERE[mat]; m=w['meters']; u0=r(0,3); dz=r(-.004,.004); dy=r(0,.006); lean=.022; n=max(1,int((x2-x)/.7)); P=part(to); gap=.0015
                        for i in range(n):
                            a,b=x+(x2-x-gap)*i/n,x+(x2-x-gap)*(i+1)/n; za,zb=min(z+hh,top(a)),min(z+hh,top(b)); v=q+.066
                            P.quad([T((a,-lean-dy,z+dz)),T((b,-lean-dy,z+dz)),T((b,-dy,zb+dz)),T((a,-dy,za+dz))],[(u0+a/m,q),(u0+b/m,q),(u0+b/m,v),(u0+a/m,v)],w['layer'])
                            P.quad([T((a,0,z+dz)),T((b,0,z+dz)),T((b,-lean-dy,z+dz)),T((a,-lean-dy,z+dz))],[(u0+a/m,q-.008),(u0+b/m,q-.008),(u0+b/m,q),(u0+a/m,q)],w['layer'])
                        P.quad([T((x2-gap,-lean-dy,z+dz)),T((x2-gap,0,z+dz)),T((x2-gap,-dy,za+dz))],[(u0,q),(u0+.01,q),(u0,v)],w['layer'])
                    x=x2
            z+=h; row+=1
def window(a,b,c,d,at,turn,n=3,m=2,sill=True,out='peel',inn='beam',TH=.18):
    """The opening from x=a to b, z=c to d. In its own space the wall faces -y and is TH thick."""
    with Frame(at,(0,0,turn)):
        cx,cz=(a+b)/2,(c+d)/2
        for s,x in((-1,a),(1,b)): board('out',(.13,.045,d-c+.26),(x+s*.06,-.045,cz),out,grain=2,seg=.7,shift=(r(0,1),r(0,1))); board('in',(.12,.03,d-c+.24),(x+s*.055,TH+.02,cz),inn,grain=2)
        board('out',(b-a+.34,.05,.15),(cx,-.05,d+.07),out,seg=.7); board('in',(b-a+.3,.035,.13),(cx,TH+.02,d+.06),inn)
        board('out',(b-a+.4,.17,.05),(cx,-.07,c-.025),out,seg=.7,turn=(.08,0,0)); board('in',(b-a+.3,.16,.04),(cx,TH+.06,c-.02),inn,seg=.8)
        for s,x in((-1,a),(1,b)): board('in',(.03,TH,d-c),(x-s*.0-s*.01,TH/2,cz),out,grain=2)
        board('in',(b-a,TH,.03),(cx,TH/2,d-.01),out); board('in',(b-a,TH,.03),(cx,TH/2,c+.005),out)
        for i in range(n+1): 
            x=a+.03+(b-a-.06)*i/n; board('out',(.05 if i in(0,n) else .028,.045,d-c),(x,.06,cz),out,grain=2,seg=.6)
        for j in range(m+1): 
            z=c+.03+(d-c-.06)*j/m; board('out',(b-a,.045,.06 if j in(0,m) else .028),(cx,.06,z),out,seg=.6)
        for i in range(n):
            for j in range(m):
                x0,x1=a+(b-a)*i/n,a+(b-a)*(i+1)/n; z0,z1=c+(d-c)*j/m,c+(d-c)*(j+1)/m; t=r(-.004,.004); sheet('glass',[(x0,.06+t,z0),(x1,.06-t,z0),(x1,.06,z1),(x0,.06,z1)],'top',uv=[(0,0),(1,0),(1,1),(0,1)])
def rects(a,b,c,d,holes):
    """The wall from a to b and c to d, in pieces around its holes."""
    xs=sorted({a,b,*[h for q in holes for h in q[:2] if a<h<b]}); zs=sorted({c,d,*[h for q in holes for h in q[2:] if c<h<d]})
    for x0,x1 in zip(xs,xs[1:]):
        for z0,z1 in zip(zs,zs[1:]):
            if not any(q[0]<=x0+1e-6 and q[1]>=x1-1e-6 and q[2]<=z0+1e-6 and q[3]>=z1-1e-6 for q in holes): yield x0,x1,z0,z1
def glass(at,full='brown',h=.13,r0=.032,r1=.038):
    """A tumbler: thick bottom, and what's left in it."""
    lathe('glassy',[(r0,0),(r1,h),(r1-.004,h),(r0-.004,.012),(0,.012)],at,'top',12); 
    if full: lathe('in',[(r0-.005,.014),(r0-.002,h*.55),(0,h*.55)],at,'rust' if full=='brown' else 'peel',12)
def bottle(at,mat,h=.3,w=.036,label=None,lean=0):
    w*=r(.92,1.1); h*=r(.92,1.08); lathe('in',[(0,.004),(w*.9,0),(w,.012),(w,h*.55),(w*.75,h*.66),(w*.34,h*.76),(w*.32,h*.95),(w*.42,h*.955),(w*.42,h),(0,h)],at,mat,10)
    if label:
        x,y,ww,hh=WHERE['sign']['cells'][label]; A=[-.9+1.8*i/5 for i in range(6)]; t=r(-.5,.5); P=part('in')
        for i in range(5): q=[(at[0]+(w+.001)*math.cos(a+t),at[1]+(w+.001)*math.sin(a+t),at[2]+z) for a,z in((A[i],h*.14),(A[i+1],h*.14),(A[i+1],h*.44),(A[i],h*.44))]; P.quad([T(p) for p in q],[(x+ww*u,1-y-hh+hh*v) for u,v in((i/5,0),((i+1)/5,0),((i+1)/5,1),(i/5,1))],WHERE['sign']['layer'])
