# THE BLASTERS, one function each (docs/design/combat-systems-spec.md, "The five blasters"). hot = how it looks overheated, for pictures.
# part('...') says what the game moves or lights by itself; everything else is one solid body.
import kit; from kit import *
RYE='/usr/share/fonts/truetype/'; import glob; RYE=next((f for f in glob.glob('/usr/share/fonts/**/*',recursive=True)+glob.glob('/root/.fonts/**/*',recursive=True)+glob.glob('/usr/local/share/fonts/**/*',recursive=True) if 'rye' in os.path.basename(f).lower()),None)
def common():
    mat('steel','#5b5f66',.34,1,dirt=.5); mat('dark','#1d1f23',.42,.6,wear=.55,under='#8b8f96'); mat('bright','#b9bec6',.24,1,dirt=.4); mat('brass','#b98a3c',.28,1,dirt=.6,col2='#8a6228'); mat('black','#121315',.7)
# ── A. UNDERHAND: the sword's little brother ──
def A(hot):
    common(); g='#ff4200' if hot else '#19d8e0'; mat('core',g,glow=1.5 if hot else 1.5); mat('lamp',g,glow=1.6)
    P=dict(cream='#c9c4b6',rust='#b5532c',teal='#3e6a6c'); [mat('hull '+k,v,.5,0,wear=1.15,under='#8b8c8e',dirt=.6) for k,v in P.items()]; mat('hazard','#c89a2c',.5,0,wear=1.1,under='#77787a')
    mat('strap','#c4801f',.85,0,dirt=.6,bump=.05)
    Z=9.2; S=-.5; n=6; L=3.9; gap=1.12 if hot else .62; x=3.2; cols=['cream','hazard','rust','cream','teal','cream']
    part('wire'); cyl(1.05,30.4 if GAME else 31,(17.2 if GAME else 17.5,0,Z),'core',bevel=0); part()
    for i in range(n):
        part(f'plate {i+1}'); f=1-.045*i; h,w=3.05*f,1.75*f; sec=[(0,h),(w*.62,h*.86),(w,h*.42),(w,-h*.42),(w*.62,-h*.86),(0,-h),(-w*.62,-h*.86),(-w,-h*.42),(-w,h*.42),(-w*.62,h*.86)]
        flare=.17 if hot else 0
        def ring(a,k=1): return [Vector((a+S*z*k,y*k*(1+flare*(a==x)),Z+z*k*(1+flare*(a==x)))) for y,z in sec]
        o=loft([ring(x),ring(x+L)],'hull '+cols[i] if cols[i]!='hazard' else 'hazard',bevel=.16)
        for s in(-1,1): bolt((x+.75,s*(w+.0),Z+.6),'steel',r=.3); bolt((x+.75+0.0,s*(w+.0),Z-.75),'steel',r=.3) if i%2==0 else None
        if cols[i]=='hazard':
            for j in range(3):
                for s in(-1,1): q=x+.75+j*1.15; prism([(q-S*-1.1,Z+1.12),(q+.55-S*-1.1,Z+1.12),(q+.55+S*1.12+.55,Z-1.12),(q+S*1.12+.55,Z-1.12)][:4],.05,'black',y=s*(w+(.30 if hot else .012)),bevel=0)
        x+=L+gap
    part(f'plate {n+1}'); lathe([(0,1.5),(.2,2.05),(2.2,1.9),(2.4,1.45),(2.4,1.05),(1.2,1.0),(1.2,0)],(x-.3,0,Z),'dark',bevel=.1); part()
    if not GAME: lathe([(0,1.0),(.05,0)],(x+1.0,0,Z),'core',bevel=0)
    # The block everything hangs on, like the sword's guard
    prism([(-4.6,12.4),(3.0,12.7),(4.9,9.4),(4.0,6.1),(-1.6,5.4),(-4.9,7.2)],3.5,'dark',bevel=.35); prism([(-3.4,11.2),(1.6,11.4),(2.2,10.5),(-3.6,10.4)],3.8,'steel',bevel=.12)
    for s in(-1,1): lathe([(-.15,.95),(.15,.95)],(1.4,s*1.85,8.2),'steel','y'); part('lamp'); lathe([(-.12,.62),(.12,.62)],(1.4,s*2.02,8.2),'lamp','y',bevel=.05); part()
    part('vents')
    for i in range(4): prism([(-3.9+i*.85,9.4),(-3.5+i*.85,9.4),(-3.1+i*.85,7.4),(-3.5+i*.85,7.4)],3.56,'core' if hot else 'black',bevel=.03)
    part()
    # Six slits at the back, for the one who holds it
    prism([(-4.66,12.0),(-4.55,12.0),(-4.8,7.5),(-4.95,7.5)],2.9,'black',bevel=0); part('meter'); [box((.14,2.4,.5),(-4.94+(z-7.2)*.058,0,z),'core',(0,.058,0),bevel=0) for z in(7.95+j*.72 for j in range(6))]; part()
    box((1.0,.5,.9),(-3.6,0,12.9),'steel'); box((.7,.45,1.0),(8.2,0,12.5),'steel')
    trigger('steel'); guard('dark')
    grip('strap',[(-6.6,1.9,1.5,-.6),(-4.4,2.0,1.6,-.5),(0,2.0,1.62,0),(3.6,2.1,1.65,.2),(4.6,2.15,1.6,.3)])
    for i in range(8): d=-4.6+i*1.18; loft([oval((-d*.26-.1+.03*q,0,-d-q),2.13,1.75,(1,0,.12),(0,1,.14)) for q in(0,.95)],'strap',bevel=.13)
    prism([(-2.0,-4.4),(1.2,-4.0),(1.0,-6.0),(-.3,-6.7),(-2.7,-6.3)],3.2,'dark',bevel=.3); box((1.9,.35,1.5),(-.2,1.85,.4),'bright',(0,.0,0),bevel=.15); box((1.0,.4,.7),(-.2,1.95,.4),'dark')
# ── B. FORMAL COMPLAINT: a revolver with eight glass cells, one for each shot ──
def B(hot):
    common(); mat('blued','#3c4866',.30,1,wear=.6,under='#8e95a2',dirt=.5); mat('walnut','#5a2f1a',.38,0,dirt=.6,col2='#2e160c',coat=.35,grain=1,scale=1.2); mat('lit','#ff2000' if hot else '#ff8a10',glow=1.5 if hot else 1.3); glass('cell','#cfe4df'); mat('off','#3a4440',.2)
    Z=10.2
    # Barrel, eight sides
    n=8; O=lambda x,r:[Vector((x,r*cos(pi/8+j*pi/4),Z+r*sin(pi/8+j*pi/4))) for j in range(n)]
    loft([O(12,1.75),O(31,1.5)],'blued',bevel=.12); part('window'); lathe([(0,1.15),(.06,0)],(31.0,0,Z),'lit',bevel=0); part(); lathe([(0,1.7),(1.3,1.75),(1.3,1.1),(.6,1.1)],(30.2,0,Z),'brass')
    for x in(13.0,22.5): loft([O(x,1.93),O(x+1.1,1.92)],'brass',bevel=.12)
    tube([(13,0,Z-2.6),(26,0,Z-2.3)],.62,'blued',smooth=False,n=2); lathe([(0,.8),(1.2,.8),(1.5,.4)],(25.6,0,Z-2.3),'brass'); prism([(28.3,Z+1.4),(30.2,Z+1.35),(29.6,Z+2.6),(29.0,Z+2.6)],.4,'brass',bevel=.08)
    # Frame
    prism([(-3.4,Z+1.0),(-2.4,Z+3.6),(1.0,Z+4.15),(12.6,Z+3.9),(13.2,Z+2.0),(11.4,Z+2.9),(2.2,Z+3.1),(1.7,Z-3.2),(11.6,Z-3.3),(13.2,Z-2.0),(13.4,Z-4.0),(11.8,Z-4.7),(1.2,Z-4.9),(-2.2,Z-4.4)],2.6,'blued',bevel=.25)
    prism([(-2.8,Z+.9),(1.8,Z+2.9),(1.8,Z-3.4),(-1.8,Z-3.6)],3.3,'blued',bevel=.4); prism([(11.3,Z+2.7),(13.0,Z+2.2),(13.0,Z-2.4),(11.3,Z-3.1)],3.0,'blued',bevel=.3)
    # Cylinder: glass cells in brass rings, open to the outside
    lathe([(2.3,3.0),(2.5,3.35),(3.5,3.35),(3.7,3.0)],(0,0,Z-.1),'brass'); lathe([(9.3,3.0),(9.5,3.35),(10.6,3.35),(10.8,3.0)],(0,0,Z-.1),'brass'); cyl(1.75,8.0,(6.6,0,Z-.1),'steel')
    pivot('spin',(6.5,0,Z-.1)); pivot('meter',(6.5,0,Z-.1))
    if GAME:
        for j in range(8):
            a=pi/2+j*pi/4; y,z=2.42*cos(a),2.42*sin(a); part('spin'); cyl(.66,5.5,(6.5,y,Z-.1+z),'off',n=12,bevel=0); b=a+pi/8; cyl(.24,6.2,(6.5,2.75*cos(b),Z-.1+2.75*sin(b)),'brass',n=8,bevel=0)
            part('meter'); cyl(.84,5.62,(6.5,y,Z-.1+z),'lit',n=18,bevel=0)
        part()
    for j in range(0 if GAME else 8):
        a=pi/8+j*pi/4; y,z=2.42*cos(a),2.42*sin(a); on=hot or j in(1,2,3); cyl(.42,5.6,(6.5,y,Z-.1+z),'lit' if on else 'off',n=14,bevel=.1); cyl(.80,5.7,(6.5,y,Z-.1+z),'cell',n=20,bevel=0)
        b=a+pi/8; cyl(.24,6.2,(6.5,2.75*cos(b),Z-.1+2.75*sin(b)),'brass',n=10,bevel=0)
    # Hammer, trigger, guard
    prism([(-3.4,Z+1.6),(-2.0,Z+3.4),(-3.6,Z+5.4),(-5.4,Z+5.2),(-5.3,Z+4.5),(-4.2,Z+4.3)],.9,'steel',bevel=.15); trigger('brass',x=4.6,top=5.9); guard('brass',x0=1.0,x1=8.4,top=5.6,low=.9,r=.3)
    for s in(-1,1): bolt((-.6,s*1.75,Z-2.0),'brass',r=.45); bolt((12.2,s*1.6,Z-1.0),'brass',r=.36)
    # Grip: the old curve
    loft([oval(c,a,b,d,(0,1,0),p=2.3) for c,a,b,d in(((-1.2,0,6.6),2.3,1.5,(1,0,-.1)),((-1.3,0,4.2),1.95,1.55,(1,0,-.2)),((-1.5,0,1.2),1.9,1.62,(1,0,-.25)),((-2.4,0,-2.2),2.15,1.68,(1,0,-.35)),((-4.0,0,-5.2),2.6,1.7,(.95,0,-.5)),((-5.2,0,-6.9),2.5,1.55,(.9,0,-.6)))],'walnut',sub=1,bevel=0)
    loft([oval(c,a,b,(.9,0,-.6),(0,1,0),p=2.3) for c,a,b in(((-5.0,0,-6.6),2.62,1.66),((-5.75,0,-7.6),2.3,1.4))],'brass',bevel=.2)
    for s in(-1,1): lathe([(-.1,.85),(.1,.85)],(-1.9,s*1.62,.6),'brass','y'); text('C',.95,(-1.9,s*1.74,.6),'blued',(pi/2,0,0 if s<0 else pi),font=RYE or '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf')
    text('FORMAL COMPLAINT',.80,(18.35,-1.64,Z),'brass',font=RYE or '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'); text('FORMAL COMPLAINT',.80,(18.35,1.64,Z),'brass',(pi/2,0,pi),font=RYE or '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf')
# ── C. SOUP OF THE DAY: a miners' pipe gun, cooled by a flask ──
def C(hot):
    common(); mat('copper','#a65a34',.30,1,dirt=.7,col2='#6a4436'); mat('enamel','#2f6b57',.30,0,wear=.7,under='#8d9296',dirt=.4,coat=.5); mat('leather','#4a2a1a',.62,0,dirt=.6,bump=.05); mat('red','#a8281c',.42,0,wear=.6,dirt=.4); mat('face','#efe8d2',.4,0,dirt=.1); mat('fire','#ff3c00' if hot else '#ff8a20',glow=1.6 if hot else 1.1); mat('iron','#3a3c40',.5,1,wear=.4,under='#9a9da2',dirt=.6); mat('needle','#c0261a',.4)
    Z=9.0
    lathe([(-4,1.9),(24,1.9)],(0,0,Z),'copper'); lathe([(23.6,2.0),(25.2,2.1),(28.5,2.9),(29.6,3.15),(29.8,2.95),(28.4,2.4),(25,1.6),(24.6,0)],(0,0,Z),'copper'); part('window'); lathe([(25.4,1.55),(25.5,0)],(0,0,Z),'fire',bevel=0); part()
    for x in(-4.4,9.6,22.4):
        lathe([(0,3.0),(1.0,3.0)],(x,0,Z),'iron',bevel=.15)
        for j in range(6): a=j*pi/3+.3; bolt((x+1.12,2.5*cos(a),Z+2.5*sin(a)),'steel',r=.36,axis='x')
    # The coil: shows its heat
    part('coil'); k=5.5; tube([(11.8+t*9.6,2.72*cos(2*pi*k*t),Z+2.72*sin(2*pi*k*t)) for t in np.linspace(0,1,90 if GAME else 150)],.44,'fire' if hot else 'copper',smooth=False,k=7 if GAME else 10); part()
    # The flask on top
    lathe([(-9.2,0),(-9.2,2.0),(-8.9,2.35),(-6.2,2.45),(-6.0,2.3)],(0,0,Z+6.5),'bright'); lathe([(-6.0,2.9),(-5.6,3.05),(6.0,3.05),(7.6,2.3),(8.4,1.2),(8.4,0)],(0,0,Z+6.5),'enamel',bevel=.1)
    for x in(-4.8,4.6): lathe([(0,3.12),(.55,3.12)],(x,0,Z+6.5),'bright')
    for x in(-3.0,3.4): box((1.3,1.2,3.0),(x,0,Z+2.6),'iron'); tube([(x,3.2*sin(a),Z+6.5-3.2*cos(a)) for a in np.linspace(-pi,pi,24 if GAME else 40)],.22,'iron',smooth=False,k=5 if GAME else 8)
    text('SOUP',2.3,(0,-3.06,Z+6.6),'face',font=RYE or '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',depth=.03); text('SOUP',2.3,(0,3.06,Z+6.6),'face',(pi/2,0,pi),font=RYE or '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',depth=.03)
    tube([(8.2,0,Z+6.5),(10.4,0,Z+6.4),(11.6,.3,Z+5.0),(11.4,.5,Z+3.2),(11.2,.6,Z+2.0)],.55,'copper'); lathe([(0,.85),(.9,.85)],(8.3,0,Z+6.5),'brass')
    # The gauge, where the shooter sees it
    for s in(-1,): lathe([(-.9,1.75),(.0,1.9),(.35,1.9),(.35,1.62),(.15,1.62)],(6.4,s*2.7,Z+1.4),'brass',(pi/2,0,0)); lathe([(0,1.62),(.05,0)],(6.4,s*2.9,Z+1.4),'face',(pi/2,0,0),bevel=0); an=0 if GAME else -.7 if hot else 2.3; part('needle'); pivot('needle',(6.4,-3.0,Z+1.4)); prism([(6.4-.12*sin(an),Z+1.4+.12*cos(an)),(6.4+1.4*cos(an),Z+1.4+1.4*sin(an)),(6.4+.12*sin(an),Z+1.4-.12*cos(an))],.05,'needle',y=s*3.0,bevel=0); part()
    for j in range(7): a=2.6-j*.55; box((.35,.05,.08),(6.4+1.3*cos(a),-2.98,Z+1.4+1.3*sin(a)),'needle' if j>4 else 'black',(0,-a,0),bevel=0)
    tube([(6.4,-1.2,Z+.6),(6.4,-2.0,Z+1.2)],.5,'brass',n=8)
    # A valve wheel, and the whistle
    tube([(-2.2+1.35*cos(a),3.4,Z+1.35*sin(a)) for a in np.linspace(0,2*pi,24 if GAME else 40)],.26,'red',smooth=False,k=6 if GAME else 8); [tube([(-2.2,3.4,Z),(-2.2+1.35*cos(a),3.4,Z+1.35*sin(a))],.16,'red',smooth=False,n=2) for a in(0,pi*2/3,pi*4/3)]; tube([(-2.2,1.5,Z),(-2.2,3.7,Z)],.3,'steel',smooth=False)
    lathe([(0,.55),(1.4,.55),(1.5,.8),(2.6,.8),(3.0,.3)],(1.0,1.2,Z+1.5),'brass','z')
    # Handle
    prism([(-4.0,7.2),(8.2,7.2),(7.6,5.9),(1.6,5.6),(-3.6,5.2)],2.4,'iron',bevel=.25); trigger('steel',top=6.1); guard('iron',top=6.0,low=1.2)
    grip('iron',[(-6.4,1.5,1.2,-1.0),(5.6,1.5,1.2,.1)]); [loft([oval((-d*.26-.2+.05*q,0,-d-q),2.05,1.78,(1,0,.18),(0,1,.1)) for q in(0,.86)],'leather',bevel=.16) for d in np.arange(-4.9,4.4,1.02)]
    lathe([(0,1.6),(.5,1.9),(1.2,1.9),(1.5,1.4)],(-1.4,0,-6.9),'brass','z')
# ── D. RETURN TO SENDER: a parcel scanner that has had enough ──
def D(hot):
    common(); mat('shell','#d8d6cc',.45,0,wear=.6,under='#8f8d86',undermetal=0,dirt=.4); mat('bumper','#d8621e',.6,0,wear=.3,under='#7a3a1a',undermetal=0,dirt=.4); mat('rubber','#26282c',.8,0,dirt=.4); mat('scan','#ff2200' if hot else '#ff1f50',glow=1.7 if hot else 1.5); mat('lcd','#ff5a2a' if hot else '#b8f06a',glow=1.8); mat('lcdoff','#16210e',.2); mat('lcd off','#3a4a22',.4); mat('paper','#f1ead8',.7,0,dirt=.1); mat('conev','#24507a',.45,0,wear=.75,under='#d8d6cc',undermetal=0)
    Z=9.6
    prism([(-5.6,Z+1.8),(-3.8,Z+3.4),(13,Z+3.6),(21,Z+4.4),(24.4,Z+4.0),(24.4,Z-3.2),(20.5,Z-3.7),(12,Z-2.6),(8.6,Z-3.6),(-2.2,Z-3.8),(-5.2,Z-1.6)],5.4,'shell',bevel=.7,seg=5,taper=lambda x,z:1.28 if x>19 else 1.0 if x>10 else .86)
    prism([(22.6,Z+4.9),(26.2,Z+4.3),(26.2,Z-3.6),(22.6,Z-4.1)],7.7,'bumper',bevel=.75,seg=5); box((.5,6.2,6.0),(26.1,0,Z+.3),'black',bevel=.4); part('window'); box((.3,5.5,1.1 if not hot else 2.6),(26.35,0,Z+.3),'scan',bevel=.1); part()
    for z in(-1.7,2.3): box((.3,5.5,.18),(26.32,0,Z+z),'scan' if hot else 'steel',bevel=0)
    for s in(-1,1): prism([(1.6,Z+1.7),(18.0,Z+1.9),(17.2,Z-.6),(2.4,Z-.8)],.84,'conev',y=s*2.72,bevel=.08); text('RETURN TO SENDER',1.22,(9.7,s*3.16,Z+.58),'paper',(pi/2,0,0 if s<0 else pi)); [box((2.4,.16,.50),(20.0,s*3.33,Z+1.8-j*.85),'black',(0,.12,0),bevel=.05) for j in range(4)]; part('vents'); [box((2.1,.25,.30),(20.0,s*3.37,Z+1.8-j*.85),'scan' if hot else 'black',(0,.12,0),bevel=.06) for j in range(4)]; part()
    for s in(-1,1): [bolt((x,s*2.72,z),'steel',r=.3) for x,z in((-3.0,Z+1.9),(11.0,Z-2.0))]
    # The label printer on top: every bolt comes with paperwork
    prism([(2.6,Z+3.2),(3.0,Z+6.6),(9.4,Z+6.8),(11.8,Z+3.4)],4.2,'rubber',bevel=.45); cyl(2.15,3.3,(5.9,0,Z+6.0),'paper','y',bevel=.05); cyl(.7,3.5,(5.9,0,Z+6.0),'bumper','y'); prism([(9.0,Z+6.3),(10.6,Z+6.9),(11.2,Z+4.6),(10.4,Z+4.4)],4.0,'bumper',bevel=.25)
    part('label'); lab=[(10.8,Z+5.9),(12.6,Z+6.3),(14.6,Z+6.2),(16.4,Z+5.4),(17.4,Z+4.9)]; V=[(x,y,z) for x,z in lab for y in(-1.55,1.55)]; put(mesh(V,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(4)]),'paper',bevel=0)
    for j in range(11): box((1.5,.10+.10*(j*7%3),.03),(13.6,-1.15+j*.22,Z+6.36),'black',bevel=0)
    part()
    # The little screen looks back at the shooter
    prism([(-5.9,Z+1.5),(-3.7,Z+4.2),(-2.0,Z+4.4),(-2.0,Z+1.0),(-4.4,Z-.2)],4.0,'rubber',bevel=.35); fr=(0,math.atan2(2.2,2.7)-pi/2,0)
    box((2.7,3.0,.1),(-4.95,0,Z+2.95),'lcdoff',(0,-.887,0),bevel=.04)
    for j in range(8): box((.10,.26,.05),(-5.03,-1.12+j*.32,Z+2.97),'lcd off',(0,-.887,0),bevel=0)
    part('meter')
    for j in range(8): box((1.7 if GAME else .42 if j<(8 if hot else 3) else .10,.26,.06),(-5.05,-1.12+j*.32,Z+2.98),'lcd',(0,-.887,0),bevel=0)
    part()
    trigger('bumper',x=5.0,top=6.3); guard('rubber',x0=1.8,x1=8.2,top=6.2,low=1.2,r=.42)
    loft([oval(c,a,b,(1,0,.05),(0,1,0),p=2.7) for c,a,b in(((.0,0,6.8),2.7,2.0),((-.2,0,4.4),2.05,1.75),((-.6,0,1.0),2.15,1.8),((-1.3,0,-2.6),2.2,1.85),((-1.9,0,-5.6),2.5,2.1),((-2.1,0,-6.6),2.4,2.0))],'rubber',sub=1,bevel=0); [box((.3,3.3-.1*j,.35),(1.62-j*.28,0,3.8-j*1.05),'black',(0,.25,0),bevel=.1) for j in range(6)]
    loft([oval((-2.0-.1*q,0,-6.2-q),2.7,2.25,(1,0,.05),(0,1,0),p=2.7) for q in(0,1.0)],'bumper',bevel=.3)
    k=9; tube([(-2.2-t*3.4+.75*cos(2*pi*k*t),.75*sin(2*pi*k*t),-7.4-t*5.2) for t in np.linspace(0,1,100 if GAME else 220)],.24,'rubber',smooth=False,k=6 if GAME else 8)
    prism([(-3.4,Z-1.3),(-.6,Z-1.3),(-.6,Z-3.0),(-3.4,Z-3.0)],.06,'bumper',y=-2.36,bevel=0); text('FRAGILE',.62,(-2.0,-2.42,Z-2.15),'paper')
# ── E. KIND REGARDS: from Head Office, with a smile ──
def E(hot):
    common(); mat('chrome','#d9dde2',.08,1,dirt=.25); mat('ivory','#e9dfc6',.22,0,dirt=.25,coat=.8); mat('teal','#1f6a6a',.2,0,dirt=.25,coat=.9); mat('gold','#d6a648',.16,1,dirt=.35); mat('ring','#ff2e00' if hot else '#ff9c20',glow=1.6 if hot else 1.2); glass('bulb','#ffe9c8',.4)
    Z=9.6
    lathe([(-9.0,0)]+curve([(-8.9,.5),(-7.6,1.75),(-5.0,2.95),(-1.6,3.7),(2.6,3.9),(6.0,3.5),(9.0,2.75),(11.4,2.0)],18 if GAME else 40)+[(11.4,0)],(0,0,Z),'teal',n=36 if GAME else 72,bevel=0); lathe([(2.0,3.98),(2.3,4.12),(3.5,4.12),(3.8,3.98)],(0,0,Z),'gold',n=56); lathe([(-9.9,0),(-9.7,.5),(-8.9,.8),(-8.5,.95)],(0,0,Z),'gold')
    lathe([(11.0,1.15),(28.2,.85)],(0,0,Z),'chrome'); lathe([(10.8,2.2),(11.6,2.2)],(0,0,Z),'gold')
    for i,(x,R) in enumerate(((13.4,3.3),(16.6,2.85),(19.6,2.4),(22.4,1.95))): lathe([(0,R*.5),(.12,R),(.62,R),(.74,R*.5)],(x,0,Z),'chrome',n=48,bevel=.1); (lathe([(.9,R*.45),(1.5,R*.45)],(x,0,Z),'black',bevel=0,n=24),part('meter'),tube([(-6.9,2.28*cos(a),Z+2.28*sin(a)) for a in np.linspace(pi/2-i*pi/2-.12,pi/2-(i+1)*pi/2+.12,12)],.30,'ring',smooth=False,n=12)) if GAME else 0; lathe([(.85,R*.50),(1.55,R*.50)] if GAME else [(.9,R*.46),(1.5,R*.46)],(x,0,Z),'ring',bevel=0,n=28 if GAME else 40); part()
    lathe([(27.4,1.0),(28.0,1.35),(28.6,1.3)],(0,0,Z),'gold'); part('window'); lathe([(28.4,.0)]+curve([(28.4,1.0),(29.2,1.55),(30.4,1.75),(31.6,1.4),(32.25,.7),(32.4,.05)],12 if GAME else 30),(0,0,Z),'bulb',n=24 if GAME else 56,bevel=0); part()
    if not GAME: lathe(curve([(28.6,.3),(29.6,.62),(30.6,.5),(31.2,.05)],20),(0,0,Z),'ring',bevel=0)
    # The fin, and two smaller ones
    fin=[(-7.4,2.0),(-5.8,3.3),(-1.0,6.9),(1.4,7.4),(.6,5.6),(1.0,3.6)]; prism([(x,Z+z) for x,z in fin],.8,'chrome',bevel=.3)
    for s in(-1,1): o=prism([(x*.8-1.2,z*.72+.6) for x,z in fin],.6,'chrome',bevel=.22); o.location=(0,0,Z); o.rotation_euler=(s*pi*.62,0,0)
    # A smile, and a dial that only goes up
    for s in(-1,1): lathe([(-.1,1.35),(.25,1.35),(.25,1.12),(.12,1.12)],(-1.6,s*3.62,Z+.3),'gold','y' if s>0 else (pi/2,0,0)); lathe([(0,1.12),(.05,0)],(-1.6,s*3.76,Z+.3),'ivory','y' if s>0 else (pi/2,0,0),bevel=0); tube([(-1.6+.62*cos(a),s*3.84,Z+.4+.62*sin(a)) for a in np.linspace(pi*1.12,pi*1.88,16)],.09,'black',smooth=False,k=6); [lathe([(0,.13),(.05,0)],(-1.6+q*.32,s*3.84,Z+.72),'black','y' if s>0 else (pi/2,0,0),bevel=0) for q in(-1,1)]
    prism([(-3.4,7.4),(8.0,7.6),(7.2,5.9),(2.0,5.7),(-3.0,5.2)],2.2,'chrome',bevel=.4); trigger('gold',top=6.3); guard('gold',top=6.2,low=1.4,r=.3)
    loft([oval(c,a,b,(1,0,.0),(0,1,0),p=2.3) for c,a,b in(((-.6,0,6.2),2.3,1.4),((-.4,0,3.8),1.9,1.5),((-.8,0,.4),2.05,1.62),((-1.9,0,-3.2),2.15,1.62),((-3.0,0,-6.0),2.5,1.6),((-3.3,0,-6.8),2.4,1.45))],'ivory',sub=1,bevel=0); loft([oval((-3.35-.15*q,0,-6.6-q),2.62-.3*q,1.66-.25*q,(1,0,0),(0,1,0),p=2.3) for q in(0,.9)],'gold',bevel=.2)
    for s in(-1,1): lathe([(-.1,.5),(.1,.5)],(-.7,s*1.6,.4),'gold','y'); tube([(1.0,s*1.02,3.6),(.2,s*1.62,.6),(-1.4,s*1.66,-3.0),(-3.2,s*1.62,-5.6)],.13,'gold',k=8)
ALL=dict(A=A,B=B,C=C,D=D,E=E)
