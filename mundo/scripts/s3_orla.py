"""Linhas da orla da Enseada (e, mais simples, das outras praias): fim da areia, calcadao, eixo da avenida, frente dos predios.
Tudo medido em transectos perpendiculares a linha d'agua. Saida: bruto/tmp/orla.npz"""
from comum import *
from scipy.ndimage import gaussian_filter1d as g1, gaussian_filter as gf, map_coordinates, uniform_filter1d as u1, median_filter
from scipy.interpolate import PchipInterpolator
c=np.load(TMP+'costa.npz'); TR=json.loads(str(c['trechos'])); BR=c['bruto']
S=np.load(TMP+'s2comp.npz'); e0,n1,r=[float(S[a]) for a in('E0','N1','res')]
G=np.load(BRUTO+'gob/gob25_perto_2023.npz'); ge,gn=float(G['E0']),float(G['N1'])
JB=[s2(JUL,b)[0] for b in('red','green','blue','nir')]; VB=[S['ver_'+b] for b in('red','green','blue','nir')]
def tira(nome,w,sig,passo=2):
    ia,ib=TR[nome]; q=BR[ia:ib+1]; m='nearest'; qs=np.c_[g1(q[:,0],sig,mode=m),g1(q[:,1],sig,mode=m)]
    t=np.gradient(qs,axis=0); t/=np.hypot(*t.T)[:,None]; n=np.c_[t[:,1],-t[:,0]]; nm=c['nmar'][ia:ib+1]
    if (n*nm).sum()>0: n=-n         # n aponta para a terra
    k=np.arange(0,len(q),passo); X=qs[k,0,None]+n[k,0,None]*w; Z=qs[k,1,None]+n[k,1,None]*w; E,N=utm(X,Z)
    am=lambda a:map_coordinates(a,[(n1-N)/r-.5,(E-e0)/r-.5],order=3,mode='nearest')
    J=np.dstack([am(b) for b in JB]); V=np.dstack([am(b) for b in VB]); P=map_coordinates(G['pre'],[(gn-N)-.5,(E-ge)-.5],order=1).astype('f4')/255; H=map_coordinates(G['alt2'],[(gn-N)-.5,(E-ge)-.5],order=1).astype('f4')/2
    return dict(q=qs[k],n=n[k],J=J,V=V,P=P,H=H,w=w,ds=2.0*passo)
@nb.njit(cache=True)
def caminho(C,mx,lam):
    """caminho de custo minimo de cima a baixo; anda no maximo mx colunas por linha"""
    n,m=C.shape; A=np.empty((n,m)); B=np.zeros((n,m),np.int32); A[0]=C[0]
    for i in range(1,n):
        for j in range(m):
            b=1e18; bj=j
            for d in range(-mx,mx+1):
                k=j+d
                if 0<=k<m:
                    v=A[i-1,k]+lam*d*d
                    if v<b: b=v; bj=k
            A[i,j]=b+C[i,j]; B[i,j]=bj
    p=np.empty(n,np.int32); p[-1]=np.argmin(A[-1])
    for i in range(n-1,0,-1): p[i-1]=B[i,p[i]]
    return p
def linhas(nome,w,sig,avenida=True):
    T=tira(nome,w,sig); J,V,P,H=T['J'],T['V'],T['P'],T['H']; nd=lambda a:(a[...,3]-a[...,0])/(a[...,3]+a[...,0]+1e-3)
    vj,vv=nd(J),nd(V); lum=.5*J[...,:3].mean(-1)+.5*V[...,:3].mean(-1); lum=gf(lum,(1.5,1)); verde=gf(.5*vj+.5*vv,(1.5,1))
    # fim da areia: maior queda de brilho, da areia seca para calcadao, jardim ou rua
    seca=np.percentile(lum[:, (w>30)&(w<130)],92,axis=1); seca=g1(median_filter(seca,31,mode='nearest'),15,mode='nearest')[:,None]
    q=np.gradient(gf(lum/seca,(1,2)),axis=1); acima=np.cumsum(np.where(w>25,(lum/seca<.45)&True,False),1)*.02     # nao deixa passar do primeiro vale escuro
    Ca=q*18+acima+np.where(w<18,3.,0)+gf((lum/seca>.8).astype(float)[:,::-1],0)[:,::-1]*0
    a=caminho(Ca,2,.06).astype(float)
    a=g1(median_filter(w[a.astype(int)],9,mode='nearest'),3.0,mode='nearest')
    if not avenida: return T,a,None,None
    Pb=u1(gf(P,(2,0)),15,axis=1); 
    Cv=3.2*Pb+1.6*np.clip(verde,0,.6)+7*np.clip(lum/seca-.62,0,.4)+1.5*np.clip(.20-lum/seca,0,.2)*5+.0
    d=w[None]-a[:,None]; Cv=Cv+np.where(d<9,4,0)+np.where(d>34,(d-34)*.12,0)
    v=w[caminho(Cv,2,.10)].astype(float); v=g1(median_filter(v,15,mode='nearest'),9,mode='nearest')
    # frente dos predios: primeira presenca firme alem do eixo da avenida
    f=np.full(len(v),np.nan); Pf=gf(P,(1.2,1))
    for i in range(len(v)):
        j=np.flatnonzero((w>v[i]+4)&(Pf[i]>.45)); 
        if len(j) and w[j[0]]-v[i]<40: f[i]=w[j[0]]
    return T,a,v,f
if __name__=='__main__':
    from PIL import Image,ImageDraw
    w=np.arange(-60,260,1.0); T,a,v,f=linhas('enseada',w,30)
    np.savez(TMP+'orla.npz',q=T['q'],n=T['n'],a=a,v=v,f=f,ds=T['ds'])
    g=lambda A:np.clip((A[...,:3]-.01)/.33,0,1)**(1/2.2); im=np.concatenate([g(T['J']),g(T['V']),np.dstack([T['P'],np.clip(T['H']/40,0,1),T['P']*0])],1); im=im.repeat(2,1); im=Image.fromarray(u8(im)); d=ImageDraw.Draw(im); L=len(w)
    for k in range(3):
        for ln,cor in((a,(255,0,0)),(v,(0,200,255)),(f,(255,0,255))): d.line([((k*L+x_+60)*2,y) for y,x_ in enumerate(ln) if np.isfinite(x_)],fill=cor)
    im.crop((0,0,1920,700)).save('/tmp/claude-0/s/182227891979/scratchpad/or_a.png'); im.crop((0,640,1920,1320)).save('/tmp/claude-0/s/182227891979/scratchpad/or_b.png')
    print('largura da areia: media %.1f m, min %.1f, max %.1f'%(a.mean(),a.min(),a.max()),'| areia ao eixo da avenida %.1f m'%np.median(v-a),'| eixo a frente dos predios %.1f m'%np.nanmedian(f-v))
