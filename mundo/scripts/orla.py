"""Perfil da orla (tabela de docs/TERMINAR.md) e a conta da distancia ao eixo da avenida.
Relevo, mascaras e desenho do chao usam ESTA mesma conta: por isso o degrau, a areia e a tinta caem na mesma linha."""
import numpy as np
from scipy.ndimage import gaussian_filter1d as g1
from scipy.spatial import cKDTree
# metros a partir do eixo de referencia da avenida (praia.json, enseada.avenida); positivo para o mar
PERFIL=[['calcada',-10.5,-7.9],['pista',-7.9,-.7],['separador',-.7,-.35],['ciclovia',-.35,2.45],['passeio',2.45,4.65],['jardim',4.65,8.15],['calcadao',8.15,13.4],['guarda_corpo',13.4,13.4],['areia',13.4,None]]
F={n:(a,b) for n,a,b in PERFIL}; CIDADE,BORDA=F['calcada'][0],F['areia'][0]
PASSO=70.                                                   # passagens para a areia e faixas de pedestre em s = 35 + 70k metros andados; quiosques em 70k
EIXO_V=17.                                                  # o eixo fica 17 m para dentro da linha CAL (c3_relevo): v = 17 - via
def eixo(av):
    """eixo alisado a cada 0,5 m: metros andados, ponto, tangente e normal (para o mar)"""
    a=np.array(av,float); u=np.r_[0,np.cumsum(np.hypot(*np.diff(a,axis=0).T))]; w=np.arange(0,u[-1],.5); q=np.c_[np.interp(w,u,a[:,0]),np.interp(w,u,a[:,1])]; q=np.c_[g1(q[:,0],8,mode='nearest'),g1(q[:,1],8,mode='nearest')]
    t=np.gradient(q,axis=0); t/=np.hypot(*t.T)[:,None]; n=np.c_[t[:,1],-t[:,0]]; n*=-np.sign(n[:,0].mean()); return w,q,t,n
def via(av,x,z):
    """(metros ate o eixo, metros andados) de cada ponto. Alem das pontas a avenida se fecha em curva, sem salto"""
    w,q,t,n=eixo(av); g=np.c_[np.ravel(x),np.ravel(z)]; _,k=cKDTree(q).query(g); e=g-q[k]; lat=(e*n[k]).sum(1); s=w[k]+(e*t[k]).sum(1); passou=np.maximum(np.maximum(-s,s-w[-1]),0)
    return (np.where(lat<0,-1,1)*np.hypot(lat,passou*3)).reshape(np.shape(x)),s.reshape(np.shape(x))
