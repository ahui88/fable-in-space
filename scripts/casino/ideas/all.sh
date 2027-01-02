cd /home/claude/casino-lab; S=$1; P=$2; shift 2; for j in "$@"; do timeout 900 python3 scene.py ${j%-*} ${j#*-} $S $P 2>&1 | grep -A4 "Traceback\|^[A-Za-z]*Error" | head -12; python3 grade.py $j; done; python3 - $* <<'P'
import sys
from PIL import Image
O='/home/claude/casino-lab/out/'; n=sys.argv[1:]; k=(len(n)+1)//2 if len(n)>1 else 1; c=2 if len(n)>1 else 1; s=Image.new('RGB',(800*c,450*k))
for i,a in enumerate(n): s.paste(Image.open(O+a+'.png').resize((800,450)),((i%2)*800,(i//2)*450))
s.save('/tmp/cas/all.png')
P
