# B, but cyberpunk: machines in real clothes, with neon, cables, holograms and parts that were never meant to go together.
from designs import *
import designs as D, cv2
HOLO={}
def neonmats():
    mat('neon','#08c8ff',glow=1.7); mat('mint','#0cf08a',glow=1.5); mat('ice','#5cc4ff',glow=1.8); mat('hot','#ff2d10',glow=1.5); mat('gun','#6d727a',.28,1,.35,'#b9bdc2',dirt=.45,scale=S); mat('plate','#23272e',.34,.35,.9,'#8b8f94',dirt=.45,coat=.3,scale=S); mat('cable','#101114',.45,0,0,dirt=.2,scale=S); mat('cable2','#7a1512',.4,0,0,dirt=.2,scale=S); flatmat('capcloth','#141a28',.85)
def holo(name,draw,w,h,at,rot=(0,0,0),px=512,k=1.6):
    """A picture made of light."""
    from PIL import Image as I,ImageDraw,ImageFont
    im=I.new('RGB',(px,int(px*h/w)),(0,0,0)); d=ImageDraw.Draw(im); draw(d,im,lambda s,b='Black': ImageFont.truetype(f'/usr/share/fonts/opentype/inter/Inter-{b}.otf',int(s))); a=np.asarray(im).astype(np.float32)/255; a=a+cv2.GaussianBlur(a,(0,0),px/70)*.6; yy=np.arange(a.shape[0]); a*=(.72+.28*np.sin(yy*2*pi/(px/90)))[:,None,None]; p=f'{OUT}holo-{name}.png'; I.fromarray((a.clip(0,1)*255).astype(np.uint8)).save(p)
    m=bpy.data.materials.new('holo '+name); m.use_nodes=True; t=m.node_tree; N=t.nodes; N.clear(); L=t.links.new; o=N.new('ShaderNodeOutputMaterial'); e=N.new('ShaderNodeEmission'); r=N.new('ShaderNodeBsdfTransparent'); s=N.new('ShaderNodeAddShader'); i=N.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(p,check_existing=False); L(i.outputs[0],e.inputs[0]); e.inputs[1].default_value=k; L(e.outputs[0],s.inputs[0]); L(r.outputs[0],s.inputs[1]); L(s.outputs[0],o.inputs[0]); MAT['holo '+name]=m
    me=mesh([(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[(0,1,2,3)]); uv=me.uv_layers.new(name='UVMap'); 
    for l in me.loops: v=me.vertices[l.vertex_index].co; uv.data[l.index].uv=(v.x/w+.5,v.z/h+.5)
    return put(me,m,at,rot,0,smooth=False)
def glowing(on):
    """Neon thread in cloth: on(u,v) in 500ths of the picture -> color or 0"""
    def f(c):
        H,Wd=c.shape[:2]; yy,xx=np.mgrid[0:H,0:Wd]; return on(xx/Wd*500,yy/H*500,c.max(2))
    return f
line=lambda x,at,w: np.clip(1.4-abs(x-at)/w*1.4,0,1)
COL=lambda h: np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],np.float32)
def cyberarm(kind,s,k,neon,m='gun'):
    """An arm that is no longer dressed."""
    JT=joints(kind); a,f=JT[f'arm_{s}'][0],JT[f'fore_{s}'][0]; q=1 if s=='l' else -1; L=(a-f).length; h=f-V((0,0,L*.78)); P(f'arm_{s}'); ball(8*k,a,m); joint(a+V((q*1.5*k,0,0)),6*k,15*k,'plate','chrome'); lathe([(-.7*k,6.3*k),(.7*k,6.3*k)],a+V((q*6.5*k,0,0)),neon,'x',n=48)
    rods(a,f,[(.18,4*k),(.22,6*k),(.62,5.6*k),(.7,4.2*k),(.95,3.4*k)],m); rods(a,f,[(.40,6.15*k),(.44,6.15*k)],neon,bevel=0); piston(a+V((0,5.4*k,-6*k)),f+V((0,4.4*k,2*k)),1.5*k,'dark'); [wire([a+V((q*x*k,-4*k,-4*k)),a.lerp(f,.5)+V((q*(x+3)*k,-8.4*k,0)),f+V((q*x*k,-4*k,-2*k))],.9*k,'cable' if x else 'cable2') for x in(-2,0,2)]
    P(f'fore_{s}'); joint(f,5.4*k,10*k,'plate','chrome'); rods(f,h,[(.06,4*k),(.2,6*k),(.7,5*k),(.9,3.6*k),(1,3.6*k)],m); [rods(f,h,[(t,(6.1-1.6*(t-.2))*k),(t+.035,(6.1-1.6*(t-.2))*k)],neon,bevel=0) for t in(.3,.42,.54)]; [rbox((1.6*k,2*k,L*.42),(f.x+q*x*k,-5.6*k,f.z-L*.38),'plate',.5*k) for x in(-2.6,2.6)]
def hoses(z,k,y0=-6,n=2,m='cable'):
    for s in(-1,1):
        for i in range(n): wire([((3+1.6*i)*k*s,(y0-1.5)*k,z),((8+2.4*i)*k*s,(y0-3)*k,z-6*k),((9+2*i)*k*s,(y0-4)*k,z-13*k),((6+3*i)*k*s,(y0-1)*k,z-20*k)],(1.15-.2*i)*k,m)
def lit(a): return a
def rusherN():
    begin('rusher'); bones('rusher',.8,'steel','dark',legs=False); shoes('rusher',1.3,'plate',cap='chrome'); JT=joints('rusher')
    [ (P(f'foot_{s}'),rbox((1.2,18,.9),(17*q+7.6*q,-4,2.4),'neon',.3)) for s,q in(('l',1),('r',-1)) ]
    p=recolor('#8a1524','#0c1016',.85,.45); clothes('Business_Male_01','rusher',paint=p,emit=glowing(lambda u,v,l:((line(u,72.5,1.7)*(v<215)+line(u,427,1.7)*(v<215)+line(u,71,1.6)*(v>228)*(v<415)+line(u,429,1.6)*(v>228)*(v<415)))[...,None]*COL('#10c8ff')),wide=1.,deep=.95,limb=1.08,rough=.55,sheen=.1,drop=('Head','Hand','Finger','Foot','Toe','R UpperArm','R Forearm'))
    P('body'); neck(126,1.05); hoses(125,.9,n=2); [rbox((9,13,3),(33*q,0,119.6),'plate',1,(0,.25*q,0)) for q in(1,)]; rbox((9.4,.8,.8),(33,-6.9,119.4),'neon',.2,(0,.25,0))
    # the tie is a screen
    prism2([(-2.4,0),(2.4,0),(1.8,-4),(-1.8,-4)],2.4,'plate',(0,-17.6,117.5),(pi/2-.2,0,0)); prism2([(-1.7,-3.6),(1.7,-3.6),(4.4,-25),(0,-30),(-4.4,-25)],1.4,'screen',(0,-17.6,117.5),(pi/2-.23,0,0)); [prism2([(-.8-.42*i,-7-3.7*i),(0,-8.4-3.7*i),(.8+.42*i,-7-3.7*i),(.8+.42*i,-8.1-3.7*i),(0,-9.5-3.7*i),(-.8-.42*i,-8.1-3.7*i)],1.7,'neon',(0,-17.75,117.5),(pi/2-.23,0,0),bevel=0) for i in range(5)]
    holo('sale',lambda d,im,f:(d.rounded_rectangle((14,14,498,242),30,outline=(30,170,255),width=9),d.text((256,128),'-70%',font=f(150),fill=(120,215,255),anchor='mm')),34,17,(30,4,146),(0,0,.0)); lathe([(0,2.2),(2,1.6),(2.2,1.2)],(33,3,121.5),'plate','z'); lathe([(2.2,1),(2.5,1)],(33,3,121.5),'hot','z')
    cyberarm('rusher','r',1.0,'neon')
    P('head'); skull(126,1.12,'chrome'); rbox((24,6,6.6),(0,-10.6,140.6),'plate',2.2); rbox((20.5,3,3.6),(0,-13.0,140.6),'eye',1.2); rbox((21,6,1.6),(0,-9,144.6),'gun',.6); lathe([(-1.6,4.6),(1.4,4.2),(1.8,2.6)],(-11.8,1,138),'gun','x'); lathe([(0,3),(.5,3)],(-13.8,1,138),'neon','x',n=24)
    # a quiff of cables
    for i in range(11): x=-7.5+1.5*i; tube([(x*.9,9,146+.4*(5-abs(i-5))),(x,2,151.5+.5*(5-abs(i-5))),(x*1.08,-7,154.5+.7*(5-abs(i-5))),(x*1.05,-12.5,151.5+.6*(5-abs(i-5)))],1.05,'cable' if i%4 else 'cable2',k=8,n=26); ball(1.0,(x*1.05,-12.8,151.2+.6*(5-abs(i-5))),'neon') if i%2 else None
    for s,q in(('l',1),('r',-1)): P(f'fore_{s}'); hand('rusher',s,q,45*q,69,1.5,'plate','chrome'); P(f'fore_{s}'); (lathe([(0,6),(4,6.4)],(45*q,0,74),'plate','z',n=40),lathe([(1.4,6.6),(2.4,6.6)],(45*q,0,74),'neon','z',n=40)) if s=='l' else None
def droneN():
    begin('drone'); P('body'); lathe([(-17,0),(-16,8),(-12,16),(-5,21),(3,21),(10,17),(14,9),(15,0)],(0,0,45),'plate','z',n=64,bevel=0); lathe([(-.7,21.6),(.7,21.6)],(0,0,43),'neon','z',n=64)
    lens((0,-24,47),10,'gun','eye',9); [lens((x,-21.4,z),r,'gun','eye',5) for x,z,r in((14.5,54,3.6),(14.5,42,2.6))]; [rbox((1,3,9),(-15.5-1.6*i,-15.6+1.4*i,48),'gun',.3) for i in range(3)]
    for x,y in((24,-20),(-24,-20),(24,20),(-24,20)):
        tube([(x*.5,y*.5,50),(x*.9,y*.9,57),(x*1.25,y*1.25,60)],1.9,'gun'); wire([(x*.45,y*.55,53),(x*.85,y*.95,60.5),(x*1.2,y*1.25,61)],.7,'cable2'); c=(x*1.3,y*1.3,62); lathe([(-3.4,3.2),(3,3),(4,1.6)],c,'plate','z'); ring(c,14,'plate',2.4); lathe([(-.35,15.3),(.35,15.3)],c,'neon','z',n=56); 
    lathe([(0,14.6),(4.6,13.2),(5,13.4),(-.4,16.4),(-1,16)],(0,0,30),'white','z',n=56,bevel=.1); prism2([(-2.6,0),(2.6,0),(1.9,-4.4),(-1.9,-4.4)],2.4,'plate',(0,-15.6,30.5)); prism2([(-1.8,-4.2),(1.8,-4.2),(4.4,-21),(0,-25.6),(-4.4,-21)],1.2,'screen',(0,-15.6,30.5)); [prism2([(-.9-.3*i,-7.5-3.4*i),(.9+.3*i,-7.5-3.4*i),(.9+.3*i,-8.6-3.4*i),(-.9-.3*i,-8.6-3.4*i)],1.5,'neon',(0,-15.7,30.5),bevel=0) for i in range(4)]
    for i in range(7): a=.7+i*.31; wire([(9*cos(a),9*sin(a)+2,30),(10*cos(a),10*sin(a)+3,20-2*(i%3)),(8*cos(a+.2),8*sin(a+.2)+4,8-3*(i%2))],.8,'cable' if i%3 else 'cable2'); ball(1.1,(8*cos(a+.2),8*sin(a+.2)+4,7.4-3*(i%2)),'neon')
    holo('hr',lambda d,im,f:(d.rounded_rectangle((10,10,502,202),24,outline=(20,220,235),width=7),d.ellipse((34,40,166,172),outline=(20,220,235),width=9),d.ellipse((72,82,88,98),fill=(20,240,240)),d.ellipse((112,82,128,98),fill=(20,240,240)),d.arc((66,76,134,146),20,160,fill=(20,240,240),width=9),d.text((190,76),'HR CARES',font=f(56),fill=(20,240,240),anchor='lm'),d.text((192,140),'this is being recorded',font=f(26,'Bold'),fill=(20,190,210),anchor='lm')),44,18,(0,-6,78)); rod((0,-4,59),(0,-4,63),2,'gun'); lathe([(0,1.4),(.4,1.4)],(0,-4,63),'neon','z')
def capN(z,k,m,head): cap_(z,k,m,head=head); r=head*k; A=np.linspace(-1.25,1.25,30); tube([(r*1.09*sin(a),-r*1.09*cos(a),z+2.2*k) for a in A],.75*k,'ice',smooth=False)
def shieldN():
    begin('shield'); bones('shield',.8,'steel','dark',legs=False); shoes('shield',1.25,'plate')
    clothes('Security_Male_01','shield',paint=lambda a: np.clip(a*np.array([.46,.62,1.02],np.float32),0,1),emit=glowing(lambda u,v,l:(line(u,72.5,1.6)*(v<205)+line(u,427,1.6)*(v<205)+line(u,71,1.5)*(v>255)*(v<400)+line(u,429,1.5)*(v>255)*(v<400))[...,None]*COL('#4cb8ff')),wide=1.0,deep=.95,limb=1.06,rough=.6,sheen=.1)
    P('body'); neck(150,1.0); shell([(94,23,22,-1.5),(100,25,24.5,-1.5),(122,29.5,26.5,-1.5),(135,26,22,-.5),(140,18,15,1)],'plate',p=3.2,bevel=0,sub=1); [rbox((13,2.4,11),(8*s,-27.6,122),'gun',1.2,(.06,0,0)) for s in(-1,1)]; [rbox((11,2.6,7),(-14+14*i,-26,105),'plate',1) for i in range(3)]; rbox((26,1,1),(0,-28.2,114.6),'ice',.3); label('COMPLIANCE',22,4.4,(0,-27.4,131.6),2.9,'white','ink'); [shell([(134,10,12,0,36*s),(139,11.5,13,0,36*s),(145,8,9,0,34*s)],'plate',p=2.8,bevel=0,sub=1) for s in(-1,1)]; [rbox((1,15,1),(47.6*s,0,139.4),'ice',.3) for s in(-1,1)]; hoses(152,.95,y0=-9,n=2,m='cable')
    P('head'); skull(148,1.08,'gun'); rbox((22,5,6),(0,-10.4,162),'plate',1.8); rbox((18.5,2.6,3.2),(0,-12.6,162),'eye',.9); shell([(149,5,4,-10),(151,6.6,5.4,-10.6),(156,6.4,4.6,-10)],'plate',p=2.6); [lathe([(0,3),(2,2.6),(2.4,1.6)],(5.4*s,-14,151.6),'gun',(pi/2,0,.5*s),n=24) for s in(-1,1)]; [lathe([(2.4,1.5),(2.7,1.5)],(5.4*s,-14,151.6),'ice',(pi/2,0,.5*s),n=24) for s in(-1,1)]; capN(167,.9,'capcloth',13.4)
    for s,q in(('l',1),('r',-1)): P(f'fore_{s}'); hand('shield',s,q,43*q,82,1.15,'plate','steel')
    # the shield: a frame, and between it light
    P('shield'); fr=[(-36,12),(36,12),(39,16),(39,128),(33,139),(-33,139),(-39,128),(-39,16)]; pt=lambda x,z,o=0:(43+x,-21-7*(1-(x/39)**2)+o,z); 
    def side(a,b,r,m,n=14): tube([pt(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t) for t in np.linspace(0,1,n)],r,m,smooth=False,k=10)
    [side(fr[i],fr[(i+1)%8],2.3,'plate') for i in range(8)]; [side((x,z0),(x,z1),.9,'ice',3) for x,z0,z1 in((-35.4,20,124),(35.4,20,124))]; side((-32,16.5),(32,16.5),.9,'ice'); side((-31,135),(31,135),.9,'ice'); side((-38,74),(38,74),1.5,'plate')
    secs=[[V(pt(x,z)) for x in np.linspace(-37.5,37.5,20)]+[V(pt(x,z,.5)) for x in np.linspace(37.5,-37.5,20)] for z in(14,136)]; mm=bpy.data.materials.new('field'); mm.use_nodes=True; tt=mm.node_tree; b=next(n for n in tt.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=hx('#2f7fc4'); b.inputs['Alpha'].default_value=.10; b.inputs['Roughness'].default_value=.08; b.inputs['Emission Color'].default_value=hx('#2a8cff'); b.inputs['Emission Strength'].default_value=.12; MAT['field']=mm; loft(secs,'field',bevel=0)
    def draw(d,im,f): 
        w,h=im.size; c=(120,205,255); d.rounded_rectangle((w*.10,h*.085,w*.90,h*.255),18,outline=(50,110,150),width=4)  # a slit to look through, with nothing in front of his eyes
        d.text((w/2,h*.335),'COMPLIANCE',font=f(w*.104),fill=c,anchor='mm'); d.line((w*.10,h*.39,w*.90,h*.39),fill=c,width=5); d.text((w/2,h*.43),'have your forms ready',font=f(w*.055,'Bold'),fill=c,anchor='mm'); [d.line((w*.08,h*y,w*.92,h*y),fill=(20,50,75),width=2) for y in np.arange(.51,.97,.05)]; [d.line((w*x,h*.51,w*x,h*.96),fill=(20,50,75),width=2) for x in np.arange(.08,.93,.105)]; d.polygon([(w*.5,h*.60),(w*.66,h*.82),(w*.34,h*.82)],outline=c,width=9); d.text((w/2,h*.755),'!',font=f(w*.15),fill=c,anchor='mm')
    o=holo('shield',draw,74,120,(43,-29.4,75),px=720,k=1.1); 
    for v in o.data.vertices: pass
    rbox((22,3,34),(43,-20,76),'plate',1.2); tube([(43,-19,90),(43,-10,88),(43,-10,64),(43,-19,62)],1.8,'rubber')
    P('baton'); x=-43; lathe([(-12,3.1),(-11,3.3),(6,2.8),(7,4),(9,4),(10,3)],(x,-2,72),'plate',(pi/2,0,0),n=32); lathe([(10,1.7),(48,1.7)],(x,-2,72),'ice',(pi/2,0,0),n=24); [rods((x,-12,72),(x,-51,72),[(t,3.2),(t+.03,3.2)],'gun') for t in(.18,.4,.62,.84)]; lathe([(48,3.2),(51,3.2),(52,2)],(x,-2,72),'gun',(pi/2,0,0),n=24)
def bossN():
    begin('boss'); bones('boss',1.7,'steel','dark',legs=False); shoes('boss',2.35,'gchar',cap='chrome')
    stripes=glowing(lambda u,v,l:((np.clip(1.25-abs((u%11.5)-5.75)/.62,0,1)*(l<.32)*(l>.02)*.42*((v<215)&((u<150)|(u>350))|(v>225)&(v<412)&((u<112)|(u>388))|((u>165)&(u<335)&(v<415)))*~((abs(u-250)<34)&(v>200)&(v<305))))[...,None]*COL('#0cf08a'))
    clothes('Business_Male_01','boss',paint=recolor('#23262c','#0b0d10',.9,.5),emit=stripes,wide=1.0,deep=1.0,limb=1.12,rough=.6,sheen=.1)
    P('body'); neck(258,2.5); hoses(258,2.0,y0=-5,n=3)
    prism2([(-5.4,0),(5.4,0),(4,-9),(-4,-9)],5,'plate',(0,-38,243),(pi/2-.30,0,0),bevel=.8); prism2([(-4,-8.6),(4,-8.6),(10.5,-66),(0,-79),(-10.5,-66)],3,'screen',(0,-41,243),(pi/2-.20,0,0),bevel=.6)
    fall=[(-2,-18),(1,-22),(-3.4,-27),(2.4,-33),(-1,-38),(4.6,-45),(1.4,-50),(6.4,-60)]; [rod(V((a[0],-42.6+.20*a[1],243+a[1])),V((b_[0],-42.6+.20*b_[1],243+b_[1])),.75,'hot',n=10) for a,b_ in zip(fall,fall[1:])]; prism2([(3.4,-59),(9,-59.5),(7.4,-66)],1.2,'hot',(0,-42.8,243),(pi/2-.20,0,0),bevel=0)
    label('MANAGER',26,8,(34,-47,218),4.8,'plate','mint')
    for s in(-1,1):
        rbox((38,46,9),(66*s,2,245),'plate',3,(0,.20*s,0)); rbox((1.6,38,1.4),(86*s,2,241.6),'mint',.4,(0,.20*s,0)); lathe([(-26,9),(-24,12),(20,12),(23,14),(30,14),(31,10.6),(16,10)],(62*s,4,268),'gun',(pi/2,0,0),n=56,bevel=.4); lathe([(0,10),(.1,0)],(62*s,-14,268),'black',(pi/2,0,0),bevel=0); [lathe([(z,12.5),(z+2.2,12.5)],(62*s,4,268),'mint',(pi/2,0,0),n=48) for z in(-16,-9,-2)]; rbox((14,24,16),(62*s,4,254),'plate',2); [wire([(56*s-3*i*s,24,268),(50*s-3*i*s,34,256),(34*s,30,244)],1.8,'cable' if i else 'cable2') for i in(0,1)]
    P('head'); mat('bronze','#c2c8cc',.24,.95,.35,'#e2e6e8',dirt=.5,scale=S); mat('fiber','#cfe0da',.3,.2,0,dirt=.35,scale=S); skull(258,2.6,'bronze'); lens((11,-27,289),6.6,'gun','eye',6); lens((-10,-27,292),4.6,'gun','eye',5); lens((-19,-24.5,287),3.8,'gun','eye',5); lens((-11.5,-28,281.5),3.0,'gun','eye',5); shell([(272,8,3,-23,-17),(280,11,4,-22,-17),(298,11,4,-21,-17),(304,7,3,-18,-16)],'plate',p=3,bevel=.6); boss_brows(12,-31,302,2.0); [rbox((1.2,.8,14),(24.4,-6,280),'mint',.3)]
    # what is left of his hair: glass fiber, combed over
    for i in range(16): y=-21+2.7*i; h=2.2*sin(i*1.7); tube([(-24.6,y,303),(-19,y-1.6,316+h*.4),(0,y-1,322+h),(18,y+1,317.5+h*.5),(27,y+2,305-abs(h)),(30.5,y+2.6,295-2*abs(h))],.62,'fiber' if i%4 else 'gun',k=7,n=30); ball(1.05,(30.6,y+2.6,294.4-2*abs(h)),'mint')
    for s,q in(('l',1),('r',-1)): P(f'fore_{s}'); x=98*q; hand('boss',s,q,x,111,3.2,'plate','chrome'); lathe([(0,17.4),(9,18)],(x,0,115),'plate','z',n=48); lathe([(3.4,18.3),(5.6,18.4)],(x,0,115),'mint','z',n=48); [rbox((3,2,7),(x-7.5+5*i,-14.4,104),'mint' if 0 else 'gun',.6) for i in range(4)]
MAKE.update({})
for k_,f_ in dict(rusher=rusherN,drone=droneN,shield=shieldN,boss=bossN).items(): MAKE[k_]['N']=f_
_paints=D.paints
def paints(): _paints(); neonmats()
