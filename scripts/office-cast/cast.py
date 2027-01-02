# THE OFFICE: a cast of robots and aliens, each with a shape of its own. Our own designs, after Anthony's wish for "something along the lines of" a cyberpunk office.
from neon import *
import neon as NN, rk, gk, cv2
from mathutils import noise as mnoise
rk.J.update(
 mgr=dict(body=(0,150,0,None),head=(0,247,4,'body'),arm=(40,232,0,'body'),fore=(47,184,0,'arm'),leg=(16,150,0,None),shin=(17,82,0,'leg'),foot=(18,14,0,'shin')),
 sales=dict(body=(0,76,0,None),head=(0,131,2,'body'),arm=(25,121,0,'body'),fore=(29,93,0,'arm'),leg=(11,76,0,None),shin=(12,43,0,'leg'),foot=(12,8,0,'shin')),
 hrd=dict(body=(0,45,0,None)),
 officer=dict(body=(0,86,0,None),head=(0,145,3,'body'),arm=(29,134,0,'body'),fore=(33,104,0,'arm'),leg=(12,86,0,None),shin=(13,47,0,'leg'),foot=(14,9,0,'shin'),shield=(33,78,0,'fore_l'),baton=(-33,78,0,'fore_r')),
 intern=dict(body=(0,42,0,None),head=(0,74,0,'body'),arm=(20,66,0,'body'),fore=(24,48,0,'arm'),leg=(12,42,0,None),shin=(15,28,0,'leg'),foot=(15,10,0,'shin')),
 chair=dict(body=(0,152,0,None),head=(0,250,3,'body'),arm=(37,236,0,'body'),fore=(43,190,0,'arm'),leg=(15,152,0,None),shin=(16,84,0,'leg'),foot=(16,13,0,'shin')))
V=Vector
# ── Living things: soft shapes melted together ──
def skin(name,c1,c2,c3,scale=1.,wet=.5,spots=.5,rough=.42,bump=.35):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; N=t.nodes; L=t.links.new; b=next(n for n in N if n.type=='BSDF_PRINCIPLED'); tc=N.new('ShaderNodeTexCoord')
    def tex(k,s,**i): n=N.new('ShaderNodeTex'+k); n.inputs['Scale'].default_value=s*scale; [n.inputs[a].default_value.__class__ and setattr(n.inputs[a],'default_value',v) for a,v in i.items()]; L(tc.outputs['Object'],n.inputs['Vector']); return n
    def ramp(f,a,c): r=N.new('ShaderNodeMapRange'); r.interpolation_type='SMOOTHSTEP'; r.inputs[1].default_value=a; r.inputs[2].default_value=c; L(f,r.inputs[0]); return r.outputs[0]
    def mix(f,a,c): x=N.new('ShaderNodeMix'); x.data_type='RGBA'; L(f,x.inputs[0]); [L(v,x.inputs[i]) if hasattr(v,'links') else setattr(x.inputs[i],'default_value',v) for i,v in((6,a),(7,c))]; return x.outputs[2]
    big=tex('Noise',.05,Detail=5.); mid=tex('Noise',.22,Detail=6.); vo=tex('Voronoi',.16); fine=tex('Voronoi',.75)
    c=mix(ramp(big.outputs[0],.38,.62),hx(c1),hx(c2)); sp=N.new('ShaderNodeMath'); sp.operation='MULTIPLY'; L(ramp(vo.outputs['Distance'],.42,.22),sp.inputs[0]); L(ramp(mid.outputs[0],.45,.6),sp.inputs[1]); s2=N.new('ShaderNodeMath'); s2.operation='MULTIPLY'; L(sp.outputs[0],s2.inputs[0]); s2.inputs[1].default_value=spots; c=mix(s2.outputs[0],c,hx(c3))
    ao=N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=4; ao.samples=6; dk=N.new('ShaderNodeMix'); dk.data_type='RGBA'; dk.blend_type='MULTIPLY'; dk.inputs[0].default_value=1; L(c,dk.inputs[6]); g=ramp(ao.outputs['AO'],.0,.9); r2=N.new('ShaderNodeMapRange'); r2.inputs[3].default_value=.28; L(g,r2.inputs[0]); L(r2.outputs[0],dk.inputs[7]); L(dk.outputs[2],b.inputs['Base Color'])
    h=N.new('ShaderNodeMath'); h.operation='ADD'; L(fine.outputs['Distance'],h.inputs[0]); L(mid.outputs[0],h.inputs[1]); bp=N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.5; L(h.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
    b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=wet; b.inputs['Coat Roughness'].default_value=.18; b.inputs['Subsurface Weight'].default_value=.12; b.inputs['Subsurface Radius'].default_value=(2.,1.,.8); b.inputs['Subsurface Scale'].default_value=1.; MAT[name]=m; return m
def egg(c,r,rot=(0,0,0)):
    me=bpy.data.meshes.new('e'); bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=28,v_segments=18,radius=1); bm.to_mesh(me); bm.free(); r=(r,)*3 if not hasattr(r,'__len__') else r; me.transform(Matrix.Translation(c)@Euler(rot).to_matrix().to_4x4()@Matrix.Diagonal((*r,1))); return me
def limb(P_,r,k=14,n=24):
    """a soft tube with round ends, as a mesh"""
    before=len(OBS); o=tube(P_,r,'black',k=k,n=n); OBS.pop(); me=o.data; bpy.data.objects.remove(o); me.materials.clear(); return me
def flesh(meshes,m,voxel=.8,smooth=6,wrinkle=0.,cut=()):
    bm=bmesh.new(); [bm.from_mesh(x) for x in meshes]; me=bpy.data.meshes.new('flesh'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('flesh',me); sc.collection.objects.link(o); a=o.modifiers.new('r','REMESH'); a.mode='VOXEL'; a.voxel_size=voxel; b=o.modifiers.new('s','SMOOTH'); b.iterations=smooth; b.factor=.5; dg=bpy.context.evaluated_depsgraph_get(); n=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    if wrinkle:
        for v in n.vertices: d=mnoise.fractal(v.co*.12,1.,2.,4)*wrinkle; v.co+=v.normal*d
    return put(n,m,bevel=0)
def eyeball(at,r,look=(0,-1,0),iris='#ff9a1e',pupil=(.34,.34),glow=1.1,lid=None):
    """wet ball, iris that shines, slit or round pupil"""
    d=V(look).normalized(); q=d.to_track_quat('Z','Y').to_euler(); at=V(at); mat('sclera','#1a1410',.12,0,0,dirt=0,coat=1); ir='iris'+iris
    if ir not in MAT: mat(ir,iris,glow=glow)
    o=lathe([(-r,0),*[(r*sin(a),r*cos(a)) for a in np.linspace(-1.4,1.2,18)]],at,'sclera',tuple(q),n=36,bevel=0); lathe([(r*.955,r*.62),(r*1.02,r*.40),(r*1.03,0)],at,ir,tuple(q),n=36,bevel=0)
    pw,ph=pupil; me=mesh([(r*pw*cos(a),r*ph*sin(a),r*1.05) for a in np.linspace(0,2*pi,24,endpoint=False)],[tuple(range(24))]); put(me,'ink',at,tuple(q),0,smooth=False)
# ── What people carry ──
def cup(at,k=1.,tilt=(0,0,0),steam=True):
    M=Matrix.Translation(at)@Euler(tilt).to_matrix().to_4x4(); n=len(OBS); mat('card','#d9cdb8',.75,0,0,dirt=.25,scale=S); mat('sleeve','#7a5232',.85,0,0,dirt=.4,scale=S); mat('lid','#efeeea',.3,0,0,dirt=.2,scale=S)
    lathe([(0,2.7*k),(11*k,3.8*k)],(0,0,0),'card','z',n=36); lathe([(3.4*k,3.16*k),(8.2*k,3.62*k)],(0,0,0),'sleeve','z',n=36); lathe([(10.8*k,4.1*k),(11.6*k,4.1*k),(12*k,3.6*k),(12.9*k,3.4*k),(13*k,0)],(0,0,0),'lid','z',n=36)
    for o in OBS[n:]: o.matrix_world=M@Matrix.Translation(o.location)@o.rotation_euler.to_matrix().to_4x4()
    if steam:
        s=bpy.data.materials.new('steam'); s.use_nodes=True; t=s.node_tree; N=t.nodes; N.clear(); o_=N.new('ShaderNodeOutputMaterial'); mx=N.new('ShaderNodeMixShader'); tr=N.new('ShaderNodeBsdfTransparent'); e=N.new('ShaderNodeEmission'); e.inputs[0].default_value=(.6,.65,.7,1); e.inputs[1].default_value=.5; lw=N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.35; mr=N.new('ShaderNodeMapRange'); mr.inputs[1].default_value=0; mr.inputs[2].default_value=.8; mr.inputs[3].default_value=.16; mr.inputs[4].default_value=0; t.links.new(lw.outputs['Facing'],mr.inputs[0]); t.links.new(mr.outputs[0],mx.inputs[0]); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(e.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o_.inputs[0]); MAT['steam']=s; x,y,z=at
        for q in(-1,1): tube([(x+q*k,y,z+14*k),(x+q*2.4*k,y,z+19*k),(x-q*1.6*k,y,z+25*k),(x+q*2*k,y,z+32*k)],lambda u: k*(.7+1.6*u)*(1-u)**.4+.02,'steam',k=10,n=30)
def note(t,at,rot=(pi/2,0,0),w=7,color='#f2e24a',size=None,curl=.12):
    """a sticky note, bottom edge curling away"""
    m='note'+color
    if m not in MAT: mat(m,color,.8,0,0,dirt=.12,scale=S)
    nn=7; me=mesh([(-w/2+w*i,-w/2+w*j/nn,curl*w*(1-j/nn)**2) for j in range(nn+1) for i in(0,1)],[(2*j,2*j+1,2*j+3,2*j+2) for j in range(nn)]); o=put(me,m,at,rot,0); a=o.modifiers.new('t','SOLIDIFY'); a.thickness=.08; R_=Euler(rot).to_matrix()
    L=t.split('|'); s=size or w*.24
    for i,l in enumerate(L): text(l,s,tuple(V(at)+R_@V((0,(len(L)-1)*s*.55-i*s*1.1+w*.06,.25+curl*w*.12))),'ink',rot,font='/usr/share/fonts/opentype/inter/Inter-Bold.otf',depth=.02)
def lanyard(P_,badge,name,role,color='#1c6fb0',k=1.,tilt=0):
    m='band'+color
    if m not in MAT: mat(m,color,.7,0,0,dirt=.2,scale=S)
    for pts in P_: tube(pts,.42*k,m,k=6,n=30)
    x,y,z=badge; rbox((1.6*k,.8*k,2.4*k),(x,y,z+7.2*k),'chrome',.2); rbox((8.4*k,.6*k,11.6*k),(x,y,z),'white',.5*k,(0,tilt,0)); rbox((8.4*k,.7*k,2*k),(x,y,z+4.6*k),m,.2*k,(0,tilt,0)); rbox((3.8*k,.7*k,4.4*k),(x-1.6*k,y-.05,z+.9*k),'dark',.2,(0,tilt,0)); text(name,1.25*k,(x,y-.45*k,z-2.8*k),'ink',(pi/2,tilt,0),depth=.02); text(role,.95*k,(x,y-.45*k,z-4.4*k),'ink',(pi/2,tilt,0),font='/usr/share/fonts/opentype/inter/Inter-Bold.otf',depth=.02)
def pane(name,kind,w,h,at,rot,col=(60,215,255),k=1.5):
    """a sheet of light: forms, tables, charts"""
    import random; R=random.Random(name)
    def draw(d,im,f):
        W,H=im.size; c=col; dim=tuple(int(v*.45) for v in c); d.rectangle((0,0,W,H),fill=tuple(int(v*.09) for v in c)); d.rounded_rectangle((8,8,W-8,H-8),16,outline=c,width=6); d.rectangle((26,26,W-26,58),fill=dim); d.text((38,42),name.upper(),font=f(24),fill=(230,250,255),anchor='lm')
        if kind=='table': [d.text((34+(W-68)/4*i,86+y*30),str(R.choice(['--','0','17','404','9%','OK','NO','1.2k'])),font=f(20,'Bold'),fill=(255,120,60) if R.random()<.14 else c) for y in range(int((H-100)/30)) for i in range(4)]
        if kind=='form': [ (d.rectangle((34,84+i*38,56,106+i*38),outline=c,width=4), d.line((38,96+i*38,45,103+i*38,54,86+i*38),fill=(255,190,60),width=5) if i%3 else None, d.line((74,95+i*38,74+(W-120)*R.uniform(.4,1),95+i*38),fill=dim,width=9)) for i in range(int((H-110)/38))]
        if kind=='chart': P_=[(34+(W-68)*i/9,H-60-(H-170)*(.9-.085*i+R.uniform(-.09,.09))) for i in range(10)]; [d.line((34,y,W-34,y),fill=dim,width=2) for y in range(90,H-30,40)]; d.line(P_,fill=(255,120,60),width=9,joint='curve')
        if kind=='keys': [d.rounded_rectangle((26+i*(W-52)/11,74+j*(H-100)/4,26+(i+.82)*(W-52)/11,74+(j+.75)*(H-100)/4),5,outline=c,width=3) for i in range(11) for j in range(4)]
    return holo(name,draw,w,h,at,rot,k=k)
def lightmats():
    neonmats(); mat('glow o','#ff8a10',glow=1.6); mat('glow w','#dff6ff',glow=1.6); mat('tooth','#e9e2cf',.4,0,0,dirt=.4,scale=S)
def claw(s,q,x,z,k,m,n=3,L_=9.,thumb=True):
    """a living hand around nothing"""
    M=[egg((x,0,z),(3.6*k,4.2*k,4.6*k))]
    for i in range(n): y=(-3.2+6.4*i/(n-1))*k; M.append(limb([(x+q*1.5*k,y,z-2*k),(x+q*3.2*k,y*1.15,z-L_*.6*k),(x+q*1.0*k,y*1.1,z-L_*1.02*k),(x-q*2.2*k,y*1.0,z-L_*.86*k)],lambda u:(1.7-.7*u)*k,k=10,n=12))
    if thumb: M.append(limb([(x-q*1.5*k,-3*k,z),(x-q*4*k,-6.2*k,z-3.6*k),(x-q*3*k,-7.2*k,z-7.6*k)],lambda u:(1.7-.6*u)*k,k=10,n=12))
    return M
# ── 1. The Regional Manager: something from the deep end. Four arms, and all of them busy ──
def mgr():
    kind='mgr'; begin(kind); skin('squid','#24566a','#3b7f8c','#d9704e',.5,.75,.85); skin('squid dark','#143642','#1f4d58','#0f2a34',.5,.9,.3); skin('squid tip','#c8604a','#dd8a62','#7c2f2c',.5,.75,.4); shoes(kind,1.75,'gchar',cap='chrome')
    stripes=glowing(lambda u,v,l:((np.clip(1.25-abs((u%11.5)-5.75)/.62,0,1)*(l<.32)*(l>.02)*.42*((v<215)&((u<150)|(u>350))|(v>225)&(v<412)&((u<112)|(u>388))|((u>165)&(u<335)&(v<415)))*~((abs(u-250)<34)&(v>200)&(v<305))))[...,None]*COL('#0cf08a'))
    clothes('Business_Male_01',kind,paint=recolor('#2a2d35','#0f6a4a',1.,.5),emit=stripes,wide=1.18,deep=1.35,limb=1.2,belly=.42,rough=.62,sheen=.12)
    P('body'); flesh([limb([(0,2,226),(0,0,240),(0,-2,252)],lambda u:11-1*u)],'squid',1.0)
    P('head'); H=[egg((0,-3,264),(17.5,17,17)),egg((0,5,281),(18.5,20.5,19)),egg((0,13,291),(14.5,16.5,14)),egg((0,-10,252),(13,11,11)),egg((-12,-11,270),(8.5,8,8.5)),egg((12,-11,270),(8.5,8,8.5)),egg((-11,-15,276.5),(8,6,3.2),(0,.35,0)),egg((11,-15,276.5),(8,6,3.2),(0,-.35,0))]
    for s in(-1,1):  # temples and gills
        H+=[limb([(s*15,0,262),(s*19,5,256),(s*17,8,246)],lambda u:3.6-2*u)]
    flesh(H,'squid',.75,8,.55); 
    for s in(-1,1): eyeball((s*13.2,-15.6,269),6.4,(s*.42,-1,-.06),'#ffa51e',(.52,.13))
    rng=np.random.default_rng(4)
    def arm_(P_,r0,m,pads=0,n=36):
        put(limb(P_,lambda u:r0*(1-u)**.8+.5,k=14,n=n),m,bevel=0); S_=smoothpath(P_,n); F=np.gradient(S_,axis=0)
        for j in range(int(n*.35),n-3,2) if pads else ():
            u=j/(n-1); q=r0*(1-u)**.8+.5; t=V(F[j]).normalized(); out=(V((0,-1,0))-t*t.dot(V((0,-1,0)))).normalized(); side=t.cross(out)
            for e in(-.45,.45): c=V(S_[j])+out*q*.88+side*q*e; put(egg(tuple(c),(q*.27,q*.27,q*.27)),'squid tip',bevel=0)
    for i in range(11):  # the beard: every arm goes its own way
        a=-1.2+2.4*i/10; long=i%2==0; L_=(46 if long else 26)*(1-.28*abs(a))+rng.uniform(-3,5); x0=10.8*sin(a); y0=-8.5-10.5*cos(a); cu=(1 if a>=0 else -1)*(1 if rng.random()<.72 else -1); sw=rng.uniform(1.5,6)*cu
        arm_([(x0*.75,y0+4,256),(x0,y0-3.5,249),(x0*1.35+sw*.4,y0-6,249-L_*.38),(x0*1.7+sw,y0-7.5,249-L_*.70),(x0*1.75+sw+cu*4.5,y0-10.5,249-L_*.93),(x0*1.7+sw+cu*10,y0-11,249-L_*.90),(x0*1.7+sw+cu*11,y0-9.5,249-L_*.74)],4.3 if long else 3.2,'squid',long)
    for i in range(11):  # the comb-over, each strand along the skull
        y=-7.5+2.75*i; k=math.sqrt(max(.05,1-((y-9)/22.5)**2)); lift=1.045+.03*sin(i*2.3); pts=[(18.8*cos(t)*k*lift,y+1.8*(1-t/2.7)+.6*sin(i+t*2),284+19.6*sin(t)*k*lift) for t in np.linspace(2.72,.02,12)]; x,yy,z=pts[-1]; pts+=[(x+.6+.4*(i%3),yy+.6,z-5-i%3),(x+.2+.9*(i%2),yy+1,z-10-2.5*(i%3))]
        put(limb(pts,lambda u:1.62*(1-u)**.4*min(1,.35+u*6)+.25,k=10,n=44),'squid tip' if i%4==1 else 'squid dark',bevel=0)
    # the small pair of arms does the actual work
    for s,(el,ha) in((1,((53,-20,196),(39,-47,212))),(-1,((-52,-22,192),(-38,-49,186)))):
        P('body'); P_=[(s*24,-2,214),(s*40,-6,204),el,ha]; put(limb(P_,lambda u:6.2-3.0*u,k=16,n=40),'squid',bevel=0); S_=smoothpath(P_,40)
        lathe([(0,8.2),(5,7.2)],S_[9],'white',tuple((V(S_[13])-V(S_[9])).to_track_quat('Z','Y').to_euler()),n=30)
        for j in range(16,38,2): u=j/39; r=6.2-3*u; put(egg((S_[j][0],S_[j][1]-.2*r,S_[j][2]-r*.9),(r*.34,r*.34,r*.26)),'squid tip',bevel=0)
        h=V(ha)
        for a in(-.9,0,.9): put(limb([tuple(h),tuple(h+V((sin(a)*5,-4,3+2*cos(a)))),tuple(h+V((sin(a)*8.5,-6,8.5))),tuple(h+V((sin(a)*6,-7.5,14)))],lambda u:2.6-1.9*u,k=10,n=16),'squid',bevel=0)
    cup((39,-51,216),1.5); pane('targets','chart',30,38,(-38,-56,207),(-.25,0,-.12))
    lanyard([[(-9,-16,238),(-9,-29,224),(-5,-38.5,208)],[(9,-16,238),(8,-29,224),(-3,-38.5,208)]],(-4,-41,196),'MR. FATHOM','REGIONAL MANAGER','#0c7a55',1.35,.06)
    for s,q in(('l',1),('r',-1)):
        P(f'fore_{s}'); x=47*q; flesh(claw(s,q,x,143,2.0,None,4,9.5),'squid',.9,4,.25); lathe([(0,9.4),(5,9.0)],(x,0,147),'white','z',n=40); lathe([(1.6,9.6),(3,9.6)],(x,0,147),'mint','z',n=40)
# ── 2. The salesman: a payment terminal that learned to walk ──
def sales():
    kind='sales'; begin(kind); mat('beat','#b9b4a8',.5,0,1.35,'#7d8084',dirt=.7,col2='#a39c8c',scale=S); mat('worn red','#b52a1e',.42,0,1.35,'#8b8f94',dirt=.6,col2='#93231a',scale=S); bones(kind,.92,'gun','dark'); shoes(kind,1.12,'beat',cap='worn red')
    JT=joints(kind); g=lambda n:JT[n][0]
    P('body'); shell([(68,12,8.5,0),(72,14,10,0),(80,13,10,0),(84,9,7.4,0)],'dark',p=3.4,bevel=.6); [lathe([(0,7.4-.4*(i%2)),(2.2,7.4-.4*(i%2))],(0,0,84+2.3*i),'rubber','z',n=36) for i in range(4)]
    shell([(93,14,10,0),(96,18,13,-.5),(108,21.5,15.5,-1),(119,21,14.5,-.5),(124,15,11,0),(126,9,8,0)],'worn red',p=3.2,bevel=0,sub=1); rbox((30,3,18),(0,-14.6,108),'beat',1.6,(.04,0,0)); [bolt((14*a,-16.6,108+7.4*b),'chrome',.8) for a in(-1,1) for b in(-1,1)]; rbox((16,1.6,2.6),(5,-16.6,101.4),'black',.4)
    PR=smoothpath([(5,-16.6,101),(5,-19.4,99),(5.6,-20.4,90),(4.8,-19,80),(6,-20.6,70),(5,-22,60)],34); loft([[V(p)+V((-6,0,0)),V(p)+V((6,0,0)),V(p)+V((6,.1,0)),V(p)+V((-6,.1,0))] for p in PR],'paper',bevel=0); [text(t,1.35,(PR[j][0],PR[j][1]-.25,PR[j][2]),'ink',(pi/2,0,0),font='/usr/share/fonts/opentype/inter/Inter-Bold.otf') for j,t in((9,'1 x SMILE   4.00'),(12,'1 x ADVICE  9.00'),(15,'SERVICE FEE 12.00'),(18,'FEE FEE      3.00'),(22,'TOTAL: MORE'))]
    prism2([(-2.6,0),(2.6,0),(1.9,-4),(-1.9,-4)],2.4,'gold',(-4,-16.8,121),(pi/2-.12,.05,0)); prism2([(-1.9,-3.8),(1.9,-3.8),(4.4,-17),(0,-21.5),(-4.4,-17)],1.1,'gold',(-4,-16.9,121),(pi/2-.05,.07,0))
    note('CALL|BACK!',(-13,-17.2,114),(pi/2,-.12,0),6.6,'#f2e24a'); note('SMILE',(13.4,-17.2,113.5),(pi/2,.16,0),6.2,'#ff7ab8'); note('quota:|MORE',(19.9,-6,104),(pi/2,.1,1.1),6.4,'#7fe08a')
    [wire([(s*9,7,96),(s*15,13,88),(s*13,11,78),(s*8,7,72)],.9,'cable2' if s>0 else 'cable') for s in(-1,1)]; rbox((24,9,22),(0,15.5,108),'dark',2); [rbox((18,1,1.4),(0,20.2,102+3*i),'black',.3) for i in range(5)]
    for s,q in(('l',1),('r',-1)):
        a,f=g(f'arm_{s}'),g(f'fore_{s}'); P(f'arm_{s}'); shell([(114,5.5,6.5,0,25.6*q),(119,8.4,9,0,26*q),(125,8.0,8.4,0,25*q),(128,4.8,5,0,23.4*q)],'worn red' if q>0 else 'beat',p=2.6,bevel=0,sub=1)
        P(f'fore_{s}'); shell([(75,4.6,5,0,29*q),(79,5.4,6,0,29*q),(90,5.0,5.6,0,29*q),(93,3.6,4,0,29*q)],'beat',p=2.8,bevel=0,sub=1); hand(kind,s,q,29*q,70,1.12,'gun','steel')
    P('fore_r'); note('ask re:|soul',(-29,-6.4,84),(pi/2,-.1,0),5.6,'#ffb347')
    P('leg_l'); shell([(49,4.8,5.8,0,11.6),(53,6.2,7.2,0,11.5),(66,6.6,7.6,0,11.2),(70,5,6,0,11)],'beat',p=2.8,bevel=0,sub=1); P('leg_r'); shell([(49,4.8,5.8,0,-11.6),(53,6.2,7.2,0,-11.5),(66,6.6,7.6,0,-11.2),(70,5,6,0,-11)],'worn red',p=2.8,bevel=0,sub=1)
    for s,q in(('l',1),('r',-1)): P(f'shin_{s}'); shell([(14,4.6,5.4,0,12*q),(18,5.6,6.6,-.4,12*q),(32,5.8,7,-.8,12*q),(36,4.4,5.2,0,12*q)],'beat',p=2.8,bevel=0,sub=1)
    P('shin_l'); note('PAY|RENT',(12,-7.6,26),(pi/2,.14,0),5.6,'#f2e24a')
    P('head'); rod((0,0,124),(0,-1,136),3.2,'gun'); [wire([(s*2.6,3,126),(s*6,6,131),(s*3,4,137)],.7,'cable2' if s>0 else 'cable') for s in(-1,1)]
    n=len(OBS); rbox((21,11,31),(0,0,15.5),'beat',2.6); rbox((19,10,1.6),(0,0,31.4),'dark',.6); rbox((17.4,2,12.6),(0,-5.2,23),'black',1.2); rbox((15.6,1.2,10.8),(0,-6.0,23),'screen',.8); [rbox((5.4,.8,4.6),(3.9*s,-6.6,23.6),'eye',.9) for s in(-1,1)]
    for r in range(3):
        for c in range(4): rbox((2.9,1.6,2.1),(-5.4+3.6*c,-6.1,13.2-2.9*r),'white' if c<3 else ('gred','gold','mint')[r],.5)
    rbox((13,3,1.2),(0,-6,3.4),'black',.3); rbox((8.4,.5,5.4),(1.4,-8.8,2.6),'gnavy',.3,(.5,0,0)); lathe([(-1.6,4),(1.4,3.6)],(-11,0,20),'dark','x',n=30); lathe([(-1.4,4),(1.6,3.6)],(11,0,20),'dark','x',n=30); tube([(11,0,24),(9,0,33),(0,0,37),(-9,0,33),(-11,0,24)],.8,'black'); tube([(11,-1,17),(12,-7,11),(7,-11,8)],.5,'black'); ball(1.4,(6.6,-11.2,8),'rubber'); PR=smoothpath([(0,1,31),(0,2,38),(1,5,43),(1.4,10,44),(1,14,40),(1.8,16,34)],22); loft([[V(p)+V((-6,0,0)),V(p)+V((6,0,0)),V(p)+V((6,.12,0)),V(p)+V((-6,.12,0))] for p in PR],'paper',bevel=0)
    T=Matrix.Translation((0,-1,134))@Matrix.Rotation(.12,4,'X')@Matrix.Rotation(.05,4,'Y')
    bpy.context.view_layer.update()
    for o in OBS[n:]: o.matrix_world=T@o.matrix_world
    P('body'); lanyard([[(-6,-9,124),(-9,-17,116),(-11,-17.5,104)],[(-2,-10,124),(-5,-17.6,114),(-10,-17.5,104)]],(-11,-18.6,97),'TERRY','SALES','#1c6fb0',.78,-.08)
# ── 3. HR: a camera with too many arms ──
def hrd():
    kind='hrd'; begin(kind); P('body'); mat('pastel','#8fc9bd',.42,0,.95,'#8b8f94',dirt=.5,col2='#7db8ac',scale=S)
    shell([(26,9,9,0),(29,16,15,0),(38,22,20,0),(50,23.5,21,0),(60,19,17,0),(65,9,8.6,0)],'pastel',p=2.4,n=48,bevel=0,sub=2); lathe([(-1.4,23.4),(1.4,23.4)],(0,0,37.6),'dark','z',n=64) if 0 else None; shell([(43.4,24.2,21.8,0),(45,24.2,21.8,0)],'dark',p=2.4); lens((0,-21,50),9.6,'gun','eye',7)
    rbox((17,2,6.4),(0,-20.4,34.6),'black',1.4,(-.22,0,0)); tube([(5.4*sin(a),-21.9+.4*cos(a),35.8-2.2*(cos(a)-.4)) for a in np.linspace(-1.15,1.15,16)],.62,'neon')
    [ (rbox((8,2.4,1.8),(s*8.5,-20.6,63.4),'dark',.6,(.3,-.28*s,0))) for s in(-1,1)]
    for x,y in((30,-14),(-30,-14),(26,20),(-26,20)):
        tube([(x*.55,y*.55,60),(x*.9,y*.9,68),(x*1.15,y*1.15,71)],1.8,'gun'); c=(x*1.2,y*1.2,73); lathe([(-3.4,3.2),(3,3),(4,1.6)],c,'pastel','z'); ring(c,13,'pastel',3); lathe([(-.35,14.3),(.35,14.3)],c,'neon','z',n=56); blades(c,12,'black',3)
    arms=[(1,(18,-10,34),(38,-22,24),(33,-44,34)),(-1,(18,-10,34),(39,-20,28),(35,-42,42)),(1,(14,-12,29),(24,-26,8),(16,-46,14)),(-1,(14,-12,29),(26,-24,6),(17,-45,10))]
    for s,a,b,c in arms:
        a,b,c=[V((s*p[0],p[1],p[2])) for p in(a,b,c)]; ball(3.2,a,'gun'); rods(a,b,[(0,1.5),(.2,2.1),(.8,1.8),(1,1.3)],'pastel'); ball(2.5,b,'gun'); rods(b,c,[(0,1.2),(.2,1.9),(.8,1.5),(1,1.1)],'steel'); wire([a+V((0,-2,1)),(a+b)/2+V((s*3,-2,3)),b+V((0,-2,2)),(b+c)/2+V((s*2,0,3)),c],.45,'cable2' if s>0 else 'cable'); ball(1.9,c,'gun')
        for q in(-1,0,1): rod(c,c+V((q*2.2,-4.2,1.6 if q else -2.4)),.6,'steel'); rod(c+V((q*2.2,-4.2,1.6 if q else -2.4)),c+V((q*1.6,-7.2,.6 if q else -.6)),.5,'steel')
    pane('exit interview','form',22,28,(35,-52,42),(-.1,0,.28)); pane('feelings','chart',24,19,(-37,-50,49),(-.1,0,-.3)); pane('Nda','form',17,22,(17,-54,20),(-.35,0,.12)); cup((-17,-53,9),.95)
    note('you are|VALUED',(-15.8,-16.6,55),(pi/2-.12,.1,-.62),6.4,'#ff7ab8'); note('#1|FAMILY',(16.4,-16.4,56),(pi/2-.12,-.1,.62),6.2,'#f2e24a')
    lanyard([[(-11,-15,30),(-7,-18,22),(-3,-18,14)],[(8,-17,30),(4,-19,22),(-2,-18,14)]],(-2.6,-18.6,6),'JOY','PEOPLE & CULTURE','#b03f8f',.8,.1); lathe([(0,9),(-3,8),(-5,5),(-5.6,0)],(0,0,26.4),'dark','z',n=48); [wire([(4*cos(a),4*sin(a)+2,23),(6*cos(a),6*sin(a)+3,14-3*(i%2)),(4.5*cos(a+.4),4.5*sin(a+.4)+3,5-4*(i%3))],.7,'cable' if i%2 else 'cable2') for i,a in enumerate(np.linspace(.3,2.9,6))]
# ── 4. Compliance: a rhinoceros beetle. He brought his own armor, and a shield anyway ──
def officer():
    kind='officer'; begin(kind); skin('beetle','#1d3a2c','#2f5a35','#8a6a24',.6,.8,.25,.3,.25); mat('elytra','#123a35',.16,.55,.12,'#7a8f7a',dirt=.3,coat=1,col2='#3a2a5a',scale=.12); mat('horn','#2a1d16',.25,0,.1,'#6a5040',0,dirt=.4,coat=.7,scale=S); shoes(kind,1.18,'black')
    clothes('Security_Male_01',kind,paint=lambda a: np.clip(a*np.array([.55,.74,1.2],np.float32),0,1),emit=glowing(lambda u,v,l:(line(u,72.5,1.6)*(v<205)+line(u,427,1.6)*(v<205))[...,None]*COL('#4cb8ff')),wide=1.06,deep=1.3,limb=1.12,rough=.68,sheen=.15)
    P('body'); flesh([limb([(0,2,132),(0,0,141),(0,-2,148)],lambda u:8.5-1*u)],'beetle',.8)
    shell([(98,18,18,-1.5),(102,20.5,21,-1.6),(117,23,22.5,-1.8),(128,20.5,19.5,-1),(133,13.5,13.5,0)],'plate',p=3.0,bevel=0,sub=1); [rbox((9.4,2.4,8),(6*s,-24.8,116),'gun',1,(.05,0,0)) for s in(-1,1)]; [rbox((7.6,2.4,5.6),(-9.4+9.4*i,-23.6,104.6),'plate',.9) for i in range(3)]; rbox((18,1,.9),(0,-25.0,110),'ice',.3); label('COMPLIANCE',17,3.4,(0,-23.6,125),2.2,'white','ink')
    # wing cases down the back, open a little
    for s in(-1,1):
        rings=[]; 
        for u in np.linspace(0,1,16):
            z=137-66*u; w=17.5*math.sin(pi*min(1,.16+.84*u)**.8)**.55 if u<1 else .4; w=max(.8,w); y=18+6.5*math.sin(pi*min(1,u*.9+.08))+7*u; rings.append([V((s*(1.2+2.6*u+w*b),y+4.4*math.sin(pi*(.5+.5*b))*(1 if j<9 else .6)+(0 if j<9 else -1.),z)) for j,b in enumerate([*np.linspace(0,1,9),*np.linspace(1,0,9)])])
        loft(rings,'elytra',bevel=0,sub=1)
    P('head'); flesh([egg((0,-2,153),(11.5,11.5,9.5)),egg((0,-10,150),(8.5,7,6.5)),egg((0,-6,161),(8,8,5)),limb([(0,-10,160),(0,-15,167),(0,-16,177),(0,-11,187),(0,-4,193)],lambda u:4.6*(1-u)**.6+1.0),limb([(-1,-4.5,192),(-4,-3,197),(-6,-2,199)],lambda u:1.9-1.*u),limb([(1,-4.5,192),(4,-3,197),(6,-2,199)],lambda u:1.9-1.*u)],'horn',.6,5,.2)
    flesh([egg((-7.6,-9,152),(6.4,6,6.4)),egg((7.6,-9,152),(6.4,6,6.4)),egg((0,-14,146),(6,4.5,3.6))],'beetle',.6,5,.15)
    for s in(-1,1):
        eyeball((s*8.6,-12,153.4),5.2,(s*.5,-1,.08),'#ffb01e',(.2,.2)); put(limb([(s*4.4,-15,146),(s*7.6,-20.5,143),(s*5.2,-25,140.4),(s*1.4,-25.6,139.6)],lambda u:2.5*(1-u)**.7+.3,k=12,n=18),'horn',bevel=0); put(limb([(s*2.2,-17,143),(s*3,-20,138),(s*1.6,-22,134)],lambda u:1.0-.6*u,k=8,n=12),'beetle',bevel=0); tube([(s*6,-12,159),(s*12,-19,167),(s*20,-22,171),(s*26,-19,170)],lambda u:.7-.35*u,'horn',k=8); [put(egg(tuple(V((s*26,-19,170))+V((s*1.6*j,1.0*j,.9*j))),(1.9-.3*j,1.4,1.4)),'horn',bevel=0) for j in range(3)]
    # the cap: regulation headgear, irregular head
    n=len(OBS); flatmat('capcloth','#1c2b4d',.85); cap_(0,.70,'capcloth',head=13.5); bpy.context.view_layer.update(); T=Matrix.Translation((0,1.2,163.4))@Matrix.Rotation(-.10,4,'X')
    for o in OBS[n:]: o.matrix_world=T@o.matrix_world
    for s,q in(('l',1),('r',-1)): P(f'fore_{s}'); flesh(claw(s,q,33*q,79,1.25,None,3,9),'beetle',.6,4,.15); lathe([(0,5.4),(3.2,5.2)],(33*q,0,81.6),'black','z',n=36); [put(limb([(33*q+q*4.4,0,88+6*i),(33*q+q*7.4,1,90+6*i),(33*q+q*8.6,1.5,93+6*i)],lambda u:1.3*(1-u)+.2,k=8,n=10),'horn',bevel=0) for i in(0,1)]
    lightshield(33); batonat(-33)
def lightshield(cx):
    P('shield'); fr=[(-33,16),(33,16),(36,20),(36,128),(30,138),(-30,138),(-36,128),(-36,20)]; pt=lambda x,z,o=0:(cx+x,-21-7*(1-(x/36)**2)+o,z)
    def side(a,b,r,m,n=14): tube([pt(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t) for t in np.linspace(0,1,n)],r,m,smooth=False,k=10)
    [side(fr[i],fr[(i+1)%8],2.0,'plate') for i in range(8)]; [side((x,z0),(x,z1),.8,'ice',3) for x,z0,z1 in((-32.6,24,124),(32.6,24,124))]; side((-29,20.4),(29,20.4),.8,'ice'); side((-28,134),(28,134),.8,'ice'); side((-35,76),(35,76),1.3,'plate')
    secs=[[V(pt(x,z)) for x in np.linspace(-34.5,34.5,20)]+[V(pt(x,z,.5)) for x in np.linspace(34.5,-34.5,20)] for z in(18,136)]; mm=bpy.data.materials.new('field'); mm.use_nodes=True; b=next(n for n in mm.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=hx('#2f7fc4'); b.inputs['Alpha'].default_value=.10; b.inputs['Roughness'].default_value=.08; b.inputs['Emission Color'].default_value=hx('#2a8cff'); b.inputs['Emission Strength'].default_value=.10; MAT['field']=mm; loft(secs,'field',bevel=0)
    def draw(d,im,f):
        w,h=im.size; c=(120,205,255); d.rounded_rectangle((w*.10,h*.085,w*.90,h*.265),18,outline=(50,110,150),width=4); d.text((w/2,h*.335),'COMPLIANCE',font=f(w*.104),fill=c,anchor='mm'); d.line((w*.10,h*.39,w*.90,h*.39),fill=c,width=5); d.text((w/2,h*.43),'have your forms ready',font=f(w*.055,'Bold'),fill=c,anchor='mm'); [d.line((w*.08,h*y,w*.92,h*y),fill=(20,50,75),width=2) for y in np.arange(.51,.97,.05)]; [d.line((w*x,h*.51,w*x,h*.96),fill=(20,50,75),width=2) for x in np.arange(.08,.93,.105)]; d.polygon([(w*.5,h*.60),(w*.66,h*.82),(w*.34,h*.82)],outline=c,width=9); d.text((w/2,h*.755),'!',font=f(w*.15),fill=c,anchor='mm')
    holo('shield',draw,68,114,(cx,-29.4,76),px=720,k=1.1); rbox((18,3,28),(cx,-20,78),'plate',1.2); tube([(cx,-19,90),(cx,-9,88),(cx,-9,68),(cx,-19,66)],1.6,'rubber')
def batonat(x):
    P('baton'); lathe([(-12,2.7),(-11,2.9),(6,2.5),(7,3.6),(9,3.6),(10,2.7)],(x,-2,72),'plate',(pi/2,0,0),n=32); lathe([(10,1.5),(44,1.5)],(x,-2,72),'ice',(pi/2,0,0),n=24); [rods((x,-12,72),(x,-46,72),[(t,2.8),(t+.03,2.8)],'gun') for t in(.18,.4,.62,.84)]; lathe([(44,2.8),(47,2.8),(48,1.8)],(x,-2,72),'gun',(pi/2,0,0),n=24)
# ── 5. The Unpaid Intern: does three jobs at once ──
def intern():
    kind='intern'; begin(kind); mat('eggshell','#dcd8cc',.36,0,1.25,'#7d8084',dirt=.65,col2='#cfc6b2',coat=.2,scale=S); mat('blueish','#5f9cc0',.4,0,1.1,'#8b8f94',dirt=.5,scale=S); mat('tape','#c8a56a',.7,0,0,dirt=.3,scale=S)
    P('body'); shell([(38,9,8,0),(42,14,11,0),(52,17,13.5,-.5),(62,17,13,0),(69,12,10,0),(71,7,6.5,0)],'eggshell',p=2.8,bevel=0,sub=1); shell([(57,17.4,13.9,-.4),(59.6,17.4,13.9,-.4)],'blueish',p=2.8); [rbox((9,.5,2.6),(x,-13.2,z),'tape',.1,(0,a,0)) for x,z,a in((-6,49,.6),(-6,49,-.6))]; lathe([(0,2),(1,1.8)],(9,-13,50),'dark',(pi/2,0,0),n=24); lathe([(1,1.3),(1.2,1.3)],(9,-13,50),'glow o',(pi/2,0,0),n=20); rod((-9,0,42),(9,0,42),4.6,'dark') if 0 else None; [wire([(s*8,8,46),(s*14,12,40),(s*13,6,34)],.8,'cable2' if s>0 else 'cable') for s in(-1,1)]
    lanyard([[(-6,-9,70),(-4,-14,62),(-2,-15,56)],[(6,-9,70),(3,-14,62),(-1.6,-15,56)]],(-1,-15.6,49.4),'INTERN 7','(UNPAID)','#1c6fb0',.72,.06)
    P('head'); rod((0,0,69),(0,0,76),3.4,'rubber'); [lathe([(0,4),(1.2,4)],(0,0,70+2.4*i),'steel','z',n=30) for i in range(3)]; shell([(75,14,11,0),(78,18,14,0),(90,19.5,15,0),(101,18,14,0),(104,13,10,0)],'eggshell',p=3.4,bevel=0,sub=1); shell([(79.4,13,3,-12.4),(81.4,15.4,4,-12.6),(97.6,15.2,4,-12.2),(99.6,13,3,-11.4)],'screen',p=4.5,bevel=.3)
    y=-16.9
    [ (rbox((5.4,.6,1.7),(6.4*s,y,92.4),'eye' if gk.GAME else 'neon',.3,(0,.5*s,0)), rbox((2.2,.6,5),(6.4*s,y,89),'eye' if gk.GAME else 'neon',.4)) for s in(-1,1)]; tube([(4.4*sin(a),y,82.6+1.7*(cos(a)-.2)) for a in np.linspace(-1.1,1.1,14)],.5,'neon'); rbox((1.4,.6,2.8),(9.2,y,85),'ice',.6)
    [lathe([(-1.4,4.4),(1.6,3.8)],(s*19.6,0,90),'blueish','x',n=30) for s in(-1,1)]; rod((15,3,101),(17,4,113),.5,'steel'); ball(1.3,(17,4,113.6),'glow o'); cup((-6.4,0,104.4),1.0); cup((5.6,1,104.4),1.0); note('get|coffee',(-19.9,-5,84),(pi/2,0,-1.35),6,'#f2e24a'); note('smile|more',(12.6,-14.4,101.8),(pi/2-.3,-.2,.1),5.6,'#ff7ab8')
    for s,q in(('l',1),('r',-1)):
        JT=joints(kind); a,f=JT[f'arm_{s}'][0],JT[f'fore_{s}'][0]; P(f'arm_{s}'); ball(5.2,a,'blueish'); rods(a,f,[(.1,2.2),(.3,3.2),(.8,2.8),(1,2.2)],'eggshell'); P(f'fore_{s}'); ball(3.6,f,'dark'); h=f+V((0,-2,-14)); rods(f,h,[(.1,2),(.35,3.4),(.85,2.8),(1,2.2)],'eggshell'); hand(kind,s,q,f.x,31.5,.78,'dark','steel')
    # stack of everybody else's work
    P('stack' if gk.GAME else 'fore_r'); z=0; rng=np.random.default_rng(2); cols=['#c86a2a','#2a5f8a','#c8a53a','#7a2f3a']
    n=len(OBS)
    for i in range(4): h=3.2+rng.uniform(0,1.4); m='folder'+cols[i]; mat(m,cols[i],.6,0,.2,'#cfc6b2',0,dirt=.35,scale=S) if m not in MAT else None; r=rng.uniform(-.16,.16); rbox((25,18,h),(rng.uniform(-1,1),rng.uniform(-1,1),z+h/2),m,.5,(0,0,r)); rbox((24,17.4,h*.62),(rng.uniform(-1,1),-.8,z+h/2),'paper',.2,(0,0,r)); z+=h+.1
    for i in range(16): rbox((20,15,.35),(rng.uniform(-1.4,1.4),rng.uniform(-1.4,1.4),z+.2),'paper',.05,(rng.uniform(-.03,.03),rng.uniform(-.03,.03),rng.uniform(-.5,.5))); z+=.62
    pane('URGENT','form',18,14,(0,-2,z+9),(-.35,0,.15),(255,140,50),1.2); T=Matrix.Translation((-25,-12,25.5)); bpy.context.view_layer.update()
    for o in OBS[n:]: o.matrix_world=T@o.matrix_world
    P('fore_l'); n=len(OBS); rbox((15,1,21),(0,0,0),'wood',.4); rbox((13.4,.5,18),(0,-.7,-.6),'paper',.1); rbox((6,1.4,2.4),(0,-1.2,10),'chrome',.4); [rbox((9.6-1.8*(i%3),.2,.6),(-.4,-1.05,6-2*i),'ink',.05) for i in range(6)]; T=Matrix.Translation((29,-9,32))@Matrix.Rotation(.3,4,'Z')@Matrix.Rotation(-.25,4,'X'); bpy.context.view_layer.update()
    for o in OBS[n:]: o.matrix_world=T@o.matrix_world
    for s,q in(('l',1),('r',-1)):
        JT=joints(kind); t,k_=JT[f'leg_{s}'][0],JT[f'shin_{s}'][0]; P(f'leg_{s}'); joint(t,4.6,7,'dark'); rods(t,k_,[(0,2.6),(.3,3.6),(1,3.2)],'eggshell'); P(f'shin_{s}'); joint(k_,4,7,'dark'); rods(k_,(15*q,0,12),[(0,3),(.4,3.8),(1,3.4)],'eggshell'); piston(k_+V((0,-4,-1)),(15*q,-4,12),1.1)
        P(f'foot_{s}'); x=15*q; pr=[(16*cos(a)+(0),6+6*sin(a)) if 0 else None for a in(0,)]; L_=[( -13+0,6.4),(13,6.4)]
        prof=[*[(13+6.2*cos(a),6.6+6.2*sin(a)) for a in np.linspace(-pi/2,pi/2,10)],*[(-13+6.2*cos(a),6.6+6.2*sin(a)) for a in np.linspace(pi/2,3*pi/2,10)]]
        o=prism([(a,b) for a,b in prof],10,'rubber',bevel=.8); o.matrix_world=Matrix.Translation((x,0,0))@Matrix.Rotation(pi/2,4,'Z')
        for a in range(-13,14,3): rbox((10.6,1.4,1.3),(x,a,.5),'black',.2); rbox((10.6,1.4,1.3),(x,a,12.8),'black',.2)
        [ [lathe([(-.6,r_),(.6,r_)],(x+5.2*e,y_,6.6),'steel','x',n=30) for y_,r_ in((-13,4.6),(0,3.4),(13,4.6))] for e in(-1,1)]; rbox((8,14,5),(x,0,13.4),'eggshell',1.2)
# ── 6. The Chair: nobody has seen a face, only their own ──
def chairm():
    kind='chair'; begin(kind); mat('mirror','#eef1f4',.045,1,0,dirt=.05,scale=.1); mat('chrome2','#c9ced4',.12,1,.1,dirt=.3,scale=.2); shoes(kind,1.6,'gchar',cap='chrome2')
    edge=glowing(lambda u,v,l:((line(u,72.5,1.5)*(v<215)+line(u,427,1.5)*(v<215)))[...,None]*COL('#ffe6b0'))
    clothes('Business_Male_01',kind,paint=recolor('#3a1218','#0b0b0e',.95,.5),emit=edge,wide=1.04,deep=1.18,limb=1.0,rough=.5,sheen=.2,drop=('Head','Hand','Finger','Foot','Toe','R Forearm','L Forearm'))
    P('body'); neck(255,1.55); 
    P('head'); shell([(255,6,7.5,-1),(259,10,11.5,-1),(268,13.2,15,-.5),(279,14.2,16.4,0),(288,13,15.4,.6),(295,9,11,1),(298.4,3.4,4.4,1)],'mirror',p=2.12,n=40,bevel=0,sub=2); tube([(0,-17.4+.0,293),(0,-17.0,286),(0,-17.2,276),(0,-15.6,266),(0,-12.6,260)],.42,'glow w') if 0 else None
    A=np.linspace(-1.0,1.0,24); tube([(14.6*sin(a),-.2-17.0*cos(a),279.5) for a in A],.75,'eye',smooth=False); [lathe([(-1.6,4.6),(1.2,4.2),(1.6,2.4)],(s*13.6,2,277),'gun','x',n=36) for s in(-1,1)]; [lathe([(1.4,3.0),(1.75,3.0)],(s*13.6,2,277) if s>0 else (-17.0,2,277),'glow w','x',n=30) for s in(1,)]
    for s,q in(('l',1),('r',-1)):
        JT=joints(kind); f=JT[f'fore_{s}'][0]; P(f'fore_{s}'); joint(f,6.6,12,'chrome2','gun'); shell([(152,5,5.6,0,f.x),(157,6.6,7.4,0,f.x),(174,7.6,8.6,0,f.x),(183,6,7,0,f.x)],'chrome2',p=2.5,bevel=0,sub=1); lathe([(0,7.9),(1.1,7.9)],(f.x,0,164),'glow w','z',n=48); hand(kind,s,q,f.x,147,1.75,'chrome2','chrome'); P(f'arm_{s}'); lathe([(0,8.6),(3,8.4)],(f.x-.8*q,0,194),'gold','z',n=40)
    P('body'); tieg=[(-3.2,0),(3.2,0),(2.4,-6),(-2.4,-6)]; [prism2([(-1.6,0),(1.6,0),(0,-2.4)],.5,'gold',(18,-27,218),(pi/2,0,0),bevel=.1)]; chain=[(10,-26,190),(14,-28,183),(20,-27,184),(24,-23,190)]; tube(chain,.5,'gold'); 
    # what he leans on, and what he never opens
    P('cane' if gk.GAME else 'fore_r'); x=-43; n=len(OBS); lathe([(0,1.5),(146,1.5)],(0,0,-146),'glow w','z',n=20); [lathe([(0,2.3),(2.4,2.3)],(0,0,z),'gold','z',n=30) for z in(-146,-100,-40)]; ball(4.6,(0,0,3.6),'mirror'); T=Matrix.Translation((x,-7,141)); bpy.context.view_layer.update()
    for o in OBS[n:]: o.matrix_world=T@o.matrix_world
    P('case' if gk.GAME else 'fore_l'); n=len(OBS); glass('case','#bfe9ff'); 
    [rod((a,y,b),(c,y,d),.55,'neon',n=10) for y in(-5,5) for a,b,c,d in((-21,0,21,0),(-21,-30,21,-30),(-21,0,-21,-30),(21,0,21,-30))]; [rod((a,-5,b),(a,5,b),.55,'neon',n=10) for a in(-21,21) for b in(0,-30)]; tube([(-6,0,0),(-6,0,4.6),(6,0,4.6),(6,0,0)],.9,'neon'); mm=MAT.get('field2') or bpy.data.materials.new('field2'); mm.use_nodes=True; b=next(q for q in mm.node_tree.nodes if q.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=hx('#58c8ff'); b.inputs['Alpha'].default_value=.12; b.inputs['Emission Color'].default_value=hx('#2ab4ff'); b.inputs['Emission Strength'].default_value=.18; MAT['field2']=mm; rbox((42,10,30),(0,0,-15),'field2',.5); rbox((17,.6,11),(-3,0,-22),'paper',.1,(0,.2,0)); text('IOU',5,(-3,-.6,-22),'ink',(pi/2,.2,0)); T=Matrix.Translation((43,-3,133))@Matrix.Rotation(1.15,4,'Z'); bpy.context.view_layer.update()
    for o in OBS[n:]: o.matrix_world=T@o.matrix_world
HEIGHT=dict(mgr=305,sales=172,hrd=95,officer=196,intern=118,chair=300)
CAST=dict(mgr=mgr,sales=sales,hrd=hrd,officer=officer,intern=intern,chair=chairm)
def ground(kind,floor=0):
    if kind=='hrd': return
    bpy.context.view_layer.update(); z=min((o.matrix_world@v.co).z for o in OBS if str(o.get('part','')).startswith(('foot','shin')) for v in o.data.vertices)-floor
    for o in OBS: M=o.matrix_world.copy(); M.translation.z-=z; o.matrix_world=M
STAND=dict(mgr=dict(left=(.15,.55,.20),right=(.22,.75,.24),legs=(.08,.05,-.06,.08)),sales=dict(left=(.55,1.15,.34),right=(.30,.95,.24),legs=(.14,.10,-.12,.14),lean=.05,nod=.03,tilt=.04),hrd=dict(up=62,lean=.04),officer=dict(left=(.75,.9,.10),right=(.3,.85,.22),legs=(.08,.06,-.06,.08)),intern=dict(left=(.30,.75,.18),right=(.10,1.15,.10),legs=(.0,.0,.0,.0),nod=.12),chair=dict(left=(.06,.12,.16),right=(.20,.18,.17),legs=(.05,.04,-.06,.06)))
def bot(kind,**k): paints_once(); CAST[kind](); f=pose(kind,**{**STAND[kind],**k}); ground(kind,k.pop('floor',0) if 0 else 0); return f
def paints_once():
    if 'steel' not in MAT: D.paints(); 
    lightmats()
