# ROOMS: what the bunkhouse and the regional office share. A plain room, a front with a sign, two glass doors, and small things.
from kit import *
from shell import *
F,TH=.16,.18
WARM=(1,.72,.42); COOL=(.80,.93,1.0)
def room(W,D,CE,wall,floor,ceil,trim,front=(),step=1.9):
    """front: holes in the front wall (y0, y1, z0, z1)."""
    m=WHERE[wall]['meters']
    def inner(place,a,b,h):
        for x0,x1,z0,z1 in rects(a,b,F,CE,h): part('room').quad([place(x0,z0),place(x1,z0),place(x1,z1),place(x0,z1)],[(x/m,(z-F)/m) for x,z in((x0,z0),(x1,z0),(x1,z1),(x0,z1))],WHERE[wall]['layer'])
    inner(lambda y,z:(-TH,-y,z),-W+TH,W-TH,[(-b,-a,c,d) for a,b,c,d in front]); inner(lambda y,z:(-D+TH,y,z),-W+TH,W-TH,[]); inner(lambda x,z:(-x,-W+TH,z),TH,D-TH,[]); inner(lambda x,z:(x,W-TH,z),-D+TH,-TH,[])
    o=.04; a,b,c,d=-D+TH-o,-TH+o,-W+TH-o,W-TH+o   # floor and ceiling reach into the walls a little: where two edges only just meet, the outside glitters through
    world_sheet('room',[(a,c,F),(b,c,F),(b,d,F),(a,d,F)],floor,1,0); world_sheet('room',[(a,d,CE),(b,d,CE),(b,c,CE),(a,c,CE)],ceil,1,0)
    for s in(-1,1): board('in',(D-2*TH,.03,.18),(-D/2,s*(W-TH-.012),F+.05),trim,seg=.6)
    board('in',(.03,2*W-2*TH,.18),(-D+TH+.012,0,F+.05),trim,seg=.6,grain=1); x=-step*.8
    while x>-D+.4: board('in',(.14,2*W-2*TH,.14),(x,0,CE-.06),trim,seg=.6,cut=.012,grain=1); x-=step
def doors(half,top,mat,panel,lamp='brass',words=None):
    """Two glass doors on springs, each made around its hinge, at y=0. Returns where the hinges are."""
    w=half-.025; h=top-F-.03; g=lambda n,s:(lambda y:s*y)
    for n,s in(('doorL',1),('doorR',-1)):
        f=g(n,s)
        for y in(.05,w-.05): board(n,(.045,.10,h),(0,f(y),h/2),mat,grain=2,seg=.6)
        for z,q in((.13,.26),(.98,.10),(h-.07,.14)): board(n,(.044,w-.1,q),(0,f(w/2),z),mat,grain=1)
        board(n,(.022,w-.18,.68),(0,f(w/2),.6),panel,seg=.5,grain=1)
        for x in(-1,1): rod(n,[(x*.02,f(w-.14),1.16),(x*.07,f(w-.14),1.18),(x*.07,f(w-.14),1.46),(x*.02,f(w-.14),1.48)],.012,lamp,8)
        sheet('glassL' if s>0 else 'glassR',[(0,f(.1),1.03),(0,f(w-.1),1.03),(0,f(w-.1),h-.14),(0,f(.1),h-.14)],'top',uv=[(0,0),(1,0),(1,1),(0,1)])
        if words and s>0: sign(n,[(.012,.13,1.72),(.012,.79,1.72),(.012,.79,1.86),(.012,.13,1.86)],words); board(n,(.012,.68,.16),(.003,.46,1.79),mat)
    for s in(-1,1): board('out',(TH+.1,.09,top-F+.1),(-TH/2+.02,s*(half+.04),(top+F)/2),mat,grain=2,seg=.6); board('out',(.05,.15,top-F+.15),(.05,s*(half+.14),(top+F)/2+.05),mat,grain=2,seg=.6)
    board('out',(TH+.1,2*half+.25,.10),(-TH/2+.02,0,top+.03),mat,seg=.6); board('out',(.06,2*half+.6,.18),(.055,0,top+.14),mat,seg=.6); board('out',(TH+.2,2*half,.03),(-TH/2-.03,0,F+.008),'rust',seg=.6)
    # The same frame from inside: what's lit by the sky out there would be black in here
    for q in(-1,1): board('in',(.04,.14,top-F+.12),(-TH-.02,q*(half+.045),(top+F)/2+.05),mat,grain=2,seg=.5)
    board('in',(.04,2*half+.24,.15),(-TH-.02,0,top+.06),mat,grain=1,seg=.5)
    y=half-.01; return dict(doorL=(-.09,-y,F+.01),doorR=(-.09,y,F+.01),glassL=(-.09,-y,F+.01),glassR=(-.09,y,F+.01))
def front(W,D,H,wall,trim,DOOR,WIN,name,sw,ratio,porch,up=()):
    """Boards on all four sides, a false front with the building's name, a roof, windows, a porch floor. sw: how wide the sign is."""
    roof=lambda x:H-.1+.085*x; c=sw/2+.25
    siding('out',(0,-W,0),math.pi/2,2*W,lambda x:H,[(a+W,b+W,p,q) for a,b,p,q in[DOOR]+WIN+list(up)],mat=wall); siding('out',(-D,-W,0),0,D,lambda x:roof(x-D),[],mat=wall); siding('out',(0,W,0),math.pi,D,lambda x:roof(-x),[],mat=wall); siding('out',(-D,W,0),-math.pi/2,2*W,lambda x:roof(-D),[],mat=wall)
    for x,y in((0,-W),(0,W),(-D,-W),(-D,W)): t=H if x==0 else roof(x); board('out',(.17,.17,t),(x,y,t/2),trim,seg=.9,grain=2)
    for y in(-W,W): board('out',(D,.05,.22),(-D/2,y+math.copysign(.04,y),.1),trim,seg=1)
    board('out',(.06,2*W,.24),(.045,0,.06),trim,seg=1); y=-W-.15
    while y<W+.15:
        w=min(r(.18,.24),W+.15-y); t=H+1.0+(.38 if abs(y+w/2)<c else 0)+r(-.015,.015); b=H-.18; board('out',(.035,w-.005,t-b),(.075+r(-.004,.004),y+w/2,(t+b)/2),wall,seg=.7,cut=.004,grain=2); y+=w
    board('out',(.17,2*c+.1,.10),(.09,0,H+1.41),trim,seg=.8); board('out',(.12,2*W+.4,.12),(.11,0,H-.15),trim,seg=.8)
    for s in(-1,1): board('out',(.15,W+.2-c,.09),(.09,s*(W+.2+c)/2,H+1.04),trim,seg=.8); board('out',(.12,.10,.48),(.09,s*c,H+1.2),trim); board('out',(.09,.09,1.7),(-.45,s*c*.75,H+.55),'beam',turn=(0,.55,0),grain=2)
    sh=sw/ratio; z=H+.63-sh/2; board('out',(.05,sw+.2,sh+.14),(.125,0,H+.63),'beam',grain=1,seg=1,cut=.012); sign('out',[(.156,-sw/2,z),(.156,sw/2,z),(.156,sw/2,z+sh),(.156,-sw/2,z+sh)],name); lit=[]
    for yy in(-sw*.32,0,sw*.32): rod('out',[(.08,yy,H+1.38),(.3,yy,H+1.63),(.6,yy,H+1.65),(.78,yy,H+1.46)],.016,'rust',8); lathe('out',[(.03,.16),(.05,.12),(.19,.0),(.2,-.012),(.18,-.005),(.04,.1)],(.78,yy,H+1.32),'rust',18); lathe('out',[(.0,.0),(.045,.02),(.05,.05),(.03,.09)],(.78,yy,H+1.31),'top',10,glow=7); lit.append((.78,yy,H+1.26,26,WARM))
    o=.25
    for y0 in np.arange(-W-o,W+o-.01,1.1):
        y1=min(y0+1.13,W+o); cuts=[-.02]+[-D*k/3 for k in(1,2)]+[-D-.3]
        for k,(x0,x1) in enumerate(zip(cuts,cuts[1:])): q=lambda x:roof(x)+.118-.006*k+r(-.006,.006); world_sheet('out',[(x1-.05*(k<2),y0,q(x1)),(x0,y0,q(x0)),(x0,y1,q(x0)),(x1-.05*(k<2),y1,q(x1))],'roof',1,0)
    for s in(-1,1): board('out',(D+.3,.035,.17),(-D/2-.15,s*(W+o-.02),roof(-D/2-.15)+.04),trim,turn=(0,-.085,0),seg=1)
    board('out',(.035,2*W+2*o,.17),(-D-.3,0,roof(-D-.3)+.04),trim,seg=1)
    for a,b,p,q in WIN+list(up): window(a,b,p,q,(0,0,0),math.pi/2,3,3,out=trim,inn=trim)
    n=int(round(porch/.186))
    for i in range(n): board('out',(porch/n-.004,2*W,.035),(porch*(i+.5)/n,0,F-.018+r(-.003,.003)),'porch',grain=1,seg=.8)
    board('out',(.04,2*W,.16),(porch+.03,0,F-.1),trim,seg=1); board('out',(.34,2.4,.09),(porch+.24,0,.045),'porch',grain=1,seg=.8)
    return lit
def bedding(L=1.9,w=.84,z=0,blanket='olive',someone=False,at=(0,0),yaw=0,n=12):
    """Mattress, pillow at +y, and a blanket, over somebody or not."""
    with Frame((at[0],at[1],z),(0,0,yaw)):
        cushion('in',(w,L,.15),(0,0,.075),'cloth',e=.28,n=8); cushion('in',(w*.66,.34,.13),(r(-.03,.03),L/2-.2,.2),'cloth',e=.5,n=9)
        lump=lambda p:.34*max(0,1-(abs(p[0])/.49)**6)*(1 if p[1]<.55 else .8) if someone else 0
        size,mid=((w+.12,L*.80,.12),-L*.20) if someone else ((w+.1,L*.66,.12),-L*.15)
        cushion('in',size,(0,mid,.125),blanket,e=.22,n=n if not someone else n+4,bend=lambda p:(p[0]*(1+.02*math.sin(p[1]*9)),p[1]+.03*math.sin(p[0]*7),p[2]+(lump(p) if p[2]>0 else 0)+.012*math.sin(p[0]*11+p[1]*8)-(.10 if abs(p[0])>w*.49 else 0)))
def tube(x,y,CE,along=1,L=1.4):
    board('in',(L+.05,.2,.05) if along==0 else (.2,L+.05,.05),(x,y,CE-.045),'white',cut=.01)
    for s in(-1,1): a=(x-L/2,y+s*.05) if along==0 else (x+s*.05,y-L/2); b=(x+L/2,y+s*.05) if along==0 else (x+s*.05,y+L/2); rod('in',[(*a,CE-.095),(*b,CE-.095)],.018,'cloth',8,glow=7)
def on_wall(cell,where,a,z,w,h,face,frame=None,glow=0,to='in'):
    """A sign on a wall. face: which way it looks (+x, -x, +y, -y). a: its middle along the wall, z: its lower edge."""
    P={'+x':[(where,a-w/2,z),(where,a+w/2,z),(where,a+w/2,z+h),(where,a-w/2,z+h)],'-x':[(where,a+w/2,z),(where,a-w/2,z),(where,a-w/2,z+h),(where,a+w/2,z+h)],'-y':[(a-w/2,where,z),(a+w/2,where,z),(a+w/2,where,z+h),(a-w/2,where,z+h)],'+y':[(a+w/2,where,z),(a-w/2,where,z),(a-w/2,where,z+h),(a+w/2,where,z+h)]}[face]
    sign(to,P,cell,glow)
    if frame:
        o=-.007*(1 if face[0]=='+' else -1); X=face[1]=='x'
        for zz in(z-.02,z+h+.02): board(to,(.035,w+.1,.05) if X else (w+.1,.035,.05),(where+o,a,zz) if X else (a,where+o,zz),frame)
        for q in(-1,1): board(to,(.035,.05,h+.09) if X else (.05,.035,h+.09),(where+o,a+q*(w/2+.02),z+h/2) if X else (a+q*(w/2+.02),where+o,z+h/2),frame,grain=2)
def bin_(to,x,y,z=0,scale=1,keep=.3): thing(to,'metal_trash_can',(x+.5*scale,y,z),only=('rust',),keep=keep,scale=scale)   # the scan's middle is half a meter off
def porch_lamps(half):
    for s in(-1,1): thing('out','industrial_wall_lamp',(.055,s*half,2.25),yaw=math.pi/2,keep=.4); lathe('out',[(.0,-.1),(.05,-.06),(.055,.05),(.0,.09)],(.115,s*half,2.26),'top',10,glow=6)
    return [(.27,s*half,2.26,20,WARM) for s in(-1,1)]
