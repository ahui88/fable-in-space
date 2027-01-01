# Puts the finished people into the game, under the names the game knows. Also makes the suits without color, for bounties with a paint of their own.
import glob,shutil,os,sys,numpy as np
from PIL import Image
O=os.environ.get('CAST','/home/claude/cast-lab/out/game/'); TO=sys.argv[1]
NAMES=dict(sales='sales',hrd='hrd',intern='intern',chair='chair',offD='gate',mgr='deep',mgrB='angler',mgrC='toad',mgrD='committee',officer='beetle',offB='crab',offC='tortoise')
only=sys.argv[2:] or list(NAMES)
for k in only:
    if not os.path.exists(f'{O}robot-{k}.bin'): continue
    for p in glob.glob(f'{O}robot-{k}[-.]*'): shutil.copy(p,TO+os.path.basename(p).replace(f'robot-{k}',f'robot-{NAMES[k]}'))
    print(NAMES[k],round(sum(os.path.getsize(p) for p in glob.glob(f'{TO}robot-{NAMES[k]}[-.]*'))/1e6,2),'MB')

import subprocess
subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'trim.py'),*[f'{TO}robot-{NAMES[k]}.bin' for k in only if os.path.exists(f'{TO}robot-{NAMES[k]}.bin')]])
