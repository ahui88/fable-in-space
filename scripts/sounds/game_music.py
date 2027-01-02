# THE GAME'S MUSIC: "Caper", cut into layers that the game stacks live (src/fx/music.ts). Usage: python3 game_music.py [score ...]
# Every layer starts at .1 s and rings on after its last bar: the next round starts on top of it, so there's no seam.
import sys,json; from songs import *
import songs
OUT=HERE+'/../../src/assets/music/'; import os; os.makedirs(OUT,exist_ok=True); HEAD=.1; TAIL=2.2
DSK=DESK; q=lambda k:k+(.5 if k%4==2 else 0); sw=lambda a:a+(.66 if a%8==6 else 0); S2=lambda T,f=1:[[sw(e[0]),e[1],e[2]*f,*e[3:]] for e in T]
maj=lambda n:n+(1 if n%12 in(5,0) else 0)
# what the vibraphone answers, and a second strain for the fight
ANSWER=[[2,81,2],[4,79,2],[6,77,2],[8,74,6],[18,77,2],[20,79,2],[22,77,2],[24,72,4],[28,74,3],[34,76,2],[36,77,2],[38,79,2],[40,81,6],[50,79,2],[52,76,2],[54,72,2],[56,74,7],[66,74,2],[68,77,2],[70,81,2],[72,84,4],[76,81,3],[82,83,2],[84,79,2],[86,76,2],[88,77,6],[98,79,2],[100,76,2],[102,72,2],[104,71,4],[108,72,3],[112,74,12]]
RISE=[[0,74,3],[4,74,1.5],[6,77,2],[8,76,6],[16,77,3],[20,77,1.5],[22,81,2],[24,79,6],[32,81,3],[36,81,1.5],[38,84,2],[40,83,4],[44,81,3],[48,79,6],[56,76,6],[64,74,3],[68,74,1.5],[70,77,2],[72,81,6],[80,83,3],[84,81,2],[86,79,2],[88,83,6],[96,84,3],[100,83,2],[102,81,2],[104,79,3],[108,76,3],[112,74,14]]
W=dict(bass=-1)
def town_bed(s,t,st): caper_calm(s,t,st,8,False)
def town_tune(s,t,st): s.play(I['harmon'],[[sw(e[0]),e[1]+12,e[2]*.88,.6] for e in TUNE if e[0]<64],t,st,1.1,.015); s.play(I['sax'],[[sw(e[0]),e[1],e[2]*.9,.65] for e in TUNE if e[0]>=64],t,st,.9,.015)
def town_answer(s,t,st): s.play(I['vibes'],[[sw(a),n-12 if n>84 else n,l,.62] for a,n,l in ANSWER],t,st,1.5,.015); s.play(I['clar'],[[b*16+8,close(SEV[b][1:3],57,69),7,.35] for b in(1,3,5)],t,st,.6,.02)
def town_low(s,t,st): s.play(I['clar'],[[sw(e[0]),e[1]-0,e[2]*.92,.6] for e in TUNE],t,st,1.1,.015); s.play(I['bassoon'],[[sw(e[0]),e[1]-12,1.2,.6] for e in TUNE if e[2]<=6],t,st,1.0,.01); s.play(I['flute'],[[sw(e[0]),e[1]+12,e[2]*.9,.45] for e in TUNE if e[0]>=64],t,st,.9,.02)
def two(f): return lambda s,t,st:(f(s,t,st,0),f(s,t+128*st,st,1))
def _bed(s,t,st,half):
    Wk=WALK if not half else [[38,38,45,41],[36,36,43,40],[41,41,48,45],[40,40,43,47],[38,38,45,41],[43,43,50,47],[45,45,52,49],[38,45,41,37]]
    s.play(I['bass'],each(lambda b:[[b*16+q(2*i),(Wk[b]*2)[i],1.8,.9] for i in r(0,8)]),t,st,1.1,.004); s.play(I['tuba'],each(lambda b:[[b*16,Wk[b][0]-(0 if Wk[b][0]<41 else 12),2,.8]]),t,st,.6)
    s.play(I['tom'],each(lambda b:[[b*16+q(k),(-2 if k%4 else 0),1,.95 if k in(0,6,8,14) else .5] for k in r(0,16) if k%2==0]),t,st,1.0,.004); s.play(I['tom1'],each(lambda b:[[b*16+q(k),0,1,.8] for k in((10,12,14) if b%4==3 else (4,))]),t,st,.8,.004)
    s.play(I['kick'],each(lambda b:[[b*16,0,1,.9],[b*16+6.5,0,1,.6],[b*16+8,0,1,.8]]),t,st,1.0); s.play(I['hatopen'],each(lambda b:[[b*16+4,0,1,.8],[b*16+12,0,1,.8]]),t,st,1.1); s.play(I['ride'],each(lambda b:[[b*16+q(k),0,1,.8 if k%4==0 else .5] for k in(0,4,6,8,12,14)]),t,st,1.8)
    s.play(I['kit'],each(lambda b:[[b*16+4,0,1,.9],[b*16+12,0,1,.95]]+([[b*16+k,0,1,.5+.03*k] for k in(9,10,13,14,15)] if b==7 else [])),t,st,1.0,.004); s.play(I['crash'],[[0,0,8,.9],[64,0,8,.6]],t,st,.7)
S3=[[53,57,60,64],[52,55,60,64],[53,57,60,65],[52,55,59,64],[53,57,60,64],[53,55,59,62],[52,55,57,61],[53,57,60,64]]
def _brass(s,t,st,half):
    C_=SEV if not half else S3; hits=(lambda b:((0,3),(6.5,1.3)) if b%2==0 else ((2.5,1.3),(8,1.5),(10.5,3))) if not half else (lambda b:((6.5,1.3),(8,1.3),(14.5,1.3)) if b%4<3 else ((0,1.3),(4,1.3),(8,1.3),(10.5,1.3),(12,3)))
    for n,a,w in(('trst',12,1.1),('bonest',0,1.0),('hornst',0,.7)): s.play(I[n],each(lambda b:[[b*16+k,[x+a for x in (C_[b][1:] if n=='trst' else C_[b][:3])],l,.95] for k,l in hits(b)]),t,st,.62*w,.006)
    T=TUNE if not half else [[a,n-12,l] for a,n,l in RISE]
    s.play(I['sax'],[[q(e[0]%16)+e[0]//16*16,e[1],e[2]*.9,.95] for e in T],t,st,1.15,.008); s.play(I['bone'],[[q(e[0]%16)+e[0]//16*16,e[1]-12 if e[1]>65 else e[1],e[2]*.9,.9] for e in T],t,st,.7,.008)
    if half: s.play(I['trumpet'],[[q(e[0]%16)+e[0]//16*16,e[1],e[2]*.9,.9] for e in RISE if e[0]>=64],t,st,.8,.008)
    else: s.play(I['trumpet'],[[116,81,10,.95],[116,77,10,.9]],t,st,.6)
def _boss(s,t,st,half):
    lo=[26,26,29,24,26,31,33,26]; C_=SEV if not half else S3
    s.play(I['timp'],each(lambda b:[[b*16+k,(lo[b]-26)%12-(12 if (lo[b]-26)%12>6 else 0),2,v] for k,v in((0,1),(3,.5),(6,.7),(8,.9),(11,.5),(14,.7))]),t,st,1.1,.004); s.play(I['boom'],each(lambda b:[[b*16,0,4,1],[b*16+8,0,3,.7]]),t,st,1.0,.003)
    s.play(I['horn'],each(lambda b:[[b*16,[C_[b][0],C_[b][2]],14,.9]]),t,st,1.1,.01); s.play(I['bone'],each(lambda b:[[b*16,lo[b]+12,7,.95],[b*16+8,lo[b]+13 if b%2 else lo[b]+19,6,.9]]),t,st,1.1,.008)
    s.play(I['cspic'],each(lambda b:[[b*16+k,lo[b]+12+(0,0,1,0,3,0,1,0)[k%8],1.2,.9 if k%4==0 else .6] for k in r(0,16)]),t,st,1.3,.005); s.play(I['vspic'],each(lambda b:[[b*16+k,C_[b][(0,1,2,3,2,1)[k%6]]+12,1.2,.75] for k in r(0,16)]),t,st,.9,.005)
    s.play(I['bells'],[[0,50,16,.7],[64,50,16,.6]],t,st,1.0); s.play(I['anvil'],each(lambda b:[[b*16+12,-5,1,.8]] if b%2 else []),t,st,.7)
fight_bed,fight_brass,fight_boss=two(_bed),two(_brass),two(_boss)
def lounge_bed(s,t,st):
    caper_calm(s,t,st,8,False,.85); s.play(I['piano'],each(lambda b:[[b*16+10.66,[n+12 for n in SEV[b]],1.5,.4]]+([[b*16+14.66,[n+12 for n in SEV[b]],1,.35]] if b%2==0 else [])),t,st,.6); s.play(I['violins'],each(lambda b:[[b*16,[SEV[b][2]+12,SEV[b][3]+12],16,.25]]),t,st,.35)
def lounge_tune(s,t,st): s.play(I['sax'],[[sw(e[0])+.4,e[1],e[2]*.97,.5] for e in TUNE],t,st,1.2,.02)
def lounge_keys(s,t,st): s.play(I['piano'],[[sw(a)+.2,[n,n-12] if l>4 else n,l,.6] for a,n,l in ANSWER],t,st,1.2,.02); s.play(I['harmon'],[[60,74,4,.45],[116,81,10,.4]],t,st,.9,.02)
def home_bed(s,t,st):
    s.play(I['vibes'],each(lambda b:[[b*16+2*i,([ROOT[b]+12]+[n+12 for n in SEV[b]])[j],6,.45 if i else .6] for i,j in enumerate([0,1,3,2,4,2,3,1])]),t,st,.8,.012); s.play(I['bass'],each(lambda b:[[b*16,ROOT[b],7,.55],[b*16+10,ROOT[b]+7-(12 if ROOT[b]>40 else 0),5,.4]]),t,st,.8)
    s.play(I['violas'],each(lambda b:[[b*16,close(CH[b],53,65),16,.3]]),t,st,.35,.03); s.play(I['celli'],each(lambda b:[[b*16,ROOT[b]+12,16,.3]]),t,st,.35,.03)
def home_tune(s,t,st): s.play(I['piano'],[[e[0],e[1]+12,e[2],.42] for e in TUNE],t,st,1.1,.02)
def home_warm(s,t,st): s.play(I['clar'],[[e[0],e[1],e[2]*.96,.45] for e in TUNE if e[0]<64],t,st,1.0,.02); s.play(I['horn'],[[e[0],e[1]-12 if e[1]>67 else e[1],e[2]*.96,.35] for e in TUNE if e[0]>=64],t,st,.7,.02)
CM=[[50,54,57,61],[50,54,57,59],[54,57,61,64],[52,55,57,61],[50,54,57,61],[50,55,59,62],[52,55,57,61],[50,54,57,59]]; RM=[38,38,42,45,38,43,45,38]
def smile_bed(s,t,st):
    s.play(I['bass'],each(lambda b:[[b*16,RM[b],5,.75],[b*16+6,RM[b]+7-(12 if RM[b]>41 else 0),2,.55],[b*16+8,RM[b]+7-(12 if RM[b]>41 else 0),5,.7],[b*16+14,RM[b],2,.5]]),t,st,1.0); s.play(I['strum'],each(lambda b:[[b*16+k,[n+12 for n in CM[b]],1.6,.6] for k in((0,3,6,10,13) if b%2==0 else (2,5,8,11,14))]),t,st,.8,.01)
    s.play(I['shaker'],each(lambda b:[[b*16+k,0,1,.55 if k%4==2 else .28] for k in r(0,16)]),t,st,.7); s.play(I['stick'],each(lambda b:[[b*16+k,0,1,.6] for k in((0,6,12) if b%2==0 else (4,8))]),t,st,.8); s.play(I['claps'],each(lambda b:[[b*16+4,0,1,.6],[b*16+12,0,1,.6],[b*16+13,0,1,.4]] if b%4==3 else []),t,st,1.0)
    s.play(I['vibes'],each(lambda b:[[b*16,[n+12 for n in CM[b][1:]],9,.35]]),t,st,.6)
def smile_tune(s,t,st): T=[[e[0],maj(e[1]),e[2]] for e in TUNE]; s.play(I['flute'],[[a,n+12,l*.85,.65] for a,n,l in T],t,st,1.2,.01); s.play(I['glock'],[[a,n+24,l,.45] for a,n,l in T],t,st,.8,.006); s.play(I['vpizz'],[[a,n,1.5,.5] for a,n,l in T],t,st,.7)
def smile_choir(s,t,st): T=[[e[0],maj(e[1]),e[2]] for e in TUNE]; s.play(I['ocarina'],[[a,n+12,l*.9,.6] for a,n,l in T if a<64],t,st,1.1,.02); s.play(I['ocarina'],[[a,maj(n+12-3) if (n-3)%12 in(1,2,4,6,7,9,11) else n+12-4,l*.9,.5] for a,n,l in T if a<64],t,st,.8,.02); s.play(I['xylo'],[[a,n+24,l,.5] for a,n,l in T if a>=64],t,st,1.0); s.play(I['clar'],[[a,n,l*.8,.5] for a,n,l in T if a>=64],t,st,.9)
SCORE=dict(town=(88,1,128,dict(bed=town_bed,tune=town_tune,answer=town_answer,low=town_low),'caper_town',-19),fight=(176,1,256,dict(bed=fight_bed,brass=fight_brass,boss=fight_boss),'caper_fight',-16.5),lounge=(84,1,128,dict(bed=lounge_bed,tune=lounge_tune,keys=lounge_keys),'caper_casino',-19.5),home=(66,1,128,dict(bed=home_bed,tune=home_tune,warm=home_warm),'',-22),smile=(108,1,128,dict(bed=smile_bed,tune=smile_tune,choir=smile_choir),'',-20))
EXTRA=dict(fight=dict(timp=4,boom=4,horn=-2,cspic=2,vspic=1,anvil=3,bells=2),town=dict(clar=2,bassoon=4,flute=2),home=dict(vibes=-3,piano=-1,violas=3,celli=2,horn=-2,clar=1),smile=dict(strum=0,shaker=8,stick=8,claps=10,flute=1,glock=7,vpizz=1,vibes=-5,bass=-2,ocarina=-1,xylo=5,clar=0),lounge=dict(harmon=4))
def mix(f,sec,key,k):
    NOW.clear(); NOW.update(DSK.get(key,{})); NOW.update(EXTRA.get(k,{})); s=Song(sec); f(s); ir=room(); w=np.stack([fftconvolve(s.wet[:,c],ir[:,c])[:len(s.dry)] for c in(0,1)],1); x=filt(s.dry+w,38); return x+.55*filt(x,3800,None,1)-.25*filt(x,None,90,1)
def soft(x): p=.8; a=np.abs(x); return np.where(a<p,x,np.sign(x)*(p+(1-p)*np.tanh((a-p)/(1-p))*.95))
def write(name,x,rate=96):
    f=int(.3*R); x=x.copy(); x[-f:]*=np.linspace(1,0,f)[:,None]**2; sf.write(HERE+'/out/g.wav',soft(x),R); os.system(f'ffmpeg -v error -y -i {HERE}/out/g.wav -c:a libmp3lame -b:a {rate}k -ar 44100 {OUT}{name}.mp3')
    print(name,'%.1fs'%(len(x)/R),os.path.getsize(f'{OUT}{name}.mp3')//1024,'KB peak %.2f'%np.abs(x).max(),flush=True)
def lvl(x,db): w=int(.4*R); e=np.array([np.sqrt((x[i:i+w]**2).mean()) for i in range(0,len(x)-w,w//2)]); return 10**(db/20)/np.sqrt((e[e>e.max()*.18]**2).mean())
def stinger(name,f,sec,key,db): x=mix(f,sec,key,'fight'); write(name,x*lvl(x,db))
def won(s): st=60/176/4; s.play(I['trst'],[[0,[69,74,77],1.3,.95],[2.5,[69,74,77],1.3,.9],[4,[71,76,79],1.3,.95],[6.5,[72,77,81],1.3,.95],[8,[74,78,81,86],12,1]],.1,st,.8,.004); s.play(I['bonest'],[[0,[50,57],1.3,.95],[2.5,[50,57],1.3,.9],[4,[48,55],1.3,.95],[6.5,[53,60],1.3,.95]],.1,st,.9,.004); s.play(I['bone'],[[8,[50,57,62],12,.95]],.1,st,.9); s.play(I['trumpet'],[[8,[74,78,81],12,.9]],.1,st,.8); s.play(I['sax'],[[0,62,1.3,.9],[2.5,62,1.3,.9],[4,64,1.3,.9],[6.5,65,1.3,.9],[8,66,12,.95]],.1,st,1); s.play(I['kit'],[[0,0,1,.9],[2.5,0,1,.8],[4,0,1,.9],[6.5,0,1,.9],[8,0,1,1]],.1,st,1); s.play(I['crash'],[[8,0,12,.9]],.1,st,1); s.play(I['kick'],[[0,0,1,.9],[8,0,1,1]],.1,st,1); s.play(I['timp'],[[8,0,8,.9]],.1,st,.8); s.play(I['bass'],[[0,38,2,.9],[4,36,2,.9],[8,38,10,.9]],.1,st,1)
def arrives(s): st=60/88/4; s.play(I['bone'],[[0,[38,45],7,1],[8,[39,46],12,1]],.1,st,1.3); s.play(I['horn'],[[0,[50,57],7,.95],[8,[51,58],12,.95]],.1,st,1.1); s.play(I['tuba'],[[0,26,3,1],[8,27,3,1]],.1,st,1.2); s.play(I['boom'],[[0,0,6,1],[8,0,6,1]],.1,st,1.2); s.play(I['timp'],[[0,0,4,1],[6,0,1,.6],[7,0,1,.7],[8,1,6,1]]+[[12+k*.5,1,1,.3+.05*k] for k in r(0,14)],.1,st,1); s.play(I['bells'],[[0,50,14,.8],[8,51,14,.8]],.1,st,1); s.play(I['bsus'],[[0,26,20,.9]],.1,st,1); s.play(I['vspic'],[[8+k*.5,75+(k%2),.6,.4+.03*k] for k in r(0,20)],.1,st,.7); s.play(I['swell'],[[6,0,10,.9]],.1,st,1)
def down(s): st=60/88/4; [s.play(I['bone'],[[a,n,l,.8]],.1,st,1.2) for a,n,l in((0,58,3.4),(4,57,3.4),(8,56,3.4),(12,55,10))]; s.play(I['harmon'],[[0,70,3.4,.6],[4,69,3.4,.6],[8,68,3.4,.6],[12,67,10,.6]],.1,st,.8); s.play(I['bass'],[[0,46,3,.7],[4,45,3,.7],[8,44,3,.7],[12,43,8,.8]],.1,st,1); s.play(I['kit'],[[20,0,1,.6]],.1,st,.8); s.play(I['hat'],[[22,0,1,.6]],.1,st,1)
if __name__=='__main__':
    want=sys.argv[1:] or [*SCORE,'stings']; facts={}
    for k,(bpm,_,steps,parts,key,db) in SCORE.items():
        st=60/bpm/4; L=steps*st; facts[k]=round(L,5)
        if k not in want: continue
        X={n:mix(lambda s:f(s,HEAD,st),HEAD+L+TAIL,key,k) for n,f in parts.items()}; g=lvl(X['bed']+X[list(X)[1]],db); [write(f'{k}-{n}',x*g,112 if k=='fight' else 96) for n,x in X.items()]
    if 'stings' in want: stinger('sting-won',won,4.2,'caper_fight',-15); stinger('sting-boss',arrives,5.5,'caper_fight',-15); stinger('sting-down',down,5.2,'caper_casino',-18)
    print(facts)
