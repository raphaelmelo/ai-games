"""Enseada condensada: deforma o mapa real para 1 km de praia, encurtando distancias sem encolher os morros na mesma medida.
Cada peca do lugar (praia, morro, ponta, ilhota, serra) tem uma ancora real, um lugar no jogo e uma escala propria.
O mapa inverso e a media das pecas, pesada pela proximidade: continuo, sem emenda, e o contorno segue reconhecivel."""
import numpy as np, os
from scipy.ndimage import map_coordinates, gaussian_filter
D='/home/claude/partiu-litoral/mundo/'; R=D+('real/' if os.path.exists(D+'real/altura.f32') else 'saida/')
RX0,RZ0,RC,RNX,RNZ=-2800,-4200,2,3001,4001
X0,Z0,CEL,NX,NZ=-1100,-1150,1,2401,2401
C=np.array([-20.,-500.]); K=.197                      # meio da praia real e escala do arco (5.080 m viram 1.000 m)
def praia(a): return (np.array(a,float)-C)*K
IST=(-840,1716); MAL=(-330,-2800); bi,bm=praia(IST),praia(MAL)
P=[]                                                   # (real x,z) (jogo x,z) escala, raio de influencia, escala da altura
arco=[(-636,1606),(-296,1300),(-76,916),(36,480),(9,24),(-16,-424),(-28,-880),(-38,-1340),(-78,-1796),(-126,-2240),(-212,-2686)]
for a in arco: P.append((a,praia(a),K,95,.7))
P+= [(IST,bi,.26,60,.7),(MAL,bm,.30,45,.75),
 ((-424,2809),bi+np.array([166,437]),.42,300,.70),    # morro da decolagem
 ((-1530,1365),bi+np.array([-290,-147]),.42,200,.72), # ponta sudeste
 ((-2518,-119),(-750,114),.50,200,1.),                # ilhota
 ((-384,-2961),bm+np.array([-27,-80]),.50,85,.80),    # Maluf
 ((40,-3040),bm+np.array([155,-101]),.42,130,.70),    # morro atras do Maluf
 ((1094,-3381),bm+np.array([598,-244]),.42,300,.70),  # macico oeste, 288 m
 ((1438,-1879),(560,-330),.40,220,.72),((2025,-1349),(740,-150),.40,220,.72),((2972,189),(960,170),.40,260,.75),
 ((-739,-3990),(-215,-930),.36,200,.7),               # Pitangueiras
 ((560,-900),(190,-90),.27,130,.7),((620,300),(205,170),.27,130,.7),((560,1250),(170,400),.27,130,.7),((1500,900),(470,420),.30,180,.7)]
for ang in np.arange(0,360,30):                        # longe, tudo em escala de maquete
    q=np.array([np.cos(np.radians(ang)),np.sin(np.radians(ang))])*2300; P.append((q/.42+C*.3,q,.42,700,.7))
def inverso(X,Z,pot=2.2):
    sw=0; sx=0; sz=0; sv=0; se=0
    for a,b,s,r,v in P:
        d2=((X-b[0])**2+(Z-b[1])**2)/r**2; w=1/(d2+.02)**pot
        sx=sx+w*(a[0]+(X-b[0])/s); sz=sz+w*(a[1]+(Z-b[1])/s); sv=sv+w*v; se=se+w*s; sw=sw+w
    return sx/sw,sz/sw,sv/sw,se/sw
def le(n,t='<f4'): return np.fromfile(R+n,t).reshape(RNZ,RNX)
def amostra(M,x,z,o=1): return map_coordinates(M,[(z-RZ0)/RC,(x-RX0)/RC],order=o,mode='nearest')
if __name__=='__main__':
    from PIL import Image, ImageDraw
    st=2; xs=np.arange(X0,X0+(NX-1)*CEL+1,st,dtype='f4'); zs=np.arange(Z0,Z0+(NZ-1)*CEL+1,st,dtype='f4'); X,Z=np.meshgrid(xs,zs)
    x,z,v,e=inverso(X,Z); J=np.gradient(x,st,axis=1)*np.gradient(z,st,axis=0)-np.gradient(x,st,axis=0)*np.gradient(z,st,axis=1); print('dobra (jacobiano <=0):',(J<=0).mean().round(4))
    h=gaussian_filter(le('altura.f32'),2); m=le('margem.f32'); H=amostra(h,x,z)*v; M=amostra(m,x,z); print('altura max',H.max().round(1))
    for n,b in [('decolagem',P[13][1]),('ponta',P[14][1]),('maluf',P[16][1]),('atras maluf',P[17][1]),('macico',P[18][1])]:
        k=(np.hypot(X-b[0],Z-b[1])<90); i=np.argmax(np.where(k,H,-99)); print(n,'alvo',np.round(b),'pico',X.flat[i],Z.flat[i],H.flat[i].round(1))
    c=np.asarray(Image.open(R+'cor.webp').convert('RGB')).astype('f4'); col=np.dstack([map_coordinates(c[...,k],[(z-RZ0)/4,(x-RX0)/4],order=1,mode='nearest') for k in range(3)])
    gy,gx=np.gradient(H,st); L=np.array([-0.129,0.3746,-0.9182]); s=np.clip((-gx*L[0]+L[1]-gy*L[2])/np.sqrt(1+gx**2+gy**2),0,1)/.6
    col=col*np.where(M>0,np.clip(.5+s*.95,0,1.6),1.02)[...,None]; im=Image.fromarray(np.clip(col,0,255).astype('u1').transpose(1,0,2)[::-1]); W_,H_=im.size; print(im.size)
    d=ImageDraw.Draw(im); pt=lambda q:((q[1]-Z0)/st,H_-(q[0]-X0)/st)
    for a in arco: q=pt(praia(a)); d.ellipse([q[0]-3,q[1]-3,q[0]+3,q[1]+3],fill=(255,122,0))
    im.save('/home/claude/partiu-litoral/fotos/_condensado.png')
