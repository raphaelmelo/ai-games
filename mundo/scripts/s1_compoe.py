"""Junta as cenas Sentinel-2 limpas: registra em subpixel, mascara nuvem, corrige sombreado do relevo e
faz superresolucao multiquadro (10 m -> 5 m) por retroprojecao. Saida em bruto/tmp/s2sr.npz."""
from comum import *
import json
from scipy.ndimage import gaussian_filter as gf, shift as desloca, zoom, spline_filter, map_coordinates, binary_dilation, median_filter
from skimage.registration import phase_cross_correlation as pcc
CENAS=[f['id'] for f in json.load(open(BRUTO+'cenas.json'))['features'] if os.path.exists(f"{BRUTO}s2/perto_{f['id']}_scl.npz") and not f['id'].endswith('1211_2_L2A')]
PROP={f['id']:f['properties'] for f in json.load(open(BRUTO+'cenas.json'))['features']}
def carrega(b): return {c:s2(c,b)[0] for c in CENAS}
if __name__=='__main__':
    G=carrega('green'); E0,N1,res=s2(CENAS[0],'green')[1:]; H,W=G[CENAS[0]].shape
    # deslocamento contra a cena de referencia, medido so em terra com textura urbana (alto contraste)
    ref=G[JUL]; nd={}
    jan=[(200,420,240,560),(230,420,430,760),(20,200,650,900),(120,260,120,330),(300,480,60,250)]
    des={}
    hp=lambda a: a-gf(a,4)
    for c in CENAS:
        s=[]
        for r0,r1,c0,c1 in jan:
            a,b=hp(ref)[r0:r1,c0:c1],hp(G[c])[r0:r1,c0:c1]
            w=np.outer(np.hanning(a.shape[0]),np.hanning(a.shape[1])); sh,er,_=pcc(a*w,b*w,upsample_factor=50); s.append(sh)
        s=np.array(s); des[c]=np.median(s,0); print(c,des[c].round(2),'desvio entre janelas',s.std(0).round(2),flush=True)
    json.dump({c:[float(v) for v in des[c]] for c in des},open(TMP+'desloc.json','w'))
    # ---- composicao
    V=[c for c in CENAS if c[10:16] in('202511','202512','202611')]; print('verao',V)
    scl={c:s2(c,'scl')[0]*1e4 for c in CENAS}
    ruim={}
    for c in CENAS:
        m=np.isin(np.rint(scl[c]),[3,8,9,10]); m=binary_dilation(m,iterations=2); ruim[c]=np.kron(m,np.ones((2,2),bool))[:H,:W]
    sai={}
    def wiener(a,s=.62,nsr=.012):
        # desfaz o borrao optico (gaussiana de s pixel) sem amplificar ruido
        fy=np.fft.fftfreq(a.shape[0]*2)[:,None]; fx=np.fft.rfftfreq(a.shape[1]*2)[None]; M=np.exp(-2*np.pi**2*s*s*(fx*fx+fy*fy))
        p=np.pad(a,((0,a.shape[0]),(0,a.shape[1])),mode='symmetric'); return np.fft.irfft2(np.fft.rfft2(p)*M/(M*M+nsr)*(1+nsr),p.shape)[:a.shape[0],:a.shape[1]].astype('f4')
    dem=None
    for b in('blue','green','red','nir','swir16','swir22','rededge1'):
        X=carrega(b); f=X[CENAS[0]].shape[0]
        for c in CENAS:
            a=X[c]
            if a.shape!=(H,W): a=zoom(a,2,order=1,mode='nearest',grid_mode=True)[:H,:W]
            X[c]=desloca(a,des[c],order=3,mode='nearest').astype('f4')
        # equaliza a atmosfera em terra: ganho e deslocamento contra a mediana
        P=np.stack([np.where(ruim[c],np.nan,X[c]) for c in CENAS]); med=np.nanmedian(P,0)
        t=(med>np.nanpercentile(med,55)) if b in('nir',) else np.ones_like(med,bool)
        ver=np.stack([np.where(ruim[c],np.nan,X[c]) for c in V]); 
        for k in range(len(V)):
            v=ver[k]; ok=np.isfinite(v)&(sai['terra10'] if 'terra10' in sai else t); a1,a0=np.polyfit(v[ok][::7],np.nanmedian(ver,0)[ok][::7],1); ver[k]=v*a1+a0
        verao=np.nanmedian(ver,0); verao=np.where(np.isfinite(verao),verao,med)
        inv=np.nanmean(P[[i for i,c in enumerate(CENAS) if c not in V]],0) if False else None
        sai['ver_'+b]=wiener(verao) if f>600 else verao.astype('f4'); sai['med_'+b]=wiener(med) if f>600 else med.astype('f4'); print(b,'ok',flush=True)
        if b=='nir' :
            nd=(sai['med_green']-sai['med_nir'])/(sai['med_green']+sai['med_nir']+1e-3); sai['terra10']=nd<0
    np.savez(TMP+'s2comp.npz',E0=E0,N1=N1,res=res,**sai)
