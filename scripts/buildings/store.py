# COMPANY STORE, inside and out. X = out of the front door, Y = along the street, Z = up. Same numbers as src/config/townData.ts.
from kit import *
from shell import *
W,D,F,TH,CE=4.9,8.8,.16,.18,3.5
DOOR=(-.95,.95,F,2.55); WIN=[(-4.35,-1.6,.75,2.7),(1.6,4.35,.75,2.7)]; LEFT=(-7.8,-6.7,1.75,2.75); RIGHT=(-6.9,-5.5,2.0,2.85)
roof=lambda x:4.5+.075*x; SX=-D+TH
# ── Outside: teal boards, dark trim, everything straight, because head office checks ──
siding('out',(0,-W,0),math.pi/2,2*W,lambda x:4.4,[(a+W,b+W,c,d) for a,b,c,d in[DOOR]+WIN],mat='teal')
siding('out',(-D,-W,0),0,D,lambda x:roof(x-D),[(LEFT[0]+D,LEFT[1]+D,LEFT[2],LEFT[3])],mat='teal')
siding('out',(0,W,0),math.pi,D,lambda x:roof(-x),[(-RIGHT[1],-RIGHT[0],RIGHT[2],RIGHT[3])],mat='teal')
siding('out',(-D,W,0),-math.pi/2,2*W,lambda x:roof(-D),[],mat='teal')
for x,y in((0,-W),(0,W),(-D,-W),(-D,W)): t=4.4 if x==0 else roof(x); board('out',(.17,.17,t),(x,y,t/2),'top',seg=.9)
for y in(-W,W): board('out',(D,.05,.22),(-D/2,y+math.copysign(.04,y),.1),'top',seg=1)
board('out',(.06,2*W,.24),(.045,0,.06),'top',seg=1)
# The false front
y=-W-.15
while y<W+.15:
    w=min(r(.18,.24),W+.15-y); t=5.35+(.42 if abs(y+w/2)<3.7 else 0)+r(-.015,.015); b=4.2+r(-.02,.02); board('out',(.035,w-.005,t-b),(.075+r(-.003,.003),y+w/2,(t+b)/2),'teal',seg=.7,cut=.004,grain=2); y+=w
board('out',(.18,7.6,.11),(.09,0,5.82),'top',seg=.8); board('out',(.13,2*W+.4,.11),(.11,0,4.24),'top',seg=.8)
for s in(-1,1): board('out',(.16,1.2,.09),(.09,s*4.45,5.39),'top',seg=.8); board('out',(.12,.10,.5),(.09,s*3.78,5.58),'top'); board('out',(.09,.09,1.7),(-.45,s*2.7,4.95),'beam',turn=(0,.55,0),grain=2)
for s in(-1,1): lathe('out',[(.0,.0),(.09,.0),(.09,.03),(.04,.06),(.06,.12),(.09,.18),(.06,.25),(0,.29)],(.09,s*3.75,5.87),'rust',14)
board('out',(.05,6.6,1.3),(.125,0,4.98),'beam',grain=1,seg=1,cut=.012); sign('out',[(.156,-3.2,4.385),(.156,3.2,4.385),(.156,3.2,5.575),(.156,-3.2,5.575)],'storename')
for yy in(-2.1,0,2.1): rod('out',[(.08,yy,5.72),(.3,yy,5.95),(.62,yy,5.97),(.78,yy,5.85),(.8,yy,5.76)],.016,'rust',8); lathe('out',[(.03,.16),(.05,.12),(.19,.0),(.2,-.012),(.18,-.005),(.04,.1)],(.8,yy,5.62),'rust',18); lathe('out',[(.0,.0),(.045,.02),(.05,.05),(.03,.09)],(.8,yy,5.61),'top',10,glow=7)
# Roof
o=.25
for y0 in np.arange(-W-o,W+o-.01,1.1):
    y1=min(y0+1.13,W+o)
    for x0,x1,l in((-.02,-3.0,.0),(-2.9,-6.0,.006),(-5.9,-D-.3,.012)): z=lambda x:roof(x)+.118-l+r(-.006,.006); world_sheet('out',[(x1,y0,z(x1)),(x0,y0,z(x0)),(x0,y1,z(x0)),(x1,y1,z(x1))],'roof',1,0)
for s in(-1,1): board('out',(D+.3,.035,.17),(-D/2-.15,s*(W+o-.02),roof(-D/2-.15)+.04),'top',turn=(0,-.075,0),seg=1)
board('out',(.035,2*W+2*o,.17),(-D-.3,0,roof(-D-.3)+.04),'top',seg=1)
# Windows: big panes for big hopes
for a,b,c,d in WIN: window(a,b,c,d,(0,0,0),math.pi/2,3,2,out='top',inn='top')
window(*LEFT,(0,-W,0),0,2,2,out='top',inn='top'); window(-RIGHT[1],-RIGHT[0],RIGHT[2],RIGHT[3],(0,W,0),math.pi,3,1,out='top',inn='top')
for s in(-1,1): board('out',(TH+.1,.09,DOOR[3]-F+.1),(-TH/2+.02,s*.99,(DOOR[3]+F)/2),'top',grain=2,seg=.6); board('out',(.05,.15,DOOR[3]-F+.15),(.05,s*1.09,(DOOR[3]+F)/2+.05),'top',grain=2,seg=.6)
board('out',(TH+.1,2.15,.10),(-TH/2+.02,0,DOOR[3]+.03),'top',seg=.6); board('out',(.06,2.5,.16),(.055,0,DOOR[3]+.13),'top',seg=.6); board('out',(TH+.2,1.9,.03),(-TH/2-.03,0,F+.008),'rust',seg=.6)
# Two glass doors on springs, each made around its hinge, at y=0
for n,s in(('doorL',1),('doorR',-1)):
    w=.925; h=2.36; f=lambda y:s*y
    for y in(.05,w-.05): board(n,(.045,.10,h),(0,f(y),h/2),'top',grain=2,seg=.6)
    for z,q in((.13,.26),(.98,.10),(h-.07,.14)): board(n,(.044,w-.1,q),(0,f(w/2),z),'top',grain=1)
    board(n,(.022,w-.18,.68),(0,f(w/2),.6),'teal',seg=.5,grain=1)
    for x in(-1,1): rod(n,[(x*.02,f(w-.14),1.16),(x*.07,f(w-.14),1.18),(x*.07,f(w-.14),1.46),(x*.02,f(w-.14),1.48)],.012,'rust',8)
    sheet('glassL' if s>0 else 'glassR',[(0,f(.1),1.03),(0,f(w-.1),1.03),(0,f(w-.1),h-.14),(0,f(.1),h-.14)],'top',uv=[(0,0),(1,0),(1,1),(0,1)])
    if s>0: sign(n,[(.012,.2,1.72),(.012,.74,1.72),(.012,.74,1.86),(.012,.2,1.86)],'open3'); board(n,(.012,.56,.16),(.003,.47,1.79),'top')
lathe('in',[(.0,.10),(.012,.10),(.03,.07),(.035,.03),(.05,.0),(.045,.0),(.0,.06)],(-.3,.55,2.52),'rust',12); rod('in',[(-.18,.55,2.66),(-.3,.55,2.7),(-.3,.55,2.61)],.006,'rust',6) # the bell
# ── The boardwalk, and an awning over it ──
PX=1.7
for i in range(9): board('out',(.184,2*W,.035),(.1+i*.189,0,F-.018+r(-.003,.003)),'porch',grain=1,seg=.8)
board('out',(.04,2*W,.16),(PX+.05,0,F-.1),'top',seg=1); board('out',(.34,2.5,.09),(PX+.27,0,.045),'porch',grain=1,seg=.8)
A0,A1=(.1,3.42),(2.0,2.72); S=.35; n=int(round((2*W-.1)/S))
for i in range(n):
    y0=-W+.05+i*S; m='curtain' if i%2 else 'cloth'; K=5
    for k in range(K):
        q=lambda t:(A0[0]+(A1[0]-A0[0])*t,A0[1]+(A1[1]-A0[1])*t-.07*math.sin(math.pi*t)); (xa,za),(xb,zb)=q(k/K),q((k+1)/K)
        sheet('out',[(xa,y0,za),(xb,y0,zb),(xb,y0+S,zb),(xa,y0+S,za)],m); sheet('out',[(xa,y0+S,za-.004),(xb,y0+S,zb-.004),(xb,y0,zb-.004),(xa,y0,za-.004)],m)
    N_=8; c=[(y0+S*j/N_,-.17-.09*math.sin(math.pi*j/N_)) for j in range(N_+1)]
    for (ya,da),(yb,db) in zip(c,c[1:]):
        for fl in(0,1): P=[(A1[0]+.005,ya,A1[1]+da),(A1[0]+.005,yb,A1[1]+db),(A1[0],yb,A1[1]),(A1[0],ya,A1[1])]; sheet('out',P[::-1] if fl else P,m)
rod('out',[(A1[0]-.01,-W+.05,A1[1]-.012),(A1[0]-.01,W-.05,A1[1]-.012)],.016,'rust',8)
for yy in(-W+.1,-1.45,1.45,W-.1): rod('out',[(.08,yy,2.62),(1.98,yy,A1[1]-.02)],.013,'rust',8); lathe('out',[(0,0),(.05,.0),(.05,.02),(0,.02)],(.08,yy,2.61),'rust',8)
for s in(-1,1): thing('out','industrial_wall_lamp',(.055,s*1.32,2.25),yaw=math.pi/2,keep=.4); lathe('out',[(.0,-.1),(.05,-.06),(.055,.05),(.0,.09)],(.115,s*1.32,2.26),'top',10,glow=6)
# What's too heavy to steal
thing('out','standing_chalkboard_01',(2.3,-1.8,0),yaw=math.pi/2+.35,keep=.5); 
with Frame((2.3,-1.8,0),(0,0,math.pi/2+.35)):
    for s in(-1,1):
        P=[(-.36,-.335,.35),(.38,-.335,.35),(.38,-.11,1.32),(-.36,-.11,1.32)]; P=[(p[0],p[1]-.018,p[2]) for p in P]; sign('out',P if s<0 else [(-p[0]+.02,-p[1],p[2]) for p in P],'sale')
with Frame((.62,3.0,F),(0,0,math.pi/2)):   # a market stand
    for x in(-.85,.85): board('out',(.06,.06,.62),(x,-.24,.31),'beam',grain=2); board('out',(.06,.06,.9),(x,.24,.45),'beam',grain=2)
    board('out',(1.8,.62,.03),(0,0,.70),'worn',turn=(.42,0,0),grain=0)
    with Frame((0,0,.72),(.42,0,0)):
        for i,x in enumerate((-.6,0,.6)):
            for a,b,c,d in((0,-.27,.54,.02),(0,.27,.54,.02)): board('out',(c,d,.13),(x+a,b,.065),'worn',grain=0)
            for s in(-1,1): board('out',(.02,.54,.13),(x+s*.27,0,.065),'worn',grain=1)
            if i!=1:
                for a in range(5):
                    for b in range(5): thing('out','food_apple_01',(x-.2+a*.1+r(-.008,.008),-.2+b*.1+r(-.008,.008),.04+r(0,.02)),yaw=r(0,6),keep=.018,scale=1.05)
            else:
                for a in range(3): thing('out','bananas',(x-.42+a*.16,-.12+a*.1,.1),yaw=.25*a,keep=.05,only=('bunch',),scale=1.15)
    board('out',(.03,.03,.5),(-.82,.24,1.0),'beam',grain=2); board('out',(.03,.03,.5),(.82,.24,1.0),'beam',grain=2); board('out',(1.7,.02,.26),(0,.24,1.2),'beam'); sign('out',[(-.42,.228,1.085),(.42,.228,1.085),(.42,.228,1.32),(-.42,.228,1.32)],'fresh')
thing('out','wine_barrel_01',(.6,-3.0,F),yaw=.4,keep=.2); thing('out','picke_dirty_01',(.55,-3.05,F+1.05),yaw=.6,tilt=(math.pi+.08,.05),keep=.25); thing('out','rusted_spade_01',(.68,-2.9,F+.75),yaw=1.2,tilt=(.1,-.12),keep=.1); thing('out','sledgehammer_01',(.62,-3.12,F+1.02),yaw=2.2,tilt=(.05,.12),keep=.4)
thing('out','propane_tank',(.45,-4.35,F),yaw=.6,keep=.2); thing('out','propane_tank',(.45,-3.92,F),yaw=2.6,keep=.2); thing('out','propane_tank',(.85,-4.2,F),yaw=1.6,keep=.2)
thing('out','garden_gnome',(1.35,4.4,F),yaw=math.pi/2+.3,keep=.12)
thing('out','wooden_crate_02',(-1.4,-W-.45,0),yaw=1.7,keep=.4); thing('out','cardboard_box_01',(-2.4,-W-.4,0),yaw=.4,keep=.03,scale=1.3); thing('out','cardboard_box_01',(-2.9,-W-.45,0),yaw=1.2,keep=.03,scale=1.2); thing('out','metal_trash_can',(-4.2,-W-.5,0),only=('rust',),keep=.4); thing('out','exterior_aircon_unit',(-3.6,W+.24,1.9),yaw=math.pi,only=('ruste',),keep=.25)
rod('out',[(-1.6,W+.06,.0),(-1.6,W+.06,3.9),(-1.3,W+.06,4.15),(-1.3,W+.06,4.3)],.03,'rust',8)
# ── Inside ──
def inner(place,a,b,holes):
    m=WHERE['cream']['meters']
    for x0,x1,z0,z1 in rects(a,b,F,CE,holes): part('room').quad([place(x0,z0),place(x1,z0),place(x1,z1),place(x0,z1)],[(x/m,(z-F)/m) for x,z in((x0,z0),(x1,z0),(x1,z1),(x0,z1))],WHERE['cream']['layer'])
REF=(2.35,3.75,1.1,2.25)
inner(lambda y,z:(-TH,-y,z),-W+TH,W-TH,[(-b,-a,c,d) for a,b,c,d in[DOOR]+WIN]); inner(lambda y,z:(SX,y,z),-W+TH,W-TH,[REF])
inner(lambda x,z:(-x,-W+TH,z),TH,D-TH,[(-LEFT[1],-LEFT[0],LEFT[2],LEFT[3])]); inner(lambda x,z:(x,W-TH,z),SX,-TH,[RIGHT])
world_sheet('room',[(SX,-W+TH,F),(-TH,-W+TH,F),(-TH,W-TH,F),(SX,W-TH,F)],'checks',1,0); world_sheet('room',[(SX,W-TH,CE),(-TH,W-TH,CE),(-TH,-W+TH,CE),(SX,-W+TH,CE)],'white',1,0)
for s in(-1,1): board('in',(D-2*TH,.025,.14),(-D/2,s*(W-TH-.01),F+.07),'top',seg=.8); board('in',(D-2*TH,.05,.10),(-D/2,s*(W-TH-.02),CE-.05),'top',seg=.8)
board('in',(.025,2*W-2*TH,.14),(SX+.01,0,F+.07),'top',seg=.8,grain=1); board('in',(.05,2*W-2*TH,.10),(SX+.02,0,CE-.05),'top',seg=.8,grain=1); board('in',(.05,2*W-2*TH,.10),(-TH-.02,0,CE-.05),'top',seg=.8,grain=1)
for s in(-1,1): board('in',(.025,W-TH-1.05,.14),(-TH-.01,s*(1.05+(W-TH-1.05)/2),F+.07),'top',seg=.8,grain=1)
for x in(-2.9,-5.9): board('in',(.15,2*W-2*TH,.14),(x,0,CE-.06),'beam',seg=.5,cut=.012,grain=1)
HANG=[(-2.6,-3.6),(-2.6,-.5),(-2.2,2.6),(-5.2,2.2)]
for x,y in HANG+[(-7.3,-1.0)]: thing('in','hanging_industrial_lamp',(x,y,CE-.02),keep=.16,scale=(.85,.85,.7),yaw=r(0,6),glow={'hanging_industrial_lamp_glass':5},skip=('keepglass',)); lathe('in',[(0,-.05),(.045,-.03),(.05,.03),(.02,.09)],(x,y,CE-.02-.89),'top',10,glow=7)
# ── Goods ──
LAB=('beans','water3','soup','paste')
def can(to,at,label=None,s=1.,turn=0):
    q=.042*s; h=.115*s; lathe(to,[(q,.0),(q*1.03,.005),(q,.012),(q,h-.01),(q*1.02,h),(q*.94,h-.004),(0,h-.004)],at,'shutter',9); wrap(to,at,q+.0012,.014*s,h-.014*s,label or R.choice(LAB),turn=turn,arc=4.2,k=5)
def carton(to,at,size,mat,cell=None,yaw=0):
    """A box with a label on its front, which looks to -y."""
    w,d,h=size
    with Frame(at,(0,0,yaw)):
        board(to,(w,d,h),(0,0,h/2),mat,cut=.002)
        if cell: sign(to,[(-w*.47,-d/2-.001,h*.05),(w*.47,-d/2-.001,h*.05),(w*.47,-d/2-.001,h*.95),(-w*.47,-d/2-.001,h*.95)],cell)
GOODS=[('lubricant_spray',.075,0.08),('all_purpose_cleaner',.19,0.05),('multi_cleaner_5_litre',.24,0.06),('leather_cleaner_can',.10,0.1),('cleaner_tin_01',.10,0.08),('oil_tin',.18,0.1),('spray_paint_bottles',.085,0.08),('can_rusted',.14,0.06),('pot_enamel_01',.30,0.035),('modified_thermos',.17,0.035),('vintage_electric_kettle',.36,0.025),('metal_jerrycan_green',.22,0.06),('alarm_clock_01',.17,0.04),('plastic_jerrycan',.3,0.05),('rubber_duck_toy',.26,0.05),('binoculars',.2,0.025),('vintage_oil_lamp',.26,0.06),('watering_can_metal_01',.26,0.03)]
def one(to,n,at,yaw):
    k=next(g[2] for g in GOODS if g[0]==n); skip=('dirty',) if n=='spray_paint_bottles' else ('mat:vintage_oil_lamp_flame','flame') if n=='vintage_oil_lamp' else ()
    off=(.045,0,0) if n=='spray_paint_bottles' else (0,0,.012) if n=='binoculars' else (0,0,0)
    with Frame(at,(0,0,yaw)): thing(to,n,off,keep=k,skip=skip)
def stock(to,x0,x1,z,plan,depth=1):
    """A row on a shelf, from x0 to x1 in its own space; fronts look to -y. plan: names, 'cans', 'lunch', 'choco', 'gap'."""
    x=x0; i=0
    while x<x1-.06:
        k=plan[i%len(plan)]; i+=1
        if k=='gap': x+=r(.08,.22); continue
        if k.startswith('can '):
            lab=k[4:] or R.choice(LAB); n=R.randint(3,5)
            for j in range(n):
                if x+.09>x1: break
                for q in range(depth): can(to,(x+.045,-.02+q*.095,z),lab,turn=-math.pi/2+r(-.35,.35)); 
                if R.random()<.55: can(to,(x+.045,-.02+r(-.004,.004),z+.115),lab,turn=-math.pi/2+r(-.4,.4))
                x+=.093
        elif k in('lunch','choco'):
            for j in range(R.randint(1,3)):
                if x+.24>x1: break
                for q in range(R.randint(1,3)): carton(to,(x+.12,r(-.01,.01),z+q*.082),(.22,.16,.08) if k=='choco' else (.22,.15,.08),'panel' if k=='choco' else 'rust',k,r(-.06,.06))
                x+=.245
        else:
            w=next(g[1] for g in GOODS if g[0]==k); n=1 if w>.2 else R.randint(2,3)
            for j in range(n):
                if x+w>x1: break
                one(to,k,(x+w/2,r(-.01,.015),z),r(-.25,.25)); x+=w+.012
        x+=r(.01,.05)
# The wall behind the counter: five shelves
Y0,Y1=-4.5,1.7
for y in(Y0,-2.45,-.4,Y1): board('in',(.34,.04,2.55),(SX+.17,y,F+1.275),'panel',grain=2,seg=.7)
for z in(.10,.62,1.12,1.60,2.06,2.53): board('in',(.36,Y1-Y0,.03),(SX+.18,(Y0+Y1)/2,F+z),'panel',grain=1,seg=.7)
board('in',(.02,Y1-Y0,2.45),(SX+.012,(Y0+Y1)/2,F+1.3),'worn',grain=2,seg=.8); board('in',(.40,Y1-Y0+.08,.10),(SX+.19,(Y0+Y1)/2,F+2.60),'top',grain=1,seg=.8)
PL=[(.115,['cardboard','plastic_jerrycan','metal_jerrycan_green','gap']),(.635,['multi_cleaner_5_litre','pot_enamel_01','gap','vintage_electric_kettle','all_purpose_cleaner','oil_tin']),(1.135,['can beans','can soup','lubricant_spray','can water3','cleaner_tin_01','can paste']),(1.615,['lunch','modified_thermos','can soup','alarm_clock_01','choco','spray_paint_bottles','can beans']),(2.075,['vintage_oil_lamp','gap','rubber_duck_toy','leather_cleaner_can','binoculars','can_rusted'])]
for z,plan in PL:
    for a,b in((Y0,-2.45),(-2.45,-.4),(-.4,Y1)):
        with Frame((SX+.17,0,F+z),(0,0,math.pi/2)):
            if plan[0]=='cardboard':
                x=a+.3
                while x<b-.25: thing('in','cardboard_box_01',(x,.02,0),yaw=math.pi/2+r(-.1,.1),keep=.025,scale=(.95,.95,r(.95,1.25))); x+=.6
            else: k=R.randrange(len(plan)); stock('in',a+.04,b-.03,0,plan[k:]+plan[:k])
thing('in','vintage_suitcase',(SX+.2,-3.4,F+2.65),yaw=math.pi/2,only=('suitcase_01',),keep=.12) ; thing('in','wooden_crate_02',(SX+.24,-1.4,F+2.65),yaw=.05,keep=.3,scale=.75); thing('in','Megaphone_01',(SX+.2,.4,F+2.85),yaw=2.6,keep=.12); thing('in','plastic_crate_02',(SX+.22,1.15,F+2.65),yaw=1.5,keep=.2,scale=.8)
# The counter: she comes with it
CX,CY0,CY1=-6.15,-3.5,1.35
board('in',(.66,CY1-CY0+.12,.05),(CX,(CY0+CY1)/2,F+1.0),'top',grain=1,seg=.8,cut=.012)
y=CY0
while y<CY1-.02: w=min(.17,CY1-y); board('in',(.02,w-.004,.92),(CX+.28,y+w/2,F+.51),'panel',grain=2,seg=.6); y+=w
for y in(CY0,CY1): board('in',(.56,.03,.96),(CX,y,F+.49),'panel',grain=2,seg=.6)
board('in',(.05,CY1-CY0,.12),(CX+.29,(CY0+CY1)/2,F+.08),'top',grain=1,seg=.8); board('in',(.05,CY1-CY0+.04,.07),(CX+.29,(CY0+CY1)/2,F+.93),'top',grain=1,seg=.8)
Z=F+1.027
thing('in','CashRegister_01',(CX+.02,.35,Z),yaw=-math.pi/2,keep=.35,scale=.9)
def card(at,w,h,cell,yaw=math.pi/2,lean=.22):
    """A card that stands on a table. Seen from +x, unless turned."""
    with Frame(at,(0,0,yaw)):
        P=[(-w/2,-.0,0),(w/2,-.0,0),(w/2,h*lean,h),(-w/2,h*lean,h)]; sign('in',P,cell); sheet('in',[(p[0],p[1]+.004,p[2]) for p in(P[1],P[0],P[3],P[2])],'cloth'); sheet('in',[(w/2,h*lean*2,0),(-w/2,h*lean*2,0),(-w/2,h*lean,h),(w/2,h*lean,h)],'cloth')
card((CX+.2,-.55,Z),.24,.18,'looking'); card((CX+.18,-2.9,Z),.24,.18,'bags'); card((CX+.12,-1.3,Z),.2,.27,'form27',yaw=math.pi/2+.2)
for i in range(6): board('in',(.30,.22,.006),(CX+.02+r(-.01,.01),-2.6,Z+.004+i*.0065),'beam',turn=(0,0,r(-.05,.05)),cut=.001)
for i in range(4): carton('in',(CX+.12,-1.9+r(-.01,.01),Z+i*.055),(.26,.2,.053),'panel','choco' if i==3 else None,math.pi/2+r(-.08,.08))
thing('in','boombox',(CX-.05,-3.2,Z),yaw=math.pi/2-.3,keep=.35,scale=.8); thing('in','alarm_clock_01',(CX-.1,.95,Z),yaw=math.pi/2+.3,keep=.2)
# Flowers, plastic, eternal
def flowers(at,n=9,h=.42):
    lathe('in',[(0,0),(.07,.0),(.10,.2),(.095,.2),(.066,.015),(0,.015)],at,'shutter',12)
    for i in range(n):
        a=r(0,6.28); q=r(.03,.13); tip=(at[0]+q*math.cos(a),at[1]+q*math.sin(a),at[2]+h*r(.8,1.1)); rod('in',[(at[0]+r(-.03,.03),at[1]+r(-.03,.03),at[2]+.05),(at[0]+q*.5*math.cos(a),at[1]+q*.5*math.sin(a),at[2]+h*.55),tip],.003,'curtain',4); m=R.choice(('redpeel','rust','cloth','curtain') if i%4==0 else ('redpeel','cloth','redpeel'))
        with Frame(tip,(r(-.5,.5),r(-.5,.5),r(0,6))):
            for j in range(6): b=j*math.pi/3; sheet('in',[(0,0,0),(.022*math.cos(b-.5),.022*math.sin(b-.5),.012),(.045*math.cos(b),.045*math.sin(b),.006),(.022*math.cos(b+.5),.022*math.sin(b+.5),.012)],m,scale=.3); 
            lathe('in',[(0,.0),(.011,.004),(.009,.016),(0,.02)],(0,0,0),'top',6)
flowers((CX+.05,-.9,Z))
# Refunds
a,b,c,d=REF
sheet('in',[(SX-.03,a,c),(SX-.03,b,c),(SX-.03,b,d),(SX-.03,a,d)],'shutter')
for y in(a,b): board('in',(.09,.10,d-c+.2),(SX+.01,y,(c+d)/2),'top',grain=2)
board('in',(.09,b-a+.2,.10),(SX+.01,(a+b)/2,d+.03),'top',grain=1); board('in',(.34,b-a+.24,.04),(SX+.14,(a+b)/2,c-.02),'top',grain=1)
board('in',(.03,1.5,.46),(SX+.03,(a+b)/2,2.62),'beam',grain=1); sign('in',[(SX+.047,a,2.41),(SX+.047,b,2.41),(SX+.047,b,2.83),(SX+.047,a,2.83)],'refunds'); sign('in',[(SX-.024,a+.35,1.45),(SX-.024,b-.35,1.45),(SX-.024,b-.35,1.75),(SX-.024,a+.35,1.75)],'back5')
rod('in',[(SX+.2,a+.2,c+.01),(SX+.2,a+.2,c+.04)],.03,'rust',10); sign('in',[(SX+.012,3.95,1.35),(SX+.012,4.6,1.35),(SX+.012,4.6,2.2),(SX+.012,3.95,2.2)],'warranty')
sign('in',[(-5.0,-W+TH+.012,2.1),(-5.8,-W+TH+.012,2.1),(-5.8,-W+TH+.012,2.52),(-5.0,-W+TH+.012,2.52)],'month')
# The wall of axes. Business has been good
AY=-W+TH; board('in',(3.0,.025,1.3),(-3.0,AY+.013,1.95),'beam',grain=0,seg=.6); board('in',(3.1,.05,.06),(-3.0,AY+.025,2.62),'top'); board('in',(3.1,.05,.06),(-3.0,AY+.025,1.28),'top')
sign('in',[(-2.62,AY+.03,2.33),(-3.38,AY+.03,2.33),(-3.38,AY+.03,2.58),(-2.62,AY+.03,2.58)],'axes'); sign('in',[(-3.5,AY+.03,1.45),(-3.95,AY+.03,1.45),(-3.95,AY+.03,1.62),(-3.5,AY+.03,1.62)],'sold')
for i in range(12):
    x=-1.7-i*.235; z=1.95; kind=['wooden_axe','wooden_axe_02',None,None,'hatchet',None,None,None,'wooden_axe',None,'hatchet',None][i]
    for e in(-.05,.05): rod('in',[(x+e,AY+.02,z+.12),(x+e,AY+.10,z+.125)],.006,'rust',6)
    if kind: thing('in',kind,(x,AY+.06,1.90 if kind=='hatchet' else 1.74),yaw=math.pi/2 if i%2 else -math.pi/2,keep=.18 if kind!='hatchet' else .1)
thing('in','wooden_ladder',(-7.3,-4.35,F),yaw=.0,keep=.25)
thing('in','wine_barrel_01',(-1.0,-4.3,F),yaw=.4,keep=.2); thing('in','wooden_broom',(-.95,-4.35,F+1.0),yaw=.5,tilt=(.05,.06),keep=.12); thing('in','wooden_broom',(-1.12,-4.22,F+1.02),yaw=2.0,tilt=(-.06,-.05),keep=.12); thing('in','rusted_spade_01',(-1.0,-4.18,F+.72),yaw=2,tilt=(.12,.03),keep=.08)
# Shelves in the middle
RY_=-2.35
for i,x in enumerate((-2.0,-2.93,-3.86)):
    thing('in','worn_metal_rack',(x,RY_,F),yaw=0,keep=.12)
RACK=(.43,.92,1.41,1.90)
for s in(-1,1):
    for j,z in enumerate(RACK):
        with Frame((-2.93,RY_,F),(0,0,0 if s<0 else math.pi)):
            with Frame((0,-.13,0)): stock('in',-1.34,1.34,z+.003,[['multi_cleaner_5_litre','plastic_jerrycan','gap','metal_jerrycan_green','oil_tin'],['can beans','can soup','can_rusted','all_purpose_cleaner','can paste','pot_enamel_01'],['lunch','can water3','lubricant_spray','spray_paint_bottles','choco','cleaner_tin_01','leather_cleaner_can'],['watering_can_metal_01','gap','vintage_oil_lamp','gap','rubber_duck_toy','modified_thermos']][j],1)
for x,n in((-1.8,'cardboard_box_01'),(-2.45,'plastic_crate_02'),(-3.1,'cardboard_box_01'),(-3.9,'wooden_crate_01')): thing('in',n,(x,RY_,F),yaw=r(-.12,.12),keep=.05 if n[0]=='c' else .3,scale=1.1 if n[0]=='c' else 1)
for i in range(3): thing('in','cement_bag',(-4.85+r(-.03,.03),RY_+r(-.03,.03),F+i*.165),yaw=r(-.08,.08),keep=.5)
sign('in',[(-1.525,RY_-.29,1.02),(-1.525,RY_+.29,1.02),(-1.525,RY_+.29,1.26),(-1.525,RY_-.29,1.26)],'break3'); board('in',(.012,.62,.28),(-1.535,RY_,1.14),'top',grain=1)
# The window on the left: today's bargains
board('in',(.62,2.7,.04),(-.55,-2.95,F+.55),'worn',grain=1,seg=.7); board('in',(.02,2.7,.52),(-.85,-2.95,F+.27),'cream',grain=2)
for n,y,z,k,a in(('Television_01',-3.75,.57,.4,math.pi/2),('Megaphone_01',-2.95,.76,.12,-.4),('vintage_electric_kettle',-2.55,.57,.08,1.9),('rubber_duck_toy',-2.1,.57,.2,math.pi/2+.3),('alarm_clock_01',-1.85,.57,.2,math.pi/2)): thing('in',n,(-.5,y,F+z),yaw=a,keep=k)
card((-.36,-3.25,F+.57),.42,.28,'sale')
# The window on the right: the tuxedo
UX,UY=-.95,3.1
lathe('in',[(0,.0),(.46,.0),(.46,.10),(.43,.12),(0,.12)],(UX,UY,F),'top',28)
suit('suit',(0,0,0),yaw=math.pi/2)
card((UX+.42,UY-.62,F),.36,.45,'tux',yaw=math.pi/2,lean=.1); card((UX+.30,UY-.62,F),.36,.45,'tux',yaw=-math.pi/2,lean=.1)
# Fashion
TX,TY=-3.0,2.45
with Frame((TX,TY,F)): thing('in','painted_wooden_table',(0,0,0),scale=(.8,.8,.80),keep=1); 
TZ=F+.96*.80
def hardhat(at,yaw=0):
    with Frame(at,(0,0,yaw)):
        K=14; pr=[(.135,.0),(.138,.02),(.132,.06),(.112,.10),(.075,.13),(.03,.145),(0,.147)]; PP=part('in'); x,y,ww,hh=WHERE['sign3']['cells']['hats']; u,v=x+ww*.03,1-y-hh*.5
        def q4(P): PP.quad([T(p) for p in P],[(u,v),(u+.004,v),(u+.004,v+.004),(u,v+.004)][:len(P)],WHERE['sign3']['layer'])
        P3=lambda i,j:(pr[i][0]*math.cos(2*math.pi*j/K),pr[i][0]*1.22*math.sin(2*math.pi*j/K),pr[i][1])
        for i in range(len(pr)-1):
            for j in range(K):
                P=[P3(i,j),P3(i,j+1),P3(i+1,j+1),P3(i+1,j)]; P=P[:3] if i==len(pr)-2 else P; o_=len(PP.f); q4(P); NORMALS[('in',o_)]=[tuple((Frame.M.to_3x3()@Vector((p[0],p[1]/1.4,p[2]*.8+.02))).normalized()) for p in P]
        for j in range(K):
            f_=lambda j,e:((.135+e)*math.cos(2*math.pi*j/K),(.165+e*(2.3 if math.sin(2*math.pi*j/K)<-.3 else 1))*math.sin(2*math.pi*j/K),.004-e*.2); q4([f_(j,.022),f_(j+1,.022),f_(j+1,0),f_(j,0)]); q4([f_(j,0),f_(j+1,0),f_(j+1,.022),f_(j,.022)])
        for s in(-.03,.03): rod('in',[(s,-.15,.06),(s,-.10,.125),(s,0,.152),(s,.10,.125),(s,.15,.06)],.007,'cloth',5)
for i in range(3):
    for j in range(3-i): hardhat((TX-.68+(i*.5+j)*.33,TY+.07,TZ+i*.142),yaw=r(-.2,.2)+math.pi)
card((TX-.40,TY-.33,TZ),.34,.15,'hats',yaw=0)
card((TX+.62,TY+.02,TZ),.42,.42,'tache',yaw=.15,lean=.3)
def shades(at,yaw=0):
    with Frame(at,(0,0,yaw)):
        for s in(-1,1): rod('in',[(s*.034+.028*math.cos(a)*1.0,-.0,.028+.021*math.sin(a)) for a in np.linspace(0,2*math.pi,11)],.0028,'top',5); sheet('in',[(s*.034-.024,-.001,.010),(s*.034+.024,-.001,.010),(s*.034+.022,-.001,.045),(s*.034-.022,-.001,.045)],'top'); rod('in',[(s*.062,0,.034),(s*.066,.07,.034),(s*.063,.13,.022)],.0025,'top',5)
        rod('in',[(-.008,0,.034),(.008,0,.034)],.003,'top',5)
for i in range(5): shades((TX+.08+(i%3)*.17,TY-.16+(i//3)*.17,TZ+.004),r(-.4,.4))
card((TX+.25,TY-.35,TZ),.34,.15,'shades',yaw=.05)
thing('in','fishermans_hat',(TX+.3,TY+.24,TZ+.03),yaw=.4,keep=.1); thing('in','fishermans_hat',(TX+.31,TY+.23,TZ+.075),yaw=1.4,keep=.1)
# The shelf on the right
with Frame((-6.1,W-TH-.31,F)): thing('in','wooden_bookshelf_worn',(0,0,0),keep=.12); [stock('in',-.60,.60,z,p) for z,p in((.12,['vintage_electric_kettle','pot_enamel_01']),(.40,['choco','lunch','gap']),(.68,['lunch','choco']),(.97,['can soup','can beans','modified_thermos']),(1.29,['cleaner_tin_01','can paste','oil_tin']),(1.67,['alarm_clock_01','binoculars','leather_cleaner_can']))]
# The fitting room. Somebody's been in there since spring
BX0,BX1,BY=-4.85,-3.65,3.55
rod('in',[(BX0,W-TH-.02,2.35),(BX0,BY,2.35),(BX1,BY,2.35),(BX1,W-TH-.02,2.35)],.016,'rust',8); [rod('in',[(x,BY,2.35),(x,BY,CE)],.008,'rust',6) for x in(BX0,BX1)]
drape('in',[(BX0,W-TH-.03),(BX0,BY+.06)],.52,2.33,'curtain',wave=.16,deep=.04); drape('in',[(BX0+.05,BY),(BX1-.03,BY)],.52,2.33,'curtain',wave=.16,deep=.04); drape('in',[(BX1,BY+.06),(BX1,W-TH-.03)],.52,2.33,'curtain',wave=.16,deep=.04)
with Frame((-4.25,4.0,F),(0,0,0)): thing('in','rubber_boots',(.3,0,0),keep=.05,skip=('dirt',),yaw=0)
board('in',(.62,.02,.44),((BX0+BX1)/2,BY-.03,2.66),'beam'); sign('in',[((BX0+BX1)/2-.28,BY-.042,2.47),((BX0+BX1)/2+.28,BY-.042,2.47),((BX0+BX1)/2+.28,BY-.042,2.85),((BX0+BX1)/2-.28,BY-.042,2.85)],'fitting')
sign('in',[(-3.3,W-TH-.012,1.75),(-2.1,W-TH-.012,1.75),(-2.1,W-TH-.012,2.04),(-3.3,W-TH-.012,2.04)],'fits')
# Baskets by the door, cameras everywhere
for i in range(4): thing('in','plastic_crate_02',(-.72,1.38,F+i*.075),yaw=r(-.1,.1)+1.57,keep=.2,scale=.85)
flowers((TX-.95,TY+.75,F),14,.62); flowers((TX-.65,TY+.95,F),11,.55)
for x,y,a in((-8.3,4.4,.6),(-.5,-4.45,math.pi+.8),(-.45,4.45,2.4)): thing('in','security_camera_01',(x,y,3.02),yaw=a,keep=.06)
sign('in',[(-TH-.012,1.45,2.9),(-TH-.012,.35,2.9),(-TH-.012,.35,3.35),(-TH-.012,1.45,3.35)],'morale')
thing('in','WetFloorSign_01',(-5.3,2.9,F),yaw=.6)
WARM=(1,.80,.56)
LAMPS=dict(inside=[(x,y,CE-1.12,120,WARM) for x,y in HANG]+[(-7.3,-1.0,CE-1.12,90,WARM)],porch=[(.27,-1.32,2.26,20,(1,.72,.42)),(.27,1.32,2.26,20,(1,.72,.42))],sign=[(.8,y,5.56,26,(1,.72,.42)) for y in(-2.1,0,2.1)])
HINGE=dict(doorL=(-.09,-.94,F+.01),doorR=(-.09,.94,F+.01),glassL=(-.09,-.94,F+.01),glassR=(-.09,.94,F+.01),suit=(UX,UY,F+.12))
VIEWS=dict(a=((-4.9,1.2,1.7),(-2.6,2.9,.9),1.0),b=((-3.6,1.1,1.6),(-1.0,3.2,1.0),1.0),c=((-4.0,-3.6,1.7),(-1.4,-2.0,1.0),1.2),d=((-3.0,-1.3,1.6),(-3.2,-4.7,1.6),1.3),e=((-4.6,-.9,1.7),(-7.6,-1.2,1.15),1.25),f=((3.6,2.4,1.5),(.3,3.2,1.0),1.0))
