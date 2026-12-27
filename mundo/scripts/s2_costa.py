"""Linha d'agua subpixel (Sentinel-2), tipo de costa (areia ou pedra) e distancia com sinal.
Saidas: margem.f32 e bruto/tmp/costa.npz (polilinhas finais, tipo, comprimento de arco) + campos por celula."""
from comum import *
from skimage.measure import find_contours
from scipy.ndimage import gaussian_filter as gf, gaussian_filter1d as g1, map_coordinates, median_filter, label
from scipy.spatial import cKDTree
rng=np.random.default_rng(7)
DETALHE=os.environ.get('COSTA_DETALHE','0')=='1'   # 0: contorno medido limpo (materia-prima); 1: cuspides, recorte fractal e pedras soltas
PAD=560; cel=2.0; px0,pz0=X0-PAD,Z0-PAD; pnx,pnz=int((NX-1)+PAD),int((NZ-1)+PAD)
C=np.load(TMP+'s2comp.npz'); E0,N1,res=[float(C[k]) for k in('E0','N1','res')]
def up(a,o=3): return para_local(a,E0,N1,res,cel=cel,nx=pnx,nz=pnz,x0=px0,z0=pz0,ordem=o)
def ndwi(g,n): return (g-n)/(g+n+1e-4)
jg,jn,jr=[up(s2(JUL,b)[0]) for b in('green','nir','red')]
J=ndwi(jg,jn); M=ndwi(up(C['med_green']),up(C['med_nir'])); V=ndwi(up(C['ver_green']),up(C['ver_nir']))
# na sombra dura das torres (inverno) o indice de julho nao presta: usa o de verao, com sol alto
som=suave(.045,.028,gf(jr,2))*suave(.05,.02,gf(jn,2)*0+gf(jg,2)); som=gf(som,3)
I=J*(1-som)+(.5*M+.5*(V-.04))*som
cs=find_contours(gf(I,1.0),0.0); cs.sort(key=len,reverse=True)
P=[np.c_[px0+c[:,1]*cel,pz0+c[:,0]*cel] for c in cs]
main=P[0] if P[0][0,1]<P[0][-1,1] else P[0][::-1]
print('costa principal',len(main),main[0],main[-1])
# ilhas: lacos fechados do lado do mar que tambem existem na mediana das cenas
nirm=up(C['med_nir']); terra_main=None
def reamostra(p,ds=2.0,fecha=False):
    if fecha: p=np.r_[p,p[:1]]
    d=np.hypot(*np.diff(p,axis=0).T); k=np.r_[True,d>1e-9]; p=p[k]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    n=max(int(round(s[-1]/ds)),8); u=np.linspace(0,s[-1],n+1); q=np.c_[np.interp(u,s,p[:,0]),np.interp(u,s,p[:,1])]
    return q[:-1] if fecha else q
mt=cKDTree(main)
ilhas=[]
xm=lambda z: np.interp(z,main[:,1],main[:,0]) if False else None
for p in P[1:]:
    if len(p)<14 or np.hypot(*(p[0]-p[-1]))>4: continue
    a=.5*abs(np.dot(p[:,0],np.roll(p[:,1],1))-np.dot(p[:,1],np.roll(p[:,0],1))); c=p.mean(0)
    k=np.argmin(np.abs(main[:,1]-c[1])+1e3*(np.abs(main[:,1]-c[1])>6)); 
    mar=np.sum((main[:-1,1]<=c[1])!=(main[1:,1]<=c[1]))
    cr=[(main[i,0]+(c[1]-main[i,1])/(main[i+1,1]-main[i,1]+1e-12)*(main[i+1,0]-main[i,0])) for i in np.nonzero((main[:-1,1]<=c[1])!=(main[1:,1]<=c[1]))[0]]
    dentro=sum(v<c[0] for v in cr)%2==1
    ii,jj=(c[1]-pz0)/cel,(c[0]-px0)/cel; nv=map_coordinates(nirm,[[ii],[jj]],order=1)[0]
    if not dentro and a>220 and nv>.045: ilhas.append(p); print('ilha area',round(a),'centro',c.round(),'nir',round(float(nv),3))
    elif not dentro and a>120: print('   descartada',round(a),c.round(),round(float(nv),3))
np.savez(TMP+'costa_bruta.npz',main=main,**{f'i{k}':v for k,v in enumerate(ilhas)})
# amostrador na grade com folga
def am(a,x,z,o=1): return map_coordinates(a,[(np.asarray(z)-pz0)/cel,(np.asarray(x)-px0)/cel],order=o,mode='nearest')
def normais(q,s=6,fecha=False):
    m='wrap' if fecha else 'nearest'; a=np.c_[g1(q[:,0],s,mode=m),g1(q[:,1],s,mode=m)]
    t=(np.roll(a,-1,0)-np.roll(a,1,0)) if fecha else np.gradient(a,axis=0); t/=np.maximum(np.hypot(*t.T),1e-9)[:,None]; return np.c_[t[:,1],-t[:,0]]
def ruido1(n,lam,ds=2.0,fecha=False):
    a=g1(rng.standard_normal(n+(0 if fecha else 400)),lam/ds/3.2,mode='wrap'); a=a if fecha else a[200:200+n]; return a/(a.std()+1e-9)
linhas=[]
ver_r=up(C['ver_red']); ndv=(jn-jr)/(jn+jr+1e-4); veV=up(C['ver_nir']); ndvV=(veV-ver_r)/(veV+ver_r+1e-4)
for k,p in enumerate([main]+ilhas):
    f=k>0; q=reamostra(p,2.0,f); 
    base=np.c_[g1(q[:,0],2.2,mode='wrap' if f else 'nearest'),g1(q[:,1],2.2,mode='wrap' if f else 'nearest')]
    n=normais(base,6,f)
    if am(I,*(base-n*14).T).mean()>am(I,*(base+n*14).T).mean(): n=-n   # n aponta para o MAR (indice maior)
    # sinal por vertice: confere que em quase todos o mar esta do lado n
    # brilho da faixa logo acima da agua
    br=np.mean([am(jr,*(base-n*d).T) for d in (12,18,24,30)],0); bv=np.mean([am(ver_r,*(base-n*d).T) for d in (20,28,36)],0); vg=np.mean([am(ndvV,*(base-n*d).T) for d in (22,30,38)],0)
    linhas.append(dict(p=base,n=n,br=br,bv=bv,vg=vg,fecha=f))

# ---- trechos de areia: conferidos um a um na imagem (canto a canto); o resto da costa e pedra
PRAIAS=dict(pitangueiras=((-1080,-4790),(-475,-3215)),enseada=((-295,-2835),(-1108,1753)),eden=((-652,3478),(-548,3476)),sorocotuba=((-150,3532),(-72,3514)),mar_casado=((908,3688),(1000,4358)))
L=linhas[0]; q=L['p']; ds=2.0; s=np.arange(len(q))*ds
areia=np.zeros(len(q)); pid=np.full(len(q),-1); tr={}
for k,(nome,(a,b)) in enumerate(PRAIAS.items()):
    ia=int(np.argmin(np.hypot(*(q-np.array(a)).T))); ib=int(np.argmin(np.hypot(*(q-np.array(b)).T))); ia,ib=min(ia,ib),max(ia,ib); tr[nome]=(ia,ib); areia[ia:ib+1]=1; pid[ia:ib+1]=k; print(nome,q[ia].round(),q[ib].round(),(ib-ia)*2,'m')
areiaS=np.clip(g1(areia,5),0,1)               # transicao de uns 20 m no encontro com a pedra
def fractal(n,oit,fecha=False): return sum(a*ruido1(n,l,2.0,fecha) for l,a in oit)
def recorta(base,n,r,fecha):
    """r = 1 pedra, 0 areia. Pedra ganha recorte irregular; areia fica lisa com cuspides."""
    m='wrap' if fecha else 'nearest'; N=len(base)
    liso=np.c_[g1(base[:,0],9,mode=m),g1(base[:,1],9,mode=m)]; fino=np.c_[g1(base[:,0],1.5,mode=m),g1(base[:,1],1.5,mode=m)]
    p=liso*(1-r[:,None])+fino*r[:,None]
    rug=np.clip(1+.45*ruido1(N,160,2.0,fecha),.35,1.7); f=fractal(N,((30,1.9),(15,1.5),(8,.9)),fecha)
    f=np.where(f>0,f*1.15,f*.95)*rug          # pontas mais agudas que as reentrancias
    # cuspides: chifre agudo para o mar, baia redonda, passo de 25 a 40 m que deriva ao longo da praia
    passo=32+5.5*ruido1(N,420,2.0,fecha); fase=np.cumsum(2.0/np.clip(passo,24,42)); env=np.clip(.8+.4*ruido1(N,300,2.0,fecha),.15,1.35)
    cu=(1-2*np.abs(np.sin(np.pi*fase))**.75)*1.25*env
    if not DETALHE: f=f*0; cu=cu*0
    return p+n*(f*r+cu*(1-r))[:,None],fase,env
R1=1-areiaS; pf,fase,env=recorta(q,L['n'],R1,False)
anel=[dict(p=pf,r=R1,h=np.zeros(len(pf)),bruto=q)]
for l in linhas[1:]:
    r=np.ones(len(l['p'])); a,_,_=recorta(l['p'],l['n'],r,True); anel.append(dict(p=a,r=r,h=np.zeros(len(a)),bruto=l['p']))
# ---- pedras soltas no mar, onde o satelite mostra arrebentacao persistente junto ao costao
esp=gf(np.maximum(up(C['med_red']),jr)*(gf(I,1)>0),1.5); cand=[]
for k,A in enumerate(anel[:]):
    base=A['bruto']; nn=linhas[k]['n']; N=len(base)
    for i in np.flatnonzero(A['r']>.95)[::3]:
        d=rng.uniform(3,24)*rng.uniform(.4,1); c=base[i]+nn[i]*d+rng.normal(0,3,2); e_=float(am(esp,[c[0]],[c[1]])[0]); pr=np.clip((e_-.05)/.16,0,1)*.42+.035
        if DETALHE and rng.random()<pr: cand.append((c,min(6.5,rng.lognormal(.95,.42)),e_))
arv=[]
for c,r,e_ in sorted(cand,key=lambda t:-t[1]):
    if all(np.hypot(*(c-a))>r+b+1.2 for a,b in arv):
        arv.append((c,r)); m=max(12,int(2*np.pi*r/1.2)); t=np.linspace(0,2*np.pi,m,endpoint=False); al=rng.uniform(0,np.pi); el=rng.uniform(.62,1)
        rr=r*(1+.16*np.sin(2*t+rng.uniform(0,6.3))+.12*np.sin(3*t+rng.uniform(0,6.3))+.07*np.sin(5*t+rng.uniform(0,6.3)))
        x_,z_=rr*np.cos(t),rr*np.sin(t)*el; p=np.c_[c[0]+x_*np.cos(al)-z_*np.sin(al),c[1]+x_*np.sin(al)+z_*np.cos(al)]
        anel.append(dict(p=p,r=np.ones(m),h=np.full(m,np.clip(r*rng.uniform(.35,.62),.7,3.2)),bruto=p))
print('pedras soltas',len(arv))
# ---- distancia com sinal exata
@nb.njit(cache=True)
def dentro(xs,zs,ax,az,bx,bz):
    """regra par-impar por linha: contagem de cruzamentos a esquerda"""
    H,W=len(zs),len(xs); o=np.zeros((H,W),np.uint8); dx=xs[1]-xs[0]; dz=zs[1]-zs[0]
    for k in range(len(ax)):
        z0,z1,x0,x1=az[k],bz[k],ax[k],bx[k]
        if z0==z1: continue
        if z0>z1: z0,z1,x0,x1=z1,z0,x1,x0
        i0=max(int(np.ceil((z0-zs[0])/dz)),0); i1=min(int(np.ceil((z1-zs[0])/dz)),H)
        for i in range(i0,i1):
            xc=x0+(zs[i]-z0)/(z1-z0)*(x1-x0); j=max(int(np.ceil((xc-xs[0])/dx)),0)
            if j<W: o[i,j]^=1
    for i in range(H):
        a=0
        for j in range(W): a^=o[i,j]; o[i,j]=a
    return o
@nb.njit(cache=True)
def perto(xs,zs,ax,az,bx,bz,raio,d,idx):
    H,W=len(zs),len(xs); dx=xs[1]-xs[0]; dz=zs[1]-zs[0]
    for k in range(len(ax)):
        i0=max(int((min(az[k],bz[k])-raio-zs[0])/dz),0); i1=min(int((max(az[k],bz[k])+raio-zs[0])/dz)+2,H); j0=max(int((min(ax[k],bx[k])-raio-xs[0])/dx),0); j1=min(int((max(ax[k],bx[k])+raio-xs[0])/dx)+2,W)
        ux,uz=bx[k]-ax[k],bz[k]-az[k]; L2=ux*ux+uz*uz+1e-12
        for i in range(i0,i1):
            for j in range(j0,j1):
                t=min(max(((xs[j]-ax[k])*ux+(zs[i]-az[k])*uz)/L2,0.),1.); e=np.hypot(xs[j]-ax[k]-t*ux,zs[i]-az[k]-t*uz)
                if e<d[i,j]: d[i,j]=e; idx[i,j]=k
x,z=eixo_local(); 
seg=[]; vid=[]; off=0; Pp=[];Rr=[];Hh=[];Bb=[]
for k,A in enumerate(anel):
    p=A['p']; n=len(p); i=np.arange(n if k>0 else n-1); seg.append(np.c_[p[i],p[(i+1)%n]]); vid.append(off+i); Pp.append(p);Rr.append(A['r']);Hh.append(A['h']);Bb.append(np.full(n,k)); off+=n
sg=np.concatenate(seg); vid=np.concatenate(vid); Pp=np.concatenate(Pp);Rr=np.concatenate(Rr);Hh=np.concatenate(Hh);Bb=np.concatenate(Bb)
T=dentro(x,z,sg[:,0],sg[:,1],sg[:,2],sg[:,3]).astype(bool)
d=np.full((NZ,NX),1e9,np.float64); idx=np.full((NZ,NX),-1,np.int32); perto(x,z,sg[:,0],sg[:,1],sg[:,2],sg[:,3],14.0,d,idx); idx=np.where(idx>=0,vid[idx],-1).astype(np.int32)
kt=cKDTree(Pp)
for i in range(0,NZ,250):
    m=d[i:i+250]>13.9; ii,jj=np.nonzero(m)
    if len(ii): a,b=kt.query(np.c_[x[jj],z[ii+i]],workers=1); d[i+ii,jj]=a; idx[i+ii,jj]=b
mg=np.where(T,d,-d).astype('f4'); print('terra',T.mean().round(3),'nan',np.isnan(mg).sum())
grava('margem.f32',np.clip(mg,-600,600),'<f4'); np.save(TMP+'mg_cheia.npy',mg); np.save(TMP+'mg_idx.npy',idx)
np.savez(TMP+'costa.npz',P=Pp,R=Rr,H=Hh,B=Bb,n0=len(pf),pid=pid,fase=fase,env=env,bruto=q,nmar=L['n'],trechos=json.dumps(tr))
# erro contra o contorno bruto da cena de julho, na Enseada
b=find_contours(ndwi(jg,jn),0.0); b=np.concatenate([np.c_[px0+c[:,1]*cel,pz0+c[:,0]*cel] for c in b if len(c)>200]); ia,ib=tr['enseada']; e=cKDTree(b).query(pf[ia:ib])[0]; print('erro contra julho na Enseada: mediana %.2f m, p90 %.2f m, max %.1f m'%(np.median(e),np.percentile(e,90),e.max()),'comprimento',(ib-ia)*2)
