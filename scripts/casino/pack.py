# PACK: cleans the light and writes the casino small into src/assets/casino/. Usage: python3 pack.py
import sys,json,gzip,pickle,glob,os,shutil; import numpy as np; from PIL import Image
HERE=os.environ.get('PLACE') or os.path.dirname(os.path.abspath(__file__)); PLACE=os.path.basename(HERE); sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../ship-interior'); from clean import clean
OUT=HERE+f'/../../src/assets/{PLACE}/'; os.makedirs(OUT,exist_ok=True); shapes,sheets,facts=pickle.load(open(HERE+f'/out/{PLACE}.pkl','rb')); pad=lambda b:b+b'\0'*(-len(b)%4)
BR=4.; UNIT=600; SCALE=float(os.environ.get('LAMPS','1')); W=json.load(open(HERE+'/out/layers.json')); SWL=W['swatch']['layer']; COL={(round(c['at'][0],4),round(1-c['at'][1],4)):c['color'] for c in W['swatch']['cells'].values()}
enc=lambda x,m:np.sqrt(np.clip(x/m,0,1)); parts=[];blob=b''
al=np.concatenate([s['lamps'].mean(1) for s in shapes.values() if s['lamps'] is not None]); print('lamplight on things, percent 10 50 90 99:',np.percentile(al,[10,50,90,99]).round(3)); q=sheets['lamps'].mean(-1); print('on floors:',np.percentile(q[q>0],[10,50,90,99]).round(3))
for n,s in shapes.items():
    pos=s['pos']; unit=min(UNIT,int(32000/np.abs(pos).max()));  N=len(pos); key=np.unique(np.round(np.concatenate([pos*200,s['normal']*6],1)).astype(np.int32),axis=0,return_inverse=True)[1].ravel(); c=np.bincount(key)[:,None]; mean=lambda v:np.stack([np.bincount(key,v[:,i]) for i in range(v.shape[1])],1)/c
    if s['sky'] is not None: lit=np.concatenate([enc(mean(s['lamps'])[key]*SCALE,BR),enc(mean(s['sky']).mean(1,keepdims=True)[key],1)],1)
    elif n.startswith('bills'): lit=np.array([[*COL[(round(float(u),4),round(float(v),4))],1] for u,v in s['uv']]) # glass keeps its color here
    else: lit=np.tile([.40,.33,.27,.8],(N,1))
    uv=s['uv'].copy(); uv[:,1]=1-uv[:,1]; base=np.floor(uv[np.concatenate([[0],np.cumsum(s['size'])[:-1]])]); uv=uv-np.repeat(base,s['size'],0); mapped=n in('floor','carpet')
    spot=np.zeros((N,2))
    if mapped:
        for x,y,w,d,u0,v0 in facts['spots'].values():
            k=(pos[:,0]>=x-.02)&(pos[:,0]<=x+w+.02)&(pos[:,1]>=y-.02)&(pos[:,1]<=y+d+.02); mid=np.repeat(np.add.reduceat(pos[:,1],np.concatenate([[0],np.cumsum(s['size'])[:-1]]))/s['size'],s['size']); k&=(mid>y)&(mid<y+d); spot[k]=np.stack([(u0+(pos[k,0]-x)*facts['px'])/facts['sheet'][0],1-(v0+(pos[k,1]-y)*facts['px'])/facts['sheet'][1]],1)
    code=s['layer']+64*np.minimum(7,s['glow']); most=float(np.abs(uv).max())+1e-3
    D=np.concatenate([np.round(pos[:,[0,2,1]]*unit),np.round(s['normal'][:,[0,2,1]]*127),np.round(uv/most*32767),code[:,None],np.round(lit*255),np.round(np.clip(spot,0,1)*65535)],1).astype(np.int64); at=np.concatenate([[0],np.cumsum(s['size'])[:-1]]); tri=[]
    for k in range(1,int(s['size'].max())-1): a=at[s['size']>k+1]; tri.append(np.stack([a,a+k,a+k+1],1))
    tri=np.concatenate(tri).ravel(); q,inv=np.unique(D[tri],axis=0,return_inverse=True); inv=inv.ravel(); t3=inv.reshape(-1,3); t3=t3[(t3[:,0]!=t3[:,1])&(t3[:,1]!=t3[:,2])&(t3[:,0]!=t3[:,2])]; inv=t3.ravel()
    first=np.full(len(q),len(inv)); np.minimum.at(first,inv,np.arange(len(inv))); order=np.argsort(first); back=np.empty_like(order); back[order]=np.arange(len(order)); q=q[order]; inv=back[inv]
    parts.append(dict(name=n,corners=len(q),indices=len(inv),wide=bool(len(q)>65535),most=round(most,5),at=[0,0,0],mapped=mapped,unit=unit))
    for a,b,t in((0,3,np.int16),(3,6,np.int8),(6,8,np.int16),(8,9,np.uint16),(9,13,np.uint8),(13,15,np.uint16)): blob+=pad(q[:,a:b].astype(t).tobytes())
    blob+=pad(inv.astype(np.uint32 if len(q)>65535 else np.uint16).tobytes()); print(n,len(q),'corners',len(inv)//3,'triangles')
h=json.dumps(parts).encode(); h+=b' '*(-len(h)%4); z=gzip.compress(np.uint32(len(h)).tobytes()+h+blob,9,mtime=0); open(OUT+f'{PLACE}.bin','wb').write(z); print(len(z)//1024,'KB')
for k,m in(('lamps',BR),('sky',1.)):
    x=clean(sheets[k].astype(np.float32)); v=enc(x*SCALE if k=='lamps' else np.repeat(x.mean(-1,keepdims=True),3,-1),m); Image.fromarray((v*255+np.random.default_rng(1).random(v.shape)).clip(0,255).astype(np.uint8)).save(f'{OUT}{PLACE}-{k}.webp',quality=90)
for f in glob.glob(OUT+'*-??.webp'): os.remove(f)
for f in glob.glob(HERE+'/out/*-??.webp'): shutil.copy(f,OUT)
