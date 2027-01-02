# RETOUCH: the landing pad is one big disc, and its middle has no corner that the light could be worked out for. Open sky, then.
# Run after light.py, before pack.py.
import pickle,os; import numpy as np; F=os.path.dirname(os.path.abspath(__file__))+'/out/campus.pkl'
shapes,sheets,facts=pickle.load(open(F,'rb')); s=shapes['lot']; p=s['pos']; k=(np.hypot(p[:,0],p[:,1]+38)<7.6)&(p[:,2]<.08); s['sky'][k]=.78; s['lamps'][k]=.02; print(k.sum(),'corners'); pickle.dump((shapes,sheets,facts),open(F,'wb'))
