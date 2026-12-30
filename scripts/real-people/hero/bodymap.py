import bpy,sys; from load import *; from maps import raster,N
bpy.ops.wm.read_factory_settings(use_empty=True); arm,ob=load('Medical_Male_02'); me=ob.data; V=co(ob); L=me.uv_layers[0].data; hi=next(i for i,m in enumerate(me.materials) if 'body' in m.name.lower()); uv=[];val=[];tris=[]
for p in me.polygons:
    if p.material_index!=hi: continue
    k=len(uv)
    for l,v in zip(p.loop_indices,p.vertices): u=L[l].uv; uv.append((u[0]%1,1-u[1]%1)); val.append(V[v])
    for j in range(1,len(p.vertices)-1): tris.append((k,k+j,k+j+1))
P,h=raster(np.array(uv),np.array(val,np.float32),tris); np.savez('map-body.npz',pos=P,hit=h); print('body',h.mean())
