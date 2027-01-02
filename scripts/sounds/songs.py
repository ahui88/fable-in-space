# Three scores for the same game. One tune (the courier's) in every one of them.
import sys
from insts import *
I=make(); r=lambda a,b:range(a,b)
# The courier's tune, D dorian, 8 bars of 16 steps: [step, note, length]
TUNE=[[0,62,6],[6,65,2],[8,69,8],[16,67,4],[20,65,2],[22,64,2],[24,62,8],[32,72,6],[38,69,2],[40,65,4],[44,69,4],[48,67,12],[60,64,4],
      [64,62,6],[70,65,2],[72,69,4],[76,74,4],[80,71,6],[86,69,2],[88,67,4],[92,71,4],[96,72,4],[100,71,2],[102,67,2],[104,64,4],[108,67,4],[112,62,15]]
CH=[[50,53,57],[50,53,57],[53,57,60],[48,52,55],[50,53,57],[43,47,50],[48,52,55],[50,53,57]]  # Dm Dm F C Dm G C Dm
ROOT=[38,38,41,36,38,43,36,38]
up=lambda t,k,v=.7,a=0: [[e[0]+a,e[1]+k,e[2],v] for e in t]
def close(chord,lo,hi):
    o=[]
    for n in chord:
        while n<lo: n+=12
        while n>hi: n-=12
        o.append(n)
    return sorted(o)
def each(f,bars=8): return [x for b in r(0,bars) for x in f(b)]
# ───────────────── 1 · DUST: harmonica, strings, whip and anvil
def dust_calm(s,t,st,bars=8,tune=True,v=1):
    s.play(I['strum'],each(lambda b:[[b*16+k,([ROOT[b%8]+12]+[n+12 for n in CH[b%8]])[j],3,.55 if k else .75] for k,j in ((0,0),(3,2),(6,1),(8,3),(10,2),(12,1),(14,3))],bars),t,st,.8*v,.01)
    s.play(I['bass'],each(lambda b:[[b*16,ROOT[b%8]-(0 if ROOT[b%8]<41 else 12),6,.7],[b*16+8,ROOT[b%8]+7-12,5,.5]],bars),t,st,.9*v)
    s.play(I['violas'],each(lambda b:[[b*16,close(CH[b%8],53,64),16,.3]],bars),t,st,.34*v,.02); s.play(I['celli'],each(lambda b:[[b*16,ROOT[b%8]+12,16,.3]],bars),t,st,.34*v,.02)
    s.play(I['block'],each(lambda b:[[b*16+4,0,1,.3],[b*16+7,-3,1,.22],[b*16+12,0,1,.3]],bars),t,st,.6*v); s.play(I['shaker'],each(lambda b:[[b*16+k,0,1,.5 if k%4==2 else .25] for k in r(0,16,) if k%2==0],bars),t,st,.45*v)
    if tune:
        s.play(I['harmonica'],[e for e in up(TUNE,12,.62) if e[0]<64],t,st,.85*v,.02); s.play(I['ocarina'],[e for e in up(TUNE,12,.7) if e[0]>=64],t,st,.85*v,.02)
        s.play(I['bells'],[[0,62,12,.25],[64,62,12,.2]],t,st,.5*v)
def dust_fight(s,t,st,bars=8):
    g=lambda b:[[b*16+k,0,1,v] for k,v in((0,1),(2,.45),(3,.5),(4,.85),(6,.45),(7,.5),(8,1),(10,.45),(11,.5),(12,.85),(14,.55),(15,.6))]
    s.play(I['cspic'],each(lambda b:[[a,ROOT[b%8]+12,1.4,v*.95] for a,_,_,v in g(b)],bars),t,st,.95,.005); s.play(I['bspic'],each(lambda b:[[a,ROOT[b%8]-(0 if ROOT[b%8]<41 else 12)+0,1.4,v] for a,_,_,v in g(b)],bars),t,st,.9,.005)
    s.play(I['vspic'],each(lambda b:[[b*16+k,close(CH[b%8],62,74)[j],1.3,.6+.25*(k%4==0)] for k,j in zip(r(0,16),[0,1,2,1]*4)],bars),t,st,.5,.005)
    s.play(I['snare'],each(lambda b:[[a,0,1,v*.72] for a,_,_,v in g(b)],bars),t,st,.75,.004); s.play(I['boom'],each(lambda b:[[b*16,0,4,.95],[b*16+8,0,4,.6]],bars),t,st,.9,.003)
    s.play(I['timp'],each(lambda b:[[b*16,ROOT[b%8]-43,4,.8],[b*16+12,ROOT[b%8]-43,2,.5]],bars),t,st,.55,.003)
    s.play(I['trumpet'],up(TUNE,12,.85),t,st,1.0,.008); s.play(I['horn'],up(TUNE,0,.8),t,st,.7,.01)
    s.play(I['bone'],each(lambda b:[[b*16,ROOT[b%8]+12,7,.75],[b*16+8,ROOT[b%8]+7,7,.65]],bars),t,st,.5)
    s.play(I['anvil'],each(lambda b:[[b*16+8,-4,1,.8]] if b%2 else [],bars),t,st,.9); s.play(I['whip'],[[28,0,1,1],[60,0,1,1],[92,0,1,1],[124,0,1,1]],t,st,.8); s.play(I['crash'],[[0,0,8,.8],[64,0,8,.7]],t,st,.8)
    s.play(I['strum'],each(lambda b:[[b*16+k,[n+12 for n in CH[b%8]],1.5,.8] for k in (4,12)],bars),t,st,.6)
def dust_casino(s,t,st,bars=8):
    s.play(I['piano'],each(lambda b:[[b*16,ROOT[b%8]+(0 if ROOT[b%8]>40 else 12)-12,3,.7],[b*16+8,ROOT[b%8]+7-(12 if ROOT[b%8]>40 else 0),3,.62]]+[[b*16+k,close(CH[b%8],57,69),2.2,.5] for k in(4,12)],bars),t,st,.9,.008)
    s.play(I['piano'],[[e[0]+(0),[e[1]+12,e[1]+24] if e[2]>3 else e[1]+12,e[2],.72] for e in TUNE]+[[b*16+k,CH[b][j]+24,1.6,.5] for b in(1,3,5) for k,j in((10,0),(12,1),(14,2))],t,st,.75,.012)
    s.play(I['cpizz'],each(lambda b:[[b*16+k,ROOT[b%8]+12,2,.5] for k in(0,8)],bars),t,st,.6); s.play(I['harmonica'],[[32,77,14,.35],[48,76,14,.35],[96,76,14,.35],[112,74,14,.35]],t,st,.35)
    s.play(I['stick'],each(lambda b:[[b*16+4,0,1,.4],[b*16+12,0,1,.4]],bars),t,st,.4); s.play(I['tamb'],each(lambda b:[[b*16+k,0,1,.3] for k in(2,6,10,14)],bars),t,st,.35)
# ───────────────── 2 · CAPER: a big band on a job
SEV=[[53,57,60,64],[53,57,60,64],[57,60,64,65],[52,55,58,62],[53,57,60,64],[53,57,59,64],[52,55,59,62],[53,57,60,64]]
WALK=[[38,41,45,48],[50,48,45,40],[41,45,48,45],[36,40,43,37],[38,41,45,41],[43,47,50,47],[36,40,43,40],[38,45,41,45]]
def caper_calm(s,t,st,bars=8,tune=True,v=1):
    sw=.66
    s.play(I['bass'],each(lambda b:[[b*16+4*i,n,3.6,.75] for i,n in enumerate(WALK[b%8])]+([[b*16+14,WALK[(b+1)%8][0]+1,1.6,.5]] if b%2 else []),bars),t,st,1.1*v,.006)
    s.play(I['hat'],each(lambda b:[[b*16+4,0,1,.55],[b*16+12,0,1,.55]],bars),t,st,1.1*v); s.play(I['ride'],each(lambda b:[[b*16+k+(.66 if k%8==6 else 0),0,1,w] for k,w in((0,.5),(4,.6),(6,.35),(8,.5),(12,.6),(14,.35))],bars),t,st,1.5*v)
    s.play(I['claps'],each(lambda b:[[b*16+4,0,1,.5],[b*16+12,0,1,.5]],bars),t,st,.45*v)
    s.play(I['vibes'],each(lambda b:[[b*16+(6.66 if b%2 else 2.66),[n+12 for n in SEV[b%8]],7,.5],[b*16+12 if b%2 else b*16+10.66,[n+12 for n in SEV[b%8][1:]],3,.4]],bars),t,st,.7*v)
    if tune: s.play(I['harmon'],[[e[0]+(.66 if e[0]%8==6 else 0),e[1]+12,e[2]*(.8 if e[2]>6 else .9),.6] for e in TUNE if e[0]<64],t,st,1.1*v,.015); s.play(I['sax'],[[e[0]+(.66 if e[0]%8==6 else 0),e[1],e[2]*.9,.65] for e in TUNE if e[0]>=64],t,st,.9*v,.015)
def caper_fight(s,t,st,bars=8):
    q=lambda k:k+(.5 if k%4==2 else 0)
    s.play(I['bass'],each(lambda b:[[b*16+q(2*i),(WALK[b%8]*2)[i],1.8,.9] for i in r(0,8)],bars),t,st,1.1,.004); s.play(I['tuba'],each(lambda b:[[b*16,ROOT[b%8]-(0 if ROOT[b%8]<41 else 12),2,.8]],bars),t,st,.6)
    s.play(I['tom'],each(lambda b:[[b*16+q(k),(-2 if k%4 else 0),1,.95 if k in(0,6,8,14) else .5] for k in r(0,16) if k%2==0],bars),t,st,1.0,.004); s.play(I['tom1'],each(lambda b:[[b*16+q(k),0,1,.8] for k in((10,12,14) if b%4==3 else (4,))],bars),t,st,.8,.004)
    s.play(I['kick'],each(lambda b:[[b*16,0,1,.9],[b*16+6.5,0,1,.6],[b*16+8,0,1,.8]],bars),t,st,1.0); s.play(I['hatopen'],each(lambda b:[[b*16+4,0,1,.8],[b*16+12,0,1,.8]],bars),t,st,1.1); s.play(I['ride'],each(lambda b:[[b*16+q(k),0,1,.8 if k%4==0 else .5] for k in(0,4,6,8,12,14)],bars),t,st,1.8); s.play(I['kit'],each(lambda b:[[b*16+4,0,1,.75],[b*16+12,0,1,.8]]+([[b*16+q(14),0,1,.6]] if b%2 else []),bars),t,st,.9)
    hits=lambda b:((0,3),(6.5,1.3)) if b%2==0 else ((2.5,1.3),(8,1.5),(10.5,3))
    for n,a,w in(('trst',12,1.1),('bonest',0,1.0),('hornst',0,.7)): s.play(I[n],each(lambda b:[[b*16+k,[x+a for x in (SEV[b%8][1:] if n=='trst' else SEV[b%8][:3])],l,.95] for k,l in hits(b)],bars),t,st,.62*w,.006)
    s.play(I['sax'],[[q(e[0]%16)+e[0]//16*16,e[1],e[2]*.9,.95] for e in TUNE],t,st,1.15,.008); s.play(I['bone'],[[q(e[0]%16)+e[0]//16*16,e[1]-12 if e[1]>65 else e[1],e[2]*.9,.9] for e in TUNE],t,st,.7,.008)
    s.play(I['crash'],[[0,0,8,.9],[64,0,8,.7]],t,st,.7); s.play(I['trumpet'],[[116,81,10,.95],[116,77,10,.9]],t,st,.6)
def caper_casino(s,t,st,bars=8):
    caper_calm(s,t,st,bars,False,.85); s.play(I['sax'],[[e[0]+(.66 if e[0]%8==6 else 0)+.4,e[1]+0,e[2]*.97,.5] for e in TUNE],t,st,1.2,.02)
    s.play(I['piano'],each(lambda b:[[b*16+10.66,[n+12 for n in SEV[b%8]],1.5,.4]]+([[b*16+14.66,[n+12 for n in SEV[b%8]],1,.35]] if b%2==0 else []),bars),t,st,.6)
    s.play(I['violins'],each(lambda b:[[b*16,[SEV[b%8][2]+12,SEV[b%8][3]+12],16,.25]],bars),t,st,.35)
# ───────────────── 3 · STORYBOOK: a full orchestra, warm and a little magic
def story_calm(s,t,st,bars=8,tune=True,v=1):
    s.play(I['harp'],each(lambda b:[[b*16+2*i,([ROOT[b%8]+12]+[n+12 for n in CH[b%8]]+[CH[b%8][0]+24])[j],6,.5 if i else .7] for i,j in enumerate([0,1,2,3,4,3,2,1])],bars),t,st,.8*v,.012)
    s.play(I['violins'],each(lambda b:[[b*16,close(CH[b%8],62,74),16,.35]],bars),t,st,.34*v,.03); s.play(I['violas'],each(lambda b:[[b*16,close(CH[b%8],50,62),16,.35]],bars),t,st,.36*v,.03); s.play(I['celli'],each(lambda b:[[b*16,ROOT[b%8]+12,16,.4]],bars),t,st,.45*v,.03); s.play(I['bsus'],each(lambda b:[[b*16,ROOT[b%8],16,.35]],bars),t,st,.35*v,.03)
    if tune:
        s.play(I['flute'],[e for e in up(TUNE,12,.6) if e[0]<64],t,st,1.0*v,.02); s.play(I['clar'],[e for e in up(TUNE,12,.6) if e[0]>=64],t,st,.9*v,.02); s.play(I['horn'],[[64,57,14,.35],[80,59,14,.35],[96,60,14,.35],[112,57,15,.3]],t,st,.5*v)
        s.play(I['glock'],[[b*16+k,CH[b][j]+36,4,.3] for b in(1,3,7) for k,j in((8,0),(10,1),(12,2))],t,st,.55*v)
    s.play(I['cpizz'],each(lambda b:[[b*16,ROOT[b%8]+12,3,.5],[b*16+8,ROOT[b%8]+19,3,.4]],bars),t,st,.5*v)
def story_fight(s,t,st,bars=8):
    P=[0,2,1,2,0,2,1,2]
    s.play(I['vspic'],each(lambda b:[[b*16+2*i,close(CH[b%8],62,76)[j],1.7,.95 if i%4==0 else .65] for i,j in enumerate(P)]+[[b*16+2*i+1,close(CH[b%8],62,76)[0],1,.45] for i in(3,7)],bars),t,st,.8,.006)
    s.play(I['cspic'],each(lambda b:[[b*16+k,ROOT[b%8]+12,2,v] for k,v in((0,1),(3,.6),(6,.8),(8,.9),(11,.6),(14,.8))],bars),t,st,1.1,.006); s.play(I['bspic'],each(lambda b:[[b*16+k,ROOT[b%8]-(0 if ROOT[b%8]<41 else 12),2,v] for k,v in((0,1),(6,.7),(8,.9),(14,.7))],bars),t,st,1.0,.006)
    s.play(I['horn'],up(TUNE,0,.95),t,st,1.25,.01); s.play(I['trumpet'],[e for e in up(TUNE,12,.85) if e[0]>=64],t,st,.75,.01); s.play(I['bone'],[[e[0],e[1]-12 if e[1]>65 else e[1],e[2],.8] for e in TUNE],t,st,.6,.01)
    s.play(I['violins'],[[e[0],[e[1]+12,e[1]+24-12],e[2],.8] for e in TUNE if e[0]>=64],t,st,.6,.01); s.play(I['violas'],each(lambda b:[[b*16,close(CH[b%8],53,64),15,.6]],bars),t,st,.4)
    s.play(I['boom'],each(lambda b:[[b*16,0,4,1],[b*16+6,0,2,.55],[b*16+8,0,2,.75]],bars),t,st,1.1,.003); s.play(I['timp'],each(lambda b:[[b*16+k,ROOT[b%8]-43,2,v] for k,v in((0,.95),(6,.6),(8,.7),(14,.6))],bars),t,st,.75,.003)
    s.play(I['snare'],each(lambda b:[[b*16+k,0,1,v] for k,v in((4,.7),(7,.35),(12,.75),(14,.4),(15,.45))],bars),t,st,.55,.004); s.play(I['crash'],[[0,0,8,.95],[64,0,8,.85],[112,0,8,.7]],t,st,.9); s.play(I['tuba'],each(lambda b:[[b*16,ROOT[b%8],3,.9],[b*16+8,ROOT[b%8],3,.7]],bars),t,st,.7)
    s.play(I['xylo'],[[e[0],e[1]+24,2,.6] for e in TUNE if e[0]>=64],t,st,.3)
def story_casino(s,t,st,bars=8):
    # the fountain show: pizzicato, harp runs, a violin tune
    s.play(I['cpizz'],each(lambda b:[[b*16,ROOT[b%8]+12,3,.75],[b*16+8,ROOT[b%8]+7+12-(12 if ROOT[b%8]>40 else 0),3,.6]],bars),t,st,.9,.008); s.play(I['vpizz'],each(lambda b:[[b*16+k,close(CH[b%8],60,72),2,.55] for k in(4,12)],bars),t,st,.6,.008); s.play(I['bass'],each(lambda b:[[b*16,ROOT[b%8],4,.5]],bars),t,st,.6)
    s.play(I['violins'],up(TUNE,12,.65),t,st,1.05,.015); s.play(I['celli'],up(TUNE,0,.6),t,st,.6,.015); s.play(I['oboe'],[[e[0],e[1]+16-(1 if e[1]%12 in(2,4,9,11) else 0),e[2],.4] for e in TUNE if e[0]>=64 and False],t,st,.5)
    run=lambda b:[[b*16+8+i*.75,n,5,.4+.03*i] for i,n in enumerate([62,64,65,67,69,71,72,74,76,77])]
    s.play(I['harp'],run(3)+run(7)+[[b*16+2*i,(CH[b]+[CH[b][0]+12])[j]+12,4,.45] for b in(0,1,2,4,5,6) for i,j in enumerate([0,1,2,3,2,1,2,1])],t,st,.7,.008)
    s.play(I['glock'],[[e[0],e[1]+24,3,.35] for e in TUNE if e[0]%16 in(0,8)],t,st,.5); s.play(I['horn'],[[64,57,14,.45],[80,59,14,.45],[96,60,14,.45],[112,57,15,.4]],t,st,.5); s.play(I['tamb'],each(lambda b:[[b*16+k,0,1,.25] for k in(4,12)],bars),t,st,.3); s.play(I['swell'],[[52,0,4,.5]],t,st,.5)
SET=dict(dust=(dust_calm,dust_fight,dust_casino,84,104),caper=(caper_calm,caper_fight,caper_casino,88,84),story=(story_calm,story_fight,story_casino,80,96))
# Mixing desk: decibels up or down, per song
DESK=dict(dust_town=dict(bass=-5,ocarina=-1,harmonica=3,strum=1,violas=4,celli=3,block=7,shaker=12,bells=4),
 dust_fight=dict(horn=-3,trumpet=2,bspic=-2,snare=10,boom=7,timp=5,vspic=3,anvil=6,whip=7,crash=8,ocarina=-1,bone=2),
 dust_casino=dict(piano=-2,cpizz=4,harmonica=8,stick=12,tamb=14),
 caper_town=dict(vibes=-5,bass=-1,sax=2,harmon=7,ride=8,hat=14,claps=18),
 caper_fight=dict(sax=-2,bass=-3,vibes=-6,hornst=2,trst=6,bone=2,bonest=4,tom=6,tom1=6,kick=9,kit=12,hatopen=14,ride=10,crash=8,trumpet=6),
 caper_casino=dict(sax=1,vibes=-4,bass=-1,violins=8,ride=8,hat=12,claps=16,piano=-1),
 story_town=dict(harp=-3,flute=3,clar=3,violins=6,violas=5,celli=4,glock=8,horn=0,cpizz=2),
 story_fight=dict(horn=-4,vspic=6,cspic=3,trumpet=6,violins=6,boom=7,timp=6,snare=12,crash=10,xylo=6,bone=2),
 story_casino=dict(harp=-3,violins=3,vpizz=4,cpizz=2,glock=12,horn=-3,tamb=12,swell=6))
NOW={}; _play=Song.play; REV={id(v):k for k,v in I.items()}
def desk(s,inst,notes,t0,step,vol=1,*a,**k): _play(s,inst,notes,t0,step,vol*10**(NOW.get(REV[id(inst)],0)/20),*a,**k)
Song.play=desk
def render(k,what):
    NOW.clear(); NOW.update(DESK.get(f'{k}_{what}',{}))
    calm,fight,casino,bpm,cb=SET[k]; st=60/bpm/4
    if what=='town': s=Song(128*st+2.6); calm(s,.1,st); return s.out(f'{k}_town',-19)
    if what=='casino': st=60/cb/4; s=Song(128*st+2.6); casino(s,.1,st); return s.out(f'{k}_casino',-19)
    NOW.update(DESK[f'{k}_town']); s=Song(32*st+128*st/2+2.8); calm(s,.1,st,2,True,.8); NOW.clear(); NOW.update(DESK[f'{k}_fight']); cut=int((.1+32*st)*R)
    s.dry[cut:]=0; s.wet[cut:]=0
    f=Song(128*st/2+2.8+.1); fight(f,.1,st/2); n=min(len(f.dry),len(s.dry)-cut+int(.1*R)); a=cut-int(.1*R); s.dry[a:a+n]+=f.dry[:n]*1.25; s.wet[a:a+n]+=f.wet[:n]*1.25; return s.out(f'{k}_fight',-16)
if __name__=='__main__':
    for k in (sys.argv[1:] or SET):
        for w in('town','fight','casino'): x=render(k,w); print(k,w,'%.1fs peak %.2f'%(len(x)/R,abs(x).max()),flush=True)
