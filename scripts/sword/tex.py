# SURFACES of the sword -> src/assets/sword/*.webp. Usage: python3 tex.py
# In each picture: left to right = plate 1 to 10, bottom to top = edge to spine.
import numpy as np,cv2,math,os
OUT=os.path.dirname(os.path.abspath(__file__))+'/../../src/assets/sword/'; rng=np.random.default_rng(7)
def noise(h,w,sx,sy,seed,o=5):
    r=np.random.default_rng(seed); out=np.zeros((h,w),np.float32); a=1;s=0
    for i in range(o):
        gx,gy=max(2,int(w/sx*2**i)),max(2,int(h/sy*2**i)); g=r.random((min(gy,h),min(gx,w))).astype(np.float32); g=np.pad(g,((0,1),(0,1)),'wrap'); out+=a*cv2.resize(g,(w,h),interpolation=cv2.INTER_CUBIC); s+=a; a*=.55
    return np.clip(out/s,0,1)
def save(n,col,ro,me,h,depth,size):
    h=h.astype(np.float32); gx=(np.roll(h,-1,1)-np.roll(h,1,1))*depth; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*depth; nz=1/np.sqrt(gx*gx+gy*gy+1)
    for k,im,q in(('col',col,88),('nrm',np.stack([-gx*nz,gy*nz,nz],-1)*.5+.5,86),('orm',np.stack([np.ones_like(ro),np.clip(ro,.05,1),np.clip(me+0*ro,0,1)],-1),84)):
        cv2.imwrite(f'{OUT}{n}-{k}.webp',cv2.resize((np.clip(im,0,1)*255+.5).astype(np.uint8)[:,:,::-1],size,interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,q])
hx=lambda s:np.array([int(s[i:i+2],16)/255 for i in(1,3,5)],np.float32); mix=lambda a,b,k:a*(1-k[...,None])+b*k[...,None]
ss=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
P=10; H,W=512,4096; v=(1-(np.arange(H)+.5)/H)[:,None].repeat(W,1).astype(np.float32); u=((np.arange(W)+.5)/W)[None].repeat(H,0).astype(np.float32)
low=noise(H,W,500,260,2); fine=noise(H,W,60,30,3,4); cross=noise(H,W,3,700,4,3); scr=np.zeros((H,W),np.float32)
for i in range(260):
    x,y=rng.integers(0,W),rng.integers(0,H); a=rng.normal(0,.22)+(rng.random()<.25)*1.2; l=rng.integers(20,260); cv2.line(scr,(int(x),int(y)),(int(x+l*math.cos(a)),int(y+l*math.sin(a)*.6)),float(rng.uniform(.2,1)),1,cv2.LINE_AA)
# The ground edge. It has been hot many times: straw, violet and blue, as steel turns
steel=np.ones((H,W,3),np.float32)*hx('#b6bcc2'); heat=np.clip((.86-v+.14*(low-.5)+.07*(fine-.5))/.80,0,1); stops=[(0,'#b6bcc2'),(.22,'#aeb6c0'),(.42,'#7f93b4'),(.58,'#7d74a6'),(.72,'#a06a86'),(.86,'#b98a5a'),(1,'#d0b27c')]
col=np.stack([np.interp(heat,[s for s,_ in stops],[hx(c)[k] for _,c in stops]) for k in range(3)],-1).astype(np.float32); col=mix(steel,col,np.full((H,W),.8,np.float32))*(.88+.14*cross+.08*low)[...,None]
save('blade',col,.24+.14*cross+.1*scr,.0*v+1,.5+.05*cross+.04*scr,2.5,(2048,128))
# Hull paint, plate by plate, chipped at the corners
col=np.ones((H,W,3),np.float32); pal=['#c9c4b6','#c9c4b6','#b5532c','#c9c4b6','#3e6a6c','#c9c4b6','#b5532c','#3e6a6c','#c9c4b6','#c9c4b6']
for i,c in enumerate(pal): col[:,int(i*W/P):int((i+1)*W/P)]=hx(c)
q=(u*P)%1; bnd=np.minimum(np.minimum(q,(1-.07)-q)*1.6,np.minimum(v,1-v)*.8); chip=np.clip(ss(.02,-.03,bnd-.085*fine)+ss(.66,.72,fine)*.9+scr*.9,0,1)
band=(np.floor(u*P)==1)&(v>.27)&(v<.71); col[band]=hx('#c89a2c'); col[band&((u*P*3.2+v*.9)%1<.5)]=hx('#1f2022')
col*=(.80+.26*low+.10*fine)[...,None]; dirt=ss(.10,0,np.abs(v-.27))*.35+ss(.10,0,np.abs(v-.72))*.35; col*=(1-dirt)[...,None]; col=mix(col,np.ones(3)*hx('#77787a'),chip); rust=chip*ss(.5,.7,low); col=mix(col,np.ones(3)*hx('#5c3a28'),rust*.6)
save('paint',col,.55-.2*chip+.25*rust+.1*low,chip*.9*(1-rust*.8),.55-.12*chip+.03*fine,4,(2048,256))
# The strap
N=512; y,x=np.mgrid[0:N,0:N].astype(np.float32)/N; n1=noise(N,N,160,160,21); n2=noise(N,N,14,14,22,3); a=np.abs(np.sin(np.pi*30*(x+y)))*.5+np.abs(np.sin(np.pi*30*(x-y)))*.5
save('strap',np.ones((N,N,3),np.float32)*hx('#c4801f')*(.55+.5*a+.15*(n1-.5))[...,None],.82+.1*n2,.0*x,a*.6+.1*n2,3,(256,256))
