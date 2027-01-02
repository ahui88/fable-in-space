# SLEEP BY THE HOUR: iron bunks three high, and a coin meter at every foot
from base import *
W,D,CE=4,7.6,3.3; room(W,D,CE,'plum','worn','floor','ceil',mid=1.2,holes=[],step=1.9)
BL=['olive','quilt','olive','felt','quilt','olive']; n=0; SLEEP={2,4,9,13,15}
for s in(-1,1):
    for i,x in enumerate((-1.75,-3.75,-5.75)):
        y0,y1=s*(W-TH-.06),s*(W-TH-2.05)
        for xx in(x-.47,x+.47):
            for y in(y0,y1): rod('in',[(xx,y,F),(xx,y,2.95)],.024,'rust',8); lathe('in',[(0,.07),(.03,.05),(.035,.02),(.02,0)],(xx,y,2.94),'rust',10)
        for k,z in enumerate((.42,1.27,2.12)):
            n+=1
            for xx in(x-.47,x+.47): board('in',(.035,2.0,.06),(xx,(y0+y1)/2,F+z),'rust',grain=1)
            for y in(y0,y1): board('in',(.95,.03,.05),(x,y,F+z),'rust'); rod('in',[(x-.47,y,F+z+.36),(x+.47,y,F+z+.36)],.013,'rust',8); [rod('in',[(x+q,y,F+z),(x+q,y,F+z+.36)],.008,'rust',6) for q in(-.24,0,.24)]
            board('in',(.92,1.95,.02),(x,(y0+y1)/2,F+z+.0),'wall'); bedding(z=F+z+.012,blanket=BL[(n*5+k)%6],someone=n in SLEEP,at=(x,(y0+y1)/2),yaw=0 if s>0 else math.pi)
            # the meter at its foot: the lamp says whether you're still paid up
            yy=y1-s*.045; f='-y' if s>0 else '+y'; board('in',(.17,.09,.24),(x+.33,yy,F+z+.2),'green',cut=.012); on_wall(f'n{(n-1)%12+1}',yy-s*.047,x+.33,F+z+.23,.10,.07,f); lathe('in',[(0,.03),(.014,.026),(.02,.01),(.02,0)],(x+.33,yy,F+z+.32),'quilt' if n%3 else 'peel',10,glow=5 if n in SLEEP else 0); board('in',(.045,.01,.012),(x+.33,yy-s*.047,F+z+.15),'brass',cut=.002)
        # ladder at the foot
        for q in(-.42,-.12): rod('in',[(x+q,y1-s*.05,F),(x+q,y1-s*.05,F+2.45)],.014,'rust',6)
        for j in range(8): rod('in',[(x-.42,y1-s*.05,F+.28+j*.3),(x-.12,y1-s*.05,F+.28+j*.3)],.012,'rust',6)
thing('in','barrel_stove',(-5.9,0,F),yaw=math.pi/2,keep=.6); rod('in',[(-5.95,0,F+1.1),(-5.95,0,CE)],.075,'rust',14); board('room',(1.5,1.2,.02),(-5.9,0,F+.01),'rust')
# washing over the aisle
for x,ws in((-4.6,(('cloth',.5,.6),('olive',.38,.75),('quilt',.55,.5))),(-2.7,(('cloth',.42,.7),('felt',.6,.45)))):
    rod('in',[(x,-1.85,3.0),(x,-.9,2.93),(x,0,2.9),(x,.9,2.93),(x,1.85,3.0)],.006,'cloth',5); y=-1.35
    for m,w,h in ws: drape("in",[(x,y),(x,y+w)],2.92-h,2.93,m,wave=.17,deep=.018,rows=4); y+=w+.32
for x in(-1.3,-4.0): pendant(x,0,CE,2.35)
on_wall('rate',-D+TH+.02,1.05,1.45,.86,1.06,'+x','beam'); on_wall('lights',-D+TH+.02,-1.12,1.75,1.05,.4,'+x','beam'); on_wall('shift',-D+TH+.02,-1.12,1.28,.8,.31,'+x')
for x,y,q in((-2.75,1.5,.3),(-4.7,-1.45,2.8),(-.95,-1.6,1.4)): thing('in','rubber_boots',(x,y,F),yaw=q,keep=.6)
thing('in','vintage_suitcase',(-2.75,-1.35,F),yaw=.4,keep=.6,skip=()); thing('in','wooden_crate_01',(-4.75,1.45,F),yaw=.2,keep=.5,scale=.75); thing('in','alarm_clock_01',(-4.75,1.45,F+.44),yaw=-1.1,keep=.5); thing('in','wooden_bucket_01',(-6.9,.95,F),keep=.5); thing('in','metal_stool_01',(-5.0,.55,F),yaw=.6,keep=.5,scale=.7)
LAMPS=dict(a=[(-1.3,0,2.28,70,WARM),(-4.0,0,2.28,70,WARM),(-5.35,0,F+.55,16,(1,.35,.10)),(-6.9,0,2.5,25,WARM)])
EXPOSURE=1.15; VIEW=((-.45,.35,1.75),(-6.5,-.12,1.35),1.35); TITLE='A  Sleep by the hour'
