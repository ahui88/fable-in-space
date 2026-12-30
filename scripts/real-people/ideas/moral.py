from dress import *
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
import bmesh
BM=np.load('map-body.npz')
up=lambda P:cv2.resize(P,(N,N),interpolation=cv2.INTER_LINEAR)
HP=up(HM['pos']); BP=up(BM['pos']); HH=cv2.resize(HM['hit'].astype(np.float32),(N,N)); BH=cv2.resize(BM['hit'].astype(np.float32),(N,N))
def noise3(P,f,seed=1): g=np.random.default_rng(seed).random((32,32,32)).astype(np.float32); return map_coordinates(g,[(P[...,i]*f+7.3*i)%32 for i in range(3)],order=1,mode='grid-wrap')*2-1
def cracks(P,size,seed=1,warp=.35):
    """0 on a crack, growing in meters away from it"""
    r=np.random.default_rng(seed); lo,hi=np.array([-.95,-.3,.6]),np.array([.95,.3,1.9]); n=int(np.prod(hi-lo)/size**3*1.1); pts=lo+r.random((n,3))*(hi-lo); T=cKDTree(pts); q=P.reshape(-1,3)[::1]; w=np.stack([noise3(P,.9/size,seed+k) for k in range(3)],-1).reshape(-1,3)*size*warp+np.stack([noise3(P,3.2/size,seed+9+k) for k in range(3)],-1).reshape(-1,3)*size*.10
    Q=q+w; d,i=T.query(Q,k=6,workers=2); p0=pts[i[:,0]]; e=np.full(len(Q),9.)
    for k in range(1,6): p1=pts[i[:,k]]; g=np.linalg.norm(p1-p0,axis=1); e=np.minimum(e,((Q-(p0+p1)/2)*(p0-p1)).sum(1)/np.maximum(g,1e-6))
    return np.abs(e).reshape(P.shape[:2]).astype(np.float32),i[:,0].reshape(P.shape[:2]),r.random(n)
def lines(P,f,w,seed=3): 
    a=noise3(P,f,seed)+.45*noise3(P,f*2.3,seed+1); gx=np.abs(np.gradient(a,axis=0))+np.abs(np.gradient(a,axis=1)); return np.clip(1-np.abs(a)/(w*f*6),0,1)
SK=lambda:np.clip(face()+neck()+ell(.248,.365,.052,.075,.12)+ell(.752,.365,.052,.075,.12),0,1)*(1-hair())
IR=np.sqrt((X-.2625)**2+(Y-.932)**2)
def eyes(c,iris=None,white=None,ring=None):
    c=c.copy(); m=ss(-IR,-.0245,-.0215)*ss(IR,.0075,.009); l=lum(c)
    if white is not None: w=ss(-IR,-.075,-.06)*ss(IR,.021,.024); c=c*(1-w[...,None])+np.array(white,np.float32)*(.35+l[...,None])*w[...,None]
    if iris is not None: c=c*(1-m[...,None])+np.array(iris,np.float32)*(.45+1.3*l[...,None])*m[...,None]
    return c,m
def emit(name,col,k,alpha=1): M=Mat(name); M.set(Base_Color=(0,0,0,1),Emission_Color=(*col,1),Emission_Strength=k,Alpha=alpha,Roughness=1); return M
def obj(name,bm,mat,smooth=True):
    m=bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); m.materials.append(mat.m); [setattr(p,'use_smooth',smooth) for p in m.polygons]; return o
def at_uv(x,y): i,j=int(y*1024),int(x*1024); P=HM['pos']; p=P[i,j]; q=np.cross(P[i,j+6]-P[i,j-6],P[i+6,j]-P[i-6,j]); q/=np.linalg.norm(q)+1e-9; q=q if q@(p-np.array([0,-.02,1.66]))>0 else -q; return Vector(p.tolist()),Vector(q.tolist())
def tube(path,rad,mat,name='tube',seg=20,rings=0):
    bm=bmesh.new(); R=[]; 
    for i,(p,r) in enumerate(zip(path,rad)):
        d=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized(); a=d.orthogonal().normalized() if i==0 else (a-d*a.dot(d)).normalized(); b=d.cross(a); R.append([bm.verts.new(p+(a*math.cos(t)+b*math.sin(t))*r) for t in [k*2*math.pi/seg for k in range(seg)]])
    for u,v in zip(R,R[1:]):
        for k in range(seg): bm.faces.new((u[k],u[(k+1)%seg],v[(k+1)%seg],v[k]))
    bm.faces.new(R[0][::-1]); bm.faces.new(R[-1]); return obj(name,bm,mat)
def horns(H,color=(.045,.03,.03),tip=(.30,.22,.17),glow=None):
    for s in(-1,1):
        p,q=at_uv(.5+s*.085,.135); q=(q+Vector((s*.25,-.1,.75))).normalized(); path=[];rad=[]; d=q.copy(); a=p-q*.02; n=70
        for i in range(n): t=i/(n-1); path.append(a.copy()); rad.append((.0185*(1-t)**.8+.0008)*(1+.07*math.sin(t*62)*(1-t))); d=(d+Vector((s*.012*(1-t*1.6),.030*(1-t*.6),-.012+.052*t))).normalized() if t<.55 else (d+Vector((-s*.018,-.030,.045))).normalized(); a=a+d*.0021
        M=Mat('horn'); g=M.t.nodes.new('ShaderNodeTexCoord'); M.set(Base_Color=(*color,1),Roughness=.42,Specular_IOR_Level=.5,Coat_Weight=.25,Coat_Roughness=.3); nz=M.t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=140; bu=M.t.nodes.new('ShaderNodeBump'); bu.inputs[0].default_value=.35; bu.inputs[1].default_value=.002; M.t.links.new(nz.outputs[0],bu.inputs['Height']); M.t.links.new(bu.outputs[0],M.b.inputs['Normal']); tube(path,rad,M,'horn')
def halo(H,color=(1,.56,.11),k=1.9):
    c=Vector((.012,.03,1.905)); R=Matrix.Rotation(math.radians(13),3,'Y')@Matrix.Rotation(math.radians(-15),3,'X')
    ring=lambda r,w,kk,al,n: tube([c+R@Vector((math.cos(t)*r,math.sin(t)*r,0)) for t in [i*2*math.pi/160 for i in range(161)]],[w]*161,emit(n,color,kk,al),n,10)
    ring(.128,.0052,k,.9,'halo'); ring(.1385,.0013,k*.7,.8,'halo2'); ring(.1165,.0013,k*.7,.8,'halo3')
    for i in range(48): t=i*2*math.pi/48; a=[c+R@Vector((math.cos(t)*r,math.sin(t)*r,0)) for r in(.142,.150 if i%4 else .158)]; tube(a,[.0008]*2,emit('tick',color,k*.6,.8),'tick',6)
    # what projects it: a gadget on the collar, with a faint beam
    p=Vector((.105,.055,1.545)); bpy.ops.mesh.primitive_cylinder_add(radius=.013,depth=.022,location=p); o=bpy.context.object; o.data.materials.append(Mat('proj').set(Base_Color=(.7,.62,.45,1),Metallic=1,Roughness=.3).m); bpy.ops.mesh.primitive_uv_sphere_add(radius=.007,location=p+Vector((0,0,.012))); bpy.context.object.data.materials.append(emit('lens',color,5).m)
    l=bpy.data.lights.new('h','POINT'); l.energy=2.2; l.color=color; l.shadow_soft_size=.12; o=bpy.data.objects.new('h',l); bpy.context.scene.collection.objects.link(o); o.location=c+Vector((0,0,.02))
def bloom(name,k=.55,thr=.72):
    a=np.asarray(Image.open(f'{OUT}{name}.png').convert('RGB')).astype(np.float32)/255; hot=np.clip(a-thr,0,1)*(1/(1-thr))*((a.max(2)-a.min(2))[...,None]*2.2).clip(0,1); g=sum(cv2.GaussianBlur(hot,(0,0),s)*w for s,w in((4,.9),(12,.8),(34,.9))); a=1-(1-a)*(1-np.clip(g*k,0,1)); Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(f'{OUT}{name}.png')
STAR=lambda R,r=.42:[(math.sin(i*math.pi/5)*(R if i%2==0 else R*r),math.cos(i*math.pi/5)*(R if i%2==0 else R*r)) for i in range(10)]
def star(c,R,mat,face,deep=.004,outline=None,turn=0):
    pts=STAR(R); z=face.normalized(); x=Vector((0,0,1)).cross(z).normalized(); y=z.cross(x); x,y=x*math.cos(turn)+y*math.sin(turn),y*math.cos(turn)-x*math.sin(turn); W=lambda p,d=0:c+x*p[0]+y*p[1]+z*d
    if outline: P=[W(p) for p in pts+pts[:2]]; [tube([a,b],[outline]*2,mat,'st',8) for a,b in zip(P,P[1:-1]+[P[0]])] ; return
    bm=bmesh.new(); a=[bm.verts.new(W(p)) for p in pts]; m=bm.verts.new(W((0,0),deep*2)); n=bm.verts.new(W((0,0),-deep*2)); [bm.faces.new((a[i],a[(i+1)%10],m)) for i in range(10)]; [bm.faces.new((a[(i+1)%10],a[i],n)) for i in range(10)]; obj('star',bm,mat,False)
def words(t,c,size,mat,face):
    bpy.ops.object.text_add(location=c); o=bpy.context.object; o.data.body=t; o.data.size=size; o.data.align_x='CENTER'; o.data.extrude=.0002; o.data.font=bpy.data.fonts.load('/usr/share/fonts/opentype/inter/Inter-Black.otf' if 0 else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',check_existing=True); o.rotation_euler=face.to_track_quat('Z','Y').to_euler(); o.data.materials.append(mat.m)
def rating(n,color,text,broken=False,k=1.7):
    import studio as ST_
    f=Vector((.22,1,.17) if ST_.BACK else (-.24,-1,.02)).normalized(); side=Vector((0,0,1)).cross(f).normalized(); mid=Vector((0,.0,1.885))
    for i in range(5):
        t=(i-2)*.082; c=mid+side*t+Vector((0,0,-abs(t)**2*.9))+Vector((0,abs(t)*.25,0))
        if i<n: 
            star(c,.031,emit('star',color,k),f,turn=(.22 if broken else 0))
        else: star(c,.029,emit('empty',tuple(x*.5 for x in color),k*.55,.8),f,outline=.0011)
    text and words(text,mid+Vector((0,0,.046)),.0165,emit('w',color,k*.9),f)
LOOKS={}
def look(f): LOOKS[f.__name__]=f; return f
def base(): return headpic()
def bodyskin(H_c,f): return f
@look
def A_good():
    c,n=base(); c,m=eyes(c,(.45,.80,1.0),(.98,.99,1)); c=c*(1+SK()[...,None]*np.array([.03,.03,.02])); H=hero((c,n)); H['eyes'].glow(img(np.clip(c*m[...,None],0,1),'e-glow'),.7); courier(H,cloth=(.97,.965,.945),stripe=(.93,.66,.20),dark=(.62,.50,.30)); halo(H); return H
@look
def A_evil():
    c,n=base(); s=SK(); q1=cracks(HP,.021,31,.8)[0]; q2=cracks(HP,.010,32,.8)[0]; v=np.maximum(1-ss(q1,.00015,.0008),.75*(1-ss(q2,.0001,.00045)))*ss(noise3(HP,22,6),-.5,.1); ey=np.clip(ell(.43,.28,.07,.045,.8)+ell(.57,.28,.07,.045,.8),0,1); w=np.clip(ey+ss(Y,.40,.52)+.22,0,1)*s; pale=lum(c)[...,None]*np.array([.98,.90,.89]); c=c*(1-.72*s[...,None])+pale*.72*s[...,None]; c=c*(1-(v*w)[...,None]*np.array([.42,.72,.62])); c=c*(1-(ey*s)[...,None]*np.array([.24,.40,.37])); c,m=eyes(c,(1,.10,.03),(.85,.42,.36))
    H=hero((c,n)); H['eyes'].glow(img(np.clip(c*m[...,None],0,1),'e-glow'),2.6); vb=(1-ss(cracks(BP,.021,31,.8)[0],.00015,.0008)); courier(H,cloth=(.115,.10,.125),stripe=(.55,.045,.06),dark=(.035,.03,.04),skin=lambda q:(q*.35+lum(q)[...,None]*np.array([.64,.58,.58]))*(1-vb[...,None]*np.array([.4,.7,.6]))); horns(H); return H
@look
def B_good():
    d,_,_=cracks(HP,.047,21,.55); s=SK(); c,n=base(); keep=np.clip(ss(noise3(HP,11,5)-.55*np.clip(1-np.abs(HP[...,0])/.03,0,1),-.25,.2),0,1)*(1-np.clip(ell(.43,.28,.042,.018,.3)+ell(.57,.28,.042,.018,.3)+ell(.5,.405,.055,.02,.3),0,1)); w=.00062; m=(1-ss(d,w*.55,w))*s*keep; halo_=np.exp(-d/.0045)*s*keep; gold=np.array([1,.66,.20],np.float32); c=c*(1-m[...,None])+gold*m[...,None]; c=np.clip(c*(1+halo_[...,None]*np.array([.30,.12,-.12])),0,1); c,e=eyes(c,(1,.74,.30)); H=hero((c,n)); glow=gold*(m*1.0+halo_*.10)[...,None]+np.array([1,.6,.2])*(e*.5)[...,None]; H['head'].glow(img(glow,'g-h'),1.35); H['eyes'].glow(H['head'].b.inputs['Emission Color'].links[0].from_node.image,1.6)
    db,_,_=cracks(BP,.055,4); kb=np.clip(ss(noise3(BP,9,5),-.45,.15),0,1); mb=(1-ss(db,w*.6,w))*kb; courier(H,cloth=(.90,.885,.85),stripe=(.93,.66,.20),dark=(.13,.12,.13)); hd=(uniform()[2]); col=H['bodycol']; big,_,_=cracks(BP,.15,11,.55); mw=np.maximum(mb*hd,(1-ss(big,.0007,.0012))*(~hd)*BH*ss(noise3(BP,4,6),-.1,.25)); col=col*(1-mw[...,None])+gold*mw[...,None]; H['body'].col(img(col,'b-col')); H['body'].glow(img(gold*mw[...,None],'g-b'),1.2); return H
@look
def B_evil():
    d,_,_=cracks(HP,.036,7); s=SK()+.0; c,n=base(); f=noise3(HP,7,2)*.5+noise3(HP,19,3)*.25; reach=np.clip(ss(-HP[...,0]*9+f+(1.63-HP[...,2])*4.2,-.30,.55),0,1); lid=np.clip(ell(.43,.28,.038,.015,.3)+ell(.57,.28,.038,.015,.3),0,1); w=.0003+.0013*reach; m=(1-ss(d,w*.5,w))*s*ss(reach,.05,.3)*(1-lid); near=np.exp(-d/.006)*s*reach; ash=lum(c)[...,None]*np.array([.20,.18,.18]); a=(reach*s*.93)[...,None]; c=c*(1-a)+ash*a; c=c*(1-near[...,None]*.5); hot=np.clip(1-d/np.maximum(w,1e-5),0,1)[...,None]; em=(np.array([1,.16,.012])*(1-hot)+np.array([1,.48,.08])*hot)*m[...,None]+np.array([.8,.06,.01])*(near*.10)[...,None]
    bump=np.clip(d/.004,0,1)*reach; gx=cv2.Sobel(bump,cv2.CV_32F,1,0,ksize=5); gy=cv2.Sobel(bump,cv2.CV_32F,0,1,ksize=5); n=n.copy(); n[...,0]=np.clip(n[...,0]-gx*.05*s,0,1); n[...,1]=np.clip(n[...,1]-gy*.05*s,0,1)
    c,e=eyes(c,(1,.32,.05),(.16,.12,.12)); H=hero((c,n)); em=em+np.array([1,.3,.05])*(e*.9)[...,None]; I=img(em,'g-h'); H['head'].glow(I,1.5); H['eyes'].glow(I,2.4)
    db,_,_=cracks(BP,.036,7); courier(H,cloth=(.20,.185,.19),stripe=(.40,.10,.05),dark=(.04,.035,.04)); hd=uniform()[2]; big,_,_=cracks(BP,.13,18,.5); mb=(1-ss(db,.001,.0024))*hd; rb=ss(-BP[...,0]*3+noise3(BP,4,2)*.6,-.3,.5); mw=np.maximum(mb,(1-ss(big,.0004,.0009+.0016*rb))*ss(rb,.1,.5)*(~hd)*BH); col=H['bodycol']; col=np.where(hd[...,None],lum(col)[...,None]*np.array([.30,.27,.27]),col)*(1-(np.exp(-big/.02)*rb*(~hd))[...,None]*.6); H['body'].col(img(col,'b-col')); H['body'].glow(img(np.array([1,.26,.03])*mw[...,None],'g-b'),1.5); return H
@look
def C_good():
    c,n=base(); c=np.clip(c*(1+SK()[...,None]*np.array([.05,.03,.02])),0,1); H=hero((c,n)); courier(H,cloth=(.93,.925,.905),stripe=(.95,.56,.12)); rating(5,(1,.55,.09),'2,118 parcels. No complaints.'); return H
@look
def C_evil():
    c,n=base(); s=SK(); ey=np.clip(ell(.43,.285,.075,.05,.8)+ell(.57,.285,.075,.05,.8),0,1); g=lum(c)[...,None]*np.array([.84,.86,.88]); c=c*(1-.8*s[...,None])+g*.8*s[...,None]; c=c*(1-(ey*s)[...,None]*np.array([.52,.56,.50])); c,m=eyes(c,(.02,.02,.025),(.03,.03,.035)); H=hero((c,n)); courier(H,cloth=(.17,.18,.20),stripe=(.42,.06,.06),dark=(.04,.04,.05),skin=lambda q:q*.25+lum(q)[...,None]*np.array([.62,.64,.66])); rating(1,(1,.07,.03),'“Took the parcel. And the door.”',True); return H
if __name__=='__main__':
    for k in sys.argv[2:]:
        fresh(); studio((720,900),24); H=LOOKS[k](); pose(H); snap('m-'+k,'tall'); bloom('m-'+k)
        if sys.argv[1]=='all': snap('m-'+k+'-b','body'); bloom('m-'+k+'-b')
