# Tailoring, after the export: cuts sleeves off inside the cuff and straightens hems. Can run any number of times. python3 trim.py robot-mgr.bin ...
import gzip,struct,json,sys,numpy as np
from collections import Counter
T=dict(p='<f4',n='<i2',u='<f4',j='u1',w='u1',i='<u4'); D=dict(p=3,n=3,u=2,j=4,w=4,i=3)
def load(f):
    b=gzip.decompress(open(f,'rb').read()); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); d=b[4+n:]
    get=lambda g:{k:np.frombuffer(d,T[k],c,a).reshape(-1,D[k]).copy() for k,(a,c) in g.items()}
    return h,{k:get(v) for k,v in h['parts'].items()},{k:get(v) for k,v in h['hits'].items()}
def save(f,h,P,H):
    blob=bytearray()
    def add(a): blob.extend(b'\0'*(-len(blob)%4)); r=[len(blob),int(a.size)]; blob.extend(a.tobytes()); return r
    h['parts']={k:{q:add(a) for q,a in v.items()} for k,v in P.items()}; h['hits']={k:{q:add(a) for q,a in v.items()} for k,v in H.items()}
    j=json.dumps(h).encode(); j+=b' '*(-len(j)%4); open(f,'wb').write(gzip.compress(struct.pack('<I',len(j))+j+bytes(blob),9))
def clip(c,b,y):
    """keeps what is above y, on the triangles of bone b"""
    main=c['j'][np.arange(len(c['j'])),c['w'].argmax(1)]; A={k:list(c[k]) for k in'pnujw'}; out=[]; made={}
    def mid(i,o):
        if (i,o) not in made:
            t=(y-c['p'][i][1])/(c['p'][o][1]-c['p'][i][1]); made[i,o]=len(A['p'])
            for k in'pnu': A[k].append((c[k][i]+(c[k][o].astype(float)-c[k][i])*t).astype(c[k].dtype))
            for k in'jw': A[k].append(c[k][i])
        return made[i,o]
    cut=0
    for t in c['i']:
        if (main[t]==b).sum()<2: out.append(t); continue
        up=[c['p'][i][1]>=y for i in t]; n=sum(up)
        if n==3: out.append(t); continue
        cut+=1
        if n==0: continue
        k=up.index(True) if n==1 else up.index(False); i,o,q=t[k],t[(k+1)%3],t[(k+2)%3]
        if n==1: out.append([i,mid(i,o),mid(i,q)])
        else: a,z=mid(o,i),mid(q,i); out+=[[a,o,q],[a,q,z]]
    for k in'pnujw': c[k]=np.array(A[k],c[k].dtype)
    c['i']=np.array(out,np.uint32); return cut
def tidy(c):
    u,inv=np.unique(c['i'],return_inverse=True); [c.__setitem__(k,c[k][u]) for k in'pnujw']; c['i']=inv.reshape(-1,3).astype(np.uint32)
for f in sys.argv[1:] if __name__=='__main__' else []:
    h,P,H=load(f); c=P.get('cloth'); names=[b['name'] for b in h['bones']]; say=[f.split('-')[-1]]
    say.append(f"lowest {min(v['p'][:,1].min() for k,v in P.items() if k=='hard'):.3f}")
    if c is not None:
        for s in'lr':
            b=names.index(f'fore_{s}') if f'fore_{s}' in names else -1; n=P.get('neon')
            if n is None or b<0: continue
            q=n['p'][n['j'][:,0]==b]
            if len(q): say.append(f"{s} cuff {q[:,1].min():.2f}..{q[:,1].max():.2f}, cut {clip(c,b,q[:,1].max())}")
        tidy(c)
        _,w=np.unique(np.round(c['p']*2000).astype(int),axis=0,return_inverse=True); w=w.reshape(-1); t=w[c['i']]; e=np.sort(np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]),1); E,m=np.unique(e,axis=0,return_counts=True); rim=set(E[m==1].reshape(-1).tolist())
        main=c['j'][np.arange(len(c['j'])),c['w'].argmax(1)]
        for s in'lr':
            bs=[names.index(x) for x in(f'shin_{s}',f'foot_{s}') if x in names]; top=h['bones'][names.index(f'shin_{s}')]['at'][1] if f'shin_{s}' in names else 0
            k=np.array([w[i] in rim and main[i] in bs and c['p'][i][1]<top*.6 for i in range(len(w))])
            if k.any(): y=c['p'][k,1]; to=np.sort(y)[:max(1,len(y)//2)].mean(); say.append(f"{s} hem {y.min():.2f}..{y.max():.2f} -> {to:.2f}"); c['p'][k,1]=to
        save(f,h,P,H)
    print(*say,sep=' | ')
