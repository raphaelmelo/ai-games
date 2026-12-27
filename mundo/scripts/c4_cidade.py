"""Cidade da Enseada condensada, na regra do dono (docs/ENSEADA.md):
areia > calcadao > ciclovia > pista > casas e pousadas > quarteiroes de casas ate o pe do morro; torres poucas, perto do Maluf e recuadas;
Peninsula com casas em ruas de nivel do lado da praia e no espigao. Tamanho natural; densidade guiada pelo Google Open Buildings."""
from pecas import *
from obra import patamar,fita,caminho
from orla import PERFIL,F as FX,EIXO_V
from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import unary_union
from shapely import affinity,prepare
from scipy.ndimage import gaussian_filter1d as g1, map_coordinates
from scipy.interpolate import PchipInterpolator as PC
rng=np.random.default_rng(20); N=GN
Q=np.load(TMP+'c_relevo.npz'); C=np.load(TMP+'c_costa.npz'); H=Q['H'].astype(np.float64); M=Q['M']; base=C['M']; morro=Q['morro']; dcal=Q['dcal']; scal=Q['scal']; dc_=Q['dc']; CAL=Q['CAL']; nt=Q['nt']; S=len(CAL)-1; blur=lambda a,s: cv2.GaussianBlur(np.asarray(a,np.float32),(0,0),s); ARE=Q['AREIA']; OUT=Q['OUTRA']; MAL=json.loads(str(Q['MAL']))
RP=np.load(TMP+'c_rampa.npz'); a_,b_,c_,d_=RP['win']; H[a_:b_,c_:d_]=RP['H']      # a rampa menor de c3b_rampa.py
X,Z=np.meshgrid((GX0+np.arange(N)).astype('f4'),(GZ0+np.arange(N)).astype('f4')); ij=lambda x,z:(int(np.clip(round(z-GZ0),0,N-1)),int(np.clip(round(x-GX0),0,N-1)))
CASA,SOB,POU,CON,TOR,HOT,COM,PEN=range(8); TIPOS=['casa','sobrado','pousada','condominio baixo','torre','hotel','galpao ou comercio','casa da Peninsula']
class Orla:
    def __init__(o,c,n,suav=70): o.c,o.n=c,n; o.s=np.arange(len(c))*1.0; o.m=np.c_[g1(n[:,0],suav,mode='nearest'),g1(n[:,1],suav,mode='nearest')]
    def xy(o,s,v):
        s=np.atleast_1d(np.asarray(s,float)); v=np.atleast_1d(np.asarray(v,float)); s0=np.clip(s,0,o.s[-1]); I=lambda a:np.c_[np.interp(s0,o.s,a[:,0]),np.interp(s0,o.s,a[:,1])]; cx,n,m=I(o.c),I(o.n),I(o.m); n/=np.hypot(*n.T)[:,None]; m/=np.hypot(*m.T)[:,None]; t=np.c_[-n[:,1],n[:,0]]; t=t*np.sign(t[:,1:].mean()+1e-9); return cx+n*np.minimum(v,28)[:,None]+m*np.maximum(v-28,0)[:,None]+t*(s-s0)[:,None]
partes=lambda g:[q for q in (g.geoms if hasattr(g,'geoms') else [g]) if not q.is_empty]
def poli(mask,simp=1.2,amin=500):
    m=(blur(mask.astype('f4'),1.2)>.5).astype('u1'); cs,hi=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); o=[]
    for i,c in enumerate(cs):
        if hi[0][i][3]>=0 or len(c)<20: continue
        p=Polygon(c[:,0,:]+np.array([GX0,GZ0])).buffer(0); k=hi[0][i][2]
        while k>=0:
            if len(cs[k])>=12: p=p.difference(Polygon(cs[k][:,0,:]+np.array([GX0,GZ0])).buffer(0))
            k=hi[0][k][0]
        if p.area>amin: o.append(p.simplify(simp))
    return unary_union(o)
def curva(ct,n,s): ct=np.array(ct,float); u=np.r_[0,np.cumsum(np.hypot(*np.diff(ct,axis=0).T))]; w=np.linspace(0,u[-1],n); p=np.c_[PC(u,ct[:,0])(w),PC(u,ct[:,1])(w)]; return np.c_[g1(p[:,0],s,mode='nearest'),g1(p[:,1],s,mode='nearest')]
E_=Orla(CAL,nt); LOTE=27.8                      # perfil: areia ate 0,3 | calcadao 5,7 | ciclovia 2,8 | meio-fio 1,2 | pista 14 | calcada 3,5 | lote
plan=(blur(morro,2)<2.2)&(M>15)&(base>0)&(H<13)
# ---- ruas da Enseada: paralelas e perpendiculares a praia, quadra curta como a de verdade
VV=[17,84,144,204,264,324,384,444,504,564,624]; SK=np.arange(30,S+70,72.); areaA=poli(plan&(dcal>25)&(scal>=0)&(dcal<640)&(dc_<700)&(Z<610)&~((X<-150)&(Z<-300)))
eixo=E_.xy(np.linspace(-6,S+44,260),np.full(260,17.)); fim_e=np.array([[-216.,506.],[-226.,528.]]); AVP=np.r_[eixo,fim_e]; AV=LineString(AVP); ruas=[]
for v in VV[1:]: ruas.append((LineString(E_.xy(np.linspace(-20,S+150,260),np.full(260,v))),11. if v==204 else 8.,1 if v==204 else 0))
for k,sk in enumerate(SK):
    ruas.append((LineString(E_.xy(np.full(70,sk),np.linspace(17,640,70))),8.,0))
    if sk>560: ruas.append((LineString(E_.xy(np.full(50,sk+36),np.linspace(264,640,50))),8.,0))
p0=E_.xy(500,204)[0]; diag=curva([p0,p0+[74,60],[455,285],[640,440],[850,640],[1070,840],[1330,1080]],160,5); DIAG=LineString(diag)      # avenida que sai em diagonal para nordeste
def grade(area,org,ang,du,dv,larg=8.,ext=1300):
    a=np.radians(ang); e1=np.array([np.cos(a),np.sin(a)]); e2=np.array([-e1[1],e1[0]]); o=[]
    for i in range(-18,19):
        for l in (LineString([org+e1*i*du-e2*ext,org+e1*i*du+e2*ext]),LineString([org+e2*i*dv-e1*ext,org+e2*i*dv+e1*ext])): o+=[(g,larg,0) for g in partes(l.intersection(area)) if g.length>40]
    return o
ruasA=[(g,w,t) for l,w,t in ruas for g in partes(l.intersection(areaA.buffer(2))) if g.length>36]
an=np.degrees(np.arctan2(*(diag[110]-diag[70])[::-1])); areaB=poli(plan&(X>60)&(Z>300)&(Z<1235)&(M>40)).difference(areaA.buffer(4)); ruasB=grade(areaB,diag[90],an,84,58); ruasD=[(g,16.,1) for g in partes(DIAG.intersection(areaA.union(areaB).buffer(8)))]
# Pitangueiras, na malha da praia dela
G=C['G']; o_=json.loads(str(C['outras']))['pitangueiras']; q=G[o_[0]:o_[1]]; q=np.c_[g1(q[:,0],30,mode='nearest'),g1(q[:,1],30,mode='nearest')]; t=np.gradient(q,axis=0); t/=np.hypot(*t.T)[:,None]; n=np.c_[t[:,1],-t[:,0]]; n*=np.sign(n[:,0].mean()); PT=Orla(q+n*46,n); sp=len(q)-1
areaC=poli(plan&(Z<-700)&(X<190)&(M>48)&(X>-620)); rc=[(LineString(PT.xy(np.linspace(60,sp+60,80),np.full(80,v))),16. if v==12 else 8.,2 if v==12 else 0) for v in (12,78,140,202,264,326)]+[(LineString(PT.xy(np.full(40,sk),np.linspace(12,400,40))),8.,0) for sk in np.arange(70,sp+60,70.)]
ruasC=[(g,w,t) for l,w,t in rc for g in partes(l.intersection(areaC.buffer(10))) if g.length>30]
# ligacao Enseada, Pitangueiras: passa entre o Maluf e o morro grande
lig=curva([E_.xy(-6,17)[0],[-14,-470],[-12,-520],[-30,-590],[-86,-660],[-130,-715],PT.xy(sp-26,12)[0]],110,4); LIG=LineString(lig)
areaN=poli(plan&(X>880)&(Z<330)&(Z>-1120)&(M>40)); ruasN=grade(areaN,np.array([1100.,-420.]),62,92,56)
obras=[]                                                                                   # tudo que mexe no terreno
hl=map_coordinates(blur(H,3),[lig[:,1]-GZ0,lig[:,0]-GX0],order=1); hl=np.minimum(g1(hl,7,mode='nearest'),26); fita(H,X,Z,lig,hl,5.5,.8,1.2,20.)
# ---- estrada do mirante do Maluf: sobe pelo lado da mata, em curvas, no maximo 17%
es=MAL['estacionamento']; a_=lig[52]; ok=((np.hypot(X+120,Z+590)<240)&(M>16)&(((Z+560)*.70-(X+130)*.71)<8)&(H<112))|(np.hypot(X-es['x'],Z-es['z'])<26)|(np.hypot(X-a_[0],Z-a_[1])<20); cam=caminho(H,X,Z,a_,(es['x'],es['z']),ok,.165,3); cs=curva(cam,max(len(cam)*2,40),3.2); hc=map_coordinates(blur(H,2.5),[cs[:,1]-GZ0,cs[:,0]-GX0],order=1); hc[0],hc[-1]=hl[52],es['altura']; hc=g1(np.maximum.accumulate(np.minimum(hc,es['altura'])),6,mode='nearest'); fita(H,X,Z,cs,hc,2.9,1.1,1.5,15.); ESTR=LineString(cs); L_=ESTR.length; print('estrada do mirante',round(L_),'m, sobe',round(hc[-1]-hc[0]),'m, rampa media %.0f%%'%(100*(hc[-1]-hc[0])/L_))
TODAS=ruasA+ruasB+ruasC+ruasN+ruasD+[(LIG,11.,1),(ESTR,5.6,0)]
# ---- deck novo em volta do pe do Maluf (entregue em dezembro de 2026): patamar rente ao costao, de Pitangueiras ao comeco do calcadao
from skimage.measure import find_contours as fc_
bs=blur(np.clip(base,-60,60),4.); j0_,j1_,k0_,k1_=-330-GX0,20-GX0,-850-GZ0,-380-GZ0; A_=PT.xy(sp-22,3.5)[0]; cc_=EIXO_V-(FX['calcadao'][0]+FX['calcadao'][1])/2; B_=E_.xy(2,cc_)[0]; best=None
for c in fc_(bs[k0_:k1_,j0_:j1_],11.5):
    p=c[:,::-1]+[j0_+GX0,k0_+GZ0]; da,db=np.hypot(*(p-A_).T),np.hypot(*(p-B_).T); ia,ib_=int(np.argmin(da)),int(np.argmin(db))
    if da[ia]<60 and db[ib_]<60: q=p[ia:ib_+1] if ia<ib_ else p[ib_:ia+1][::-1]; best=q if best is None or len(q)<len(best) else best
dk=curva(np.r_[[A_],best[14:-14:6],[E_.xy(-6,cc_)[0]],[B_]],max(int(len(best)/2.2),60),4.5); sd=np.r_[0,np.cumsum(np.hypot(*np.diff(dk,axis=0).T))]; hd=3.1+3.1*np.minimum(suave(0,46,sd),suave(0,46,sd[-1]-sd)); fita(H,X,Z,dk,hd-.35,2.8,1.5,2.6,9.); DECK=LineString(dk); print('deck do Maluf',round(sd[-1]),'m, cota',hd.min().round(1),'a',hd.max().round(1)); TODAS.append((DECK,5.0,3))
# ---- Peninsula: ruas em curva de nivel do lado da praia e no espigao
from skimage.measure import find_contours
hs=blur(H,5); ladoP=(X+454)*.80-(Z-292)*.60; xp,zp=-454,292; zonaP=(np.hypot((X-xp),(Z-zp))<190)&(M>14)&(X<-262); reg=zonaP&((ladoP>-6)|(hs>47))&((M>22)|(ladoP>20)); ruasP=[]
j0,j1,k0,k1=xp-200-GX0,xp+215-GX0,zp-200-GZ0,zp+230-GZ0
for niv in (13.,30.,47.):
    best=[]
    for c in find_contours(hs[k0:k1,j0:j1],niv):
        p=c[:,::-1]+[j0+GX0,k0+GZ0]; ii=(p[:,1]-GZ0).astype(int),(p[:,0]-GX0).astype(int); m=reg[ii]; e=np.flatnonzero(np.diff(np.r_[0,m.astype(int),0])); best+=[p[a:b] for a,b in zip(e[::2],e[1::2]) if b-a>45]
    for p in sorted(best,key=len,reverse=True)[:2]: ps=curva(p[::3],max(len(p)//3,20),4); ruasP.append([ps,np.full(len(ps),niv)])
top=curva([(-300,395),(-352,352),(-405,318),(-454,292),(-496,262)],60,4); ht=np.minimum(g1(map_coordinates(hs,[top[:,1]-GZ0,top[:,0]-GX0],order=1),5,mode='nearest'),63.5); ruasP.append([top,ht])
def liga(a,b,g=.17):
    ok=(zonaP|((np.hypot(X+250,Z-470)<95)&(M>10)))&(M>12); c=caminho(H,X,Z,a,b,ok,g,3); c=curva(c,max(len(c)*2,24),3.); h=g1(map_coordinates(hs,[c[:,1]-GZ0,c[:,0]-GX0],order=1),5,mode='nearest'); return [c,h]
ent=np.array([-233.,512.]); baixo_=min(ruasP,key=lambda r:abs(r[1].mean()-13))[0]; ponta_=baixo_[0] if np.hypot(*(baixo_[0]-ent))<np.hypot(*(baixo_[-1]-ent)) else baixo_[-1]; ruasP.append(liga(ent,ponta_)); ruasP[-1][1][-1]=13.
niv_=sorted([r for r in ruasP[:-1]],key=lambda r:r[1].mean())
for a,b in zip(niv_[:-1],niv_[1:]):
    d=np.hypot(a[0][:,None,0]-b[0][None,:,0],a[0][:,None,1]-b[0][None,:,1]); 
    if abs(a[1].mean()-b[1].mean())<6: continue
    ia=int(len(a[0])*rng.uniform(.3,.7)); ib_=int(np.argmin(np.abs(np.hypot(*(b[0]-a[0][ia]).T)-70))); l=liga(a[0][ia],b[0][ib_],.19); l[1][0],l[1][-1]=a[1][ia],b[1][ib_]; l[1]=g1(l[1],4,mode='nearest'); ruasP.append(l)
for p,h in ruasP: fita(H,X,Z,p,h,2.9,1.05,1.5,15.)
linP=[LineString(p) for p,h in ruasP]; TODAS+= [(l,6.,0) for l in linP]
# ---- faixas pavimentadas
buf=lambda l,w,**k:l.buffer(w,**k); asf=unary_union([buf(l,max(w-2.8,4.6)/2) for l,w,t in TODAS if t not in(2,3)]+[AV.buffer(7,cap_style='flat')]+[buf(l,5.2) for l,w,t in ruasC if t==2]); cal=unary_union([buf(l,w/2) for l,w,t in TODAS]+[AV.buffer(10.5,cap_style='flat')])
faixa=lambda a,b,s0=-4,s1=None:Polygon(np.r_[E_.xy(np.linspace(s0,S+30 if s1 is None else s1,420),np.full(420,a)),E_.xy(np.linspace(S+30 if s1 is None else s1,s0,420),np.full(420,b))]).buffer(0)
CALC,CICL=faixa(.3,6.0),faixa(6.0,8.8); cal=cal.union(CALC).union(CICL).union(faixa(8.8,10.0)); ROT=Point(*fim_e[-1]).buffer(11); asf=asf.union(ROT); cal=cal.union(ROT.buffer(3))
P=[]; JARD=[]; HOTEL=None; AQ=None
def ret(cx,cz,c,l,a): return affinity.rotate(box(cx-c/2,cz-l/2,cx+c/2,cz+l/2),a,origin=(cx,cz))
def quadras(area,rs,recuo=.4,amin=260): return [g for g in partes(area.difference(unary_union([l.buffer(w/2+recuo,cap_style='flat') for l,w,t in rs]))) if g.area>amin]
def eixo_quadra(g): r=np.array(g.minimum_rotated_rectangle.exterior.coords)[:4]; a,b=r[1]-r[0],r[2]-r[1]; e=a if np.hypot(*a)>=np.hypot(*b) else b; return np.degrees(np.arctan2(e[1],e[0]))
def lotear(g,ang,esc,regra,prof=26):
    """lotes de frente para a rua. regra(x,z,frente_da_quadra) -> tipo, frente do lote, comprimento, largura, altura"""
    h=affinity.rotate(g,-ang,origin=(0,0)); x0,y0,x1,y1=h.bounds; nf=max(1,int(round((y1-y0)/prof))); dy=(y1-y0)/nf; pr=g.buffer(-.2); prepare(pr); o=[]
    for f in range(nf):
        u=x0+rng.uniform(.3,1.5)
        while u<x1-5.5:
            yc=y0+(f+.5)*dy; c0=affinity.rotate(Point(u+6,yc),ang,origin=(0,0)); tp,fr,a_,b_,al=regra(c0.x,c0.y); fr=min(fr,x1-u)
            if fr<6.5: break
            b_=min(b_,dy-3.6); a_=min(a_,fr-(1.2 if tp in(CASA,SOB) else 3.)); rec=rng.uniform(2.6,4.6); yc2=yc if (tp==TOR or 0<f<nf-1) else (y0+rec+b_/2 if f==0 else y1-rec-b_/2)
            if a_<4.6 or b_<4.6: u+=fr; continue
            r=affinity.rotate(box(u+fr/2-a_/2,yc2-b_/2,u+fr/2+a_/2,yc2+b_/2),ang,origin=(0,0)); ok=pr.contains(r)
            if not ok:
                for k in (.86,.72,.6):
                    r2=affinity.scale(r,k,k)
                    if min(a_,b_)*k>=(10. if tp==TOR else 4.6) and pr.contains(r2): r=r2; a_*=k; b_*=k; ok=True; break
            if ok and rng.random()<esc: c=r.centroid; o.append([c.x,c.y,a_,b_,np.radians(ang),al,tp])
            u+=fr
    return o
U_=rng.uniform
casa=lambda:(CASA,U_(9.8,12.6),U_(8.4,11.4),U_(8.5,13.5),U_(3.5,4.9)); sobrado=lambda:(SOB,U_(9.2,12.2),U_(7.8,10.6),U_(9.5,14.5),U_(6.4,8.6)); pousada=lambda:(POU,U_(16,23),U_(13.5,20),U_(11,16),float(rng.choice([7.4,10.2,10.4,13.2]))); cond=lambda a=13.,b=25.:(CON,U_(20,27),U_(16.5,23.5),U_(12.5,16.5),U_(a,b)); torre=lambda:(TOR,U_(24,28),U_(16.5,22),U_(13,17),U_(37,55)); loja=lambda:(COM,U_(13,22),U_(12,20.5),U_(11,18),U_(4.6,8.2))
def sv_de(x,z): i,j=ij(x,z); return float(scal[i,j]),float(dcal[i,j])
fila_de=lambda v:1+int(np.searchsorted(VV[1:],v)); TRS=[]
def regraA(x,z):
    s,v=sv_de(x,z); f=fila_de(v); r=rng.random()
    if f==1 and v<56:                                   # primeira linha: casa, sobrado, pousada e um condominio baixo aqui e ali
        return pousada() if r<.36 else cond(13,24) if r<.50 else sobrado() if r<.78 else casa()
    pc=.12*float(suave(520,200,s))+.025
    if f<=5 and r>1-pc: return cond(13,21)
    if f in(3,4) and abs(v-204)<34 and r>.80: return loja()
    if f<=2 and r<.10: return pousada()
    return sobrado() if rng.random()<(.44 if f<=3 else .34) else casa()
hotel_s=int(np.argmin(np.abs(SK-500))); hs0,hs1=SK[hotel_s],SK[hotel_s]+72
for g in quadras(areaA.difference(LIG.buffer(6)),[(l,w,t) for l,w,t in ruasA]+[(AV,2*10.8,2),(DIAG,16.,1)]):
    if Point(g.centroid).distance(LineString(CAL))<LOTE-2: continue
    c=g.centroid; s,v=sv_de(c.x,c.y); f=fila_de(v); i=int(np.clip(s,0,S)); a0=np.degrees(np.arctan2(nt[i][1],nt[i][0]))+90
    if f==1 and hs0<s<hs1:                              # o hotel grande com piscina, no meio da praia
        k=E_.xy(s,66)[0]; k2=E_.xy(s-17,46)[0]; p_=E_.xy(s+9,43)[0]; HC_=next(q for q in np.arange(56,30,-1.) if g.buffer(-.8).contains(ret(*k,q,15.,a0))); P.append([*k,HC_,15.,np.radians(a0),16.8,HOT]); P.append([*k2,15.,20.,np.radians(a0),13.6,HOT]); HOTEL=dict(x=round(float(k[0]),2),z=round(float(k[1]),2),comprimento=float(HC_),largura=15,angulo=round(float(np.radians(a0)),4),altura=16.8,piscina=dict(x=round(float(p_[0]),2),z=round(float(p_[1]),2),comprimento=24,largura=11,angulo=round(float(np.radians(a0)),4))); continue
    if f==1 and 246<s<318 and AQ is None:               # Acqua Mundo na orla
        k=E_.xy(s,53)[0]; P.append([*k,46.,30.,np.radians(a0),11.,COM]); AQ=E_.xy(s,30)[0]; continue
    if f==1 and 384<s<462: JARD.insert(0,g); continue     # o unico quarteirao gramado da orla (satelite de 21/12/2026)
    if f==4 and 560<s<640: JARD.append(g); continue     # a praca do bairro
    P+=lotear(g,a0 if g.area>1500 and DIAG.distance(g)>10 else eixo_quadra(g),.97,regraA)
# torres: so nas duas pontas da praia (docs/ENSEADA.md, tres trechos). O centro fica baixo, com horizonte aberto
def acha_torre(s,v,al,U,lim=(-99,9999)):
    for r_ in range(0,26,3):
        for th in np.linspace(0,6.2,1 if r_==0 else 10):
            k=E_.xy(s+r_*np.cos(th),v+r_*np.sin(th))[0]; i=int(np.clip(s,0,S)); a0=np.degrees(np.arctan2(nt[i][1],nt[i][0]))+(90 if (int(al)%2) else 0); c_,l_=U(17,21.5),U(13,16); r=ret(*k,c_,l_,a0)
            if areaA.contains(r.buffer(1.5)) and not r.buffer(1.6).intersects(cal) and lim[0]<=sv_de(*k)[0]<=lim[1]: return k,c_,l_,a0,r
for q in ((50,122,41),(92,178,50),(128,120,44),(166,240,55),(204,126,47),(240,186,53),(276,240,42),(318,124,39),(338,182,46)): acha_torre(*q,U_)      # lista antiga: roda so para o sorteio seguir igual e o resto da cidade nao mudar de lugar
rt=np.random.default_rng(77); Ut=rt.uniform
def poe_torre(q,tipo=TOR,folga=3.):
    global P
    a=acha_torre(*q,Ut,(-20,184) if q[0]<400 else (808,1010))
    if a is None: print('sem lugar para a torre',q); return
    k,c_,l_,a0,r=a
    if any(np.hypot(k[0]-x,k[1]-z)<25 for x,z in TRS): print('torre colada',q); return
    P=[p for p in P if p[6]==HOT or not ret(p[0],p[1],p[2],p[3],np.degrees(p[4])).buffer(folga).intersects(r)]; P.append([*k,c_,l_,np.radians(a0),float(q[2]),tipo]); TRS.append(tuple(k))
for q in ((20,100,46),(46,152,55),(72,96,41),(92,206,58),(112,140,49),(128,92,36),(142,252,53),(160,178,46),(172,112,38),(58,246,50),(172,214,42)): poe_torre(q)                # Canto do Maluf: alto perto do morro
for q in ((862,186,34),(888,126,41),(916,186,37),(936,104,32),(956,150,46),(976,96,39),(992,150,43)): poe_torre(q)      # Canto do Tortuga: medio e alto junto ao pescoco da Peninsula
def regraB(x,z):
    d=DIAG.distance(Point(x,z)); r=rng.random()
    if d<44 and r<.34: return loja() if r<.24 else cond(10,16)
    return sobrado() if rng.random()<.30 else casa()
def regraPesc(x,z):                                     # entre o fim da praia e a Peninsula: bairro de verdade
    r=rng.random(); return cond(12,22) if r<.20 else pousada() if r<.38 else sobrado() if r<.72 else casa()
for g in quadras(areaB,ruasB+ruasD+ruasA):
    c=g.centroid; d=np.hypot(c.x-300,c.y-420); P+=lotear(g,eixo_quadra(g),float(.10+.74*suave(560,300,d)),regraB)
RE=np.load(TMP+'gob_reais.npy'); m=(RE[:,1]<-3230)&(RE[:,0]<420)&(RE[:,5]>30)&(RE[:,2]>13); PITT=np.c_[dir_('WP',RE[m,0],RE[m,1])]; TPT=[]
def regraC(x,z):
    s=np.hypot(PITT[:,0]-x,PITT[:,1]-z).min(); r=rng.random()
    if r<.55*float(suave(40,12,s)) and len(TPT)<16 and all((x-a)**2+(z-b)**2>40**2 for a,b in TPT): TPT.append((x,z)); return TOR,U_(24,28),U_(16,22),U_(13,17),U_(38,62)
    return cond(12,24) if r<.72 else sobrado()
for g in quadras(areaC.difference(LIG.buffer(6)),ruasC): P+=lotear(g,eixo_quadra(g),.95,regraC)
for g in quadras(areaN,ruasN): P+=lotear(g,eixo_quadra(g),.10,lambda x,z:sobrado() if rng.random()<.25 else casa())
# ---- bairro do canto da Peninsula: entre a orla, o morro leste e o pescoco
areaK=poli((base>0)&(M>13)&(H<17)&(X>-262)&(X<70)&(Z>470)&(Z<690)&(blur(morro,2)<9)).difference(areaA.buffer(3)); ruasK=grade(areaK,np.array([-150.,560.]),float(np.degrees(np.arctan2(nt[-1][1],nt[-1][0]))),62,54,7.); TODAS+=ruasK; asf=asf.union(unary_union([l.buffer(2.4) for l,w,t in ruasK])); cal=cal.union(unary_union([l.buffer(w/2) for l,w,t in ruasK])); 
for g in quadras(areaK,ruasK+[(LineString(p),6.,0) for p,h in ruasP]+[(AV,21.6,2)]+[(l,w,t) for l,w,t in ruasA]): P+=lotear(g,eixo_quadra(g),.95,regraPesc,25)
# ---- predios em volta do pe do Maluf: posicao e forma de verdade, na escala da peca
m=(RE[:,0]>-610)&(RE[:,0]<-215)&(RE[:,1]>-3260)&(RE[:,1]<-2850)&(RE[:,5]>7)&(RE[:,2]>9); mx,mz=dir_('MA',RE[m,0],RE[m,1]); PATM=[]
for a,b,r in sorted(zip(mx,mz,RE[m]),key=lambda t:-t[2][5]):
    c_,l_=max(r[2]*.92,11.),max(r[3]*.92,9.); hh_=float(np.clip(r[5]*.55,8,31)); i,j=ij(a,b); 
    if M[i,j]<11 or H[i,j]>46 or np.hypot(a+114,b+520)<62 or LIG.distance(Point(a,b))<11 or DECK.distance(Point(a,b))<max(c_,l_)/2+4.5 or any((a-q[1])**2+(b-q[2])**2<21**2 for q in PATM): continue
    PATM.append((ret(a,b,c_,l_,np.degrees(r[4])),a,b,c_,l_,r[4],hh_)); P.append([a,b,c_,l_,r[4],hh_,TOR if hh_>28 and sum(p[6]==TOR for p in P[-60:])<4 else CON])
    if len(PATM)>=26: break
# ---- casas da Peninsula dos dois lados de cada rua, cada uma no seu patamar
CP=[]; PATP=[]; fai=[l.buffer(3.4) for l in linP]; faiU=unary_union(fai+[AV.buffer(12)]); prepare(faiU)
def tenta(x,z,ang,c,l,h0,tp,al):
    r=ret(x,z,c,l,np.degrees(ang)); i,j=ij(x,z)
    if M[i,j]<9 or faiU.intersects(r) or any(r.buffer(2.6).intersects(q) for q in CP): return False
    pts=np.array(r.exterior.coords); 
    if min(M[ij(*p)] for p in pts)<7: return False
    hn=np.median([H[ij(*p)] for p in pts]); 
    if abs(hn-h0)>7.5: return False
    CP.append(r); PATP.append((x,z,c,l,ang,h0)); P.append([x,z,c,l,ang,al,tp]); return True
for (p,h),l in zip(ruasP,linP):
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; t=np.gradient(p,axis=0); t/=np.maximum(np.hypot(*t.T),1e-6)[:,None]
    for lado in (1,-1):
        u=U_(3,9)
        while u<s[-1]-5:
            i=int(np.searchsorted(s,u)); i=min(i,len(p)-1); c,l_=U_(11,16.5),U_(8.5,11.5); n_=np.array([-t[i,1],t[i,0]])*lado; k=p[i]+n_*(3.4+U_(1.2,2.6)+l_/2); hn=H[ij(*k)]; h0=float(np.clip(hn,h[i]-3.4,h[i]+3.4)); 
            if tenta(k[0],k[1],float(np.arctan2(t[i,1],t[i,0])),c,l_,h0,PEN,U_(5.6,8.8)): u+=c+U_(4.5,9.)
            else: u+=4.
nP=len(CP)
# condominios baixos no pescoco
for tent in range(700):
    x_,z_=U_(-345,-150),U_(478,665); i,j=ij(x_,z_); 
    if not(9<M[i,j]<46) or not(2.5<H[i,j]<24) or len(CP)-nP>=9: continue
    g_=np.array([hs[i,min(j+4,N-1)]-hs[i,j-4],hs[min(i+4,N-1),j]-hs[i-4,j]]); an__=float(np.arctan2(g_[1],g_[0])+np.pi/2); tenta(x_,z_,an__,U_(20,27),U_(12.5,15),float(hs[i,j]),CON,U_(13,23))
# ---- altura por trecho. Primeira linha: Maluf e Tortuga com predio de 5 a 9 andares no meio das casas; centro com 1 a 3 andares
for p in P:
    if p[1]<-470 or p[6] in(TOR,PEN): continue
    s_,v_=sv_de(p[0],p[1]); prim_=v_<58; pt_=0<=s_<186 or s_>806
    if not(0<=s_<=S) or v_>420: continue
    if not pt_:
        teto_=10.4 if prim_ else 12.6 if v_<150 else 16.
        if p[6]==HOT: p[5]=10.4 if p[5]>15 else 7.2
        elif p[5]>teto_: p[5]=float(rt.choice([7.4,10.2,10.4])) if prim_ else float(Ut(9.4,teto_)); p[6]=POU if prim_ else p[6]
    elif prim_ and p[6] in(POU,CON) and rt.random()<.80: p[5]=float(Ut(17,27)) if s_<186 else float(Ut(15,24)); p[6]=CON
    elif v_<260 and p[6]==CON: p[5]=float(Ut(16,29))
# pescoco da Peninsula: o conjunto de predios que o satelite mostra ali
for x_,z_,al in ((-130,654,44),(-83,633,37),(-205,626,33),(-62,672,30),(-6,607,38)):
    ang_=float(np.arctan2(nt[-1][1],nt[-1][0])+(np.pi/2 if al%2 else 0)); melhor=None
    for r_ in range(0,24,3):
        for th in np.linspace(0,6.2,1 if r_==0 else 12):
            k=(x_+r_*np.cos(th),z_+r_*np.sin(th)); r=ret(*k,20.,13.,np.degrees(ang_))
            if melhor is None and areaK.contains(r.buffer(1.)) and not r.buffer(2.).intersects(cal) and not faiU.intersects(r) and all(np.hypot(k[0]-a,k[1]-b)>26 for a,b in TRS): melhor=(k,r)
    if melhor: k,r=melhor; P=[p for p in P if not ret(p[0],p[1],p[2],p[3],np.degrees(p[4])).buffer(2.6).intersects(r)]; P.append([*k,20.,13.,ang_,float(al),TOR]); TRS.append(tuple(k))
    else: print('pescoco: sem lugar',x_,z_)
fita(H,X,Z,dk,hd-.35,2.8,1.5,2.6,7.)
for x_,z_,c,l_,a,h0 in PATP: patamar(H,X,Z,x_,z_,c,l_,a,h0,1.15,1.6,1.4)
for r,a,b,c_,l_,an_,h_ in PATM: patamar(H,X,Z,a,b,c_,l_,an_,float(np.median([H[ij(*p)] for p in np.array(r.exterior.coords)])),1.1,1.5,1.5)
for p,h in ruasP: fita(H,X,Z,p,h,2.9,1.05,1.5,8.)
fita(H,X,Z,cs,hc,2.9,1.1,1.5,8.); fita(H,X,Z,dk,hd-.35,2.9,1.5,3.4,16.)      # o deck por ultimo: o patamar dos predios do pe do morro enterrava 170 m dele
def raster(geoms,val=255):
    m=np.zeros((N*2,N*2),'u1'); f=lambda a:np.round((np.array(a.coords)-[GX0-.25,GZ0-.25])*32).astype(np.int32)
    for g in geoms:
        for q in partes(g):
            if q.geom_type!='Polygon': continue
            cv2.fillPoly(m,[f(q.exterior)],val,shift=4)
            for a in q.interiors: cv2.fillPoly(m,[f(a)],0,shift=4)
    return m.reshape(N,2,N,2).mean((1,3)).astype('f4')
lig2=curva([E_.xy(0,EIXO_V-(FX['pista'][0]+FX['pista'][1])/2)[0],[-13,-470],[-12,-520],[-30,-590],[-86,-660],[-130,-715],PT.xy(sp-26,12)[0]],110,4); a_=suave(2,48,np.r_[0,np.cumsum(np.hypot(*np.diff(lig2,axis=0).T))]); fita(H,X,Z,lig2[:22],(3.15*(1-a_)+hl*a_)[:22],5.5,.8,1.2,7.); LIG2=LineString(lig2); TODAS[[k for k,q in enumerate(TODAS) if q[0] is LIG][0]]=(LIG2,11.,1)
asf2=unary_union([buf(l,max(w-2.8,4.6)/2) for l,w,t in TODAS if t not in(2,3)]+[buf(l,5.2) for l,w,t in ruasC if t==2]+[ROT]); cal2=unary_union([buf(l,w/2) for l,w,t in TODAS]+[ROT.buffer(3)])
R_as,R_ca=raster([asf2]),raster([cal2]); CALU=cal.buffer(.0); prepare(CALU); ok=[]; ocup=np.zeros((N,N),'u1'); caiu={}
pri={HOT:0,TOR:1,PEN:2,CON:3,POU:4,COM:5,SOB:6,CASA:7}; P.sort(key=lambda p:(pri[p[6]],-p[5])); na_enc={(round(p[1],2)) for p in PATM}|{round(p[0],2) for p in PATP}
for p in P:
    r=ret(p[0],p[1],p[2],p[3],np.degrees(p[4])); pts=np.array(r.exterior.coords); ii=np.clip(np.round(pts[:,1]-GZ0).astype(int),0,N-1); jj=np.clip(np.round(pts[:,0]-GX0).astype(int),0,N-1); enc=round(p[0],2) in na_enc; mot=None
    if (M[ii,jj]<5).any(): mot='agua'
    elif ARE[ii,jj].any() or OUT[ii,jj].any(): mot='areia'
    elif CALU.intersects(r): mot='rua'
    elif abs(p[0]-100)>1185 or abs(p[1]-50)>1185: mot='borda'
    elif not enc and (morro[ii,jj]>7).any(): mot='encosta'
    if mot:
        caiu[mot]=caiu.get(mot,0)+1
        if p[6] in(HOT,TOR): print('caiu',TIPOS[p[6]],mot,np.round(p,1))
        continue
    q0=np.floor(pts.min(0)-[GX0,GZ0]).astype(int)-2; q1=np.ceil(pts.max(0)-[GX0,GZ0]).astype(int)+3; loc=np.zeros((q1[1]-q0[1],q1[0]-q0[0]),'u1'); cv2.fillPoly(loc,[np.round((pts[:4]-[GX0,GZ0]-q0)*16).astype(np.int32)],1,shift=4); w=ocup[q0[1]:q1[1],q0[0]:q1[0]]
    if (w&loc).sum()>.05*loc.sum():
        caiu['sobreposto']=caiu.get('sobreposto',0)+1
        if p[6] in(HOT,TOR): print('sobreposto',TIPOS[p[6]],np.round(p,1))
        continue
    w|=loc; ok.append(p)
# ---- miolo de quarteirao: nenhum vazio maior que um quintal. Acha o maior circulo livre, poe uma casa do tamanho dele, repete
qi=raster([areaA,areaK])>200; jd=raster(JARD); livre_=(qi&(ocup==0)&(R_ca<20)&(jd<20)&(morro<2.5)&(M>16)&(dcal>31)&(dcal<560)&~ARE&~OUT)
livre_&=~(raster([faixa(-1,29)])>20); DT=cv2.distanceTransform(livre_.astype('u1'),cv2.DIST_L2,5); novas=0; mv=E_.m; soma0=len(ok)
while novas<620:
    i,j=np.unravel_index(int(np.argmax(DT)),DT.shape); r_=float(DT[i,j])
    if r_<6.6: break
    x_,z_=GX0+j,GZ0+i; s_,v_=sv_de(x_,z_); mm=mv[int(np.clip(s_,0,S))]; ang_=np.arctan2(mm[1],mm[0])+(np.pi/2 if rt.random()<.72 else 0); d_=min(r_-Ut(1.5,2.2),7.9); as_=Ut(1.08,1.38); l_=2*d_/np.hypot(1,as_); c_=l_*as_; q_=rt.random()
    tp=SOB if q_<.40 else COM if q_<.45 and 150<v_<330 else CASA; al=Ut(6.2,8.6) if tp==SOB else Ut(4.6,7.) if tp==COM else Ut(3.3,4.8); ok.append([x_+Ut(-.4,.4),z_+Ut(-.4,.4),c_,l_,ang_,al,tp]); novas+=1
    a_=np.array(ret(x_,z_,c_,l_,np.degrees(ang_)).exterior.coords)[:4]; w=np.s_[max(i-44,0):i+45,max(j-44,0):j+45]; m_=np.zeros((w[0].stop-w[0].start,w[1].stop-w[1].start),'u1'); cv2.fillPoly(m_,[np.round((a_-[GX0+w[1].start,GZ0+w[0].start])*16).astype(np.int32)],1,shift=4); livre_[w]&=(m_==0); ocup[w]|=m_
    g=np.s_[max(i-88,0):i+89,max(j-88,0):j+89]; e=cv2.distanceTransform(livre_[g].astype('u1'),cv2.DIST_L2,5); k=np.s_[i-44-g[0].start:i+45-g[0].start,j-44-g[1].start:j+45-g[1].start]; DT[i-44:i+45,j-44:j+45]=np.minimum(DT[i-44:i+45,j-44:j+45],e[k])
print('miolo de quarteirao: mais',novas,'casas; maior vazio que sobrou',round(float(DT.max()),1),'m de raio')
P=np.array(ok,'<f4'); tr=P[:,2]<P[:,3]; P[tr]=P[tr][:,[0,1,3,2,4,5,6]]; P[tr,4]+=np.pi/2; P[:,4]=np.mod(P[:,4],np.pi); P=P[np.argsort(-P[:,5],kind='stable')]
# casa no pe do morro: calca o terreno sob ela
for p in P:
    a=np.array(ret(p[0],p[1],p[2],p[3],np.degrees(p[4])).exterior.coords)[:4]; h=[H[ij(*k)] for k in a]
    if max(h)-min(h)>.6 and round(float(p[0]),2) not in na_enc: patamar(H,X,Z,p[0],p[1],p[2],p[3],float(p[4]),float(np.median(h)),.9,1.2,.8)
H=np.where(M>0,np.maximum(H,.03),np.minimum(H,-.03)).astype('f4'); P.tofile(SAIDA+'predios.bin.tmp'); os.replace(SAIDA+'predios.bin.tmp',SAIDA+'predios.bin'); H.tofile(TMP+'c_altura_c4.f32')      # c4b_orla.py acerta a orla e grava altura.f32
urbano=raster([areaA,areaC,areaK]+[g.buffer(8) for g in quadras(areaB,ruasB+ruasD)]+[g.buffer(8) for g in quadras(areaN,ruasN)]); casasP=raster([q.buffer(5.5) for q in CP]+[p[0].buffer(5) for p in PATM]); jard=raster(JARD)
CALCADA=116.; rua=np.maximum(np.where(R_ca>0,R_ca*CALCADA/255,0),R_as)
np.savez_compressed(TMP+'c_cidade.npz',rua=rua,urbano=np.maximum(blur(urbano,.8),0),jardim=jard,casas=casasP)
alt=np.zeros((N,N),'f4'); cant=lambda p:np.round((np.array(ret(p[0],p[1],p[2],p[3],np.degrees(p[4])).exterior.coords)[:4]-[GX0,GZ0])*16).astype(np.int32)
for p in P[::-1]: cv2.fillPoly(alt,[cant(p)],float(H[ij(p[0],p[1])]+p[5]),shift=4)
np.save(TMP+'c_predios_alt.npy',alt); ct=np.bincount(P[:,6].astype(int),minlength=8); to=P[P[:,6]==TOR]; te=to[(to[:,1]>-700)]; prim=[p for p in P if 27<sv_de(p[0],p[1])[1]<58 and 5<sv_de(p[0],p[1])[0]<S and p[1]>-470 and np.hypot(p[0],p[1])<620]; dv=float(np.median([p[3] for p in P]))
grava_json('predios.json',dict(formato='Float32 x 7: x, z, comprimento, largura, angulo, altura, tipo',campos=['x','z','comprimento','largura','angulo','altura','tipo'],angulo='radianos do eixo do comprimento, a partir de +x em direcao a +z',base='chao no centro do predio: use terreno.altura(x,z)',tipos=TIPOS,total=len(P),por_tipo={t:int(c) for t,c in zip(TIPOS,ct)},primeira_linha=dict(total=len(prim),altura_mediana=round(float(np.median([p[5] for p in prim])),1),altura_maxima=round(float(max(p[5] for p in prim)),1)),torres_enseada=len(te),torres_pitangueiras=len(to)-len(te),trechos={n:(lambda q:dict(construcoes=len(q),primeira_linha=sum(1 for p in q if 27<sv_de(p[0],p[1])[1]<58),primeira_linha_altura_maxima=round(float(max([p[5] for p in q if 27<sv_de(p[0],p[1])[1]<58] or [0])),1),torres=sum(1 for p in q if p[6]==TOR),altura_maxima=round(float(max(p[5] for p in q)),1)))([p for p in P if a<=sv_de(p[0],p[1])[0]<b and sv_de(p[0],p[1])[1]<330 and p[1]>-470 and p[0]>-330]) for n,a,b in (('Canto do Maluf',0,186),('Centro',186,806),('Canto do Tortuga',806,1001))},faixas_de_altura={k:int(((P[:,5]>=a)&(P[:,5]<b)).sum()) for k,a,b in (('ate 5 m',0,5),('5 a 9 m',5,9),('9 a 15 m',9,15),('15 a 30 m',15,30),('30 m ou mais',30,999))},hotel=HOTEL,fonte='tamanhos, alturas e densidade guiados pelo Google Open Buildings v3 e 2.5D (2023); posicoes sobre malha propria'))
# eixo da avenida na ordem Maluf -> Peninsula, passo de ate 5 m
sa=np.r_[0,np.cumsum(np.hypot(*np.diff(AVP,axis=0).T))]; ua=np.linspace(0,sa[-1],int(sa[-1]/4.5)+1); av=np.c_[np.interp(ua,sa,AVP[:,0]),np.interp(ua,sa,AVP[:,1])]; r2=lambda p:[[round(float(a),2),round(float(b),2)] for a,b in p]
RU=[[r2(np.array(l.coords)),float(w),int(t)] for l,w,t in TODAS]
grava_json('ruas.json',dict(av=r2(av),perfil=PERFIL,nota='metros a partir do eixo de referencia (av), positivo para o lado do mar. A pista de duas faixas tem o meio em -4,3; lote comeca em -10,8',ruas=RU,tipos_de_rua=['rua','avenida','orla','deck do Maluf'],estrada_do_mirante=dict(eixo=r2(cs),largura=5.8,altura=[round(float(v),2) for v in hc]),ruas_da_peninsula=[dict(eixo=r2(p),altura=[round(float(v),2) for v in h],largura=5.8) for p,h in ruasP]))
json.dump(dict(av=r2(av),aq=[float(v) for v in AQ],hotel=HOTEL,deck=[[round(float(a),2),round(float(b),2),round(float(c),2)] for (a,b),c in zip(dk,hd)],ruas=RU,lig=r2(lig)),open(TMP+'c_cidade.json','w'))
print('predios',len(P),'descartados',caiu,'\n',{t:int(c) for t,c in zip(TIPOS,ct)},'\ntorres Enseada',len(te),'Pitangueiras',len(to)-len(te),'| primeira linha',len(prim),'mediana %.1f m, max %.1f m'%(np.median([p[5] for p in prim]),max(p[5] for p in prim)),'| Peninsula',nP,'casas e',len(CP)-nP,'condominios')
from PIL import Image
im=np.ones((N,N,3),'f4')*np.array([.42,.50,.30]); im[M<=0]=(.2,.45,.52); im=np.where(ARE[...,None],np.array([.93,.86,.68]),im); im=np.where((morro>3)[...,None],np.array([.2,.33,.17]),im); R_=rua[...,None]/255; im=np.where(R_>.6,np.array([.36,.36,.38]),np.where(R_>.25,np.array([.78,.75,.70]),im)); im=np.ascontiguousarray(im.astype('f4'))
cor=[(.80,.45,.33),(.93,.86,.78),(.95,.72,.35),(.85,.90,.95),(1.,1.,1.),(1.,.95,.6),(.55,.65,.85),(.90,.55,.42)]
for p in P: cv2.fillPoly(im,[cant(p)],cor[int(p[6])],shift=4)
Image.fromarray(u8(np.clip(im,0,1)).transpose(1,0,2)[::-1]).save('/tmp/claude-0/s/182227891979/scratchpad/cid_full.png'); Image.fromarray(u8(np.clip(im,0,1)).transpose(1,0,2)[::-1]).resize((1600,1600),Image.LANCZOS).save('/tmp/claude-0/s/182227891979/scratchpad/cid.png')
