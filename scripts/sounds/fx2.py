# The second batch: effects DESIGNED from the ground up instead of stacked from a library.
# Metal rings because every partial of it is worked out; whooshes are air moving past you; everything has a hit, a body and a tail.
import sys; sys.argv=[sys.argv[0],*sys.argv[1:]]
import importlib.util,os,numpy as np; HERE=os.path.dirname(os.path.abspath(__file__))
spec=importlib.util.spec_from_file_location('fx',HERE+'/fx.py'); F=importlib.util.module_from_spec(spec); spec.loader.exec_module(F)
from band import *
from scipy.signal import butter,sosfilt,lfilter
lay,g,pick,j,drive=F.lay,F.g,F.pick,F.j,F.drive; N=lambda s:int(s*R); T=lambda s:np.arange(N(s))/R; nz=lambda s:rnd.standard_normal(N(s))
def env(s,a=.002,d=None,c=1.): t=T(s); d=d or s; return np.minimum(1,t/max(a,1e-5))*np.exp(-np.maximum(0,t-a)/d*6.9*c)
def norm(x): return x/(np.abs(x).max()+1e-9)
def modal(f0,ratios,sec,bright=.6,damp=1.,hit=.0015,spread=.004):
    """Struck metal: every partial with its own pitch, loudness and time to die, in two slightly different tunings so that it shimmers."""
    t=T(sec); y=np.zeros(len(t))
    for i,r_ in enumerate(ratios):
        f=f0*r_*(1+rnd.normal(0,.006)); 
        if f>17000: continue
        a=bright**i*U(.6,1.1); d=sec/(1+damp*(f/2600)**1.15)
        for k in(-1,1): y+=a*.5*np.sin(2*np.pi*f*(1+k*spread*U(.3,1))*t+U(0,6.3))*np.exp(-t/d*6.9)
    click=filt(nz(.012),2500)*env(.012,.0002,.006); y[:len(click)]+=click*hit*600*.5; return norm(y)
PLATE=[1,1.47,2.09,2.56,2.98,3.71,4.33,5.12,6.07,7.3,8.64,10.1,12.3,14.9]; BLADE=[1,2.756,5.404,8.933,13.34]; CAN=[1,1.59,2.14,2.30,2.65,2.92,3.16,3.5,3.6,4.06,4.6,5.4]
def svf(x,f,q=1.2):
    """A band that moves: what a whoosh is made of."""
    f=np.minimum(f,R*.22); g_=np.tan(np.pi*f/R); lo=bp=0.; y=np.empty(len(x)); k=1/q
    for i in range(len(x)):
        h=(x[i]-(k+g_[i])*bp-lo)/(1+g_[i]*(g_[i]+k)); b=g_[i]*h+bp; l=g_[i]*b+lo; bp=g_[i]*h+b; lo=g_[i]*b+l; y[i]=b
    return y
def whoosh(sec,peak,lo,hi,q=1.3,edge=0.):
    """Something passes: the air opens up toward you and closes behind it."""
    t=T(sec)/sec; b=np.where(t<peak,(t/peak)**2.2,np.exp(-(t-peak)/(1-peak)*4.2)); f=lo+(hi-lo)*b**.8; x=svf(nz(sec),f,q)+.5*svf(nz(sec),f*.42,q)
    if edge: x+=edge*svf(nz(sec),f*2.3,6)*b
    return norm(x*b)
def thump(f0,f1,sec,k=1.): t=T(sec); f=f1+(f0-f1)*np.exp(-t*38*k); return np.sin(2*np.pi*np.cumsum(f)/R)*env(sec,.001,sec)
def crunch(sec,lo,hi,grain=180):
    """Debris: many small breaks, thinning out."""
    y=np.zeros(N(sec)+N(.05)); n=int(grain*sec)
    for _ in range(n): a=int((rnd.random()**2.2)*N(sec)); s=U(.002,.02); k=filt(nz(s),lo*U(.7,1.6),min(18000,hi*U(.6,1.2)))*env(s,.0003,s); k=norm(k)*U(.1,1)**2*(1-a/N(sec))**1.2; y[a:a+len(k)]+=k
    return norm(y)
def fmz(f0,f1,sec,ratio=1.41,depth=5.,curve=14,dd=None):
    """A zap that growls instead of beeping."""
    t=T(sec); f=f1+(f0-f1)*np.exp(-t*curve); p=2*np.pi*np.cumsum(f)/R; m=depth*np.exp(-t/sec*4); return np.sin(p+m*np.sin(p*ratio)+.4*m*np.sin(p*ratio*2.03+1))*env(sec,.0008,dd or sec)
def tail(x,sec=.9,bright=5200,mix=.22,pre=.0):
    ir=room(sec,bright,9)[:,0]; w=fftconvolve(x,ir)[:len(x)+N(sec)]; w=norm(w)*np.abs(x).max(); y=np.zeros(len(w)+N(pre)); y[:len(x)]+=x; y[N(pre):]+=w*mix; return y
def glue(x,k=1.6): x=norm(x); return np.tanh(x*k)/np.tanh(k)
def paper(sec,dens=60): 
    y=np.zeros(N(sec)+N(.1))
    for _ in range(int(dens*sec)): a=int(rnd.random()*N(sec)); s=U(.008,.06); k=filt(nz(s),1800*U(.6,2),11000)*np.sin(np.linspace(0,np.pi,N(s)))**.5*(1+.8*np.sin(2*np.pi*U(90,400)*T(s))); y[a:a+len(k)]+=norm(k)*U(.1,1)**1.6
    return norm(y)
def spring(f=300,sec=.5): t=T(sec); return np.sin(2*np.pi*np.cumsum(f*(1+.35*np.sin(2*np.pi*(24-16*t/sec)*t)*np.exp(-t*5)))/R)*env(sec,.002,sec)
def stamp(): return lay((thump(190,62,.14),0,1),(norm(filt(nz(.05),300,2600))*env(.05,.0008,.03),0,.8),(modal(520,CAN[:5],.12,.5,3),.004,.25),(norm(filt(nz(.03),2500,9000))*env(.03,.0005,.012),.055,.35))
# ── D · TIGHT: dry, sharp, close to your ear ──
D=dict(
 swing=lambda:lay((whoosh(.24*j(),.42,380,3600*j(),1.1,.5),0,1),(modal(1900*j(),BLADE[:3],.5,.5,.6,0),.07,.10)),
 heavySwing=lambda:lay((whoosh(.42,.55,160,2300*j(),1.0,.35),0,1),(whoosh(.3,.5,700,5200,2.2),.1,.35),(thump(70,44,.3),.12,.4)),
 hit=lambda:tail(glue(lay((thump(240,74,.16),0,.95),(norm(filt(nz(.035),900,7500))*env(.035,.0004,.02),0,.9),(modal(430*j(.1),PLATE,.42,.78,1.5),0,.75),(crunch(.14,1500,9000),.01,.35)),1.7),.5,6000,.10),
 heavyHit=lambda:tail(glue(lay((thump(190,38,.42,.7),0,1.2),(norm(filt(nz(.07),400,6500))*env(.07,.0004,.045),0,.9),(modal(210*j(.08),PLATE,1.0,.8,1.3),0,.85),(modal(655*j(.08),PLATE,.6,.75,1.5),.008,.4),(crunch(.45,900,9000,240),.02,.5)),2.1),.8,5000,.16),
 scan=lambda:tail(glue(lay((thump(260,58,.13),0,1),(fmz(1900*j(.03),210,.17,1.41,6),0,.75),(norm(filt(nz(.02),2000,12000))*env(.02,.0002,.01),0,.8),(filt(nz(.16),500,5000)*env(.16,.001,.12)*.35,.01,.6),(modal(2400,BLADE[:2],.16,.5,1,0),.05,.16)),1.9),.5,6500,.10),
 label=lambda:lay((stamp(),0,.9),(paper(.08,90),.01,.25)),
 enemyShot=lambda:tail(glue(lay((fmz(820*j(.05),130,.24,2.01,4,11),0,.9),(thump(150,55,.16),0,.7),(norm(filt(nz(.03),1200,8000))*env(.03,.0004,.016),0,.4)),1.5),.6,4200,.14),
 parry=lambda:tail(lay((modal(1480,BLADE,1.5,.86,.35),0,.9),(modal(2217*1.01,BLADE[:4],1.2,.8,.4),.003,.55),(modal(620,PLATE[:9],.5,.7,1.4),0,.5),(norm(filt(nz(.03),3000,15000))*env(.03,.0002,.014),0,1),(thump(210,80,.12),0,.6),(crunch(.25,5000,15000,120),.01,.22)),1.2,8000,.25),
 danger=lambda:tail(lay((thump(98,92,.5,.1)*.9,0,.8),(fmz(196,185,.42,1.0,2.4,4),0,.5),(modal(392,CAN[:4],.5,.5,1),0,.25)),.7,2500,.2),
 death=lambda:tail(glue(lay((thump(210,34,.55,.6),0,1.2),(norm(filt(nz(.25),150,5200))*env(.25,.0006,.2),0,.9),(modal(300*j(.1),PLATE,.9,.8,1.3),.01,.6),(crunch(.8,700,9000,260),.04,.75),(fmz(700,40,.5,1.5,5,6),.02,.35),(modal(880*j(.1),CAN,.45,.7,1.6),.36,.28),(modal(1240*j(.1),CAN,.35,.7,1.6),.55,.18)),1.9),1.1,4600,.2),
 dodge=lambda:lay((whoosh(.3,.35,260,1700,.9),0,.9),(norm(filt(nz(.1),300,1400))*env(.1,.01,.09),.2,.35)),
 servo=lambda:lay((thump(120*j(),52,.12),0,.8),(modal(310*j(.1),PLATE[:7],.14,.6,3),0,.35),(fmz(150*j(),210*j(),.12,3.0,.9,3)*.5,.02,.22)),
 throwWell=lambda:tail(lay((whoosh(.4,.7,120,1500,1.4),0,.7),(np.sin(2*np.pi*np.cumsum(70*(4.2**(T(.4)/.4)))/R)*env(.4,.05,.6),0,.7)),.8,3000,.25),
 well=lambda:lay((norm(svf(nz(2.1),180+900*(T(2.1)/2.1)**2*(1+.35*np.sin(2*np.pi*(3+5*T(2.1)/2.1)*T(2.1))),2.4))*np.minimum(1,T(2.1)/.25)*np.minimum(1,(2.1-T(2.1))/.1),0,.55),(np.sin(2*np.pi*np.cumsum(44+50*(T(2.1)/2.1)**2)/R)*np.minimum(1,T(2.1)/.2)*(1+.3*np.sin(2*np.pi*(4+6*T(2.1)/2.1)*T(2.1))),0,.6)),
 pop=lambda:tail(glue(lay((thump(170,28,.9,.45),0,1.4),(norm(filt(nz(.35),90,4200))*env(.35,.0006,.3),0,1),(crunch(.9,500,8000,260),.03,.6),(modal(150,PLATE,1.2,.82,1.1),.01,.5)),2.2),1.5,3800,.28))
# ── E · WIDE SCREEN: slower, lower, with a big room behind it ──
def big(x,s=1.8,m=.34,b=4200,k=1.7): return tail(glue(x,k),s,b,m,.012)
E=dict(
 swing=lambda:big(lay((whoosh(.34*j(),.45,190,2300*j(),1.0,.3),0,1),(thump(64,44,.24),.08,.5)),.7,.12,3500,1.1),
 heavySwing=lambda:big(lay((whoosh(.6,.6,90,1700,1.0,.25),0,1),(whoosh(.5,.6,420,3600,1.8),.06,.35),(thump(58,34,.5),.2,.8)),1.2,.2,3000,1.3),
 hit=lambda:big(lay((thump(170,48,.3,.7),0,1.3),(D['hit'](),0,.75),(modal(190*j(.1),PLATE,.9,.8,1.2),0,.6)),1.1,.2),
 heavyHit=lambda:big(lay((thump(150,27,.9,.45),0,1.6),(D['heavyHit'](),0,.8),(modal(112*j(.06),PLATE,1.9,.86,.9),0,.8),(norm(filt(nz(.5),60,900))*env(.5,.002,.45),.01,.8)),2.2,.34,3600,2.2),
 scan=lambda:big(lay((thump(200,40,.26,.7),0,1.3),(fmz(1300*j(.04),90,.3,1.41,7,10),0,.8),(norm(filt(nz(.12),250,5200))*env(.12,.0005,.1),0,.8),(modal(260,PLATE[:8],.4,.7,1.6),.004,.35)),1.2,.24),
 label=lambda:big(lay((stamp(),0,1),(thump(120,46,.2),0,.7)),.7,.14),
 enemyShot=lambda:big(lay((fmz(520*j(.05),60,.4,2.01,5,8),0,1),(thump(120,38,.3),0,.9)),1.2,.26,3000),
 parry=lambda:big(lay((D['parry'](),0,.8),(modal(740,BLADE,2.2,.88,.3),0,.7),(modal(370,PLATE,1.8,.84,.7),.004,.5),(thump(160,45,.35),0,.9)),2.4,.4,7000,1.3),
 danger=lambda:big(lay((thump(74,60,.9,.1),0,1.2),(fmz(146,104,.8,1.0,3,3),0,.5),(modal(98,PLATE[:8],1.2,.8,.8),0,.5)),1.6,.3,1800),
 death=lambda:big(lay((thump(150,24,1.1,.4),0,1.6),(D['death'](),0,.8),(norm(filt(nz(.8),60,1600))*env(.8,.002,.75),.01,1),(modal(140*j(.1),PLATE,1.8,.84,1.0),.05,.6)),2.2,.34,3400,2.2),
 dodge=lambda:big(lay((whoosh(.42,.4,140,1200,.9),0,1),(thump(60,42,.2),.05,.4)),.7,.12,2500,1.1),
 servo=lambda:big(lay((thump(84*j(),36,.22),0,1.2),(modal(160*j(.1),PLATE[:9],.3,.72,2),0,.5)),.9,.2,2600,1.4),
 throwWell=lambda:big(lay((D['throwWell'](),0,1),(thump(50,90,.5,.2),0,.6)),1.4,.35,2400,1.2),
 well=lambda:big(lay((D['well'](),0,1),(np.sin(2*np.pi*np.cumsum(30+26*(T(2.1)/2.1)**2)/R)*np.minimum(1,T(2.1)/.3),0,.8)),1.4,.25,2200,1.3),
 pop=lambda:big(lay((thump(130,20,1.7,.3),0,1.8),(D['pop'](),0,.9),(norm(filt(nz(1.4),40,1000))*env(1.4,.003,1.3),.01,1.1)),2.8,.42,3000,2.4))
# ── F · BACK OFFICE: as well made, but everything is office equipment ──
def ding(f=2093,s=1.1): return modal(f,[1,2.0,3.01,4.2,5.4],s,.45,.25,.0004,.0008)
def staple(): return lay((thump(320,110,.06),0,.7),(modal(1350*j(.06),CAN[:6],.10,.7,2.5),0,.8),(modal(2100*j(.06),CAN[:5],.07,.7,2.5),.035,.7))
def drawer(): return lay((norm(svf(nz(.22),500+1400*T(.22)/.22,1.5))*np.linspace(.3,1,N(.22)),0,.4),(thump(160,58,.2),.21,1),(modal(240*j(.05),CAN,.5,.78,1.5),.21,.8))
OF=dict(
 swing=lambda:lay((whoosh(.26*j(),.42,420,3400*j(),1.1),0,.9),(modal(980*j(.05),[1,1.5,2.2,3.1],.35,.6,1,0)*(1+.5*np.sin(2*np.pi*31*T(.35))),.06,.16)),
 heavySwing=lambda:lay((D['heavySwing'](),0,.9),(norm(modal(170,CAN,.7,.8,.6,0)*(1+.8*np.sin(2*np.pi*np.cumsum(9+10*T(.7))/R))),.05,.32)),
 hit=lambda:tail(glue(lay((D['hit'](),0,.6),(modal(640*j(.14),CAN,.4,.82,1.2),0,.9),(staple(),0,.45)),1.5),.5,6500,.1),
 heavyHit=lambda:tail(glue(lay((D['heavyHit'](),0,.75),(drawer(),-0+.0,.0),(modal(330*j(.1),CAN,1.0,.84,.9),0,.8),(spring(230*j(.1),.55),.16,.22),(modal(900*j(.1),CAN,.5,.75,1.3),.34,.22)),1.8),.8,5200,.15),
 scan=lambda:tail(glue(lay((modal(2050,[1,2,3],.06,.3,.2,0),0,.22),(stamp(),.045,1),(thump(230,52,.16),.045,.9),(fmz(1500*j(.04),260,.12,1.41,4),.045,.4),(paper(.1,80),.06,.3)),1.7),.45,6000,.1),
 label=lambda:lay((staple(),0,.9),(paper(.09,90),.02,.3)),
 enemyShot=lambda:tail(glue(lay((staple(),0,1),(fmz(700*j(.05),150,.2,2.01,3),.0,.55),(thump(170,60,.14),0,.6)),1.4),.5,4800,.12),
 parry=lambda:tail(lay((ding(2093,1.6),0,1),(ding(2093,1.4),.11,.55),(D['parry'](),0,.45)),1.2,8000,.25),
 danger=lambda:tail(lay((lay((ding(880,.35),0,1),(ding(740,.5),.14,1)),0,.35),(thump(96,90,.5,.1),0,.8),(fmz(185,175,.4,1,2,4),0,.25)),.7,3000,.2),
 death=lambda:tail(glue(lay((D['death'](),0,.8),(drawer(),.1,.55),(modal(520*j(.1),CAN,.6,.8,1.2),.3,.4),(paper(.9,70),.15,.4),(spring(190,.6),.42,.18),(ding(1568,.9),.85,.16)),1.7),1.0,5000,.18),
 dodge=lambda:lay((D['dodge'](),0,.9),(paper(.18,70),.05,.22)),
 servo=lambda:lay((D['servo'](),0,.7),(norm(filt(np.sin(2*np.pi*np.cumsum(210+60*np.sin(2*np.pi*7*T(.16)))/R),150,1800))*env(.16,.02,.2),.03,.12),(modal(700*j(.1),CAN[:5],.1,.6,2.5),0,.25)),
 throwWell=lambda:lay((D['throwWell'](),0,.8),(np.sin(2*np.pi*np.cumsum(260*2.4**(T(.12)/.12))/R)*env(.12,.004,.14),.28,.5)),
 well=lambda:lay((D['well'](),0,.8),(np.concatenate([np.pad(np.sin(2*np.pi*np.cumsum(U(160,420)*2**(T(.07)/.07*U(.4,1.2)))/R)*env(.07,.004,.09),(0,N(U(.01,.07)))) for _ in range(20)])[:N(2.05)],.03,.35)),
 pop=lambda:tail(glue(lay((D['pop'](),0,.85),(paper(1.2,90),.06,.5),(drawer(),.02,.5),(modal(430,CAN,.8,.8,1.1),.28,.3),(ding(1046,1.2),.7,.14)),1.9),1.4,4200,.25))
F.STY.clear(); F.STY.update(tight=D,wide=E,office=OF)
if __name__=='__main__':
    import time
    for k in F.STY:
        for f in(F.sword,F.gun,F.fight): t=time.time(); x=f(k); print(k,f.__name__,round(abs(x).max(),2),round(time.time()-t,1),'s',flush=True)
