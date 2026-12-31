from rk import *
S=.35
def paints():
    q=dict(scale=S)
    mat('steel','#8d9094',.36,1,.5,'#c9ccd0',dirt=.5,**q); mat('dark','#33363a',.45,.9,.8,'#9a9a9c',dirt=.5,**q); mat('chrome','#c4c8cc',.16,1,.2,dirt=.35,**q); mat('brass','#b08a3e',.3,1,.4,dirt=.5,**q)
    mat('black','#17181a',.5,0,.5,'#55585c',dirt=.4,**q); mat('rubber','#141416',.8,0,0,dirt=.3,**q); mat('red','#a3261c',.38,0,1.15,'#8b8f94',dirt=.55,col2='#8a2118',**q); mat('navy','#22355c',.42,0,1.1,'#8b8f94',dirt=.55,**q)
    mat('teal','#2f7f7c',.4,0,1.1,'#8b8f94',dirt=.55,**q); mat('char','#3a3d42',.45,0,1.1,'#94989c',dirt=.55,**q); mat('cream','#d8cfb8',.42,0,1.,'#8b8f94',dirt=.5,col2='#c9bd9f',**q); mat('olive','#6f7466',.5,0,1.1,'#8b8f94',dirt=.55,**q); mat('gold','#c9992f',.35,.6,.6,dirt=.4,**q); mat('wood','#5a3820',.4,0,.4,'#8a6238',0,dirt=.4,grain=1,col2='#472a17',**q)
    mat('paper','#eee9dc',.8,0,0,dirt=.15,**q); mat('ink','#1b1b1c',.7,0,0,dirt=0,**q); mat('white','#e9e9e6',.4,0,.3,'#9a9a9c',dirt=.3,**q)
    # glossy plastic
    mat('gred','#b3150f',.16,0,.12,'#d8d0cc',0,dirt=.25,coat=.6,**q); mat('gwhite','#e6e7e8',.2,0,.1,'#a0a0a0',0,dirt=.3,coat=.5,**q); mat('gnavy','#14264f',.18,0,.12,'#7d8796',0,dirt=.25,coat=.6,**q); mat('gteal','#1f8f8b',.18,0,.12,'#c0d0cc',0,dirt=.25,coat=.6,**q); mat('gchar','#1d1f23',.22,0,.12,'#7d8088',0,dirt=.25,coat=.6,**q); mat('screen','#050607',.08,0,0,dirt=0,coat=1,**q)
    mat('eye','#ff4200',glow=1.25); mat('led','#9fd8ff',glow=1.6); mat('ledred','#ff0400',glow=1.0); mat('ledgold','#ff7a00',glow=1.25); mat('ledteal','#18e8d0',glow=1.3); mat('shine','#ff7a10',glow=5); glass('lens','#30405a'); glass('clear','#cfe2ea')
V=Vector
def rod(a,b,r,m,**k): a,b=V(a),V(b); d=b-a; e=(d.to_track_quat('Z','Y')).to_euler(); return lathe([(0,r),(d.length,r)],a,m,tuple(e),n=k.pop('n',24),**k)
def rods(a,b,prof,m,**k): a,b=V(a),V(b); d=b-a; e=(d.to_track_quat('Z','Y')).to_euler(); return lathe([(t*d.length,r) for t,r in prof],a,m,tuple(e),**k)
def piston(a,b,r,m='dark',m2='chrome'): a,b=V(a),V(b); c=a.lerp(b,.55); rod(a,c,r,m); rod(c-(b-a)*.06,b,r*.55,m2); lathe([(-r*.9,r*.8),(r*.9,r*.8)],a,m,'x'); lathe([(-r*.9,r*.7),(r*.9,r*.7)],b,m,'x')
def ball(r,at,m): return lathe([(r*sin(a),r*cos(a)) for a in np.linspace(-pi/2,pi/2,22)],at,m,'z',n=36,bevel=0)
def rbox(s,at,m,r=1.2,rot=(0,0,0)): return box(s,at,m,rot,bevel=r,seg=4)
def shell(secs,m,p=3.2,n=36,**k):
    """Rounded shell. secs: (z, half width, half depth, middle y[, middle x])."""
    return loft([oval((s[4] if len(s)>4 else 0,s[3],s[0]),s[1],s[2],(1,0,0),(0,1,0),n=n,p=p) for s in secs],m,**{'bevel':.6,**k})
def joint(at,r,w,m='steel',c='dark'): lathe([(-w/2,r*.86),(-w/2+r*.12,r),(w/2-r*.12,r),(w/2,r*.86)],at,m,'x',n=36); [lathe([(-.6,r*.5),(.6,r*.45)],V(at)+V((w/2*s,0,0)),c,'x',n=6) for s in(-1,1)]
def wire(P,r=.7,m='rubber'): tube(P,r,m,k=10,n=36)
def hand(kind,s,q,x,z,k,m,m2,open=.0):
    """Four thick fingers and a thumb, closed."""
    rbox((9*k,11*k,9*k),(x,0,z),m,1.4*k); 
    for i in range(4):
        y=(-4.2+2.8*i)*k; rod((x+q*3.6*k,y,z-3*k),(x+q*3.2*k,y,z-9.4*k),1.35*k,m2); rod((x+q*3.2*k,y,z-9.4*k),(x-q*2.6*k,y,z-10.6*k),1.3*k,m2); rod((x-q*2.6*k,y,z-10.6*k),(x-q*3.6*k,y,z-6*k),1.2*k,m2); lathe([(-1.5*k,1.5*k),(1.5*k,1.5*k)],(x+q*3.2*k,y,z-9.4*k),m,'y')
    rod((x-q*2*k,-5*k,z-1*k),(x-q*4.6*k,-7*k,z-7*k),1.5*k,m2)
def bones(kind,k,m='steel',m2='dark',shoe=None,wrist=True,legs=True):
    """Arms and legs of bare machine: a pipe, a piston and round joints."""
    JT=joints(kind); g=lambda n:JT[n][0]
    for s,q in(('l',1),('r',-1)):
        a,f=g(f'arm_{s}'),g(f'fore_{s}'); L=(a-f).length; h=f+V((0,0,-L*.78)); P(f'arm_{s}'); joint(a,5.2*k,8*k,m,m2); rod(a,f,2.6*k,m); piston(a+V((0,3.6*k,-3*k)),f+V((0,3.4*k,2*k)),1.3*k,m2); wire([a+V((0,-3*k,0)),a.lerp(f,.5)+V((q*2*k,-5*k,0)),f+V((0,-3*k,0))],.7*k)
        P(f'fore_{s}'); joint(f,4.4*k,7.4*k,m,m2); rods(f,h,[(0,2.4*k),(.25,3.6*k),(.8,3*k),(1,2.6*k)],m); piston(f+V((0,-3.6*k,-3*k)),h+V((0,-2.6*k,2*k)),1.1*k,m2)
        if not legs: continue
        t,n,o=g(f'leg_{s}'),g(f'shin_{s}'),g(f'foot_{s}'); P(f'leg_{s}'); joint(t,5.4*k,8*k,m,m2); rod(t,n,3*k,m); piston(t+V((0,4.2*k,-3*k)),n+V((0,4*k,2*k)),1.5*k,m2)
        P(f'shin_{s}'); joint(n,4.8*k,8*k,m,m2); rods(n,o,[(0,2.6*k),(.3,4*k),(.85,2.8*k),(1,2.8*k)],m); piston(n+V((0,-4.2*k,-3*k)),o+V((0,-3.4*k,1*k)),1.2*k,m2)
def shoes(kind,k,m,sole='rubber',h=None,cap=None):
    JT=joints(kind)
    for s,q in(('l',1),('r',-1)):
        o=JT[f'foot_{s}'][0]; P(f'foot_{s}'); H=o.z; joint((o.x,0,H),3.6*k,8*k,'steel','dark'); w=6*k; Q=lambda z,f,b,ww,y=0: oval((o.x,(b-f)/2,z),ww,(f+b)/2,(1,0,0),(0,1,0),n=30,p=2.8)
        loft([Q(0,17*k,8*k,w*1.05),Q(1.8*k,17.4*k,8.2*k,w*1.08)],sole,bevel=.3); loft([Q(1.8*k,16.6*k,7.6*k,w),Q(4.6*k,16*k,7.6*k,w),Q(7.2*k,11*k,7.2*k,w*.92),Q(min(9.6*k,H+1.5*k),4*k,6*k,w*.72)],m,bevel=.3)
        if cap: loft([Q(1.9*k,17.2*k,-8*k,w*1.04),Q(5.2*k,16.4*k,-8.4*k,w*1.02),Q(7.4*k,12.4*k,-7*k,w*.8)],cap,bevel=.4)
def label(t,w,h,at,size,bg='paper',fg='ink',tilt=0,font='Inter-Black'): rbox((w,.5,h),at,bg,.15,(0,tilt,0)); text(t,size,(at[0],at[1]-.32,at[2]),fg,(pi/2,tilt,0),font=f'/usr/share/fonts/opentype/inter/{font}.otf',depth=.05)
def lens(at,r,ring='dark',glow='eye',deep=3):
    x,y,z=at; X=(pi/2,0,0); lathe([(-deep,r*1.05),(-.3,r*1.25),(1.2,r*1.3),(1.6,r*1.08),(.6,r)],at,ring,X,n=48); lathe([(0,r),(.01,0)],(x,y-.65,z),'screen',X,bevel=0); lathe([(0,r*.60),(.4,r*.60),(.4,r*.40),(0,r*.40)],(x,y-.7,z),glow,X,n=48,bevel=0); lathe([(0,r*.17),(.5,r*.14),(.6,0)],(x,y-.7,z),'shine',X,bevel=0); lathe([(0,r*.98),(.8,r*.9),(.4,r*.84),(0,r*.84)],(x,y-.7,z),'dark',X,n=48,bevel=0)
# ═══ A: OLD OFFICE MACHINES ═══
def cap_(z,k,m,badge='gold',peak='black',y=0,head=14):
    r=head*k; lathe([(0,r*.98),(4*k,r*1.0),(5*k,r*1.02),(9*k,r*1.28),(10.4*k,r*1.26),(11.6*k,r*1.05),(12*k,0)],(0,y,z),m,'z',n=56,bevel=.3); lathe([(.4*k,r*1.03),(3.8*k,r*1.05)],(0,y,z),peak,'z',n=56)
    A=np.linspace(-1.15,1.15,24); f=lambda R,dz:[V((R*sin(a),y-R*cos(a),z+dz-(R-r)*.35)) for a in A]; o=r*1.02; loft([[*f(o,1.2*k),*f(o,.5*k)[::-1]],[*f(o+4*k,1.0*k),*f(o+4*k,.4*k)[::-1]],[*[V((v.x*.97,v.y+1.0*k*0,v.z)) for v in f(o+7*k,.8*k)],*f(o+7*k,.3*k)[::-1]]],peak,bevel=.1); lathe([(0,2.6*k),(.8*k,2.2*k),(1.1*k,0)],(0,y-r*1.12,z+6.6*k),badge,(pi/2-.35,0,0),n=8)
def rusherA():
    begin('rusher'); bones('rusher',1.4); shoes('rusher',1.15,'dark',cap='steel')
    P('body'); rbox((46,30,12),(0,0,64),'dark',2); lathe([(0,10),(4,13),(8,13)],(0,0,55),'steel','z')
    prism([(-15,69),(-17,82),(-16,92),(-9,113),(-5,118),(16,118),(17,69)],52,'red',bevel=1.6) .rotation_euler=(0,0,pi/2)
    for s in(-1,1): prism([(-16.4,69.5),(-18.6,82),(-17.6,92.5),(-10.5,114),(-5,119.6),(17,119.6),(18,69.5)],3,'chrome',y=0,bevel=.8).matrix_world=Matrix.Translation((26*s,0,0))@Matrix.Rotation(pi/2,4,'Z')
    # the keys of a cash register, on the slope of the chest
    tilt=math.atan2(7,21); 
    for r in range(4):
        for c in range(7):
            z=94+r*4.6; y=-16.6+(z-92)*7/21; x=-15+5*c; lathe([(0,.7),(2.2,.7)],(x,y,z),'chrome',(pi/2-tilt*1.0,0,0)); lathe([(2.2,1.75),(3,1.85),(3.3,1.4),(3.3,0)],(x,y,z),'cream' if (r+c)%4 else 'gold' if r else 'black',(pi/2-tilt,0,0),n=22)
    rbox((38,3,9),(0,-18,77),'dark',.8); lathe([(-9,.9),(9,.9)],(0,-21.5,77),'chrome','x'); [rod((9*s,-19,77),(9*s,-21.5,77),.8,'chrome') for s in(-1,1)]
    label('EVERYTHING MUST GO',34,5,(0,-18.3,86.8),2.5,'cream','ink'); rbox((30,4,1.6),(0,-15,113.4),'dark',.4)
    tube([(0,-15,113),(0,-19,112.5),(1,-20.5,106),(3,-20,96),(2.4,-22,86),(4.4,-20.8,74),(3,-23,62)],.01,'paper') ; PR=smoothpath([(12,-14,113),(12,-19.5,113),(12.5,-22,106),(13,-20.8,97),(12.6,-22.6,88),(14,-21.6,78),(13.4,-24,68)],30); loft([[V(p)+V((-3.4,0,0)),V(p)+V((3.4,0,0)),V(p)+V((3.4,.12,0)),V(p)+V((-3.4,.12,0))] for p in PR],'paper',bevel=0)
    prism([(0,0)],1,'gold') if 0 else None; [rbox((22,26,9),(33*s,0,117),'red',2.6,(0,.22*s,0)) for s in(-1,1)]; [lathe([(0,3),(1,3),(1.6,2)],(33*s,-13,117),'chrome',(pi/2,0,0),n=6) for s in(-1,1)]
    P('head'); rod((0,0,118),(0,0,127),5,'steel'); wire([(-5,4,117),(-8,6,123),(-5,4,129)]); wire([(5,4,117),(8,6,123),(5,4,129)]); rbox((30,25,19),(0,1,136.5),'red',3); rbox((32,6,11),(0,-11,137),'chrome',1.6); rbox((27,3,6.4),(0,-13.4,137.4),'eye',1.2); [rbox((1,3.6,7),(x,-13.6,137.4),'chrome',.2) for x in(-9,0,9)]; rbox((18,3,2.6),(0,-11.6,129.8),'black',.5); [rbox((1,3.6,2.4),(-7+2.8*i,-11.8,129.8),'chrome',.2) for i in range(6)]
    lathe([(0,8),(1.4,8.4),(5,7),(7.4,4),(8.4,0)],(0,1,146),'brass','z',n=48); lathe([(8,1.4),(10,1.4),(10.6,0)],(0,1,146),'chrome','z'); [lathe([(-1.4,4.4),(1.4,4)],(15.6*s,1,137),'dark','x') for s in(-1,1)]
    for s,q in(('l',1),('r',-1)): P(f'fore_{s}'); x=45*q; rbox((19,21,17),(x,-1,66),'red',2.6); rbox((21,23,4),(x,-1,73.5),'chrome',1); [rbox((3.8,5,7),(x-6.6+4.4*i,-12,62.5),'steel',1) for i in range(4)]; rbox((17,19,3),(x,-1,57),'rubber',.8); lathe([(0,2.4),(8,2.4)],(x,0,74),'steel','z')
def drone(style):
    begin('drone'); P('body')
    if style=='A':
        ball(23,(0,0,45),'teal'); lathe([(-3,23.6),(3,23.6)],(0,0,45),'dark','z',n=64); [bolt((22.9*cos(a),22.9*sin(a),45),'chrome',1.2,(0,pi/2,a),2) for a in np.linspace(0,2*pi,14,endpoint=False)]
        lathe([(0,14),(9,13),(10,14.6),(14,14.6),(14.6,13)],(0,-17,45),'dark',(pi/2,0,0),n=56); lens((0,-31.5,45),10,'chrome','eye'); prism([(-46,58),(-20,60),(-20,62),(-47,60)],30,'teal',bevel=.4).rotation_euler=(0,0,0); OBS[-1].matrix_world=Matrix.Rotation(-pi/2,4,'Z')@Matrix.Scale(-1,4,(1,0,0))@Matrix.Identity(4) if 0 else Matrix.Rotation(pi/2,4,'Z')
        label('HR',13,7,(14,-19.5,58.5),5.6,'cream','ink',tilt=0) if 0 else None
        for x,y in((26,-22),(-26,-22),(26,22),(-26,22)):
            rod((x*.55,y*.55,54),(x*1.12,y*1.12,63),1.8,'steel'); c=(x*1.2,y*1.2,67); lathe([(-5,3.4),(0,4),(3,3)],c,'dark','z'); fan(c,15,'teal')
        wire([(8,18,60),(14,24,66),(24,24,64)],.8); wire([(-8,18,60),(-14,24,66),(-24,24,64)],.8); lathe([(0,3),(2,3),(2,1),(16,.6)],(0,14,64),'dark','z'); ball(1.6,(0,14,81),'ledred')
        lathe([(0,8),(-5,9),(-7,7),(-8,0)],(0,0,23),'dark','z'); rbox((21,1.2,12),(0,-28,68),'dark',.4); label('HR',19,10,(0,-28.8,68),8.4,'cream','ink'); [rod((7*q,-27.6,60),(7*q,-27.6,64),.8,'steel') for q in(-1,1)]
    elif style=='B':
        lathe([(-16,0),(-15,8),(-11,16),(-4,20.4),(4,20.4),(11,16),(15,8),(16,0)],(0,0,45),'steel','z',n=64,bevel=0); lathe([(-1.6,21),(1.6,21)],(0,0,45),'dark','z',n=64); lens((0,-22,47),9.4,'dark','eye',8)
        for x,y in((24,-20),(-24,-20),(24,20),(-24,20)):
            tube([(x*.5,y*.5,50),(x*.9,y*.9,57),(x*1.25,y*1.25,60)],1.5,'dark'); c=(x*1.3,y*1.3,62); lathe([(-3,3),(3,3),(4,1.6)],c,'steel','z'); ring(c,14,'dark'); blades(c,13,'black',3)
        # a shirt collar, a tie and the badge on its string
        lathe([(0,14.6),(4.6,13.2),(5,13.4),(-.4,16.4),(-1,16)],(0,0,30.5),'white','z',n=56,bevel=.1); tie((0,-15.6,31),24,8,'tiered'); tube([(-12,-9,33),(-10,-14,24),(-8.5,-14,16)],.35,'gred'); tube([(-5,-14,33),(-6.5,-14.6,24),(-8.5,-14,16)],.35,'gred'); rbox((8,.6,11),(-8.5,-14,10),'white',.4); text('HR',4.4,(-8.5,-14.5,11.5),'ink'); rbox((5.6,.7,1),(-8.5,-14.1,7.2),'ink',.05)
    else:
        lathe([(-19*sin(a) if a>0 else -13.6*sin(a),24*cos(a)**.9 if abs(a)<1.57 else 0) for a in np.linspace(1.5707,-1.5707,34)],(0,0,45),'gwhite','z',n=80,bevel=0); lathe([(-1.2,24.2),(1.2,24.2)],(0,0,44.6),'gteal','z',n=80); shell([(35,15,4,-18.5),(39,17,5,-19.6),(51,17,5,-18.8),(55,14,4,-15.6)],'screen',p=3); lathe([(0,5.6),(.3,5.6),(.3,4.1),(0,4.1)],(0,-24.4,45.6),'ledteal',(pi/2,0,0),bevel=0); lathe([(0,2),(.3,2),(.3,0)],(0,-24.4,45.6),'ledteal',(pi/2,0,0),bevel=0)
        for x,y in((25,-21),(-25,-21),(25,21),(-25,21)): c=(x*1.2,y*1.2,52); shell([(49.4,4,4,0),(50.4,4.4,4.4,0),(53,4.4,4.4,0),(54,4,4,0)],'gwhite',p=2); OBS[-1].location=(x*1.2,y*1.2,0); ring(c,14.4,'gwhite',2.6); blades(c,13,'gteal',5); tube([(x*.6,y*.6,47),(x*1.0,y*1.0,51),(x*1.2,y*1.2,51.4)],2.2,'gwhite')
        text('HR',5.4,(0,-9.4,57),'gteal',(pi/2-.95,0,0)); lathe([(0,7),(.6,7),(.6,6),(0,6)],(0,0,26),'ledteal',(pi,0,0))
def ring(c,r,m,h=2): lathe([(-h/2,r),(-h/2,r+1.1),(h/2,r+1.1),(h/2,r),(-h/2,r)],c,m,'z',n=56,bevel=.2)
def blades(c,r,m,n):
    for i in range(n): a=2*pi*i/n; o=rbox((r*.95,r*.24,.5),(0,0,0),m,.12); o.matrix_world=Matrix.Translation(c)@Matrix.Rotation(a+.3,4,'Z')@Matrix.Translation((r*.5,0,.6))@Matrix.Rotation(.35,4,'X')
def fan(c,r,m):
    blades(c,r*.92,m,4)
    for dz in(-3.4,3.4):
        for q in(1,.72,.42): tube([(c[0]+r*q*cos(a),c[1]+r*q*sin(a),c[2]+dz*(1.35-.35*q)) for a in np.linspace(0,2*pi,41)],.32,'chrome',smooth=False,k=6)
        for i in range(12): a=2*pi*i/12; tube([(c[0]+r*q*cos(a),c[1]+r*q*sin(a),c[2]+dz*(1.35-.35*q)) for q in(.1,.42,.72,1)],.22,'chrome',smooth=False,k=5)
    ring(c,r,'dark',1.6); [rod((c[0]+r*cos(a),c[1]+r*sin(a),c[2]-3.2),(c[0]+r*cos(a),c[1]+r*sin(a),c[2]+3.2),.4,'chrome',n=8) for a in np.linspace(0,2*pi,8,endpoint=False)]; lathe([(-5.4,2.6),(5.4,2.6),(6,1.6)],c,'brass','z')
def tie(at,l,w,m='gold'):
    m={'tiered':'gred'}.get(m,m); x,y,z=at; k=w/5.4; prism2([(-1.9*k,0),(1.9*k,0),(1.3*k,-3.2*k),(-1.3*k,-3.2*k)],2*k,m,at); prism2([(-1.2*k,-3*k),(1.2*k,-3*k),(w/2,-l+w*.5),(0,-l),(-w/2,-l+w*.5)],1*k,m,at)
def prism2(P_,t,m,at,rot=(pi/2,0,0),bevel=.3): 
    n=len(P_); return put(mesh([(a,b,s*t/2) for s in(1,-1) for a,b in P_],[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]),m,at,rot,bevel)
def riot(style):
    P('shield'); m,edge={'A':('navy','steel'),'B':('clear','black'),'C':('clear','gnavy')}[style]
    secs=[]; 
    for z,w in((10,33),(13,38),(130,40),(137,36),(140,30)): secs.append((z,w))
    A=np.linspace(-1,1,22); f=lambda z,w,d:[V((43+u*w,-20+d-7*(1-u*u),z)) for u in A]
    loft([[*f(z,w,0),*f(z,w,1.4)[::-1]] for z,w in secs],m,bevel=.3)
    out=[V((43-38.6,-19.6,13)),*[V((43+u*38.6,-20.6-7*(1-u*u)+.8,11.4)) for u in A],V((43+38.6,-19.6,13)),V((43+40,-19.6,130)),*[V((43+u*33,-20.6-7*(1-u*u)+.8,139)) for u in A[::-1]],V((43-40,-19.6,130)),V((43-38.6,-19.6,13))]; tube(out,1.5,edge,smooth=False,k=10)
    rbox((22,3,34),(43,-18,76),'black',1.2) if style!='A' else None; tube([(43,-17,90),(43,-10,88),(43,-10,64),(43,-17,62)],1.6,'rubber')
    y=-28.0
    if style=='A':
        rbox((62,1.4,15),(43,y+.8,112),'cream',.5); text('COMPLIANCE',7.4,(43,y-.1,112),'ink'); label('HAVE YOUR FORMS READY',46,5,(43,y+.8,98),2.7,'gold','ink'); [bolt((43+x,-24.0 if abs(x)<30 else -21.6,z),'chrome',1.6) for x in(-34,34) for z in(24,60,96,126)]; rbox((40,2,10),(43,-26.8,58),'dark',.8); rbox((30,3,2.4),(43,-27.6,58),'black',.3); prism2([(-13,0),(13,0),(13,-11),(-13,-11)],.2,'paper',(43,-28.8,57.6),(pi/2-.12,0,0),.02); [rbox((74,2.4,4),(43,-23.4,z),'steel',.6) for z in(20,)]
    elif style=='B': rbox((66,1,14),(43,y+.9,112),'white',.3); text('COMPLIANCE',8,(43,y+.2,112),'ink'); text('HAVE YOUR FORMS READY',3.2,(43,y+.4,101),'white')
    else: text('COMPLIANCE',8.4,(43,y+.4,112),'led',font='/usr/share/fonts/opentype/inter/Inter-Bold.otf'); rbox((56,.5,.8),(43,y+.8,104.6),'led',.1); text('please hold',4.6,(43,y+.4,98.5),'led',font='/usr/share/fonts/opentype/inter/Inter-Regular.otf')
def baton(style):
    P('baton'); m={'A':'steel','B':'black','C':'gwhite'}[style]; x=-43
    lathe([(-34,2.9),(-32,3.3),(8,2.6),(9,3.6),(11,3.6),(12,2.3),(26,2.3),(27,2.9),(29,2.4)],(x,0,72),m,(-pi/2+.0,0,0),n=32,bevel=.2) if 0 else lathe([(-12,2.9),(-11,3.1),(6,2.6),(7,3.8),(9,3.8),(10,2.7),(48,3.5),(50,3.1)],(x,-2,72),m,(pi/2,0,0),n=32,bevel=.2)
    if style=='C': lathe([(11,3.3),(46,3.6)],(x,-2,72),'led',(pi/2,0,0),n=32)
    if style=='A': lathe([(38,6),(39,6.6),(50,6.6),(51,6)],(x,-2,72),'wood',(pi/2,0,0),n=36); lathe([(51,6.2),(52.4,6.2)],(x,-2,72),'gred',(pi/2,0,0),n=36)
def shieldA():
    begin('shield'); bones('shield',1.45); shoes('shield',1.25,'black')
    P('body'); rbox((40,28,10),(0,0,84),'dark',2); rbox((50,36,54),(0,0,115),'navy',1.4)
    for i in range(3): z=99+17*i; rbox((45,3,15.4),(0,-18,z),'navy',.9); rbox((15,1,5),(-9,-19.7,z+2.6),'steel',.3); rbox((13,.6,3.4),(-9,-20.1,z+2.6),'paper',.1); text(('A–F','G–P','DENIED')[i],2.6,(-9,-20.5,z+2.6),'ink'); lathe([(-5,.8),(5,.8)],(10,-22,z+1.6),'chrome','x'); [rod((10+5*s,-19,z+1.6),(10+5*s,-22,z+1.6),.7,'chrome') for s in(-1,1)]
    lathe([(0,2),(1,2),(1.4,1.2)],(20,-19.4,137),'brass',(pi/2,0,0)); [rbox((17,24,7),(32*s,0,140),'navy',2.2,(0,.12*s,0)) for s in(-1,1)]; [rbox((14,4,1.4),(32*s,0,144.2),'gold',.4,(0,.12*s,0)) for s in(-1,1)]
    P('head'); rod((0,0,141),(0,0,149),5,'steel'); rbox((25,24,18),(0,0,157),'cream',2.4); rbox((21,2.4,6),(0,-12,159),'black',.8); rbox((18,1.6,3),(0,-13.2,159),'eye',.6); [rbox((14,1.4,.9),(0,-12.4,151.4+1.7*i),'dark',.2) for i in range(3)]; cap_(165,1,'navy',head=14.5); [lathe([(-1.2,3.6),(1.2,3.2)],(13*s,0,157),'dark','x') for s in(-1,1)]
    for s,q in(('l',1),('r',-1)): P(f'fore_{s}'); hand('shield',s,q,43*q,82,1.05,'dark','steel'); P(f'arm_{s}'); rbox((14,15,15),(42.5*q,0,122),'navy',2); P(f'fore_{s}'); rbox((13,14,14),(43*q,0,95),'navy',2)
    riot('A'); baton('A')
def comb(k,z,r,m='black'):
    for i in range(9): y=(-9+2.6*i)*k; tube([(-r*.95,y,z-5*k),(-r*.72,y-1*k,z+.4*k),(0,y-.6*k,z+2.6*k+.4*sin(i*2)*k),(r*.72,y+.4*k,z+.9*k),(r*1.0,y+1*k,z-3.6*k+sin(i*3)*k)],.85*k,m,k=8,n=30)
def boss_brows(x,y,z,k,m='black'): [rbox((11*k,3.4*k,3*k),(x*s,y,z),m,.8*k,(0,-.3*s,0)) for s in(-1,1)]
def bossA():
    begin('boss'); k=2; bones('boss',2.0); shoes('boss',1.9,'black')
    P('body'); rbox((74,54,16),(0,0,130),'dark',3); rbox((108,74,108),(0,0,196),'char',5); rbox((104,4,104),(0,-37,196),'dark',1.2)
    rbox((86,8,84),(0,-39,198),'char',3); [lathe([(-7,3.4),(7,3.4)],(-45,-41,z),'steel','z') for z in(172,224)]
    lathe([(0,13),(2,14),(3,14),(4,11),(5,11)],(24,-43,206),'chrome',(pi/2,0,0),n=60); lathe([(5,8.6),(10,8),(10.6,6)],(24,-43,206),'black',(pi/2,0,0),n=40); [rbox((.5,.5,2),(24+12.3*sin(a),-46.2,206+12.3*cos(a)),'ink',.05,(0,a,0)) for a in np.linspace(0,2*pi,24,endpoint=False)]
    lathe([(0,4),(10,4),(11,3)],(24,-43,178),'steel',(pi/2,0,0)); [rod((24,-51,178),(24+13*sin(a),-51,178+13*cos(a)),1.5,'chrome') for a in(0,2.1,4.2)]; [ball(2.4,(24+13*sin(a),-51,178+13*cos(a)),'chrome') for a in(0,2.1,4.2)]
    prism2([(-7,0),(7,0),(5,-11),(-5,-11)],7,'red',(-12,-46,246),bevel=1); prism2([(-4.6,-10),(4.6,-10),(11,-74),(0,-86),(-11,-74)],3,'red',(-12,-45.6,246),bevel=.8); label('MANAGER',30,9,(28,-43.8,231),5.4,'brass','ink')
    for s in(-1,1): rbox((44,66,18),(68*s,0,250),'char',5,(0,.1*s,0)); lathe([(-30,13),(-28,15),(24,15),(27,17),(34,17),(35,13.4),(20,13)],(64*s,2,272),'steel',(pi/2,0,0),n=56,bevel=.4); lathe([(0,13),(.1,0)],(64*s,-18,272),'black',(pi/2,0,0),bevel=0); [lathe([(z,15.8),(z+3,15.8)],(64*s,2,272),'brass',(pi/2,0,0),n=56) for z in(-22,8)]; rbox((20,26,10),(64*s,2,258),'dark',2); tube([(64*s,32,272),(64*s,48,270),(50*s,50,240),(40*s,38,220)],5,'rubber',k=16)
    P('head'); rod((0,0,250),(0,0,264),11,'steel'); [wire([(9*s,6,250),(16*s,12,258),(9*s,8,266)],1.4) for s in(-1,1)]
    shell([(262,28,21,0),(266,31,24,0),(302,32,25,0),(309,29,21,2)],'cream',p=6,bevel=1.5); shell([(270,22,12,16),(298,20,10,14)],'cream',p=5); rbox((54,4,38),(0,-24,287),'cream',2.4); 
    o=loft([oval((0,-26.4,287),23*q,15.6*q,(1,0,0),(0,0,1),n=48,p=5) if q>.02 else oval((0,-28.6,287),.3,.3,(1,0,0),(0,0,1),n=48) for q in(1,.98,.7,.4,.01)],'screen',bevel=0); [setattr(v,'co',V((v.co.x,-26.4-2.6*(1-min(1,(abs(v.co.x)/23)**2*.5+(abs(v.co.z-287)/15.6)**2*.5)),v.co.z))) for v in o.data.vertices]
    [rbox((13,1.2,7),(10.5*s,-29.4,287),'eye',.5,(0,-.16*s,0)) for s in(-1,1)]; [rbox((14,1.2,1.6),(0,-28.6,277),'eye',.4)]; boss_brows(11,-28.6,300,1.9); comb(2.1,309,30); [lathe([(0,1.8),(1.6,1.7)],(-18+7*i,-26,267),'dark',(pi/2,0,0),n=20) for i in range(3)]; rbox((5,1.4,2.4),(20,-26,267),'eye',.3)
    for s,q in(('l',1),('r',-1)):
        P(f'arm_{s}'); rbox((36,38,40),(97*q,0,206),'char',5); P(f'fore_{s}'); x=98*q; rbox((42,44,46),(x,0,142),'char',5); rbox((47,48,10),(x,0,116),'cream',2); lathe([(0,2.6),(2,2)],(x,-24,116),'brass',(pi/2,0,0)); hand('boss',s,q,x,104,3.0,'dark','steel')
        P(f'leg_{s}'); rbox((36,40,34),(28*q,0,100),'char',5); P(f'shin_{s}'); rbox((36,40,30),(28*q,0,46),'char',5)
# ═══ B: IN REAL CLOTHES ═══
def recolor(rgb,tie,gain=1.,deep=.7):
    C=lambda h: np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],np.float32)
    def f(a):
        H,Wd=a.shape[:2]; l=a.mean(2); yy,xx=np.mgrid[0:H,0:Wd]; u,v=xx/Wd*500,yy/H*500; d=l<.13; s=np.median(l[(l>.03)&d]); out=a.copy(); out[d]=np.clip(C(rgb)[None]*((l[d]/s)**deep).clip(.45,2.2)[:,None]*gain,0,1)
        k=(v>412)&(u>172)&(u<308); m=l[k&(l>.03)].mean(); out[k]=np.clip(C(tie)[None]*((l[k]/m)**.8)[:,None],0,1)
        t=((abs(u-250)<28)&(v>205)&(v<300)|((v>60)&(v<165)&((abs(u-161)<20)|(abs(u-338)<20))))&~d; out[t]=np.clip((l[t]/.62)**.6*.86,0,1)[:,None]*np.array([1,.985,.95],np.float32); return out
    return f
def skull(z,k,m='steel',face='black'):
    """A plain machine head: skull, jaw, brow."""
    shell([(z,6*k,7*k,1*k),(z+3*k,8*k,9*k,0),(z+10*k,9.6*k,11*k,0),(z+16*k,9.4*k,11.4*k,0),(z+20.5*k,7.6*k,9.4*k,0),(z+22.6*k,4*k,5*k,0)],m,p=2.5,bevel=0,sub=1); shell([(z-1.4*k,4.6*k,3*k,-6*k),(z+1*k,6.6*k,5*k,-6*k),(z+5*k,7.4*k,5*k,-5.6*k)],m,p=2.6,bevel=.3); [rbox((1.0*k,1*k,3*k),((-3.6+1.45*i)*k,-11*k,z+3*k),'black',.2*k) for i in range(6)]; [lathe([(-1.4*k,3.4*k),(1.4*k,3*k)],(9.4*k*s,1*k,z+9*k),'dark','x') for s in(-1,1)]
def neck(z,k): rod((0,1,z-9*k),(0,1,z+3*k),3.4*k,'dark'); [lathe([(0,3.9*k),(1.2*k,3.9*k)],(0,1,z+(-7+2.2*i)*k),'steel','z') for i in range(4)]; [wire([(3.6*k*s,3*k,z-8*k),(6*k*s,5*k,z-3*k),(4*k*s,4*k,z+3*k)],.6*k) for s in(-1,1)]
def flatmat(name,c,rough=.8): 
    m=bpy.data.materials.new(name); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=hx(c); b.inputs['Roughness'].default_value=rough; b.inputs['Sheen Weight'].default_value=.3; t=m.node_tree; n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=1.4; n.inputs['Detail'].default_value=8; u=t.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value=.25; u.inputs['Distance'].default_value=.1; t.links.new(n.outputs[0],u.inputs['Height']); t.links.new(u.outputs[0],b.inputs['Normal']); MAT[name]=m
def rusherB():
    begin('rusher'); flatmat('silk','#c8962a',.45); bones('rusher',.8,'steel','dark',legs=False); shoes('rusher',1.25,'black',cap=None)
    clothes('Business_Male_01','rusher',paint=recolor('#8e1a18','#e0a526',.72),wide=1.,deep=1.12,limb=1.12,rough=.85)
    P('body'); neck(126,.95)
    P('head'); skull(126,1.0,'chrome'); rbox((21,5,6),(0,-9.6,139),'black',2); rbox((18,3,3.2),(0,-11.6,139),'eye',1); headset(126,1)
    for s,q in(('l',1),('r',-1)): P(f'fore_{s}'); hand('rusher',s,q,45*q,70,1.35,'dark','steel'); lathe([(0,6),(4,6.4)],(45*q,0,74),'white','z',n=40)
def headset(z,k): tube([(9.6*k*cos(a),1*k,z+9*k+14.4*k*sin(a)) for a in np.linspace(0,pi,20)],.8*k,'black'); [lathe([(-1.6*k,4*k),(1.6*k,3.6*k)],(11*k*s,1*k,z+9*k),'black','x') for s in(-1,1)]; tube([(-11*k,0,z+7*k),(-11.6*k,-7*k,z+2*k),(-7*k,-13.6*k,z+1.6*k)],.5*k,'black'); ball(1.5*k,(-6.4*k,-14*k,z+1.6*k),'rubber')
def shieldB():
    begin('shield'); bones('shield',.8,'steel','dark',legs=False); shoes('shield',1.2,'black')
    clothes('Security_Male_01','shield',paint=recolor('#2b3d66') if 0 else lambda a: np.clip(a*np.array([.72,.92,1.5],np.float32),0,1),wide=1.0,deep=1.1,limb=1.1,rough=.85)
    P('body'); neck(150,.9); lathe([(0,2.6),(1,2.2),(1.3,0)],(9,-15.5,128),'gold',(pi/2,0,0),n=7) if 0 else None
    P('head'); skull(148,1.0,'steel'); rbox((19,4,5.4),(0,-9.8,161),'black',1.6); rbox((16,2.4,2.8),(0,-11.6,161),'eye',.8); flatmat('capcloth','#1c2b4d',.85); cap_(165.6,.86,'capcloth',head=13)
    for s,q in(('l',1),('r',-1)): P(f'fore_{s}'); hand('shield',s,q,43*q,82,1.05,'dark','steel')
    riot('B'); baton('B')
def bossB():
    begin('boss'); flatmat('silkred','#a01612',.42); bones('boss',1.7,'steel','dark',legs=False); shoes('boss',2.3,'gchar')
    clothes('Business_Male_01','boss',paint=recolor('#383c44','#b3130f'),wide=1.0,deep=1.15,limb=1.15,rough=.88)
    P('body'); neck(258,2.3)
    label('MANAGER',26,8,(34,-37,222),4.8,'brass','ink')
    for s in(-1,1): lathe([(-26,9),(-24,11),(20,11),(23,13),(29,13),(30,10),(16,9.6)],(62*s,6,264),'dark',(pi/2,0,0),n=56,bevel=.4); lathe([(0,9.6),(.1,0)],(62*s,-9,264),'black',(pi/2,0,0),bevel=0); rbox((13,20,14),(62*s,6,252),'steel',2)
    P('head'); mat('bronze','#c08a68',.3,.85,.5,'#d9c0a8',dirt=.45,scale=S); skull(258,2.6,'bronze'); [lens((11*s,-27,289),6.6,'dark','eye',6) for s in(-1,1)]; boss_brows(11.5,-31.5,300.5,2.1); comb(2.1,315,24.5)
    for s,q in(('l',1),('r',-1)): P(f'fore_{s}'); x=98*q; hand('boss',s,q,x,112,2.9,'dark','steel'); lathe([(0,17),(8,17.6)],(x,0,116),'white','z',n=48); lathe([(0,2),(1.4,1.6)],(x+q*0,-17.6,120),'brass',(pi/2,0,0))
# ═══ C: COMPANY PRODUCT ═══
def limbsC(kind,k,m,m2='gwhite',led='led'):
    JT=joints(kind); g=lambda n:JT[n][0]
    def seg(a,b,r0,r1,mm): L=a.z-b.z; c=lambda z:a.lerp(b,(a.z-z)/L); shell([(a.z-L*t,r*.94,r*1.04,0,c(a.z-L*t).x) for t,r in((.1,r0*.8),(.18,r0),(.5,r0*.98),(.86,r1),(.93,r1*.82))],mm,p=2.7,bevel=0,sub=1)
    for s,q in(('l',1),('r',-1)):
        a,f=g(f'arm_{s}'),g(f'fore_{s}'); L=(a-f).length; h=f+V((0,0,-L*.85)); P(f'arm_{s}'); ball(8.6*k,a,m); joint(a+V((q*2*k,0,0)),5*k,14*k,'black','gwhite'); rod(a,f,3.4*k,'rubber'); seg(a,f,6.6*k,5.6*k,m2)
        P(f'fore_{s}'); joint(f,4.6*k,9*k,'black','gwhite'); seg(f,h,7*k,8*k,m); lathe([(0,8.05*k),(1*k,8.05*k)],(h.x,0,h.z+L*.17),led,'z',n=40)
        t,n,o=g(f'leg_{s}'),g(f'shin_{s}'),g(f'foot_{s}'); P(f'leg_{s}'); ball(7*k,t,'black'); rod(t,n,3.6*k,'rubber'); seg(t,n,7.4*k,6.4*k,m2); P(f'shin_{s}'); joint(n,5*k,10*k,'black','gwhite'); seg(n,o,7.4*k,6.6*k,m); rod(n,o,3*k,'rubber')
def fistC(x,q,z,k,m): shell([(z-8*k,6*k,7.4*k,0,x),(z-6*k,8*k,9.4*k,0,x),(z+3*k,8.4*k,9.8*k,0,x),(z+6*k,6*k,7*k,0,x)],m,p=3.0,bevel=0,sub=2); [rbox((3.6*k,3*k,9*k),(x+(-5.7+3.8*i)*k,-9.4*k,z-2*k),'black',1*k) for i in range(4)]
def face(z,w,h,y,kind,k=1,m='led'):
    if kind=='smile': [lathe([(0,2.5*k),(.3,2.5*k),(.3,0)],(5.6*k*s,y,z+2.6*k),m,(pi/2,0,0),bevel=0) for s in(-1,1)]; tube([(6*k*sin(a),y,z-1.2*k-3.4*k*(cos(a)-.2)) for a in np.linspace(-1.2,1.2,20)],.75*k,m)
    elif kind=='flat': [rbox((5.4*k,.6,1.7*k),(5*k*s,y,z+2*k),m,.3) for s in(-1,1)]; rbox((7*k,.6,1.1*k),(0,y,z-3.4*k),m,.3)
    else: [rbox((8*k,.6,3.4*k),(6.4*k*s,y,z),m,.4,(0,-.16*s,0)) for s in(-1,1)]; [rbox((9*k,.6,1.6*k),(6.4*k*s,y,z+5*k),m,.3,(0,-.34*s,0)) for s in(-1,1)]; tube([(5.4*k*sin(a),y,z-9*k+2.4*k*(cos(a)-.2)) for a in np.linspace(-1.1,1.1,16)],.7*k,m)
def rusherC():
    begin('rusher'); limbsC('rusher',1.1,'gred'); P('body'); shell([(58,13,11,0),(64,16,13,0),(80,18,14,0),(100,27,18,-1),(114,31,18,0),(121,24,14,1),(124,12,9,1)],'gred',p=2.9,bevel=0,sub=1); shell([(76,9,3,-13),(84,13,5,-13.4),(104,19,5,-15.6),(113,17,4,-14.4)],'gwhite',p=3.4,bevel=0,sub=1); prism2([(-2.4,0),(2.4,0),(1.8,-4),(4.4,-24),(0,-29),(-4.4,-24),(-1.8,-4)],1.2,'ledgold',(0,-21,112),bevel=.3); text('TODAY ONLY',3.0,(12.6,-21,107),'gred') if 0 else None
    P('head'); rod((0,0,120),(0,0,129),5.4,'rubber'); shell([(126,9,9,0),(128.4,14,13,0),(136,16.4,14.4,0),(144,15,13.4,0),(149.4,9,8,0)],'gwhite',p=2.8,bevel=0,sub=1); shell([(129.6,10,3,-11.4),(131,12.4,4,-11.6),(143,12,4,-11),(145,9,3,-9.6)],'screen',p=4,bevel=.3); face(137.4,0,0,-15.8,'smile',.95,'ledgold'); lathe([(0,1.2),(7,.8)],(8,4,147),'black','z'); ball(1.9,(8,4,155),'ledgold')
    for s,q in(('l',1),('r',-1)): P(f'foot_{s}'); shell([(0,7.4,14,-4,17*q),(2,8.2,15.4,-4,17*q),(7,7.4,12.6,-2.4,17*q),(11,5,7,0,17*q)],'gwhite',p=2.7,bevel=0,sub=1); P(f'fore_{s}'); fistC(45*q,q,63,1.2,'gred')
def shieldC():
    begin('shield'); limbsC('shield',1.05,'gnavy'); P('body'); shell([(78,13,11,0),(85,16,12,0),(100,18,13,0),(122,27,17,0),(136,31,17,0),(143,22,13,1),(146,11,9,1)],'gnavy',p=2.9,bevel=0,sub=1); shell([(100,9,3,-12.4),(108,14,4,-13.6),(128,19,5,-14.4),(134,17,4,-13.4)],'gwhite',p=3.4,bevel=0,sub=1); text('COMPLY',5,(0,-19.6,124),'gnavy'); shell([(92,17.6,13.6,0),(96,18.2,14,0)],'gold',p=2.9)
    P('head'); rod((0,0,142),(0,0,150),5.2,'rubber'); shell([(147,8.4,9,0),(149.4,13,12.6,0),(158,15,13.6,0),(166,14.6,13,0),(168,13,12,0)],'gwhite',p=2.8,bevel=0,sub=1); shell([(150.6,9.4,3,-10.8),(152,11.6,4,-10.9),(163,11.4,4,-10.4),(164.6,9,3,-9.4)],'screen',p=4,bevel=.3); face(158,0,0,-15,'flat',.95,'led'); cap_(166,.95,'gnavy',peak='gchar',head=14.6)
    for s,q in(('l',1),('r',-1)): P(f'foot_{s}'); shell([(0,7,13,-4,16*q),(2,7.8,14.4,-4,16*q),(7,7,11.6,-2.4,16*q),(12,5,7,0,16*q)],'gwhite',p=2.7,bevel=0,sub=1); P(f'fore_{s}'); fistC(43*q,q,75,.95,'gwhite')
    riot('C'); baton('C')
def bossC():
    begin('boss'); limbsC('boss',2.35,'gchar','gchar','ledred'); P('body'); shell([(118,26,20,0),(128,34,25,0),(155,38,27,0),(200,54,36,-2),(232,66,37,0),(247,52,29,2),(254,24,19,2)],'gchar',p=2.9,bevel=0,sub=1); prism2([(-17,0),(17,0),(0,-52)],5,'gwhite',(0,-33,243),(pi/2-.05,0,0),bevel=2); prism2([(-5.6,0),(5.6,0),(4,-9),(11,-72),(0,-84),(-11,-72),(-4,-9)],3,'ledred',(0,-38.6,241),(pi/2-.04,0,0),bevel=.6)
    for s in(-1,1): prism2([(0,0),(20*s,-2),(13*s,-22),(17*s,-26),(0,-62)][::s],3,'gchar',(17*s-14*s*0,-37,243),(pi/2-.05,0,0),bevel=.8) if 0 else None; rod((58*s,2,236),(60*s,2,262),7,'black'); shell([(258,8,24,2,60*s),(262,13,30,2,60*s),(278,13,30,2,60*s),(284,8,24,2,60*s)],'gchar',p=2.6,bevel=0,sub=1); lathe([(0,9),(4,9),(4,7.4),(-6,7)],(60*s,-26,271),'gwhite',(pi/2,0,0),n=48); lathe([(0,7.2),(.1,0)],(60*s,-22,271),'ledred',(pi/2,0,0),bevel=0)
    text('MANAGER',6.4,(34,-38.8,222),'led',font='/usr/share/fonts/opentype/inter/Inter-Bold.otf')
    P('head'); rod((0,0,246),(0,0,262),11,'rubber'); shell([(257,17,18,0),(262,27,25,0),(280,32,28,0),(300,29,26,0),(311,16,15,0)],'gwhite',p=2.8,bevel=0,sub=1); shell([(263,19,6,-21.4),(266,23.6,8,-21.6),(296,22.6,8,-19.6),(300,17,6,-17.6)],'screen',p=4,bevel=.3); face(284,0,0,-29.4,'angry',1.75,'ledred'); comb(1.9,311,26,'gchar')
    for s,q in(('l',1),('r',-1)): P(f'foot_{s}'); shell([(0,17,34,-9,28*q),(4,19,37,-9,28*q),(15,17,30,-5,28*q),(24,12,17,0,28*q)],'gchar',p=2.7,bevel=0,sub=1); P(f'fore_{s}'); fistC(98*q,q,92,2.7,'gchar')
MAKE=dict(rusher=dict(A=rusherA,B=rusherB,C=rusherC),drone={s:(lambda s=s:drone(s)) for s in'ABC'},shield=dict(A=shieldA,B=shieldB,C=shieldC),boss=dict(A=bossA,B=bossB,C=bossC))
