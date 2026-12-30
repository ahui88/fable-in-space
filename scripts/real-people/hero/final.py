import sys,os; from wear import *; import ages, studio as ST
R=(800,1000); Q=48
def go(name,make,view,after=None,back=False,bl=0):
    if os.path.exists(f'{OUT}F-{name}.png'): return
    ST.BACK=back; fresh(); ST.studio(R,Q); H=make(); pose(H); after and after(H); snap('F-'+name,view); bl and bloom('F-'+name,bl); print(name,flush=True)
for k in('a22','A38','A54','A70','B38','B54','B70'): go('age-'+k,lambda:ages.age(**ages.A[k]),'close')
for k in('A_good','A_evil','B_good','B_evil','C_good','C_evil'): go(k,LOOKS[k],'tall',bl=.55); go(k+'-back',LOOKS[k],'back',back=True,bl=.55)
arm=lambda H:(H['turn']('Bip01 L Forearm','X',-58),H['turn']('Bip01 L UpperArm','X',8))
go('k1',WEAR['k1'],'close'); go('k3',WEAR['k3'],'half2',arm,bl=.4); go('k6',WEAR['k6'],'half2',arm,bl=.4)
go('lean',WEAR['lean'],'body'); go('strong',WEAR['strong'],'body'); go('tux',WEAR['tux'],'half',lambda H:bowtie((.012,.012,.014))); go('gold',WEAR['gold'],'half'); print('ALL',flush=True)
