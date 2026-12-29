# BELOW DECK: hammocks, a stove, a card table. The miners made this one themselves.
from base import *
import kit
W,D,CE=4,7.6,3.4; room(W,D,CE,'panel','worn','floor','ceil',mid=1.2,holes=[],step=1.55)
def hammock(a,b,mat,wide=1.0,sag=.55,someone=False):
    """Cloth between two hooks, with its ropes."""
    a,b=Vector(a),Vector(b); d=b-a; L=d.length; f=d.normalized(); side=Vector((0,0,1)).cross(f).normalized(); n,m=18,12; w=WHERE[mat]; P=part('in'); q=.17; g=[]
    for i in range(n+1):
        t=q+(1-2*q)*i/n; c=a+d*t; c.z-=sag*4*t*(1-t); e=math.sin(math.pi*i/n)**.45; row=[]
        for j in range(m+1): u=-1+2*j/m; bag=(.20*(1-u*u)*e+(.13*math.exp(-(u/.45)**2)*math.exp(-((t-.5)/.27)**2) if someone else 0)); row.append(c+side*(u*wide/2*(.28+.72*e)*(.55 if someone else .8))+Vector((0,0,.20*u*u*e+(.12 if someone else .0)*u*u*e-bag+.02*math.sin(i*1.7+j))))
        g.append(row)
    for i in range(n):
        for j in range(m):
            c=[g[i][j],g[i+1][j],g[i+1][j+1],g[i][j+1]]; uv=[(x*L*.8/n/w['meters'],y*wide/m/w['meters']) for x,y in((i,j),(i+1,j),(i+1,j+1),(i,j+1))]; no=[]
            for x,y in((i,j),(i+1,j),(i+1,j+1),(i,j+1)): v=(g[min(x+1,n)][y]-g[max(x-1,0)][y]).cross(g[x][min(y+1,m)]-g[x][max(y-1,0)]).normalized(); no.append(tuple(v))
            NORMALS[('in',len(P.f))]=no; P.quad([T(p) for p in c],uv,w['layer'])
    for end,row in((a,g[0]),(b,g[-1])):
        for p in row[::2]: rod('in',[p,end],.005,'canvas',4,caps=False)
        lathe('in',[(0,.03),(.025,.0),(0,-.03)],tuple(end),'rust',8)
M=['canvas','quilt','olive','felt','canvas','quilt']; 
XS=(-1.75,-3.3,-4.85,-6.4)
for i,x in enumerate(XS):
    for s in(-1,1):
        for k,z in enumerate((1.55,2.6)): hammock((x,s*3.78,z+.12),(x+r(-.05,.05),s*1.42,z),M[(i*2+k*3+(s>0)*4)%6],wide=1.15,sag=.42,someone=(i,s,k) in((1,1,0),(0,-1,0),(2,-1,1),(3,1,0)))
        board('in',(.14,.14,CE-F),(x,s*1.38,(CE+F)/2),'beam',grain=2,seg=.6,cut=.014)
for s in(-1,1): board('in',(D-.4,.14,.14),(-D/2,s*1.38,CE-.2),'beam',grain=0,seg=.8,cut=.012)
thing('in','round_wooden_table_01',(-3.7,0,F),keep=.6,scale=(.78,.78,1)); TZ=F+.76
for a,n in((-.55,'painted_wooden_chair_01'),(1.7,'painted_wooden_chair_02'),(3.7,'painted_wooden_chair_01')): thing('in',n,(-3.7+.82*math.cos(a),.82*math.sin(a),F),yaw=a-math.pi/2,keep=.6)
TZ=F+max(p[2] for t in kit._asset('round_wooden_table_01',.6,None,()) for p in t[1])
thing('in','Lantern_01',(-3.75,.05,TZ),yaw=.4,keep=.5); lathe('in',[(0,.0),(.028,.03),(.022,.09),(0,.12)],(-3.75,.05,TZ+.12),'top',8,glow=8)
for j,(x,y,q) in enumerate(((.25,.2,.3),(.18,-.22,1.2),(-.3,.18,2.2),(-.2,-.25,.9),(.32,-.05,.1))): board('in',(.065,.095,.004),(-3.7+x,y,TZ+.004),'cloth' if j%2 else 'quilt',turn=(0,0,q),cut=.001)
for x,y in((.28,-.3),(-.36,-.05)): thing('in','jug_01',(-3.7+x,y,TZ),yaw=x*9,keep=.4,scale=.45)
thing('in','barrel_stove',(-6.75,0,F),yaw=math.pi/2,keep=.6); rod('in',[(-6.8,0,F+1.1),(-6.8,0,CE)],.075,'rust',14); thing('in','vintage_electric_kettle',(-6.7,.0,F+1.0),yaw=.8,keep=.4) if False else None
thing('in','Rockingchair_01',(-5.75,.75,F),yaw=-.9+math.pi,keep=.5); thing('in','Ukulele_01',(-5.35,-1.0,F+.05),yaw=.5,keep=.6,tilt=(-.25,0)); thing('in','wooden_crate_01',(-5.65,-1.0,F),yaw=.15,keep=.5,scale=.8); thing('in','vintage_radio_transceiver',(-5.65,-1.0,F+.46),yaw=1.3,keep=.3,scale=.8); thing('in','vintage_suitcase',(-2.4,1.75,F),yaw=.5,keep=.6); thing('in','rubber_boots',(-2.3,-1.15,F),yaw=2.0,keep=.6); thing('in','wine_barrel_01',(-1.3,-2.3,F),keep=.4,scale=.8); thing('in','wicker_basket_01',(-2.6,2.2,F),keep=.4)
board('in',(2.4,2.1,.012),(-3.7,0,F+.006),'quilt',cut=.004) # the rug
on_wall('home',-6.05,0,2.5,1.5,.46,'+x','beam'); [rod('in',[(-6.06,q,2.96),(-6.06,q,CE)],.008,'rust',5) for q in(-.6,.6)]; on_wall('local',-D+TH+.02,1.0,1.35,.72,.92,'+x','beam'); on_wall('rate',-D+TH+.02,-1.0,1.4,.6,.74,'+x'); board('in',(.012,.98,.07),(-D+TH+.03,-1.0,1.77),'redpeel',turn=(.75,0,0)); board('in',(.012,.98,.07),(-D+TH+.03,-1.0,1.77),'redpeel',turn=(-.75,0,0))
# little lamps on a string
pts=[(-.8-i*.31,.95*math.sin(i*.85),CE-.32-.10*abs(math.sin(i*1.57))) for i in range(20)]; rod('in',pts,.005,'rust',5)
for p in pts[::2]: lathe('in',[(0,-.075),(.024,-.05),(.02,-.015),(.008,0)],p,'top',8,glow=8)
LAMPS=dict(a=[(-3.75,.05,TZ+.42,75,WARM),(-6.1,0,F+.6,26,(1,.35,.10))]+[(p[0],p[1],p[2]-.12,16,WARM) for p in pts[::3]]+[(-1.3,0,2.5,60,WARM),(-5.6,0,2.6,40,WARM)])
EXPOSURE=1.3; VIEW=((-.35,.25,1.8),(-6.3,-.08,1.35),1.42); TITLE='C  Below deck'
