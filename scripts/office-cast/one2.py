import sys; A=sys.argv[1:]; sys.argv=sys.argv[:1]
from cast import *
k=A[0]; s=int(A[1]); bot(k,turn=-.32 if k not in('officer',) else .25); H=HEIGHT[k]; q=H/150
studio((620,760),s,q); sc.world.node_tree.nodes['Background'].inputs[1].default_value=.7; z=H*.5+(45 if k=='hrd' else 0); snap(f'c-{k}',(0,-H*(3.6 if k!='hrd' else 5.2),H*.66),(0,0,z),85); bloom(f'c-{k}')
if len(A)>2: z={'mgr':262,'sales':142,'hrd':105,'officer':160,'intern':84,'chair':276}[k]; r={'mgr':1.75,'sales':1,'hrd':1.4,'officer':1.15,'intern':1.1,'chair':1.5}[k]; snap(f'h-{k}',(-30*r,-200*r,z+8*r),(0,-6,z),115); bloom(f'h-{k}')
