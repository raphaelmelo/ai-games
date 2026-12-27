"""Distancia exata de grade a polilinhas e teste de dentro (par-impar)."""
import numpy as np, numba as nb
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
