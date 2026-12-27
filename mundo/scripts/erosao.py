"""Erosao fluvial implicita (FastScape, Braun e Willett 2013) com receptor sorteado, difusao de encosta e
ancoragem ao relevo real: o rio cava as grotas, a ancora devolve a forma grande. E isso que da nervura com crista nitida."""
import numpy as np, numba as nb
@nb.njit(cache=True)
def receptores(h,base,cel,exp,semente):
    """vizinho de descida: sorteado com peso (inclinacao^exp), o que apaga o vies de 45 graus da grade"""
    np.random.seed(semente); H,W=h.shape; r=np.arange(H*W).astype(np.int32); L=np.zeros(H*W,np.float32)
    dz=(-1,-1,-1,0,0,1,1,1); dx=(-1,0,1,-1,1,-1,0,1); d=(1.41421356,1.,1.41421356,1.,1.,1.41421356,1.,1.41421356); w=np.zeros(8)
    for i in range(H):
        for j in range(W):
            if base[i,j]: continue
            s=0.0; m=0.0
            for k in range(8):
                a,b=i+dz[k],j+dx[k]; w[k]=0.
                if 0<=a<H and 0<=b<W:
                    q=(h[i,j]-h[a,b])/(d[k]*cel)
                    if q>m: m=q
                    if q>0: w[k]=q
            if m<=0: continue
            for k in range(8): w[k]=(w[k]/m)**exp; s+=w[k]
            u=np.random.random()*s; c=0.0
            for k in range(8):
                c+=w[k]
                if u<=c and w[k]>0: r[i*W+j]=(i+dz[k])*W+j+dx[k]; L[i*W+j]=d[k]*cel; break
    return r,L
@nb.njit(cache=True)
def pilha(r):
    """ordem de jusante para montante sem recursao (raizes primeiro)"""
    n=len(r); nd=np.zeros(n+1,np.int32)
    for i in range(n): nd[r[i]+1]+=1
    for i in range(n): nd[i+1]+=nd[i]
    p=nd[:n].copy(); D=np.empty(n,np.int32)
    for i in range(n): D[p[r[i]]]=i; p[r[i]]+=1
    s=np.empty(n,np.int32); q=np.empty(n,np.int32); k=0
    for i in range(n):
        if r[i]==i:
            q[0]=i; t=1
            while t>0:
                t-=1; a=q[t]; s[k]=a; k+=1
                for e in range(nd[a],nd[a+1]):
                    b=D[e]
                    if b!=a: q[t]=b; t+=1
    return s[:k]
@nb.njit(cache=True)
def passo_rio(h,r,L,s,K,m,dt,cel2,A):
    f=h.ravel(); Kr=K.ravel(); n=len(s)
    for i in range(len(A)): A[i]=cel2
    for k in range(n-1,-1,-1):
        i=s[k]
        if r[i]!=i: A[r[i]]+=A[i]
    for k in range(n):
        i=s[k]; j=r[i]
        if j!=i:
            c=Kr[i]*dt*A[i]**m/L[i]; f[i]=(f[i]+c*f[j])/(1+c)
@nb.njit(cache=True)
def difunde(h,base,D,dt,cel,nit):
    H,W=h.shape; a=D*dt/(cel*cel)/nit; g=h.copy()
    for _ in range(nit):
        for i in range(1,H-1):
            for j in range(1,W-1):
                g[i,j]=h[i,j] if base[i,j] else h[i,j]+a*(h[i-1,j]+h[i+1,j]+h[i,j-1]+h[i,j+1]-4*h[i,j])
        h[:]=g
@nb.njit(cache=True)
def talude(h,base,cel,tmax,nit):
    """encosta acima do angulo de repouso escorrega para o vizinho mais baixo"""
    H,W=h.shape
    for _ in range(nit):
        for i in range(1,H-1):
            for j in range(1,W-1):
                if base[i,j]: continue
                for a,b,d in ((-1,0,1.),(1,0,1.),(0,-1,1.),(0,1,1.),(-1,-1,1.4142),(-1,1,1.4142),(1,-1,1.4142),(1,1,1.4142)):
                    e=h[i,j]-h[i+a,j+b]-tmax*d*cel
                    if e>0:
                        h[i,j]-=.12*e
                        if not base[i+a,j+b]: h[i+a,j+b]+=.12*e
def esculpe(h0,base,cel,passos=60,K=.02,m=.45,dt=1.0,D=.05,exp=4.0,sig=45.,ancora=.5,ruido=.5,semente=1,talmax=1.25,Kmapa=None):
    """h0: relevo real suave; base: celulas de nivel fixo (mar e planicie). Devolve o relevo esculpido e a area drenada."""
    import cv2
    rng=np.random.default_rng(semente); h=h0.astype(np.float64)+np.where(base,0,cv2.GaussianBlur(rng.standard_normal(h0.shape),(0,0),1.2)*ruido*2); A=np.zeros(h.size)
    Km=np.full(h.shape,float(K)) if Kmapa is None else K*Kmapa.astype(np.float64); s=sig/cel; pes=cv2.GaussianBlur((~base).astype(np.float32),(0,0),s)+1e-3
    for t in range(passos):
        r,L=receptores(h,base,cel,exp,semente*1000+t); st=pilha(r); passo_rio(h,r,L,st,Km,m,dt,cel*cel,A)
        if D>0: difunde(h,base,D,dt,cel,2)
        talude(h,base,cel,talmax,1)
        e=np.where(base,0,h0-h).astype(np.float32); h+=np.where(base,0,ancora*cv2.GaussianBlur(e,(0,0),s)/pes); h=np.where(base,h0,h)
    return h.astype(np.float32),A.reshape(h.shape)
