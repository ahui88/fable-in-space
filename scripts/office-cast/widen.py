# Makes a finished body broader without painting it again: python3 widen.py robot-mgr.bin 1.17 (only once per export; castgame.py does it by itself for a fresh one)
import gzip,struct,json,sys,numpy as np
b=gzip.decompress(open(sys.argv[1],'rb').read()); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); W=float(sys.argv[2]); d=bytearray(b[4+n:])
for v in [*h['parts'].values(),*h['hits'].values()]:
    a,c=v['p']; p=np.frombuffer(bytes(d[a:a+4*c]),np.float32).reshape(-1,3)*np.array([W,1,W],np.float32); d[a:a+4*c]=p.astype(np.float32).tobytes()
for x in h['bones']: x['at']=[x['at'][0]*W,x['at'][1],x['at'][2]*W]
j=json.dumps(h).encode(); j+=b' '*(-len(j)%4); open(sys.argv[1],'wb').write(gzip.compress(struct.pack('<I',len(j))+j+bytes(d),9)); print([x['at'] for x in h['bones'] if x['name']=='head'])
