import sys; A=sys.argv[1:]; sys.argv=sys.argv[:1]
from options import *
w=A[0]; s=int(A[1]); K=KIND[w]; boss=w.startswith('mgr'); paints_once(); FN[w](); f=pose(K,turn=-.26 if boss else .16,**(POSE_.get(K) or STAND[K])); ground(K)
for o in LURE: o.matrix_world=f('head')@Matrix.Translation(-joints(K)['head'][0])@o.matrix_world
H=330 if boss else 200; q=H/150; studio((620,760),s,q); sc.world.node_tree.nodes['Background'].inputs[1].default_value=.75; snap(f'c-{w}',(0,-H*3.5,H*.62),(0,0,H*.475),108); bloom(f'c-{w}'); z=dict(mgr=262,mgrB=276,mgrC=262,mgrD=280,officer=160,offB=154,offC=156,offD=158)[w]; r=dict(mgr=1.75,mgrB=2.35,mgrC=2.15,mgrD=2.3,officer=1.15,offB=1.7,offC=1.5,offD=1.75)[w]; snap(f'h-{w}',(-34*r,-200*r,z+8*r),(0,-8,z),115); bloom(f'h-{w}')
