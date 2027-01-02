# What you hear in a place when nothing happens: python3 places.py -> src/assets/sounds/place-*.mp3. 24 seconds, and 2 more that overlap with the next round.
from fx2 import *
import os
OUT=HERE+'/../../src/assets/sounds/'; L=26.; bed,g=F.bed,F.g
def done(s,name,ir,db=-27):
    w=np.stack([fftconvolve(s.wet[:,c],ir[:,c])[:len(s.dry)] for c in(0,1)],1); x=s.dry+w; x=filt(x,40); w_=N(.4); e=np.sqrt((x**2).mean()); x=x*10**(db/20)/e; x=np.tanh(x/.6)*.6; f=N(2); r_=np.sin(np.linspace(0,np.pi/2,f))[:,None]; x[:f]*=r_; x[-f:]*=r_[::-1]; sf.write(HERE+'/out/p.wav',x,R); os.system(f'ffmpeg -v error -y -i {HERE}/out/p.wav -c:a libmp3lame -b:a 80k {OUT}place-{name}.mp3'); print(name,os.path.getsize(f'{OUT}place-{name}.mp3')//1024,'KB peak %.2f'%np.abs(x).max())
def at(s,times,f,v,pan=None,send=.5):
    for t in times: s.add(f(),t,v*U(.7,1.1),U(-.8,.8) if pan is None else pan,send)
def air(lo,hi,slow=.11): x=filt(nz(L),lo,hi); t=T(L); return norm(x)*(.55+.45*np.sin(2*np.pi*slow*t+U(0,6))*np.sin(2*np.pi*slow*.37*t+1))
far=lambda n,hi=1800,sp=1:(lambda:g(n,sp*j(.05),hi=hi))
def typing(n=14): y=np.zeros(N(2.4)); t=0
def keys():
    y=np.zeros(N(2.6)); t=.05
    while t<2.2: k=modal(U(1500,2400),CAN[:4],.03,.5,3)*U(.3,1); a=N(t); y[a:a+len(k)]+=k; t+=U(.07,.2) if rnd.random()<.85 else U(.3,.6)
    return y
def bird(f): 
    y=[]; 
    for _ in range(int(U(2,6))): d=U(.05,.13); t=T(d); p=f*U(.85,1.25)*(1+U(-.25,.3)*t/d+.05*np.sin(2*np.pi*U(18,40)*t)); y+=[np.sin(2*np.pi*np.cumsum(p)/R)*np.sin(np.pi*t/d)**1.5*U(.5,1),np.zeros(N(U(.03,.12)))]
    return np.concatenate(y)
OUTD=room(1.6,3000,11); HALLW=room(2.6,4500,12); ROOM=room(1.0,4000,13)
s=Song(L); s.add(air(120,700),0,.5,-.4,.05); s.add(air(500,2600,.17),0,.14,.5,.05); s.add(bed('machine_06',L,hi=420),0,1.6,.7,.8); at(s,(3.1,4.0,4.9,15.2,16.1,17.0,17.9),lambda:modal(640*j(.02),PLATE[:7],.8,.7,1),.05,-.8,1.5); at(s,(8.5,20.4),far('creak2',2500),.10); at(s,(12.3,),far('g:crow-1',3000),.10,.3,1.2); at(s,(22.1,),far('doorClose_2',1400),.12,.6,1.2); at(s,(6.6,13.9,19.0),lambda:lay(*[(norm(filt(nz(.05),1500,7000))*env(.05,.01,.04),k*.07,U(.2,1)) for k in range(8)]),.03); done(s,'town',OUTD)
s=Song(L); s.add(bed('loop_water_03',L),0,1.1,-.5,.3); s.add(bed('sfx100v2_loop_water_02',L),0,1.0,.45,.3); s.add(air(200,900),0,.1,0,.1); at(s,(2,6.3,9.1,13.5,17.7,21.5),lambda:whoosh(.9,.6,500,3200,1),.05,None,.8); at(s,(3.0,7.4,10.2,14.6,18.8,22.5),far('splash_03',5000),.05,None,.8)
mur=lambda:norm(sum(svf(nz(3.),U(350,800)*(1+.3*np.sin(2*np.pi*U(2,5)*T(3.)+U(0,6))),3)*np.maximum(0,np.sin(2*np.pi*U(1.6,3.4)*T(3.)+U(0,6)))**1.5 for _ in range(7)))*np.sin(np.pi*T(3.)/3.); at(s,np.arange(0,23,1.5),mur,.06,None,1.4); at(s,(4.6,11.8,19.6),lambda:lay(*[(modal(U(3200,4600),[1,1.5,2.3],.12,.6,1),k*.05,U(.4,1)) for k in range(5)]),.035,None,1); at(s,(8.2,16.3),lambda:lay(*[(modal(q,[1,2,3],.5,.4,.3,0),k*.1,.5) for k,q in enumerate((1319,1568,2093))]),.03,None,1.6); done(s,'casino',HALLW)
s=Song(L); s.add(air(90,420,.05),0,.55,0,.1); s.add(norm(np.sin(2*np.pi*120*T(L))+.4*np.sin(2*np.pi*240*T(L))+.2*np.sin(2*np.pi*360.4*T(L))),0,.02,.2,.1); s.add(air(3000,9000,.04),0,.035,-.2,.1); at(s,(.8,4.4,7.9,11.1,15.3,18.6,22.0),keys,.05,None,1.3); at(s,(2.6,9.7,17.2),lambda:lay((whoosh(1.5,.45,300,1500,2.),0,1),(thump(140,70,.12),1.25,.6)),.10,None,1.2); at(s,(13.2,),lambda:lay((modal(1175,[1,2,3],1.2,.4,.3,0),0,1),(modal(880,[1,2,3],1.4,.4,.3,0),.35,1)),.05,-.5,1.6); at(s,(6.1,20.5),lambda:lay(*[(norm(np.sin(2*np.pi*950*T(.45))+np.sin(2*np.pi*1180*T(.45)))*(np.sin(2*np.pi*21*T(.45))>0)*env(.45,.01,5),k*.9,1) for k in(0,1)]),.018,None,1.8); done(s,'office',HALLW,-28)
s=Song(L); s.add(bed('spaceEngineLow_000',L,hi=420),0,1.5,0,.1); s.add(bed('sfx100v2_loop_machine_04',L,hi=2500),0,.3,.5,.3); s.add(air(60,260,.06),0,.3,0,.1); at(s,(2.4,16.0),far('creak1',3000),.09); at(s,(6.2,19.8),far('metalPot2',3500),.05,.7); at(s,(9.5,),far('metal_12',4000),.05,-.7); at(s,(12.8,23.0),lambda:lay((fmz(900,880,.07,1,.5,4),0,1),(fmz(1200,1190,.08,1,.5,4),.1,1)),.02,.5); done(s,'ship',ROOM,-28)
s=Song(L); s.add(bed('water_flowing',L,500),0,.35,.5,.2); s.add(air(250,1800,.13),0,.18,-.3,.05); [at(s,(U(0,3)+k*3.1,),lambda:bird(pick(2600,3300,4100,2100)),.05,None,1.1) for k in range(7)]; at(s,(5.,14.2),lambda:bird(1400),.05,None,1.4); done(s,'painted',OUTD,-30)
