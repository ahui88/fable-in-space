# RETOUCH: the landing pad is one big disc, and its middle has no corner that the light could be worked out for. Open sky, then.
# Run after light.py, before pack.py.
import pickle,os; import numpy as np; F=os.path.dirname(os.path.abspath(__file__))+'/out/campus.pkl'
shapes,sheets,facts=pickle.load(open(F,'rb')); s=shapes['lot']; p=s['pos']; k=(np.hypot(p[:,0],p[:,1]+38)<7.6)&(p[:,2]<.08); s['sky'][k]=.78; s['lamps'][k]=.02; print(k.sum(),'corners'); pickle.dump((shapes,sheets,facts),open(F,'wb'))
# The little plants in the boxes only come with the "close" ending, leaves and all. (Shapes baked from now on have that already.)
import random,math
shapes,sheets,facts=pickle.load(open(F,'rb')); a,b=shapes['leaves'],shapes['end close']; q=random.Random(19); ours=np.zeros(len(a['pos']),bool)
for i in range(12):
    x,y,t=-10+q.random()*20,-6+q.random()*18,q.random()*3
    if i%2: ours|=(np.hypot(a['pos'][:,0]-x-.15*math.cos(t),a['pos'][:,1]-y-.15*math.sin(t))<.6)&(a['pos'][:,2]<1.3)
quads=np.add.reduceat(ours,np.concatenate([[0],np.cumsum(a['size'])[:-1]]))>0; ours=np.repeat(quads,a['size'])
for k in a:
    m=quads if k=='size' else ours
    if a[k] is not None: b[k]=np.concatenate([b[k],a[k][m]]); a[k]=a[k][~m]
print(ours.sum(),'corners of leaves moved'); pickle.dump((shapes,sheets,facts),open(F,'wb'))
# The boardroom's big back wall has few corners, so every grain of noise in the light shows as a cloud. Each corner takes the mean of its neighbors.
shapes,sheets,facts=pickle.load(open(F,'rb')); s=shapes['hall']; p=s['pos']; w=np.where((s['normal'][:,1]>.95)&(np.abs(p[:,1]-22.5)<.01))[0]; P=p[w][:,[0,2]]
d=((P[:,None]-P[None])**2).sum(-1); same=(np.abs(P[:,0])<19.9)[:,None]==(np.abs(P[:,0])<19.9)[None]; g=np.exp(-d/(2*2.2**2))*same; g/=g.sum(1,keepdims=True)
for k in('sky','lamps'): s[k][w]=g@s[k][w]
print(len(w),'corners of the back wall smoothed'); pickle.dump((shapes,sheets,facts),open(F,'wb'))
# The steel behind the drawers goes further back: from across the hall a graphics card can't tell 5 centimeters apart, and it showed through.
import json
shapes,sheets,facts=pickle.load(open(F,'rb')); n=0; W=json.load(open(os.path.dirname(F)+'/layers.json'))['swatch']; c=W['cells']['steel']['at']
for s in shapes.values():
    at=np.concatenate([[0],np.cumsum(s['size'])[:-1]]); p=s['pos']; lo,hi=np.minimum.reduceat(p,at),np.maximum.reduceat(p,at); big=np.sort(hi-lo,1); up=np.abs(s['normal'][at][:,2])<.1
    k=up&(big[:,0]<.001)&(big[:,1]>1)&(s['layer'][at]==W['layer'])&(np.abs(s['uv'][at]-[c[0],1-c[1]]).max(1)<1e-3); k=np.repeat(k,s['size']); s['pos'][k]-=s['normal'][k]*.1; n+=k.sum()
print(n,'corners of steel moved back'); pickle.dump((shapes,sheets,facts),open(F,'wb'))
