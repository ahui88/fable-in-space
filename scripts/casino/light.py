# LIGHT: works out how much sky and how much lamplight reaches every corner, and every spot of the floors. -> out/casino.pkl
# Usage: python3 light.py <samples>
import sys,time,pickle,math; import bpy,numpy as np; bpy.ops.wm.read_factory_settings(use_empty=True)
import os; PLACE=os.path.basename(os.environ.get('PLACE') or 'casino'); sys.path.insert(0,os.environ.get('PLACE') or '.'); C=__import__(PLACE); from kit import *
SAM=int(sys.argv[1]); t0=time.time(); C.build(); sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine='CYCLES'; cy=sc.cycles; cy.samples=SAM; cy.use_denoising=False; cy.max_bounces=5; cy.diffuse_bounces=4; cy.sample_clamp_indirect=6; cy.caustics_reflective=cy.caustics_refractive=False; cy.use_light_tree=True
PALE=[('bills0','bills1','bills2')]; NOLIGHT={'bills0','bills1','bills2','lit','die'}; THIN={'gate','bills0','bills1','bills2','lit','die'}|{k for k in PARTS if k.startswith('end')}
mats={}
def mat(c):
    if c not in mats: m=bpy.data.materials.new(f'c{len(mats)}'); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(*[max(0,v)**2.2 for v in c],1); b.inputs['Roughness'].default_value=.8; b.inputs['Specular IOR Level'].default_value=.2; mats[c]=m
    return mats[c]
MEAN={w['layer']:tuple(w['mean']) for w in W.values()}; SL=W['swatch']['layer']; BY={(round(c['at'][0],4),round(1-c['at'][1],4)):tuple(c['color']) for c in SW.values()}
def arrays(p):
    P=np.array(p.P,np.float32); N=np.array(p.N,np.float32); size=np.array(p.size); at0=np.concatenate([[0],np.cumsum(size)[:-1]]); return P,N,size,at0
def mesh(name,P,size,at0,colors=None):
    me=bpy.data.meshes.new(name); me.from_pydata(P.tolist(),[],[tuple(range(a,a+s)) for a,s in zip(at0,size)]); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    if colors:
        u={c:i for i,c in enumerate(dict.fromkeys(colors))}; [me.materials.append(mat(c)) for c in u]; me.polygons.foreach_set('material_index',[u[c] for c in colors])
    else: me.materials.append(mat((.8,.8,.8)))
    return o
NOLIGHT|=getattr(C,'NOLIGHT',set()); THIN|=getattr(C,'THIN',set()); solid=[]
for n,p in PARTS.items():
    if n in THIN: continue
    P,N,size,at0=arrays(p); solid.append(mesh(n,P,size,at0,[BY[(round(p.U[a][0],4),round(p.U[a][1],4))] if l==SL else MEAN[l] for a,l in zip(at0,p.L)]))
# under everything: the sand, so that light comes back up
me=bpy.data.meshes.new('sand'); me.from_pydata([(-90,-90,-.03),(90,-90,-.03),(90,90,-.03),(-90,90,-.03)],[],[(0,1,2,3)]); o=bpy.data.objects.new('sand',me); sc.collection.objects.link(o); me.materials.append(mat(getattr(C,'GROUND',(.3,.24,.42))))
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; lights=[]
for x,y,z,c,p,r in LAMPS:
    l=bpy.data.lights.new('p','POINT'); l.color=[(int(c[i:i+2],16)/255)**2.2 for i in(1,3,5)]; l.energy=p; l.shadow_soft_size=r; o=bpy.data.objects.new('p',l); sc.collection.objects.link(o); o.location=(x,y,z); lights.append(o)
def only(o): bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active=o; o.select_set(True)
def ghost(o):
    for v in('visible_diffuse','visible_glossy','visible_transmission','visible_shadow','visible_volume_scatter','visible_camera'): setattr(o,v,False)
probes={}
for n,p in PARTS.items():
    if n in NOLIGHT or n in('floor',): continue
    P,N,size,at0=arrays(p); start=np.repeat(at0,size); sz=np.repeat(size,size); k=np.arange(len(P))-start; Q=P.copy()
    for step in(1,-1): e=P[start+(k+step)%sz]-P; l=np.linalg.norm(e,axis=1,keepdims=True); Q+=e*np.minimum(.25,.14/np.maximum(l,1e-5))*np.where(sz==4,1,.7)[:,None]
    Q+=N*.012; o=mesh('probe '+n,Q,size,at0); ghost(o); me=o.data; me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.normals_split_custom_set(N.tolist()); probes[n]=o
# the floors: one sheet, 1024 wide and 2048 high, 24 pixels a meter
PX=getattr(C,'PX',24); sheet=(1024,2048); up=8; spots={}
V=[];F=[];U=[]
for n,(x,y,ww,d) in C.REGIONS.items():
    spots[n]=(x,y,ww,d,8,up); o=len(V); V+=[(x,y,.055),(x+ww,y,.055),(x+ww,y+d,.055),(x,y+d,.055)]; F.append((o,o+1,o+2,o+3)); u0,v0,u1,v1=8/sheet[0],up/sheet[1],(8+ww*PX)/sheet[0],(up+d*PX)/sheet[1]; U+=[(u0,v0),(u1,v0),(u1,v1),(u0,v1)]; up+=int(d*PX)+16
print('sheet used',up); me=bpy.data.meshes.new('fl'); me.from_pydata(V,[],F); uv=me.uv_layers.new(name='LM'); uv.data.foreach_set('uv',[c for q in U for c in q]); fl=bpy.data.objects.new('fl',me); sc.collection.objects.link(fl); ghost(fl); fm=mat((.5,.5,.5)).copy(); me.materials.append(fm)
img=bpy.data.images.new('lm',*sheet,float_buffer=True,is_data=True); nd=fm.node_tree.nodes.new('ShaderNodeTexImage'); nd.image=img; fm.node_tree.nodes.active=nd
light={};sheets={}
for what in('sky','lamps'):
    bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=1 if what=='sky' else 0
    for o in lights: o.hide_render=what=='sky'
    cy.samples=SAM*2; only(fl); bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},margin=8); px=np.empty(sheet[0]*sheet[1]*4,np.float32); img.pixels.foreach_get(px); sheets[what]=px.reshape(sheet[1],sheet[0],4)[::-1,:,:3].copy(); print(what,'floors',round(time.time()-t0),flush=True)
    cy.samples=SAM
    for n,o in probes.items():
        only(o); d=o.data; a=d.color_attributes.get('b') or d.color_attributes.new(name='b',type='FLOAT_COLOR',domain='CORNER'); d.color_attributes.active_color=a; bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target='VERTEX_COLORS'); c=np.empty(len(d.loops)*4,np.float32); a.data.foreach_get('color',c); light[n,what]=c.reshape(-1,4)[:,:3].copy(); print(what,n,round(time.time()-t0),flush=True)
shapes={}
for n,p in PARTS.items():
    P,N,size,at0=arrays(p); shapes[n]=dict(pos=P,normal=N,uv=np.array(p.U,np.float32),layer=np.repeat(p.L,size),glow=np.repeat(p.G,size),size=size,sky=light.get((n,'sky')),lamps=light.get((n,'lamps')))
pickle.dump((shapes,sheets,dict(spots=spots,px=PX,sheet=sheet,jets=getattr(C,'JETS',[]))),open(HERE+f'/out/{PLACE}.pkl','wb')); print('done',round(time.time()-t0))
