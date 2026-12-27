"""Obras no terreno: patamar, rua e trilha com corte e aterro, e caminho em curva de nivel com rampa maxima."""
import numpy as np, numba as nb
def patamar(H,X,Z,cx,cz,c,l,ang,h0,kf=1.1,kc=1.5,folga=0.):
    """plano retangular (c x l, angulo em rad) na cota h0; fora dele o terreno so pode afastar com o talude dado"""
    r=int(max(c,l)*.75+max(18,14)); i,j=int(round(cz-Z[0,0])),int(round(cx-X[0,0])); N=H.shape[0]; q=np.s_[max(i-r,0):min(i+r+1,N),max(j-r,0):min(j+r+1,N)]; U=(X[q]-cx)*np.cos(ang)+(Z[q]-cz)*np.sin(ang); V=-(X[q]-cx)*np.sin(ang)+(Z[q]-cz)*np.cos(ang); d=np.hypot(np.maximum(np.abs(U)-c/2-folga,0),np.maximum(np.abs(V)-l/2-folga,0)); m=d<(r-2); H[q]=np.where(m,np.minimum(np.maximum(H[q],h0-kf*d),h0+kc*d),H[q])
def fita(H,X,Z,p,h,meia,kf=1.0,kc=1.6,raio=16.):
    """corta uma faixa ao longo da polilinha p com cota h (um valor por ponto)"""
    from scipy.spatial import cKDTree
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; u=np.arange(0,s[-1],.5); q=np.c_[np.interp(u,s,p[:,0]),np.interp(u,s,p[:,1])]; hh=np.interp(u,s,h); N=H.shape[0]; x0,z0=X[0,0],Z[0,0]; j0,i0=np.maximum((q.min(0)-[x0,z0]-raio-3).astype(int),0); j1,i1=np.minimum((q.max(0)-[x0,z0]+raio+4).astype(int),N); w=np.s_[i0:i1,j0:j1]; d,k=cKDTree(q).query(np.c_[X[w].ravel(),Z[w].ravel()],distance_upper_bound=raio+meia); ok=np.isfinite(d); k=np.minimum(k,len(q)-1); dd=np.maximum(d-meia,0); g=H[w].ravel().copy(); g=np.where(ok,np.minimum(np.maximum(g,hh[k]-kf*dd),hh[k]+kc*dd),g); H[w]=g.reshape(H[w].shape)
@nb.njit(cache=True)
def _dij(h,ok,cel,i0,j0,i1,j1,gmax):
    H,W=h.shape; D=np.full(H*W,1e18); P=np.full(H*W,-1,np.int64); D[i0*W+j0]=0; vis=np.zeros(H*W,np.bool_)
    di=(0,0,1,-1,1,1,-1,-1,1,1,-1,-1,2,2,-2,-2,1,1,-1,-1,3,3,-3,-3); dj=(1,-1,0,0,1,-1,1,-1,2,-2,2,-2,1,-1,1,-1,3,-3,3,-3,1,-1,1,-1)
    # fila por baldes simples: heap binario
    heapd=np.empty(H*W*4); heapi=np.empty(H*W*4,np.int64); n=1; heapd[0]=0; heapi[0]=i0*W+j0
    while n>0:
        d=heapd[0]; u=heapi[0]; n-=1; heapd[0]=heapd[n]; heapi[0]=heapi[n]; a=0
        while True:
            b=2*a+1
            if b>=n: break
            if b+1<n and heapd[b+1]<heapd[b]: b+=1
            if heapd[b]<heapd[a]: heapd[a],heapd[b]=heapd[b],heapd[a]; heapi[a],heapi[b]=heapi[b],heapi[a]; a=b
            else: break
        if vis[u]: continue
        vis[u]=True
        if u==i1*W+j1: break
        i,j=u//W,u%W
        for k in range(24):
            y,x=i+di[k],j+dj[k]
            if y<0 or x<0 or y>=H or x>=W or not ok[y,x]: continue
            L=np.sqrt(di[k]**2+dj[k]**2)*cel; g=abs(h[y,x]-h[i,j])/L; c=L*(1+(g/gmax)**4*3)+.02*L; v=y*W+x
            if d+c<D[v]:
                D[v]=d+c; P[v]=u
                if n<len(heapd)-1:
                    a=n; heapd[a]=d+c; heapi[a]=v; n+=1
                    while a>0:
                        b=(a-1)//2
                        if heapd[a]<heapd[b]: heapd[a],heapd[b]=heapd[b],heapd[a]; heapi[a],heapi[b]=heapi[b],heapi[a]; a=b
                        else: break
    o=[]; u=i1*W+j1
    while u>=0: o.append(u); u=P[u]
    return np.array(o)[::-1]
def caminho(H,X,Z,a,b,ok,gmax=.15,cel=3):
    """estrada de a ate b subindo no maximo gmax, por dentro da mascara ok"""
    h=H[::cel,::cel].astype(np.float64); f=lambda p:(int(round((p[1]-Z[0,0])/cel)),int(round((p[0]-X[0,0])/cel))); u=_dij(h,ok[::cel,::cel].astype(np.bool_),float(cel),*f(a),*f(b),gmax); W=h.shape[1]; return np.c_[X[0,0]+(u%W)*cel,Z[0,0]+(u//W)*cel]
