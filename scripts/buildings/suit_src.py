# The picture of the suit in suit.py
import os,glob,numpy as np,cv2; from PIL import Image
D=os.environ.get('ROCKETBOX','/home/claude/humans/src')+'/Business_Male_01/m005_body_'
def pair(s):
    f=lambda k:cv2.resize(np.asarray(Image.open(D+k+'.tga').convert('RGB')),(s,s),interpolation=cv2.INTER_AREA)
    c,n,p=f('color').astype(np.float32),f('normal'),f('specular').astype(np.float32).mean(-1)
    red=np.clip((c[...,0]-c[...,1]*1.6)/40,0,1)[...,None]; c=c*(1-red)+np.array([24,22,24.])*red  # a black tie, since it's a tuxedo
    return np.clip(c*1.25+5,0,255).astype(np.uint8),np.dstack([n[...,0],n[...,1],np.clip(205-p*.5,70,230),np.zeros((s,s))]).astype(np.uint8)
