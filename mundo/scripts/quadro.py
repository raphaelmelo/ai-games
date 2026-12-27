"""Quadro local do Partiu Litoral. Unica fonte da conversao UTM 23S <-> local."""
import numpy as np
from pyproj import Transformer
OE,ON=375800.0,7346700.0
F=np.array([np.sin(np.radians(260)),np.cos(np.radians(260))]); R=np.array([np.sin(np.radians(350)),np.cos(np.radians(350))])
X0,Z0,CEL,NX,NZ=-2800,-4200,2,3001,4001
LX0,LZ0,LCEL,LN=-20480,-20480,40,1024
_T=Transformer.from_crs(4326,32723,always_xy=True); _I=Transformer.from_crs(32723,4326,always_xy=True)
def local(E,N): dE,dN=np.asarray(E)-OE,np.asarray(N)-ON; return dE*R[0]+dN*R[1], -(dE*F[0]+dN*F[1])
def utm(x,z): x,z=np.asarray(x),np.asarray(z); return OE+x*R[0]-z*F[0], ON+x*R[1]-z*F[1]
def de_latlon(la,lo): E,N=_T.transform(lo,la); return local(E,N)
def para_latlon(x,z): E,N=utm(x,z); lo,la=_I.transform(E,N); return la,lo
if __name__=='__main__':
    for n,la,lo in [('Maluf',-23.9946,-46.2490),('Acqua Mundo',-23.9866,-46.2320),('Pompeba',-24.0017,-46.2547),('Mar Casado',-23.9723,-46.1860)]:
        x,z=de_latlon(la,lo); print(n,round(float(x)),round(float(z)),[round(float(v),4) for v in para_latlon(x,z)])
