# Every sound effect of the game, in one file: python3 fx_game.py <tight|wide|office>   -> src/assets/sounds/effects.mp3 + src/config/effectSheet.json
import sys; STYLE=sys.argv[1] if len(sys.argv)>1 else 'tight'; sys.argv=sys.argv[:1]
from fx2 import *
import json,os
from insts import make; I=make(); D_=F.STY[STYLE]; OUT=HERE+'/../../src/'; os.makedirs(OUT+'assets/sounds',exist_ok=True)
def band(*notes,step=.09,wet=.25):
    """A few notes from the Caper band: (instrument, step, notes, length, loudness)"""
    n=max(a+l for _,a,_,l,_ in notes)*step+1.6; s=Song(n); [s.play(I[i],[[a,m,l,v]],.0,step,1,0) for i,a,m,l,v in notes]; ir=room(1.3,5200,5); w=np.stack([fftconvolve(s.wet[:,c],ir[:,c])[:len(s.dry)] for c in(0,1)],1); return (s.dry+w*wet*3).mean(1)
def spark(n,sec): 
    y=np.zeros(N(sec)+N(.1))
    for _ in range(n): a=int(rnd.random()**1.8*N(sec)); k=norm(filt(nz(.01),3000,15000))*env(.01,.0002,.005)*U(.2,1); y[a:a+len(k)]+=k
    return y
def dog(f): t=T(.13); p=f*(1+.55*np.sin(np.pi*t/.13))*(1-.25*t/.13); s=2*(np.cumsum(p)/R%1)-1; x=svf(s+.25*nz(.13),600+900*np.sin(np.pi*t/.13),2.2)+.6*svf(s,1900+500*np.sin(np.pi*t/.13),4); return norm(x)*env(.13,.008,.12)
S_=dict(
 swing=(3,D_['swing'],.42),heavySwing=(2,D_['heavySwing'],.6),hit=(4,D_['hit'],.85),heavyHit=(2,D_['heavyHit'],1.05),scan=(4,D_['scan'],.62),enemyShot=(3,D_['enemyShot'],.42),parry=(2,D_['parry'],.85),danger=(1,D_['danger'],.55),death=(3,D_['death'],.85),dodge=(2,D_['dodge'],.5),servo=(4,D_['servo'],.3),throwWell=(1,D_['throwWell'],.6),well=(1,D_['well'],.75),pop=(1,D_['pop'],1.1),
 charge=(1,lambda:lay((fmz(60,210,.36,1.0,2.2,-3,.9)*np.linspace(.2,1,N(.36)),0,.6),(whoosh(.36,.85,200,2400,2.),0,.5)),.3),
 shot=(3,lambda:tail(glue(lay((fmz(2400*j(),280,.15,1.41,5),0,1),(thump(240,70,.1),0,.6),(norm(filt(nz(.015),3000,13000))*env(.015,.0002,.008),0,.6)),1.6),.4,6000,.1),.5),
 complaint=(2,lambda:tail(glue(lay((stamp(),0,1),(thump(160,36,.45,.6),0,1.3),(norm(filt(nz(.14),200,3600))*env(.14,.0006,.11),0,.8),(modal(240,PLATE[:8],.5,.7,1.6),.004,.3)),2),.8,4200,.16),.9),
 splash=(2,lambda:tail(lay((norm(svf(nz(.34),1900*np.exp(-T(.34)*7)+300,1.1))*env(.34,.004,.3),0,.9),(np.sin(2*np.pi*np.cumsum(240*np.exp(-T(.2)*6)+80)/R)*env(.2,.002,.2),0,.6),*[(np.sin(2*np.pi*np.cumsum(U(500,1100)*1.8**(T(.05)/.05))/R)*env(.05,.003,.05),U(.06,.3),U(.1,.25)) for _ in range(7)]),.5,5000,.12),.7),
 zip=(3,lambda:tail(glue(lay((fmz(1500*j(),330,.1,3.01,3),0,.9),(modal(1900*j(.05),CAN[:4],.07,.6,2.5),0,.4),(thump(200,90,.07),0,.4)),1.4),.35,6000,.08),.4),
 regards=(2,lambda:tail(lay((modal(1319,[1,2,3.01],.5,.35,.3,0),0,.45),(modal(1760,[1,2,3.01],.5,.35,.3,0),.05,.35),(D_['scan'](),.09,.8)),.7,6000,.14),.55),
 swap=(1,lambda:lay((modal(900,CAN[:5],.06,.6,3),0,.7),(norm(svf(nz(.07),1200+2200*T(.07)/.07,2)),.02,.25),(modal(1300,CAN[:5],.08,.7,2.5),.075,.9),(thump(190,90,.06),.075,.6)),.42),
 warning=(1,lambda:lay((fmz(520,760,.13,1,1.2,4),0,.5),(modal(784,[1,2.01],.2,.4,.3,0),0,.4)),.3),
 overheat=(1,lambda:lay((norm(svf(nz(.9),5200*np.exp(-T(.9)*2.2)+700,1.3))*env(.9,.01,.95),0,.8),(fmz(300,120,.3,1.5,3,8),0,.5),(spark(24,.5),.02,.4)),.5),
 hurt=(3,lambda:glue(lay((thump(200,62,.2),0,1.2),(norm(filt(nz(.08),200,2200))*env(.08,.001,.06),0,.9),(modal(300*j(.1),PLATE[:5],.14,.5,3),0,.25)),1.5),.7),
 guard=(1,lambda:lay((whoosh(.1,.4,900,4200,1.6),0,.5),(modal(1250,BLADE[:3],.25,.5,1,0),.04,.25)),.32),
 clang=(3,lambda:tail(lay((modal(560*j(.08),PLATE[:10],.45,.78,1.3),0,.9),(norm(filt(nz(.02),2000,11000))*env(.02,.0002,.01),0,.8),(thump(190,80,.08),0,.5)),.5,6500,.12),.6),
 shieldBreak=(1,lambda:tail(glue(lay((crunch(.7,1800,14000,300),0,1),(modal(380,PLATE,.9,.84,1),0,.8),(thump(170,40,.4),0,1.1)),1.8),1,6000,.2),.9),
 rage=(1,lambda:tail(glue(lay((norm(svf(2*(np.cumsum(58*(1+.9*(T(1.2)/1.2)))/R%1)-1+.5*nz(1.2),300+900*np.sin(np.pi*T(1.2)/1.2),1.6))*np.minimum(1,T(1.2)/.15)*np.minimum(1,(1.2-T(1.2))/.25),0,1),(thump(90,38,1.1,.2),0,.9),(modal(95,PLATE[:8],1.2,.8,.8),0,.5)),2),1.5,2600,.3),.95),
 bark=(3,lambda:lay((dog(430*j()),0,1),(dog(470*j()),.19,.85)),.5),
 dig=(1,lambda:lay(*[(norm(filt(nz(.15),300,3200))*env(.15,.02,.13),t,.9) for t in(0,.2,.41)],(modal(1400,[1,2,3],.5,.4,.3,0),.62,.35)),.5),
 slots=(1,lambda:lay(*[(modal(f,[1,2.0,3.01],.5,.4,.3,.0006),t,.5) for f,t in((1319,0),(1568,.09),(2093,.18),(2637,.27))],*[(modal(1500*j(.1),CAN[:4],.05,.6,3),k*.045,.3) for k in range(7)]),.35),
 engine=(1,lambda:lay((norm(svf(nz(2.6),150+1500*(T(2.6)/2.6)**2,.8))*np.minimum(1,T(2.6)/.5)*np.minimum(1,(2.6-T(2.6))/.7),0,.9),(np.sin(2*np.pi*np.cumsum(38+70*(T(2.6)/2.6)**1.6)/R)*np.minimum(1,T(2.6)/.3)*np.minimum(1,(2.6-T(2.6))/.6),0,.9),(crunch(.5,300,3000,60),0,.3)),.7),
 hinge=(2,lambda:lay((norm(svf(2*(np.cumsum(70+25*np.sin(2*np.pi*2.3*T(.42))+20*rnd.random())/R%1)-1,900+500*np.sin(2*np.pi*1.7*T(.42)),7))*np.sin(np.pi*T(.42)/.42),0,.5),(F.g('doorClose_2' if 'doorClose_2' in F.IX else 'bookClose',1),.36,.7)),.35),
 sign=(1,lambda:lay((drawer(),0,.6),(fmz(85,150,.75,1,1.6,-1,1.5)*.6,.1,.4),(modal(1047,[1,2,3],.6,.4,.3,0),.86,.5)),.4),
 bell=(1,lambda:lay((ding(2349,1.0),0,.9),(ding(2349,.8),.13,.5)),.28),
 slide=(1,lambda:lay((norm(svf(nz(.32),600+1100*T(.32)/.32,1.6))*np.linspace(.4,1,N(.32)),0,.6),(thump(110,52,.14),.3,1),(modal(300,CAN[:6],.2,.6,2),.3,.35)),.45),
 door=(1,lambda:tail(lay((norm(svf(nz(.4),1900-1200*T(.4)/.4,1.2))*np.sin(np.pi*T(.4)/.4)**.6,0,.6),(thump(150,50,.25),.34,1),(modal(210,PLATE[:8],.4,.7,1.6),.34,.45)),.7,3800,.16),.55),
 interns=(1,lambda:lay((band(('sax',0,62,1.3,.7),('harmon',1.4,69,1.6,.6)),0,1),(paper(.2,90),.02,.2)),.5),clockOut=(1,lambda:lay((band(('harmon',0,69,1.3,.5),('sax',1.4,62,1.6,.6)),0,1),(stamp(),.34,.4)),.5),
 wellReady=(1,lambda:np.sin(2*np.pi*np.cumsum(120*2**(T(.18)/.18))/R)*env(.18,.02,.2),.4),wellAway=(1,lambda:np.sin(2*np.pi*np.cumsum(200*.5**(T(.18)/.18))/R)*env(.18,.02,.2),.35),
 perfect=(1,lambda:lay((band(('glock',0,86,2,.6),('glock',.7,93,3,.7)),0,1)),.45),
 buy=(1,lambda:lay((drawer(),.05,.6),(ding(2093,.8),.0,.8),(ding(2637,.9),.08,.6)),.45),
 gate=(1,lambda:tail(lay((norm(svf(nz(.6),2600*np.exp(-T(.6)*4)+200,1.4))*env(.6,.01,.6),0,.6),(thump(120,40,.5,.5),.02,1),(modal(150,PLATE[:9],.8,.8,1.2),.25,.6)),.9,3600,.2),.65),
 coins=(3,lambda:lay(*[(modal(U(2600,4300),[1,1.53,2.31,2.97],.28,.7,.3,.0006),t,U(.5,1)) for t in(0,.05,.11,.15,.24)]),.35),
 deedGood=(1,lambda:band(('vibes',0,[69,74],3,.6),('vibes',1.6,[74,78,81],6,.6),('glock',1.6,93,5,.4)),.5),
 deedEvil=(1,lambda:band(('bone',0,[46,52],2.2,.7),('bone',2.4,[45,51],6,.7),('timp',2.4,-1,3,.7)),.55),
 quest=(1,lambda:band(('trst',0,[65,69],1.1,.7),('trst',1.3,[65,69],1.1,.7),('trst',2.6,[69,74,77],3,.85),('bonest',2.6,[50,57],3,.8),('vibes',2.6,[77,81,86],8,.5)),.6),
 click=(3,lambda:lay((modal(1700*j(),CAN[:4],.035,.5,3),0,.8),(thump(260,150,.03),0,.5)),.22),
 step=(6,lambda:lay((F.STEP['sand'](),0,1)),.16),stepWood=(4,lambda:F.STEP['wood'](),.2),stepStone=(4,lambda:F.STEP['stone'](),.16),stepMetal=(3,lambda:g(pick('ft_step_met1','ft_step_met2','ft_step_met3'),j(.06),hi=6000),.13),
 knockout=(1,lambda:tail(lay((thump(140,30,1.1,.3),0,1.2),(whoosh(.9,.2,90,1200,1),0,.4)),1.2,2200,.3),.8),
 wave=(1,lambda:band(('bonest',0,[50,57],1.2,.9),('trst',0,[62,65,69],1.2,.9),('kit',0,0,1,.9),('bonest',1.5,[51,58],3,.95),('trst',1.5,[63,66,70],3,.95),('kick',1.5,0,1,1),('crash',1.5,0,4,.6)),.6),
 cleared=(1,lambda:band(('trst',0,[65,69,74],1,.8),('trst',1.3,[69,74,78],4,.9),('bonest',1.3,[50,57],4,.9)),.6))
y=[np.zeros(N(.1))]; at=.1; sheet={}
for name,(n,make_,vol) in S_.items():
    rows=[]
    for _ in range(n):
        x=make_(); x=np.asarray(x,float).ravel(); e=np.abs(x); first=max(0,int(np.argmax(e>e.max()*.02))-N(.002)); x=x[first:]; last=len(x)-int(np.argmax(np.abs(x[::-1])>np.abs(x).max()*.004)); x=x[:last]; k=min(len(x),N(.03)); x[-k:]*=np.linspace(1,0,k)
        w=filt(x,120,7000); w2=np.sqrt(np.convolve(w**2,np.ones(N(.05))/N(.05),'same')).max()+1e-9; x=x*min(.30*vol/w2,.97/np.abs(x).max()); gap=N(.12); y+= [x,np.zeros(gap)]; rows.append([round(at,4),round(len(x)/R,4)]); at+=(len(x)+gap)/R
    sheet[name]=rows
y=np.concatenate(y); sf.write(HERE+'/out/effects.wav',y,R); os.system(f'ffmpeg -v error -y -i {HERE}/out/effects.wav -ac 1 -c:a libmp3lame -b:a 128k {OUT}assets/sounds/effects.mp3'); json.dump(sheet,open(OUT+'config/effectSheet.json','w'),separators=(',',':')); print(STYLE,len(sheet),'sounds',round(at,1),'s',os.path.getsize(OUT+'assets/sounds/effects.mp3')//1024,'KB peak',round(np.abs(y).max(),2)); print(len(F.USED),sorted({os.path.relpath(f,S).split('/')[0]+'/'+os.path.relpath(f,S).split('/')[1] for f in F.USED}))
