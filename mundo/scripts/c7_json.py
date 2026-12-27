"""praia.json, lugares.json e mundo.json, medidos no terreno final."""
from pecas import *
from scipy.ndimage import gaussian_filter1d as g1, map_coordinates
from orla import *
Q=np.load(TMP+'c_relevo.npz'); C=np.load(TMP+'c_costa.npz'); CID=json.load(open(TMP+'c_cidade.json')); H=np.fromfile(SAIDA+'altura.f32','<f4').reshape(GN,GN); N=GN
alt=lambda x,z: float(map_coordinates(H,[[z-GZ0],[x-GX0]],order=1)[0]); r2=lambda v:round(float(v),2)
Fx=F; F,Nm,G=C['F'],C['Nm'],C['G']; i0,i1,ifim=int(C['i0']),int(C['i1']),int(C['ifim']); CAL,nt,LARG=Q['CAL'],Q['nt'],Q['LARG']
def trecho(a,b,larg,passo=5):
    p=F[a:b+1]; q=np.c_[g1(p[:,0],6,mode='nearest'),g1(p[:,1],6,mode='nearest')]; t=np.gradient(q,axis=0); t/=np.hypot(*t.T)[:,None]; n=np.c_[t[:,1],-t[:,0]]; n*=np.sign((n*Nm[a:b+1]).sum(1).mean()); k=np.arange(0,b-a+1,passo)
    return [dict(x=r2(p[i,0]),z=r2(p[i,1]),nx=round(float(n[i,0]),4),nz=round(float(n[i,1]),4),largura=round(float(larg[i] if np.ndim(larg) else larg),1)) for i in k]
S=len(CAL)-1; k5=np.arange(0,S+1,5); lin=lambda p:[[r2(a),r2(b)] for a,b in p]
# largura de verdade: da linha d'agua ate o calcadao, medida ponto a ponto
from scipy.spatial import cKDTree
ORL=json.load(open(TMP+'c_orla.json')); BD=np.array(ORL['borda']); W=cKDTree(np.c_[np.interp(np.arange(0,len(BD)-1,.2),np.arange(len(BD)),BD[:,0]),np.interp(np.arange(0,len(BD)-1,.2),np.arange(len(BD)),BD[:,1])]).query(F[i0:ifim+1])[0]; comp=float(np.hypot(*np.diff(F[i0:ifim+1][::5],axis=0).T).sum())
# ao longo da avenida, em metros andados: passagem para a areia (rampa ou escada) com faixa de pedestre em 35 + 70k; quiosque em 70k
w_,q_,t_,n_=eixo(CID['av']); ponto=lambda sa,l:[float(np.interp(sa,w_,q_[:,0])+np.interp(sa,w_,n_[:,0])*l),float(np.interp(sa,w_,q_[:,1])+np.interp(sa,w_,n_[:,1])*l)]; giro=lambda sa:round(float(np.arctan2(-np.interp(sa,w_,n_[:,1]),-np.interp(sa,w_,n_[:,0]))),3); PISO=round(3.05+.004*(EIXO_V-BORDA),2)
quios=[]; acessos=[]
for sa in np.arange(PASSO,ORL['fim']-40,PASSO): a=ponto(sa,BORDA+4.1); quios.append(dict(x=r2(a[0]),z=r2(a[1]),giro=giro(sa),andados=float(sa),altura=PISO,abertura=5.0))      # deck encostado no calcadao, do lado da areia, no nivel do piso
for k,sa in enumerate(np.arange(PASSO/2,ORL['fim']-16,PASSO)): a=ponto(sa,BORDA); acessos.append(dict(x=r2(a[0]),z=r2(a[1]),giro=giro(sa),andados=float(sa),tipo=('rampa','escada')[k%2],largura=3.2,altura=PISO,areia=round(alt(*ponto(sa,BORDA+1.6)),2)))
LG_=np.load(TMP+'c_linguas.npy',allow_pickle=True)
outras=[]; nomes=dict(pitangueiras='Pitangueiras',eden='Enseada pequena da ponta leste',sorocotuba='Enseada pequena do leste',mar_casado='Praia do Mar Casado'); lg=dict(pitangueiras=46,eden=17,sorocotuba=17,mar_casado=30)
for n,(a,b) in json.loads(str(C['outras'])).items():
    q=F[a:b+1]; d=(np.abs(q[:,0]-100)<1200)&(np.abs(q[:,1]-50)<1200)
    if d.sum()<15: continue
    j=np.flatnonzero(d); outras.append(dict(nome=nomes[n],comprimento=int(d.sum()),linha_dagua=trecho(a+int(j[0]),a+int(j[-1]),lg[n],10)))
grava_json('praia.json',dict(enseada=dict(comprimento=round(comp),largura_media=round(float(W.mean()),1),largura_miolo=round(float(W[150:-190].mean()),1),passo=5,ordem='do canto do Maluf (oeste) ao canto do istmo (leste); normal aponta para o mar',linha_dagua=trecho(i0,ifim,W),calcadao=ORL['borda'],largura_calcadao=Fx['calcadao'][1]-Fx['calcadao'][0],ciclovia=ORL['ciclovia'],largura_ciclovia=2.8,avenida=CID['av'],largura_avenida=7.2,pista=ORL['pista'],largura_pista=7.2,frente_dos_lotes=ORL['lotes'],andados=ORL['s'],trechos=ORL['trechos'],perfil='mundo.json, campo orla: faixas pelo nome, em metros a partir da linha avenida (eixo de referencia; o meio da pista fica em -4,3). calcadao = borda do piso com a areia',hotel=CID['hotel'],quiosques=quios,linguas=[lin(np.array(p,float)[::4]) for p in LG_]),acessos=acessos,outras=outras))
# lugares: so os da tabela do ESPEC, na altura medida
def pico(x,z,r): i,j=int(z-GZ0),int(x-GX0); q=H[i-r:i+r+1,j-r:j+r+1]; yy,xx=np.mgrid[-r:r+1,-r:r+1]; k=np.argmax(np.where(yy**2+xx**2<=r*r,q,-99)); return x+int(xx.flat[k]),z+int(yy.flat[k]),float(q.flat[k])
L={}
for k,nome,x,z,r in (('morro_leste','Morro do canto leste',2,874,16),('peninsula','Península',-454,292,16),('ilhota','Ilhota',-750,114,45),('maluf','Morro do Maluf',-126,-553,22),('atras_maluf','Morro atrás do Maluf',165,-600,16),('macico_oeste','Maciço oeste',532,-696,16),('serra_1','Serra atrás da cidade',560,-330,14),('serra_2','Serra atrás da cidade',740,-150,14),('serra_3','Serra atrás da cidade',960,170,14)): a,b,h=pico(x,z,r); L[k]=dict(nome=nome,x=a,z=b,altura=round(h,1))
a=CID['aq']; L['acqua_mundo']=dict(nome='Acqua Mundo',x=r2(a[0]),z=r2(a[1]),altura=round(alt(*a),1)); p=F[json.loads(str(C['outras']))['pitangueiras'][0]:]; j=np.argmin(np.abs(p[:,1]+960)); L['pitangueiras']=dict(nome='Pitangueiras',x=r2(p[j,0]+22),z=-960.,altura=round(alt(p[j,0]+22,-960),1))
PROA=float(Q['PROA']); f=np.array([np.sin(np.radians(PROA)),-np.cos(np.radians(PROA))]); d=Q['topo']+f*3.; MAL=json.loads(str(Q['MAL'])); RP=np.load(TMP+'c_rampa.npz'); COMP,MEIA=float(RP['comp']),float(RP['meia']); borda=Q['topo']+f*COMP; dist=np.hypot(*(F[i0:ifim+1]+nt*(W*.68)[:,None]-d).T); s_=int(np.argmin(np.abs(dist-680))); al=F[i0+s_]+nt[s_]*W[s_]*.68
rumo=lambda p:round((260+p)%360,1)
MAL['mirante'].update(nome='Mirante do Maluf',piso='deck de madeira',rumo=rumo(MAL['mirante']['proa']))
grava_json('lugares.json',dict(lugares=L,decolagem=dict(nome='Rampa do Morro do Maluf',x=r2(d[0]),z=r2(d[1]),altura=round(alt(*d),2),proa=PROA,rumo=rumo(PROA),largura=round(2*MEIA,1),comprimento=COMP,inclinacao=25,nota='gramado de 17 x 20 m: 5 graus nos primeiros 4 m, 13 no meio, 25 nos ultimos 4 m; dali para baixo paredao de pedra de 14 m a 63 graus e encosta a 46. Corredor livre de pedra: 3 m para cada lado do eixo',eixo=[round(float(v),4) for v in f],alto=dict(x=r2(Q['topo'][0]),z=r2(Q['topo'][1])),borda=dict(x=r2(borda[0]),z=r2(borda[1]),altura=round(alt(*borda),2))),
 maluf=dict(MAL,estrada='ver ruas.json, estrada_do_mirante'),deck_maluf=[dict(x=a,z=b,altura=c) for a,b,c in CID['deck']],deck_maluf_info=dict(largura=5.0,nota='altura do piso do deck; o terreno fica 35 cm abaixo. De Pitangueiras ao começo do calçadão da Enseada, rente ao costão'),alvo_pouso=dict(x=r2(al[0]),z=r2(al[1]),altura=round(alt(*al),2),raio=6,distancia_da_rampa=round(float(np.hypot(*(al-d))))),
 termicas=[dict(nome='encosta do Maluf virada para o mar',x=-168.,z=-470.,raio=52,topo=330,forca=4.0),dict(nome='telhados da cidade atrás do meio da praia',x=205.,z=-70.,raio=70,topo=380,forca=4.4),dict(nome='encosta da serra atrás da cidade',x=430.,z=-250.,raio=64,topo=420,forca=5.0),dict(nome='espigão da Península',x=-438.,z=286.,raio=50,topo=320,forca=3.4)]))
grava_json('mundo.json',dict(x0=GX0,z0=GZ0,celula=1,nx=GN,nz=GN,longe=dict(x0=LGX,z0=LGZ,celula=LGC,n=LGN),sol=[-.1956,.1536,-.9686],rampa=dict(x=r2(Q['topo'][0]),z=r2(Q['topo'][1]),fx=round(float(f[0]),5),fz=round(float(f[1]),5),comprimento=COMP,meia=MEIA),orla=PERFIL,orla_pontas=ORL['pontas'],orla_trechos=ORL['trechos'],mascaras=dict(rua='255 pista (asfalto), 190 ciclovia, 116 calçada, separador, passeio, jardim e calçadão; geometria exata no campo orla, em ruas.json e praia.json',areia='areia seca e molhada',grama='quintal, praça, gramado da rampa e capim entre pedra e mata')))
print('praia',round(comp),'m; largura media',W.mean().round(1),'miolo',W[150:-190].mean().round(1),'min/max miolo',W[170:-210].min().round(1),W[170:-210].max().round(1),'\n',json.dumps(L,ensure_ascii=False),'\ndecolagem',d.round(1),alt(*d),'rumo',rumo(PROA),'| alvo',al.round(1),alt(*al),'a',round(float(np.hypot(*(al-d)))),'m | outras',[(o['nome'],o['comprimento']) for o in outras],'quiosques',len(quios))
