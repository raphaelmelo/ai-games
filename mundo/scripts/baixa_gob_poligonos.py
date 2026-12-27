"""Google Open Buildings v3 (poligonos): le o csv.gz do S2 nivel 6 em fluxo e guarda so o que cai no quadro."""
import sys,os,gzip,urllib.request,ssl,csv,io,time
import numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from quadro import *
RAIZ='/home/claude/partiu-litoral/mundo'; B=RAIZ+'/bruto/gob/'
U='https://storage.googleapis.com/open-buildings-data/v3/polygons_s2_level_6_gzip_no_header/%s_buildings.csv.gz'
# caixa lat/lon generosa: 12,5 km em volta da Enseada
la,lo=para_latlon(np.array([-14000,14000,-14000,14000]),np.array([-16000,-16000,14000,14000]))
CX=(la.min(),la.max(),lo.min(),lo.max())
def baixa(tok):
    fn=B+f'pol_{tok}.csv'
    if os.path.exists(fn): print('ja existe',fn); return
    t=time.time(); n=k=0
    r=urllib.request.urlopen(U%tok,context=ssl.create_default_context(),timeout=120)
    with gzip.GzipFile(fileobj=io.BufferedReader(r,1<<20)) as g, open(fn+'.tmp','wb') as f:
        for l in g:
            n+=1
            a=l.split(b',',2)
            try: y,x=float(a[0]),float(a[1])
            except ValueError: continue
            if CX[0]<=y<=CX[1] and CX[2]<=x<=CX[3]: f.write(l); k+=1
    os.replace(fn+'.tmp',fn); print(tok,n,'linhas',k,'guardadas',round(time.time()-t),'s',flush=True)
for t in sys.argv[1:]: baixa(t)
