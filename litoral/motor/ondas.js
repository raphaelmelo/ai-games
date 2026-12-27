// As ondas que chegam na praia. A mesma conta serve ao mar (crista, espuma) e a areia (lambida, molhado), por isso a agua sobe e desce junto dos dois lados da linha.
// No vertice (three define `attribute` so ali) a parte pintada fica de fora: quem boia nas ondas nao precisa carregar a folha de espuma.
import { tufoGLSL } from './ruido.js';
export const ondasGLSL = `
  #ifndef ONDAS
  #define ONDAS
  ${tufoGLSL}
  // Fase: cada numero inteiro e uma onda. Longe da praia elas ficam largas e rapidas; perto, apertam e desaceleram, como no raso de verdade.
  float ondaFase(vec2 p, float D){ return 6.25*log(1.+.01*max(D,0.))+uTime/8.2+(vale(p/240.)-.5)*2.1+(vale(p/71.+7.)-.5)*.85+(vale(p/19.+3.)-.5)*.20; }
  float ondaVao(float D){ return 16.+.16*D; } // metros de uma crista a outra
  float ondaForca(vec2 p, float i){ return clamp(smoothstep(.36,.70,vale(p/140.+vec2(i*17.13,i*9.71))*.58+vale(p/49.+vec2(i*5.7,i*3.1))*.42)*1.05+dado1(ivec2(int(i),77))*.30-.17,0.,1.); } // cada onda e forte em uns trechos e fraca em outros
  float ondaQuebra(vec2 p, float i, float f){ return mix(8.,100.,f*f)*(.70+.60*vale(p/38.+i*5.3)); } // a quantos metros da areia a onda i quebra neste trecho
  struct Onda { float h,d,v,rolo,alt,da,renda,pe; }; // h altura, d inclinacao para o largo, v crista em pe e lisa; rolo espuma grossa (0 a 1), alt e da: altura e inclinacao do rolo; renda: quanto da agua a espuma rala cobre; pe: sombra no pe do rolo
  float perfil(float u){ return 1.9*pow(max(u,0.),.42)*pow(max(1.-u,0.),1.25); } // frente em parede, costas compridas
  Onda onda(vec2 p, float D, bool pinta){
    Onda o=Onda(0.,0.,0.,0.,0.,0.,0.,0.); if(D<-1.||D>330.) return o; float fz=ondaFase(p,D), i=floor(fz), q=fz-i, f=ondaForca(p,i), vao=ondaVao(D);
    float idade=ondaQuebra(p,i,f)-D, quebrou=smoothstep(-2.,6.,idade), em_pe=smoothstep(-70.,-2.,idade), qc=mix(.36,.12,em_pe);
    float H=(.18+1.02*exp(-pow((D-50.)/58.,2.)))*(.26+1.0*f)*smoothstep(-1.,16.,D)*smoothstep(330.,190.,D)*mix(1.,.52,smoothstep(0.,60.,idade)*quebrou);
    float a=q/qc, b=(q-qc)/(1.-qc), P=q<qc?a*a*(3.-2.*a):pow(1.-b,2.3), dP=q<qc?6.*a*(1.-a)/qc:-2.3*pow(1.-b,1.3)/(1.-qc);
    o.h=H*(P-.28); o.d=H*dP/vao; o.v=em_pe*smoothstep(.40,1.,P)*(1.-quebrou)*f; // v: so o labio da onda, nao as costas inteiras
  #ifndef attribute
    if(!pinta||D>150.) return o;
    // o rolo nasce num ponto da crista e se abre para os lados; a frente avanca em lobos, grossa aqui e fina ali, porque a espuma cai em tufos
    vec4 e=textureLod(uEspuma,p/29.+vec2(i*.37,i*.61),1.), g=textureLod(uEspuma,p/8.3+vec2(i*.19,-i*.43),.5); float gr=vale(p/11.+i*3.7), siz=smoothstep(0.,13.,idade)*mix(.26,1.,smoothstep(1.,40.,D))*(.55+.55*f)*mix(.50,1.25,gr), lobo=((e.a-.70)*3.9+(g.a-.70)*1.4)*(.35+.65*siz);
    float x=(q-qc)*vao+lobo, frente=.25+1.15*siz, tras=.7+3.5*siz, L=frente+tras, u=(x+frente)/L; // x: metros atras da crista
    o.rolo=quebrou*smoothstep(0.,.07,u)*smoothstep(1.05,.40,u); o.alt=perfil(u)*siz*.95*quebrou; o.da=siz*.95*quebrou*(perfil(u+.03)-perfil(u-.03))/(.06*L);
    // renda que cada onda deixa atras: cobre tudo, abre furo, vira teia e some; a onda seguinte encontra o resto das duas anteriores
    float faixa=vale(p/vec2(8.5,27.)+uTime*.01), clareira=smoothstep(.26,.66,faixa*.62+vale(p/13.+31.)*.38); // a espuma velha sobra em faixas ao longo da crista, com clareiras
    for(int k=0;k<3;k++){ float j=i-float(k), at=x+float(k)*vao; if(at<-frente||at>95.) continue; float fk=k==0?f:ondaForca(p,j), id=ondaQuebra(p,j,fk)-D+(vale(p/7.3+j)-.5)*18.; if(id<-2.) continue;
      float sz=smoothstep(0.,13.,id)*mix(.26,1.,smoothstep(1.,40.,D))*(.55+.55*fk), y=max(at-tras*.30,0.), some=4.+9.*sz, nova=exp(-y/some); o.renda=max(o.renda,smoothstep(-2.,14.,id)*(.80*nova+.40*exp(-y/(some*3.6))*(1.-nova))*mix(clareira,1.,nova*nova)*(.60+.42*sz)*smoothstep(2.95,1.9,at/vao)); }
    o.pe=quebrou*siz*smoothstep(-frente-1.9,-frente+.05,x)*(1.-smoothstep(0.,.10,u));
    o.renda=max(o.renda,(1.-quebrou)*.5*smoothstep(-12.,0.,idade)*smoothstep(1.3,.1,abs(x+.2))); // a crista comeca a esfarelar antes de quebrar
  #endif
    return o;
  }
  float arco(vec2 p, float n){ vec2 i=floor(p); float b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 k=ivec2(i)+ivec2(x,y); vec4 h=dado4(k+ivec2(int(n)*31,int(n)*17)); float d=length(vec2(k)+.15+.7*h.xy-p)/(.62+.55*h.z); b=min(b,d); } return sqrt(max(1.-b*b,0.)); }
  // A lambida: s metros acima da linha d'agua (negativo no mar), o o ponto da linha mais perto. f lamina de agua, e quanto a espuma cobre, m molhado (1 espelha, 0 seco), x fio de espuma que a onda anterior largou na areia
  void lambida(vec2 p, vec2 o, float s, out float f, out float e, out float m, out float x){
    f=e=m=x=0.; if(s>30.) return; float fz=ondaFase(o,0.), i=floor(fz), q=fz-i, R=-9., X=-9., sobe=0., idade=1., fio=(vale(p/1.7)-.5)*.5+(vale(p/5.+9.)-.5)*1.3;
    for(int k=0;k<4;k++){ float j=i-float(k), u=(q+float(k)-.12)/1.12, a=(2.6+10.5*ondaForca(o,j)+2.2*dado1(ivec2(int(j),5)))*(.30+.85*arco(o/27.+j*7.31,j))+fio, y=u<0.?-1.:u<.30?sin(u*5.236):cos((min(u,1.)-.30)*2.244);
      float top=u<.30?a*max(y,0.):a, seca=float(k)+q; X=max(X,top-seca*.9); if(u>.36&&s>R) x=max(x,smoothstep(.42,.0,abs(s-a+.1))*exp(-(u-.36)*1.7)); if(u<=1.&&a*y>R){ R=a*y; idade=max(u,0.); sobe=u<.34?1.:exp(-(u-.34)*3.4); } }
    float c=R-s, larga=.25+1.5*pow(vale(p/3.7+i*2.3),2.); f=smoothstep(-.02,1.1,c); // c: metros para dentro da agua a partir da ponta
    e=smoothstep(-.05,.10,c)*max(smoothstep(larga*2.,larga*.4,c)*(.30+.75*sobe),(.30+.62*sobe)*exp(-max(c,0.)*mix(.10,.19,smoothstep(.0,.5,idade)))); // ponta grossa que afina, e atras a renda que escorre de volta
    m=max(f,smoothstep(3.4,-1.5,s-X)); m=max(m,.50*smoothstep(24.,5.,s+fio*2.));
  }
  #ifndef attribute
  // Quanto do pixel a espuma tapa, para uma cobertura pedida es (0 a 1). pf: tamanho do pixel na agua, em metros. Duas escalas trocadas por mancha escondem o ladrilho de quem olha de cima.
  // De longe o mipmap apaga o contraste da folha: o corte abre na mesma medida e a renda vira meio-tom, em vez de sumir ou quebrar em lascas.
  float renda(vec2 p, float es, float pf){ if(es<.01) return 0.; vec2 q=vec2(p.x*.76-uTime*.05,p.y); float l=max(log2(pf*39.4),0.), fw=.08+.92*smoothstep(1.8,9.4,l), rd=texture(uEspuma,q/13.).r;
  #if NIVEL>1
    float m=smoothstep(.45,.55,textureLod(uRuido,p/190.,2.).r); if(m>0.){ const mat2 G=mat2(.62,.785,-.785,.62); rd=mix(rd,textureLod(uEspuma,G*q/19.1+.31,max(l-.55,0.)).r,m); }
  #endif
    return mix(clamp((es-(1.-rd))/fw+.5,0.,1.),es*es*1.1,.80*smoothstep(3.6,6.6,l))*smoothstep(.02,.20,es); }
  // Espuma acesa pelo sol de raspao: tufos em duas escalas dao o volume. g0 inclinacao da agua e do rolo; grosso 0 renda chata, 1 rolo alto
  vec3 corEspuma(vec3 P, vec2 g0, float grosso, float sol, float ab, float pix){ const mat2 M=mat2(.8,.6,-.6,.8); vec4 a=texture(uEspuma,P.xz/10.), e=texture(uEspuma,(P.xz*M)/27.); float A=mix(.10,.40,grosso)*smoothstep(4.,.8,pix), oa=a.a*.82; vec2 g=g0+tufo(a,10.)*A+(M*tufo(e,27.))*(grosso*1.55*smoothstep(9.,2.,pix)), gx=dFdx(P.xz), gy=dFdy(P.xz);
  #if NIVEL>1
    if(pix<1.2){ vec4 b=textureGrad(uEspuma,M*P.xz/3.3,M*gx/3.3,M*gy/3.3); g+=(tufo(b,3.3)*M)*(mix(.07,.15,grosso)*smoothstep(1.2,.2,pix)); oa=a.a*(.6+.4*b.a); }
  #endif
    vec3 n=normalize(vec3(-g.x,1.,-g.y)); float l=max((dot(n,uSun)+.24)/1.24,0.), oc=mix(1.,(.30+.95*oa)*mix(1.,.45+.75*e.a,.8),grosso*smoothstep(6.,1.,pix));
    return vec3(.66,.645,.61)*(uSunColor*sol*(l*mix(.60,.92,grosso)+.03)+(ambient(P,n,ab)+luzExtra(P,n))*oc); } // luzExtra: de noite a espuma pega a cor do poste e do fogo
  #endif
  #endif
`;
