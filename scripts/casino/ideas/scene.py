# SCENE: python3 scene.py <A|B|C> <way|floor|pit|...> <samples> <percent>
from pics import *
import time; t0=time.time(); L,VIEW,SAM,PCT=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); A,B,Cc,D=L=='A',L=='B',L in 'CD',L=='D'
pick=lambda a,b,c,d=None: a if A else b if B else d if D and d is not None else c
# ── materials ──
plain('gold',pick('#c8964a','#a87a34','#dca94c'),pick(.18,.34,.2),1,noise=pick(6,9,4)); plain('chrome','#c9c9d2',.1,1,noise=5); plain('dark','#0c0910',.25,0,coat=.6,noise=3); plain('black','#050407',.12,0,coat=1,noise=2.5)
plain('cream','#e6dcc4',.5,noise=6); plain('red','#8c1626',.35,coat=.4,noise=4); plain('blue','#1c2468',.35,coat=.4,noise=4); plain('leafgreen','#1f5a2c',.45); plain('water','#0f5a78',.03,coat=1); plain('glassy','#eef2ff',.03,coat=1); M['glassy'].node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value=.0
scan('leather','leather_red_02',.7,rough=.8,bump=.4,bright=1,tint='#d0a0a0') ; scan('velvet','velour_velvet',.9,tint=pick('#a01648','#a81c38','#b0142c'),gray=True,bright=1.25,rough=1,bump=.15); vb=M['velvet'].node_tree.nodes['Principled BSDF']; vb.inputs['Sheen Weight'].default_value=.25; vb.inputs['Sheen Tint'].default_value=(.9,.1,.2,1); vb.inputs['Specular IOR Level'].default_value=.15
plain('felt','#0f6a3c',.95,sheen=.15); scan('walnut','dark_paneled_wood',1.9,rough=.8,bump=.3,coat=.35,coatr=.18,tint='#c08a6a',bright=1.5); scan('wood','black_walnut_veneer_01',1.3,rough=.7,coat=.6,coatr=.12,tint='#8a5c48',bright=1.15)
pic('damask0',damask(),rough=.75); scan('damask','floral_jacquard',1,rough=1); boxpic('damask',damask(),1.5,.7); scan('marble','marble_mosaic_tiles',1.2,rough=.5,coat=.4); scan('pave',pick('painted_concrete','checkered_pavement_tiles','checkered_pavement_tiles'),pick(3.5,2.4,2.4),tint=pick('#6a5a8a','#9a7a90','#d0b8b0'),gray=True,bright=pick(.42,.8,1.1),rough=.8,bump=.5,wet=pick(1,.25,.3)); scan('rock','rock_embedded_concrete',13,tint='#8a70b8',gray=True,bright=1.15,rough=1,bump=1)
def stone(name,base,vein,rough,tile=0,scale=.55,strong=.8):
    m,t,b=new(name); N=t.nodes.new; K=t.links.new; g=N('ShaderNodeNewGeometry'); n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=12; n.inputs['Distortion'].default_value=1.2; K(g.outputs['Position'],n.inputs['Vector']); r=N('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.455; e[1].position=.5; e[0].color=e[1].color=(0,0,0,1); q=e.new(.485); q.color=(strong,)*3+(1,); K(n.outputs[0],r.inputs[0]); x=N('ShaderNodeMix'); x.data_type='RGBA'; x.inputs[6].default_value=(*rgb(base),1); x.inputs[7].default_value=(*rgb(vein),1); K(r.outputs[0],x.inputs[0]); K(x.outputs[2],b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=.5; b.inputs['Coat Roughness'].default_value=.03; M[name]=m
stone('stone',pick('#15111c','#cfc0a4','#e4d6ba'),pick('#6a5a8a','#8a7458','#a58a62'),.16); stone('stone2',pick('#1c0a18','#3a1a20','#5c1220'),pick('#b06a90','#8a5a50','#c08a70'),.14)
NEONS=dict(pink='#ff2f86',lilac='#8a4cff',cyan='#28c8ff',amber='#ff8a2a',green='#1fd07a',redn='#ff2a2a',white='#ffe2b8'); [light('n-'+k,v,pick(6 if k=='green' else 11,11,9),.12) for k,v in NEONS.items()]
light('bulb','#ffb45a',pick(26,34,26),.25); plain('deadbulb','#6a5a48',.15,coat=1); light('bulblet','#ffd9a0',13,.3); light('halo','#ff9a3a',5,.05); plain('letterred','#5a0c18',.4,coat=.4); plain('goldlit','#ffcf78',.3,.6,glow=.55); light('bulbpink','#ff8ab8',22,.2); light('screen','#ffe8c0',2.4); light('candle','#ffb060',30,.3); light('crystal','#ffd9a0',7,.5); plain('bead','#fff6e8',.02,.0,coat=1)
if Cc or B:
    b=M['bead'].node_tree.nodes['Principled BSDF']; b.inputs['Transmission Weight'].default_value=.55; b.inputs['IOR'].default_value=1.6; b.inputs['Emission Color'].default_value=(1,.7,.4,1); b.inputs['Emission Strength'].default_value=.35
wall=pick('black','damask','stone'); cloth='velvet'
# ── the floor ──
def flat(name,pics,w,d,x,y,z,rough,coat,metal=True,disc=0,bumpy=False):
    f,g=pics; m,t,b=new(name); N=t.nodes.new; K=t.links.new; n=N('ShaderNodeTexImage'); n.image=bpy.data.images.load(f); K(n.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.03; 
    if metal: k=N('ShaderNodeTexImage'); k.image=bpy.data.images.load(g); k.image.colorspace_settings.name='Non-Color'; K(k.outputs[0],b.inputs['Metallic'])
    if A:
        nn=N('ShaderNodeTexNoise'); nn.inputs['Scale'].default_value=.45; nn.inputs['Detail'].default_value=6; gg=N('ShaderNodeNewGeometry'); K(gg.outputs['Position'],nn.inputs['Vector']); s=N('ShaderNodeMapRange'); s.inputs[1].default_value=.42; s.inputs[2].default_value=.58; s.inputs[3].default_value=.16; s.inputs[4].default_value=.02; K(nn.outputs[0],s.inputs[0]); K(s.outputs[0],b.inputs['Coat Roughness']); b.inputs['Coat IOR'].default_value=1.8
    if bumpy: b.inputs['Sheen Weight'].default_value=.25; w1=N('ShaderNodeTexNoise'); w1.inputs['Scale'].default_value=160; gg=N('ShaderNodeNewGeometry'); K(gg.outputs['Position'],w1.inputs['Vector']); q=N('ShaderNodeBump'); q.inputs['Strength'].default_value=.5; q.inputs['Distance'].default_value=.006; K(w1.outputs[0],q.inputs['Height']); K(q.outputs[0],b.inputs['Normal'])
    M[name]=m
    if disc:
        n_=96; me=bpy.data.meshes.new('d'); me.from_pydata([(disc*math.cos(2*math.pi*i/n_),disc*math.sin(2*math.pi*i/n_),0) for i in range(n_)],[],[tuple(range(n_))]); u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',[c for i in range(n_) for c in(.5+.5*math.cos(2*math.pi*i/n_),.5+.5*math.sin(2*math.pi*i/n_))]); ob(me,name,Matrix.Translation((x,y,z)))
    else: quad([(x-w/2,y-d/2,z),(x+w/2,y-d/2,z),(x+w/2,y+d/2,z),(x-w/2,y+d/2,z)],name)
flat('floor',casino_floor(L),34.4,38,0,3,.012,pick(.2,.95,.16),pick(1,0,.6),not B,bumpy=B)
flat('wheelfloor',roulette(L),0,0,0,34,.03,pick(.16,.4,.16),pick(1,.5,.6),True,disc=11.6)
box((40,28,.02),(0,35.5,.01),pick('stone','walnut','stone2'),cut=0); box((260,260,.02),(0,0,-.02),'pave',cut=0)
def curtain(x0,x1,y,z0,z1,face=-1,axis='x',folds=3.2,amp=.09,mat='velvet'):
    n=int(abs(x1-x0)*folds*10); V=[];F=[]
    for i in range(n+1):
        x=x0+(x1-x0)*i/n; w=amp*math.sin(x*folds*6.28/1.0)+amp*.35*math.sin(x*9.1)
        for z,k in((z0,1.25),(z0+(z1-z0)*.5,1),(z1,.55)): p=(x,y+face*(.1+w*k),z); V.append(p if axis=='x' else (p[1],p[0],z))
    for i in range(n): 
        for j in(0,1): F.append((i*3+j,i*3+3+j,i*3+4+j,i*3+1+j))
    me=bpy.data.meshes.new('cu'); me.from_pydata(V,[],F); ob(me,mat,smooth=True)
def bulbs(pts,r=.06,dead=.0,mat='bulb'):
    q=random.Random(len(pts)); a=[p for p in pts if q.random()>=dead]; b=[p for p in pts if p not in a]; many(small_ball(r),a,mat); b and many(small_ball(r),b,'deadbulb')
def column(x,y,h,r=.34):
    with at(x,y): box((r*2.7,r*2.7,.35),(0,0,.175),'stone2'); lathe([(r*1.25,.35),(r*1.3,.45),(r*1.05,.52),(r,.6),(r*.9,h-.55),(r*.98,h-.5),(r*1.3,h-.3),(r*1.45,h-.12),(r*1.45,h)],(0,0,0),'stone',40); ring(r*1.02,.045,(0,0,h-.52),'gold'); ring(r*1.16,.05,(0,0,.5),'gold')
def longwall(s):
    """The side walls of the casino floor, x = +-17.2."""
    x=s*17.2; X=s*16.9
    box((.5,38,4.6),(x,3,2.3),wall if not Cc else 'stucco' if D else 'stone2')
    if A:
        for i in range(39): y=-15.5+i*.98; box((.1,.07,3.5),(X+.0,y,2.5),'gold' if i%4==0 else 'dark',cut=.01)
        for z,c in((4.35,'n-pink'),(4.15,'n-lilac'),(.5,'n-cyan')): tube([(X-s*.1,-15.8,z),(X-s*.1,21.6,z)],.028,c)
        for i in(1,4):  # zigzags of glass
            y=-11+i*6.1; tube([(X-s*.12,y-1.6,1.5),(X-s*.12,y-.8,3.2),(X-s*.12,y,1.5),(X-s*.12,y+.8,3.2),(X-s*.12,y+1.6,1.5)],.03,('n-pink','n-cyan','n-lilac')[i%3])
        box((.7,38,.16),(x,3,4.68),'gold')
    if B:
        box((.14,38,1.25),(X,3,.62),'walnut'); box((.2,38,.1),(X,3,1.3),'gold'); box((.2,38,.24),(X,3,.12),'wood'); box((.9,38,.3),(x,3,4.72),'gold',cut=.06); box((.3,38,.14),(X,3,4.45),'wood')
        bulbs([(X-s*.1,-15.7+i*.5,4.45) for i in range(75)],.05,.22)
        for i in range(6):
            y=-13+i*6.4; box((.26,.62,4.5),(X,y,2.25),'wood'); 
            with at(X-s*.2,y,2.55): cyl(.05,.3,(0,0,0),'gold'); lathe([(.05,0),(.15,.06),(.2,.24),(.19,.24),(.14,.07)],(0,0,.1),'cream',20); ball(.07,(0,0,.24),'bulb'); lamp((-s*.25,0,.4),'#ff9a4a',55,.12)
    if D: arcade(s,x,X)
    elif Cc:
        for i in range(7): column(X-s*.15,-15.2+i*6.1,4.5,.3)
        for i in range(6): curtain(-14.9+i*6.1,-9.4+i*6.1,X,.1,4.35,-s,'y'); lamp((X-s*.9,-12.15+i*6.1,.25),'#ffb060',60,.2)
        box((1.1,38,.34),(x-s*.1,3,4.75),'stone',cut=.05); box((1.2,38,.08),(x-s*.1,3,4.98),'gold')
def rope(x0,y0,x1,y1,z=.9):
    tube([(x0+(x1-x0)*t/12,y0+(y1-y0)*t/12,z-.22*(1-(t/6-1)**2)) for t in range(13)],.028,'velvet')
def post(x,y): lathe([(.19,0),(.19,.03),(.08,.07),(.032,.1),(.032,.92),(.05,.94),(.055,.97),(.035,1.0),(.05,1.04),(.0,1.09)],(x,y,0),'gold',24)
def fountain(x,y,r,coin=False):
    with at(x,y):
        lathe([(r*.96,0),(r,.06),(r*.97,.12),(r*.94,.4),(r,.48),(r*1.02,.56),(r*.9,.57),(r*.88,.5),(r*.86,.1)],(0,0,0),'stone' if not A else 'black',64); cyl(r*.88,.02,(0,0,.46),'water',cut=0,n=64)
        lathe([(.36,.4),(.3,.5),(.17,.6),(.13,.9),(.2,1.25),(.3,1.38),(.85,1.55),(.9,1.62),(.84,1.62),(.3,1.5),(0,1.5)],(0,0,0),'stone' if not A else 'chrome',48); cyl(.82,.01,(0,0,1.6),'water',cut=0,n=48)
        q=random.Random(5); pts=[]
        for i in range(16):
            a=i/16*6.283; tube([((.86+.16*t)*math.cos(a),(.86+.16*t)*math.sin(a),1.62-1.16*t*t) for t in [k/8 for k in range(9)]],.012,'glassy',res=1)
        for i in range(120): a=q.random()*6.28; b=.3+q.random()*(r*.55); cyl(.06,.012,(b*math.cos(a),b*math.sin(a),.475),'gold',(q.random()*.3,q.random()*.3,0),12,cut=0)
        if A: ring(r*1.0,.025,(0,0,.52),'n-cyan'); ring(.9,.02,(0,0,1.66),'n-pink')
        lamp((0,-r*.5,.9),pick('#28c8ff','#ffb060','#ffd090'),pick(60,30,60),.2)
        if coin: 
            cyl(.07,.7,(0,0,1.95),'gold'); cyl(.78,.14,(0,0,2.85),'gold',(math.pi/2,0,-.35),64); ring_=None
            with at(0,0,2.85,-.35): letters('9',SER,1.15,(0,-.1,.0),'halo' if not A else 'n-pink',depth=.02); (A or lamp((0,-1.6,-.2),'#ffc880',60,.2)); tube([(.66*math.cos(a/48*6.283),-.085,.66*math.sin(a/48*6.283)) for a in range(48)],.022,'gold' if not A else 'n-pink',True)
pic('reels',reels(),glow=pick(2.0,1.5,1.4),rough=.1,coat=1); pic('card',card(),rough=.4,coat=.3)
def label(key,text,w,h,x,y,z,yaw=0,style='plate',ff=None,tone='n-pink'):
    """One sign in three trades: bent glass, painted board with bulbs, or gilded letters on stone."""
    with at(x,y,z,yaw):
        n=len(text.split('\n')); 
        if A:
            box((w,.1,h),(0,.06,0),'black',cut=.03); s=min(h*.72/n,w*1.62/max(len(t) for t in text.split('\n')))
            for i,t in enumerate(text.split('\n')): letters(t,INTER,s,(0,-.04,((n-1)/2-i)*h*.44),(tone,'n-cyan')[i%2],tubes=max(.006,s*.018))
            tube([(-w/2+.06,-.02,-h/2+.06),(w/2-.06,-.02,-h/2+.06),(w/2-.06,-.02,h/2-.06),(-w/2+.06,-.02,h/2-.06)],.014,'n-lilac',True)
        elif B:
            p=words(f'{key}-B',text,w,h,SANS if n==1 else SLAB,(244,222,170),(104,22,38),border=(206,160,80)); M.get(f'{key}') or pic(key,p,glow=.8,rough=.5); box((w+.12,.1,h+.12),(0,.06,0),'gold',cut=.03); sheet(w,h,(0,0,0),key); bulbs([(-w/2+w*i/max(2,int(w/.3)),-.05,s_*(h/2+.03)) for i in range(int(w/.3)+1) for s_ in(-1,1)],.032,.25)
        else:
            box((w,.12,h),(0,.06,0),'stone2',cut=.03); s=min(h*.66/n,w*1.75/max(len(t) for t in text.split('\n')))
            for i,t in enumerate(text.split('\n')): (letters(t,SER,s*1.15,(0,-.012,((n-1)/2-i)*h*.44),'halo',offset=s*.016),letters(t,SER,s*1.15,(0,-.04,((n-1)/2-i)*h*.44),'goldlit',depth=.01))
            for q in(-1,1): box((w+.1,.16,.05),(0,.05,q*h/2),'gold',cut=.012); box((.05,.16,h+.05),(q*w/2,.05,0),'gold',cut=.012)
def palm(x,y):
    with at(x,y,0,x+y):
        if A:
            cyl(.75,.5,(0,0,.25),'black',n=48); ring(.76,.02,(0,0,.5),'n-green'); tube([(.3*math.sin(i*.14),0,.5+i*.46) for i in range(11)],.08,'chrome'); 
            for i in range(8): tube([(.3*math.sin(1.4)+.13*math.cos(a),.13*math.sin(a),.6+.02*j) for j,a in [(j,j*.5+i*.785) for j in range(240)][:235:3]],.012,'n-pink') if i==0 else None
            for i in range(9):
                a=i/9*6.283; P=[(.3+2.5*t*math.cos(a),2.5*t*math.sin(a),5.2+1.0*math.sin(t*2.6)-1.5*t*t) for t in [k/12 for k in range(13)]]; tube(P,.03,'n-green')
                for k in range(3,12,2):
                    p=Vector(P[k]); q=Vector(P[k])-Vector(P[k-1]); s=Vector((-math.sin(a),math.cos(a),0))
                    for e in(-1,1): tube([p,p+s*e*.38*(1-abs(k-6)/9)+q*1.2+Vector((0,0,-.22))],.014,'n-green')
        else:
            (lathe([(.5,0),(.62,.1),(.72,.6),(.8,.72),(.74,.74),(.66,.6)],(0,0,0),'gold',48) if B else lathe([(.5,0),(.55,.12),(.42,.25),(.7,.7),(.78,.78),(.7,.8)],(0,0,0),'stone',48)); cyl(.66,.02,(0,0,.62),'dark',cut=0)
            T=[(.3*math.sin(i*.07),.05*math.sin(i*.2),.6+i*.23) for i in range(21)]; tube(T,.13,'bark'); 
            for i in range(20): ring(.15-.001*i,.03,T[i],'bark',18)
            if B: bulbs([(T[i%21][0]+.18*math.cos(i*.9),T[i%21][1]+.18*math.sin(i*.9),.7+i*.075) for i in range(60)],.028,.3)
            q=random.Random(int(x*9)); V=[];F=[]
            for i in range(17):
                a=i/17*6.283*1.0+q.random()*.3; ln=1.9+q.random()*.6; up=.5+q.random()*.7; side=Vector((-math.sin(a),math.cos(a),0)); P=[Vector((.3+ln*t*math.cos(a),ln*t*math.sin(a),5.3+up*math.sin(t*2.4)-1.9*t*t)) for t in [k/16 for k in range(17)]]; tube(P,.018,'leafgreen',res=1)
                for k in range(2,17):
                    for e in(-1,1):
                        w=.62*math.sin(math.pi*min(1,(k+2)/19))+.05; b=P[k]; d=(P[k]-P[k-1]); tip=b+side*e*w+d*2.2+Vector((0,0,-w*.55)); o=len(V); V+=[tuple(b-d*.28),tuple(b+d*.28),tuple(tip)]; F.append((o,o+1,o+2))
            me=bpy.data.meshes.new('f'); me.from_pydata(V,[],F); ob(me,'leafgreen')
scan('bark','bark_willow' if find('bark_willow','diff') else 'dark_paneled_wood',.8,tint='#9a7a5a',gray=True,bright=1.2,bump=1)
def front():
    for s in(-1,1):
        box((12.4,.8,6),(s*11,-16,3),{'A':'black','B':'damask','C':'stone','D':'stucco'}[L]); box((1.5,1.5,7.6),(s*4.7,-16,3.8),pick('black','wood','stone2','stucco')); 
        if A:
            for i in range(26): box((.06,.12,5.4),(s*(5.6+i*.47),-16.44,3),'gold' if i%5==0 else 'dark',cut=.01)
            for z,c in((6.1,'n-pink'),(5.9,'n-lilac'),(.35,'n-cyan')): tube([(s*5.5,-16.55,z),(s*17.1,-16.55,z)],.032,c)
            for i in range(4):
                x=s*(7.25+i*2.5); tube([(x-.7,-16.56,1.2),(x-.7,-16.56,3.6),(x,-16.56,4.6),(x+.7,-16.56,3.6),(x+.7,-16.56,1.2)],.03,('n-lilac','n-pink')[i%2],True); tube([(x-.45,-16.56,1.5),(x-.45,-16.56,3.5),(x,-16.56,4.2),(x+.45,-16.56,3.5),(x+.45,-16.56,1.5)],.02,'n-amber',True)
            for k in(-1,1): tube([(s*4.7+k*.72,-16.78,.3),(s*4.7+k*.72,-16.78,7.4)],.035,'n-pink')
            for i in range(14): tube([(s*4.7-.5,-16.78,.7+i*.48),(s*4.7,-16.78,.95+i*.48),(s*4.7+.5,-16.78,.7+i*.48)],.022,'n-amber')
            box((1.9,1.9,.3),(s*4.7,-16,7.72),'gold')
        elif B:
            box((12.4,.2,1.4),(s*11,-16.45,.7),'walnut'); box((12.5,.3,.12),(s*11,-16.48,1.45),'gold'); box((12.6,1.3,.35),(s*11,-16,6.1),'gold',cut=.08); bulbs([(s*(5.6+i*.4),-16.68,6.1) for i in range(29)],.06,.25)
            for i in range(5): box((.5,.28,6),(s*(6+i*2.5),-16.48,3),'wood'); box((.62,.36,.2),(s*(6+i*2.5),-16.5,5.7),'gold')
            for i in range(4):
                x=s*(7.25+i*2.5); box((1.5,.12,2.6),(x,-16.45,3.15),'gold',cut=.03); box((1.3,.14,2.4),(x,-16.46,3.15),'gold',cut=.01); sheet(1.28,2.38,(x,-16.54,3.15),f'poster{(i+(s>0)*4)%4}'); bulbs([(x+k*.75,-16.55,1.95+j*.3) for j in range(9) for k in(-1,1)],.03,.3)
            box((1.9,1.9,.45),(s*4.7,-16,7.75),'gold',cut=.08); bulbs([(s*4.7+k*.45,-16.8,.9+i*.42) for i in range(16) for k in(-1,0,1)],.065,.18)
        elif D: villa(s)
        else:
            for i in range(6): column(s*(5.9+i*2.2),-16.75,5.9,.36)
            for i in range(5): curtain(s*(6.3+i*2.2),s*(7.7+i*2.2),-16.42,.05,5.2,-1); lamp((s*(7+i*2.2),-17.3,.3),'#ffb060',110,.15)
            box((12.8,1.9,.7),(s*11,-16.2,6.25),'stone',cut=.04); box((12.9,2.0,.12),(s*11,-16.2,6.66),'gold'); box((12.9,2.0,.06),(s*11,-16.2,5.9),'gold')
            for k in range(7): box((.14,.16,6.6),(s*4.7-.54+k*.18,-16.78,3.6),'gold',cut=.03)
            box((2,2,.45),(s*4.7,-16,7.8),'gold',cut=.06); lathe([(0,0),(.5,.02),(.62,.3),(.5,.62),(.2,.85),(0,.9)],(s*4.7,-16,8.05),'gold',40); lamp((s*4.7,-18.2,.3),'#ffc070',200,.2)
    box((8.4,1.2,.6),(0,-16,6.4),pick('black','wood','stone2','stone'))
    # the big name, the arrow pointing in, and the small print
    with at(0,-16.35,9.2):
        if A:
            box((11,.25,2.2),(0,.2,0),'black',cut=.06); letters('THE GOLDEN EXIT',INTER,1.28,(0,0,-.02),'n-amber',tubes=.03); letters('THE GOLDEN EXIT',INTER,1.28,(0,.02,-.02),'n-pink',tubes=.016,offset=.045)
            for k,c in((0,'n-pink'),(.14,'n-lilac')): tube([(-5.35+k,-.03,-.95+k),(5.35-k,-.03,-.95+k),(5.35-k,-.03,.95-k),(-5.35+k,-.03,.95-k)],.03,c,True)
        elif B:
            box((11.2,.35,2.3),(0,.25,0),'red',cut=.1); box((11.5,.25,2.6),(0,.32,0),'gold',cut=.1); letters('THE GOLDEN EXIT',DISP,1.06,(0,.03,0),'gold',depth=.05,offset=.03); letters('THE GOLDEN EXIT',DISP,1.06,(0,-.0,0),'letterred',depth=.05); q=random.Random(1); bulbs([(x,-.1,z) for x,z in stroke_points('THE GOLDEN EXIT',DISP,1.06,.15)],.034,.06,'bulblet'); bulbs([(-5.5+i*.3667,-.02,s*1.12) for i in range(31) for s in(-1,1)],.07,.2)
        elif D:
            box((10.9,.3,2.0),(0,.35,0),'stucco2',cut=.05); [box((11.2,.5,.16),(0,.3,q*1.04),'stone',cut=.03) for q in(-1,1)]; box((11.5,.9,.1),(0,.3,1.18),'rooftile',cut=0); letters('THE GOLDEN EXIT',SER,1.5,(0,.1,0),'goldlit',depth=.04,offset=.012); letters('THE GOLDEN EXIT',SER,1.5,(0,.02,0),'n-white',tubes=.02)
        else:
            box((11.3,.3,2.1),(0,.35,.05),'stone2',cut=.05); letters('THE GOLDEN EXIT',SER,1.52,(0,.14,.05),'halo',offset=.028); letters('THE GOLDEN EXIT',SER,1.52,(0,-.06,.05),'goldlit',depth=.05); box((11.6,.5,.16),(0,.15,-1.05),'gold'); box((11.6,.7,.3),(0,.25,-1.25),'stone'); lamp((0,-2.2,-1.6),'#ffc070',420,.5,'AREA',(10,.3),(0,0,.2)); tube([(5.9*math.cos(a),.1,-.9+2.3*math.sin(a)) for a in [math.pi*i/40 for i in range(41)]],.06,'gold')
            for i in range(21): a=math.pi*(i+.0)/20; tube([(4.9*math.cos(a)*.0+3.2*math.cos(a)*1.55,.3,-.9+1.95*math.sin(a)*1.0),(5.9*math.cos(a),.3,-.9+2.3*math.sin(a))],.03,'gold')
        for s in(-1,1):
            if A: [tube([(s*(.95-k),0,-1.3-k*.4),(0,0,-2.45+k*.0-k*.5+.3)],.035,'n-pink') for k in(0,.25)]
            elif B: box((.3,.16,1.5),(s*.5,.02,-1.78),'red',(0,s*.7,0)); bulbs([(s*(1-.23*i/1),-.1,-1.25-.25*i) for i in range(5)],.06,.1)
            else: box((.22,.16,1.35),(s*.44,.02,-1.95),'gold',(0,s*.7,0))
    label('norefunds','NO REFUNDS  ·  NO CLOCKS  ·  NO WINDOWS',6.6,.5,0,-16.75,5.72,tone='n-white')
if B: [pic(f'poster{i}',p,glow=.5,rough=.25,coat=.6) for i,p in enumerate(posters())]
plain('posterglow','#a8742a',.3,coat=1,glow=.5); plain('posterred','#6a1a4a',.3,coat=1,glow=.5)
def way():
    box((4.2,14.5,.05),(0,-23.6,.035),'velvet',cut=.01)
    for s in(-1,1):
        box((.12,14.5,.055),(s*2.1,-23.6,.036),'gold')
        for y in(-29,-25,-21,-18): post(s*2.6,y)
        for a,b in((-29,-25),(-25,-21),(-21,-18)): rope(s*2.6,a,s*2.6,b)
        for y in(-28,-20.5): cypress(s*7.6,y) if D else palm(s*7.6,y)
        pool(s) if D else fountain(s*11.5,-24.5,2.4)
    with at(-5.6,-23.4,0,.3):
        for s in(-1,1): box((.1,.1,2.3),(s*1.25,0,1.15),pick('chrome','wood','gold'))
        box((2.6,.1,1.5),(0,0,1.45),pick('dark','walnut','walnut')); box((2.75,.2,.1),(0,0,2.25),pick('chrome','wood','gold'))
        for i in range(10): box((.36,.01,.44),(-.95+(i%5)*.47,-.06,1.55-(i//5)*.56+.03*((i*7)%3)),'cream',(0,.06*((i*5)%3-1),0),cut=0); box((.24,.012,.16),(-.95+(i%5)*.47,-.065,1.62-(i//5)*.56),('red','blue','gold')[i%3],cut=0)
    label('help','HELP WANTED',2.2,.42,-5.62,-23.47,2.03,.3,tone='n-amber')
    with at(6.6,-18.8):
        for s in(-1,1): box((.03,2.6,2.5),(s*.85,0,1.05),'cream',(0,-s*.62,0),cut=.005)
        for h in(0,1): box(((.5,.02,.15),(.15,.02,.5))[h],(0,-1.34,1.3),'n-redn',cut=0)
        box((1.7,.02,1.2),(0,-1.28,.6),'cream',cut=0)
    label('walkit','WALK-IT-OFF, WEST BRANCH',2.4,.36,6.6,-20.12,2.4,tone='n-redn')
def chandelier(x,y):
    with at(x,y,6.2):
        if A:
            for r,z,c in((1.7,0,'n-pink'),(1.35,.28,'n-lilac'),(.95,.56,'n-cyan'),(.5,.8,'n-pink')): ring(r,.035,(0,0,z),c); ring(r+.07,.03,(0,0,z+.05),'chrome')
            [tube([(1.7*math.cos(a),1.7*math.sin(a),.06),(.5*math.cos(a+1.2),.5*math.sin(a+1.2),.85)],.012,'chrome') for a in [i/12*6.283 for i in range(12)]]; lamp((0,0,-.3),'#ff8ac8',900,.9)
        else:
            tiers=((1.7,0,26,.62),(1.25,.45,20,.5),(.8,.9,14,.42),(.4,1.3,8,.3)) if Cc else ((1.7,0,14,.34),(.95,.6,8,.28)); V=[]
            for r,z,n,dp in tiers:
                ring(r,.035 if Cc else .05,(0,0,z),'gold')
                for i in range(n): a=i/n*6.283; p=(r*math.cos(a),r*math.sin(a)); cyl(.022,.16,(*p,z+.1),'cream',n=8); V.append((*p,z+.22)); lathe([(.02,0),(.07,.03),(.075,.045)],(*p,z+.02),'gold',12)
                nb=int(r*44); rows=int(dp/.075)
                B1=[(r*math.cos(j/nb*6.283),r*math.sin(j/nb*6.283),z-.05-k*.075) for j in range(nb) for k in range(rows if Cc else 2+(3 if j%3==0 else 0))]; many(small_ball(.03,6,1.25),B1,'bead')
            for (r,z,_,_),(r2,z2,_,_) in zip(tiers[:-1],tiers[1:]):
                many(small_ball(.026,6),[((r+(r2-r)*t)*math.cos(a),(r+(r2-r)*t)*math.sin(a),z+(z2-z)*t-.2*math.sin(math.pi*t)) for a in [i/28*6.283 for i in range(28)] for t in [k/12 for k in range(13)]],'bead')
            many(small_ball(.035,8,1.7),V,'candle') if Cc else bulbs(V,.055,.2); ball(.2,(0,0,-.35),'gold'); ball(.13,(0,0,-.6),'bead'); cyl(.03,1.6,(0,0,.5),'gold'); lamp((0,0,-.4),'#ffb870',pick(0,1250,1500),.9)
def slot(x,y,yaw,c,name,i):
    """Front looks toward -y in its own space."""
    with at(x,y,0,yaw):
        body=pick('black',('red','blue')[c],('stone2','walnut')[c]); trim=pick('chrome','gold','gold')
        box((1.1,.9,.95),(0,0,.48),body,cut=.05); box((1.1,.6,1.2),(0,.15,1.5),body,cut=.05); box((1.18,1.02,.07),(0,-.02,.97),trim,cut=.02); box((1.0,.5,.05),(0,-.22,1.06),'black',(.25,0,0)); cyl(.5,.55,(0,.15,2.1),body,(math.pi/2,0,0),48); 
        tube([(.52*math.cos(a),-.14,2.1+.52*math.sin(a)) for a in [math.pi*k/24 for k in range(25)]],.03,trim); box((.98,.05,.62),(0,-.16,1.56),trim,cut=.02); sheet(.88,.5,(0,-.19,1.56),'reels'); 
        for s in(-1,1): box((.05,.07,1.15),(s*.53,-.15,1.5),trim,cut=.015); box((.05,.07,.9),(s*.53,-.44,.48),trim,cut=.015)
        t=('n-cyan','n-pink','n-amber','n-lilac')[i%4]
        if A: tube([(-.48,-.18,1.2)]+[(.46*math.cos(a),-.18,2.1+.46*math.sin(a)) for a in [math.pi*(1-k/20) for k in range(21)]]+[(.48,-.18,1.2)],.018,t); tube([(-.48,-.48,.1),(-.48,-.48,.9),(.48,-.48,.9),(.48,-.48,.1)],.016,('n-pink','n-cyan')[c],True)
        else: bulbs([(.43*math.cos(a),-.16,2.1+.43*math.sin(a)) for a in [math.pi*k/11 for k in range(12)]],.03,.2 if B else 0)
        for k in range(4): cyl(.035,.03,(-.3+k*.2,-.3,1.1),('n-redn','n-amber','n-green','n-cyan')[k],(.25,0,0),16,cut=0)
        cyl(.05,.12,(.58,-.05,1.15),trim,(0,math.pi/2,0)); tube([(.64,-.05,1.15),(.65,-.1,1.4),(.65,-.17,1.68)],.022,'chrome'); ball(.075,(.65,-.18,1.73),'red')
        box((.5,.16,.05),(0,-.5,.32),trim,cut=.02); label(f'slot{i}',name,.92,.22,0,-.5,.72,tone='n-amber')
        ring(.2,.02,(0,-1.05,.28),trim,24); cyl(.24,.03,(0,-1.05,.015),trim); cyl(.03,.56,(0,-1.05,.3),trim); lathe([(0,.55),(.24,.55),(.27,.6),(.26,.67),(.2,.7),(0,.71)],(0,-1.05,0),'leather' if not A else 'velvet',28); lamp((0,-.6,1.6),'#ffe0b0' if not A else NEONS[t[2:]],12,.2)
def table(x,y,roul):
    with at(x,y):
        lathe([(.7,0),(.72,.08),(.5,.14),(.42,.4),(.6,.68),(1.2,.78),(1.34,.82)],(0,0,0),pick('black','wood','stone2'),56); lathe([(1.2,.8),(1.34,.8),(1.43,.86),(1.44,.93),(1.38,.985),(1.28,.99),(1.22,.95),(1.2,.9),(1.19,.8),(0,.8)],(0,0,0),'leather' if not A else 'velvet',64); ring(1.44,.018,(0,0,.86),'gold' if not A else 'n-pink'); cyl(1.24,.03,(0,0,.935),'felt',cut=0,n=64); ring(.95,.006,(0,0,.952),'cream')
        q=random.Random(int(x*10)); 
        if roul:
            lathe([(.56,.95),(.6,1.0),(.58,1.06),(.5,1.07),(.46,1.03),(.34,1.0),(.3,1.0)],(0,0,0),'wood',56)
            for i in range(37): a=i/37*6.283; box((.11,.055,.01),(.4*math.cos(a),.4*math.sin(a),1.012),('red','dark')[i%2] if i else 'felt',(0,0,a),cut=0)
            lathe([(.33,1.0),(.2,1.04),(.05,1.08),(.045,1.18),(.07,1.2),(0,1.24)],(0,0,0),'gold',32); [box((.3,.018,.018),(0,0,1.15),'gold',(0,0,a),cut=.005) for a in(0,1.57)]; ball(.016,(.43,.1,1.03),'cream')
        else:
            for i in range(9): a=i*.7+.4; box((.09,.13,.004),(.62*math.cos(a)*(.8+.3*q.random()),.62*math.sin(a),.955+i*.0006),'cream' if i%3 else 'red',(0,0,a*1.3),cut=0)
            box((.16,.22,.12),(.0,.75,1.0),'black')
        for i in range(13):
            a=i*2.1; r=1.0+.1*q.random(); n=3+(i*5)%9
            for k in range(n): cyl(.032,.0105,(r*math.cos(a)+q.uniform(-.002,.002),r*math.sin(a),.957+k*.0112),('red','blue','gold','cream','dark')[(i+k//4)%5],n=18,cut=.001)
        for a in(.9,3.9): 
            with at(1.12*math.cos(a),1.12*math.sin(a),.95): lathe([(.03,0),(.03,.005),(.006,.01),(.006,.07),(.045,.1),(.05,.15),(.047,.15),(.04,.1),(0,.075)],(0,0,0),'glassy',20)
        for a in(.5,2.2,3.8,5.4):
            with at(1.95*math.cos(a),1.95*math.sin(a)): cyl(.25,.03,(0,0,.015),'gold' if not A else 'chrome'); cyl(.035,.6,(0,0,.3),'gold' if not A else 'chrome'); ring(.17,.015,(0,0,.26),'gold' if not A else 'chrome',24); lathe([(0,.58),(.23,.58),(.26,.63),(.25,.7),(.19,.73),(0,.74)],(0,0,0),'leather' if not A else 'velvet',28)
        if A: ring(.8,.02,(0,0,.12),'n-lilac')
def plant(x,y):
    with at(x,y):
        lathe([(.34,0),(.38,.05),(.48,.7),(.54,.76),(.48,.78),(.44,.7)],(0,0,0),pick('chrome','gold','stone'),40); cyl(.44,.02,(0,0,.68),'dark',cut=0); q=random.Random(int(x*7+y)); V=[];F=[]
        for i in range(38):
            a=q.random()*6.283; ln=.9+q.random()*.9; lean=.15+q.random()*.75; w=.045+.02*q.random(); o=len(V); s=Vector((-math.sin(a),math.cos(a),0))
            for k in range(8): t=k/7; c=Vector((math.cos(a)*lean*t*t*ln*.9+.1*math.cos(a),math.sin(a)*lean*t*t*ln*.9+.1*math.sin(a),.7+ln*(t-.35*lean*t*t))); ww=w*math.sin(math.pi*min(1,.25+t*.75)); V+=[tuple(c-s*ww),tuple(c+s*ww)]
            F+=[(o+2*k,o+2*k+1,o+2*k+3,o+2*k+2) for k in range(7)]
        me=bpy.data.meshes.new('p'); me.from_pydata(V,[],F); ob(me,'leafgreen',smooth=True)
def inside():
    names=['SAD CHERRIES','NOT TODAY','SO CLOSE','THE BOOT','ONE MORE GO',"MUM'S RING",'RENT MONEY']
    for i,y in enumerate((-8,-5.2,-2.4,.4)): slot(11.6,y,-math.pi/2,i%2,names[i],i)
    for i,y in enumerate((-9.4,-6.6,-3.8)): slot(-11.6,y,math.pi/2,1-i%2,names[i+4],i+4)
    table(5.6,6.4,True); table(-4.8,-7.9,False); table(5,-8.6,False); fountain(0,1,2.1,True)
    for x,y in((-8,0),(8,3),(0,13)): bills(x,y) if D else chandelier(x,y)
    if D: [canopy(x,y,c) for x,y,c in((5.6,6.4,0),(-4.8,-7.9,1),(5,-8.6,2))]; garden()
    with at(-13.2,6):
        box((1.1,5,1.1),(0,0,.55),pick('black','walnut','stone2'),cut=.04); box((1.35,5.2,.09),(0,0,1.14),pick('stone','wood','stone'),cut=.03); [box((.06,.08,1.0),(.57,-2.2+i*.88,.55),'gold') for i in range(6)]
        if A: tube([(.6,-2.4,.95),(.6,2.4,.95)],.02,'n-cyan')
        lathe([(0,0),(.08,0),(.09,.02),(.07,.07),(.01,.1),(0,.12)],(.25,-.7,1.19),'gold',24); [box((.3,.4,.03),(-.05,-1.7,1.2+i*.035),'cream',(0,0,i*.12),cut=.004) for i in range(6)]
    label('checkout','CHECK-OUT',3.4,.9,-16.6,6,3.6,math.pi/2,tone='n-cyan'); label('serving','NOW SERVING: 9',2.6,.5,-16.6,6,2.75,math.pi/2,tone='n-redn')
    for y in(4.1,7.9):
        for i in range(6): post(-10.8+i*1.6,y); i<5 and rope(-10.8+i*1.6,y,-9.2+i*1.6,y)
    with at(14.2,12.5,0,-math.pi/2):
        box((5.5,1.6,3),(0,.9,1.5),pick('black','wood','stone2')); box((5.9,1.7,.14),(0,-.3,3.05),'gold',(.12,0,0)); box((4.6,.6,.95),(0,-.75,.48),pick('dark','walnut','stone')); box((4.8,.8,.07),(0,-.75,.98),'gold' if not A else 'chrome'); [ (box((1.3,.05,.9),(x,.08,2.1),'gold'),box((1.2,.06,.8),(x,.06,2.1),'screen' if A else 'bulbsoft',cut=0)) for x in(-1.6,0,1.6)]
        for i in range(9): cyl(.09,.24,(-1.9+i*.24,-.7,1.14),('red','blue','gold')[i%3])
        lamp((0,-.6,2.6),'#ffb060',60,.3)
    label('gift','EXIT THROUGH THE GIFT SHOP',5.2,.7,14.3,12.5,3.65,-math.pi/2,tone='n-amber')
    for p in((-14.8,14.5),(-14.8,.6),(14.8,6),(6.4,19.4),(-6.4,19.4)): plant(*p)
    for s in(-1,1): box((.14,.14,5.4),(s*5,16.6,2.7),'gold')
    label('banner',"EVERYONE'S A WINNER  (THE HOUSE IS EVERYONE)",9.4,1.0,0,16.55,4.9,tone='n-pink')
    label('shrimp','COMPLIMENTARY SHRIMP\n(PHOTOGRAPH)',3,.9,-10.5,21.5,2.5,tone='n-amber'); label('almost','YOU ARE ALMOST WINNING',3.6,.6,10.5,21.5,2.5,tone='n-redn')
light('bulbsoft','#ff9a48',1.6)
def gatewall():
    for s in(-1,1):
        x=s*11.75; box((15.4,.6,4.2),(x,22,2.1),pick('black','damask','stone2','stucco')); box((15.5,.85,.25),(x,22,4.3),'gold',cut=.05); box((1.2,1.2,6),(s*3.8,22,3),pick('black','gold','stone'),cut=.06)
        for f in(-1,1):
            y=22+f*.36
            if A: tube([(x-7.6,y,3.9),(x+7.6,y,3.9)],.03,'n-pink'); tube([(x-7.6,y,.4),(x+7.6,y,.4)],.03,'n-lilac'); [box((.06,.06,3.6),(x-7.4+i*.6,22+f*.33,2.1),'dark',cut=.01) for i in range(26)]
            elif B: box((15.4,.14,1.2),(x,y-f*.05,.6),'walnut'); box((15.4,.2,.1),(x,y-f*.04,1.25),'gold'); bulbs([(x-7.5+i*.5,y+f*.06,4.0) for i in range(31)],.05,.25)
            elif D: [column(x-7.6+i*3.0,y+f*.1,4.1,.2) for i in range(6)]; [flowers([(x-6.1+i*3.0+R.uniform(-.8,.8),y+f*.25+R.uniform(-.1,.1),.5+R.random()*.35) for _ in range(46)],i) for i in range(5)]; [box((2.0,.45,.45),(x-6.1+i*3.0,y+f*.25,.24),'stone') for i in range(5)]
            else: [curtain(x-7.4+i*3.0,x-4.9+i*3.0,y-f*.05,.1,4,f) for i in range(5)]; [column(x-7.6+i*3.0,y+f*.1,4.1,.24) for i in range(6)]
        if A: [tube([(s*3.8+k*.62,21.38,.2),(s*3.8+k*.62,21.38,5.8)],.035,'n-amber') for k in(-1,1)]; ball(.5,(s*3.8,22,6.5),'chrome')
        else: ball(.55,(s*3.8,22,6.5),pick('chrome','bulbsoft','gold'))
    box((8.6,.9,.7),(0,22,5.4),pick('black','wood','stone2')); label('hrp','HIGH ROLLER PIT\nLEAVE YOUR FUTURE AT THE DOOR',6.4,1.2,0,21.5,6.4,tone='n-amber')
    for i in range(-10,11): tube([(i*.29,22,.0),(i*.29,22,5.0)],.03,'gold')
    for z in(.5,1.7,2.9,4.1): tube([(-3.2,22,z),(3.2,22,z)],.035,'gold')
DI=[pic(f'die{i}',p,rough=.25,coat=.5) for i,p in enumerate(die())]
def chips(x,y,n,c,size=2.2):
    """Poker chips the size of a table: ridged rims, inlaid stripes, a gold ring on top."""
    for i in range(n):
        dx,dy=.07*math.sin(i*2.3),.07*math.cos(i*1.7); r=size/2; cc='cream' if i%2 else c; ss=c if i%2 else 'cream'; z=.16+i*.32
        with at(x+dx,y+dy,z,i*.37): 
            lathe([(0,-.15),(r-.05,-.15),(r,-.11),(r,.11),(r-.05,.15),(r*.8,.15),(r*.78,.125),(r*.5,.125),(r*.48,.15),(0,.15)],(0,0,0),cc,64)
            for k in range(6):
                a0=k*math.pi/3; n_=5; V=[];F=[]
                for j in range(n_+1): a=a0-.15+.3*j/n_; V+=[((r+.006)*math.cos(a),(r+.006)*math.sin(a),-.115),((r+.006)*math.cos(a),(r+.006)*math.sin(a),.115),((r-.05)*math.cos(a),(r-.05)*math.sin(a),.156),(r*.81*math.cos(a),r*.81*math.sin(a),.156)]
                for j in range(n_): F+=[(4*j+q,4*j+4+q,4*j+5+q,4*j+1+q) for q in range(3)]
                me=bpy.data.meshes.new('s'); me.from_pydata(V,[],F); ob(me,ss,smooth=True)
            i==n-1 and (ring(r*.49,.02,(0,0,.15),'gold'),letters('9',SER,r*.8,(0,0,0),'gold') if False else None)
            if A and i==n-1: ring(r*.79,.018,(0,0,.14),'n-pink')
plain('chipred','#a8182c',.3,coat=.5,noise=5); plain('chipblue','#1e2f8c',.3,coat=.5,noise=5); plain('chipgreen','#14683c',.3,coat=.5,noise=5); plain('chipgold','#b8862c',.3,coat=.5,noise=5); plain('chipviolet','#4a1e7c',.3,coat=.5,noise=5)
def pit():
    for a in((-6,32.6,3,'chipred',2.6),(6.4,34.2,3,'chipblue',2.6),(-11.8,28.4,7,'chipblue'),(12.4,28.6,6,'chipgreen'),(12.8,38.6,7,'chipred'),(5,27.6,3,'chipgreen',2.4),(8.3,46.5,10,'chipgreen',2.9),(-7.9,46.5,9,'chipred',2.7),(11.4,45,12,'chipgold',2.4),(13.6,44,8,'chipviolet',2)): chips(*a)
    for x,y,r in((-12.6,38,.4),(-5,40,-.35)):
        with at(x,y,0,-r): box((3.2,.46,1.05),(0,0,.53),'cream',cut=.05); sheet(3.12,.98,(0,-.235,.53),'card'); sheet(3.12,.98,(0,.235,.53),'card',math.pi)
    for i,(x,y) in enumerate(((-9,34),(-8,34.8),(9.4,41),(10.3,32),(2.6,39.4),(-14.5,33.5))):
        with at(x,y,.48,-i*.8):
            box((.95,.95,.95),(0,0,0),'cream',cut=.11,seg=4)
            for k in range(4): 
                with at(0,0,0,k*math.pi/2): sheet(.72,.72,(0,-.4765,0),f'die{(i+k)%6}')
            quad([(-.36,-.36,.4765),(.36,-.36,.4765),(.36,.36,.4765),(-.36,.36,.4765)],f'die{(i+4)%6}')
    # The House
    box((13,1,8.6),(0,47.2,4.3),pick('black','wood','stone2','stucco')); Y=46.5
    E=[(-2.55,-1.45,4.65,6.15),(1.45,2.55,4.65,6.15)]
    def lit(x,z):
        if any(a<x<b and c<z<d for a,b,c,d in E): return True
        return abs(x)<2.45 and abs(z-(2.95+.14*max(0,abs(x)-1.3)**2*3.2))<.19
    if A:
        # A wall of light dots, like a stadium screen: you can see each one
        box((10.6,.3,6.2),(0,46.75,4.6),'chrome'); box((10.1,.34,5.7),(0,46.72,4.6),'black',cut=.01); st=.1; on=[];off=[]
        for i in range(99):
            for j in range(56): x,z=-4.9+i*st,1.85+j*st; (on if lit(x,z) else off).append((x,46.53,z))
        sq=([(-.036,0,-.036),(.036,0,-.036),(.036,0,.036),(-.036,0,.036)],[(0,1,2,3)]); light('led','#ffae2a',20,.15); light('ledoff','#5a1a6a',.45); many(sq,on,'led'); many(sq,off,'ledoff'); [tube([(-5.4-k,46.5,1.4-k),(5.4+k,46.5,1.4-k),(5.4+k,46.5,7.8+k),(-5.4-k,46.5,7.8+k)],.04,c,True) for k,c in((0,'n-pink'),(.22,'n-lilac'))]
    elif B:
        # A scoreboard of 900 bulbs in a walnut case
        box((10.8,.4,6.4),(0,46.8,4.6),'gold',cut=.08); box((10.1,.44,5.7),(0,46.76,4.6),'dark',cut=.01); st=.24; on=[];off=[]
        for i in range(41):
            for j in range(23): x,z=-4.8+i*st,1.98+j*st; (on if lit(x,z) else off).append((x,46.46,z))
        bulbs(on,.085,.05); many(small_ball(.07),off,'deadbulb'); bulbs([(-5.25+i*.35,46.5,z) for i in range(31) for z in(1.55,7.65)],.07,.2)
    elif D: waterface(lit)
    else:
        # A wall of ten thousand gold discs. Each can turn its bright side to you
        box((10.8,.5,6.4),(0,46.85,4.6),'stone'); [box((11.0,.7,.14),(0,46.7,z),'gold') for z in(1.4,7.8)]; [box((.14,.7,6.5),(x,46.7,4.6),'gold') for x in(-5.45,5.45)]; box((10.6,.44,6.1),(0,46.76,4.6),'black',cut=.01); st=.14; on=[];off=[]; 
        for i in range(74):
            for j in range(43): x,z=-5.1+i*st+(j%2)*.07,1.62+j*st; (on if lit(x,z) else off).append((x,46.5,z))
        def discs(pts,mat,t0,t1):
            V=[];F=[]; q=random.Random(2)
            for p in pts:
                t=q.uniform(t0,t1); y=q.uniform(-.12,.12); o=len(V); V+=[(p[0]+.066*math.cos(k/10*6.283),p[1]+.066*math.sin(k/10*6.283)*math.sin(t)+y*.066*math.cos(k/10*6.283),p[2]+.066*math.sin(k/10*6.283)*math.cos(t)) for k in range(10)]; F.append(tuple(range(o,o+10)))
            me=bpy.data.meshes.new('d'); me.from_pydata(V,[],F); ob(me,mat)
        light('goldon','#ffc050',7,.1); plain('goldoff','#8a5a1e',.25,1); discs(on,'goldon',-.1,.1); discs(off,'goldoff',.15,.9); lamp((0,43.5,.3),'#ffc070',500,.3,'AREA',(9,.3),(0,46.5,5))
    label('house','THE HOUSE',4.4,.8,0,46.4,8.55,tone='n-amber')
    p,_=rules(); pic('rules',p,glow=pick(1.2,.5,.35),rough=.3,coat=.6)
    with at(-11,45.4):
        box((.4,.4,5),(0,.3,2.5),pick('chrome','wood','gold')); box((3.2,1.2,.3),(0,.2,.15),pick('black','wood','stone2')); cyl(2.6,.16,(0,-.2,4.5),'gold',(math.pi/2,0,0),80); n=80; me=bpy.data.meshes.new('r'); me.from_pydata([(2.45*math.cos(i/n*6.283),-.3,4.5+2.45*math.sin(i/n*6.283)) for i in range(n)],[],[tuple(range(n))]); u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',[c for i in range(n) for c in(.5+.5*math.cos(i/n*6.283),.5+.5*math.sin(i/n*6.283))]); ob(me,'rules')
        R0=[(2.55*math.cos(i/40*6.283),-.33,4.5+2.55*math.sin(i/40*6.283)) for i in range(40)]; tube(R0,.03,'n-pink',True) if A else bulbs(R0,.06,.2 if B else 0); cyl(.24,.2,(0,-.35,4.5),'gold',(math.pi/2,0,0)); box((.22,.1,.5),(0,-.4,7.0),'red')
    label('rulesign','HOUSE RULES',2.6,.5,-11,45.2,7.6,tone='n-cyan'); lamp((-11,42.5,6),pick('#ff80c0','#ffb060','#ffd090'),120,.3)
    if A: ring(11.65,.03,(0,34,.06),'n-pink',128); ring(4.0,.025,(0,34,.05),'n-amber',96)
    else: ring(11.65,.05,(0,34,.04),'gold',128)
    for a in range(6): an=a/6*6.283+.5; lamp((13.5*math.cos(an),34+11*math.sin(an),5.5),pick(('#ff3a90','#8a50ff','#30b8ff')[a%3],'#ffb060','#ffca88'),pick(620,800,800,520),.5)
def fills():
    for x,y in((5.6,6.4),(-4.8,-7.9),(5,-8.6)): lamp((x,y,4.6),pick('#ffd0e8','#ffc888','#ffe0b8'),pick(240,420,420),.25,'SPOT',None,(x,y,0),1.15)
    for x in(-10,10): lamp((x,-4,5.2),pick('#c890ff','#ffb070','#ffd8a8'),pick(160,300,320),.8)
    lamp((0,-9,7.5),pick('#a070ff','#ffb878','#ffe0b8'),pick(420,620,700),1.5)
# ── sky, moons, cliffs ──
def world():
    a=sky() if not os.path.exists(f'{OUT}/sky.npy') else np.load(f'{OUT}/sky.npy'); H,W,_=a.shape; full=np.zeros((H*2,W,4),np.float32); full[...,3]=1; full[:H,:,:3]=np.array(rgb('#2a1a3a'))*.5; full[H:,:,:3]=a[::-1]; im=bpy.data.images.new('sky',W,H*2,float_buffer=True); im.pixels.foreach_set(full.ravel()); im.update()
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; t=w.node_tree; bg=t.nodes['Background']; n=t.nodes.new('ShaderNodeTexEnvironment'); n.image=im; t.links.new(n.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=pick(1.0,.95,1.15)
    s=bpy.data.lights.new('s','SUN'); s.energy=pick(1.1,1.3,1.7); s.angle=.02; s.color=(.86,.66,1); o=bpy.data.objects.new('s',s); C.objects.link(o); o.rotation_euler=Vector((-.6,.45,-.55)).to_track_quat('-Z','Y').to_euler()
    def moon(name,p,r,c1,c2,scale,bands=False):
        m,t,b=new(name); g=t.nodes.new('ShaderNodeTexCoord'); n=t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=10; mp=t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.1,.1,1) if bands else (1,1,1); mp.inputs['Rotation'].default_value=(.5,.3,0) if bands else (0,0,0); t.links.new(g.outputs['Object'],mp.inputs[0]); t.links.new(mp.outputs[0],n.inputs['Vector']); r_=t.nodes.new('ShaderNodeValToRGB'); r_.color_ramp.elements[0].position=.38; r_.color_ramp.elements[1].position=.62; r_.color_ramp.elements[0].color=(*rgb(c1),1); r_.color_ramp.elements[1].color=(*rgb(c2),1); t.links.new(n.outputs[0],r_.inputs[0]); t.links.new(r_.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=1; b.inputs['Specular IOR Level'].default_value=0; q=t.nodes.new('ShaderNodeBump'); q.inputs['Distance'].default_value=r*.02; q.inputs['Strength'].default_value=0 if bands else .8; t.links.new(n.outputs[0],q.inputs['Height']); t.links.new(q.outputs[0],b.inputs['Normal']); M[name]=m; g2=t.nodes.new('ShaderNodeNewGeometry'); dt=t.nodes.new('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; dt.inputs[1].default_value=(-.72,-.5,.48); t.links.new(q.outputs[0],dt.inputs[0]); mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-.25; mr.inputs[2].default_value=.95; mr.inputs[3].default_value=.015; mr.inputs[4].default_value=.85; t.links.new(dt.outputs['Value'],mr.inputs[0]); em=t.nodes.new('ShaderNodeEmission'); t.links.new(r_.outputs[0],em.inputs[0]); t.links.new(mr.outputs[0],em.inputs[1]); t.links.new(em.outputs[0],next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL').inputs[0])
        me=bpy.data.meshes.new('mo'); import bmesh; bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=96,v_segments=48,radius=1); bm.to_mesh(me); o=ob(me,name,Matrix.LocRotScale(Vector(p),None,Vector((r,r,r))),True); l=bpy.data.lights.new('ml','SUN'); return o
    moon('moon',(-95,300,120),35,'#7a6a58','#d8c8a8',2.2); moon('planet',(150,320,120),42,'#3a2a5a','#a07ac0',2.4,True)
    V=[];F=[]; n=128; rot=Euler((-.45,.5,.2)).to_matrix()
    for i in range(n): a=i/n*6.283; V+=[tuple(Vector((150,320,120))+rot@Vector((r*math.cos(a),r*math.sin(a),0))) for r in(58,66,68,82)]
    V=[]; RR=[58,60,60.4,63,63.3,66,68,69.5,70,75,75.4,79,80,82]; V=[tuple(Vector((150,320,120))+rot@Vector((r*math.cos(i/n*6.283),r*math.sin(i/n*6.283),0))) for i in range(n) for r in RR]; q=len(RR)
    for i in range(n): F+=[(q*i+k,q*((i+1)%n)+k,q*((i+1)%n)+k+1,q*i+k+1) for k in range(0,q,2)]
    light('pring','#9a80a0',.42); me=bpy.data.meshes.new('pr'); me.from_pydata(V,[],F); ob(me,'pring')
    for o in C.objects: pass
    # cliffs all round
    from mathutils import noise as nz
    V=[];F=[]; n=900; rows=40
    for i in range(n):
        a=i/n*6.283; 
        for j in range(rows):
            t=j/(rows-1); base=58+14*nz.noise(Vector((math.cos(a)*2,math.sin(a)*2,0))); nn=nz.noise(Vector((math.cos(a)*4.2,math.sin(a)*4.2,4))); top=15+(9 if nn>.12 else 0 if nn<-.05 else 9*(nn+.05)/.17)+(7 if nn>.33 else 0)+1.6*nz.noise(Vector((math.cos(a)*19,math.sin(a)*19,7))); z=-1+top*t; r=base+5*t**2+5.5*nz.fractal(Vector((math.cos(a)*14,math.sin(a)*14,z*.1)),1,2,7)+1.5*math.sin(z*1.1+3*nz.noise(Vector((a*6,z*.3,0)))); V.append((r*math.cos(a)*.95,10+r*math.sin(a)*1.25,z))
    for i in range(n):
        for j in range(rows-1): F.append((i*rows+j,i*rows+j+1,((i+1)%n)*rows+j+1,((i+1)%n)*rows+j))
    me=bpy.data.meshes.new('cl'); me.from_pydata(V,[],F); ob(me,'rock',smooth=True)

# ── D: the lake ──
if D:
    scan('stucco','white_stucco',2.2,tint='#e0a468',rough=1,bump=.5,bright=1.0); scan('stucco2','white_stucco',2.2,tint='#a84a30',rough=1,bump=.5); scan('rooftile','clay_roof_tiles_02',2.2,tint='#d89878',rough=1,bump=.8,bright=1.2); plain('shutter','#1f4a44',.5,noise=5); plain('warmglass','#ffb25a',.1,coat=1,glow=2.2); light('jet','#ffe2c4',.62,.3); light('jetblue','#9fd8ff',.45,.2); light('jetgold','#ffbf52',9,.1); light('jetdim','#3a78c0',.34)
    m,t,b=new('pool'); b.inputs['Base Color'].default_value=(.004,.03,.045,1); b.inputs['Roughness'].default_value=.03; b.inputs['Coat Weight'].default_value=1; n_=t.nodes.new('ShaderNodeTexNoise'); n_.inputs['Scale'].default_value=2.6; n_.inputs['Detail'].default_value=5; g_=t.nodes.new('ShaderNodeNewGeometry'); t.links.new(g_.outputs['Position'],n_.inputs['Vector']); q_=t.nodes.new('ShaderNodeBump'); q_.inputs['Strength'].default_value=.35; q_.inputs['Distance'].default_value=.05; t.links.new(n_.outputs[0],q_.inputs['Height']); t.links.new(q_.outputs[0],b.inputs['Normal']); t.links.new(q_.outputs[0],b.inputs['Coat Normal']); M['pool']=m
    GL=['#e8701a','#d83a20','#c81e62','#6a2ac0','#1a7a9a','#e8a030','#d8582a']
    for i,c in enumerate(GL): plain(f'glass{i}',c,.06,coat=1,glow=.38); gb=M[f'glass{i}'].node_tree.nodes['Principled BSDF']; gb.inputs['Transmission Weight'].default_value=.45; gb.inputs['IOR'].default_value=1.2
    for i,c in enumerate(['#d8406a','#f0a030','#f4ead8','#9a4ac8','#e05a30']): plain(f'petal{i}',c,.6,sheen=.3)
    for i,(c1,c2) in enumerate((('#8e2a34','#a8404a'),('#b8863c','#d0a458'),('#2a5a60','#3c7478'))): plain(f'silk{i}a',c1,.55,sheen=.6); plain(f'silk{i}b',c2,.55,sheen=.6)
def plume():
    N=512; yy,xx=np.mgrid[0:N,0:256].astype(np.float32); t=1-yy/N; c=(xx-128)/128; wd=.16+.55*(1-t)**.8*(.5+.5*t)+.25*t*(1-t); a=np.exp(-(c/wd)**2*2.2)*np.clip((1-t)*3.2,0,1)**.8*(.35+.9*noise(256,N,34,77,4)*noise(256,N,90,78,3)*1.8)*np.clip(t*12,0,1); im=np.zeros((N,256,4),np.uint8); im[...,:3]=(255,236,214); im[...,3]=np.clip(a*150,0,255); p=f'{OUT}/plume.png'; Image.fromarray(im).save(p); return p
def mist(x,y,h,w,color='#ffe6cc',power=.55):
    k=f'mist{color}{power}'
    if k not in M:
        m=bpy.data.materials.new(k); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); n=t.nodes.new('ShaderNodeTexImage'); n.image=bpy.data.images.load(plume(),check_existing=True); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(*rgb(color),1); e.inputs[1].default_value=power; tr=t.nodes.new('ShaderNodeBsdfTransparent'); mx=t.nodes.new('ShaderNodeMixShader'); o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(n.outputs[1],mx.inputs[0]); t.links.new(tr.outputs[0],mx.inputs[1]); t.links.new(e.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0]); M[k]=m
    for a in(0,math.pi/2): 
        c,s_=math.cos(a)*w/2,math.sin(a)*w/2; quad([(x-c,y-s_,.48),(x+c,y+s_,.48),(x+c,y+s_,.5+h*1.04),(x-c,y-s_,.5+h*1.04)],k).visible_shadow=False; C.objects[-1]['mist']=1
def jet(x,y,h,lean=(0,0),n=150,spread=.055,mat='jet',seed=0,w=.011):
    n=int(n*2.4); w*=.62; lean==(0,0) and mist(x,y,h,h*spread*11+.3)
    """Water thrown up and coming down: every streak is one drop's path for a blink."""
    q=random.Random(seed*31+int(x*17)+int(y*13)); V=[];F=[]; v=math.sqrt(2*9.8*h)
    for i in range(n):
        vx,vy=lean[0]+q.gauss(0,spread)*v,lean[1]+q.gauss(0,spread)*v; vz=v*(1-.16*q.random()**2); T=2*vz/9.8; t0=T*q.random(); dt=.03+.05*q.random(); ww=w*(.6+.9*q.random()); o=len(V)
        for t in(t0,min(T,t0+dt)):
            p=(x+vx*t,y+vy*t,.5+vz*t-4.9*t*t); V+=[(p[0]-ww,p[1],p[2]),(p[0]+ww,p[1],p[2])]
        F.append((o,o+1,o+3,o+2))
    me=bpy.data.meshes.new('j'); me.from_pydata(V,[],F); ob(me,mat)
def arch(x,y,z,w,h,mat,face=-1,axis='x',thick=.14,n=18,rim='stone'):
    """An arched window: glowing glass and a stone rim."""
    P=[(-w/2,0)]+[(-w/2*math.cos(math.pi*k/n),h-w/2+w/2*math.sin(math.pi*k/n)) for k in range(n+1)]+[(w/2,0)]; f=lambda a,b,d: (x+a,y+face*d,z+b) if axis=='x' else (x+face*d,y+a,z+b); me=bpy.data.meshes.new('a'); me.from_pydata([f(a,b,.02) for a,b in P],[],[tuple(range(len(P)))]); ob(me,mat); tube([f(a,b,.05) for a,b in P],.085,rim); return f
def flowers(pts,seed=0):
    sh=small_ball(.07,7,.75); q=random.Random(seed); G={}
    for p in pts: G.setdefault(q.randrange(5),[]).append(p)
    for k,v in G.items(): many(sh,v,f'petal{k}')
    V=[];F=[]
    for p in pts:
        for _ in range(4): a=q.random()*6.283; o=len(V); d=Vector((math.cos(a)*.17,math.sin(a)*.17,-.05-.12*q.random())); s=Vector((-math.sin(a)*.04,math.cos(a)*.04,0)); c=Vector(p); V+=[tuple(c+d*.2-s),tuple(c+d*.2+s),tuple(c+d)]; F.append((o,o+1,o+2))
    me=bpy.data.meshes.new('lf'); me.from_pydata(V,[],F); ob(me,'leafgreen')
def villa(s):
    box((12.5,1.0,.7),(s*11,-16.02,.35),'stone',cut=.04); box((12.6,1.2,.16),(s*11,-16,3.0+.55),'stone'); box((12.8,1.5,.22),(s*11,-16,6.1),'stone',cut=.04)
    with at(s*11,-16.55,6.36): box((12.9,.9,.1),(0,0,0),'rooftile',(.28,0,0),cut=0)
    for i in range(5):
        x=s*(6.5+i*2.3); f=arch(x,-16.42,.7,1.25,2.5,'warmglass'); [box((.045,.05,2.4),(x+k*.3,-16.47,1.9),'shutter',cut=0) for k in(-1,0,1)]; [box((1.2,.05,.045),(x,-16.47,1.2+k*.62),'shutter',cut=0) for k in range(3)]
        box((.62,.08,1.35),(x,-16.43,4.75),'warmglass',cut=0); box((.8,.12,.1),(x,-16.45,5.46),'stone'); [box((.36,.08,1.35),(x+k*.52,-16.46,4.75),'shutter',cut=.01) for k in(-1,1)]; box((1.1,.42,.07),(x,-16.6,3.98),'stone'); flowers([(x+R.uniform(-.5,.5),-16.72+R.uniform(-.1,.08),4.12+R.random()*.2) for _ in range(34)],i); lamp((x,-17.2,1.0),'#ffb868',26,.15); lamp((x+1.15*s,-17.0,.9),'#ffa850',60,.12)
    box((1.9,1.9,.3),(s*4.7,-16,7.65),'stone',cut=.05); lathe([(1.25,0),(.85,.35),(.4,.62),(.1,.75),(0,.95)],(s*4.7,-16,7.8),'rooftile',4,rot=(0,0,math.pi/4),auto=.2)
    for k in range(13): 
        for e in(-1,1): box((.34 if k%2 else .22,.12,.42),(s*4.7+e*(.62 if k%2 else .68),-16.74,.75+k*.53),'stone',cut=.02)
    arch(s*4.7,-16.76,1.2,.62,2.4,'warmglass'); arch(s*4.7,-16.76,4.5,.62,2.0,'warmglass'); lamp((s*4.7,-18.0,.5),'#ffb868',150,.2)
def cypress(x,y):
    with at(x,y):
        lathe([(.42,0),(.5,.08),(.62,.6),(.7,.7),(.64,.72),(.56,.6)],(0,0,0),'stucco2',40); cyl(.56,.02,(0,0,.6),'dark',cut=0); q=random.Random(int(x*9+y)); V=[];F=[]; P=[]
        for i in range(5200):
            z=q.random()**1.15*4.9; rr=(.62*math.sin(math.pi*min(1,.18+z/5.2*.86))**.8)*(1-.25*z/4.9)*(.72+.34*q.random()); a=q.random()*6.283; c=Vector((rr*math.cos(a),rr*math.sin(a),.75+z)); u=Vector((math.cos(a)*.35,math.sin(a)*.35,1)).normalized(); sd=Vector((-math.sin(a),math.cos(a),0)); l=.10+.12*q.random(); o=len(V); V+=[tuple(c-sd*.022),tuple(c+sd*.022),tuple(c+u*l)]; F.append((o,o+1,o+2)); i%48==0 and P.append(tuple(c+Vector((math.cos(a),math.sin(a),0))*.05))
        me=bpy.data.meshes.new('cy'); me.from_pydata(V,[],F); ob(me,'leafgreen'); cyl(.3,4.4,(0,0,2.9),'dark',n=12,r2=.08); bulbs(P,.022,0)
def pool(s):
    cx,cy=s*12.2,-24; W,H=7.2,13
    for a,b,w,d in((0,-H/2,W+.5,.45),(0,H/2,W+.5,.45),(-W/2,0,.45,H+.4),(W/2,0,.45,H+.4)): box((w,d,.55),(cx+a,cy+b,.27),'stone',cut=.05); box((w+.1,d+.1,.08),(cx+a,cy+b,.58),'stone',cut=.03)
    quad([(cx-W/2,cy-H/2,.46),(cx+W/2,cy-H/2,.46),(cx+W/2,cy+H/2,.46),(cx-W/2,cy+H/2,.46)],'pool')
    for i in range(11):
        y=cy-5.6+i*1.12; h=2.2+2.6*(.5+.5*math.sin(i*1.05+.6*s)); jet(cx-s*.9,y,h,n=420,seed=i); lamp((cx-s*.9,y,.7),'#ffc890',34,.06)
    for i in range(6): a=i*1.0-2.6; jet(cx+s*1.5,cy+a*2,6.2+1.6*math.sin(i*1.7),n=700,spread=.03,seed=40+i,w=.015); lamp((cx+s*1.5,cy+a*2,.7),('#ffb0c8','#ffd8a0','#b8d0ff')[i%3],90,.06)
    for i in range(8): y=cy-5+i*1.43; jet(cx-s*3.2,y,1.7,(s*2.2,0),n=170,spread=.012,mat='jetblue',seed=80+i,w=.009)
def arcade(s,x,X):
    """Italy, seen by somebody who had it described to them: arches, balconies, flowers."""
    for i in range(8): column(X-s*.12,-15.5+i*5.25,3.3,.2)
    for i in range(7):
        y=-12.9+i*5.25; n=20; tube([(X-s*.12,y-2.45*math.cos(math.pi*k/n),3.3+.95*math.sin(math.pi*k/n)) for k in range(n+1)],.13,'stone'); arch(X+s*.04,y,.9,1.7,2.3,'warmglass',-s,'y'); [box((.06,.04,2.2),(X-s*.06,y+k*.42,1.95),'shutter',cut=0) for k in(-1,0,1)]; [box((.06,.72,2.0),(X-s*.05,y+k*1.3,1.85),'shutter',cut=.01) for k in(-1,1)]; box((.5,2.4,.45),(X-s*.35,y,.24),'stone'); flowers([(X-s*.35+R.uniform(-.2,.2),y+R.uniform(-1.1,1.1),.5+R.random()*.35) for _ in range(70)],i); lamp((X-s*.9,y+2.6,2.7),'#ffb060',50,.15)
    box((1.0,38,.24),(x-s*.1,3,4.68),'stone',cut=.04); 
    with at(x-s*.3,3,4.92): box((1.1,38,.08),(0,0,0),'rooftile',(0,s*.3,0),cut=0)
def canopy(x,y,c):
    """A silk awning over each table. It hangs from nothing."""
    with at(x,y,3.45):
        n=16; V=[];F={0:[],1:[]}; m=6
        for i in range(n*m+1):
            a=i/(n*m)*6.283; u=(i%m)/m; sag=.10*math.sin(math.pi*u); sc_=.16*abs(math.sin(math.pi*u))
            for r_,z in((.16,.78),(.7,.5-.3*sag),(1.3,.3-.7*sag),(1.95,.14-sag),(1.98,-.02-sc_*.7)): V.append((r_*math.cos(a),r_*math.sin(a),z))
        for i in range(n*m):
            for k in range(4): F[(i//m)%2].append((i*5+k,i*5+k+1,i*5+5+k+1,i*5+5+k))
        for k in(0,1): me=bpy.data.meshes.new('ca'); me.from_pydata(V,[],F[k]); ob(me,f"silk{c}{'ab'[k]}",smooth=True)
        ring(1.97,.022,(0,0,.12),'gold',96); lathe([(0,.74),(.17,.77),(.12,.87),(.05,.93),(.08,1.02),(0,1.12)],(0,0,0),'gold',24)
        for i in range(n): a=i/n*6.283; ball(.035,(1.99*math.cos(a),1.99*math.sin(a),-.05),'gold',10); tube([(1.99*math.cos(a),1.99*math.sin(a),-.06),(1.99*math.cos(a),1.99*math.sin(a),-.24)],.014,'gold',res=1)
        lamp((0,0,-.25),'#ffc888',150,.25)
def bills(x,y):
    """A cloud of blown glass. Look closer: every piece is an unpaid bill, curled at the ends."""
    q=random.Random(int(x*3+y*5)+60); S={k:([],[]) for k in range(len(GL))}
    for i in range(230):
        a=q.random()*6.283; rr=2.5*math.sqrt(q.random()); z=6.25+.55*q.random()+.75*(1-(rr/2.5)**2)*(1 if q.random()<.5 else -.55); k=int((a/6.283*4+rr*1.3+q.random()*1.6))%len(GL); w,l=.24+.12*q.random(),.46+.30*q.random(); M_=Matrix.Translation((x+rr*math.cos(a),y+rr*math.sin(a),z))@Euler((q.uniform(-.7,.7),q.uniform(-.7,.7),q.random()*6.283)).to_matrix().to_4x4(); V,F=S[k]; o=len(V); n,mm=12,4; c1,c2=q.uniform(1.5,3.4),q.uniform(-3.2,3.2)
        px=pz=0; path=[]; 
        for j in range(n+1):
            t=j/n*2-1; ang=(c1 if t>0 else c2)*max(0,abs(t)-.3)**1.4*(1 if t>0 else -1)*1.6; path.append(ang)
        pts=[(0,0)]
        for j in range(n): pts.append((pts[-1][0]+math.cos(path[j])*l*1.5/n,pts[-1][1]+math.sin(path[j])*l*1.5/n))
        mx=pts[n//2]
        for j,(u,v) in enumerate(pts):
            for e in range(mm+1): f=e/mm*2-1; V.append(tuple(M_@Vector((u-mx[0],f*w*(1+.05*math.sin(j*2+i)),v-mx[1]+.03*math.sin(f*3+j*.8+i)))))
        F+=[(o+j*(mm+1)+e,o+j*(mm+1)+e+1,o+(j+1)*(mm+1)+e+1,o+(j+1)*(mm+1)+e) for j in range(n) for e in range(mm)]
    for k,(V,F) in S.items():
        if V: me=bpy.data.meshes.new('g'); me.from_pydata(V,[],F); ob(me,f'glass{k}',smooth=True).visible_shadow=False
    lamp((x,y,7.5),'#ffe0b8',190,.5); lamp((x,y,5.3),'#ffb88a',420,.9)
def garden():
    """The indoor garden, without the indoors."""
    for k in range(4):
        a0=k*math.pi/2+.35; P=[(3.15*math.cos(a0+t*.87/10),1+3.15*math.sin(a0+t*.87/10)) for t in range(11)]
        for a,b in zip(P[:-1],P[1:]): box((math.dist(a,b)+.05,.62,.34),((a[0]+b[0])/2,(a[1]+b[1])/2,.17),'stone',(0,0,math.atan2(b[1]-a[1],b[0]-a[0])),cut=.02)
        flowers([(p[0]+R.uniform(-.2,.2),p[1]+R.uniform(-.2,.2),.4+R.random()*.35) for p in P for _ in range(16)],k)
    for x,y in((-14.8,14.5),(14.8,6),(6.4,19.4),(-6.4,19.4),(-14.8,.6)): flowers([(x+R.uniform(-.35,.35),y+R.uniform(-.35,.35),.85+R.random()*.3) for _ in range(40)],7)
def waterface(lit):
    """The House is a wall of falling water. The face is in the light."""
    for s in(-1,1): column(s*5.75,46.6,7.6,.34); box((1.1,1.1,.2),(s*5.75,46.6,7.7),'stone')
    box((12.6,1.4,.5),(0,46.8,8.0),'stone',cut=.05); box((10.8,.3,6.4),(0,46.85,4.5),'black',cut=0); box((11,.9,.5),(0,46.1,.25),'stone',cut=.05); quad([(-5.4,45.7,.52),(5.4,45.7,.52),(5.4,46.6,.52),(-5.4,46.6,.52)],'pool'); q=random.Random(3); G=dict(jetgold=([],[]),jetdim=([],[]),jet=([],[]))
    for i in range(215):
        x=-5.3+i*.05; z=7.7
        while z>.5:
            l=.07+.17*q.random(); on=lit(x,z-l/2); k='jetgold' if on else 'jet' if q.random()<.05 else 'jetdim'; V,F=G[k]; w=.012 if on else .008; o=len(V); xx=x+q.uniform(-.012,.012); y=46.55-q.random()*.1; V+=[(xx-w,y,z),(xx+w,y,z),(xx+w,y,z-l),(xx-w,y,z-l)]; F.append((o,o+1,o+2,o+3)); z-=l+(.015 if on else .07*q.random()+.02)
    for k,(V,F) in G.items(): me=bpy.data.meshes.new('w'); me.from_pydata(V,[],F); ob(me,k)
    for i in range(23):
        a=math.pi*(.04+.92*i/22); x,y=14.2*math.cos(a),33+12.2*math.sin(a)
        if abs(x)<6.3 or -13.5<x<-8: continue
        jet(x,y,2.4+1.8*math.sin(i*1.9)**2,n=420,seed=200+i); lamp((x,y,.6),('#ffc890','#ffa0b8','#a8c8ff')[i%3],70,.08)
load_people(); world()
for s in(-1,1): longwall(s)
front(); gatewall()
if VIEW!='pit': inside(); fills()
if VIEW in('way',): way()
if VIEW=='pit' or VIEW=='top': pit()
if VIEW=='way': lamp((0,-22,7),pick('#ff5aa0','#ffb060','#ffd8a0'),pick(900,1300,1300),1.2); lamp((-7,-31,5),pick('#b080ff','#ffc890','#ffdcb0'),pick(300,500,500),1)
TAU=math.pi
CAST=dict(way=[('hero',1.15,-26.4,0),('vesper',2.9,-16.9,0)],floor=[('hero',-.55,-10.1,0),('moss',-4.6,-5.6,0),('flo',9.2,-5.2,0),('lou',-9.2,5.2,0),('ferris',-14.6,6,0),('odette',12.2,12.5,0),('walker4',-7.6,6.3,0),('walker1',-6,5.5,0),('nessa',-4.5,6.3,0),('pip',-3.1,5.3,0),('shopper1',9.6,.4,0),('tilly',-9.6,-6.5,0),('marl',6.9,4.4,0),('walker5',2.3,11,0)],pit=[('hero',-3.2,27.0,0)])
TURN=json.load(open('turn.json')) if os.path.exists('turn.json') else {}
for n,x,y,a in CAST[VIEW]: person(n,x,y,a+TURN.get(f'{VIEW}-{n}',0))
CAM=dict(way=((-2.7,-33.6,2.5),(.35,-12,4.6),.95),floor=((-2.9,-14.9,2.55),(1.0,4,1.95),.98),pit=((-6.6,23.4,3.1),(1.2,42,2.9),.98))[VIEW]
if D and VIEW=='way': CAM=((-3.4,-38.2,4.3),(.5,-14,3.9),.95)
for a in sys.argv[5:]:
    if a.startswith('cam='): CAM=eval(a[4:])
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); sc.camera=co; co.location=CAM[0]; co.rotation_euler=(Vector(CAM[1])-Vector(CAM[0])).to_track_quat('-Z','Y').to_euler(); cam.sensor_fit='VERTICAL'; cam.angle=CAM[2]; cam.clip_end=900; cam.clip_start=.05
sc.render.engine='CYCLES'; sc.render.resolution_x,sc.render.resolution_y=1280,720; sc.render.resolution_percentage=PCT; cy=sc.cycles; cy.samples=SAM; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=6; cy.transparent_max_bounces=80; cy.diffuse_bounces=3; cy.glossy_bounces=4; cy.transmission_bounces=3; cy.sample_clamp_indirect=4; cy.sample_clamp_direct=0; cy.caustics_reflective=cy.caustics_refractive=False; cy.use_adaptive_sampling=True; cy.adaptive_threshold=.03; cy.use_light_tree=True
sc.view_settings.view_transform='Raw'; sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='16'; print('built',round(time.time()-t0,1),len(C.objects),flush=True)
sc.render.filepath=f'{OUT}/r-{L}-{VIEW}.exr'; bpy.ops.render.render(write_still=True); print('rendered',round(time.time()-t0,1),flush=True)
# how far away everything is, for the haze
for o_ in C.objects:
    if 'mist' in o_: o_.hide_render=True
m=bpy.data.materials.new('far'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); c=t.nodes.new('ShaderNodeCameraData'); o=t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(c.outputs['View Distance'],e.inputs[1]); t.links.new(e.outputs[0],o.inputs[0]); bpy.context.view_layer.material_override=m; cy.samples=4; cy.use_denoising=False; sc.world.node_tree.nodes['Background'].inputs[1].default_value=0; cy.max_bounces=0
sc.render.filepath=f'{OUT}/z-{L}-{VIEW}.exr'; bpy.ops.render.render(write_still=True); print('done',round(time.time()-t0,1))
