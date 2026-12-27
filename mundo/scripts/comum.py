"""Funcoes comuns: ler satelite e relevo, amostrar no quadro local, gravar sem deixar ninguem ler pela metade."""
import os,sys,json,numpy as np,numba as nb
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from quadro import *
RAIZ='/home/claude/partiu-litoral/mundo'; BRUTO=RAIZ+'/bruto/'; SAIDA=os.environ.get('MUNDO_SAIDA',RAIZ+'/real/'); FOTOS='/home/claude/partiu-litoral/fotos/'; TMP=RAIZ+'/bruto/tmp/'
os.makedirs(TMP,exist_ok=True); os.makedirs(SAIDA,exist_ok=True)
JUL,DEZ,NOV='S2B_23KLP_20260719_1_L2A','S2B_23KLP_20251211_0_L2A','S2B_23KLP_20251121_0_L2A'
SOL=np.array([-0.1956,0.1536,-0.9686]); SOL=SOL/np.linalg.norm(SOL)
def grava(nome,a,tipo):
    a=np.ascontiguousarray(a).astype(tipo); t=SAIDA+nome+'.tmp'; a.tofile(t); os.replace(t,SAIDA+nome); print('gravado',nome,a.shape,round(a.nbytes/1e6,1),'MB',float(a.min()),float(a.max()),flush=True)
def grava_json(nome,o):
    t=SAIDA+nome+'.tmp'; json.dump(o,open(t,'w'),ensure_ascii=False,indent=1); os.replace(t,SAIDA+nome)
def grava_img(cam,im,**k):
    b,e=os.path.splitext(cam); t=b+'.tmp'+e; im.save(t,**k); os.replace(t,cam); print('gravado',cam,im.size,round(os.path.getsize(cam)/1e3),'kB',flush=True)
def s2(c,b,qual='perto'):
    """banda em refletancia (o deslocamento -0.1 ja vem aplicado nestes COGs), E do canto, N do canto, resolucao"""
    f=np.load(f'{BRUTO}s2/{qual}_{c}_{b}.npz'); return f['d'][0].astype('f4')*1e-4,float(f['E0']),float(f['N1']),float(f['res'])
def eixo_local(cel=CEL,nx=NX,nz=NZ,x0=X0,z0=Z0): return x0+np.arange(nx)*float(cel), z0+np.arange(nz)*float(cel)
@nb.njit(cache=True,fastmath=True)
def _w3(t): # B-spline cubica (exige pre-filtro)
    a=1-t; return a*a*a/6,(3*t*t*t-6*t*t+4)/6,(3*a*a*a-6*a*a+4)/6,t*t*t/6
@nb.njit(cache=True,fastmath=True)
def _am3(c,px0,py0,dxx,dxy,dyx,dyy,nx,nz):
    H,W=c.shape; o=np.empty((nz,nx),np.float32)
    for i in range(nz):
        for j in range(nx):
            u=px0+dxx*j+dxy*i; v=py0+dyx*j+dyy*i
            iu=int(np.floor(u)); iv=int(np.floor(v)); wu=_w3(u-iu); wv=_w3(v-iv); s=0.0
            for a in range(4):
                y=min(max(iv-1+a,0),H-1); q=0.0
                for b in range(4): q+=wu[b]*c[y,min(max(iu-1+b,0),W-1)]
                s+=wv[a]*q
            o[i,j]=s
    return o
@nb.njit(cache=True,fastmath=True)
def _am1(c,px0,py0,dxx,dxy,dyx,dyy,nx,nz):
    H,W=c.shape; o=np.empty((nz,nx),np.float32)
    for i in range(nz):
        for j in range(nx):
            u=px0+dxx*j+dxy*i; v=py0+dyx*j+dyy*i
            iu=int(np.floor(u)); iv=int(np.floor(v)); fu=u-iu; fv=v-iv
            x0=min(max(iu,0),W-1); x1=min(max(iu+1,0),W-1); y0=min(max(iv,0),H-1); y1=min(max(iv+1,0),H-1)
            o[i,j]=(c[y0,x0]*(1-fu)+c[y0,x1]*fu)*(1-fv)+(c[y1,x0]*(1-fu)+c[y1,x1]*fu)*fv
    return o
def para_local(a,E0,N1,res,cel=CEL,nx=NX,nz=NZ,x0=X0,z0=Z0,ordem=3):
    """amostra um raster norte-acima (centro do pixel em E0+res/2) na grade local"""
    from scipy.ndimage import spline_filter
    e0,n0=utm(x0,z0); ex,nx_=R[0]*cel,R[1]*cel; ez,nz_=-F[0]*cel,-F[1]*cel
    p=((float(e0)-E0)/res-.5,(N1-float(n0))/res-.5,ex/res,ez/res,-nx_/res,-nz_/res)
    a=np.asarray(a)
    if ordem==1: return _am1(a.astype(np.float32),*p,nx,nz)
    return _am3(spline_filter(a.astype(np.float64),order=3,mode='mirror').astype(np.float32),*p,nx,nz)
def suave(e0,e1,x): t=np.clip((x-e0)/(e1-e0),0,1); return t*t*(3-2*t)
def u8(a): return np.clip(np.rint(np.asarray(a)*255),0,255).astype('u1')
