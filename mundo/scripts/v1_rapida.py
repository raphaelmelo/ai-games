"""Versao simples para o motor comecar. Sera sobrescrita pela boa."""
from comum import *
import rasterio
from rasterio.merge import merge
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt as edt, label, uniform_filter
from PIL import Image
x,z=eixo_local(); 
# relevo em UTM 10 m cobrindo o horizonte
fs=[rasterio.open(BRUTO+f) for f in('dem_S24.tif','dem_S25.tif')]; m,t=merge(fs)
E0,N1,W,H=351000.,7371500.,4950,4950
dem=np.zeros((H,W),'f4'); reproject(m[0],dem,src_transform=t,src_crs=fs[0].crs,dst_transform=from_origin(E0,N1,10,10),dst_crs='EPSG:32723',resampling=Resampling.cubic); np.save(TMP+'dem10_grande.npy',dem); del m
d=para_local(dem,E0,N1,10)
g,e,n,r=s2(JUL,'green'); ni=s2(JUL,'nir')[0]; re=s2(JUL,'red')[0]; bl=s2(JUL,'blue')[0]
nd=(g-ni)/(g+ni+1e-4); w=para_local(gf(nd,.6),e,n,r); terra=w<0.05
l,k=label(~terra); tam=np.bincount(l.ravel()); mar=tam>40000; mar[0]=False; terra=~mar[l]; l,k=label(terra); tam=np.bincount(l.ravel()); ok=tam>150; ok[0]=False; terra=ok[l]
mg=(edt(terra)-edt(~terra)).astype('f4')*2; mg=gf(mg,1.5)
ndvi=para_local((ni-re)/(ni+re+1e-4),e,n,r); lum=para_local((g+re+bl)/3,e,n,r)
base=gf(d,6)
morro=suave(12,30,gf(d,18)); morro=np.maximum(morro,suave(9,16,base)*suave(.62,.74,gf(ndvi,8)))
plano=3+4*(1-np.exp(-np.maximum(mg,0)/900)); plano=np.minimum(plano,.35+np.maximum(mg,0)*.055)
fundo=-np.interp(-mg,[0,30,100,400,900],[0,1,2.5,6,12])
h=np.where(mg>0,plano*(1-morro)+np.maximum(np.maximum(d-3*suave(.6,.8,ndvi),plano),np.minimum(mg*.5,6)*0+plano)*morro,fundo).astype('f4'); h=np.where(mg>0,np.maximum(h,.05),h)
areia=suave(.15,.2,lum)*suave(.32,.2,ndvi)*suave(130,90,mg)*suave(-3,2,mg)*(1-morro); areia=gf(areia,1)
mata=suave(.6,.75,ndvi)*(mg>0); rocha=(mg>0)*suave(28,8,mg)*morro
grava('altura.f32',h,'<f4'); grava('margem.f32',np.clip(mg,-600,600),'<f4'); grava('areia.u8',u8(areia),'u1'); grava('mata.u8',u8(mata),'u1'); grava('rocha.u8',u8(rocha),'u1')
c=np.dstack([para_local(b,e,n,r,cel=4,nx=1500,nz=2000) for b in(re,g,bl)]); c=np.clip(c/.27,0,1)**(1/2.2); grava_img(SAIDA+'cor.webp',Image.fromarray(u8(c)),quality=90,method=4)
dl=para_local(dem,E0,N1,10,cel=40,nx=1024,nz=1024,x0=LX0,z0=LZ0); gl,el,nl,rl=s2(JUL,'green','longe'); nil=s2(JUL,'nir','longe')[0]
wl=para_local((gl-nil)/(gl+nil+1e-4),el,nl,rl,cel=40,nx=1024,nz=1024,x0=LX0,z0=LZ0); hl=np.where((wl>.05)&(dl<2.5),-12,np.maximum(dl,.5)).astype('f4')
# dentro da area detalhada usa a propria
xl,zl=eixo_local(40,1024,1024,LX0,LZ0); J,I=np.meshgrid((xl-X0)/2,(zl-Z0)/2); dn=(J>=0)&(J<=NX-1)&(I>=0)&(I<=NZ-1); hs=uniform_filter(h,21); hl[dn]=hs[I[dn].astype(int),J[dn].astype(int)]
grava('altura_longe.f32',hl,'<f4'); print('nan',np.isnan(h).sum())
