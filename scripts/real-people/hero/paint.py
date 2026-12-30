# The hero's pictures, changed by what he did. Colors are 0..1, RGB.
import numpy as np,cv2,glob
from PIL import Image
S='/home/claude/humans/src/'; N=2048; HERO='Medical_Male_02'
rd=lambda p,n=N,m='RGB':np.asarray(Image.open(p).convert(m).resize((n,n),Image.LANCZOS)).astype(np.float32)/255
def pic(av,k): return rd([p for p in glob.glob(f'{S}{av}/*{k}*.tga')][0])
def blur(x,s):
    q=max(1,int(s/6)); 
    if q>1: h=x.shape[0]//q; y=cv2.resize(x,(h,h),interpolation=cv2.INTER_AREA); return cv2.resize(cv2.GaussianBlur(y,(0,0),s/q),(x.shape[1],x.shape[0]),interpolation=cv2.INTER_LINEAR)
    return cv2.GaussianBlur(x,(0,0),s)
lum=lambda x:x@np.array([.3,.59,.11],np.float32)
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
Y,X=np.mgrid[0:N,0:N].astype(np.float32)/N
def ell(cx,cy,rx,ry,soft): return 1-ss(np.sqrt(((X-cx)/rx)**2+((Y-cy)/ry)**2),1-soft,1+soft)
_c={}
def once(k,f):
    if k not in _c: _c[k]=f()
    return _c[k]
def skinarea(): return once('sa',lambda:1-ss(Y,.58,.74))                      # everything that isn't mouth or eyeball
def hair():     # where he has hair
    def f():
        h=lum(blur(pic(HERO,'head_color'),7)); d=1-ss(h,.40,.52); inner=ell(.5,.34,.185,.20,.06); m=d*(1-inner)*(1-ss(Y,.50,.53))*(1-ell(.248,.365,.052,.075,.12))*(1-ell(.752,.365,.052,.075,.12))*(1-ss(Y,.40,.43)*ss(X,.19,.21)*(1-ss(X,.79,.81))); return np.clip(blur(m.astype(np.float32),3),0,1)
    return once('hair',f)
def face(): return once('face',lambda:np.clip(ell(.5,.33,.26,.235,.16),0,1)*(1-hair())*(1-.0*X))
def neck(): return once('neck',lambda:ss(Y,.42,.52)*(1-ss(Y,.53+.05*(1-ss(np.abs(X-.5),.2,.32)),.56+.09*(1-ss(np.abs(X-.5),.2,.32))))*(1-hair()))
def match(o,h,m,s=70):
    """o's details on h's colors"""
    w=m[...,None]+1e-3; mean=lambda x:blur(x*w,s)/np.maximum(blur(np.repeat(w,3,2),s),1e-3); return np.clip(o*mean(h)/np.maximum(mean(o),.02),0,1)
def beardmask(av='Male_Adult_05'):
    def f():
        o=blur(pic(av,'head_color'),3.5); sat=(o.max(2)-o.min(2))/np.maximum(o.max(2),.02); m=1-ss(sat,.24,.36) if av!='Male_Adult_04' else 1-ss(lum(o),.20,.34)
        box=ss(Y,.345,.40)*(1-ss(Y,.565,.61))*ss(X,.25,.29)*(1-ss(X,.71,.75)); lips=ell(.5,.405,.052,.022,.2); m=m*box*(1-lips); soft=np.clip(blur(m.astype(np.float32),26)*2.6-.12,0,1); n=blur(np.random.default_rng(1).random((N,N)).astype(np.float32),2.2); n=(n-n.mean())/n.std(); mo=ell(.5,.376,.062,.017,.35)*.85; soft=np.maximum(soft,mo); lips=ell(.5,.407,.046,.018,.2); return np.clip(np.maximum(soft*(1+.0*n)-(1-soft)*.35*np.clip(n,0,2)*(soft>.03),m*soft),0,1)*(1-lips)
    return once('beard'+av,f)
def headpic(old=0,gray=0,beard=0,beardgray=1,tan=0):
    """old: 0..1 skin. gray: 0..1 hair. beard: 0..1"""
    H=pic(HERO,'head_color'); Nm=pic(HERO,'head_normal'); out=H.copy(); nrm=Nm.copy(); fm=face(); nk=neck()
    if old>0:
        for av,w in(('Male_Adult_13',np.clip(old*2,0,1)*(1-ss(old,.45,.95))),('Business_Male_07',ss(old,.35,1.))):
            o=match(pic(av,'head_color'),H,np.clip(fm+nk,0,1)); on=pic(av,'head_normal'); a=(w*np.clip(fm+nk*.9,0,1))[...,None]; out=out*(1-a)+o*a; nrm=nrm*(1-a)+on*a
        # Older skin: a little redder in places, spots, less even
        a=(old*np.clip(fm+nk,0,1))[...,None]; out=out*(1-a*np.array([.02,.07,.08],np.float32))
    if beard>0:
        av='Male_Adult_05'; o=pic(av,'head_color'); bm=beardmask()*beard; l=lum(o)[...,None]; g=np.clip(l*.92,0,1)*np.array([1,.955,.885]); brown=np.clip(l/.55,0,1.6)**1.25*np.array([.30,.215,.15]); c=brown*(1-beardgray)+g*beardgray; a=bm[...,None]; out=out*(1-a)+c*a; nrm=nrm*(1-a)+pic(av,'head_normal')*a
    if gray>0:
        out=grayhair(out,hair(),gray,.44); br=ell(.43,.243,.045,.016,.5)+ell(.57,.243,.045,.016,.5); br=np.clip(br,0,1)*(1-ss(lum(out),.35,.5)); out=grayhair(out,br*.45,gray,.42)
    return out,nrm
def grayhair(c,m,g,to):
    l=lum(c); s=blur(l,14); fine=np.clip(l/np.maximum(s,.03),0,2.4); shade=np.clip(s/.27,.35,1.5); first=ss(fine,1.3-1.25*g,1.75-1.25*g) if g<1 else 1   # bright strands turn first
    a=(m*np.clip(first*min(1,g*1.6),0,1))[...,None]; new=(to*shade**.8*fine**1.05)[...,None]*np.array([1,.985,.96]); return c*(1-a)+np.clip(new,0,1)*a
def strands(gray):
    p=glob.glob(S+HERO+'/*opacity_color.tga')[0]; a=np.asarray(Image.open(p)).astype(np.float32)/255; c=np.clip(a[...,:3]*1.45,0,1)
    if gray>0: c=grayhair(c,np.ones(c.shape[:2],np.float32),gray,.56)
    return np.dstack([c,a[...,3]])
def put(a,name): Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(name); return name
if __name__=='__main__':
    o=[]
    for k in(dict(),dict(old=.35,gray=.3),dict(old=.7,gray=.7,beard=1,beardgray=.6),dict(old=1,gray=1,beard=1)): c,n=headpic(**k); o.append(cv2.resize(c,(1000,1000),interpolation=cv2.INTER_AREA)[:760,150:850])
    m=np.repeat(np.concatenate([cv2.resize(x,(1000,1000))[:760,150:850] for x in(hair(),beardmask())],1)[...,None],2+1,2); put(np.concatenate([np.concatenate(o[:2],1),np.concatenate(o[2:],1),m],0),'/tmp/t/p.png')
def beardline(full=1):
    dx=np.abs(X-.5); r=np.random.default_rng(8).random((N,N)).astype(np.float32); q=blur(r,10); q=(q-q.mean())/q.std()*.006
    top=np.interp(dx,[0,.030,.046,.062,.085,.13,.17,.195,.21],[.447,.442,.405,.372,.392-.01*full,.398-.02*full,.375-.02*full,.335,.33]).astype(np.float32)+q; bot=np.interp(dx,[0,.08,.14,.19,.215],[.512,.508,.485,.44,.40]).astype(np.float32)+q
    jaw=ss(Y,top-.006,top+.016)*(1-ss(Y,bot-.02,bot+.01))*(1-ss(dx,.195,.212)); mo=np.interp(dx,[0,.004,.012,.055,.07],[.2,.55,1,1,0]).astype(np.float32)*ss(Y,.362+.25*np.maximum(dx-.02,0)+q,.374+.25*np.maximum(dx-.02,0)+q)*(1-ss(Y,.386+.35*np.maximum(dx-.02,0),.394+.35*np.maximum(dx-.02,0)))
    return np.clip(jaw,0,1),np.clip(mo,0,1)
