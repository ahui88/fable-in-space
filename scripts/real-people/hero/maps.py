# For every pixel of a head picture: where on the head is it? And the head shapes of older men, carried over by their pictures.
import bpy,sys; sys.path.insert(0,'.'); from load import *
N=1024
def raster(uv,val,tris):
    out=np.zeros((N,N,val.shape[1]),np.float32); hit=np.zeros((N,N),bool)
    for t in tris:
        a,b,c=[uv[i]*N for i in t]; x0,y0=np.floor(np.minimum(np.minimum(a,b),c)).astype(int)-1; x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)+1
        x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,N-1),min(y1,N-1); 
        if x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-9: continue
        wb=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d; wc=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d; m=min(.6,2.2/np.sqrt(abs(d))); ok=(wb>-m)&(wc>-m)&(wb+wc<1+m); inn=(wb>=0)&(wc>=0)&(wb+wc<=1); put=inn|(ok&~hit[y0:y1+1,x0:x1+1])
        v=val[t[0]]*(1-wb-wc)[...,None]+val[t[1]]*wb[...,None]+val[t[2]]*wc[...,None]; out[y0:y1+1,x0:x1+1][put]=v[put]; hit[y0:y1+1,x0:x1+1]|=ok
    return out,hit
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for av in sys.argv[1:]:
        arm,ob=load(av); me=ob.data; V=co(ob); hi=next(i for i,m in enumerate(me.materials) if 'head' in m.name.lower()); L=me.uv_layers[0].data
        F=[p for p in me.polygons if p.material_index==hi]; uv=[];val=[];tris=[];vi=[]
        for p in F:
            k=len(uv); 
            for l,v in zip(p.loop_indices,p.vertices): u=L[l].uv; uv.append((u[0],1-u[1])); val.append(V[v]); vi.append(v)
            for j in range(1,len(p.vertices)-1): tris.append((k,k+j,k+j+1))
        uv=np.array(uv);val=np.array(val,np.float32); P,h=raster(uv,val,tris); np.savez(f'map-{av}.npz',pos=P,hit=h,uv=uv,vi=np.array(vi)); print(av,h.mean(),val.min(0),val.max(0),flush=True)
