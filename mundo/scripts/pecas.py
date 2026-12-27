"""Enseada condensada por PECAS RIGIDAS. Cada morro real entra com escala uniforme (sem esticar) e as ALTURAS sao misturadas
por proximidade. Os dois cantos do mapa (Maluf e morro da decolagem) sao semelhancas de 0,42; so o miolo da praia e da serra encurta."""
import os; os.environ.setdefault('MUNDO_SAIDA','/home/claude/partiu-litoral/mundo/saida/')
from comum import *
import cv2
GX0,GZ0,GN=-1100,-1150,2401            # quadro novo: 2401 x 2401, 1 m
LGX,LGZ,LGC,LGN=-10240,-10240,20,1024
KP,CP=.197,np.array([-20.,-500.])      # praia: escala do arco e centro (condensa.py)
# (centro no jogo) (ancora real) escala, escala da altura, nucleos [(x,z,raio)]
PE=dict(
 # Maluf: quase tamanho natural (0,90) e alto, porque e dele que se decola; preso ao comeco da praia
 MA=dict(b=(-46,-440),a=(-295,-2835),s=.90,v=1.9,n=[(-126,-553,95),(-105,-505,60),(-200,-650,90)]),
 AT=dict(b=(165,-600),a=(40,-3040),s=.58,v=1.1,n=[(165,-600,118)]),                       # o morro grande de mata atras dele
 WP=dict(b=(-208,-782),a=(-475,-3215),s=.42,v=.72,n=[(-280,-1010,190),(-70,-1020,160),(40,-880,90)]),   # Pitangueiras
 W =dict(b=(532,-696),a=(1094,-3381),s=.42,v=.715,n=[(532,-696,250),(700,-1000,300),(330,-1030,150)]),
 E =dict(b=(2,874),a=(-424,2809),s=.42,v=.72,n=[(2,874,300),(-160,560,110),(-120,640,150),(-150,1120,300),(330,1050,330),(700,900,330)]),
 PN=dict(b=(-454,292),a=(-1530,1365),s=.48,v=.80,n=[(-454,292,165)]),                       # Peninsula, um pouco maior para caber as casas
 S1=dict(b=(560,-330),a=(1438,-1879),s=.40,v=.80,n=[(560,-330,130)]),
 S2=dict(b=(740,-150),a=(2025,-1349),s=.40,v=.80,n=[(740,-150,130)]),
 S3=dict(b=(960,170),a=(2972,189),s=.40,v=.78,n=[(960,170,190),(1210,330,200),(1190,60,160)]))
REAL=np.load(TMP+'real10.npz'); UE,UN=float(REAL['UE']),float(REAL['UN'])
def ras(M,x,z,ordem=1):
    """amostra raster UTM de 10 m em coordenada local real"""
    E,N=utm(x,z); return cv2.remap(M,((E-UE)/10-.5).astype('f4'),((UN-N)/10-.5).astype('f4'),cv2.INTER_CUBIC if ordem==3 else cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def _bulbo(X,Z,cx,cz,s0,s1,r0,r1):
    """aumento radial local (o Maluf cresce de 0,42 para 0,52 sem mexer no resto)"""
    r=np.hypot(X-cx,Z-cz)+1e-6; w=1-suave(r0,r1,r); return 1-w*(1-s1/s0)   # fator sobre a coordenada relativa
AJ=[]  # ajustes finos: (x,z do pico no jogo, deslocamento dx,dz, raio), preenchidos por calibra()
def _aj(X,Z):
    dx=0.;dz=0.
    for x,z,a,b,r in AJ: w=np.exp(-((X-x)**2+(Z-z)**2)/(2*r*r)); dx=dx+a*w; dz=dz+b*w
    return X-dx,Z-dz
def inv(p,X,Z):
    """jogo -> real pela peca p"""
    q=PE[p]; X,Z=np.asarray(X,float),np.asarray(Z,float); X,Z=_aj(X,Z)
    return q['a'][0]+(X-q['b'][0])/q['s'],q['a'][1]+(Z-q['b'][1])/q['s']
def dir_(p,x,z,it=14):
    """real -> jogo (inverte por aproximacao)"""
    q=PE[p]; x,z=np.asarray(x,float),np.asarray(z,float); X=q['b'][0]+(x-q['a'][0])*q['s']; Z=q['b'][1]+(z-q['a'][1])*q['s']
    for _ in range(it): rx,rz=inv(p,X,Z); X=X+.9*q['s']*(x-rx); Z=Z+.9*q['s']*(z-rz)
    return X,Z
def pesos(X,Z,pot=2.6):
    w={}
    for p,q in PE.items():
        m=0
        for x,z,r in q['n']: m=m+(1/(((X-x)**2+(Z-z)**2)/r**2+.05))**4      # maximo suave: sem quina no peso
        w[p]=m**(pot/4)
    s=sum(w.values()); return {p:w[p]/s for p in w}
# ---- horizonte: tres maquetes rigidas de 0,42 (canto oeste, serra, canto leste) misturadas por setor. Nada estica.
LG=dict(FW=((532,-696),(1094,-3381)),FS=((960,170),(2972,189)),FE=((2,874),(-424,2809)))
def setor(X,Z,larg=1.0):
    u=np.maximum(np.asarray(X,float)-1000,0); dentro=suave(700,1000,X); h=(90+.10*u)*larg
    b1=(-480-.30*u)*dentro; b2=(500+.30*u)*dentro; p1=suave(b1-h,b1+h,Z); p2=suave(b2-h,b2+h,Z); return dict(FW=1-p1,FS=np.clip(p1-p2,0,1),FE=p2)
def inv_longe(k,X,Z): b,a=LG[k]; return a[0]+(np.asarray(X,float)-b[0])/.42,a[1]+(np.asarray(Z,float)-b[1])/.42
def campo_longe(M,X,Z,ordem=1,larg=1.0):
    w=setor(X,Z,larg); return sum(w[k]*ras(M,*inv_longe(k,X,Z),ordem) for k in LG)
GANHO=[]    # (x,z,raio,fator) para acertar cada cume na altura da tabela
def ganho(X,Z):
    g=1.
    for x,z,r,f in GANHO: g=g*(1+(f-1)*np.exp(-(((X-x)**2+(Z-z)**2)/(r*r))**1.5))
    return g
def campo(M,X,Z,ordem=3,alt=False):
    """mistura um raster real pelas pecas, e pelo horizonte fora da area detalhada"""
    w=pesos(X,Z); o=0
    for p in PE: a=ras(M,*inv(p,X,Z),ordem); o=o+w[p]*a*(PE[p]['v'] if alt else 1)
    if alt: o=o*ganho(X,Z)
    fora=np.maximum(np.maximum(X-1080,-X-1000),np.maximum(np.abs(Z-50)-1060,0)); t=suave(0,210,fora)
    if np.any(t>0): o=o*(1-t)+t*campo_longe(M,X,Z,ordem)*(.72 if alt else 1)
    return o
CUMES=dict(leste=(2,874,150,170),peninsula=(-454,292,65,130),maluf=(-126,-553,107,80),atras=(165,-600,138,120),macico=(532,-696,200,200),serra1=(560,-330,130,120),serra2=(740,-150,158,120),serra3=(960,170,186,150))
def calibra(M,it=4):
    """mede cada cume na mistura e corrige posicao (deslocamento local) e altura (ganho local)"""
    global AJ,GANHO
    AJ[:]=[(x,z,0.,0.,r*.8) for x,z,h,r in CUMES.values()]; GANHO[:]=[(x,z,r*1.25,1.) for x,z,h,r in CUMES.values()]
    for _ in range(it):
        for i,(n,(x,z,h,r)) in enumerate(CUMES.items()):
            q=np.arange(-r*.55,r*.55+1,2.); X,Z=np.meshgrid(x+q,z+q); H=campo(M,X,Z,3,True); k=np.argmax(np.where(np.hypot(X-x,Z-z)<r*.55,H,-9)); dx,dz=x-X.flat[k],z-Z.flat[k]
            if n.startswith('serra'): dx=dz=0; pico=H[len(q)//2-6:len(q)//2+7,len(q)//2-6:len(q)//2+7].max()
            else: pico=H.flat[k]
            a=AJ[i]; AJ[i]=(a[0],a[1],a[2]+.8*dx,a[3]+.8*dz,a[4]); g=GANHO[i]; GANHO[i]=(g[0],g[1],g[2],g[3]*h/max(pico,1))
    return AJ,GANHO
CAL=TMP+'calibra.json'
def hh_suave():
    """relevo de morro real suavizado: apaga a listra do modelo de 30 m, mas segura o Maluf e as ilhas, que sao pequenos"""
    from scipy.ndimage import gaussian_filter as gf
    a,b=gf(REAL['hh'],2.3),gf(REAL['hh'],1.2); H,W=a.shape; yy,xx=np.mgrid[0:H,0:W]; E=UE+(xx+.5)*10; N=UN-(yy+.5)*10; w=0
    for x,z,r in ((-384,-2961,170),(-1530,1365,330)): e,n=utm(x,z); w=np.maximum(w,np.exp(-(((E-e)**2+(N-n)**2)/r**2)**2))
    return (a*(1-w)+b*w).astype('f4')
if os.path.exists(CAL): _c=json.load(open(CAL)); AJ[:]=[tuple(v) for v in _c['AJ']]; GANHO[:]=[tuple(v) for v in _c['GANHO']]
if __name__=='__main__':
    calibra(hh_suave()); json.dump(dict(AJ=[[float(v) for v in a] for a in AJ],GANHO=[[float(v) for v in a] for a in GANHO]),open(CAL,'w')); print('calibrado',[round(g[3],2) for g in GANHO])
