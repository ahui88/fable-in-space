# GRADE: glow around the lights, haze, and the way a camera turns bright into white.
import os,sys; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'; import cv2,numpy as np
import OpenEXR
def rd(p): c=OpenEXR.File(p).channels(); k='RGBA' if 'RGBA' in c else 'RGB' if 'RGB' in c else None; return (c[k].pixels[...,:3] if k else np.stack([c[q].pixels for q in 'RGB'],-1)).astype(np.float32)
O='/home/claude/casino-lab/out'
for n in sys.argv[1:]:
    L=n[0]; a=rd(f'{O}/r-{n}.exr')[...,::-1].copy(); z=rd(f'{O}/z-{n}.exr')[...,0].copy(); z[z<=0]=900; h=a.shape[0]
    fog=np.array(dict(A=(.16,.05,.13),B=(.10,.075,.11),C=(.17,.12,.17),D=(.15,.11,.16))[L],np.float32); den=dict(A=.011,B=.006,C=.005,D=.005)[L]; f=(1-np.exp(-np.minimum(z,80)*den))*(z<400); a=a*(1-f[...,None])+fog*f[...,None]
    b=np.minimum(np.maximum(a-1.0,0),14); g=sum(cv2.GaussianBlur(b,(0,0),h*s)*w for s,w in((.004,.28),(.014,.13),(.05,.07),(.13,.035))); a=a+g*dict(A=.8,B=.75,C=.7,D=.75)[L]
    a*=dict(A=1.25,B=1.35,C=1.0,D=1.1)[L]*float(os.environ.get('EXP','1'))
    y=a.max(2,keepdims=True); over=np.clip((y-1.2)/14,0,1)*.55; a=a*(1-over)+y*over; x=a*.72; o=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); o=np.clip(o,0,1)**(1/2.2)
    yy,xx=np.mgrid[-1:1:h*1j,-1:1:a.shape[1]*1j]; o*=(1-.22*(xx**2+yy**2)**1.3*.5)[...,None]; o+=np.random.default_rng(1).normal(0,.006,o.shape[:2])[...,None]; cv2.imwrite(f'{O}/{n}.png',(np.clip(o,0,1)*255).astype(np.uint8))
