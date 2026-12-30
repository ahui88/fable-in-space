from dress import *
A=dict(  # two ways to grow old
 a22=dict(),
 A38=dict(old=.35,gray=.35,sh=.35), A54=dict(old=.7,gray=.7,beard=.6,bg=.5,sh=.6,long=.0045,bc=(.17,.135,.105)), A70=dict(old=.9,gray=1,beard=.6,bg=1,sh=.8,long=.0065,bc=(.42,.385,.335)),
 B38=dict(old=.55,gray=.2,beard=.55,bg=0,sh=.4,rough=.5), B54=dict(old=.85,gray=.6,beard=1,bg=.45,sh=.8,rough=1,long=.017,bc=(.13,.10,.08)), B70=dict(old=1,gray=1,beard=1,bg=1,sh=1,rough=1,long=.042,bc=(.44,.405,.35)))
def beardgrow(H,long,bc):
    j,m=beardline(); grow(H,j,long,20000 if long>.01 else 24000,bc,name='jaw',down=(0,-.10,-1),mix=.42,stand=.35 if long>.01 else .5); grow(H,m,min(long*.6,.015),4200,bc,name='mo',stand=.3,seed=5,mix=.42,down=(0,-.25,-1))
def age(old=0,gray=0,beard=0,bg=1,sh=0,rough=0,long=0,bc=None):
    head=headpic(old,gray,0 if long else beard,bg);
    if long: c,n=head; j,mo=beardline(); k=(np.clip(blur(np.maximum(j,mo),6),0,1)*.6)[...,None]; head=(c*(1-k)+c*np.array(bc)**.45*k*.9,n)
    m=np.clip(face()+neck()*.7,0,1); s=[]
    if sh: s=[('Male_Adult_03' if rough else 'Business_Male_07',sh*(.95 if rough else .75),m)]
    if rough:
        c,n=head; r=np.random.default_rng(2).random((N,N)).astype(np.float32); q=lambda s:(lambda b:(b-b.mean())/b.std())(blur(r,s)); a=np.clip(face()+neck(),0,1)*rough*old; spots=ss(q(9),1.7,2.6)*.15+ss(q(30),.3,1.6)*.16; bag=(ell(.43,.305,.045,.016,.7)+ell(.57,.305,.045,.016,.7))*.28; k=(a*np.clip(spots+bag,0,.5))[...,None]; c=c*(1-k*np.array([.45,.75,.8],np.float32)); head=(c,n)
    H=hero(head,strandsgray=gray,shape=s); courier(H,skin=agedskin(old)); long and beardgrow(H,long,bc); return H
if __name__=='__main__':
    for k in sys.argv[2:]: fresh(); studio((720,900),24); H=age(**A[k]); pose(H); snap('age-'+k,'close'); (sys.argv[1]=='all') and snap('age-'+k+'-b','body')
