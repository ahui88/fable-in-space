# DIRT for the town: 3.2 m of dry, trodden ground that repeats without a seam -> src/assets/real/dirt-{col,nrm,orm}.webp
import numpy as np,cv2,os
OUT=os.path.dirname(os.path.abspath(__file__))+'/../../src/assets/real/'; N=1536; rng=np.random.default_rng(3)
def fft(beta,lo=1,hi=9e9,seed=0):
    r=np.random.default_rng(seed); f=np.fft.rfft2(r.standard_normal((N,N))); y=np.fft.fftfreq(N)*N; x=np.fft.rfftfreq(N)*N; k=np.hypot(y[:,None],x[None]); k[0,0]=1; a=k**(-beta/2)*(k>=lo)*(k<=hi); a[0,0]=0; g=np.fft.irfft2(f*a,s=(N,N)); return ((g-g.mean())/g.std()).astype(np.float32)
big=fft(3.2,1,40,1); mid=fft(2.6,8,300,2); fine=fft(1.2,150,N,4); h=big*.30+mid*.30+fine*.055
# Cracks where it was wet once: the borders between cells, only in some places
P=rng.random((420,2))*N; best=np.full((N,N),9e9,np.float32); second=best.copy(); yy,xx=np.mgrid[0:N,0:N].astype(np.float32); warp=fft(2.5,4,60,9)*7
for px,py in P:
    dx=np.abs(xx+warp-px)%N; dx=np.minimum(dx,N-dx); dy=np.abs(yy+warp.T-py)%N; dy=np.minimum(dy,N-dy); d=np.hypot(dx,dy); m=d<best; second=np.where(m,best,np.minimum(second,d)); best=np.where(m,d,best)
edge=second-best; where=np.clip((big-.35)/.9,0,1); crack=np.exp(-(edge/2.6)**2)*where; h-=crack*.75; plate=where*np.clip(edge/30,0,1)*.12; h+=plate
col=np.zeros((N,N,3),np.float32); tone=np.clip(.5+.13*big+.10*mid+.05*fine,0,1)[...,None]
a,b,c=[np.array(v,np.float32)/255 for v in((116,74,52),(176,126,92),(205,164,128))]; col=np.where(tone<.5,a+(b-a)*tone*2,b+(c-b)*(tone*2-1)); col*=1-.55*crack[...,None]; rough=np.full((N,N),.93,np.float32)
# Pebbles and grit, half sunk in, from the smallest to the largest
def wrapdraw(cx,cy,r,ang,sq,hgt,color):
    R=int(r*1.5)+2; ys=(np.arange(-R,R+1)+int(cy))%N; xs=(np.arange(-R,R+1)+int(cx))%N; gy,gx=np.mgrid[-R:R+1,-R:R+1].astype(np.float32); u=(gx*np.cos(ang)+gy*np.sin(ang))/r; v=(-gx*np.sin(ang)+gy*np.cos(ang))/(r*sq); t=np.arctan2(v,u); lump=1+.13*np.sin(3*t+ang*7)+.08*np.sin(5*t+cx); d=np.hypot(u,v)/lump
    dome=np.sqrt(np.clip(1-d*d,0,1)); ix=np.ix_(ys,xs); base=h[ix].mean(); inside=d<1; shade=np.exp(-((d-1.05)/.22)**2)*(~inside); H=h[ix]; H=np.where(inside,np.maximum(H,base-.05+hgt*dome**.7),H-shade*.10*hgt); h[ix]=H; C=col[ix]; k=np.clip((1-d)*r*.8,0,1)[...,None]; tex=1+.10*fine[ix][...,None]; col[ix]=(C*(1-k)+color*tex*k)*(1-.45*shade[...,None]); rough[ix]=np.where(inside,.80,rough[ix])
pal=np.array([(150,108,82),(120,84,66),(178,142,112),(98,74,62),(190,160,134),(140,92,68)],np.float32)/255; dens=np.clip(.5-.3*big+.25*mid,0.03,1)
for n,r0,r1 in((9000,1.5,3.5),(2600,3.5,7),(420,7,13),(46,13,24)):
    for _ in range(n):
        x,y=rng.integers(0,N,2)
        if rng.random()>dens[y,x]: continue
        r=rng.uniform(r0,r1); wrapdraw(x,y,r,rng.uniform(0,6.3),rng.uniform(.62,1),.12+r*.055,pal[rng.integers(len(pal))]*rng.uniform(.82,1.12))
s=2.1; gx=(np.roll(h,-1,1)-np.roll(h,1,1))*s; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*s; nz=1/np.sqrt(gx*gx+gy*gy+1); nrm=np.stack([-gx*nz,gy*nz,nz],-1)*.5+.5
blur=cv2.GaussianBlur(np.tile(h,(1,1)),(0,0),14,borderType=cv2.BORDER_REFLECT); ao=np.clip(1-(blur-h)*.45,.45,1); col*=(.6+.4*ao)[...,None]
sv=lambda n,im,q,z=1024: cv2.imwrite(OUT+n+'.webp',cv2.resize((np.clip(im,0,1)*255+.5).astype(np.uint8)[:,:,::-1],(z,z),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,q])
sv('dirt-col',col,82); sv('dirt-nrm',nrm,82); sv('dirt-orm',np.stack([ao,rough,rough*0],-1),76,512); cv2.imwrite('/tmp/dirt.jpg',(np.clip(col,0,1)*255).astype(np.uint8)[:900,:900,::-1])
