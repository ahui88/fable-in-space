# More versions of the Regional Manager and the Compliance officer.
from cast import *
rk.J.update(big=dict(body=(0,140,0,None),head=(0,238,4,'body'),arm=(56,222,0,'body'),fore=(66,170,0,'arm'),leg=(22,140,0,None),shin=(23,78,0,'leg'),foot=(24,14,0,'shin')),
 crab=dict(body=(0,80,0,None),head=(0,136,2,'body'),arm=(36,126,0,'body'),fore=(42,97,0,'arm'),leg=(13,80,0,None),shin=(14,44,0,'leg'),foot=(15,9,0,'shin'),shield=(42,71,0,'fore_l'),baton=(-42,71,0,'fore_r')))
PIN=lambda col,step=11.5,k=.42: glowing(lambda u,v,l:((np.clip(1.25-abs((u%step)-step/2)/.62,0,1)*(l<.32)*(l>.02)*k*((v<215)&((u<150)|(u>350))|(v>225)&(v<412)&((u<112)|(u>388))|((u>165)&(u<335)&(v<415)))*~((abs(u-250)<34)&(v>200)&(v<305))))[...,None]*COL(col))
def suit(kind,color,tie,pin,wide=1.,deep=1.25,limb=1.12,belly=.3,shoe=2.0,k=.42): shoes(kind,shoe,'gchar',cap='chrome'); clothes('Business_Male_01',kind,paint=recolor(color,tie,1.,.5),emit=PIN(pin,k=k),wide=wide,deep=deep,limb=limb,rough=.62,sheen=.12,belly=belly)
def fists(kind,m,k,n=3,cuff='mint',col='white',L_=9.5):
    JT=joints(kind)
    for s,q in(('l',1),('r',-1)): x=JT[f'fore_{s}'][0].x; z=JT[f'fore_{s}'][0].z-40; P(f'fore_{s}'); flesh(claw(s,q,x,z,k,None,n,L_),m,.9,4,.3); lathe([(0,4.8*k),(5,4.6*k)],(x,0,z+4),col,'z',n=40); lathe([(1.6,4.9*k),(3,4.9*k)],(x,0,z+4),cuff,'z',n=40)
def cone(a,b,r,m): a,b=V(a),V(b); d=b-a; lathe([(0,r),(d.length*.55,r*.62),(d.length,0)],a,m,tuple(d.to_track_quat('Z','Y').to_euler()),n=10,bevel=0)
# B: an anglerfish. The light above his desk grows out of his head
def mgrB():
    k='big'; begin(k); skin('angler','#2b2320','#43342c','#1a1614',.35,.55,.6,.5,.9); skin('angler in','#5a1a1c','#7a2a28','#3a0f10',.5,.9,.3); mat('needle','#dfe6d8',.12,0,0,dirt=.1,coat=1,scale=S); mat('lampgreen','#0f6b45',.1,0,0,dirt=.1,coat=1,scale=S); mat('bulb','#fff0b8',glow=3.2)
    suit(k,'#262a33','#7a1c22','#0cf08a',1.0,1.3,1.1,.32)
    P('head'); c=(0,-2,0); up=[egg((0,2,278),(30,26,15)),egg((0,-12,270),(28.5,17,8.5)),egg((-17,-12,287),(8,7.5,6.5)),egg((17,-12,287),(8,7.5,6.5)),egg((0,8,262),(25,19,16))]; low=[egg((0,-10,243),(31.5,24,9)),egg((0,-22,246),(26,12.5,7)),egg((0,6,246),(26,18,13))]
    flesh(up,'angler',1.0,8,1.5); flesh(low,'angler',1.0,8,1.5); flesh([egg((0,-7,258),(25,19,12))],'angler in',1.2,4)
    rng=np.random.default_rng(3)
    for row,(z,dz,r1,r2,y0,n) in enumerate(((264.5,-1,26.8,25.5,-3,19),(249.5,1,28.4,26.5,-7.5,17))):
        for i in range(n):
            a=-1.32+2.64*i/(n-1); x=r1*sin(a); y=y0-r2*cos(a)*.98; h=(9+8*rng.random())*(1.15 if i%3==1 else .8)*(1-.25*abs(a)); cone((x,y,z),(x*.97+rng.uniform(-1,1),y+rng.uniform(-1.5,1.),z+dz*h),1.5,'needle')
    for s in(-1,1): eyeball((s*18,-17.5,287),5.6,(s*.45,-1,-.02),'#ffd23e',(.16,.16)); flesh([limb([(s*28,2,262),(s*37,7,266),(s*45,12,262)],lambda u:(4-2.4*u)),limb([(s*28,2,257),(s*38,8,255),(s*46,14,247)],lambda u:(4-2.4*u)),limb([(s*28,3,252),(s*36,8,244),(s*42,13,234)],lambda u:(4-2.4*u))],'angler',1.0,3)
    for i in range(16): a=rng.uniform(-1.2,1.2); b=rng.uniform(.25,1.1); ball(.75,(30.4*sin(a)*cos(b)*.98,2-26.2*cos(a)*cos(b)*.96,278+15*sin(b)*.99),'neon')
    # the lure: a banker's lamp
    P_=[(0,-4,291),(0,-8,309),(0,-20,322),(0,-36,325),(0,-45,318)]; put(limb(P_,lambda u:2.8-1.5*u,k=12,n=34),'angler',bevel=0); lathe([(0,1.8),(5,1.6)],(0,-45,313),'brass','z'); prism([(-8,0),(-6.2,5),(-2,7.4),(2,7.4),(6.2,5),(8,0)],25,'lampgreen',bevel=.8).matrix_world=Matrix.Translation((0,-46,304.5))@Matrix.Rotation(0,4,'Z')@Matrix.Rotation(pi/2,4,'Z')@Matrix.Rotation(0,4,'X')
    lathe([(-9.5,2.4),(9.5,2.4)],(0,-46,304.4),'bulb','x',n=20); l=bpy.data.lights.new('lure','POINT'); l.energy=2.6e5; l.color=(1,.86,.55); l.shadow_soft_size=5; o=bpy.data.objects.new('lure',l); sc.collection.objects.link(o); o.location=(0,-46,298); o['part']='head'; o.data.materials if 0 else None; LURE.append(o)
    fists(k,'angler',2.35,3); P('body'); lanyard([[(-15,-24,236),(-14,-37,218),(-10,-46,200)],[(15,-24,236),(8,-39,218),(-8,-46,200)]],(-9,-48.5,188),'MR. GLOAM','REGIONAL MANAGER','#0c7a55',1.4,.05)
LURE=[]
# C: a toad. He has been sitting on your complaint
def mgrC():
    k='big'; begin(k); skin('toad','#5d6b2c','#7d8238','#3a3a18',.4,.5,.75,.5,.9); skin('toad pale','#c9bf86','#ddd3a2','#8f8a55',.45,.6,.4,.45,.5); suit(k,'#3a2a3f','#c98f1e','#0cf08a',1.02,1.42,1.15,.62)
    P('head'); flesh([egg((0,0,266),(34,25,13)),egg((0,-9,260),(31,20,10)),egg((-17,-3,279),(10,10,9)),egg((17,-3,279),(10,10,9)),egg((0,8,256),(29,19,14)),egg((-31,8,256),(7,10,6)),egg((31,8,256),(7,10,6))],'toad',1.0,8,1.1)
    flesh([egg((0,-8,245),(29,21,13)),egg((0,-16,240),(23,17,14.5))],'toad pale',1.0,8,.8)
    tube([(33.4*sin(a),-4.5-25.4*cos(a),256.4+2.2*abs(sin(a))**2) for a in np.linspace(-1.42,1.42,30)],1.25,'ink',smooth=False,k=10)
    for s in(-1,1): eyeball((s*18,-8,281),8.4,(s*.42,-1,.02),'#ffb21e',(.62,.17)); put(limb([(s*18-9,-11,285.5),(s*18-4,-16.4,287.6),(s*18+4,-16.4,287.6),(s*18+9,-11,285.5)],lambda u:2.6,k=12,n=18),'toad',bevel=0); ball(.9,(s*3.6,-29.4,267),'ink')
    rng=np.random.default_rng(8)
    for i in range(46):
        a=rng.uniform(-1.5,1.5); b=rng.uniform(.05,1.2); x=34*sin(a)*cos(b); y=-25*cos(a)*cos(b); z=266+13*sin(b); r=rng.uniform(.9,2.3)
        if abs(abs(x)-18)<11 and z>272 or abs(x)<6 and z<270: continue
        put(egg((x*.985,y*.985,z*1.0),(r,r,r*.8)),'toad',bevel=0)
    # half-moon glasses, far too small
    for s in(-1,1): tube([(s*7.4+5.4*cos(a),-31.4,265+3.6*sin(a)) for a in np.linspace(pi,2*pi,16)]+[(s*7.4-5.4,-31.4,265)],.42,'gold',smooth=False,k=8); rbox((10,.2,3),(s*7.4,-31.3,263.7),'lens',.1)
    tube([(-2,-31.4,265),(0,-32,266),(2,-31.4,265)],.42,'gold'); [tube([(s*12.8,-31.2,265),(s*22,-24,266),(s*30,-10,266)],.4,'gold') for s in(-1,1)]
    fists(k,'toad',2.55,3); P('body'); tube([(-20,-53,176),(-10,-58,168),(4,-59,166),(18,-55,174)],.9,'gold'); lathe([(0,4.4),(1.6,4.4),(2,3.6)],(22,-52,177),'gold',(pi/2,0,0),n=36); pane('complaints','table',34,40,(46,-66,206),(-.2,0,.35)); cup((-50,-46,198),1.5,steam=True)
    P_=[(-28,-10,214),(-44,-22,196),(-50,-42,194)]; put(limb(P_,lambda u:6.4-2.6*u,k=16,n=30),'toad',bevel=0); P_=[(28,-10,214),(46,-26,192),(48,-50,190)]; put(limb(P_,lambda u:6.4-2.6*u,k=16,n=30),'toad',bevel=0)
# D: the committee. One suit, five opinions
def mgrD():
    k='big'; begin(k); suit(k,'#23262e','#a01f6a','#0cf08a',.98,1.2,1.08,.18); skin('comm','#7a3f8a','#9a5aa8','#3c1f52',.5,.8,.6); skin('comm lip','#d07aa6','#e59abf','#8a3a6a',.6,.8,.3)
    P('body'); flesh([limb([(0,2,226),(0,0,240),(0,0,250)],lambda u:16+2*u),egg((0,0,248),(24,16,9))],'comm',1.0,6,.6); P('head')
    S_=[((-20,0,250),(-34,-4,264),(-40,-10,284),8.2,(-.45,-1,-.05),'awake'),((-9,-2,252),(-15,-8,274),(-17,-13,300),9.0,(.35,-1,-.12),'cross'),((2,-4,252),(3,-14,268),(2,-22,282),11.2,(0,-1,0),'chair'),((11,-1,252),(20,-5,276),(23,-9,306),8.6,(-.4,-1,-.25),'awake'),((21,0,250),(36,-4,262),(44,-12,272),8.0,(.2,-1,-.35),'asleep')]
    for i,(a,b,c,r,look,how) in enumerate(S_):
        put(limb([a,b,c],lambda u:5.6-1.6*u,k=16,n=30),'comm',bevel=0); c=V(c)+V((0,0,r*.6)); flesh([egg(tuple(c+V((0,1.6,0))),r*1.12),egg(tuple(c+V((0,-2,-r*.75))),(r*.9,r*.8,r*.5))],'comm',.7,4,.3); d=V(look).normalized()
        eyeball(tuple(c+d*r*.42),r*.92,look,('#ffb21e','#ffd23e','#ff9a1e','#ffc21e','#ffb21e')[i],(.2,.2) if i%2 else (.12,.42)); lid={'awake':.55,'cross':.15,'chair':.42,'asleep':-.6}[how]
        x=V((d.y,-d.x,0)).normalized(); n_=d
        for q in np.linspace(lid,1.3,8): 
            R_=r*1.0; w=np.linspace(-1.25,1.25,14); put(limb([tuple(c+d*r*.42+x*R_*sin(t)*cos(q)+V((0,0,1))*R_*sin(q)+d*R_*cos(t)*cos(q)) for t in w],lambda u:r*.13,k=8,n=16),'comm',bevel=0)
        m_=c+V((d.x*r*.5,d.y*r*1.0,-r*1.02)); frown={'awake':-.2,'cross':-1,'chair':-.7,'asleep':.3}[how]; tube([tuple(m_+x*t*r*.55+V((0,0,frown*r*.22*(t*t-.4)*-1))+d*(1-t*t)*r*.16) for t in np.linspace(-1,1,14)],r*.085,'comm lip',smooth=False,k=8)
        if how=='chair': tube([tuple(c+d*r*1.42+x*(r*.72*cos(t))+V((0,0,r*.72*sin(t)))) for t in np.linspace(0,2*pi,30)],.55,'gold',smooth=False,k=8); tube([tuple(c+d*r*1.4+x*r*.72),tuple(c+d*r*.9+x*r*1.1+V((0,0,-6))),tuple(c+x*r*.7+V((0,-4,-r*2.6)))],.3,'gold')
        t0=V(a).lerp(V(b),.72); prism2([(-1.6,0),(1.6,0),(2.6,-9),(0,-11.5),(-2.6,-9)],.9,('gred','gold','mint','gteal','ice')[i],tuple(V(b).lerp(V(c),.05)+V((0,-5.4,0))),bevel=.2)
    fists(k,'comm',2.2,3); P('body'); lanyard([[(-15,-18,238),(-16,-33,220),(-13,-43,202)],[(4,-22,238),(-4,-36,220),(-12,-43,202)]],(-13,-45,190),'THE COMMITTEE','REGIONAL MANAGER','#0c7a55',1.4,.05); pane('minutes','form',32,40,(38,-60,196),(-.2,0,.3))
# ── Compliance ──
def shirt(kind,wide=1.06,deep=1.3,limb=1.12,belly=0,tint=(.55,.74,1.2)): clothes('Security_Male_01',kind,paint=lambda a: np.clip(a*np.array(tint,np.float32),0,1),emit=glowing(lambda u,v,l:(line(u,72.5,1.6)*(v<205)+line(u,427,1.6)*(v<205))[...,None]*COL('#4cb8ff')),wide=wide,deep=deep,limb=limb,rough=.68,sheen=.15,belly=belly)
def capat(z,y,k,tilt=-.1,x=0,roll=0):
    n=len(OBS); flatmat('capcloth','#1c2b4d',.85); cap_(0,k,'capcloth',head=13.5); bpy.context.view_layer.update(); T=Matrix.Translation((x,y,z))@Matrix.Rotation(roll,4,'Y')@Matrix.Rotation(tilt,4,'X')
    for o in OBS[n:]: o.matrix_world=T@o.matrix_world
def vest(z0=0,k=1.,y=0):
    shell([(98+z0,18*k,18*k,-1.5+y),(102+z0,20.5*k,21*k,-1.6+y),(117+z0,23*k,22.5*k,-1.8+y),(128+z0,20.5*k,19.5*k,-1+y),(133+z0,13.5*k,13.5*k,y)],'plate',p=3.0,bevel=0,sub=1); [rbox((9.4,2.4,8),(6*s,-24.8*k+y,116+z0),'gun',1,(.05,0,0)) for s in(-1,1)]; rbox((18,1,.9),(0,-25*k+y,110+z0),'ice',.3); label('COMPLIANCE',17,3.4,(0,-23.6*k+y,125+z0),2.2,'white','ink')
def bigclaw(x,z,k,m,tip,open_=.35,part_=None,yaw=0):
    """crab hand: one fixed finger, one that closes"""
    a=flesh([egg((x,0,z),(8*k,6.4*k,10*k)),limb([(x-4*k,0,z-6*k),(x-7.4*k,-1*k,z-15*k),(x-3.4*k,-2*k,z-24*k)],lambda u:(5.2*(1-u)**.7+.5)*k,k=14,n=20)],m,.8,4,.3); b=put(limb([(x+4.6*k,0,z-6*k),(x+9*k,-1*k,z-14*k),(x+4.4*k,-2*k,z-23*k)],lambda u:(4.2*(1-u)**.7+.5)*k,k=14,n=20),m,bevel=0)
    for i in range(6): u=i/5; put(egg((x-6.0*k+2.9*k*u+2.0*k,-1.4*k,z-12*k-10*k*u),(1.3*k*(1-.5*u),)*3),tip,bevel=0); put(egg((x+7.4*k-3.2*k*u-1.8*k,-1.4*k,z-12*k-9.4*k*u),(1.2*k*(1-.5*u),)*3),tip,bevel=0)
# B: a crab. Everything by the book, and sideways
def offB():
    k='crab'; begin(k); skin('crab','#1f4a7a','#2f6f9c','#e0d9c4',.5,.85,.55,.25,.4); skin('crab tip','#d8622a','#ec8a4a','#8a2f16',.6,.85,.3,.25,.3); skin('crab pale','#d9cfb4','#efe6cc','#8fa3b0',.6,.6,.3,.35,.3); shoes(k,1.3,'black'); shirt(k,1.0,1.4,1.12,.2); P('body'); vest(-4,1.12)
    P('head'); flesh([egg((0,2,150),(35,20,12.5)),egg((0,-4,144),(28,18,10)),*[egg((s*(31+i*2.6),2-3*i,152-4.6*i),(4.6,3.4,2.6),(0,.5*s,0)) for s in(-1,1) for i in range(4)],*[egg((-20+8*i,-14,157-abs(i-2.5)*.8),(3,3.4,2.2)) for i in range(6)]],'crab',.8,5,.8); flesh([egg((0,-9,139),(21,12,7.5))],'crab pale',.8,5,.4)
    for s in(-1,1):
        put(limb([(s*10,-10,158),(s*13,-13,167),(s*14,-13,176)],lambda u:2.4-.5*u,k=12,n=18),'crab',bevel=0); eyeball((s*14.4,-14,180),5.4,(s*.25,-1,-.1),'#ffb21e',(.17,.17))
        [put(limb([(s*(3+3.6*i),-18,142),(s*(3.8+3.8*i),-23,137),(s*(2.4+2.8*i),-23.4,130)],lambda u:1.9*(1-u)**.6+.4,k=10,n=16),'crab pale' if i%2 else 'crab',bevel=0) for i in range(3)]; tube([(s*5,-17,152),(s*13,-26,160),(s*24,-31,158)],lambda u:.6-.4*u,'crab tip',k=8)
        P('body'); [put(limb([(s*22,4+5*i,108-7*i),(s*38,6+7*i,114-8*i),(s*47,2+8*i,96-9*i),(s*50,-2+8*i,82-9*i)],lambda u:(3.3-2.*u) if u<.95 else .7,k=12,n=26),'crab' if i%2==0 else 'crab',bevel=0) for i in range(2)]; P('head')
    capat(161.5,3,.62,-.06)
    P('fore_l'); bigclaw(42,80,1.55,'crab','crab tip'); P('fore_r'); bigclaw(-42,82,.78,'crab','crab tip')
    for s in('l','r'): x=42*(1 if s=='l' else -1); P(f'fore_{s}'); lathe([(0,6.6),(3.4,6.4)],(x,0,90),'black','z',n=36)
    lightshield(42); batonat(-42)
# C: a tortoise. Has had a shield since birth. Fills in the form for it every year
def offC():
    k='crab'; begin(k); skin('tort','#7a7450','#928a60','#4a4630',.45,.15,.6,.6,1.3); mat('scute','#5a4a22',.3,0,.2,'#9a8a5a',0,dirt=.6,coat=.5,col2='#3a4a26',scale=.25); mat('seam','#c9b26a',.45,0,0,dirt=.4,scale=.3); shoes(k,1.3,'black'); shirt(k,1.0,1.4,1.12,.3); P('body'); vest(-5,1.12)
    # the shell: a dome of plates
    c=V((0,14,103)); R_=V((37,27,41)); dome=lambda a,b,o=0: c+V(((R_.x+o)*sin(a)*cos(b),(R_.y+o)*cos(a)*cos(b),(R_.z+o)*sin(b)))
    put(egg(tuple(c),tuple(R_)),'seam',bevel=0)
    pts=[(0,0),*[(.62*cos(t),.55*sin(t)) for t in np.linspace(0,2*pi,6,endpoint=False)+.52],*[(1.18*cos(t),1.05*sin(t)) for t in np.linspace(0,2*pi,12,endpoint=False)]]
    for i,(a,b) in enumerate(pts):
        r=.30 if i<7 else .27; n=6; o0=[(a+r*cos(t),b+r*.92*sin(t)) for t in np.linspace(0,2*pi,n,endpoint=False)+(.52 if i<7 else .2)]; loft([[dome(x,y,.2) for x,y in o0],[dome(a+(x-a)*.92,b+(y-b)*.92,2.4) for x,y in o0],[dome(a+(x-a)*.55,b+(y-b)*.55,4.2) for x,y in o0],[dome(a+(x-a)*.18,b+(y-b)*.18,4.8) for x,y in o0]],'scute',bevel=.5)
    ringp=[V((41*sin(t),14-3.*cos(t)*0,103+45*cos(t))) for t in np.linspace(0,2*pi,50)]; tube([tuple(p) for p in ringp],3.2,'scute',smooth=False,k=12)
    P('head'); neckP=[(0,4,128),(0,-2,140),(0,-10,150),(0,-16,156)]; M=[limb(neckP,lambda u:9.2-2.2*u,k=20,n=30)]; S_=smoothpath(neckP,30)
    for j in range(3,26,3): M.append(egg(tuple(S_[j]),(9.9-2.0*j/30,9.4-2*j/30,1.6),(.55,0,0)))
    flesh([*M,egg((0,-19,160),(12.4,13,9.4)),egg((0,-28,156.6),(9,7,6.2)),egg((-6,-21,166),(4.6,5,3.6)),egg((6,-21,166),(4.6,5,3.6))],'tort',.65,4,.5); flesh([egg((0,-34,157.6),(4.6,4.4,3.6)),limb([(0,-34,158),(0,-37,156),(0,-37.4,153.6)],lambda u:3*(1-u)**.6+.4)],'horn',.6,4) if 0 else (mat('horn','#3a3020',.3,0,.1,'#7a6a4a',0,dirt=.4,coat=.5,scale=S),flesh([egg((0,-32.6,157.6),(6.4,4.2,3.4)),limb([(0,-34,158),(0,-37,156),(0,-37.4,153.6)],lambda u:3*(1-u)**.6+.4)],'horn',.6,4))
    tube([(6.6*sin(a),-24.5-11*cos(a)+4,153.4+1.6*abs(sin(a))) for a in np.linspace(-1.3,1.3,20)],.45,'ink',smooth=False)
    for s in(-1,1): eyeball((s*7.6,-25,163),3.9,(s*.75,-1,.02),'#ffb21e',(.2,.2)); put(limb([(s*4.6,-28.4,165.6),(s*8.6,-28.2,166.4),(s*11.4,-24.4,165.2)],lambda u:1.3,k=10,n=14),'tort',bevel=0); tube([(s*6.6+3.8*cos(a),-32-abs(cos(a))*0,159.4+2.6*sin(a)) for a in np.linspace(pi,2*pi,14)]+[(s*6.6-3.8,-32,159.4)],.34,'gold',smooth=False,k=8); tube([(s*10.4,-31.8,159.4),(s*12.4,-22,161),(s*11,-12,161)],.3,'gold')
    tube([(-2.8,-32,159.4),(0,-34.6,161.4),(2.8,-32,159.4)],.34,'gold'); capat(167.4,-15,.66,.10)
    for s,q in(('l',1),('r',-1)): P(f'fore_{s}'); flesh(claw(s,q,42*q,72,1.45,None,3,7.5),'tort',.7,4,.5); lathe([(0,6.4),(3.4,6.2)],(42*q,0,76),'black','z',n=36); [cone((42*q+q*2.2,-4.6+4.6*i,60.6),(42*q-q*1.6,-4.8+4.8*i,57.4),1.2,'horn') for i in range(3)]
    lightshield(42); batonat(-42)
# D: a robot. A security gate that got tired of people walking through it
def offD():
    k='crab'; begin(k); mat('gateblue','#2a4a7c',.42,0,1.3,'#8b8f94',dirt=.6,col2='#233f6b',scale=S); mat('hazard','#e0a21a',.45,0,1.1,'#7d8084',dirt=.55,scale=S); mat('off','#c9c7be',.45,0,1.2,'#7d8084',dirt=.6,col2='#b8b5a8',scale=S); bones(k,1.3,'gun','dark'); shoes(k,1.35,'gateblue',cap='hazard')
    P('body'); shell([(74,15,12,0),(78,17,14,0),(86,16,13,0),(90,11,10,0)],'dark',p=3.4,bevel=.6); rbox((62,40,34),(0,0,108),'off',4); rbox((64,42,5),(0,0,93),'gateblue',1.5); rbox((64,42,5),(0,0,123.6),'gateblue',1.5)
    rbox((40,4,22),(0,-19.6,108),'black',2); [rbox((4.6,.8,18),(-17.5+5*i,-21.8+.3*(i%2),105.6-(i%3)*.8),'rubber',.3,(.03*((i%3)-1),0,0)) for i in range(8)]; rbox((38,20,2.4),(0,-29,96.4),'rubber',.8); [lathe([(-19,1.7),(19,1.7)],(0,y,96),'steel','x') for y in(-38.4,-20)]; rbox((15,10,5),(-6,-30,100.4),'hazard' if 0 else 'gun',1,(0,0,.2)); [lathe([(0,2.4),(1.2,2.4)],(-6+3*q,-30,103),'gold','z') for q in(-1,1)]
    [prism2([(-3,-3),(1,-3),(3.4,3),(-.6,3)],.6,'ink' if i%2 else 'hazard',(-27+6*i,-21.4,123.6),bevel=0) for i in range(10)]; label('BELTS. SHOES. DIGNITY.',34,5,(0,-22.4,119.2),2.3,'white','ink')
    pane('scan','form',22,17,(20,-24,108),(0,0,.12)) if 0 else None; [wire([(s*24,18,96),(s*30,25,108),(s*22,22,122)],1.,'cable2' if s>0 else 'cable') for s in(-1,1)]
    P('head'); rod((0,0,124),(0,0,137),5,'gun'); [rbox((8,16,40),(s*20,0,156),'gateblue',2) for s in(-1,1)]; rbox((50,17,13),(0,0,176),'off',3); rbox((46,12,5),(0,0,138),'dark',1.5); [rbox((1.4,1,34),(s*15.6,-6.6,156),'ice',.4) for s in(-1,1)]; [rbox((8.4,16.6,3),(s*20,0,z),'hazard',.5) for s in(-1,1) for z in(143,166)]
    rbox((38,3,8),(0,-8.4,176),'black',1.6); [rbox((11,1.6,4.4),(s*9.4,-10.2,176),'eye',1) for s in(-1,1)]; lathe([(0,5.4),(2,5.4),(8,4.8),(10,2.6),(10.4,0)],(13,0,182.4),'ice','z',n=30); lathe([(0,6),(2,6)],(13,0,181.6),'dark','z',n=30); capat(182.2,0,.60,-.04,-9)
    secs=[(-14.4,140.6),(14.4,140.6),(14.4,169.4),(-14.4,169.4)]; mm=bpy.data.materials.new('gatefield'); mm.use_nodes=True; b=next(n for n in mm.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=hx('#2f7fc4'); b.inputs['Alpha'].default_value=.22; b.inputs['Emission Color'].default_value=hx('#2a8cff'); b.inputs['Emission Strength'].default_value=.5; MAT['gatefield']=mm; rbox((29,1,29),(0,1,155),'gatefield',.2)
    [rbox((24,.6,.7),(0,-.8,143+3.4*i),'ice',.2) for i in range(8)]
    for s,q in(('l',1),('r',-1)): P(f'arm_{s}'); rbox((15,16,18),(37*q,0,121),'gateblue',3); P(f'fore_{s}'); rbox((12.5,13,17),(42*q,0,86),'off',2.4); hand(k,s,q,42*q,71,1.3,'gun','steel'); P(f'shin_{s}'); shell([(14,6,7,0,14.6*q),(18,7,8,0,14.6*q),(36,7,8,-.6,14.4*q),(40,5.4,6,0,14.2*q)],'off',p=3,bevel=0,sub=1); P(f'leg_{s}'); shell([(50,6,7,0,13.6*q),(54,7.4,8.4,0,13.6*q),(70,7.6,8.6,0,13.2*q),(74,5.6,6.6,0,13*q)],'gateblue',p=3,bevel=0,sub=1)
    P('body'); lanyard([[(-22,-21,126),(-24,-23,118),(-24,-23,108)],[(-26,-21,126),(-26,-23,118),(-24.6,-23,108)]],(-24.4,-24,100),'GATE 3','COMPLIANCE','#1c6fb0',.85,.05); lightshield(42); batonat(-42)
KIND=dict(mgrB='big',mgrC='big',mgrD='big',offB='crab',offC='crab',offD='crab',mgr='mgr',officer='officer'); FN=dict(mgrB=mgrB,mgrC=mgrC,mgrD=mgrD,offB=offB,offC=offC,offD=offD,mgr=mgr,officer=officer)
POSE_=dict(big=dict(left=(.22,.6,.16),right=(.28,.8,.20),legs=(.08,.05,-.06,.08)),crab=dict(left=(.75,.9,.08),right=(.3,.85,.2),legs=(.08,.06,-.06,.08)))
if __name__=='__main__':
    pass
