from outside import *
W,D,H=4.0,7.6,3.7; front(W,D,H,'plum','beam',(-.85,.85,F,2.45),[(-3.2,-1.75,1.05,2.3),(1.75,3.2,1.05,2.3)],'bunkname',1400/240,porch=2.1)
P=lambda x:2.95-.16*x
for yy in(-W+.12,-1.4,1.4,W-.12): board('out',(.13,.13,P(1.95)-F-.1),(1.95,yy,(P(1.95)+F)/2-.05),'beam',seg=.6,cut=.016,grain=2)
board('out',(.11,2*W+.2,.15),(1.95,0,P(1.95)-.07),'beam',seg=.8)
for i in range(9): yy=-W+.1+i*(2*W-.2)/8; board('out',(2.3,.06,.09),(1.12,yy,P(1.12)+.03),'beam',turn=(0,math.atan(.16),0),grain=0)
for y0 in np.arange(-W-.15,W+.1,1.1): y1=min(y0+1.13,W+.15); a,b=.05,2.4; world_sheet('out',[(a,y0,P(a)+.1),(b,y0,P(b)+.1),(b,y1,P(b)+.1),(a,y1,P(a)+.1)],'roof',1,0)
thing('out','Rockingchair_01',(1.1,2.55,F),yaw=1.2,keep=.6); thing('out','painted_wooden_bench',(.55,-2.5,F),yaw=math.pi/2,keep=.6)
for y,q in((-1.15,1.4),(-1.45,1.7),(1.2,1.3)): thing('out','rubber_boots',(.35,y,F),yaw=q,keep=.6)
rod('out',[(1.95,-W+.1,2.25),(1.95,-2.6,2.15),(1.95,-1.4,2.25)],.006,'cloth',5)
for y,m,w,h in((-3.5,'cloth',.5,.6),(-2.75,'olive',.45,.8),(-2.05,'quilt',.45,.5)): drape('out',[(1.95,y),(1.95,y+w)],2.17-h,2.18,m,wave=.17,deep=.018,rows=4)
on=lambda c,y,z,w,h: (board('out',(.02,w+.08,h+.08),(.085,y,z+h/2),'beam'),sign('out',[(.1,y-w/2,z),(.1,y+w/2,z),(.1,y+w/2,z+h),(.1,y-w/2,z+h)],c)); on('rate',1.32,1.25,.42,.52); on('lights',-1.32,1.55,.42,.16)
for s in(-1,1): lathe('out',[(.0,-.1),(.05,-.06),(.055,.05),(.0,.09)],(.16,s*1.1,2.35),'top',10,glow=6); board('out',(.12,.1,.05),(.1,s*1.1,2.47),'rust')
thing('out','wine_barrel_01',(2.7,3.5,0),keep=.5); thing('out','wooden_crate_01',(2.7,-3.6,0),yaw=.3,keep=.5)
OUTSIDE=True; GLASS=(1,.8,.5,1); LAMPS=dict(a=[(-1.3,s*2.4,1.7,260,WARM) for s in(-1,1)]+[(-1.0,0,2.0,90,WARM)]+[(.3,s*1.1,2.3,12,WARM) for s in(-1,1)]); SUN=(-.62,.45,-.55); EXPOSURE=.1; VIEW=((10.2,-6.0,1.75),(0,.1,2.75),.86); TITLE='Bunkhouse, from the street'
