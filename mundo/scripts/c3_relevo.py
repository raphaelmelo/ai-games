"""Relevo do mundo condensado a 1 m: morro real por pecas + erosao em cascata + costao de pedra + praia + fundo do mar."""
from pecas import *
from erosao import *
from distancia import dentro,perto
from scipy.ndimage import gaussian_filter as gf, gaussian_filter1d as g1, map_coordinates, distance_transform_edt as edt
from scipy.interpolate import PchipInterpolator as PC
import time
t0=time.time(); rng=np.random.default_rng(5); N=GN
C=np.load(TMP+'c_costa.npz'); M=C['M'].copy(); base=C['M']; I=C['I']; R=C['R']; anel=C['anel']; G=C['G']; F=C['F']; Nm=C['Nm']; i0,i1,ifim=int(C['i0']),int(C['i1']),int(C['ifim'])
x=(GX0+np.arange(N)).astype('f4'); z=(GZ0+np.arange(N)).astype('f4'); X,Z=np.meshgrid(x,z)
blur=lambda a,s: cv2.GaussianBlur(np.asarray(a,np.float32),(0,0),s,borderType=cv2.BORDER_REFLECT)
def ruido(lam,n=N,sem=None):
    r=np.random.default_rng(sem) if sem is not None else rng; k=max(1,int(lam/6)); m=n//k+8; a=cv2.GaussianBlur(r.standard_normal((m,m)).astype('f4'),(0,0),lam/k/3.2); a=cv2.resize(a,(m*k,m*k),interpolation=cv2.INTER_CUBIC)[k:k+n,k:k+n]; return a/(a.std()+1e-9)
# ---------------- praia: largura, calcadao
s=np.arange(ifim-i0+1)*1.0; S=s[-1]; O=np.load(TMP+'orla.npz'); real=np.interp(s/S,np.linspace(0,1,len(O['a'])),g1(O['a'],25)); real=(real-real.mean())/real.std()
LARG=np.clip(64+5.5*real,55,75); LARG=24+(LARG-24)*suave(0,120,s); LARG=15+(LARG-15)*suave(0,190,S-s); LARG=g1(LARG,12,mode='nearest')
wl=np.c_[g1(F[i0:ifim+1,0],20,mode='nearest'),g1(F[i0:ifim+1,1],20,mode='nearest')]; t=np.gradient(wl,axis=0); t/=np.hypot(*t.T)[:,None]; nt=np.c_[t[:,1],-t[:,0]]; nt*=np.sign((nt*np.array([1,0])).mean())   # para a terra
nt=np.c_[g1(nt[:,0],25,mode='nearest'),g1(nt[:,1],25,mode='nearest')]; nt/=np.hypot(*nt.T)[:,None]
CAL_=wl+nt*LARG[:,None]; CAL_=np.c_[g1(CAL_[:,0],10,mode='nearest'),g1(CAL_[:,1],10,mode='nearest')]
def dist_linha(p,raio=1e9):
    from scipy.spatial import cKDTree
    d=np.full((N,N),1e9); J=np.zeros((N,N),np.int32)-1; perto(x.astype(float),z.astype(float),p[:-1,0],p[:-1,1],p[1:,0],p[1:,1],6.,d,J); k=cKDTree(p); m=d>5.9
    for i in range(0,N,300):
        ii,jj=np.nonzero(m[i:i+300]); a,b=k.query(np.c_[x[jj],z[ii+i]]); d[i+ii,jj]=a; J[i+ii,jj]=b
    return d.astype('f4'),J
dc,jc=dist_linha(CAL_)
pol=np.r_[F[i0:ifim+1],CAL_[::-1]]; q=np.r_[pol,pol[:1]]; AREIA=dentro(x.astype(float),z.astype(float),q[:-1,0],q[:-1,1],q[1:,0],q[1:,1]).astype(bool)&(M>0)
lado=((X-CAL_[jc,0])*nt[jc,0]+(Z-CAL_[jc,1])*nt[jc,1]); dcal=np.where(lado>=0,dc,-dc)      # positivo para dentro da cidade
dcal=np.where(AREIA,-np.abs(dc),np.where((dcal<0)&~AREIA,-np.abs(dc),dcal)); scal=s[np.minimum(jc,len(s)-1)]
print('praia: comprimento',S,'largura media',LARG.mean().round(1),'miolo',LARG[150:-190].mean().round(1),'min/max',LARG.min().round(1),LARG.max().round(1),round(time.time()-t0),'s',flush=True)
# ---------------- morro: macro e erosao em cascata
hh=hh_suave(); X2,Z2=X[::2,::2],Z[::2,::2]; mac=np.maximum(campo(hh,X2,Z2,3,True),0).astype('f4')
# blocos de morro perdidos na planicie da cidade saem
cid=(X2>25)&(X2<345)&(Z2>-452)&(Z2<470); mac=mac*(1-blur(cid.astype('f4'),6)*(1-suave(60,40,np.hypot((X2-176)*1.0,(Z2+262)*.62))*0)); 

# afasta o pe do morro da orla: a cidade precisa das quadras
M2=M[::2,::2]; dcal2=dcal[::2,::2]
b2=(M2<=0)|(mac<1.0); h2=np.where(b2,0,mac); h4,b4=h2[::2,::2],b2[::2,::2]
a4,_=esculpe(h4,b4,4,K=.062,m=.40,D=.95,sig=120,ancora=.17,passos=80,talmax=1.2,ruido=3.5,semente=3); d=cv2.resize(a4-h4,(1201,1201),interpolation=cv2.INTER_CUBIC); q=np.where(b2,0,np.maximum(h2+d,0)).astype('f4')
a2,_=esculpe(q,b2,2,K=.036,m=.40,D=.15,sig=50,ancora=.27,passos=26,talmax=1.35,ruido=1.0,semente=4); print('erosao 4 e 2 m',round(time.time()-t0),'s',flush=True)
b1=(M<=0)|(cv2.resize(mac,(N+1,N+1),interpolation=cv2.INTER_LINEAR)[:N,:N]<1.0)
def up2(a): return map_coordinates(a,np.mgrid[0:N,0:N].astype('f4')/2,order=3,mode='nearest').astype('f4')
h1=np.where(b1,0,np.maximum(up2(a2),0)); macro=np.maximum(up2(mac),0)
e1,A=esculpe(h1.astype('f4'),b1,1,K=.020,m=.40,D=.022,sig=22,ancora=.3,passos=9,talmax=1.6,ruido=.35,semente=5); A=A.astype('f4'); print('erosao 1 m',round(time.time()-t0),'s',flush=True)
morro=np.maximum(e1,0)
pb=blur(morro,8); morro=np.where(b1,0,morro*(1-.55*suave(13,2,morro))+pb*.55*suave(13,2,morro)*suave(6,16,M)+morro*.55*suave(13,2,morro)*(1-suave(6,16,M)))
# acerta os cumes depois da erosao (ela sobe a crista): ganho local suave
for _ in range(3):
    for n,(cx,cz,h,r) in CUMES.items():
        k=np.hypot(X-cx,Z-cz)<r*(.35 if not n.startswith('serra') else .2); m=morro[k].max(); morro*=1+((h-4.2)/m-1)*np.exp(-(((X-cx)**2+(Z-cz)**2)/(r*1.1)**2)**1.5).astype('f4')
an_=anel[I]; morro=np.where(an_==1,10.6*suave(1,24,M)**1.25*(1+.10*ruido(17,sem=91)),np.where(an_==2,2.6*suave(0,14,M),np.where(an_==3,.8*suave(0,7,M),morro))).astype('f4'); morro=np.where(M>0,morro,0)
# ---------------- planicie
pl=3.05+2.5*suave(20,470,dcal)+.22*ruido(260,sem=21)*suave(20,140,dcal); longe_orla=suave(300,520,np.hypot(np.minimum(X,0)*0,0)+np.maximum(np.abs(Z)-420,0)*1.6); pl2=3.3+2.3*suave(30,420,M)+.22*ruido(260,sem=22); na_orla=(suave(-20,60,scal)*suave(S+20,S-60,scal)*suave(620,420,dc)); na_orla=blur(na_orla,18)
plano=pl*na_orla+pl2*(1-na_orla); plano=blur(plano,7)
# ---------------- costao
rch=R[I]; Rf=blur(rch,5)              # quanto a margem mais proxima e pedra
ar=np.arange(len(R)); n1=lambda lam:(lambda a:a/a.std())(g1(rng.standard_normal(len(R)),lam/3.2,mode='wrap'))
atras=map_coordinates(morro,[np.clip(C['P'][:,1]-np.where(anel==0,1,0)*0-GZ0,0,N-1),np.clip(C['P'][:,0]-GX0,0,N-1)],order=1)
fund=blur(morro,14); P=C['P']; hv=np.array([fund[int(np.clip(p[1]-GZ0,0,N-1)),int(np.clip(p[0]-GX0,0,N-1))] for p in P])
Hc=np.clip(4.0+.62*hv+2.3*n1(70)+1.2*n1(24),3.4,14.0); Hc[anel>0]=np.clip(3.2+1.6*n1(40)[anel>0],2.2,6.5); Hc=g1(Hc,3)
beta=np.clip(1.9+1.1*n1(55)+.5*n1(18),.75,4.2); wc=Hc/beta                  # tangente da face: de laje inclinada a paredao
HC,WC=blur(Hc[I],2.2),blur(wc[I],2.2); dd=np.maximum(base,0)
nota=1-.8*suave(3.0,4.1,np.log10(blur(A,1.5)+1)); inl=np.exp(-np.maximum(dd-WC,0)/58)
# juntas de granito: duas familias de fraturas, bloco a bloco
def blocos(L1,L2,ang,sem,warp=.35):
    u=(X*np.cos(ang)+Z*np.sin(ang))/L1+warp*ruido(26,sem=sem); v=(-X*np.sin(ang+.12)+Z*np.cos(ang+.12))/L2+warp*ruido(22,sem=sem+1); fu=np.floor(u); v=v+.5*np.mod(fu,2)+.37*np.sin(fu*12.9898+sem); fv=np.floor(v)
    hsh=np.sin(fu*127.1+fv*311.7+sem)*43758.5453; hsh=hsh-np.floor(hsh); h2_=np.sin(fu*269.5+fv*183.3+sem)*24634.63; h2_=h2_-np.floor(h2_); a,b=u-fu,v-fv; bd=np.minimum(np.minimum(a,1-a)*L1,np.minimum(b,1-b)*L2); return (hsh-.5).astype('f4'),((h2_-.5)*(a-.5)+(hsh-.5)*(b-.5)).astype('f4'),bd.astype('f4')
o1,t1,b_1=blocos(8.5,6.0,.55,31); o2,t2,b_2=blocos(3.6,2.7,.72,47); o0,tz,b_0=blocos(15.5,10.5,.48,63,.30)
# tres estilos ao longo da costa: paredao, laje inclinada, matacao
e1_,e2_,e3_=n1(80),n1(70)+.15,n1(64)-.25; ex=np.exp(np.stack([e1_,e2_,e3_])*3.2); ex/=ex.sum(0); wA,wB,wC=[blur(k[I],3.) for k in ex]
wp=blur(np.clip(2.6+1.9*n1(30),.6,6.5)[I],2.5)                                # patamar no pe do paredao, lavado pela onda
t_=np.clip((dd-wp)/(HC/3.3),0,1); parede=np.where(dd<wp,.28+.42*(o1+.5)+.2*o2,.45+(HC-.45)*(1-(1-t_)**2.1))
incl=blur(np.clip(.50+.13*n1(45),.3,.85)[I],3.); rampa_=dd*incl; laje=HC*(1-np.exp(-1.25*rampa_/HC)); fo=(laje+.7*o1+.35*ruido(20,sem=14))/1.35; laje=laje*.45+((np.floor(fo)+suave(.55,1.,fo-np.floor(fo)))*1.35-.7*o1)*.55      # laje que descasca em folhas
mat_=np.minimum(dd*.52,HC*.62)
rel=(1.9*o1+1.1*t1-1.05*suave(1.0,.1,b_1))+(.62*o2+.3*t2-.42*suave(.7,.1,b_2)); fenda=-.75*suave(.9,.1,b_1)-.2*suave(.6,.1,b_2)
deg=2.4+.5*ruido(60,sem=12); cc=parede+.8*o1; fl=np.floor(cc/deg); fr=cc/deg-fl; parede=np.where(dd<wp,parede,parede*.35+((fl+suave(.40,.97,fr))*deg-.8*o1)*.65)
perfil_=wA*(parede+rel*.55*suave(wp,wp+2,dd))+wB*(laje+fenda+.25*o1)+wC*(mat_+.35*o1)
costao=np.maximum(perfil_,.12)*np.clip(nota,.35,1)*inl*Rf*(base>0)
pedra=Rf*suave(-1.5,.6,base)*suave(25+5*ruido(26,sem=9),15,dd)                     # onde a rocha aparece e ganha relevo
terra=np.minimum(plano,np.where(Rf>.02,dd*.55+.1,99)*Rf+plano*(1-Rf))            # a planicie nao chega reta ate a pedra
recuo=1-Rf*np.exp(-(dd/10.5)**2)                                                 # o morro comeca atras da bancada, nao na agua
H=np.where(base>0,np.minimum(terra,np.where(Rf>.3,dd*.25,99))+morro*recuo+costao,0).astype('f4')
# patamares: a pedra sobe em degraus de 1,6 a 3,4 m, inclinados e tortos
inc_=.13*(X*np.sin(.7)+Z*np.cos(.7))+1.3*ruido(30,sem=15)+.35*ruido(9,sem=16)+1.7*o0; st_=np.clip(4.1+1.1*ruido(80,sem=12),2.6,5.8); f=(H+inc_)/st_; fl=np.floor(f); fr=f-fl; deg_=(fl+suave(.50,.86,fr)*.93+.07*fr)*st_-inc_; wd=pedra*(.90*wA+.72*wB+.72*wC); H=H*(1-wd)+np.maximum(deg_,.12)*wd
amp=pedra*(.40+.60*suave(.6,4.5,H)); H=H+amp*(2.5*o0+1.6*tz-1.9*suave(1.6,.2,b_0)+1.25*o1+1.0*t1-1.15*suave(1.1,.1,b_1)+.50*o2+.30*t2-.45*suave(.7,.1,b_2))
# fendas: o mar abriu a junta e entrou
def fenda_(H,p,q,larg,prof,fundo):
    x0,z0=np.minimum(p,q)-9; x1,z1=np.maximum(p,q)+9; j0,i0_=int(max(x0-GX0,0)),int(max(z0-GZ0,0)); j1,i1_=int(min(x1-GX0,N)),int(min(z1-GZ0,N))
    if j1-j0<3 or i1_-i0_<3: return
    w=np.s_[i0_:i1_,j0:j1]; d=q-p; L=np.hypot(*d); t=np.clip(((X[w]-p[0])*d[0]+(Z[w]-p[1])*d[1])/L**2,0,1); e=np.hypot(X[w]-p[0]-t*d[0],Z[w]-p[1]-t*d[1])+.8*o2[w]; lg=larg*(1-.65*t); g=np.exp(-(e/lg)**4)*suave(1.,.72,t); alvo=np.maximum(H[w]-prof*(1-.55*t),fundo+2.8*t); H[w]=np.where(H[w]>alvo,H[w]*(1-g)+alvo*g,H[w])
nf=0; k=0
while k<len(P)-8:
    k+=int(rng.uniform(12,36))
    if k>=len(P)-8: break
    if R[k]<.9 or anel[k]>1: continue
    q=P[k]; i,j=int(q[1]-GZ0),int(q[0]-GX0)
    if not(40<i<N-40 and 40<j<N-40): continue
    tg_=P[min(k+5,len(P)-1)]-P[max(k-5,0)]; tg_/=max(np.hypot(*tg_),1e-6); n_=np.array([tg_[1],-tg_[0]]); n_=n_ if base[int(np.clip(q[1]+n_[1]*5-GZ0,0,N-1)),int(np.clip(q[0]+n_[0]*5-GX0,0,N-1))]>0 else -n_; an__=rng.normal(0,.38); n_=np.array([n_[0]*np.cos(an__)-n_[1]*np.sin(an__),n_[0]*np.sin(an__)+n_[1]*np.cos(an__)]); fenda_(H,q-n_*3,q+n_*rng.uniform(10,25),rng.uniform(1.6,3.6),rng.uniform(3.5,9.),rng.uniform(-.9,.5)); nf+=1
H=np.where((base>0)&(H<.05)&(Rf<.5),.05,H).astype('f4'); print('fendas',nf,flush=True)
# ---------------- areia
k=np.clip((np.maximum(M,0)+np.abs(dc))/55,.16,1.25); W_=np.maximum(M,0)+np.abs(dc); u=np.maximum(M,0)/np.clip(k,.16,1.12)
perf=PC([0,3,10,22,28,38,44,52,66,92],[0,.045,.145,.33,.56,1.50,1.70,1.66,2.30,2.55]); hb=perf(np.clip(u,0,90))*np.clip(k,.2,1)**.85
fase,env=C['fase'],C['env']; ph=fase[np.clip(I,0,len(fase)-1)]; ev=env[np.clip(I,0,len(env)-1)]; cu=(1-2*np.abs(np.sin(np.pi*ph))**.75)*ev; hb=hb+.13*blur(cu,1.2)*np.exp(-((u-27)/9.5)**2)*np.clip(k,0,1)
seco=suave(34,48,u); hb=hb+seco*(.050*ruido(16,sem=61)+.028*ruido(6,sem=62)+.05*ruido(45,sem=63))
topo=2.62; hb=np.where(np.abs(dc)<9,hb*(1-suave(9,0,np.abs(dc)))+np.minimum(topo,np.maximum(hb,topo*np.clip(k,.35,1)**.5))*suave(9,0,np.abs(dc)),hb)
LING=[]                              # linguas: a agua da cidade que corta a areia ate o mar, como na praia de verdade
for sl,am,fz in ((272,7,1.),(441,9,2.4),(792,6,4.)):
    i=int(sl); v=np.linspace(-2,LARG[i]+3,60); mz=am*np.sin(v/LARG[i]*np.pi*1.7+fz)*(1-v/LARG[i]*.8); p=CAL_[i]-nt[i]*v[:,None]+t[i]*mz[:,None]; LING.append(p); dl,_=dist_linha(p); vv=np.maximum(M,0); hb=hb-(.34*np.exp(-(dl/1.5)**2)+.10*np.exp(-(dl/5)**2))*suave(1.,14.,vv)*suave(-1,3,np.abs(dc)); 
H=np.where(AREIA,np.maximum(hb,.03),H)
# outras praias (Pitangueiras, Eden, Sorocotuba, Mar Casado): perfil simples pela distancia
outra=(rch<.5)&(base>0)&~AREIA&((I<i0)|(I>ifim))&(anel[I]==0); lo=np.where(I<i0,46.,np.where(I>ifim,17.,30.)); hs=perf(np.clip(M*46/lo,0,46)); H=np.where(outra&(M<lo),hs*suave(lo,lo-6,M)+np.maximum(H,2.3)*suave(lo-6,lo,M),H)
OUTRA=outra&(M<lo)
# calcadao, avenida e cidade nascem planas
fx=(dcal>0)&(dcal<30)&(scal>2)&(scal<S-2)&(morro<1.5)&(base>0); H=np.where(fx,blur(np.where(fx,3.05+.004*dcal,H),.6),H)
print('costao e areia',round(time.time()-t0),'s',flush=True)
# ---------------- mar
D_=np.maximum(-M,0); prai=PC([0,3,8,30,60,100,200,400,800,1500],[0,-.16,-.40,-1.05,-1.75,-2.6,-4.1,-6.1,-10.5,-12])(np.clip(D_,0,1500)); roc=PC([0,1.5,4,10,25,60,150,400,1000],[0,-.7,-1.7,-3.0,-4.3,-5.6,-7.4,-10,-12])(np.clip(D_,0,1000))
sig=blur(rch,22); sig=np.where(D_<14,Rf,sig); sig=blur(sig,4); al1,al2=ruido(170,sem=71),ruido(110,sem=72)
banco=.62*np.exp(-((D_-64-9*al1)/11)**2)*np.clip(.75+.45*al2,.05,1.4)-.28*np.exp(-((D_-43-7*al1)/9)**2)+.85*np.exp(-((D_-142-14*al2)/20)**2)*np.clip(.8+.4*al1,.05,1.4)
fund_=prai+banco; submerso=(.9*o1+.5*t1-.5*suave(1,.1,b_1)+.3*o2)*np.exp(-D_/38)*suave(1.5,6,D_)+.35*ruido(18,sem=73)*suave(3,12,D_)*np.exp(-D_/160)
mar=fund_*(1-sig)+(roc+submerso)*sig; mar=np.minimum(mar,np.where(D_>8,-.36,-.03*np.maximum(D_,1)))
H=np.where(M<=0,mar,H).astype('f4')
# ---------------- patamares quebrados que a onda lava, com piscinas; matacoes
from scipy.spatial import cKDTree
kp=cKDTree(P); PATAMAR=np.zeros((N,N),bool); PISC=np.zeros((N,N),bool)
alvos=[(-112,-405,24,11),(-168,-440,22,11),(-225,-500,22,10),(-262,-560,22,11),(-60,-415,14,8),(-520,400,20,10),(-588,262,24,12),(-540,190,22,11),(-420,150,18,9),(-330,560,20,10),(-235,690,22,11),(-205,800,20,10),(-330,945,20,10),(-770,60,20,10),(-700,150,18,9)]
for ax,az,la,lb in alvos:
    k=kp.query([ax,az])[1]; 
    if R[k]<.8: continue
    m_=anel==anel[k]; idx=np.flatnonzero(m_); p0=P[idx[np.clip(np.searchsorted(idx,k)-6,0,len(idx)-1)]]; p1=P[idx[np.clip(np.searchsorted(idx,k)+6,0,len(idx)-1)]]; tg_=(p1-p0)/max(np.hypot(*(p1-p0)),1e-6); nm_=np.array([tg_[1],-tg_[0]]); q=P[k]+nm_*6; nm_=nm_ if base[int(np.clip(q[1]-GZ0,0,N-1)),int(np.clip(q[0]-GX0,0,N-1))]<0 else -nm_; c_=P[k]
    r=int(la+18); i,j=int(round(c_[1]-GZ0)),int(round(c_[0]-GX0)); 
    if not(r<i<N-r-1 and r<j<N-r-1): continue
    q=np.s_[i-r:i+r+1,j-r:j+r+1]; gx_,gz_=np.meshgrid(np.arange(-r-6,r+7,5.4),np.arange(-r-6,r+7,4.6)); sd=np.c_[gx_.ravel(),gz_.ravel()]+rng.uniform(-1.9,1.9,(gx_.size,2)); d2_,ii=cKDTree(sd).query(np.c_[(X[q]-c_[0]).ravel(),(Z[q]-c_[1]).ravel()],k=2); a_,b_i=ii[:,0].reshape(X[q].shape),ii[:,1].reshape(X[q].shape); bis=((d2_[:,1]**2-d2_[:,0]**2)/(2*np.hypot(*(sd[ii[:,0]]-sd[ii[:,1]]).T))).reshape(X[q].shape)
    al_,of=sd@tg_,sd@nm_; sel=((al_/la)**2+(np.maximum(of-1.5,0)/lb)**2+.35*rng.normal(0,.5,len(sd))<1)&(of>-5.5)&(of<lb+3); hc_=.42+.75*rng.random(len(sd))**1.4-.022*np.maximum(of,0); poc=sel&(rng.random(len(sd))<.20)&(of>.5)&(of<lb*.7); u_=X[q]-c_[0]-sd[a_,0]; v_=Z[q]-c_[1]-sd[a_,1]; inc_=rng.normal(0,.035,(len(sd),2))
    top=hc_[a_]+inc_[a_,0]*u_+inc_[a_,1]*v_; h_=np.where(bis>.32,top*suave(.32,.9,bis)+.0,-.22); cur=H[q]; s_=sel[a_]&(base[q]<4.5); junta=np.where(base[q]>0,np.minimum(cur,np.maximum(h_,.10)+suave(1.5,4.5,base[q])*cur),np.maximum(cur,h_)); H[q]=np.where(s_&~poc[a_],junta,cur); H[q]=np.where(s_&poc[a_]&(bis>.5),-(.22+.55*suave(.5,2.,bis)),np.where(s_&poc[a_],.42,H[q])); PATAMAR[q]|=s_
@nb.njit(cache=True)
def domos(H,base,L,GX,GZ):
    n=H.shape[0]
    for k in range(L.shape[0]):
        px,pz,a,b,al,hp=L[k]; j0,i0=px-GX,pz-GZ; r=int(a*1.15)+2; i,j=int(i0+.5),int(j0+.5)
        if i<r+1 or j<r+1 or i>=n-r-1 or j>=n-r-1: continue
        g=H[i,j]; g=min(g,g*.8+.2); ca,sa=np.cos(al),np.sin(al)
        if g<0: g=max(g,-1.3)
        for u in range(i-r,i+r+1):
            for v in range(j-r,j+r+1):
                x=(v-j0)*ca+(u-i0)*sa; z=-(v-j0)*sa+(u-i0)*ca; e=(abs(x/a)**2.6+abs(z/b)**2.6)**(1/2.6)
                if e<1:
                    top=g+(hp-(g if g<0 else 0.))*(1-e**2.6)**.45+.22*hp*(x/a)*(1-e)
                    if top>H[u,v]: H[u,v]=top
L=[]; prob=blur(wC,1)*Rf                                                 # campo de matacoes: do fundo da agua ate a metade do costao
faixa_=(Rf>.75)&(base>-7.5)&(base<15); ii,jj=np.nonzero(faixa_); n_=len(ii); sor=rng.random(n_); bs=base[ii,jj]; pr=np.where(bs<2.5,.016,.004)*(1-prob[ii,jj])+np.where(bs<11,.060,.018)*prob[ii,jj]; pr=pr*np.clip(1.15+.75*ruido(34,sem=77)[ii,jj],.05,2.2); k=sor<pr
for i,j in zip(ii[k],jj[k]): a=float(np.clip(rng.lognormal(.42,.50),.75,5.0)); L.append((X[i,j]+rng.uniform(-.5,.5),Z[i,j]+rng.uniform(-.5,.5),a,a*rng.uniform(.62,1.),rng.uniform(0,3.14),a*rng.uniform(.62,1.02)))
for kx,kz in ((-541,424),(-190,585),(-622,228),(-236,835),(-186,-428),(-300,-600),(-792,58),(-655,140)):      # parcel solto onde o satelite mostra a onda quebrando
    for _ in range(12): a=float(np.clip(rng.lognormal(.75,.5),1.,5.6)); L.append((kx+rng.normal(0,8),kz+rng.normal(0,8),a,a*rng.uniform(.62,1.),rng.uniform(0,3.14),a*rng.uniform(.38,.62)))
L=np.array(sorted(L,key=lambda t:-t[2])); H=H.astype(np.float64); domos(H,base.astype(np.float64),L,float(GX0),float(GZ0)); H=H.astype('f4'); print('matacoes',len(L),'patamares',PATAMAR.sum(),'m2')
# ---------------- Morro do Maluf: rampa gramada de 100 m na ponta leste da crista, olhando a baia; mirante e estacionamento
from obra import patamar,fita
smax=lambda a,b,k: np.maximum(a,b)+np.maximum(k-np.abs(a-b),0)**2/(4*k)
PROA=-160.; f_=np.array([np.sin(np.radians(PROA)),-np.cos(np.radians(PROA))]); r_=np.array([-f_[1],f_[0]]); topo_=np.array([-110.,-533.]); U=(X-topo_[0])*r_[0]+(Z-topo_[1])*r_[1]; V=(X-topo_[0])*f_[0]+(Z-topo_[1])*f_[1]; tg=lambda g:np.tan(np.radians(g)); hT=100.2
per=hT-tg(5)*np.clip(V,0,7)-tg(15)*np.clip(V-7,0,7)-tg(27.5)*np.clip(V-14,0,10)-tg(49)*np.clip(V-24,0,99)-.02*np.clip(-V-9,0,99)**1.6; lad=.0025*U*U+.95*np.clip(np.abs(U)-17,0,99)+.02*np.clip(np.abs(U)-17,0,99)**1.5; nariz=per-lad+.35*ruido(13,sem=81)*suave(18,24,V+np.abs(U)*.3)
perto_=(np.hypot(X-topo_[0],Z-topo_[1])<120); H=np.where(perto_,smax(H,nariz.astype('f4'),2.5),H).astype('f4'); cl=suave(18.5,14.5,np.abs(U))*suave(-13,-7,V)*suave(28,24.5,V); H=(H*(1-cl)+(per-.0025*U*U)*cl).astype('f4'); liso_r=suave(19,16,np.abs(U)+1.2*ruido(11,sem=82))*suave(-14,-10,V)*suave(29.5,26,V+1.2*ruido(9,sem=83))
# corredor do sol: na abertura ele vem baixo por tras do piloto; a crista ali e gramada e nao passa da linha da luz
sl_=np.array([-0.1956,-0.9686]); sl_/=np.hypot(*sl_); dS=(X-topo_[0])*sl_[0]+(Z-topo_[1])*sl_[1]; uS=np.abs(-(X-topo_[0])*sl_[1]+(Z-topo_[1])*sl_[0]); teto=hT+.7+.118*np.clip(dS,0,400); wS=suave(30,13,uS)*suave(4,14,dS)*suave(170,120,dS); H=np.where(H>teto,H*(1-wS)+teto*wS,H).astype('f4')
MIR=dict(x=-153.,z=-549.,altura=88.5,proa=-126.,largura=18.,profundidade=9.); am_=np.radians(MIR['proa']-90); patamar(H,X,Z,MIR['x'],MIR['z'],MIR['profundidade'],MIR['largura'],am_,MIR['altura'],1.15,1.35)
EST=dict(x=-186.,z=-611.,largura=22.,profundidade=13.); EST['altura']=float(np.median(H[int(EST['z']-GZ0)-5:int(EST['z']-GZ0)+6,int(EST['x']-GX0)-5:int(EST['x']-GX0)+6])); patamar(H,X,Z,EST['x'],EST['z'],EST['largura'],EST['profundidade'],.75,EST['altura'],1.1,1.4)
def suaviza(p,n=60,s_=4): u=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; w=np.linspace(0,u[-1],n); q=np.c_[np.interp(w,u,p[:,0]),np.interp(w,u,p[:,1])]; return np.c_[g1(q[:,0],s_,mode='nearest'),g1(q[:,1],s_,mode='nearest')]
def cota(p,s_=5): h=map_coordinates(blur(H,1.5),[p[:,1]-GZ0,p[:,0]-GX0],order=1); return g1(h,s_,mode='nearest')
crista=suaviza(np.array([[-180.,-603],[-166,-588],[-148,-572],[-134,-560],[-120,-548],[-112,-541]])); fita(H,X,Z,crista,cota(crista),1.3,1.0,1.2,9.); desce=suaviza(np.array([[-141.,-566],[-147,-561],[-151,-556],[-152,-552]]),30,3); hd=cota(desce,3); hd=np.linspace(hd[0],MIR['altura'],len(hd)); fita(H,X,Z,desce,hd,1.2,1.0,1.3,8.); H=H.astype('f4')
MAL=dict(mirante=MIR,estacionamento=EST,passarela=crista.round(2).tolist(),descida=desce.round(2).tolist())
# ---------------- borda: o detalhe some ate casar com o horizonte
bd=np.minimum(np.minimum(N-1-np.arange(N),np.arange(N))[None,:],np.minimum(np.arange(N),N-1-np.arange(N))[:,None]).astype('f4'); wb=suave(4,85,bd); liso=np.where(base>0,np.maximum(np.minimum(plano,dd*.2+.3)+macro,.3),H); H=np.where(base>0,liso*(1-wb)+H*wb,H).astype('f4')
# margem final: exata na areia; na pedra, refeita sobre o que de fato sai da agua (blocos, patamares, piscinas) a meio metro
from scipy.ndimage import distance_transform_edt as edt
zona=blur(((Rf>.05)&(np.abs(base)<34)).astype('f4'),2)>.4; SH=np.where(zona,H>.02,M>0); H2=cv2.resize(np.where(zona,np.clip(H-.02,-1,1),np.clip(M,-1,1)).astype('f4'),(2*N,2*N),interpolation=cv2.INTER_LINEAR); S2=H2>0; e2=np.where(S2,edt(S2)-.5,-(edt(~S2)-.5)).astype('f4')*.5; Me=cv2.resize(e2,(N,N),interpolation=cv2.INTER_AREA); del H2,e2,S2
wz=blur(((Rf<.03)&(np.abs(M)<60)).astype('f4'),4); MF=np.where(np.abs(M)<900,Me*(1-wz)+M*wz,M).astype('f4'); MF=np.where(SH,np.maximum(MF,.02),np.minimum(MF,-.02)).astype('f4')
H=np.where(SH,np.maximum(H,.03),np.minimum(H,-.03)); D8=-MF; H=np.where(D8>8,np.minimum(H,-.36),H).astype('f4'); M=MF
grava('altura.f32',H,'<f4'); grava('margem.f32',np.clip(M,-600,600),'<f4')
np.savez(TMP+'c_relevo.npz',H=H,M=M,PATAMAR=PATAMAR,wC=wC,morro=morro,macro=macro,plano=plano,AREIA=AREIA,OUTRA=OUTRA,dcal=dcal,scal=scal,dc=dc,A=A,pedra=pedra.astype('f4'),WC=WC,Rf=Rf,ramp=liso_r.astype('f4'),dS=dS.astype('f4'),uS=uS.astype('f4'),MAL=json.dumps(MAL),U=U,V=V,wl=wl,nt=nt,tt=t,CAL=CAL_,LARG=LARG,sl=s,b1=b_1,b2=b_2,o1=o1,PROA=PROA,topo=topo_)
np.save(TMP+'c_linguas.npy',np.array(LING,dtype=object),allow_pickle=True)
for n,(cx,cz,h,r) in CUMES.items(): k=np.hypot(X-cx,Z-cz)<r*.5; i=np.argmax(np.where(k,H,-9)); print(n,'alvo',cx,cz,h,'| pico',X.flat[i],Z.flat[i],H.flat[i].round(1))
print('nan',np.isnan(H).sum(),'total',round(time.time()-t0),'s')
