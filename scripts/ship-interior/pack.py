# PACK: cleans the light maps and writes everything small into src/assets/ship/. Usage: python3 pack.py <conditions, e.g. 1 2 3>
import sys,json,gzip,pickle,shutil,glob; import numpy as np,cv2
from clean import clean
OUT=sys.path[0]+'/../../src/assets/ship/' if 'ship-interior' in sys.path[0] else 'assets_out/'
for s in sys.argv[1:]:
    # Shapes: whole numbers instead of long ones, zipped
    data=pickle.load(open(f'out/shapes{s}.pkl','rb')); parts=[]; blob=b''
    pad=lambda b:b+b'\0'*(-len(b)%4)
    for room,sheet,name,q,ix in data:
        wide=len(q)>65535; most=max(1e-3,float(np.abs(q[:,6:8]).max())); parts.append(dict(room=room,sheet=sheet,name=name,corners=len(q),indices=len(ix),wide=wide,most=round(most,4)+.0001))
        assert np.abs(q[:,:3]).max()<16.3,name
        blob+=pad(np.round(q[:,:3]*2000).astype(np.int16).tobytes())+pad(np.round(q[:,3:6]*127).astype(np.int8).tobytes())+pad(np.round(q[:,6:8]/parts[-1]['most']*32767).astype(np.int16).tobytes())+pad(np.round(np.clip(q[:,8:10],0,1)*65535).astype(np.uint16).tobytes())+pad(ix.astype(np.uint32 if wide else np.uint16).tobytes())
    h=json.dumps(parts).encode(); h+=b' '*(-len(h)%4); z=gzip.compress(np.uint32(len(h)).tobytes()+h+blob,9,mtime=0); open(f'{OUT}rooms{s}.bin','wb').write(z); print(s,sum(p['corners'] for p in parts),'corners',sum(p['indices'] for p in parts)//3,'triangles',len(z)//1024,'KB')
    # Light: a warm lamp shouldn't turn everything orange, so some of its color goes. Then away with the noise.
    for sheet in('cockpit','rooms'):
        x=clean(np.load(f'out/light-{sheet}{s}.npy').astype(np.float32)); pale={'1':.58,'2':.25,'3':.15}[s]; more={'cockpit':(1.2,.80,.50),'rooms':(1.25,.90,.62)}[sheet][int(s)-1]
        lum=(x*[.35,.5,.15]).sum(-1,keepdims=True); x=np.clip((x*(1-pale)+lum*pale)*more,0,8); v=(x/8)**(1/2.2); cv2.imwrite(f'{OUT}light-{sheet}{s}.webp',(v*255+np.random.default_rng(1).random(v.shape)).clip(0,255).astype(np.uint8)[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,95])
    for f in glob.glob(f'out/mirror-*{s}.hdr')+glob.glob(f'tex/*{s}-*.webp'): shutil.copy(f,OUT)
