"""Google Open Buildings 2.5D Temporal (2016-2023): altura e presenca por pixel. Le so a janela, por blocos.
perto: 1 m por pixel na caixa da area detalhada. longe: 4 m por pixel, 12 km em volta."""
import sys,os,json,urllib.request,ssl,time,numpy as np,rasterio
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from quadro import *
RAIZ='/home/claude/partiu-litoral/mundo'; B=RAIZ+'/bruto/gob/'
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MULTIRANGE='YES',GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES',GDAL_HTTP_MAX_RETRY='5',GDAL_HTTP_RETRY_DELAY='2',GDAL_CACHEMAX='96')
def caixa(x0,z0,x1,z1,m):
    X,Z=np.meshgrid([x0,x1],[z0,z1]); E,N=utm(X,Z); return [float(v) for v in (E.min()-m,N.min()-m,E.max()+m,N.max()+m)]
ano,modo=sys.argv[1],sys.argv[2]
mf=B+f'manifesto_{ano}.json'
if not os.path.exists(mf):
    open(mf,'wb').write(urllib.request.urlopen(f'https://storage.googleapis.com/open-buildings-temporal-data/v1/manifests/95_EPSG_32723_{ano}_06_30.json',context=ssl.create_default_context()).read())
d=json.load(open(mf)); U=d['uriPrefix'].replace('gs://','/vsicurl/https://storage.googleapis.com/')
res=1 if modo=='perto' else 4
cx=caixa(X0,Z0,X0+(NX-1)*CEL,Z0+(NZ-1)*CEL,100) if modo=='perto' else caixa(-13000,-16500,14500,14500,0)
E0,N0,E1,N1=[np.floor(cx[0]/res)*res,np.floor(cx[1]/res)*res,np.ceil(cx[2]/res)*res,np.ceil(cx[3]/res)*res]
W,H=int((E1-E0)/res),int((N1-N0)/res); print(modo,ano,W,H,flush=True)
alt=np.zeros((H,W),'u1'); pre=np.zeros((H,W),'u1'); t0=time.time()
for s in d['tilesets'][0]['sources']:
    a=s['affineTransform']; w,h=s['dimensions']['width'],s['dimensions']['height']
    x0=a['translateX']; x1=x0+w*a['scaleX']; y1=a['translateY']; y0=y1+h*a['scaleY']
    if not(x0<E1 and x1>E0 and y0<N1 and y1>N0): continue
    with rasterio.open(U+s['uris'][0]) as r:
        # blocos de 2048 px de saida
        for by in range(0,H,2048):
            for bx in range(0,W,2048):
                bw,bh=min(2048,W-bx),min(2048,H-by)
                be0,bn1=E0+bx*res,N1-by*res; be1,bn0=be0+bw*res,bn1-bh*res
                ie0,ie1,in0,in1=max(be0,x0),min(be1,x1),max(bn0,y0),min(bn1,y1)
                ie0,in0=np.ceil(ie0/res)*res,np.ceil(in0/res)*res; ie1,in1=np.floor(ie1/res)*res,np.floor(in1/res)*res
                if ie1<=ie0 or in1<=in0: continue
                ow,oh=int((ie1-ie0)/res),int((in1-in0)/res)
                q=r.read([2,3],window=from_bounds(ie0,in0,ie1,in1,r.transform),out_shape=(2,oh,ow),resampling=Resampling.average)
                q[~np.isfinite(q)|(q<0)]=0
                if q[1].max()<=0: continue
                cy,cc=int((N1-in1)/res),int((ie0-E0)/res); sl=np.s_[cy:cy+oh,cc:cc+ow]
                hh=np.clip(np.rint(q[0]*2),0,255).astype('u1'); pp=np.clip(np.rint(q[1]*255),0,255).astype('u1')
                m=pp>pre[sl]; alt[sl][m]=hh[m]; pre[sl][m]=pp[m]
    print(s['uris'][0],round(time.time()-t0),'s',flush=True)
np.savez(B+f'gob25_{modo}_{ano}.npz',alt2=alt,pre=pre,E0=E0,N1=N1,res=res); print('ok',alt.max()/2,(pre>127).mean())
