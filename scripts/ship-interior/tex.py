# SURFACES of the ship's inside, tileable. Usage: python3 tex.py (writes tex/). Needs: pip install cairocffi numpy opencv-python-headless
# Sharp, tileable metal: draw the shapes as heights, then work out light, wear and dirt from them.
import cairocffi as cairo, numpy as np, cv2, random, sys
N=2048
def canvas(v=.5):
    s=cairo.ImageSurface(cairo.FORMAT_RGB24,N,N); c=cairo.Context(s); c.set_source_rgb(v,v,v); c.paint(); return s,c
def arr(s): return np.frombuffer(bytes(s.get_data()),np.uint8).reshape(N,N,4)[:,:,1].astype(np.float32)/255
def rr(c,x,y,w,h,r,cut=0):
    c.new_path()
    if cut:
        c.move_to(x+cut,y); c.line_to(x+w,y); c.line_to(x+w,y+h-cut); c.line_to(x+w-cut,y+h); c.line_to(x,y+h); c.line_to(x,y+cut); c.close_path(); return
    P=np.pi/2; c.arc(x+w-r,y+r,r,-P,0); c.arc(x+w-r,y+h-r,r,0,P); c.arc(x+r,y+h-r,r,P,2*P); c.arc(x+r,y+r,r,2*P,3*P); c.close_path()
def g(c,v): c.set_source_rgb(v,v,v)
def noise(seed,scale,oct=5,sx=1,sy=1):
    r=np.random.default_rng(seed); out=np.zeros((N,N),np.float32); a=1
    for o in range(oct):
        n=max(2,int(scale*2**o)); t=r.random((max(2,int(n*sy)),max(2,int(n*sx))),np.float32); t=np.pad(t,2,mode='wrap'); k=N/ (t.shape[1]-4),N/(t.shape[0]-4)
        M=np.float32([[k[0],0,-1.5*k[0]-.5*0],[0,k[1],-1.5*k[1]]]); out+=a*cv2.warpAffine(t,M,(N,N),flags=cv2.INTER_CUBIC); a*=.55
    out-=out.min(); return out/out.max()
def blurw(a,s):
    p=int(s*3)+2; b=cv2.copyMakeBorder(a,p,p,p,p,cv2.BORDER_WRAP); return cv2.GaussianBlur(b,(0,0),s)[p:-p,p:-p]
R=random.Random(7)
def screw(c,x,y,r=9):
    g(c,.40); c.arc(x,y,r+3,0,7); c.fill(); g(c,.56); c.arc(x,y,r,0,7); c.fill(); g(c,.40); c.set_line_width(3); a=R.random()*3; c.move_to(x-np.cos(a)*r*.7,y-np.sin(a)*r*.7); c.line_to(x+np.cos(a)*r*.7,y+np.sin(a)*r*.7); c.stroke()
def split(x,y,w,h,d=0):
    if d>=5 or (d>2 and R.random()<.22) or min(w,h)<250: return [(x,y,w,h)]
    if w>h*1.15 or (R.random()<.5 and h<w*1.15): k=round(w*R.choice([.34,.5,.62])/64)*64; return split(x,y,k,h,d+1)+split(x+k,y,w-k,h,d+1)
    k=round(h*R.choice([.34,.5,.62])/64)*64; return split(x,y,w,k,d+1)+split(x,y+k,w,h-k,d+1)
def wall():
    s,c=canvas(.5); tint=np.ones((N,N),np.float32); deco,d=canvas(0); ts,t=canvas(.5)
    for x,y,w,h in split(0,0,N,N):
        g(c,.36); c.rectangle(x,y,w,h); c.fill(); m=5; q=R.random(); lift=R.choice([.5,.5,.53,.47]); cut=R.choice([0,0,26,40]); 
        for i in range(5): g(c,.40+(lift-.40)*i/4); rr(c,x+m+i*1.6,y+m+i*1.6,w-2*m-3.2*i,h-2*m-3.2*i,10,cut); c.fill()
        g(t,.5+R.uniform(-.09,.09)); c2=t; rr(t,x+m,y+m,w-2*m,h-2*m,10,cut); t.fill()
        X,Y,W,H=x+44,y+44,w-88,h-88
        if min(W,H)<90: continue
        for a,b in ((x+26,y+(26 if not cut else 26+cut)),(x+w-26,y+26),(x+26,y+h-26),(x+w-26,y+h-(26+cut if cut else 26))): screw(c,a,b,7)
        if q<.26: # louvers
            for i in range(4): g(c,lift-.03*i); rr(c,X+i*2,Y+i*2,W-4*i,H-4*i,16); c.fill()
            yy=Y+20
            while yy<Y+H-26:
                L=cairo.LinearGradient(0,yy,0,yy+20); L.add_color_stop_rgb(0,.30,.30,.30); L.add_color_stop_rgb(.25,.34,.34,.34); L.add_color_stop_rgb(1,.56,.56,.56); c.set_source(L); rr(c,X+22,yy,W-44,20,6); c.fill(); yy+=27
        elif q<.5: # raised hatch with handle
            for i in range(4): g(c,lift+.018*i); rr(c,X+i*2,Y+i*2,W-4*i,H-4*i,24); c.fill()
            g(c,.36); c.set_line_width(4); rr(c,X+22,Y+22,W-44,H-44,16); c.stroke(); hx,hy=X+W/2,Y+H-54
            if W>150 and H>150: g(c,.38); rr(c,hx-44,hy-15,88,30,14); c.fill(); g(c,.60); rr(c,hx-34,hy-6,68,12,6); c.fill()
        elif q<.68: # ribs
            n=int(W//46)
            for i in range(n):
                for j in range(4): g(c,lift+.02*j); rr(c,X+i*W/n+6+j*2,Y+j*2,W/n-12-4*j,H-4*j,10); c.fill()
        elif q<.86: # grooves
            g(c,.38); c.set_line_width(5); k=min(W,H)*.3; c.move_to(X,Y+k); c.line_to(X+W*.4,Y+k); c.line_to(X+W*.4+k*.5,Y+k*1.5); c.line_to(X+W,Y+k*1.5); c.stroke()
            for i in range(3): g(c,.42); c.arc(X+W-24-i*34,Y+H-20,9,0,7); c.fill()
        if R.random()<.5 and W>170: # stencils
            g(d,1); d.select_font_face('DejaVu Sans Mono',0,1); d.set_font_size(24); d.move_to(x+52,y+38 if q>=.26 else y+36); d.show_text(R.choice(['A-07','AIR 2','PWR','NO STEP','VALVE 3','S-114','LIFT','HOT']))
        if R.random()<.18 and W>150:
            d.save(); rr(d,x+w-150,y+16,96,18,2); d.clip(); g(d,1)
            for i in range(9): d.move_to(x+w-160+i*24,y+40); d.line_to(x+w-148+i*24,y+40); d.line_to(x+w-132+i*24,y+10); d.line_to(x+w-144+i*24,y+10); d.close_path(); d.fill()
            d.restore()
    return arr(s),arr(ts),arr(deco)
def floor():
    s,c=canvas(.5); ts,t=canvas(.5); H=N//2
    for i in range(2):
        for j in range(2):
            x,y=i*H,j*H; g(c,.33); c.rectangle(x,y,H,H); c.fill()
            for k in range(6): g(c,.38+.024*k); rr(c,x+6+k*1.6,y+6+k*1.6,H-12-3.2*k,H-12-3.2*k,26); c.fill()
            g(t,.5+R.uniform(-.06,.06)); rr(t,x+6,y+6,H-12,H-12,26); t.fill()
            for a in (56,H-56):
                for b in (56,H-56): screw(c,x+a,y+b,12)
            if (i+j)%2==0:
                for k in range(3): g(c,.5-.012*k); rr(c,x+104+k*2,y+104+k*2,H-208-4*k,H-208-4*k,20); c.fill()
                for a in range(12):
                    for b in range(12):
                        X,Y=x+142+a*66,y+142+b*66
                        if X>x+H-140 or Y>y+H-140: continue
                        c.save(); c.translate(X,Y); c.rotate(np.pi/4 if (a+b)%2 else -np.pi/4)
                        for k in range(3): g(c,.52+.03*k); c.save(); c.scale(1,.3); c.arc(0,0,24-3*k,0,7); c.restore(); c.fill()
                        c.restore()
            else:
                g(c,.40); c.set_line_width(5); rr(c,x+110,y+110,H-220,H-220,60); c.stroke(); g(c,.42); 
                for a in range(5): rr(c,x+H/2-150+a*64,y+H/2-70,34,140,15); c.fill()
    return arr(s),arr(ts),np.zeros((N,N),np.float32)
def fine(lines=True,seed=1):
    s,c=canvas(.5); ts,t=canvas(.5)
    if lines:
        g(c,.40); c.set_line_width(5); c.move_to(0,N*.5); c.line_to(N,N*.5); c.stroke(); c.move_to(N*.5,0); c.line_to(N*.5,N); c.stroke()
        for i in range(4): 
            for a in (.5,): screw(c,N*(.125+i*.25),N*.5+34,8)
    return arr(s),arr(ts),np.zeros((N,N),np.float32)
def leather():
    r=np.random.default_rng(5); pts=r.random((5200,2))*N; h=np.full((N,N),9e9,np.float32)
    im=np.full((N,N),255,np.uint8)
    for x,y in pts: cv2.circle(im,(int(x),int(y)),1,0,-1)
    p=80; b=cv2.copyMakeBorder(im,p,p,p,p,cv2.BORDER_WRAP); d=cv2.distanceTransform(b,cv2.DIST_L2,5)[p:-p,p:-p]; d=np.clip(d/22,0,1); return .5+.09*(1-d**2)-.04,np.full((N,N),.5,np.float32),np.zeros((N,N),np.float32)
def boards(n=6,seed=3):
    """Floorboards: shapes, tint per board, grain."""
    r=random.Random(seed); s,c=canvas(.5); ts,t=canvas(.5); h=N//n
    for i in range(n):
        x=r.randrange(0,N,64); 
        for k in range(2):
            a=(x+k*N//2)%N; g(t,.5+r.uniform(-.16,.16)); t.rectangle(a,i*h,N//2,h); t.fill(); t.rectangle(a-N,i*h,N//2,h); t.fill()
            for q in(a,a-N): g(c,.34); c.rectangle(q-3,i*h,6,h); c.fill(); [(g(c,.36),c.arc(q+34,i*h+y,7,0,7),c.fill()) for y in(40,h-40)]
        g(c,.32); c.rectangle(0,i*h-4,N,8); c.fill()
    return arr(s),arr(ts),np.zeros((N,N),np.float32)
def panels():
    s,c=canvas(.5); ts,t=canvas(.5)
    for i in range(4):
        x=i*N//4; g(c,.34); c.rectangle(x-4,0,8,N); c.fill(); g(t,.5+R.uniform(-.10,.10)); t.rectangle(x,0,N//4,N); t.fill()
        for a in(60,): screw(c,x+a,60,8); screw(c,x+N//4-a,60,8)
    return arr(s),arr(ts),np.zeros((N,N),np.float32)
def padding():
    y,x=np.mgrid[0:N,0:N].astype(np.float32)/N; k=4; h=.40+.16*np.clip(np.abs(np.sin(np.pi*k*x)),0,1)**.35*np.clip(np.abs(np.sin(np.pi*2*y)),0,1)**.35
    w=.012*np.sin(2*np.pi*x*256)*np.sin(2*np.pi*y*256); return h.astype(np.float32)+w.astype(np.float32),np.full((N,N),.5,np.float32),np.zeros((N,N),np.float32)
def grain(seed,turn=False):
    a=noise(seed,5,5,sx=.6,sy=14); b=noise(seed+5,14,4,sx=.4,sy=22); q=np.clip(.55*a+.45*b,0,1); return q.T.copy() if turn else q
def save(name,maps,stage,base,metal,rough,depth,wear,rust,dirt,grain=.012,brush=0,dark_groove=1,seed=1,out=1024,wood=None,patch=0):
    h,t,deco=maps; h=blurw(h,1.1); fine_n=noise(seed+3,160,3); low=noise(seed,5,6); mid=noise(seed+1,22,5); scr=noise(seed+2,3,5,sx=1 if not brush else .5,sy=1 if not brush else 90)
    hh=h+grain*(fine_n-.5)+(brush*(scr-.5))
    gx=(np.roll(hh,-1,1)-np.roll(hh,1,1))*depth; gy=(np.roll(hh,-1,0)-np.roll(hh,1,0))*depth; nz=1/np.sqrt(gx*gx+gy*gy+1); nrm=np.stack([-gx*nz,gy*nz,nz],-1)*.5+.5
    cav=np.clip((blurw(h,14)-h)*7,0,1); edge=np.clip((h-blurw(h,5))*16,0,1); ao=1-np.clip((blurw(h,9)-h)*5,0,.85)
    col=np.array([int(base[i:i+2],16)/255 for i in (1,3,5)],np.float32); a=np.ones((N,N,3),np.float32)*col; a*=(1+(t-.5)*1.3)[...,None]*(1+((low-.5)*.16+(mid-.5)*.10)*(1 if stage<3 else .45))[...,None]
    if wood is not None: a*=(.62+.62*wood)[...,None]*np.array([1,.97+0*1,.93]); hh=hh
    if patch: # panels from another ship
        q=((np.round(t*997)*7919)%101/101)[...,None]; a=np.where(q<patch*.45,a*np.array([1.0,.74,.58]),np.where(q<patch,a*np.array([.80,.89,.92]),a))
    ro=np.full((N,N),rough,np.float32)+(mid-.5)*.22+(low-.5)*.12; me=np.full((N,N),metal,np.float32)
    a=a*(1-deco[...,None]*.75)+deco[...,None]*.75*np.array([.80,.76,.66] if stage<3 else [.92,.92,.9])
    if wear: # bare metal along edges and in scratches
        m=np.clip((edge*1.5+ (mid-.62)*2.2+(low-.55)*1.2)*wear*2.2-.35,0,1)*np.clip(edge*3+wear*.35,0,1); m=np.clip((m-.25)*3,0,1); a=a*(1-m[...,None])+m[...,None]*np.array([.56,.55,.52]); me=me*(1-m)+m*.9; ro=ro*(1-m)+m*.38
    if rust:
        q=np.clip((low*.6+mid*.55+cav*.6-(1.16-rust*.5))*7,0,1); rc=np.stack([.20+.17*mid,.105+.085*mid,.06+.04*mid],-1); a=a*(1-q[...,None])+rc*q[...,None]; me*=1-q; ro=ro*(1-q)+q*.93; nrm[...,0]+=q*(fine_n-.5)*.12; nrm[...,1]+=q*(mid-.5)*.12
    dd=np.clip(cav*1.2+np.clip(low-.5,0,1)*.9,0,1)*dirt; a*=(1-dd*.62)[...,None]*np.array([1,.985,.96] if dirt>.3 else [1,1,1]); ro+=dd*.25
    orm=np.stack([ao,np.clip(ro,.07,1),np.clip(me,0,1)],-1)
    f=f'tex/{name}{stage}'; sz=(out,out); w=lambda n,im,q:cv2.imwrite(f'{f}-{n}.webp',cv2.resize((np.clip(im,0,1)*255).astype(np.uint8),sz,interpolation=cv2.INTER_AREA)[:,:,::-1],[cv2.IMWRITE_WEBP_QUALITY,q])
    w('col',a,90); w('nrm',nrm,95); w('orm',orm,90)
W,FL,FI,LE=wall(),floor(),fine(True),leather(); PL=fine(False); BO,PA,PD=boards(),panels(),padding(); G1,G2=grain(5),grain(9,True)
only=sys.argv[1:]; _save=save
def save(name,*a,**k):
    if not only or name in only: _save(name,*a,**k)
for st in (1,2,3):
    wear,rust,dirt=[(.62,.62,.85),(.30,.10,.46),(.02,0,.20)][st-1]; pal=[('#85807a','#57544f','#47443f','#a39a86','#8d8a83'),('#85898c','#53575c','#4a4e52','#aeb0ae','#9aa0a5'),('#b2bac1','#565f68','#5e6770','#c6cacd','#c0c8d0')][st-1]
    save('wall',W,st,pal[0],.35,.52-.05*st,10,wear,rust,dirt,seed=11,out=2048,patch=[0,.14,0][st-1]); save('dark',W,st,pal[1],.35,.55-.05*st,10,wear*.7,rust*.8,dirt,seed=31,out=2048)
    save('floor',FL,st,pal[2],.55,.50-.05*st,11,wear*.9,rust*.72,dirt,seed=21,out=2048); save('desk',PL,st,pal[3],.05,.46-.05*st,6,wear*.8,rust*.45,dirt*.8,seed=41); save('metal',PL,st,pal[4],.85,.40-.05*st,6,0,rust*.75,dirt*.6,brush=.004,seed=51)
    save('rubber',PL,st,'#24262a',0,.62,7,0,0,dirt*.4,grain=.03,seed=61); save('leather',LE,st,['#4b382a','#2f3439','#262b31'][st-1],0,.52,8,wear*.25,0,dirt*.5,seed=71)
    save('plank',BO,st,['#6a5644','#74604a','#85705a'][st-1],0,[.72,.6,.46][st-1],8,0,0,dirt*.9,grain=.01,seed=81,out=2048,wood=G1); save('panel',PA,st,['#6b533f','#775c45','#876a50'][st-1],0,[.62,.5,.4][st-1],8,0,0,dirt*.7,grain=.008,seed=91,wood=G2); save('soft',PD,st,['#9c8c74','#b0a48f','#cfc8ba'][st-1],0,.92,7,0,0,dirt*.7,grain=.02,seed=95)
