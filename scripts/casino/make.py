# MAKE: how a place's surfaces are made and written down. Used by layers.py of each place (casino, office). $PLACE: that place's folder.
import os,glob,json,math,subprocess,sys; import numpy as np,cv2
from PIL import Image,ImageDraw,ImageFont
HERE=os.environ.get('PLACE') or os.path.dirname(os.path.abspath(__file__)); OUT=HERE+'/out'; PH=os.environ.get('POLYHAVEN','/home/claude/ph'); N=1024; os.makedirs(OUT,exist_ok=True); L=[];W={}
hexc=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],np.float32)
def font(q,s): return ImageFont.truetype(subprocess.run(['fc-match','-f','%{file}',q],capture_output=True,text=True).stdout,s)
def waves(seed,lo=2,hi=200,fall=1.8):
    """Soft noise that repeats: made of whole waves."""
    g=np.random.default_rng(seed); f=np.fft.fftfreq(N)*N; r=np.hypot(f[:,None],f[None]); a=np.where((r>=lo)&(r<=hi),1/np.maximum(r,1)**fall,0); x=np.fft.ifft2(a*np.exp(2j*np.pi*g.random((N,N)))).real; x-=x.min(); return (x/x.max()).astype(np.float32)
def lean(h,k=1.0):
    """From height to normals, wrapping around."""
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; l=np.sqrt(dx*dx+dy*dy+1); return -dx/l*127+128,dy/l*127+128
def add(name,col,nx=None,ny=None,rough=150,metal=None,**facts):
    x=np.full((N,N,3),128,np.float32); x[...,2]=rough
    if nx is not None: x[...,0],x[...,1]=nx,ny
    W[name]=dict(layer=len(L),mean=[round(float(v)/255,3) for v in col.reshape(-1,3).mean(0)],**facts); L.append((np.clip(col,0,255).astype(np.uint8),np.clip(x,0,255).astype(np.uint8),None if metal is None else np.clip(metal,0,255).astype(np.uint8)))
def scan(name,src,meters,tint=(1,1,1),gray=0,gain=1,even=.5,relief=1,rough=(1,0),age=0):
    def im(*kinds):
        for k in kinds:
            f=[q for q in glob.glob(f'{PH}/textures-*/{src}/*/*_{k}_*.jpg')+glob.glob(f'{PH}/textures-*/{src}/*/*_{k}_*.png')]
            if f: return np.asarray(Image.open(max(f,key=os.path.getsize)).convert('RGB').resize((N,N),Image.LANCZOS)).astype(np.float32)
    c=im('diff','col','col_1','coll1'); n=im('nor_gl'); r=im('rough'); ao=im('ao'); g=c.mean(-1,keepdims=True); c=c*(1-gray)+g/g.mean()*120*gray; far=cv2.GaussianBlur(np.tile(c,(3,3,1)),(0,0),90)[N:2*N,N:2*N]; c=c+(c.mean((0,1))-far)*even
    if ao is not None: c=c*(.5+.5*ao/255)
    if age: k=waves(age,1,60,1.5)[...,None]; c=c*(1-.34*np.clip((k-.55)*3,0,1))*(.9+.2*waves(age+1,3,200,1.2)[...,None])
    add(name,c*np.array(tint)*gain,128+(n[...,0]-128)*relief,128+(n[...,1]-128)*relief,(r[...,0] if r is not None else 160)*rough[0]+rough[1],meters=meters)
def marble(name,base,vein,meters,seed,rough=46,deep=.85):
    a,b=waves(seed,2,120,1.9),waves(seed+50,5,260,1.7); v=np.clip(1-np.abs(a-.5)*30,0,1)**1.3*(.35+.9*waves(seed+9,1,6,1)); v2=np.clip(1-np.abs(b-.5)*40,0,1)*.45*waves(seed+10,1,8,1); k=np.clip(v+v2,0,1)[...,None]*deep; cloud=(.86+.28*waves(seed+3,1,40,1.5))[...,None]; add(name,hexc(base)*cloud*(1-k)+hexc(vein)*k,rough=rough+20*k[...,0],meters=meters)
def save():
    for f in glob.glob(OUT+'/*-??.webp'): os.remove(f)
    for i,(c,x,me) in enumerate(L):
        Image.fromarray(c).save(f'{OUT}/col-{i:02d}.webp',quality=88); Image.fromarray(x).save(f'{OUT}/nrm-{i:02d}.webp',quality=88)
        if me is not None: Image.fromarray(me).save(f'{OUT}/met-{i:02d}.webp',quality=80)
    json.dump(W,open(OUT+'/layers.json','w')); print({k:v['layer'] for k,v in W.items()}); print(sum(os.path.getsize(f) for f in glob.glob(OUT+'/*-??.webp'))//1024,'KB')
