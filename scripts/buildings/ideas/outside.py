# Fronts, in the same carpentry as the three finished buildings
from base import *
def front(W,D,H,wall,trim,DOOR,WIN,name,ratio,step=(.38,.45),porch=2.0,second=()):
    roof=lambda x:H-.1+.085*x
    siding('out',(0,-W,0),math.pi/2,2*W,lambda x:H,[(a+W,b+W,c,d) for a,b,c,d in[DOOR]+WIN+list(second)],mat=wall); siding('out',(-D,-W,0),0,D,lambda x:roof(x-D),[],mat=wall); siding('out',(0,W,0),math.pi,D,lambda x:roof(-x),[],mat=wall)
    for x,y in((0,-W),(0,W),(-D,-W),(-D,W)): board('out',(.17,.17,H),(x,y,H/2),trim,seg=.9,grain=2)
    board('out',(.06,2*W,.24),(.045,0,.06),trim,seg=1)
    y=-W-.15
    while y<W+.15:
        w=min(r(.18,.24),W+.15-y); t=H+1.0+(step[0] if abs(y+w/2)<W*step[1]*2*.88 else 0)+r(-.02,.02); b=H-.18; board('out',(.035,w-.005,t-b),(.075+r(-.004,.004),y+w/2,(t+b)/2),wall,seg=.7,cut=.004); y+=w
    c=W*step[1]*1.76; board('out',(.17,2*c+.1,.10),(.09,0,H+1.03+step[0]),trim,seg=.8); board('out',(.12,2*W+.4,.12),(.11,0,H-.15),trim,seg=.8)
    for s in(-1,1): board('out',(.15,W+.2-c,.09),(.09,s*(W+.2+c)/2,H+1.04),trim,seg=.8); board('out',(.12,.10,step[0]+.1),(.09,s*c,H+1.0+step[0]/2),trim)
    sw=min(2*c-.5,1.25*ratio); sh=sw/ratio; board('out',(.05,sw+.2,sh+.14),(.125,0,H+.50+step[0]*.35),'beam',grain=1,seg=1,cut=.012); z=H+.50+step[0]*.35-sh/2; sign('out',[(.156,-sw/2,z),(.156,sw/2,z),(.156,sw/2,z+sh),(.156,-sw/2,z+sh)],name)
    for yy in(-sw*.32,0,sw*.32): rod('out',[(.08,yy,H+1.0+step[0]),(.3,yy,H+1.25+step[0]),(.6,yy,H+1.27+step[0]),(.78,yy,H+1.08+step[0])],.016,'rust',8); lathe('out',[(.03,.16),(.05,.12),(.19,.0),(.2,-.012),(.18,-.005),(.04,.1)],(.78,yy,H+.94+step[0]),'rust',18); lathe('out',[(.0,.0),(.045,.02),(.05,.05),(.03,.09)],(.78,yy,H+.93+step[0]),'top',10,glow=7)
    o=.25
    for y0 in np.arange(-W-o,W+o-.01,1.1): y1=min(y0+1.13,W+o); zz=lambda x:roof(x)+.118; world_sheet('out',[(-D-.3,y0,zz(-D-.3)),(0,y0,zz(0)),(0,y1,zz(0)),(-D-.3,y1,zz(-D-.3))],'roof',1,0)
    for a,b,c_,d in WIN+list(second): window(a,b,c_,d,(0,0,0),math.pi/2,3,3,out=trim,inn=trim)
    for s in(-1,1): board('out',(TH+.1,.09,DOOR[3]-F+.1),(-TH/2+.02,(DOOR[1]+.04)*s,(DOOR[3]+F)/2),trim,grain=2,seg=.6)
    board('out',(.06,2*DOOR[1]+.5,.2),(.055,0,DOOR[3]+.12),trim,seg=.6)
    for s in(-1,1):
        w=DOOR[1]; h=DOOR[3]-F
        for y in(.06,w-.05): board('out',(.05,.11,h),(-.1,s*y,F+h/2),trim,grain=2,seg=.6)
        for z,q in((.1,.2),(1.0,.14),(h-.07,.14)): board('out',(.048,w-.1,q),(-.1,s*w/2,F+z),trim)
        board('out',(.026,w-.18,.78),(-.1,s*w/2,F+.55),wall,seg=.5); rod('out',[(-.07,s*.12,F+1.05),(-.02,s*.12,F+1.05),(-.02,s*.12,F+1.4),(-.07,s*.12,F+1.4)],.012,'brass',8)
        sheet('glass',[(-.1,s*.1 if s>0 else -w+.1,F+1.08),(-.1,w-.1 if s>0 else -.1,F+1.08),(-.1,w-.1 if s>0 else -.1,F+h-.14),(-.1,s*.1 if s>0 else -w+.1,F+h-.14)],'top',uv=[(0,0),(1,0),(1,1),(0,1)])
    for zz in(F,H*.55): world_sheet('in',[(-3.2,-W+.1,zz),(-.1,-W+.1,zz),(-.1,W-.1,zz),(-3.2,W-.1,zz)],'floor',1,0)
    world_sheet('in',[(-3.2,-W+.1,0),(-3.2,W-.1,0),(-3.2,W-.1,H),(-3.2,-W+.1,H)],'worn' if W<5 else 'cream',1,2)
    n=int(porch/.184)
    for i in range(n): board('out',(.18,2*W,.035),(.1+i*.184,0,F-.018+r(-.003,.003)),'porch',grain=1,seg=.8)
    board('out',(.04,2*W,.16),(porch+.03,0,F-.1),trim,seg=1); board('out',(.3,1.9,.05),(porch+.2,0,.06),'porch',grain=1)
