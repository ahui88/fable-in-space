# Three ways the game's effects could sound, built from CC0 recordings.
import sys,glob,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from band import *
import importlib.util
L=S+'CC0-Public-Domain-Sounds/'; G=S+'npm/gse/package/public/sounds/'; W=S+'npm/sbk/package/'
IX={}
for root,tag in((L,''),(G,'g:'),(W,'w:')):
    for f in glob.glob(root+'**/*.*',recursive=True):
        if f.rsplit('.',1)[-1] in('ogg','wav','mp3','flac'): IX.setdefault(tag+os.path.basename(f).rsplit('.',1)[0],f)
USED=set()
def g(n,sp=1,a=0,b=None,lo=None,hi=None,fade=.03,rise=.001):
    """A recording: faster or slower, a piece of it, filtered, loudest point at 1."""
    f=IX[n]; USED.add(f); x=load(f).astype(float); x=x[int(a*R):int(b*R) if b else None]
    if sp!=1: x=np.interp(np.arange(0,len(x)-1,sp),np.arange(len(x)),x)
    x=filt(x,lo,hi); x=x/(np.abs(x).max()+1e-9); k=min(len(x)//2,int(fade*R)); x[-k:]*=np.linspace(1,0,k); k=min(len(x)//2,max(1,int(rise*R))); x[:k]*=np.linspace(0,1,k); return x
def lay(*ls):
    """(sound, start, loudness) on top of each other"""
    n=max(int(t*R)+len(x) for x,t,v in ls); y=np.zeros(n)
    for x,t,v in ls: y[int(t*R):int(t*R)+len(x)]+=x*v
    return y
def sweep(f0,f1,sec,shape='sine',curve=1,wob=0):
    t=np.arange(int(sec*R))/R; f=f0*(f1/f0)**((t/sec)**curve)*(1+wob*np.sin(2*np.pi*27*t)); p=np.cumsum(f)/R%1
    y={'sine':np.sin(2*np.pi*p),'saw':filt(2*p-1,None,9000),'tri':1-4*np.abs(p-.5)}[shape]; return y*np.minimum(1,t/.004)*np.exp(-t/sec*3.5)
def drive(x,k=2): return np.tanh(x*k)/np.tanh(k)
j=lambda s=.05:U(1-s,1+s); pick=lambda *l:l[int(rnd.integers(len(l)))]
# ── A · HEAVY ─────────────────────────────────────────
A=dict(
 swing=lambda:lay((g('w:whoosh-fast-hard',.85*j()),0,.9),(g(pick('knifeSlice','knifeSlice2'),.8*j(),hi=7000),.03,.4)),
 heavySwing=lambda:lay((g('w:whoosh-medium-hard',.7*j()),0,1.1),(g('w:whoosh-fast-hard',.6),.12,.6)),
 hit=lambda:drive(lay((g(pick('metal_hit_03','bfh1_metal_hit_02','bfh1_metal_hit_04'),.8*j()),0,.9),(g('w:impact-heavy-hard',.9*j()),0,1),(g('w:bass-808-short',1.2*j(),b=.35),0,.55)),1.6),
 heavyHit=lambda:drive(lay((g('metal_slam_01',.75*j()),0,1),(g('w:impact-deep-hard',.9),0,1),(g(pick('cannon_01','cannon_04'),.7*j(),hi=5000),0,.7),(g('bfh1_metal_falling_01',.8*j()),.12,.35)),1.8),
 scan=lambda:drive(lay((g('w:click-latch-firm',1.3),0,.5),(g(pick('shot_01','shot_03'),.75*j()),.02,1),(g(pick('laserLarge_000','laserLarge_001'),.9*j()),.02,.5),(g('w:impact-heavy-firm',1),.02,.7)),1.7),
 label=lambda:lay((g('bookClose',.8*j()),0,.9),(g('metal_hit_01',.8*j()),0,.5),(g('w:impact-medium-firm',.9),0,.6)),
 enemyShot=lambda:drive(lay((g('laserLarge_002',.7*j()),0,.8),(g('shot_03',.6),0,.5)),1.5),
 parry=lambda:lay((g('g:clang-1',1.5*j()),0,1),(g('metal_hit_05',.9),0,.8),(g('w:impact-heavy-hard',1),0,.5),(g('w:bass-808-short',1.5,b=.3),0,.35)),
 danger=lambda:lay((g('w:cinematic-drum-big',1.1,b=1.2),0,.9),(g('100-CC0-SFX/x',1),0,0)) if False else lay((g('w:cinematic-drum-big',1.1,b=1.2),0,1.0),(sweep(92,70,.7,'saw'),0,.3)),
 death=lambda:drive(lay((g('explosionCrunch_000',.85*j()),0,1),(g('metal_falling_01',.75*j()),.1,.55),(g('w:bass-sub-drop-short',1),0,.6),(g(pick('bfh1_metal_falling_01','bfh1_metal_falling_02'),.7),.35,.4)),1.5),
 dodge=lambda:lay((g('w:whoosh-fast-soft',.8),0,.8),(g('cloth1',1.3),.03,.6)),
 servo=lambda:lay((g(pick('impactMetal_medium_000','impactMetal_medium_002','impactMetal_medium_003'),.55*j(),hi=2600),0,.8),(sweep(210*j(),150,.16,'saw'),.0,.10)),
 throwWell=lambda:lay((g('w:reverse-whoosh-short-strong',.8),0,.9),(sweep(70,160,.5),0,.4)),
 well=lambda:lay((g('w:riser-2s-strong',1),0,.8),(g('spaceEngineLow_000',1.2,b=2.4,rise=.5,fade=.3),0,.9),(sweep(42,95,2.1,curve=2),0,.5)),
 pop=lambda:drive(lay((g('w:cinematic-slam-big',1.0),0,1),(g('explosionCrunch_003',.7),0,.7),(g('bfh1_metal_falling_02',.8),.15,.3)),1.5))
# ── B · SCRAP & STATIONERY ────────────────────────────
def boing(): return g(pick('metal_spring_01','metal_spring_02'),.9*j())
B=dict(
 swing=lambda:lay((g(pick('w:swish-hard','w:swish-medium'),.75*j()),0,1),(g(pick('metal_sheet_03','metal_sheet_06'),1.35*j(),hi=6000),.05,.38)),
 heavySwing=lambda:lay((g('w:whoosh-medium-medium',.9*j()),0,.8),(g('metal_sheet_06',.8),.05,.75),(g('drawKnife1',.8),.12,.4)),
 hit=lambda:lay((g(pick('metalPot1','metalPot2','metalPot3'),j(.1)),0,.8),(g(pick('bfh1_metal_hit_03','bfh1_metal_hit_05'),j()),0,1),(g(pick('BrakeDrum','metal_04','metal_07') if False else pick('metal_04','metal_07'),1.1*j()),0,.5)),
 heavyHit=lambda:lay((g('metal_slam_01',.95),0,1),(g('metalPot1',.7),.01,.8),(g('bfh1_metal_falling_02',1),.1,.6),(boing(),.22,.5),(g('metal_falling_02',1),.3,.25)),
 scan=lambda:lay((g('g:ding-2',1.3),0,.0) if False else (g('w:props-tape',2.1*j(),a=.25),0,.5),(g('w:click-clap-firm',.9*j()),.13,.9),(sweep(2150,2130,.05,'tri'),0,.25),(g('chop',.9*j()),.14,.8)),
 label=lambda:lay((g(pick('bookClose','bookPlace3'),1.1*j()),0,1),(g(pick('paper_01','paper_02','paper_03'),1.3*j()),.01,.5),(g('w:click-clip-firm',1),0,.5)),
 enemyShot=lambda:lay((g('w:mechanical-latch-heavy',1.1*j()),0,.8),(boing(),.03,.55),(g('w:pop-medium-out',.8),.0,.5)),
 parry=lambda:lay((g('bell_01',1.5),0,.55),(g('metalPot1',1.6),0,1),(g('metal_hit_05',1.1),0,.8)),
 danger=lambda:lay((g('w:keyboard-typing-quick-short',1.2,b=.4),0,.35),(g('w:money-register',.8),.0,.0),(g('w:notification-error-soft',.7),0,.9)),
 death=lambda:lay((g('metal_falling_01',1.0*j()),0,.9),(g('bfh1_metal_falling_01',.9),.15,.8),(boing(),.3,.6),(g('metalPot3',1.1),.55,.5),(g('w:digital-power-down',.9),0,.5),(g('metal_falling_02',1.2),.8,.25)),
 dodge=lambda:lay((g('cloth1',1.1),0,1),(g('handleSmallLeather',1),.18,.6)),
 servo=lambda:lay((g(pick('metal_02','impactTin_medium_000','impactTin_medium_002','impactTin_medium_004'),.8*j(),hi=5000),0,.8),(g('creak3',1.5*j()),.05,.18)),
 throwWell=lambda:lay((g('w:pop-large-out',.8),0,.8),(g('w:props-drip',.8,b=.8),.1,.6)),
 well=lambda:lay((g('toilet_01' if 'toilet_01' in IX else 'g:toilet_flush-1',1.0,b=2.4,fade=.3),0,1),(g('loop_bubbles_02',1.3,b=2.2,fade=.3),.2,.4)),
 pop=lambda:lay((g('w:pop-large-bubble',.6),0,1),(g('bfh1_metal_falling_02',1),.03,.7),(g('splash_01',.8),.02,.7)))
# ── C · CLEAN ENERGY ──────────────────────────────────
def zap(n,sp=1): return g(n,sp*j())
C_=dict(
 swing=lambda:lay((g('w:whoosh-fast-medium',1.15*j()),0,.6),(sweep(340*j(),150,.26,'saw',wob=.01),0,.28),(sweep(680,310,.24,'tri'),0,.25)),
 heavySwing=lambda:lay((g('w:whoosh-medium-medium',1),0,.6),(sweep(110,330,.42,'saw',wob=.015),0,.35),(sweep(221,661,.42,'tri'),0,.3)),
 hit=lambda:lay((zap('laserRetro_001',.8),0,.5),(g('w:digital-glitch-clear',1.5,b=.25),0,.5),(sweep(900*j(),120,.18,'tri'),0,.7),(g('w:impact-medium-hard',1),0,.8)),
 heavyHit=lambda:lay((g('forceField_001',1.0),0,.8),(sweep(700,48,.5,'tri'),0,.9),(g('w:digital-static',1.2,b=.35),.02,.4),(g('w:impact-deep-firm',1),0,.9)),
 scan=lambda:lay((sweep(2100,2080,.05,'tri'),0,.35),(zap(pick('laserSmall_000','laserSmall_001','laserSmall_002'),1.0),.03,.9),(sweep(1500*j(),300,.14,'saw'),.03,.3)),
 label=lambda:lay((g('w:digital-blip-clear',1.1*j()),0,.7),(sweep(1200,1210,.08,'tri'),.02,.3),(g('w:impact-light-hard',1),0,.5)),
 enemyShot=lambda:lay((zap('laserRetro_003',.8),0,.8),(sweep(520,140,.2,'saw'),0,.25)),
 parry=lambda:lay((g('w:tone-ding-high',1),0,.9),(g('forceField_002',1.3),0,.6),(sweep(2400,2390,.5,'tri'),0,.35)),
 danger=lambda:lay((g('w:notification-alert-clear',.75),0,.8),(sweep(300,290,.3,'saw'),0,.2)),
 death=lambda:lay((g('w:digital-power-down',1),0,1),(g('w:digital-corrupt',1.1,b=.7),.05,.45),(sweep(420,35,.8,'saw'),0,.3),(g('forceField_003',.8),.1,.6)),
 dodge=lambda:lay((g('w:whoosh-fast-soft',1.2),0,.8),(sweep(900,300,.18,'tri'),0,.15)),
 servo=lambda:lay((sweep(330*j(),220,.09,'saw'),0,.18),(g('w:click-rocker-firm',.8*j()),.02,.5)),
 throwWell=lambda:lay((sweep(190,720,.3,'sine',wob=.02),0,.7),(g('w:shimmer-short-soft',1),0,.5)),
 well=lambda:lay((g('w:riser-2s-soft',1),0,.6),(sweep(60,240,2.1,'saw',2,.02),0,.25),(g('forceField_000',.35),0,.7)),
 pop=lambda:lay((g('w:appear-burst',.8),0,.8),(sweep(500,30,.7),0,1),(g('w:shimmer-short-sparkle',1),.05,.5)))
STY=dict(heavy=A,scrap=B,clean=C_)
STEP={'sand':lambda:lay((g('mud_0'+str(int(rnd.integers(1,9))) if False else pick('footstep00','footstep01','footstep03','footstep07','footstep08'),.95*j(.08),hi=4200),0,.9),(filt(rnd.standard_normal(int(.09*R))*np.exp(-np.arange(int(.09*R))/R*45),900,5200)*.25,.01,.9)),
      'wood':lambda:g(pick('sfx100v2_footstep_wood_01','sfx100v2_footstep_wood_02','sfx100v2_footstep_wood_03','sfx100v2_footstep_wood_04'),j(.08)),
      'stone':lambda:lay((g(pick('footstep04','footstep05','footstep06','footstep09'),1.1*j(.08)),0,.9),(g('w:click-tap-firm',.9*j(.1)),0,.12))}
OUT=room(1.1,4200,3); HALL=room(1.8,6000,4)
def mixdown(s,name,db,ir=OUT): return s.out(name,db,ir)
def sword(k):
    d=STY[k]; s=Song(6.2)
    for t,p in((.2,-.2),(.72,.2)): s.add(d['swing'](),t,.55,p,.2); s.add(d['hit'](),t+.13,.95,p*.5,.25)
    s.add(d['heavySwing'](),1.45,.65,0,.25); s.add(d['heavyHit'](),1.78,1.1,0,.35)
    s.add(d['danger'](),2.75,.6,.3,.3); s.add(d['parry'](),3.35,1.0,.1,.4); s.add(d['swing'](),3.85,.55,0,.2); s.add(d['hit'](),3.97,.95,0,.25); s.add(d['death'](),4.15,1.0,.15,.35); return mixdown(s,f'fx_{k}_sword',-22)
def gun(k):
    d=STY[k]; s=Song(3.6)
    for i,t in enumerate((.15,.48,.81,1.5,1.83)): s.add(d['scan'](),t,.9,-.05,.3); s.add(d['label'](),t+.16,.5,.3,.35)
    s.add(d['death'](),2.15,.9,.3,.35); return mixdown(s,f'fx_{k}_gun',-22)
def fight(k):
    d=STY[k]; s=Song(13.5)
    for i in range(16): s.add((STEP['sand']() if k!='today' else d['step']()),.1+i*.31+U(-.01,.01),.32 if i<8 else .22,.05*(-1)**i,.1)
    for i in range(9): s.add(d['servo'](),.35+i*.42,.18+.035*i,.6-.05*i,.3)
    ev=[(1.0,'scan',.8,0),(1.17,'label',.4,.5),(1.35,'scan',.8,0),(1.52,'label',.4,.5),(2.2,'enemyShot',.6,-.7),(2.6,'dodge',.7,-.2),(3.3,'swing',.55,.1),(3.43,'hit',.9,.15),(3.75,'swing',.55,-.1),(3.88,'hit',.9,.1),(4.5,'danger',.6,-.4),(5.1,'parry',1,-.1),(5.5,'heavySwing',.6,0),(5.82,'heavyHit',1.1,0),(6.0,'death',.9,.2),
        (7.2,'throwWell',.8,0),(7.5,'well',.9,.1),(8.2,'servo',.5,.5),(8.5,'servo',.5,-.3),(9.65,'pop',1.15,.05),(9.9,'death',.8,-.4),(10.2,'death',.8,.45)]
    for t,n,v,p in ev: s.add(d[n](),t,v,p,.28)
    return mixdown(s,f'fx_{k}_fight',-22)
def bed(n,sec,vol_lo=None,hi=None):
    x=g(n,1,fade=.5,rise=.5,lo=vol_lo,hi=hi); y=np.zeros(int(sec*R)); i=0; k=int(.5*R)
    while i<len(y): m=min(len(x),len(y)-i); y[i:i+m]+=x[:m]; i+=len(x)-k
    return y/np.sqrt((y**2).mean())*.1
def places():
    e=lambda y:y*np.interp(np.arange(len(y))/R,[0,1,len(y)/R-1.5,len(y)/R],[0,1,1,0])
    s=Song(12); s.add(e(bed('g:wind-4',12)),0,.7,-.3,.1); s.add(e(bed('sfx100v2_loop_ambient_02',12,hi=900)),0,.3,.4,.1); s.add(e(bed('machine_06',12,hi=700)),0,.28,.7,.5)
    for t,n,v,p in((1.6,'creak2',.10,.6),(2.9,'metal_07',.10,-.8),(3.8,'metal_07',.07,-.8),(5.2,'g:crow-1',.10,.3),(7.1,'doorClose_2',.10,.7),(8.6,'metal_10',.09,-.6),(9.4,'metal_10',.07,-.6)): s.add(g(n,hi=5000),t,v,p,.9)
    for i in range(18): s.add(STEP['sand']() if i<10 else STEP['wood'](),.8+i*.52+U(-.015,.015),.3 if i<10 else .36,.05*(-1)**i,.12)
    s.out('fx_place_town',-21,OUT)
    s=Song(12); s.add(e(bed('loop_water_03',12)),0,.55,-.5,.35); s.add(e(bed('sfx100v2_loop_water_02',12)),0,.5,.45,.35); s.add(e(bed('water_flowing',12,600)),0,.25,.1,.3)
    for t,p in((1.5,-.5),(3.2,.5),(4.9,-.5),(6.6,.5),(8.3,-.2),(8.6,.2)): s.add(g('w:whoosh-medium-soft',.9,lo=500),t,.16,p,.5); s.add(g(pick('splash_03','splash_05','splash_08') if 'splash_08' in IX else 'splash_03',.9*j()),t+.9,.16,-p,.6)
    for t,n,v in((2.2,'chipsStack1',.1),(4.4,'dieThrow1',.1),(6.0,'handleCoins',.1),(7.4,'chipsHandle1',.1),(9.6,'cardSlide1',.1)):
        n=n if n in IX else n.replace('1','-1') if n.replace('1','-1') in IX else 'handleCoins'; s.add(g(n),t,v,U(-.7,.7),.8)
    for i in range(17): s.add(STEP['stone'](),.6+i*.55+U(-.015,.015),.3,.05*(-1)**i,.5)
    s.out('fx_place_casino',-21,HALL)
    s=Song(12); s.add(e(bed('spaceEngineLow_000',12,hi=500)),0,.8,0,.1); s.add(e(bed('sfx100v2_loop_machine_04',12)),0,.28,.5,.3); s.add(e(bed('sfx100v2_loop_ambient_04',12)),0,.12,-.5,.3)
    for t,n,v,p in((1.3,'creak1',.12,-.6),(3.0,'computerNoise_001',.0,.5),(3.3,'metalPot2',.10,.7),(5.0,'w:mechanical-ratchet-light',.1,-.4),(6.4,'metal_button_press1',.12,.4),(7.9,'metal_12',.08,-.7),(9.5,'w:digital-blip-subtle',.06,.5)): s.add(g(n),t,v,p,.7)
    for i in range(12): s.add(lay((g(pick('ft_step_met1','ft_step_met2','ft_step_met3'),j(.06)),0,1)),.9+i*.55,.13,.05*(-1)**i,.35)
    s.out('fx_place_ship',-21,HALL)
if __name__=='__main__':
    for k in STY:
        for f in(sword,gun,fight): x=f(k); print(k,f.__name__,round(abs(x).max(),2),flush=True)
    places(); open(HERE+'/out/used.txt','w').write('\n'.join(sorted(USED))); print(len(USED))
