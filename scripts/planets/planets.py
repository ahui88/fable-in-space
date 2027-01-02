# PLANETS: what the three lifelike planets look like from space (the painted one stays painted).
# One picture each, in three strips of 2048 x 1024: color · relief (lean east, lean north, clouds) · lights at night.
# Usage: python3 planets.py   -> src/assets/planets/<id>.webp
import math,os; import numpy as np; from PIL import Image
W,H=2048,1024; HERE=os.path.dirname(os.path.abspath(__file__)); OUT=HERE+'/../../src/assets/planets/'; os.makedirs(OUT,exist_ok=True)
v,u=np.meshgrid((np.arange(H)+.5)/H,(np.arange(W)+.5)/W,indexing='ij'); th=v*math.pi; ph=u*2*math.pi
D=np.stack([np.sin(th)*np.cos(ph),np.cos(th),np.sin(th)*np.sin(ph)],-1).astype(np.float32)
def noise(P,seed):
    """Smooth random numbers in space, -1..1."""
    g=np.random.default_rng(seed); t=g.random((32,32,32),np.float32)*2-1; i=np.floor(P).astype(np.int32); f=P-i; f=f*f*f*(f*(f*6-15)+10); o=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1): o=o+t[(i[...,0]+a)&31,(i[...,1]+b)&31,(i[...,2]+c)&31]*(f[...,0] if a else 1-f[...,0])*(f[...,1] if b else 1-f[...,1])*(f[...,2] if c else 1-f[...,2])
    return o
def fbm(P,seed,n=9,gain=.56,ridge=False):
    s=0;k=1;tot=0
    for i in range(n): x=noise(P*2.03**i+i*7.3,seed+i); s=s+k*(1-2*np.abs(x) if ridge else x); tot+=k; k*=gain
    return s/tot
hexc=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],np.float32)
def ramp(x,stops): P=[s[0] for s in stops]; C=np.stack([hexc(s[1]) for s in stops]); return np.stack([np.interp(x,P,C[:,k]) for k in range(3)],-1)
S=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def warp(P,a,seed): return P+a*np.stack([fbm(P*1.3,seed+k*17,5) for k in range(3)],-1)
def craters(h,n,seed,big=.16,rim=.35):
    g=np.random.default_rng(seed); dark=np.zeros((H,W),np.float32)
    for _ in range(n):
        d=g.normal(size=3); d/=np.linalg.norm(d); r=.006+big*g.random()**5; lat=math.acos(d[1])/math.pi*H; m=int(r*1.9/math.pi*H)+2; a,b=max(0,int(lat)-m),min(H,int(lat)+m); q=np.arccos(np.clip(D[a:b]@d.astype(np.float32),-1,1))/r
        h[a:b]+=r*2.2*(np.where(q<1,(q*q-1)*.9,0)+rim*np.exp(-((q-1)/.16)**2)); dark[a:b]+=np.exp(-((q-1.05)/.5)**2)*.14*(q<2.5)
    return dark
def save(name,color,h,clouds,lights,depth):
    k=1/np.maximum(.08,np.sin(th)); dx=(np.roll(h,-1,1)-np.roll(h,1,1))*W/(4*math.pi)*k; dy=np.gradient(h,axis=0)*H/math.pi; lean=np.stack([-dx,-dy],-1)*depth; lean/=np.sqrt(1+(lean**2).sum(-1,keepdims=True))
    r=np.concatenate([lean*127+128,clouds[...,None]*255],-1); a=np.concatenate([color,r,lights],0).clip(0,255).astype(np.uint8); Image.fromarray(a).save(OUT+name+'.webp',quality=82,method=6); Image.fromarray(a).resize((1024,1536)).save(HERE+f'/out/{name}.jpg'); print(name,os.path.getsize(OUT+name+'.webp')//1024,'KB')
# OVERTIME: rust, dust, and holes that somebody dug
P=warp(D*1.7,.5,1); h=fbm(P,11)*.9+.35*fbm(P*1.9,31,8,ridge=True); dk=craters(h,420,5); x=(h-np.percentile(h,2))/(np.percentile(h,98)-np.percentile(h,2)); band=.06*fbm(D*np.array([1,5,1],np.float32),51,6)
c=ramp(x+band,((0,'#2c120b'),(.25,'#5f2a16'),(.45,'#8e4623'),(.62,'#b86d3a'),(.8,'#d09a66'),(1,'#e6c8a0')))*(1-dk.clip(0,.5))[...,None]*(.9+.2*fbm(D*9,61,6))[...,None]
pits=np.zeros((H,W),np.float32); L=np.zeros((H,W,3),np.float32); g=np.random.default_rng(8)
for _ in range(34): # open pit mines: terraces, and lamps that never go off
    d=g.normal(size=3); d[1]*=.5; d/=np.linalg.norm(d); r=.018+.03*g.random(); q=np.arccos(np.clip(D@d.astype(np.float32),-1,1))/r; m=q<1; h[m]-=.05*(np.floor((1-q[m])*6)/6); pits[m]=1; c[m]*=(.55+.35*((q[m]*6)%1))[:,None]; s=np.exp(-q*q*.8)*(noise(D*220,int(9+_))>.25)*(q<2.2); L+=s[...,None]*np.array([255,178,92])
cl=S(.10,.55,fbm(warp(D*np.array([1.5,3.0,1.5],np.float32),.8,71),81,10,.6)); dust=S(.25,.6,fbm(D*np.array([2,5,2],np.float32)+3,91,8)); cl=np.clip(cl*.85+dust*.15,0,1); save('overtime',c,h,cl,L,.16)
# THE GOLDEN EXIT: violet rock, black lakes, and a city that never closes
P=warp(D*1.5,.6,101); h=fbm(P,111)+.3*fbm(P*2,121,8,ridge=True); craters(h,160,15,.1); x=(h-np.percentile(h,2))/(np.percentile(h,98)-np.percentile(h,2)); sea=S(.42,.38,x)
c=ramp(x,((0,'#17122a'),(.38,'#211a3a'),(.42,'#3a2b52'),(.6,'#5e4674'),(.8,'#8c6f97'),(1,'#c0a4bd'))); c*=(.92+.16*fbm(D*9,131,6))[...,None]; h=np.where(x<.4,np.percentile(h,40),h)
town=S(.02,.42,fbm(D*3.1,141,6))*(1-sea); a1=np.abs(noise(D*34,151)); a2=np.abs(noise(D*52+4,152)); roads=np.exp(-(a1/.045)**2)+.8*np.exp(-(a2/.06)**2); blocks=(noise(D*190,153)>.18)*(.4+.6*noise(D*90,154).clip(0,1)); coast=np.exp(-((x-.425)/.02)**2)*S(-.1,.4,fbm(D*2.3,161,5))
l=(town*(roads*.8+blocks*.5)+coast*.9*(noise(D*150,155)>-.1))[...,None]*(np.array([255,196,96])*(1-.5*S(.3,.7,noise(D*12,156))[...,None])+np.array([255,90,170])*.5*S(.3,.7,noise(D*12,156))[...,None])
cl=S(.16,.6,fbm(warp(D*np.array([1.7,3.4,1.7],np.float32),.7,171),181,10,.6))*.7; save('casino',c+l*.05,h,cl,l,.14)
# HEAD OFFICE: paved over, painted white, and smiling
P=warp(D*1.35,.5,201); h=fbm(P,211)+.15*fbm(P*2,221,8,ridge=True); x=(h-np.percentile(h,2))/(np.percentile(h,98)-np.percentile(h,2)); land=S(.465,.475,x)
lat=(.5-v)*math.pi; step=72; sect=np.abs(((v*step)%1)-.5); cols=np.maximum(1,np.round(step*2*np.sin(np.floor(v*step+.0)/step*math.pi+.5/step*math.pi))); sect2=np.abs(((u*cols)%1)-.5); idx=(np.floor(v*step)*977+np.floor(u*cols)*131).astype(np.int64)%4099; tab=np.random.default_rng(6).random(4099); rnd=tab[idx]
c=ramp(x,((0,'#3f9fa4'),(.35,'#62b9b8'),(.465,'#9fdcd4'),(.475,'#d9dfde'),(.7,'#eceff0'),(1,'#ffffff'))); tone=np.select([rnd<.10,rnd<.20,rnd<.28,rnd<.45],[1,2,3,4],0); tint=np.array([[255,255,255],[246,176,208],[150,214,206],[250,226,150],[206,214,216]],np.float32)[tone]; road=np.maximum(S(.42,.49,sect),S(.42,.49,sect2)); c=c*(1-land[...,None])+(c*tint/255*(1-.30*road[...,None]))*land[...,None]; c*=(.95+.1*fbm(D*9,231,5))[...,None]
h=h*.25*land+.02*land*(1-road)+.02*land*rnd; l=(land*(np.maximum(S(.47,.5,sect),S(.47,.5,sect2))*.5+(rnd>.5)*(noise(D*210,241)>.3)*.6))[...,None]*np.array([214,244,255])
cl=S(.20,.62,fbm(warp(D*np.array([1.7,3.2,1.7],np.float32),.6,251),261,10,.6))*.8
def smile(lo,la,r):
    """A cloud with an opinion."""
    d=np.array([math.cos(la)*math.cos(lo),math.sin(la),math.cos(la)*math.sin(lo)]); e=np.array([-math.sin(lo),0,math.cos(lo)]); n=np.cross(d,e); n=n if n[1]>0 else -n; a=(D@e.astype(np.float32))/r; b=(D@n.astype(np.float32))/r; f=(D@d.astype(np.float32))>0; w=.10*fbm(D*7,271,6); a=a+w; b=b+w*.8; q=np.hypot(a,b); an=np.arctan2(b,a); k=np.exp(-((q-1)/.10)**2)+np.exp(-((q-.58)/.09)**2)*S(-.15,-.5,np.sin(an)); k+=np.exp(-((a-.33)**2+(b-.3)**2)/.013)+np.exp(-((a+.33)**2+(b-.3)**2)/.013); return np.clip(k,0,1)*f*(.72+.5*fbm(D*16,281,5))
sm=np.maximum.reduce([smile(lo,la,r) for lo,la,r in((.6,.12,.5),(2.7,-.1,.42),(4.7,.2,.46))]); quiet=np.maximum.reduce([np.exp(-((1-(D@np.array([math.cos(la)*math.cos(lo),math.sin(la),math.cos(la)*math.sin(lo)],np.float32)))/.16)**2) for lo,la in((.6,.12),(2.7,-.1),(4.7,.2))]); cl=np.clip(np.maximum(cl*(1-quiet*.9),sm),0,1); save('office',c,h,cl,l,.10)
