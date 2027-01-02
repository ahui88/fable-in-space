# An orchestra made of single recorded notes (Versilian VSCO 2 CE and VCSL, both CC0).
import numpy as np, soundfile as sf, re, glob, os, pickle
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
R=44100; HERE=os.path.dirname(os.path.abspath(__file__)); S=os.environ.get('SOUND_LIBS',HERE+'/libs')+'/'; os.makedirs(HERE+'/out',exist_ok=True); V=S+'VSCO-2-CE/'; C=S+'VCSL/'
N={'C':0,'C#':1,'D':2,'D#':3,'E':4,'F':5,'F#':6,'G':7,'G#':8,'A':9,'A#':10,'B':11}
rnd=np.random.default_rng(5); U=lambda a,b:float(rnd.uniform(a,b))
hz=lambda m:440*2**((m-69)/12)
def filt(x,lo=None,hi=None,o=2):
    if lo: x=sosfilt(butter(o,lo,'high',fs=R,output='sos'),x,axis=0)
    if hi: x=sosfilt(butter(o,min(hi,R*.45),'low',fs=R,output='sos'),x,axis=0)
    return x
_c={}
def load(f):
    if f not in _c:
        x,r=sf.read(f); x=x if x.ndim==1 else x.mean(1)
        if r!=R: g=np.gcd(r,R); x=resample_poly(x,R//g,r//g)
        e=np.abs(x); t=e.max()*.02; a=max(0,int(np.argmax(e>t))-int(.004*R)); _c[f]=x[a:].astype(np.float32)
    return _c[f]
def ac(x,f):
    """How well does x repeat at frequency f? Returns the best match within 70 cents and where."""
    x=x-x.mean(); best=(-1,f)
    a=R/(f*1.041); b=R/(f/1.041); l=np.arange(int(a),int(b)+2); n=len(x)-l[-1]-1
    if n<200 or l[0]<2: return best
    y=x[:n]; e0=(y**2).sum(); v=np.array([(y*x[k:k+n]).sum()/np.sqrt(e0*(x[k:k+n]**2).sum()+1e-12) for k in l]); i=int(v.argmax())
    d=0
    if 0<i<len(v)-1: q=v[i-1]-2*v[i]+v[i+1]; d=.5*(v[i-1]-v[i+1])/q if q else 0
    return (float(v[i]),R/(l[i]+d))
DY={'pp':1,'p':2,'mp':3,'mf':4,'f':5,'ff':6,'fff':7}
def loudness(f):
    v=re.search(r'_v[l]?(\d)',f) or None
    if v: return int(v[1])
    d=re.search(r'[_](pp|p|mp|mf|fff|ff|f)[_\d.]',os.path.basename(f)); return DY[d[1]] if d else 1
class Inst:
    def __init__(s,root,sub,pat,gain=1,rel=.12,pan=0,send=.25,lo=None,hi=None,late=0,vel=None):
        s.gain,s.rel,s.pan,s.send,s.lo,s.hi,s.late=gain,rel,pan,send,lo,hi,late; s.notes={}
        fs=[f for f in sorted(glob.glob(f'{root}{sub}/**/*.wav',recursive=True)) if re.search(pat,f[len(root):])]
        key=re.sub(r'\W','_',sub+pat); cache=f'{HERE}/out/cache_{key}.pkl'
        if os.path.exists(cache): s.notes=pickle.load(open(cache,'rb'))
        else:
            raw=[]; votes={}
            for f in fs:
                m=re.search(r'_([A-G]#?)(-?\d)[_.]',os.path.basename(f))
                if not m: continue
                nm=N[m[1]]+12*int(m[2]); v=loudness(f); x=load(f); seg=x[int(.08*R):int(.45*R)] if len(x)>.5*R else x[:int(.3*R)]
                c=[(ac(seg,hz(nm+o)),o) for o in (0,12,24)]; raw.append((f,nm,v,c))
                top=max(k[0][0] for k in c); g=[o for k,o in c if k[0]>top-.06]; votes[max(g)]=votes.get(max(g),0)+1
            o=max(votes,key=votes.get)
            for f,nm,v,c in raw:
                q,fr=[k for k,oo in c if oo==o][0]; mid=nm+o; real=69+12*np.log2(fr/440) if q>.6 and abs(69+12*np.log2(fr/440)-mid)<.6 else mid
                s.notes.setdefault(mid,[]).append((f,v,float(real),float(np.abs(load(f)).max())))
            pickle.dump(s.notes,open(cache,'wb')); print(sub.split('/')[-1],pat,'octave',o,votes,len(raw),'notes',min(s.notes),max(s.notes))
    def note(s,m,dur,vel=.7):
        k=min(s.notes,key=lambda q:(abs(q-m),q)); L=sorted(s.notes[k],key=lambda e:e[1]); vs=sorted({e[1] for e in L}); v=vs[min(len(vs)-1,int(vel*len(vs)))]
        f,_,real,pk=[e for e in L if e[1]==v][int(rnd.integers(sum(e[1]==v for e in L)))]
        x=load(f); sp=2**((m-real)/12); n=int((dur+s.rel)*R*1.0); n=min(n,int((len(x)-2)/sp)); y=np.interp(np.arange(n)*sp,np.arange(len(x)),x)/pk
        r=min(int(s.rel*R),n//2); e=np.ones(n); e[n-r:]=np.cos(np.linspace(0,np.pi/2,r))**2
        if n<int(dur*R): pass
        y=filt(y*e,s.lo,(s.hi or 15000)*(.45+.55*min(1,vel*1.25))); return y*s.gain*(.25+.75*vel)
class Hits:
    """Drums and other things without a pitch: patterns for soft .. loud."""
    def __init__(s,root,sub,pat,gain=1,pan=0,send=.2,speed=1,lo=None,hi=None,maxs=3.0):
        fs=[f for f in sorted(glob.glob(f'{root}{sub}/**/*.wav',recursive=True)) if re.search(pat,os.path.basename(f))]; assert fs,(sub,pat)
        s.gain,s.pan,s.send,s.speed,s.lo,s.hi,s.maxs=gain,pan,send,speed,lo,hi,maxs; s.late=0
        g={}
        for f in fs: g.setdefault(loudness(f),[]).append(f)
        s.g=[g[k] for k in sorted(g)]
    def note(s,m,dur,vel=.7):
        fs=s.g[min(len(s.g)-1,int(vel*len(s.g)))]; x=load(fs[int(rnd.integers(len(fs)))]); sp=s.speed*2**(m/12)*U(.985,1.015); n=min(int(s.maxs*R),int((len(x)-2)/sp))
        y=np.interp(np.arange(n)*sp,np.arange(len(x)),x)/np.abs(x).max(); e=np.ones(n); r=min(n//3,int(.15*R)); e[n-r:]=np.linspace(1,0,r); return filt(y*e,s.lo,s.hi)*s.gain*(.2+.8*vel)
def room(sec=1.9,bright=5200,seed=1):
    g=np.random.default_rng(seed); n=int(sec*R); t=np.arange(n)/R; ir=np.zeros((n,2))
    for c in (0,1):
        w=g.standard_normal(n); a=filt(w,180,bright)*np.exp(-t*6.9/sec); b=filt(w,180,1800)*np.exp(-t*6.9/(sec*1.25)); ir[:,c]=(a+b)*np.minimum(1,t/.012)
        for d in (.011,.019,.027,.038,.052): ir[int((d+g.uniform(0,.004))*R),c]+=g.choice([-1,1])*9*(1-d*9)
    return ir/np.sqrt((ir**2).sum(0))
class Song:
    def __init__(s,sec): s.dry=np.zeros((int(sec*R),2)); s.wet=np.zeros((int(sec*R),2))
    def add(s,y,at,vol=1,pan=0,send=.2):
        i=int(at*R)
        if i<0: y=y[-i:]; i=0
        n=min(len(y),len(s.dry)-i)
        if n<=0: return
        a=(np.clip(pan,-1,1)+1)*np.pi/4; st=y[:n,None]*np.array([np.cos(a),np.sin(a)])*vol; s.dry[i:i+n]+=st; s.wet[i:i+n]+=st*send
    def play(s,inst,notes,t0,step,vol=1,human=.008,swing=0,pan=None,legato=.95):
        """notes: [start step, midi or list, length in steps, loudness]"""
        for e in notes:
            a,m,l=e[:3]; v=e[3] if len(e)>3 else .7; sw=swing*step if (a%2)>=1 else 0
            for k in (m if isinstance(m,(list,tuple)) else [m]):
                s.add(inst.note(k,max(.05,l*step*legato),float(np.clip(v*U(.93,1.07),.02,1))),t0+a*step+sw+rnd.normal(0,human)-inst.late,vol,inst.pan if pan is None else pan,inst.send)
    def out(s,name,db=-16,ir=None,loop=None,width=1):
        ir=room() if ir is None else ir; w=np.stack([fftconvolve(s.wet[:,c],ir[:,c])[:len(s.dry)] for c in (0,1)],1); x=filt(s.dry+w,38); x=x+.55*filt(x,3800,None,1)-.25*filt(x,None,90,1); return master(x,name,db)
def master(x,name=None,db=-16):
    w=int(.4*R); e=np.array([np.sqrt((x[i:i+w]**2).mean()) for i in range(0,max(1,len(x)-w),w//2)]); loud=np.sqrt((e[e>e.max()*.18]**2).mean()); x=x*10**(db/20)/loud
    # limiter: looks 5 ms ahead
    p=np.abs(x).max(1); n=int(.005*R); from_=np.maximum.reduce([np.pad(p[k:],(0,k)) for k in range(0,n,40)]); g=np.minimum(1,.89/np.maximum(from_,1e-6))
    from scipy.ndimage import minimum_filter1d,uniform_filter1d
    g=uniform_filter1d(minimum_filter1d(g,int(.03*R)),int(.02*R)); x=np.clip(x*g[:,None],-.97,.97)
    if name: f=int(.02*R); x[-f:]*=np.linspace(1,0,f)[:,None]; sf.write(f'{HERE}/out/{name}.wav',x,R)
    return x
