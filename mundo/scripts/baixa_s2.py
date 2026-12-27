"""Baixa so a janela das cenas Sentinel-2 L2A (COG publico). Reexecutavel: pula o que ja existe."""
import os,sys,json,time,numpy as np,rasterio
from rasterio.windows import from_bounds,Window
from rasterio.enums import Resampling
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from quadro import *
RAIZ='/home/claude/partiu-litoral/mundo'; B=RAIZ+'/bruto/s2/'
os.makedirs(B,exist_ok=True)
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MULTIRANGE='YES',GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES',GDAL_HTTP_MAX_RETRY='5',GDAL_HTTP_RETRY_DELAY='2',VSI_CACHE='TRUE',GDAL_CACHEMAX='128')
cen={f['id']:f for f in json.load(open(RAIZ+'/bruto/cenas.json'))['features']}
def caixa(x0,z0,x1,z1,m=300):
    X,Z=np.meshgrid([x0,x1],[z0,z1]); E,N=utm(X,Z); return E.min()-m,N.min()-m,E.max()+m,N.max()+m
PERTO=caixa(X0,Z0,X0+(NX-1)*CEL,Z0+(NZ-1)*CEL,600)
LONGE=caixa(LX0,LZ0,LX0+LN*LCEL,LZ0+LN*LCEL,200)
def ler(cid,banda,cx,res,nome):
    fn=f'{B}{nome}_{cid}_{banda}.npz'
    if os.path.exists(fn): return
    t=time.time(); href=cen[cid]['assets'][banda]['href']
    with rasterio.open('/vsicurl/'+href) as s:
        # alinha a janela na grade de res metros
        a=[np.floor(cx[0]/res)*res,np.floor(cx[1]/res)*res,np.ceil(cx[2]/res)*res,np.ceil(cx[3]/res)*res]
        w=from_bounds(*a,transform=s.transform); W=int(round((a[2]-a[0])/res)); H=int(round((a[3]-a[1])/res))
        d=s.read(window=w,out_shape=(s.count,H,W),resampling=Resampling.average if res>s.res[0]*1.5 else Resampling.nearest,boundless=False)
        np.savez_compressed(fn,d=d,E0=a[0],N1=a[3],res=res)
    print(nome,cid,banda,d.shape,round(time.time()-t,1),'s',flush=True)
if __name__=='__main__':
    modo=sys.argv[1]
    if modo=='perto':
        for c in sys.argv[2].split(','):
            for b,r in (('blue',10),('green',10),('red',10),('nir',10),('swir16',20),('swir22',20),('nir08',20),('rededge1',20),('scl',20)):
                ler(c,b,PERTO,r,'perto')
    else:
        for c in sys.argv[2].split(','):
            for b in ('blue','green','red','nir','swir16'): ler(c,b,LONGE,20,'longe')
