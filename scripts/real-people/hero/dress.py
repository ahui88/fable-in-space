from studio import *
from PIL import ImageDraw,ImageFont
def uniform(cloth=(.84,.83,.80),stripe=(.88,.40,.10),dark=None,back='COURIER',n=2048):
    """The courier's jacket (same rules as scripts/real-people/build.py). Returns color, and where stripes are."""
    f=pic(HERO,'body_color').copy(); r,g,b=f[...,0],f[...,1],f[...,2]; hi=f.max(2); lo=f.min(2); sat=(hi-lo)/np.maximum(hi,1e-3)
    blue=np.clip((b-np.maximum(r,g*.93)-.05)/.13,0,1)*np.clip((sat-.35)/.2,0,1); white=np.clip((lo-.52)/.14,0,1)*(1-blue); hands=np.zeros((n,n),bool); hands[int(n*.835):]=True; hands[:,int(n*.31):int(n*.69)]=False; blue[hands]=0; white[hands]=0
    k=np.clip(b/.80,0,1.15)[...,None]; c=np.array(cloth,np.float32)*(k**.72); o=np.array(stripe,np.float32)*(lo[...,None]/.9); out=f*(1-blue[...,None])+c*blue[...,None]; out=out*(1-white[...,None])+o*white[...,None]
    rest=(1-blue)*(1-white)*(~hands)*(1-ss(hi,.3,.42))
    if dark is not None: out=out*(1-rest[...,None])+np.array(dark,np.float32)*(lum(f)/.15)[...,None]*rest[...,None]
    im=Image.fromarray((np.clip(out,0,1)*255).astype(np.uint8)); px=lambda *v:[int(x/1100*n) for x in v]; S8=tuple(int(x*255) for x in stripe); x0,y0,x1,y1=px(434,310,660,368); w,h=x1-x0,y1-y0; t=Image.new('RGB',(w,h),S8); ImageDraw.Draw(t).text((w//2,h//2),back,font=ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Black.otf',int(h*.62)),fill=(28,30,36),anchor='mm'); im.paste(t.rotate(180),(x0,y0)); d=ImageDraw.Draw(im)
    for cx,cy in((631,567),(939,597)): a,b_,q=px(cx,cy,25); d.rounded_rectangle((a-q,b_-int(q*1.15),a+q,b_+int(q*1.15)),q//4,fill=(30,34,42),outline=S8,width=max(2,q//8)); q=int(q*.5); d.rectangle((a-q,b_-q,a+q,b_+q),fill=(214,206,190)); d.rectangle((a-q//4,b_-q,a+q//4,b_+q),fill=S8); d.rectangle((a-q,b_-q//4,a+q,b_+q//4),fill=S8)
    return np.asarray(im).astype(np.float32)/255,white,hands
def courier(H,skin=None,**k):
    c,w,h=uniform(**k)
    if skin is not None: c=np.where(h[...,None],skin(c),c)
    H['stripes']=w; H['bodycol']=c; b=H['body']; b.col(img(c,'b-col')); b.nrm(img(pic(HERO,'body_normal'),'b-nrm',True)); b.set(Roughness=.72,Specular_IOR_Level=.3); return H
agedskin=lambda o:lambda c:c*(1-o*np.array([.03,.10,.13],np.float32))
