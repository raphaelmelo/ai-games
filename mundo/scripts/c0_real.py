"""Do relevo real (GLO-30, superficie) tira copa e predio e separa MORRO de PLANICIE. Grade UTM de 10 m cobrindo todo o horizonte.
Saida bruto/tmp/real10.npz: morro (altura acima da planicie), mata, agua, urbano."""
from comum import *
import cv2
from scipy.ndimage import gaussian_filter as gf, zoom, label, maximum_filter
from skimage.morphology import reconstruction
dem=np.load(TMP+'dem10_grande.npy'); H,W=dem.shape; UE,UN=351000.,7371500.      # canto norte-oeste da grade de 10 m
def do_s2(nome):
    """traz uma banda 20 m da janela larga para a grade de 10 m"""
    a,e,n,r=s2(JUL,nome,'longe'); yy,xx=np.mgrid[0:H,0:W].astype('f4'); return cv2.remap(a,((UE+(xx+.5)*10-e)/r-.5),((n-(UN-(yy+.5)*10))/r-.5),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
g,n_,r_,s_=[do_s2(b) for b in('green','nir','red','swir16')]
agua=((g-n_)/(g+n_+1e-4)>.06)|((n_<.05)&(s_<.03)); ndvi=(n_-r_)/(n_+r_+1e-4); mata=suave(.6,.78,gf(ndvi,1))*(~agua); urb=suave(.5,.25,gf(ndvi,1))*(~agua)
d=gf(dem,1.1)-8.0*gf(mata,2)            # copa: a banda X para perto do topo das arvores
gob=np.load(BRUTO+'gob/gob25_longe_2023.npz'); v=(gob['alt2'].astype('f4')/2)*(gob['pre'].astype('f4')/255); v=cv2.blur(v,(5,5)); ge,gn=float(gob['E0']),float(gob['N1']); yy,xx=np.mgrid[0:H,0:W].astype('f4')
vol=cv2.remap(v,(UE+(xx+.5)*10-ge)/4-.5,(gn-(UN-(yy+.5)*10))/4-.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT); d=d-.27*gf(vol,2.2)
ac=d-5.0                                 # acima da planicie (cota media 5 m)
marca=np.where(gf(ac,3)>19,ac,0); sem=reconstruction(np.minimum(marca,np.maximum(ac,0)),np.maximum(ac,0),method='dilation'); con=(np.maximum(ac,0)>2.2)&(sem>2.2)
# so fica o que e ligado a um morro de verdade; ilhotas pequenas entram a parte
l,k=label(con); mx=np.zeros(k+1); np.maximum.at(mx,l.ravel(),gf(ac,1.5).ravel()); ar=np.bincount(l.ravel()); vm=np.zeros(k+1); np.add.at(vm,l.ravel(),gf(mata,1).ravel()); vm/=np.maximum(ar,1)
ok=(mx>22)&((vm>.45)|(ar>3000)); ok[0]=False   # calombo de torre nao e morro: morro tem mata
m=gf(ok[l].astype('f4'),1.5)
hh=np.maximum(ac,0)*suave(1.5,11,ac)*m; hh[agua&(hh<6)]=0
np.savez_compressed(TMP+'real10.npz',hh=hh.astype('f4'),mata=u8(mata),agua=agua,urb=u8(urb),UE=UE,UN=UN); print('morro max',hh.max(),'area de morro',(hh>5).mean().round(3))
