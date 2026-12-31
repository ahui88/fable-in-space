# The clothes without their color: whoever brings his own paint gets it on these. Then everything goes to the game.
import numpy as np,glob,shutil,os,sys
from PIL import Image
O='/home/claude/robot-lab/out/game/'
for k in('rusher','shield','boss'):
    p=f'{O}robot-{k}-cloth-col.webp'
    if not os.path.exists(p): continue
    a=np.asarray(Image.open(p).convert('RGB')).astype(np.float32)/255; l=a.max(2); m=np.median(l[l>.04]); g=np.clip((l/m)**.75*.42,0,.92); Image.fromarray((np.dstack([g,g,g])*255).astype(np.uint8)).save(f'{O}robot-{k}-cloth-bare.webp',quality=86)
# The last boss has the manager's suit in brown. The shirt stays white.
a=np.asarray(Image.open(O+'robot-boss-cloth-col.webp').convert('RGB')).astype(np.float32)/255; l=a.max(2); suit=np.clip((.36-l)/.08,0,1)[...,None]; m=np.median(l[(l>.04)&(l<.3)]); c=np.array([.25,.115,.085])*((l/m)**.8)[...,None]; Image.fromarray(((a*(1-suit)+c.clip(0,1)*suit)*255).astype(np.uint8)).save(O+'robot-boss-cloth-chair.webp',quality=86)
for p in glob.glob(O+'robot-*'): shutil.copy(p,sys.argv[1])
