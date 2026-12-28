# PACK: cleans the light and writes a building small into src/assets/town/. Usage: python3 pack.py saloon
import sys,json,gzip,pickle,glob,os,shutil; import numpy as np; from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../ship-interior'); from clean import clean
NAME=sys.argv[1]; HERE=os.path.dirname(os.path.abspath(__file__)); OUT=HERE+'/../../src/assets/town/'; os.makedirs(OUT,exist_ok=True)
shapes,sheets=pickle.load(open(f'{HERE}/out/{NAME}.pkl','rb')); pad=lambda b:b+b'\0'*(-len(b)%4)
BR=4. # lamplight: white is this bright. Both are saved as square roots, because eyes see dark steps better
enc=lambda x,m:np.sqrt(np.clip(x/m,0,1))
parts=[];blob=b''
for n,s in shapes.items():
    pos=s['pos']; N=len(pos); sky=s['sky'] if s['sky'] is not None else np.zeros((N,3)); lam=s['lamps'] if s['lamps'] is not None else np.zeros((N,3))
    # Neighbors that share a spot and a direction share their light: takes the noise out
    key=np.unique(np.round(np.concatenate([pos*400,s['normal']*8],1)).astype(np.int32),axis=0,return_inverse=True)[1].ravel(); c=np.bincount(key)[:,None]
    mean=lambda v:np.stack([np.bincount(key,v[:,i]) for i in range(v.shape[1])],1)/c
    lit=np.concatenate([enc(mean(lam)[key],BR),enc(mean(sky).mean(1,keepdims=True)[key],1)],1)
    uv=s['uv'].copy(); uv[:,1]=1-uv[:,1]; 
    base=np.floor(uv.reshape(-1,2)[np.concatenate([[0],np.cumsum(s['size'])[:-1]])]); uv=uv-np.repeat(base,s['size'],0) # no far-away numbers
    spot=s['uv2'] if s['uv2'] is not None else np.full((N,2),-1.); 
    if s['uv2'] is not None: spot=np.stack([spot[:,0],1-spot[:,1]],1)
    glow=np.minimum(7,s['glow']); code=s['layer']+64*glow
    most=float(np.abs(uv).max())+1e-3; D=np.concatenate([np.round(pos[:,[0,2,1]]*2000),np.round(s['normal'][:,[0,2,1]]*127),np.round(uv/most*32767),code[:,None],np.round(lit*255),np.round(np.where(spot<0,0,spot)*65535)],1).astype(np.int64)
    # Corners -> triangles
    at=np.concatenate([[0],np.cumsum(s['size'])[:-1]]); tri=[]
    for a,k in zip(at,s['size']):
        for i in range(1,k-1): tri+= [a,a+i,a+i+1]
    q,inv=np.unique(D[tri],axis=0,return_inverse=True); inv=inv.ravel()
    # In the order they're used: packs smaller, draws faster
    first=np.full(len(q),len(inv)); np.minimum.at(first,inv,np.arange(len(inv))); order=np.argsort(first); back=np.empty_like(order); back[order]=np.arange(len(order)); q=q[order]; inv=back[inv]
    parts.append(dict(name=n,corners=len(q),indices=len(inv),wide=bool(len(q)>65535),most=round(most,5),at=[s['at'][0],s['at'][2],s['at'][1]],mapped=s['uv2'] is not None))
    for a,b,t in((0,3,np.int16),(3,6,np.int8),(6,8,np.int16),(8,9,np.uint16),(9,13,np.uint8),(13,15,np.uint16)): blob+=pad(q[:,a:b].astype(t).tobytes())
    blob+=pad(inv.astype(np.uint32 if len(q)>65535 else np.uint16).tobytes()); print(n,len(q),'corners',len(inv)//3,'triangles')
h=json.dumps(parts).encode(); h+=b' '*(-len(h)%4); z=gzip.compress(np.uint32(len(h)).tobytes()+h+blob,9,mtime=0); open(f'{OUT}{NAME}.bin','wb').write(z); print(len(z)//1024,'KB')
for k,m in(('lamps',BR),('sky',1.)):
    x=clean(sheets[k].astype(np.float32)); v=enc(x if k=='lamps' else np.repeat(x.mean(-1,keepdims=True),3,-1),m); p=f'{OUT}{NAME}-{k}.webp'; Image.fromarray((v*255+np.random.default_rng(1).random(v.shape)).clip(0,255).astype(np.uint8)).save(p,quality=92); print(k,os.path.getsize(p)//1024,'KB',np.percentile(x,[5,50,95,99.9]).round(3))
for f in glob.glob(HERE+'/out/col-*.webp')+glob.glob(HERE+'/out/nrm-*.webp')+glob.glob(HERE+'/out/met-*.webp'): shutil.copy(f,OUT)
