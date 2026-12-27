"""Versao simples do mundo condensado, so para destravar os outros modulos (formatos ja sao os finais)."""
import os; os.environ['MUNDO_SAIDA']='/home/claude/partiu-litoral/mundo/saida/'
from comum import *
import condensa as K
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt as edt, map_coordinates
from scipy.spatial import cKDTree
from PIL import Image
XX0,ZZ0,N=-1100,-1150,2401
st=4; xs=XX0+np.arange(0,N+st,st,dtype='f4'); zs=ZZ0+np.arange(0,N+st,st,dtype='f4'); X,Z=np.meshgrid(xs,zs); rx,rz,v,e=K.inverso(X,Z)
up=lambda a: map_coordinates(a,np.mgrid[0:N,0:N]/st,order=1).astype('f4')
R=lambda n,t='<f4': np.fromfile(RAIZ+'/real/'+n,t).reshape(4001,3001)
h=up(K.amostra(gf(R('altura.f32'),3),rx,rz)*v); m=up(K.amostra(R('margem.f32'),rx,rz)*e); mata=up(K.amostra(R('mata.u8','u1').astype('f4'),rx,rz))/255; rocha=up(K.amostra(R('rocha.u8','u1').astype('f4'),rx,rz))/255
x1=XX0+np.arange(N); z1=ZZ0+np.arange(N)
# praia: o arco de 1 km manda na linha d'agua entre os dois cantos
from scipy.interpolate import CubicSpline
A=np.array([K.praia(K.MAL)]+[K.praia(a) for a in K.arco[::-1]]+[K.praia(K.IST)]); s=np.r_[0,np.cumsum(np.hypot(*np.diff(A,axis=0).T))]; cs=CubicSpline(s,A); u=np.arange(0,s[-1],1.0); q=cs(u); t=cs(u,1); t/=np.hypot(*t.T)[:,None]; n=np.c_[-t[:,1],t[:,0]]; n=n*np.sign(-n[:,:1].mean())
XG,ZG=np.meshgrid(x1,z1); d,i=cKDTree(q).query(np.c_[XG.ravel(),ZG.ravel()],distance_upper_bound=260); i=np.minimum(i,len(q)-1).reshape(N,N); d=d.reshape(N,N)
lado=((XG-q[i,0])*(-n[i,0])+(ZG-q[i,1])*(-n[i,1])); mb=np.where(np.isfinite(d),np.sign(lado)*np.minimum(d,260),0); ss=u[i]/u[-1]
w=np.where(np.isfinite(d),suave(230,90,d)*suave(0.0,.03,ss)*suave(1,.97,ss),0); m=np.where(np.isfinite(d),mb*w+m*(1-w),m)
terra=m>0; mg=np.where(terra,np.maximum(m,.3),np.minimum(m,-.3)).astype('f4')
larg=20+45*np.sin(np.pi*np.clip(ss,0,1))**.5; na=(np.isfinite(d))&(w>.5)
faixa=np.where(na,mg/larg,9); perfil=np.clip(faixa,0,1); hb=3.0*(1-(1-perfil)**1.35)
plano=3.2+1.8*suave(60,420,mg); mor=suave(8,22,h); base=np.where(na,np.where(faixa<1,hb,np.maximum(3.0,plano)),np.minimum(plano,np.maximum(mg,0)*.25+.1)); H=np.where(mg>0,base*(1-mor)+np.maximum(h,base)*mor,-np.interp(-mg,[0,8,30,100,400,900],[0,.4,1,2.5,6,12])).astype('f4'); H=gf(H,1.0); H=np.where(mg>0,np.maximum(H,.05),np.minimum(H,-.05)).astype('f4')
areia=gf(((faixa>0)&(faixa<1)&na).astype('f4'),1)*(1-mor); av=(np.abs(mg-larg-16)<7)&na; rua=gf(av.astype('f4'),.7); urb=(mg>larg+26)&(mor<.2)&(XG<560)&(ZG>-460)&(ZG<560)
q1=((np.mod(ZG,74)<9)|(np.mod(mg-larg-26,58)<9))&urb; rua=np.maximum(rua,gf(q1.astype('f4'),.7)); mata=np.clip(np.maximum(mata*(1-urb),mor*.9),0,1)*(mg>0)*(1-areia)*(1-rua); rocha=rocha*(1-areia)*(mg>0); grama=np.clip(1-areia-mata-rocha-rua-urb*.7,0,1)*(mg>0)
for k,a in dict(areia=areia,mata=mata,rocha=rocha,grama=grama,urbano=urb.astype('f4'),rua=rua).items(): grava(k+'.u8',u8(a),'u1')
grava('altura.f32',H,'<f4'); grava('margem.f32',np.clip(mg,-600,600),'<f4')
# predios: grade simples por lote
rng=np.random.default_rng(3); P=[]
for zz in np.arange(-430,540,18.5):
    for k in range(9):
        i_=int(np.clip((zz-ZZ0),0,N-1)); fila=mg[i_]-larg[i_]; 
        for off in (12,31):
            j=np.flatnonzero((fila>26+58*k+off)&(fila<26+58*k+off+3)&urb[i_])
            if not len(j) or (np.mod(zz,74)<15): continue
            xx=x1[j[0]]; oeste=suave(150,-250,zz); torre=rng.random()<.5*oeste*(k<2)
            c,l,a,t=(rng.uniform(15,22),rng.uniform(13,17),rng.uniform(32,72),3) if torre else (rng.uniform(9,14),rng.uniform(8,12),rng.uniform(3.5,9),int(rng.random()<.5))
            if len([p for p in P if p[6]==3])>32 and torre: continue
            P.append((xx+l/2,zz,l,c,0.,a,t))
P=np.array(sorted(P,key=lambda p:-p[5]),'<f4'); P.tofile(SAIDA+'predios.bin'); grava_json('predios.json',dict(formato='Float32 x 7: x, z, comprimento, largura, angulo, altura, tipo',tipos=['casa','sobrado','predio baixo','torre','galpao ou equipamento'],total=len(P),torres=int((P[:,6]==3).sum()),versao='simples'))
k5=np.arange(0,len(q),5); L=20+45*np.sin(np.pi*u/u[-1])**.5; of=lambda o:[[round(float(a),2),round(float(b),2)] for a,b in (q-n*(L+o)[:,None])[k5]]
grava_json('praia.json',dict(enseada=dict(comprimento=round(float(u[-1])),largura_media=round(float(L.mean()),1),passo=5,linha_dagua=[dict(x=round(float(q[a,0]),2),z=round(float(q[a,1]),2),nx=round(float(n[a,0]),4),nz=round(float(n[a,1]),4),largura=round(float(L[a]),1)) for a in k5],calcadao=of(0),avenida=of(16),largura_avenida=14),outras=[]))
grava_json('mundo.json',dict(x0=XX0,z0=ZZ0,celula=1,nx=N,nz=N,longe=dict(x0=-10240,z0=-10240,celula=20,n=1024),sol=[-.1956,.1536,-.9686]))
alt=lambda x,z:round(float(H[int(z-ZZ0),int(x-XX0)]),1); lug=dict(decolagem=('Morro da decolagem',2,874),ponta_sudeste=('Ponta sudeste',-454,292),ilhota=('Ilhota',-750,114),maluf=('Morro do Maluf',-84,-518),atras_maluf=('Morro atrás do Maluf',88,-568),macico_oeste=('Maciço oeste',532,-696),serra_1=('Serra atrás da cidade',560,-330),serra_2=('Serra atrás da cidade',740,-150),serra_3=('Serra atrás da cidade',960,170),pitangueiras=('Pitangueiras',-215,-930),acqua_mundo=('Acqua Mundo',75,-120))
grava_json('lugares.json',dict(lugares={k:dict(nome=a,x=b,z=c,altura=alt(b,c)) for k,(a,b,c) in lug.items()},decolagem=dict(x=2,z=856,altura=alt(2,856),proa=-12),alvo_pouso=dict(x=-25,z=-395,altura=alt(-25,-395)),termicas=[dict(nome='encosta do morro da decolagem',x=-60,z=700,raio=60,topo=380,forca=4.2),dict(nome='telhados da cidade',x=215,z=-60,raio=70,topo=360,forca=3.4),dict(nome='morro atrás do Maluf',x=110,z=-520,raio=50,topo=320,forca=3.2),dict(nome='ponta sudeste',x=-440,z=300,raio=45,topo=300,forca=3.0)]))
# longe: maquete rigida 0,42
g=lambda a,E0,N1,r,o=1: None
LN_=1024; lx=-10240+20.*np.arange(LN_); LX_,LZ_=np.meshgrid(lx,lx); t=suave(-1400,1400,LZ_); rx=(-384+(LX_+84)/.42)*(1-t)+(-424+(LX_-2)/.42)*t; rz=(-2961+(LZ_+518)/.42)*(1-t)+(2809+(LZ_-874)/.42)*t; E,Nn=utm(rx,rz)
dem=np.load(TMP+'dem10_grande.npy'); dl=map_coordinates(dem,[(7371500.-Nn)/10-.5,(E-351000.)/10-.5],order=1,mode='nearest'); gl,el,nl,rl=s2(JUL,'green','longe'); nil=s2(JUL,'nir','longe')[0]; al=lambda a,o=1:map_coordinates(a,[(nl-Nn)/rl-.5,(E-el)/rl-.5],order=o,mode='nearest'); agua=al(((gl-nil)/(gl+nil+1e-4)>.05).astype('f4'))
hl=np.where((agua>.5)&(dl<3),-12,np.maximum(dl*.7,1.5)).astype('f4'); J,I=(LX_-XX0),(LZ_-ZZ0); dn=(J>=0)&(J<=N-1)&(I>=0)&(I<=N-1); hl[dn]=gf(H,8)[I[dn].astype(int),J[dn].astype(int)]; grava('altura_longe.f32',hl,'<f4')
# tom
c=np.zeros((N,N,3),'f4'); b=dict(areia=(222,203,164),mata=(52,84,42),rocha=(118,108,94),grama=(104,124,66),urbano=(168,150,136),rua=(122,118,116))
s_=1e-3
for k,a in dict(areia=areia,mata=mata,rocha=rocha,grama=grama,urbano=urb*(1-rua)*(1-mata),rua=rua).items(): c+=np.array(b[k],'f4')*a[...,None]; s_=s_+a
c/=np.maximum(s_,1e-3)[...,None]; prof=np.clip(-H/12,0,1)[...,None]; mar=np.array([96,168,158],'f4')*(1-prof)**2+np.array([28,98,112],'f4')*(1-(1-prof)**2); c=np.where((mg>0)[...,None],c,mar); grava_img(SAIDA+'cor.webp',Image.fromarray(np.clip(c[:2400,:2400].reshape(1200,2,1200,2,3).mean((1,3)),0,255).astype('u1')),quality=90,method=4)
print('predios',len(P),'torres',int((P[:,6]==3).sum()),'praia',round(u[-1]))
