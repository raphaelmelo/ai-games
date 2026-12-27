"""Rampa do Maluf, segunda mao: o alto encolhe para um gramado de 17 x 20 m na ponta da crista e a borda cai logo, em pedra.
So tira terra do bico antigo (nunca sobe), numa janela de 130 m em volta da rampa; o resto do relevo fica como esta gravado.
Roda depois de c3_relevo.py; c4_cidade.py e c5_mascaras.py leem c_rampa.npz por cima do relevo."""
from pecas import *
from obra import patamar,fita
from scipy.ndimage import gaussian_filter as gf, gaussian_filter1d as g1, map_coordinates as mc
Q=np.load(TMP+'c_relevo.npz'); topo=Q['topo']; PROA=float(Q['PROA']); R_=130; j0,i0=int(topo[0]-GX0)-R_,int(topo[1]-GZ0)-R_; W=np.s_[i0:i0+2*R_+1,j0:j0+2*R_+1]
H=Q['H'][W].astype('f8'); morro,plano,U,V,M=[Q[k][W].astype('f8') for k in ('morro','plano','U','V','M')]; o1,b1,b2=Q['o1'][W],Q['b1'][W],Q['b2'][W]; n=H.shape[0]; X=(GX0+j0+np.arange(n)).astype('f4'); Z=(GZ0+i0+np.arange(n)).astype('f4'); X,Z=np.meshgrid(X,Z)
def ruido(lam,sem):
    a=gf(np.random.default_rng(sem).standard_normal((n+80,n+80)),lam/3.2)[40:-40,40:-40]; return a/a.std()
tg=lambda g:np.tan(np.radians(g)); smin=lambda a,b,k:np.minimum(a,b)-np.maximum(k-np.abs(a-b),0)**2/(4*k); smax=lambda a,b,k:-smin(-a,-b,k)
antigo=H.copy(); natural=np.minimum(morro+plano,H+3.5)                         # o morro sem o bico: e nele que o corte para
TOPO_H=100.2; COMP=13.2; MEIA=8.4                                             # gramado: 13 m de corrida a partir do alto, 17 m de largura
u=U+.75*ruido(8,1)+.35*ruido(3.4,2); v=V+.65*ruido(7,3)*suave(3,9,np.abs(U))+.3*ruido(3,4)      # o meio da beira fica no lugar; os cantos comem e avancam
rampa=TOPO_H-tg(5)*np.clip(v,0,4)-tg(13)*np.clip(v-4,0,5)-tg(25)*np.clip(v-9,0,COMP-9)
queda=lambda d:tg(63)*np.clip(d,0,7.5)+tg(46)*np.clip(d-7.5,0,99)            # beira: paredao de 14 m e depois encosta
hw=MEIA-1.5*suave(4,13,v)+1.6*suave(-4,-12,v); lado=np.maximum(np.abs(u)-hw,0); frente=np.maximum(v-COMP,0); d=np.hypot(lado,frente)
perfil=rampa-queda(d)-.004*u*u*(d<=0); esc=suave(-17,-8,V)                    # atras da rampa a crista continua como estava
novo=smax(natural,perfil,1.6); alvo=np.minimum(antigo,novo); longe=suave(66,92,V)*suave(60,40,np.abs(U)*.0+np.maximum(V,0)*.0+0*U); peso=esc*(1-suave(66,92,V))*(1-suave(70,96,np.abs(U))); H=antigo*(1-peso)+alvo*peso
# pedra que aflora: na quina e no paredao, com as mesmas juntas de granito do costao
gz,gx=np.gradient(gf(H,1.2)); inc=np.hypot(gx,gz); quina=suave(.15,1.2,d)*suave(13.5,8,d+2.2*ruido(11,6))*esc; pedra=np.clip(quina*suave(.55,1.05,inc+.18*ruido(6,7)),0,1)
H=H+pedra*(1.5*o1-.95*suave(1.,.1,b1)-.42*suave(.6,.1,b2)+.25*ruido(3.2,8))
BL=[(-7.3,7.6,1.8,1.3,.6),(-6.9,11.0,1.7,1.2,.35),(6.7,9.6,2.1,1.6,1.05),(5.4,12.6,1.7,1.2,.6),(-7.9,2.4,1.5,1.1,.7),(7.9,4.3,1.6,1.2,.65),(8.6,-1.2,1.3,1.0,.55),(-3.9,13.3,1.5,1.0,.35),(3.2,13.7,1.4,1.0,.3)]      # u, v, meio comprimento, meia largura, altura: matacoes dos dois lados, corredor livre no meio
bl=np.zeros_like(H)
for k,(a,b,p,q,h_) in enumerate(BL):
    t=.5+.9*k; c_,s_=np.cos(t),np.sin(t); e=(np.abs(((U-a)*c_+(V-b)*s_)/p)**2.4+np.abs((-(U-a)*s_+(V-b)*c_)/q)**2.4)**(1/2.4); g=np.clip(1-e**2.2,0,1)**.55; bl=np.maximum(bl,g*h_*1.25-.12*(g>0))
H=np.maximum(H,H+bl); pedra=np.maximum(pedra,suave(.05,.22,bl))
# gramado: ondulado leve, trilha de corrida afundada
relva=suave(.9,-.4,d)*suave(-11.5,-7.5,v)*(1-suave(.05,.2,bl)); meio=.55*np.sin(V*.33+.6); trilha=np.exp(-((U-meio)/(.95+.05*np.maximum(V,0)))**2)*suave(-8,-4,V)*suave(COMP+.6,COMP-1.5,V)
H=H+relva*(.045*ruido(4.2,9)+.02*ruido(2.2,10))*(1-trilha)-.055*trilha*relva
# as obras do alto continuam no lugar (mirante, estacionamento e trilha da crista): refeitas com a mesma conta do c3
MAL=json.loads(str(Q['MAL'])); m=MAL['mirante']; e=MAL['estacionamento']; patamar(H,X,Z,m['x'],m['z'],m['profundidade'],m['largura'],np.radians(m['proa']-90),m['altura'],1.15,1.35)
cr=np.array(MAL['passarela']); fora=np.hypot(cr[:,0]-topo[0],cr[:,1]-topo[1])>9.5; hc=g1(mc(antigo,[cr[:,1]-Z[0,0],cr[:,0]-X[0,0]],order=1),3,mode='nearest'); guarda=H.copy(); fita(H,X,Z,cr[fora],hc[fora],1.3,1.0,1.2,6.); H=np.where(relva>.3,guarda,H)
sl=np.array([-.1956,-.9686]); sl/=np.hypot(*sl); p0=topo+np.array([np.sin(np.radians(PROA)),-np.cos(np.radians(PROA))])*3.; dS=(X-p0[0])*sl[0]+(Z-p0[1])*sl[1]; uS=np.abs(-(X-p0[0])*sl[1]+(Z-p0[1])*sl[0])
teto=TOPO_H+.6+.118*np.clip(dS,0,400); wS=suave(24,12,uS)*suave(5,12,dS)*suave(95,70,dS); H=np.where(H>teto,H*(1-wS)+teto*wS,H)      # corredor do sol: na abertura a luz de 8,8 graus passa por tras do piloto
np.savez(TMP+'c_rampa.npz',win=np.array([i0,i0+2*R_+1,j0,j0+2*R_+1]),H=H.astype('f4'),relva=relva.astype('f4'),pedra=pedra.astype('f4'),trilha=trilha.astype('f4'),dS=dS.astype('f4'),uS=uS.astype('f4'),d=d.astype('f4'),comp=COMP,meia=MEIA)
print('rampa: gramado',int((relva>.5).sum()),'m2 | era',int((Q['ramp']>.5).sum()),'m2 | terra tirada',int((antigo-H).clip(0).sum()),'m3 | maior corte',(antigo-H).max().round(1),'m | sobe no maximo',(H-antigo).max().round(2),'m')
f=np.array([np.sin(np.radians(PROA)),-np.cos(np.radians(PROA))]); r=np.array([-f[1],f[0]]); vs=np.arange(-20,91,5.)
for a in (-14,-7,0,7,14): p=np.array([topo+f*b+r*a for b in vs]); print('u%4d'%a,' '.join('%5.1f'%h for h in mc(H,[p[:,1]-Z[0,0],p[:,0]-X[0,0]],order=1)))
