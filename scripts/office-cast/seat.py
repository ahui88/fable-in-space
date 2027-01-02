# The Chair's chair: a boardroom throne in buttoned oxblood leather. He never quite gets out of it.
from cast import *
from math import hypot
def seat():
    P('seat'); mat('leather','#4a121b',.42,0,.25,under='#7a3a3a',undermetal=0,dirt=.3,scale=.35,bump=.05); mat('leather dark','#2c0b11',.5,0,.2,under='#5a2a2a',undermetal=0,dirt=.3,scale=.35); mat('seat steel','#b9bec4',.22,1,.15,dirt=.35,scale=.3)
    lean=.10; Y0=78
    def at(x,z,d=0): # a point on the leaning back; d = how far in front of it
        t=(z-95)/290; return V((x,Y0+34*t-d*cos(lean)+7*(x/100)**2*-1.8,z))
    half=lambda z: 88+10*math.sin(min(1,max(0,(z-95)/290))*pi*.62)
    # the buttons sit in a diamond pattern, the leather swells between them
    rows=[(z,off) for z,off in((135,0),(175,.5),(215,0),(255,.5),(295,0),(335,.5))]; step=44
    B=[(x*step+off*step,z) for z,off in rows for x in range(-2,3) if abs(x*step+off*step)<76]
    def puff(x,z):
        d=min(hypot((x-bx)/1.0,(z-bz)/1.0) for bx,bz in B); s=min(1,d/20); k=9.5*s**.55
        a=abs(((x/step+(z-135)/80)%1)-.5); b=abs(((x/step-(z-135)/80)%1)-.5); fold=max(0,1-min(.5-a,.5-b)/.07)*2.6 if 125<z<345 and abs(x)<80 else 0
        return max(0,k-fold)
    nx,nz=70,96; F=[]; Pp=[]
    for j in range(nz+1):
        z=96+j/nz*276
        for i in range(nx+1):
            u=i/nx*2-1; h=half(z)-7; x=u*h; e=min(1,(1-abs(u))/.13)*1.0; e2=min(1,min(j,nz-j)/7); edge=(max(0,e)**.5)*(e2**.5); Pp.append(at(x,z,4+puff(x,z)*edge))
    for j in range(nz):
        for i in range(nx): a=j*(nx+1)+i; F.append((a,a+1,a+nx+2,a+nx+1))
    def facing(o,y): # an open sheet has no inside: say which way it looks
        if sum(p.normal.y*p.area for p in o.data.polygons)*y<0: o.data.flip_normals()
    facing(put(mesh(Pp,F),'leather',bevel=0),-1)
    [ball(2.5,at(x,z,5.2),'gold') for x,z in B]
    # frame: a rolled rim, dark leather, with one thin line of light
    rim=[at(s*half(z),z,2) for s,zs in((-1,range(92,361,12)),(1,range(360,91,-12))) for z in zs]
    arch=[at(-half(360)+0,360,2)]+[at(half(360)*sin(a),360+22*cos(a)-0,2) for a in np.linspace(-1.35,1.35,15)]+[at(half(360),360,2)]
    L=[at(-half(z),z,2) for z in range(92,356,12)]+arch[1:-1]+[at(half(z),z,2) for z in range(344,91,-12)]
    tube(L,8.2,'leather dark',k=16,n=130); tube([p+V((0,-8.4,0)) for p in L],.8,'glow w',k=8,n=130)
    # the back of the back
    facing(put(mesh([at(u*half(z),z,-7-5*(1-u*u)) for z in np.linspace(94,376,14) for u in np.linspace(-1,1,17)],[(j*17+i,j*17+i+17,j*17+i+18,j*17+i+1) for j in range(13) for i in range(16)]),'leather dark',bevel=0),1)
    # wings either side of his head, a seat he stands in front of, arms
    for s in(-1,1): shell([(262,3,9,Y0+12,s*96),(275,6,17,Y0+4,s*97),(310,7,21,Y0+2,s*98),(345,6,17,Y0+10,s*97),(358,3,8,Y0+17,s*96)],'leather',p=2.3,bevel=0,sub=1)
    shell([(70,76,29,Y0-14),(74,84,34,Y0-15),(88,86,36,Y0-16),(97,82,33,Y0-15),(100,70,26,Y0-14)],'leather',p=3.2,bevel=0,sub=2)
    for s in(-1,1):
        tube([(s*88,Y0+7,150),(s*96,Y0-10,152),(s*95,Y0-34,150),(s*95,Y0-44,143)],6.4,'leather',k=16); tube([(s*95,Y0-32,146),(s*93,Y0-26,118),(s*84,Y0-6,84)],2.6,'seat steel',k=14)
    # the works: gas lift, five legs, casters
    cy=Y0+6; lathe([(0,8.5),(20,8.5),(20.5,6.6),(46,6.6)],(0,cy,26),'gun','z',n=30); lathe([(0,18),(5,18),(6,14)],(0,cy,64),'gun','z',n=40)
    lathe([(0,12),(12,11)],(0,cy,17),'seat steel','z',n=40)
    for i in range(5):
        a=i*2*pi/5+pi/2; d=V((cos(a),sin(a),0)); c=V((0,cy,0)); tube([c+d*8+V((0,0,24)),c+d*40+V((0,0,20)),c+d*70+V((0,0,15.5))],4.2,'seat steel',k=16); w=c+d*70; rod(tuple(w+V((0,0,15))),tuple(w+V((0,0,9))),1.7,'gun',n=12)
        n=V((-d.y,d.x,0)); [rod(tuple(w+n*(q*3.6-1.5)+V((0,0,7.4))),tuple(w+n*(q*3.6+1.5)+V((0,0,7.4))),7.2,'rubber' if 'rubber' in MAT else 'gun',n=26) for q in(-1,1)]
