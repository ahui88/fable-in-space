# Draws the hero's space suit: seams, pads, zip, belt, boots, a mission patch (needs numpy, opencv, pillow).
#   python3 scripts/build-suit.py
#
# Every spot in the picture knows where on the body it is, so seams run around him and pads sit
# on his knees. No colors here: suit-parts.png says which part each spot is, and the game paints
# the parts, so his suit can still turn white or black with what he does.
import json, struct, numpy as np, cv2, importlib.util
from PIL import Image
spec = importlib.util.spec_from_file_location("surfaces", "scripts/build-surfaces.py"); surf = importlib.util.module_from_spec(spec); spec.loader.exec_module(surf)
PEOPLE, OUT, S = "src/assets/people/", "src/assets/people/", 2048
def big(x): return cv2.resize(x, (S, S), interpolation=cv2.INTER_CUBIC)
def sm(x,a,b): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def line(x,w): return np.exp(-(x/w)**2)
def cloud(beta,lo,hi,seed): return np.tile(surf.noise(beta,lo,hi,seed),(4,4))
def load(f,mesh):
    b=open(PEOPLE+f+'.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); bn=b[28+n:]
    def acc(i):
        a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; t={5126:'f4',5125:'u4',5123:'u2',5121:'u1'}[a['componentType']]; c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride'); w=np.dtype(t).itemsize*c
        if st and st!=w: raw=np.frombuffer(bn,'u1',st*a['count'],o).reshape(-1,st)[:,:w].copy(); return np.frombuffer(raw.tobytes(),t).reshape(-1,c)
        x=np.frombuffer(bn,t,a['count']*c,o).reshape(-1,c); return x/{'u2':65535,'u1':255}.get(t,1) if a.get('normalized') else x
    P=UV=I=N=None
    for m in j['meshes']:
        if mesh in m['name']:
            for p in m['primitives']:
                at=p['attributes']; P,UV,N,I=[acc(at[k]) for k in('POSITION','TEXCOORD_0','NORMAL')]+[acc(p['indices']).reshape(-1,3)]
    M=np.zeros((S,S,3),np.float32); NN=np.zeros((S,S,3),np.float32); W=np.zeros((S,S),np.uint8)
    for t in I:
        q=UV[t]*S; x0,y0=np.floor(q.min(0)).astype(int)-1; x1,y1=np.ceil(q.max(0)).astype(int)+2; x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,S),min(y1,S)
        if x1<=x0 or y1<=y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); (ax,ay),(bx,by),(cx,cy)=q; d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
        if abs(d)<1e-9: continue
        l0=((by-cy)*(X-cx)+(cx-bx)*(Y-cy))/d; l1=((cy-ay)*(X-cx)+(ax-cx)*(Y-cy))/d; l2=1-l0-l1; k=(l0>-.02)&(l1>-.02)&(l2>-.02)
        for T,V in((M,P),(NN,N)): T[y0:y1,x0:x1][k]=(l0[...,None]*V[t[0]]+l1[...,None]*V[t[1]]+l2[...,None]*V[t[2]])[k]
        W[y0:y1,x0:x1][k]=1
    for _ in range(2):   # let the colors run a little past the edges
        d=cv2.dilate(W,np.ones((3,3),np.uint8)); new=(d==1)&(W==0)
        for T in(M,NN): b=cv2.blur(T*W[...,None],(3,3)); w=cv2.blur(W.astype(np.float32),(3,3)); T[new]=(b/np.maximum(w,1e-6)[...,None])[new]
        W=d
    return M,NN,W
def suit():
    P,N,W=load('man','Retop'); x,y,z=P[...,0],P[...,1],P[...,2]; ax=np.abs(x); reg=np.round(np.array(Image.open(PEOPLE+'man-regions.png').convert('L').resize((S,S),0))/40).astype(int)
    n1,n2,n3=cloud(2.2,2,100,31),cloud(1.1,10,256,32),big(surf.noise(2.6,2,40,33))
    yy,xx=np.mgrid[0:S,0:S]; weave=(np.sin(xx*2*np.pi/6)*np.sin(yy*2*np.pi/6)).astype(np.float32)
    arm=ax>.235; torso=(~arm)&(y>.93)&(y<1.56); leg=(~arm)&(y<=.93); front=N[...,2]>0
    h=.35*weave+.6*n3*.4; rough=np.full((S,S),.74,np.float32); metal=np.zeros((S,S),np.float32); part=np.ones((S,S),np.uint8); shade=np.ones((S,S),np.float32)
    MAIN,FLEX,TRIM,BELT,BRASS,BOOT,GLOVE,NAVY,GOLD,STEEL,SOLE=[(i,1.) for i in range(1,12)]; lighter=lambda c,k:(c[0],k)
    def paint(m,c,a=1.): 
        nonlocal shade
        m=np.asarray(m,np.float32); on=m>.5
        if c[0]: part[on]=c[0]; shade=np.where(on,c[1],shade)
        else: shade=shade*(1-m*a*(1-c[1]))
    # dark stretch panels: flanks, inside of the legs, under the arms, with ribs that let the suit bend
    side=torso*sm(np.abs(N[...,0]),.72,.80)*sm(y,.98,1.0)*(1-sm(y,1.40,1.42)); inner=leg*sm(-N[...,0]*np.sign(x),.55,.65)*sm(y,.52,.54); under=arm*sm(-N[...,1],.62,.72)*(1-sm(ax,.66,.67)); flex=np.clip(side+inner+under,0,1)
    knee=leg*np.exp(-((y-.505)/.055)**4)*(~front); elbow=arm*np.exp(-((ax-.475)/.045)**4)*(N[...,2]<.2); flex=np.clip(flex+knee+elbow,0,1); paint(flex,FLEX)
    ribs=np.sin(np.where(arm,ax,y)*2*np.pi/.011); h+=flex*(1.8*ribs-1.5); rough=rough*(1-flex)+.82*flex
    # stitched pads: knees, shoulders, forearms, chest
    def pad(d,edge,c=None,lift=5.):
        nonlocal h,rough
        m=1-sm(d,edge-.004,edge); stitch=line(d-(edge-.009),.0011)*(np.sin((x+y*1.3+z)*2*np.pi/.007)>-.2); h=h+lift*m-4*line(d-edge,.0018)-2.4*stitch
        if c is not None: paint(m,c)
        paint(stitch,(0,.45),.8); return m
    lx=np.sign(x)*.105; k=pad(np.sqrt(((x-lx)/1.0)**2+((y-.50)/1.35)**2)+(~(leg&front))*1.0,.058,lighter(MAIN,.86)); h+=k*1.6*np.sin(y*2*np.pi/.026)
    s=pad(np.sqrt(((ax-.235)/1.1)**2+((z+.01)/1.5)**2+((y-1.50)/1.1)**2)+(N[...,1]<.05)*1.,.078,TRIM); s2=pad(np.maximum(np.abs(ax-.585)/.075,np.abs(z+.02)/.05)*.06+(~arm|(N[...,1]<.2))*1.,.06,FLEX)
    cd=np.maximum(np.maximum(ax/.128,np.abs(y-1.345)/.082),(ax/.128+np.abs(y-1.345)/.082)*.60)*.1+(~(torso&front))*1.; ch=pad(cd,.1,lighter(MAIN,.93),6.)
    # seams, zip, piping
    for m in(torso*line(ax-.118,.0016)*(cd>.1)*(y>1.02),(torso|leg)*line(y-.955,.002),leg*line(y-.70-.03*np.abs(N[...,0]),.0018),arm*line(ax-.335,.0018),torso*(~front)*line(y-1.40+.25*ax,.0018),torso*(~front)*line(x,.0018)*(y>1.05)): h-=5*m; paint(m,(0,.4),.75)
    for m in(leg*line(np.abs(N[...,0])-.93,.05)*(N[...,0]*np.sign(x)>0)*(y>.40),arm*line(N[...,2]-.05,.055)*(N[...,1]>.4)*(ax<.52)*(ax>.33)): paint(sm(m,.45,.6),TRIM); h+=1.5*sm(m,.45,.6)
    zipm=torso*front*(ax<.0045)*(y<1.50)*(y>1.02); h+=zipm*(3*np.sin(y*2*np.pi/.0042)); paint(zipm*1.,STEEL); metal=np.maximum(metal,zipm*.9); rough=np.where(zipm,.35,rough)
    for g in(.0075,): m=torso*front*line(ax-g,.0012)*(y>1.02)*(y<1.5); h-=3*m; paint(m,(0,.45),.7)
    # belt, boots, gloves
    belt=((torso|leg)&(np.abs(y-.985)<.024))*1.; paint(belt,BELT); h+=belt*4+belt*1.2*n2*.4; rough=np.where(belt>0,.5,rough); buck=((np.abs(y-.985)<.021)&(ax<.03)&front&~arm)*1.; bi=((np.abs(y-.985)<.012)&(ax<.02)&front&~arm); paint(buck*(~bi),BRASS); h+=4*buck*(~bi); metal=np.maximum(metal,buck*(~bi)); rough=np.where((buck>0)&~bi,.3,rough)
    boot=(reg==4)*1.; paint(boot,BOOT); h+=boot*(2.2*n2*.35+.8*n1); rough=np.where(boot>0,.55+.05*n1,rough)
    for yb in(.30,.22,.15): st=(leg&(np.abs(y-yb)<.011))*1.; paint(st,BELT); h+=4*st; bk=st*(np.abs(x-np.sign(x)*.155)<.012); paint(bk,STEEL); metal=np.maximum(metal,bk)
    sole=(leg&(y<.022))*1.; paint(sole,SOLE); h+=sole*3*np.sin(z*2*np.pi/.02)
    glove=(reg==3)*1.; paint(glove,GLOVE); h+=glove*(1.6*n2*.35+.6*n1)-5*(arm*line(ax-.70,.002)); rough=np.where(glove>0,.6,rough); cuff=(arm&(np.abs(ax-.675)<.011))*1.; paint(cuff,TRIM); h+=3*cuff
    collar=((~arm)&(y>1.505)&(y<1.56)&(reg!=0))*1.; paint(collar,FLEX); h+=collar*2.2*np.sin(y*2*np.pi/.012)
    # a round mission patch on the chest, a name strip
    d=np.hypot(x+.072,y-1.375); q=(torso&front); r1=q*(d<.026); paint(r1*1.,NAVY); paint(q*(np.abs(d-.0245)<.0022)*1.,GOLD); star=q*(d<.017*(.62+.38*np.cos(5*np.arctan2(y-1.375,x+.072)-np.pi/2+np.pi))); paint(star*1.,GOLD); h+=2.4*r1
    m=q*(np.abs(x-.072)<.034)*(np.abs(y-1.372)<.008); paint(m*1.,NAVY); paint(m*(np.sin(x*2*np.pi/.0062)>-.1)*(np.abs(y-1.372)<.0045)*(np.abs(x-.072)<.028),GOLD); h+=2*m
    fold=np.sin(np.where(arm,ax,y)*2*np.pi/.036+2.2*n3+3*N[...,0]); bend=np.clip(np.exp(-((y-.93)/.07)**2)*leg+np.exp(-((y-.50)/.12)**2)*leg*.6+np.exp(-((ax-.47)/.10)**2)*arm+np.exp(-((y-1.1)/.08)**2)*torso*.7,0,1)*(1-boot)*(1-glove); h+=bend*6*sm(fold,-.2,1)*(.6+.4*n1.clip(-1,1))
    shade=shade*(1+.035*n1+.02*n2)*(1+.03*weave)
    cloth=((reg>0)|((W>0)&(~arm)&(y>.1)&(y<1.5))); part=np.where(cloth,part,0)
    h=np.where(cloth,h,.55*n2+.4*n1); rough=np.where(cloth,rough,.5+.04*n1)
    from scipy.ndimage import distance_transform_edt as edt   # colors run on past the edges of each piece
    ii=edt(cv2.erode(W,np.ones((3,3),np.uint8))==0,return_distances=False,return_indices=True)
    return [q[ii[0],ii[1]] for q in (part,shade,h,rough,metal)]
part,shade,h,rough,metal=suit()
h=cv2.GaussianBlur(np.float32(h),(0,0),.7); dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.15; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.15; n=1/np.sqrt(dx*dx+dy*dy+1)
b=lambda v: np.clip(v*255,0,255).astype(np.uint8)
cv2.imwrite(OUT+"suit-parts.png",np.uint8(part)*20,[cv2.IMWRITE_PNG_COMPRESSION,9])
cv2.imwrite(OUT+"suit-facts.webp",np.stack([b(metal),b(rough),b(shade*.7)],-1),[cv2.IMWRITE_WEBP_QUALITY,70])
cv2.imwrite(OUT+"suit-relief.webp",np.stack([b(n*.5+.5),b(.5+dy*n*.5),b(.5-dx*n*.5)],-1),[cv2.IMWRITE_WEBP_QUALITY,78])
