"""A orla de verdade em cima do mapa pronto: perfil de docs/TERMINAR.md (foto de rua do dono), pavimento plano, areia de 42 a 68 cm abaixo do
calcadao com rampa curta, e as faixas em rua.u8. Nao mexe em lote, em morro nem na linha d'agua. Roda depois de c4_cidade.py e antes de c5_mascaras.py."""
from pecas import *
from orla import *
from scipy.ndimage import gaussian_filter1d as g1, map_coordinates as mc
from shapely.geometry import LineString,Point
N=GN; CID=json.load(open(TMP+'c_cidade.json')); av=CID['av']; Q=np.load(TMP+'c_relevo.npz'); C=np.load(TMP+'c_costa.npz'); H=np.fromfile(TMP+'c_altura_c4.f32','<f4').reshape(N,N); cid=np.load(TMP+'c_cidade.npz'); rua=cid['rua'].copy(); M=Q['M']
w,q,t,n=eixo(av); L=float(w[-1]); em=lambda s,l:np.c_[np.interp(s,w,q[:,0])+np.interp(s,w,n[:,0])*l,np.interp(s,w,q[:,1])+np.interp(s,w,n[:,1])*l]
CAL,nt=Q['CAL'],Q['nt']; _,sc=via(av,CAL[:,0],CAL[:,1]); INI,FIM=2.,float(sc[-1])+7.      # onde a orla pintada comeca e acaba, em metros andados
# janela em volta da avenida
x0,x1,z0,z1=int(q[:,0].min())-70,int(q[:,0].max())+70,int(q[:,1].min())-70,int(q[:,1].max())+70; W=np.s_[z0-GZ0:z1-GZ0,x0-GX0:x1-GX0]; X,Z=np.meshgrid(np.arange(x0,x1,dtype='f4'),np.arange(z0,z1,dtype='f4')); lat,s=via(av,X,Z); h=H[W].astype('f8'); r_=rua[W].copy(); m=M[W]
rng=np.random.default_rng(404); onda=lambda lam:(lambda a:a/a.std())(g1(rng.standard_normal(int(L)+400),lam/3.2,mode='wrap'))[:int(L)+1]; ls=np.arange(int(L)+1.)
desce=np.clip(.55+.065*onda(38)+.035*onda(13),.42,.68); topo=3.05+.004*(EIXO_V-BORDA)                     # quanto a areia fica abaixo do piso, ao longo da praia
RAMPA=1.15; pe=topo-np.interp(s,ls,desce); dentro_=(s>=0)&(s<=L); ponta=suave(INI-3,INI+7,s)*suave(FIM-1,FIM-13,s)
# areia que ja existia, sem o degrau antigo: perto do calcadao vale o que havia 1,5 m para fora dele
k=np.maximum(BORDA+5.1-lat,0); nx,nz=np.interp(s,w,n[:,0]),np.interp(s,w,n[:,1]); velha=mc(H,[Z+nz*k-GZ0,X+nx*k-GX0],order=1); u=np.clip((lat-BORDA)/RAMPA,0,1); g=suave(BORDA+RAMPA,BORDA+11.5,lat)
nova=np.where(u<1,topo*(1-u)+pe*u,pe*(1-g)+velha*g)
# linguas da agua da cidade: o sulco agora comeca no pe do calcadao novo
LG=[np.array(p,float) for p in np.load(TMP+'c_linguas.npy',allow_pickle=True)]
for p in LG:
    a=p[np.argmin(np.abs(via(av,p[:,0],p[:,1])[0]-(BORDA+4.5)))]; l0,s0=via(av,a[:1],a[1:]); b=em(s0,BORDA+.9)[0]; f=np.clip(((X-b[0])*(a-b)[0]+(Z-b[1])*(a-b)[1])/max(((a-b)**2).sum(),1e-6),0,1); d=np.hypot(X-b[0]-f*(a-b)[0],Z-b[1]-f*(a-b)[1]); nova=nova-(.30*np.exp(-(d/1.3)**2)+.08*np.exp(-(d/4)**2))*suave(BORDA+.6,BORDA+2.4,lat)*suave(BORDA+7,BORDA+4,lat)
faixa_=dentro_&(lat>BORDA)&(lat<BORDA+11.5)&(m>.5); h=np.where(faixa_,h*(1-ponta)+np.where(m>0,np.maximum(nova,.05),nova)*ponta,h)
piso=dentro_&(lat<=BORDA)&(lat>4)&(s<FIM); h=np.where(piso,3.05+.004*(EIXO_V-lat),h)
# fim da avenida: a rua sobe do nivel da praia para o pescoco da Peninsula em rampa continua, sem passar por cima da pedra
from obra import fita
antes=H[W].copy(); P=np.fromfile(SAIDA+'predios.bin','<f4').reshape(-1,7); a_,b_=float(sc[-1])-7.5,float(sc[-1])+40.5; ALTO=7.2; sobe=lambda s_:(ALTO-3.1)*suave(a_,b_,s_)-.35*suave(L-20,L,s_); casa=np.zeros_like(lat)+99.
for p in P[(np.abs(P[:,0]-(x0+x1)/2)<(x1-x0)/2)&(P[:,1]>z1-190)&(P[:,1]<z1)]:
    c_,s_=np.cos(p[4]),np.sin(p[4]); U_=(X-p[0])*c_+(Z-p[1])*s_; V_=-(X-p[0])*s_+(Z-p[1])*c_; casa=np.minimum(casa,np.hypot(np.maximum(np.abs(U_)-p[2]/2,0),np.maximum(np.abs(V_)-p[3]/2,0)))
livre=np.clip((casa-1.2)/1.6,0,1); se_=np.minimum(s,L); hp=3.05+.004*(EIXO_V-np.clip(lat,CIDADE,BORDA))+sobe(se_); d=np.maximum(CIDADE-lat,lat-BORDA); rot=np.hypot(X-av[-1][0],Z-av[-1][1])-14.; d=np.minimum(d+np.maximum(s-L,0)*3,rot); d=np.maximum(d,0); z_=suave(a_-2,a_+3,s); kc=np.where(lat>BORDA,.32,1.15); alvo=np.where(d<=0,hp,np.clip(h,hp-1.*d,hp+kc*d)); z_=z_*(d<26)*livre*suave(26,18,d); h=np.where(m>1.,h*(1-z_)+alvo*z_,h)
H[W]=h.astype('f4'); G_=[np.arange(GX0,GX0+N,dtype='f4'),np.arange(GZ0,GZ0+N,dtype='f4')]; XX,ZZ=np.meshgrid(*G_)
for a in CID['ruas']:                                            # as travessas do fim acompanham a rampa nos primeiros 34 m
    if a[2]!=0: continue
    c_=np.array(a[0]); l_,s_=via(av,c_[:,0],c_[:,1]); i=int(np.argmin(np.abs(l_)))
    if not(a_<s_[i]<L and abs(l_[i])<9 and i in(0,len(c_)-1)): continue
    c_=c_ if i==0 else c_[::-1]; e_=np.r_[0,np.cumsum(np.hypot(*np.diff(c_,axis=0).T))]; v=np.arange(0,min(e_[-1],46),1.5); c2=np.c_[np.interp(v,e_,c_[:,0]),np.interp(v,e_,c_[:,1])]; h2=g1(mc(H,[c2[:,1]-GZ0,c2[:,0]-GX0],order=1),4,mode='nearest'); f_=suave(8,44,v); g0=3.1+float(sobe(s_[i])); fita(H,XX,ZZ,c2,g0*(1-f_)+h2*f_,3.6,1.,1.3,6.); print('travessa em s',s_[i].round(),'cota',round(g0,1))
h=H[W].astype('f8'); # ---- faixas: cobertura exata a 1 m, com a borda no lugar certo
cob=lambda a,b:np.clip(lat-a+.5,0,1)*np.clip(b-lat+.5,0,1); CALC,CICLO,PISTA=116.,190.,255.
na=np.clip(s-INI+.5,0,1)*np.clip(FIM-s+.5,0,1); boca=suave(200,245,mc(rua,[Z-nz*np.maximum(lat+12.5,0)-GZ0,X-nx*np.maximum(lat+12.5,0)-GX0],order=1))*(lat<-6)       # na boca de cada rua a calcada se abre
f_=np.zeros_like(lat); peso=np.zeros_like(lat)
for nome,(a,b) in F.items():
    if nome in('guarda_corpo','areia'): continue
    c_=cob(a,b); v=dict(pista=PISTA,ciclovia=CICLO).get(nome,CALC); v=np.where((nome=='calcada')&(boca>.5),PISTA,v); f_+=c_*v; peso+=c_
f_=f_/np.maximum(peso,1e-6); ef=np.clip(lat-CIDADE+.5,0,1)*np.clip(BORDA-lat+.5,0,1)*na; r_=r_*(1-ef)+f_*ef; r_=np.where((lat>BORDA+.5)&(lat<BORDA+9)&(na>0)&(s>INI+4),0,r_)
# fim da praia: a pista segue ate a rotatoria, o passeio vira um largo e a rua da Peninsula entra nele
fim=(s>=FIM-.5)&(s<=L); pv=np.clip(lat-CIDADE+.5,0,1)*np.clip(BORDA-.4-lat+.5,0,1)*fim; r_=np.maximum(r_,pv*CALC); r_=np.maximum(r_,cob(*F['pista'])*fim*PISTA)
RU=json.load(open(SAIDA+'ruas.json')); pen=[np.array(o['eixo'],float) for o in RU['ruas_da_peninsula']]; ent=min((p[e] for p in pen for e in (0,-1)),key=lambda p:abs(via(av,p[:1],p[1:])[0][0]-BORDA)+0.); le,se=[float(v[0]) for v in via(av,ent[:1],ent[1:])]; liga=np.array([ent,em(se-1.5,6.)[0],em(se-4.,-1.5)[0]]); ln=LineString(liga); he=float(mc(H,[[ent[1]-GZ0],[ent[0]-GX0]],order=1)[0]); hf=3.1+float(sobe(se-4.)); lp=np.array([ln.interpolate(v,normalized=True).coords[0] for v in np.linspace(0,1,14)]); fita(H,XX,ZZ,lp,np.linspace(he,hf,14),2.9,1.,1.3,5.); H=np.where(M>0,np.maximum(H,.03),np.minimum(H,-.03)).astype('f4'); grava('altura.f32',H,'<f4'); print('rua da Peninsula sobe de',round(hf,1),'a',round(he,1),'| entra em',ent.round(1),'lat',round(le,1),'s',round(se,1),'de',round(L))
from shapely import contains_xy; asf_=contains_xy(ln.buffer(2.4),X+0.,Z+0.); r_=np.maximum(r_,asf_*PISTA*1.)
rua[W]=r_; ar=np.clip(lat-BORDA+.5,0,1)*(lat<BORDA+9)*ponta*(m>.5)
np.savez_compressed(TMP+'c_orla.npz',rua=rua.astype('f4'),areia=ar.astype('f4'),pav=(ef>.5),win=np.array([z0-GZ0,z1-GZ0,x0-GX0,x1-GX0]))
k5=np.arange(0,len(CAL),5); r2=lambda p:[[round(float(a),2),round(float(b),2)] for a,b in p]; sk=np.maximum.accumulate(sc)[k5]
tre=[('Canto do Maluf',0,180),('Centro',180,800),('Canto do Tortuga',800,1000)]; p0,p1=em(INI,0.)[0],em(FIM,0.)[0]; T=lambda a:[float(np.interp(a,w,t[:,0])),float(np.interp(a,w,t[:,1]))]
json.dump(dict(borda=r2(em(sk,BORDA)),ciclovia=r2(em(sk,sum(F['ciclovia'])/2)),pista=r2(em(np.r_[sk,np.linspace(sk[-1]+4,L-2,8)],sum(F['pista'])/2)),lotes=r2(em(sk,-10.8)),s=[round(float(v),1) for v in sk],
 trechos=[dict(nome=a,de=b,ate=c,andados=[round(float(sc[b]),1) if b else 0.,round(float(sc[c]),1)]) for a,b,c in tre],pontas=[[*[round(float(v),3) for v in p0],*[round(v,4) for v in T(INI)]],[*[round(float(v),3) for v in p1],*[round(v,4) for v in T(FIM)]]],ini=INI,fim=round(FIM,1),comprimento=round(L,1)),open(TMP+'c_orla.json','w'))
d_=np.interp(np.linspace(INI+10,FIM-14,200),ls,desce); print('orla: areia abaixo do calcadao de',d_.min().round(2),'a',d_.max().round(2),'media',d_.mean().round(2),'| de',INI,'a',round(FIM,1),'m andados | relevo mudou em',int((np.abs(H[W]-antes)>.02).sum()),'m2, no maximo',np.abs(H[W]-antes).max().round(2),'m')
