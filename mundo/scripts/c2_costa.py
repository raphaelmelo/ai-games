"""Costa do mundo condensado: a linha d'agua real passa pelas pecas rigidas; a praia usa o arco de 1 km.
Detalhe em tamanho natural: cuspides, recorte de pedra, lajes, piscinas naturais, pedras soltas. Distancia exata com sinal a 1 m."""
from pecas import *
from scipy.ndimage import gaussian_filter as gf, gaussian_filter1d as g1, map_coordinates
from scipy.spatial import cKDTree
from distancia import dentro,perto
rng=np.random.default_rng(11)
c=np.load(TMP+'costa.npz'); TR=json.loads(str(c['trechos'])); B=c['B']; Pr=c['P']; main=Pr[B==0]; ia,ib=TR['enseada']
def rs(p,ds=1.0,fecha=False):
    if fecha: p=np.r_[p,p[:1]]
    k=np.r_[True,np.hypot(*np.diff(p,axis=0).T)>1e-6]; p=p[k]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; n=max(int(round(s[-1]/ds)),6); u=np.linspace(0,s[-1],n+1); q=np.c_[np.interp(u,s,p[:,0]),np.interp(u,s,p[:,1])]; return q[:-1] if fecha else q
sm=lambda p,s,m='nearest':np.c_[g1(p[:,0],s,mode=m),g1(p[:,1],s,mode=m)]
def nor(p,s=4,fecha=False):
    a=sm(p,s,'wrap' if fecha else 'nearest'); t=(np.roll(a,-1,0)-np.roll(a,1,0)) if fecha else np.gradient(a,axis=0); t/=np.maximum(np.hypot(*t.T),1e-9)[:,None]; return np.c_[t[:,1],-t[:,0]]
# --- trechos: Pitangueiras (WP), Maluf (MA), praia (arco), Peninsula (PN), costa leste (E)
def idx_de(p,i0=0,i1=None): q=main[i0:i1]; return i0+int(np.argmin(np.hypot(*(q-np.array(p)).T)))
k_no=idx_de((-475,-3215)); k_pesc=idx_de((-1290,1890),ib,ib+1200)                 # canto noroeste do Maluf; lado de fora do pescoco da Peninsula
wp=rs(np.c_[dir_('WP',*main[:k_no+1].T)]); ma=rs(np.c_[dir_('MA',*main[k_no:ia+1].T)]); pn=rs(np.c_[dir_('PN',*main[ib:k_pesc+1].T)]); le_=rs(np.c_[dir_('E',*main[k_pesc:].T)])
pr=rs((main[ia:ib+1]-CP)*KP); pr=sm(pr,3); kk=int(np.argmin(np.hypot(*(pr-ma[-1]).T))); pr=pr[max(kk,0):]
def cola(A,B,na,nb):
    """emenda duas curvas repartindo a diferenca nas pontas"""
    d=B[0]-A[-1]; sa=np.arange(len(A))[::-1]; sb=np.arange(len(B)); A=A+.5*d*suave(na,0,sa)[:,None]; B=B-.5*d*suave(nb,0,sb)[:,None]; return A,B
wp,ma=cola(wp,ma,60,60); ma2,pr=cola(ma,pr,30,70); ma=ma2; d_=pn[0]-pr[-1]; pr=pr+d_*(suave(len(pr)-150,len(pr)-1,np.arange(len(pr)))**1.3)[:,None]; pn,le_=cola(pn,le_,70,90)
oe=rs(np.r_[wp[:-1],ma]); pr=rs(pr); G=np.r_[oe[:-1],pr,rs(np.r_[pn[1:-1],le_])[0:]]; i0,i1=len(oe)-1,len(oe)-1+len(pr)-1; iN=len(rs(wp))-1
kj=np.arange(max(i0-34,0),i0+40); wj=np.exp(-((kj-i0)/13.)**2)[:,None]; G[kj]=G[kj]*(1-wj)+sm(G,7)[kj]*wj
G=np.r_[rs(G[:i0+1])[:-1],rs(G[i0:i1+1])[:-1],rs(G[i1:])]; i0=int(np.argmin(np.hypot(*(G-oe[-1]).T))); i1=int(np.argmin(np.hypot(*(G-pn[0]).T)))
COMP=1000; ifim=i0+COMP; N=len(G); s=np.arange(N)*1.0
print('canto do Maluf',G[i0].round(1),'fim da areia',G[ifim].round(1),'canto da Peninsula',G[i1].round(1),'canto a canto',i1-i0,'m')
# outros trechos de areia, levados pela mesma peca
areia=np.zeros(N); areia[i0:ifim+1]=1; pid=np.full(N,-1); pid[i0:ifim+1]=0; kt=cKDTree(G); outras={}
for nome,p in (('pitangueiras','WP'),('eden','E'),('sorocotuba','E'),('mar_casado','E')):
    a,b=TR[nome]; q=np.c_[dir_(p,*main[[a,b]].T)]; k0,k1=sorted(kt.query(q)[1]); areia[k0:k1+1]=1; pid[k0:k1+1]={'pitangueiras':1,'eden':2,'sorocotuba':3,'mar_casado':4}[nome]; outras[nome]=(int(k0),int(k1)); print(nome,G[k0].round(),G[k1].round(),k1-k0,'m')
R=1-np.clip(g1(areia,7),0,1); R=suave(.12,.88,R)
Nm=nor(G,5)
# sinal: n aponta para o MAR. Na praia o mar esta em -x
if Nm[i0:i1].mean(0)[0]>0: Nm=-Nm
def r1(n,lam,fecha=False):
    m=int(4*lam)+50; a=g1(rng.standard_normal(n+(0 if fecha else 2*m)),lam/3.2,mode='wrap'); a=a if fecha else a[m:m+n]; return a/(a.std()+1e-9)
def recorta(p,n,r,fecha=False):
    N=len(p); m='wrap' if fecha else 'nearest'; liso=sm(p,14,m); fino=sm(p,2,m); q=liso*(1-r[:,None])+fino*r[:,None]
    rug=np.clip(1+.5*r1(N,90,fecha),.3,1.8); f=sum(a*r1(N,l,fecha) for l,a in ((26,1.9),(12,1.35),(5.5,.62))); f=np.where(f>0,f*1.2,f)*rug
    passo=31+5*r1(N,260,fecha); fase=np.cumsum(1/np.clip(passo,24,40)); env=np.clip(.85+.35*r1(N,180,fecha),.2,1.35); cu=(1-2*np.abs(np.sin(np.pi*fase))**.75)*1.2*env
    return q+n*(f*r+cu*(1-r))[:,None],fase,env
bord=suave(0,25,np.minimum(s,N-s)); F,fase,env=recorta(G,Nm,R)
aneis=[dict(p=F,r=R,fecha=False)]
# --- ilhas: ilhota (escala .5), pedra ao lado, Pompeba (peca W)
for b in (1,2,3):
    q=Pr[B==b]; cx=q.mean(0)
    if cx[0]<-2000: q=(q-np.array([-2518,-119]))*.5+np.array([-750,114])
    else: q=np.c_[dir_('WP',*q.T)]
    q=rs(q,1.0,True); n=nor(q,4,True); e=np.mean(((q+n*2-q.mean(0))**2).sum(1)-((q-q.mean(0))**2).sum(1)); n=n if e>0 else -n
    q,_,_=recorta(q,n,np.ones(len(q)),True); aneis.append(dict(p=q,r=np.ones(len(q)),fecha=True)); print('ilha',b,'centro',q.mean(0).round(),len(q),'m de perimetro')
# --- distancia exata
x=GX0+np.arange(GN)*1.0; z=GZ0+np.arange(GN)*1.0
def sdf(loops,raio):
    sg=[];vid=[];o=0
    for p,f in loops: n=len(p); i=np.arange(n if f else n-1); sg.append(np.c_[p[i],p[(i+1)%n]]); vid.append(o+i); o+=n
    sg=np.concatenate(sg);vid=np.concatenate(vid); D=np.full((GN,GN),1e9); I=np.full((GN,GN),-1,np.int32); perto(x,z,sg[:,0],sg[:,1],sg[:,2],sg[:,3],raio,D,I); return dentro(x,z,sg[:,0],sg[:,1],sg[:,2],sg[:,3]).astype(bool),D,np.where(I>=0,vid[I],-1).astype(np.int32)
T,D,I=sdf([(a['p'],a['fecha']) for a in aneis],8.0); P=np.concatenate([a['p'] for a in aneis]); kt=cKDTree(P)
for i in range(0,GN,300):
    ii,jj=np.nonzero(D[i:i+300]>7.9); a,b=kt.query(np.c_[x[jj],z[ii+i]]); D[i+ii,jj]=a; I[i+ii,jj]=b
M=np.where(T,D,-D).astype('f4'); M=np.where(T,np.maximum(M,.02),np.minimum(M,-.02)).astype('f4')
np.savez(TMP+'c_costa.npz',M=M,I=I,P=P,R=np.concatenate([a['r'] for a in aneis]),anel=np.concatenate([np.full(len(a['p']),k) for k,a in enumerate(aneis)]),G=G,Nm=Nm,F=F,fase=fase,env=env,pid=pid,i0=i0,i1=i1,ifim=ifim,outras=json.dumps(outras)); print('costa ok',M.shape)
