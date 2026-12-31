import sys; A=sys.argv[1:]; sys.argv=sys.argv[:1]
from neon import *
kind,st=A[0],A[1]; paints(); MAKE[kind][st]()
H=dict(rusher=150,drone=90,shield=180,boss=305)[kind]; k=H/150
pose(kind,turn=-.35 if kind!='shield' else .3,left=(.75,.9,.25) if kind=='shield' else (.35,.8,.18),right=(.3,.9,.15),legs=(.18,.1,-.12,.12),nod=.05) if kind!='drone' else pose(kind,turn=-.45,up=25,lean=.1)
studio((560,700) if kind!='boss' else (700,700),20 if len(A)<3 else int(A[2]),k); sc.world.node_tree.nodes['Background'].inputs[1].default_value=.55 if st=='N' else 1; z=H*.5+(20 if kind=='drone' else 0); snap(f'one-{kind}-{st}',(0,-H*4.2,H*.72),(0,0,z),85)

if st=='N': bloom(f'one-{kind}-{st}')
