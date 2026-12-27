"""Mascaras de chao (areia, mata, rocha, grama, urbano, rua) e o albedo de prova, a partir das classes."""
from pecas import *
from scipy.ndimage import gaussian_filter as gf
N=GN; blur=lambda a,s: cv2.GaussianBlur(np.asarray(a,np.float32),(0,0),s,borderType=cv2.BORDER_REFLECT)
def ruido(lam,sem): k=max(1,int(lam/6)); m=N//k+8; a=cv2.GaussianBlur(np.random.default_rng(sem).standard_normal((m,m)).astype('f4'),(0,0),lam/k/3.2); a=cv2.resize(a,(m*k,m*k),interpolation=cv2.INTER_CUBIC)[k:k+N,k:k+N]; return a/(a.std()+1e-9)
if __name__=='__main__':
    R_=np.load(TMP+'c_relevo.npz'); H=R_['H'].copy(); RP=np.load(TMP+'c_rampa.npz'); a,b,c,d=RP['win']; q_=np.s_[a:b,c:d]; H[q_]=RP['H']; poe_=lambda k,v=0.:(lambda f:(f.__setitem__(q_,RP[k]),f)[1])(np.full((N,N),v,'f4')); relva,quina,dS,uS,beira=poe_('relva'),poe_('pedra'),poe_('dS'),poe_('uS',99.),poe_('d',99.); C=np.load(TMP+'c_costa.npz'); M=R_['M']; base=C['M']; morro=R_['morro']; x=(GX0+np.arange(N)).astype('f4'); z=(GZ0+np.arange(N)).astype('f4'); X,Z=np.meshgrid(x,z)
    gz,gx=np.gradient(blur(H,.8)); inc=np.hypot(gx,gz); gz,gx=np.gradient(blur(H,2.5)); inc2=np.hypot(gx,gz); terra=(M>0).astype('f4')
    cid=np.load(TMP+'c_cidade.npz') if os.path.exists(TMP+'c_cidade.npz') else None; zero=np.zeros((N,N),'f4'); ORL=np.load(TMP+'c_orla.npz') if os.path.exists(TMP+'c_orla.npz') else None; rua=(ORL['rua'] if ORL is not None else cid['rua'])/255. if cid is not None else zero; urb=cid['urbano']/255.*(1-suave(.2,.7,blur(morro,2))) if cid is not None else zero; jardim=cid['jardim']/255. if cid is not None else zero; casas=cid['casas']/255. if cid is not None else zero
    areia=blur((R_['AREIA']|R_['OUTRA']).astype('f4'),.8)*terra
    if ORL is not None: a,b,c,d=ORL['win']; q_=np.s_[a:b,c:d]; areia[q_]=np.where(ORL['pav'],0,np.maximum(areia[q_],ORL['areia']))      # a areia vai ate a borda do calcadao novo
    n1,n2,n3=ruido(22,1),ruido(7,2),ruido(60,3); pedra=np.maximum(R_['pedra'],quina)
    laj=R_['PATAMAR'].astype('f4'); solta=((M>0)&(base<=1.)&(R_['Rf']>.3)).astype('f4'); Rf=R_['Rf']; bd=np.maximum(base,0)
    # ate 12,5 m da agua e sempre pedra (o motor puxa dali a cor da beira); dali para cima a mata desce pelas grotas e pelos patamares
    grota=suave(1.4,2.6,np.log10(blur(R_['A'],1.2)+1)); lim=17.5+5.5*n1+3.*n2+3.5*ruido(46,14)-6.5*grota+7*suave(.9,1.7,inc)-4*suave(.75,.35,inc)
    nua=Rf*np.where(base>0,np.maximum(suave(12.9,12.1,bd),suave(lim+1.6,lim-1.6,bd)),0); nua=np.where(np.isin(C['anel'][C['I']],(2,3)),Rf*(base>0),nua)
    afl=suave(1.75,2.1,inc2+.10*n1+.06*n2)*suave(1.05,1.6,n3+.6*n1)*(morro>14)*(bd>24)
    rocha=np.clip(np.maximum(np.maximum(np.maximum(nua,laj),solta),afl*.9),0,1); rocha=np.maximum(blur(rocha,.7),blur(quina,.6))*terra*(1-areia)*(1-.9*relva); submersa=(Rf>.45)*suave(-46,-30,M)*(M<=0)      # leito de pedra: a pedra solta no mar tambem e pedra
    # mata: morro coberto, com as clareiras reais trazidas pelas pecas
    real=campo(REAL['mata'].astype('f4')/255,X[::4,::4],Z[::4,::4],1); real=cv2.resize(real.astype('f4'),(N,N),interpolation=cv2.INTER_CUBIC); mm=suave(1.2,6,blur(morro,2.)+1.2*n1*.5)
    u_,v_=R_['U'],R_['V']; mal=json.loads(str(R_['MAL'])); m_=mal['mirante']; e_=mal['estacionamento']
    # Maluf: gramado na rampa e em volta dela, capim ralo na descida da frente, clareira no mirante e no estacionamento; o resto da crista e mata
    corr=suave(17,10,uS+1.5*n1)*suave(2,10,dS)*suave(66,46,dS+6*n1)      # corredor do sol atras da rampa: capim baixo
    topo_maluf=np.clip(corr+suave(5.5,2.,beira+.8*n1)*suave(-17,-11,v_)*suave(26,17,v_+2*n1)+suave(17,10,np.hypot(X-m_['x'],Z-m_['z'])+1.5*n1)+suave(18,12,np.hypot(X-e_['x'],Z-e_['z'])+1.5*n1),0,1)
    # clareira so onde a real existe, longe da margem (perto do mar o pixel de 20 m mistura agua e engana)
    clar=suave(.42,.18,blur(real,3)+.10*n1+.05*n2)*suave(34,60,M)*(X>-250)*(np.hypot(X-90,Z-930)<120)
    mata=mm*(1-clar)*(1-topo_maluf)
    from scipy.ndimage import distance_transform_edt as edt
    plano_=(suave(.62,.38,inc)*suave(12.6,14,bd)*suave(-.35,.5,n1+.5*n2)*(Rf>.3)*(R_['Rf']*(bd<34))).astype('f4')      # patamar alto junta terra e vira tufo verde
    rocha=rocha*(1-.92*plano_)
    dr=np.minimum(edt((rocha<.5)&(topo_maluf<.45)&(casas<.4)),edt(mm>.35)*1.3).astype('f4'); fr=(.22+.78*suave(1.5,13+3*n1,dr))*suave(.6,.2,rocha)      # junto da pedra, da clareira e da cidade a mata e arbusto baixo e cresce para dentro: sem degrau
    mata=mata*fr*(1-relva)*(1-rocha)*(1-.75*plano_)*(1-areia)*terra
    # dentro da cidade nao existe mancha de mata: ela comeca na encosta. Casa da encosta abre quintal
    mata=mata*(1-.92*suave(.15,.6,casas)); mata=mata*(1-rua)*(1-suave(.1,.5,urb)*(1-mm)); mata=blur(mata,.8)*terra
    grama=np.clip(1-areia-rocha-suave(.1,.3,mata)-np.maximum(rua,0)-urb*(1-jardim),0,1)*terra; grama=np.maximum(grama*(1-urb*.55),jardim*(1-rua)*(1-mata)); grama=blur(grama,.6)*terra
    for k,a in dict(areia=areia,mata=mata,rocha=np.maximum(rocha,submersa),grama=grama,urbano=urb*(1-rua)*terra,rua=rua*terra).items(): grava(k+'.u8',u8(a),'u1')
    # albedo de prova (linear)
    from render import hexl
    A=np.zeros((N,N,3),'f4'); mol=suave(26,8,np.maximum(M,0)*1.)*areia; 
    def poe(m,c,var=0,n=None): 
        global A; A=A*(1-m[...,None])+(np.array(c)*(1+var*(n if n is not None else n2))[...,None] if var else np.array(c))*m[...,None]
    poe(terra,hexl('6d7a45'),.10,n1); poe(np.clip(grama,0,1),hexl('74803f'),.16,n1); poe(np.clip(urb,0,1)*(1-jardim*.6),hexl('9a8f86'),.10,n2); poe(np.clip(rua,0,1),hexl('6f6c6a'),.05); poe(np.clip(rocha,0,1),hexl('8b7f70'),.20,.6*n2+.5*n1); poe(np.clip(rocha,0,1)*suave(2.6,.3,H)*terra,hexl('4a4540'),.12); poe(np.clip(mata,0,1),hexl('3a5a24'),.14,n3); poe(np.clip(areia,0,1),hexl('e6d3ac'),.05,n1); poe(np.clip(casas,0,1)*(1-rua),hexl('7d8453'),.12,n2); poe(mol,hexl('b39d78'),.05,n1); 
    fundo=M<=0; A[fundo]=(np.array(hexl('d8c79c'))*(1-R_['Rf'][...,None])+hexl('5a5a45')*R_['Rf'][...,None])[fundo]; 
    # predios na cor de prova: telha, laje branca, torre clara
    if cid is not None:
        import cv2 as _c; Pq=np.fromfile(SAIDA+'predios.bin','<f4').reshape(-1,7); rr=np.random.default_rng(4); tel=[hexl(v) for v in ('b5573a','c46a45','a84b33','cf8258')]; laje=[hexl(v) for v in ('e9e2d6','d8d0c2','f0ece4','cfd3d6')]; A=np.ascontiguousarray(A.astype('f4'))
        for p in Pq[::-1]:
            a=p[4]; u=np.array([np.cos(a),np.sin(a)])*p[2]/2; v=np.array([-np.sin(a),np.cos(a)])*p[3]/2; k=np.array([-u-v,u-v,u+v,-u+v])+p[:2]-[GX0,GZ0]; t=int(p[6]); cc=(tel if (t in(0,7) and rr.random()<.82) or (t in(1,2) and rr.random()<.55) else laje)[rr.integers(4)]; _c.fillPoly(A,[np.round(k*16).astype(np.int32)],tuple(float(q) for q in cc),shift=4)
    # c_telhado
    np.save(TMP+'c_albedo.npy',A.astype('f4')); print('mascaras ok')
