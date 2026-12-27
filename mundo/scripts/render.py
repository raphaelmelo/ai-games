"""Renderizador de prova (numpy + numba): marcha de raio no campo de alturas, sol com sombra, copa, agua, ceu e nevoa.
Serve para julgar o MUNDO; nao imita o motor do jogo."""
from pecas import *
N=GN
def hexl(h): c=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255.; return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def sombra_mapa(S,sol,n=13):
    """altura abaixo da qual o ponto esta na sombra, por duplicacao de passo"""
    h=np.asarray(S,np.float32).copy(); L=np.hypot(sol[0],sol[2]); dx,dz=sol[0]/L,sol[2]/L; tg=sol[1]/L; H_,W_=h.shape; st=1.0
    for k in range(n):
        T=np.float32([[1,0,dx*st],[0,1,dz*st]]); d=cv2.warpAffine(h,T,(W_,H_),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_CONSTANT,borderValue=-1e4)-st*tg; 
        if k==0: h0=h.copy(); h=np.where(True,np.maximum(h-1e4,d),h)      # comeca no vizinho: ninguem se sombreia sozinho
        else: h=np.maximum(h,d)
        st*=2
        if st*tg>700: break
    return h
@nb.njit(cache=True)
def copas(H,mata,passo,rmin,rmax,hmin,hmax,sem):
    """arvores como domos: devolve altura da copa e um tom por arvore"""
    np.random.seed(sem); n=H.shape[0]; o=np.zeros((n,n),np.float32); tom=np.zeros((n,n),np.float32); m=int(n/passo)
    for a in range(m):
        for b in range(m):
            z=(a+np.random.random())*passo; x=(b+np.random.random()+.5*(a%2))*passo; i=int(z); j=int(x); r=rmin+(rmax-rmin)*np.random.random(); h=hmin+(hmax-hmin)*np.random.random()*(.4+.6*r/rmax); q=np.random.random()
            if i<6 or j<6 or i>=n-6 or j>=n-6: continue
            if np.random.random()>mata[i,j]*1.05: continue
            k=int(r)+1
            for u in range(i-k,i+k+1):
                for v in range(j-k,j+k+1):
                    d=((u-z)**2+(v-x)**2)/(r*r)
                    if d<1:
                        e=h*(.45+.55*np.sqrt(1-d))
                        if e>o[u,v]: o[u,v]=e; tom[u,v]=q
    return o,tom
@nb.njit(cache=True,fastmath=True)
def bil(a,u,v):
    H,W=a.shape
    if u<0: u=0.
    if v<0: v=0.
    if u>W-1.001: u=W-1.001
    if v>H-1.001: v=H-1.001
    i=int(v); j=int(u); f=u-j; g=v-i; return (a[i,j]*(1-f)+a[i,j+1]*f)*(1-g)+(a[i+1,j]*(1-f)+a[i+1,j+1]*f)*g
@nb.njit(cache=True,fastmath=True,parallel=True)
def marcha(S,FL,ox,oy,oz,D,hmax,tmax,T):
    """distancia ate o chao (ou agua em y=0). S: 1 m perto; FL: 20 m longe"""
    H,W,_=D.shape
    for i in nb.prange(H):
        for j in range(W):
            dx,dy,dz=D[i,j,0],D[i,j,1],D[i,j,2]; t=.5; ant=t; hit=-1.
            if oy>hmax and dy>=0: T[i,j]=-1; continue
            while t<tmax:
                y=oy+dy*t
                if y>hmax and dy>=0: break
                x=ox+dx*t; z=oz+dz*t; u=x-GX0; v=z-GZ0
                if 0<=u<=2400 and 0<=v<=2400: h=bil(S,u,v)
                else: h=bil(FL,(x-LGX)/LGC,(z-LGZ)/LGC)
                if h<0: h=0.
                if y<=h:
                    a=ant; b=t
                    for _ in range(9):
                        c=.5*(a+b); x=ox+dx*c; z=oz+dz*c; u=x-GX0; v=z-GZ0
                        q=bil(S,u,v) if (0<=u<=2400 and 0<=v<=2400) else bil(FL,(x-LGX)/LGC,(z-LGZ)/LGC)
                        if q<0: q=0.
                        if oy+dy*c<=q: b=c
                        else: a=c
                    hit=b; break
                ant=t; e=(y-h)*.38
                p=.32+.0016*t
                t+=max(p,min(e,60.)) 
            T[i,j]=hit
def mips(a,n=6):
    o=[np.asarray(a,np.float32)]
    for _ in range(n-1): b=o[-1]; h,w=b.shape[0]//2*2,b.shape[1]//2*2; o.append(b[:h,:w].reshape(h//2,2,w//2,2,*b.shape[2:]).mean((1,3)).astype('f4'))
    return o
def rem(a,u,v):
    """remap em lista de pontos (o OpenCV limita cada lado a 32767)"""
    n=u.size; k=-(-n//1024); U=np.zeros(k*1024,'f4'); V=np.zeros(k*1024,'f4'); U[:n]=u; V[:n]=v; q=cv2.remap(a,U.reshape(k,1024),V.reshape(k,1024),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); return q.reshape(-1,3)[:n] if a.ndim==3 else q.reshape(-1)[:n]
def am_mip(M,u,v,L):
    """amostra com piramide: u,v em celulas do nivel 0"""
    o=0; L=np.clip(L,0,len(M)-1.001); k=L.astype(int); f=(L-k)[...,None] if M[0].ndim==3 else L-k; out=None
    for e in range(len(M)-1):
        m=k==e
        if not m.any(): continue
        def s(n): return rem(M[n],(u[m]+.5)/2.0**n-.5,(v[m]+.5)/2.0**n-.5)
        r=s(e)*(1-f[m])+s(e+1)*f[m]
        if out is None: out=np.zeros(u.shape+((3,) if M[0].ndim==3 else ()),'f4')
        out[m]=r
    return out if out is not None else np.zeros(u.shape+((3,) if M[0].ndim==3 else ()),'f4')
class Cena:
    def __init__(s,H,albedo,mg,mata=None,extra=None,longe=None,corlonge=None,sol=SOL,copa=(5.2,2.3,4.4,4.,9.5),rf=None):
        s.rf=mips(rf) if rf is not None else None
        s.H=H; s.sol=sol; can=np.zeros_like(H); 
        if mata is not None: can,tom=copas(H,mata.astype('f4'),*copa,7); g=can>.3; albedo=albedo.copy(); albedo[g]*=(.72+.62*tom[g])[:,None]*np.array([1+.0,1,1])
        s.S=(np.maximum(H,0)+can).astype('f4'); 
        if extra is not None: s.S=np.maximum(s.S,extra).astype('f4')
        s.L=longe if longe is not None else np.full((LGN,LGN),-12,'f4'); s.alb=mips(albedo); gz,gx=np.gradient(s.S); s.gx,s.gz=mips(gx),mips(gz); sm=sombra_mapa(s.S,sol); lz=np.clip((s.S+.35-sm)/1.2,0,1).astype('f4'); s.luz=mips(lz); s.sm=sm
        o=np.ones_like(H); 
        for r,k in ((3,.30),(9,.30),(26,.30),(70,.22)): o*=np.clip(1-k*np.clip((cv2.GaussianBlur(s.S,(0,0),r)-s.S)/(r*.42),-.25,1.0),.35,1.1)
        s.ao=mips(o); s.mg=mips(mg); s.prof=mips(np.minimum(H,0)); s.cl=mips(corlonge) if corlonge is not None else None; gz,gx=np.gradient(s.L,LGC); s.lgx,s.lgz=mips(gx,4),mips(gz,4)
    def ceu(s,D):
        y=np.clip(D[...,1],-.02,1); mu=np.clip(D@s.sol,-1,1); alto,hor=hexl('3f6f9a'),hexl('c9c2b4'); q=np.exp(-y*4.2)[...,None]; c=alto*(1-q)+hor*q; quente=hexl('ffd59a')*1.35; g=(np.exp(-(1-mu)*3.6)*.85*np.exp(-y*1.1))[...,None]; c=c*(1-g)+quente*g; c=c+np.exp(-(1-mu)*55)[...,None]*np.array([1.,.86,.66])*.9+(np.exp(-(1-mu)*1500))[...,None]*np.array([1.,.9,.75])*6; return c
    def foto(s,olho,proa,arfa,fov=60,W=1600,Hh=900,exp=1.0,nevoa=1.0,tmax=16000):
        ox,oy,oz=olho; p,a=np.radians(proa),np.radians(arfa); f=np.array([np.sin(p)*np.cos(a),np.sin(a),-np.cos(p)*np.cos(a)]); r=np.array([np.cos(p),0,np.sin(p)]); up_=np.cross(r,f); up_=up_*np.sign(up_[1]+1e-9)
        k=np.tan(np.radians(fov/2)); jj=(np.arange(W)+.5)/W*2-1; ii=1-(np.arange(Hh)+.5)/Hh*2; D=f+(jj[None,:,None]*k*W/Hh)*r+(ii[:,None,None]*k)*up_; D/=np.linalg.norm(D,axis=-1,keepdims=True); D=D.astype('f4'); T=np.empty((Hh,W),'f4'); marcha(s.S,s.L,ox,oy,oz,D,max(float(s.S.max()),float(s.L.max())),tmax,T)
        ceu=s.ceu(D); hit=T>0; P=np.array(olho)+D*T[...,None]; px=2*k/Hh; o=ceu.copy(); u,v=P[...,0]-GX0,P[...,2]-GZ0; dentro_=(u>=0)&(u<=N-1)&(v>=0)&(v<=N-1); m=hit&dentro_; cosz=np.clip(np.abs(D[...,1]),.12,1); L=np.log2(np.maximum(T*px/np.sqrt(cosz),1e-3))
        solc=np.array([1.,.72,.42])*4.2; amb0=hexl('7f9cc4')*.66; amb1=hexl('6f7a58')*.20
        agua=m&(P[...,1]<.02)&(am_mip(s.mg,u,v,L*0)<=0)
        def luz(g,al,lz,ao): n=np.stack([-g[0],np.ones_like(g[0]),-g[1]],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); nl=np.clip(n@s.sol,0,1)*.88+.06*np.clip(n@s.sol+.3,0,1); up=.5+.5*n[...,1:2]; return al*(solc*(nl*lz)[...,None]+(amb0*up+amb1*(1-up))*ao[...,None])
        t=m&~agua
        if t.any(): U,V_,l=u[t],v[t],L[t]; o[t]=luz((am_mip(s.gx,U,V_,l),am_mip(s.gz,U,V_,l)),am_mip(s.alb,U,V_,l),am_mip(s.luz,U,V_,l),am_mip(s.ao,U,V_,l))
        if agua.any():
            U,V_,l=u[agua],v[agua],L[agua]; pr=-am_mip(s.prof,U,V_,l*0+np.clip(l,0,5)); mg=-am_mip(s.mg,U,V_,np.clip(l,0,5)); X_,Z_=P[agua][:,0],P[agua][:,2]; d=D[agua]; rng=np.random.default_rng(1)
            on=sum(a*np.sin(X_*kx+Z_*kz+f) for a,kx,kz,f in ((.030,.42,.10,0),(.026,-.21,.55,1),(.022,.9,-.35,2),(.018,.33,1.2,4),(.012,1.9,.7,5))); g1_=on*np.clip(1.3-l*.18,.15,1); n=np.stack([-g1_*.8,np.ones_like(on),-np.roll(on,1)*0-g1_*.6],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); c=np.clip(-(d*n).sum(-1),.02,1); fr=.02+.98*(1-c)**5; rf=d-2*(d*n).sum(-1,keepdims=True)*n; rf[:,1]=np.abs(rf[:,1]); fundo=am_mip(s.alb,U,V_,np.clip(l,0,5)); ab=np.exp(-pr[:,None]*np.array([.85,.20,.17])*1.25); corpo=hexl('0f5f66')*.55+hexl('1fb5a8')*.25*np.exp(-pr/4)[:,None]; lz=am_mip(s.luz,U,V_,np.clip(l,0,5))[:,None]; base=(fundo*ab*.95+corpo*(1-ab))*(.55+1.5*lz*s.sol[1]); w=base*(1-fr[:,None])+s.ceu(rf)*fr[:,None]
            h=s.sol-d; h/=np.linalg.norm(h,axis=-1,keepdims=True); sp=np.clip((n*h).sum(-1),0,1)**420; w=w+sp[:,None]*np.array([1.,.85,.62])*5*lz
            pr_=np.clip(1-am_mip(s.rf,U,V_,np.clip(l,0,5)),0,1) if s.rf is not None else 1.; esp=np.clip(1-mg/3.0,0,1)**1.4*(.55+.45*np.sin(X_*1.7+Z_*1.1)*np.sin(X_*.6-Z_*1.9))+pr_*.9*np.exp(-((mg-24-4*np.sin(Z_*.03))/3.2)**2)*np.clip(.3+np.sin(Z_*.045+X_*.01)+.5*np.sin(Z_*.11),0,1)+pr_*.8*np.exp(-((mg-62-7*np.sin(Z_*.021))/4)**2)*np.clip(.1+np.sin(Z_*.03+2),0,1); esp=np.clip(esp,0,1)[:,None]*np.clip(1.4-l*.12,.3,1)[:,None]; w=w*(1-esp)+np.array([.92,.88,.80])*(.45+1.1*lz)*esp; o[agua]=w
        F_=hit&~dentro_
        if F_.any():
            U,V_=(P[...,0][F_]-LGX)/LGC,(P[...,2][F_]-LGZ)/LGC; l=np.log2(np.maximum(T[F_]*px/LGC/np.sqrt(cosz[F_]),1e-3)); ag=P[...,1][F_]<.05; al=am_mip(s.cl,(P[...,0][F_]-LGX)/10-.5,(P[...,2][F_]-LGZ)/10-.5,l+1) if s.cl is not None else np.full((F_.sum(),3),.08); c=luz((am_mip(s.lgx,U,V_,l),am_mip(s.lgz,U,V_,l)),al,np.ones(F_.sum()),np.full(F_.sum(),.9)); d=D[F_]; fr=.02+.98*(1-np.clip(-d[:,1],.02,1))**5; rf=d.copy(); rf[:,1]=np.abs(rf[:,1])+.05; w=hexl('0f5560')*.75*(1-fr[:,None])+s.ceu(rf)*fr[:,None]; c=np.where(ag[:,None],w,c); o[F_]=c
        fog=(1-np.exp(-np.maximum(T,0)*nevoa/5200.*np.exp(-np.clip(P[...,1],0,900)/700)))[...,None]; Dh=D.copy(); Dh[...,1]=np.clip(Dh[...,1]*.3,.015,1); Dh/=np.linalg.norm(Dh,axis=-1,keepdims=True); o=np.where(hit[...,None],o*(1-fog)+s.ceu(Dh)*fog,o)
        o=o*exp; o=o*(1+o/9.)/(1+o); return np.clip(np.where(o<=.0031308,o*12.92,1.055*np.maximum(o,1e-6)**(1/2.4)-.055),0,1)
