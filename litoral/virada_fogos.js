// Os fogos da virada. Cada estrela é uma fita só: na ponta da frente ela queima, atrás fica o rastro que afina, esfria e apaga. Não existe bolinha.
// A posição sai de uma fórmula fechada no shader, arrasto no ar mais queda:
//   X(t) = C + (v - g)(1 - e^(-kt))/k + g t,  com g = vento e velocidade final de queda.
// Por isso qualquer instante pode ser desenhado direto, sem simular nada, e a mesma hora dá sempre a mesma imagem.
// Ao longo da fita anda o instante em que a faísca se soltou da estrela: ela fica parada no ar onde nasceu, cai devagar, balança com o vento e esfria. O grão é preso a esse instante, nunca à estrela.
import { roteiro, COR } from './virada_roteiro.js';
export { roteiro, COR };
const GRUPO = 32, COL = 8; // estrelas por grupo; textos de 4 números por grupo
const LIN = { longo: 352, curto: 160 }, SEG = { longo: 13, curto: 5 }, SEGE = { longo: 6, curto: 3 }; // SEGE: pedaços da fita no espelho da água, que é borrado

// ---- os tipos. R raio final, k arrasto (1/s), q queda final (m/s), vida (s). I brilho da ponta, a -> b cor que troca em `troca` (fração da vida), br cor da brasa quando o rastro esfria,
// T quanto o rastro brilha perto da ponta, dur quanto ele dura (s), esfria (1/s), larg meia largura (m), grao 0 fio liso, 1 só faísca solta
const M = { esfera: 0, anel: 1, coracao: 2, palma: 3, mina: 4, cascata: 5, estalo: 6, subida: 7, clarao: 8, leque: 9 };
const clarao = (R, cor, f = 1) => ({ modo: M.clarao, n: 1, R, k: 2, q: 1, vida: .26, a: COR.branco, b: cor, troca: .2, I: 190 * f * Math.sqrt(R / 80), br: cor, T: 0, dur: .01, esfria: 1, larg: 1.3, grao: 0 });
const TIPOS = {
  peonia: ({ R, a, b = a, c = COR.branco }) => [clarao(R, a), { longo: 1, modo: M.esfera, n: R < 62 ? 144 : R < 95 ? 208 : 256, R, k: 1.75, q: 6, vida: 2.55, a, b, troca: .50, I: 12, br: a, T: .30, dur: .95, esfria: 3.0, larg: .22, grao: .25 }, { modo: M.esfera, n: R < 62 ? 32 : 64, R: R * .44, k: 1.9, q: 5.5, vida: 2.0, a: c, b: c, troca: 2, I: 9, br: c, T: .22, dur: .55, esfria: 3.4, larg: .18, grao: .2 }],
  crisantemo: ({ R, a, b = a, c = COR.palha }) => [clarao(R, c), { longo: 1, modo: M.esfera, n: 256, R, k: 1.45, q: 7.5, vida: 3.2, a: c, b, troca: .55, I: 6.6, br: COR.brasa, T: .42, dur: 1.75, esfria: 1.55, larg: .22, grao: .72 }],
  chorao: ({ R, a = COR.ouro, vida = 9.4 }) => [clarao(R, COR.palha), { longo: 1, modo: M.esfera, n: 320, R, k: 1.05, q: 15.5, vida, a: COR.palha, b: a, troca: .10, I: 4.4, br: COR.brasa, T: .74, dur: 5.6, esfria: .46, larg: .22, grao: .90, truque: 2 }],
  palmeira: ({ R, a = COR.ouro, b = COR.palha }) => [clarao(R, a, .8), { longo: 1, modo: M.palma, n: 156, R, k: 1.35, q: 9, vida: 3.3, a: b, b, troca: .5, I: 9, br: a, T: .46, dur: 2.1, esfria: 1.15, larg: .42, grao: .55 }, { longo: 1, modo: M.palma, n: 132, R: R * .97, k: 1.5, q: 11, vida: 3.0, a, b: a, troca: .5, I: 3.2, br: COR.brasa, T: .85, dur: 2.6, esfria: .95, larg: .30, grao: 1, truque: 3 }],
  anel: ({ R, a, b = COR.branco }) => [clarao(R * .7, a), { modo: M.anel, n: 84, R, k: 1.9, q: 5, vida: 2.4, a, b: a, troca: 2, I: 13, br: a, T: .30, dur: .70, esfria: 3.0, larg: .26, grao: .2 }, { modo: M.esfera, n: 88, R: R * .46, k: 2.0, q: 5, vida: 2.2, a: b, b, troca: 2, I: 9, br: b, T: .24, dur: .5, esfria: 3.4, larg: .20, grao: .2 }],
  pisca: ({ R, a = COR.prata }) => [clarao(R, a, .7), { modo: M.esfera, n: 224, R, k: 1.8, q: 4, vida: 4.6, a, b: COR.branco, troca: .3, I: 34, br: COR.brasa, T: .02, dur: .30, esfria: 4, larg: .26, grao: .4, truque: 1 }],
  estalo: ({ R, a = COR.palha }) => [clarao(R * .6, a, .6), { modo: M.estalo, n: 448, R, k: 2.0, q: 5, vida: 2.6, a: COR.branco, b: a, troca: .5, I: 26, br: a, T: .5, dur: .13, esfria: 9, larg: .17, grao: 0 }],
  coracao: ({ R, a = COR.rosa }) => [clarao(R * .8, a), { modo: M.coracao, n: 96, R, k: 1.9, q: 3.6, vida: 3.6, a, b: COR.vermelho, troca: .62, I: 13, br: a, T: .30, dur: .60, esfria: 2.8, larg: .28, grao: .2 }, { modo: M.coracao, n: 64, R: R * .66, k: 1.9, q: 3.6, vida: 3.1, a: COR.branco, b: a, troca: .4, I: 8, br: a, T: .25, dur: .5, esfria: 3, larg: .22, grao: .2 }],
  mina: ({ R, a, b = COR.branco }) => [clarao(R * .35, a, .6), { longo: 1, modo: M.mina, n: 160, R, k: 1.25, q: 10, vida: 1.9, a: b, b: a, troca: .22, I: 10, br: a, T: .40, dur: .85, esfria: 2.2, larg: .22, grao: .55 }],
  leque: ({ R, a = COR.ouro }) => [clarao(R * .22, a, .5), { longo: 1, modo: M.leque, n: 117, R, k: 1.15, q: 11, vida: 2.6, a: COR.branco, b: COR.palha, troca: .3, I: 5.0, br: a, T: .50, dur: 1.9, esfria: 1.2, larg: .20, grao: .80 }, { longo: 1, modo: M.leque, n: 99, R: R * .98, k: 1.2, q: 13, vida: 2.5, a, b: a, troca: .4, I: 2.6, br: COR.brasa, T: .8, dur: 2.3, esfria: 1.0, larg: .24, grao: 1, truque: 3 }],
  cascata: ({ R = 16, a = COR.palha, dura = 8 }) => [{ modo: M.cascata, n: 224, R, k: .6, q: 14, vida: dura, a: COR.branco, b: a, troca: .4, I: 1.5, br: COR.ouro, T: .5, dur: .26, esfria: 4, larg: .07, grao: .3 }],
};
const FUMO = { peonia: 1, crisantemo: 1.1, chorao: .9, palmeira: 1.1, anel: .7, pisca: 1, estalo: 1.2, coracao: .7, mina: .6, leque: .6, cascata: .35 };
const LUZ = { peonia: 1, crisantemo: 1.15, chorao: 1.0, palmeira: 1, anel: .7, pisca: .8, estalo: .9, coracao: .85, mina: .55, leque: .6, cascata: .05 };

const VS = `
uniform sampler2D uTab; uniform float uPx; uniform vec2 uCorac[64]; varying vec4 vA,vB,vC,vD;
vec3 sobra(vec3 p){ vec3 v=p-uOlho; float a=v.y/1500., m=exp(-max(uOlho.y,0.)/1500.)*(abs(a)>1e-3?(1.-exp(-clamp(a,-9.,9.)))/a:1.); return exp(-uNevExt*(length(v)*m*uNevK))*uExp; } // quanto da luz atravessa a nevoa, ja na exposicao
vec3 C0,v0; float k_,q_;
void voa(float t, out vec3 X, out vec3 V){ float e=exp(-k_*t); vec3 g=vec3(uVento.x*.8,-q_,uVento.y*.8); X=C0+(v0-g)*((1.-e)/k_)+g*t; V=(v0-g)*e+g; }
vec3 ar(vec3 p, float a){ float f=.62*a/(1.+.16*a); return vec3(sin(p.y*.093+p.z*.051+1.7)+.55*sin(p.y*.217-p.x*.131),.40*sin(p.x*.11+p.z*.09),cos(p.y*.081-p.x*.047)+.55*cos(p.y*.193+p.z*.151))*f; } // o ar nunca esta parado: o rastro velho ondula, e vizinhos ondulam juntos
void main(){
  int g=gl_InstanceID/${GRUPO}, j=gl_InstanceID-g*${GRUPO}; gl_Position=vec4(2.,2.,2.,1.); vA=vB=vC=vD=vec4(0.);
  vec4 A=texelFetch(uTab,ivec2(0,g),0), I=texelFetch(uTab,ivec2(7,g),0); float id=I.y+float(j), n=I.z, t=A.w; if(id>=n||t<0.) return;
  vec4 B=texelFetch(uTab,ivec2(1,g),0), C=texelFetch(uTab,ivec2(2,g),0), D=texelFetch(uTab,ivec2(3,g),0), E=texelFetch(uTab,ivec2(4,g),0), F=texelFetch(uTab,ivec2(5,g),0), H=texelFetch(uTab,ivec2(6,g),0);
  int modo=int(H.w+.5), s=int(I.x), qi=int(id), truque=int(I.w+.5); vec4 h=dado4(ivec2(qi*3+1,s)), h2=dado4(ivec2(qi*3+2,s+91)), hs=dado4(ivec2(s,7)); float u=position.x, lado_=position.y;
  if(modo==8){ // clarão da abertura: um miolo branco minúsculo e muito forte; em volta, só o ar aceso, que cai com o quadrado da distância. Some em um quarto de segundo: quem desenha o fogo são os rastros
    if(id>.5||t>.26) return; float R=B.x*.62, L=exp(-t*10.)*smoothstep(.26,.15,t); vec3 X=A.xyz, r=X-uOlho; float D_=length(r), r0=max(F.y,1.1*D_*uPx); r/=D_;
    #ifdef ESPELHO
      X.y=-X.y; r=normalize(X-uOlho);
    #endif
    vec2 q=vec2(lado_,max(u,0.)*2.-1.); vec3 a=normalize(cross(r,vec3(.001,1.,.001))); X+=(a*q.x+cross(a,r)*q.y)*R; vA=vec4(q,R*R/(r0*r0),0.); vB=vec4(D.rgb,C.w*L); vC=vec4(-1.);
    #ifndef ESPELHO
      vB.a*=dot(sobra(X),vec3(.33));
    #endif
    gl_Position=projectionMatrix*viewMatrix*vec4(X,1.); return; }
  // cada estrela tem a sua sorte: umas fortes, outras quase apagadas; a maioria vive quase tudo, umas morrem no meio do caminho
  float R=B.x, forte=exp2((h2.z-.62)*3.4), viva=B.w*(1.-.60*h.x*h.x*h.x-.16*h2.w), dur=F.x*(.70+.55*h2.w), vf=1.; k_=B.y*(.93+.14*h2.y); q_=B.z*(.80+.40*h.w); C0=A.xyz; vec3 d=vec3(0.,1.,0.);
  if(modo==0){ // esfera por espiral de Fibonacci, girada a cada bomba, com o erro de mão de um fogo de verdade: direção, força e um lado que abre mais
    float y=1.-2.*(id+.5)/n, r=sqrt(max(1.-y*y,0.)), f=id*2.3999632; d=vec3(cos(f)*r,y,sin(f)*r); float a=hs.x*6.2832, b=hs.y*6.2832; vec2 c=vec2(cos(a),sin(a)); d.xz=vec2(d.x*c.x-d.z*c.y,d.x*c.y+d.z*c.x); c=vec2(cos(b),sin(b)); d.xy=vec2(d.x*c.x-d.y*c.y,d.x*c.y+d.y*c.x);
    d=normalize(d+(h.yzw-.5)*.34); vf=.90+.13*h2.x-.20*step(.90,h2.y)*h.z; vf*=1.+.07*dot(d,normalize(hs.zwx-.5)); if(truque==2) vf*=.78+.30*h2.x; }
  else if(modo==1){ vec3 e=normalize(H.xyz), a=normalize(cross(e,vec3(.31,1.,.17))), b=cross(e,a); float f=6.2832*(id+.45*h.y)/n; d=a*cos(f)+b*sin(f)+(h.yzw-.5)*.045; vf=.975+.05*h2.x; }
  else if(modo==2){ vec2 p=uCorac[int((id+.5)/n*64.)&63]; d=normalize(vec3(H.x,0.,H.z))*p.x+vec3(0.,1.,0.)*p.y+(h.yzw-.5)*.045; viva=B.w*(1.-.30*h.x*h.x); }
  else if(modo==3){ float na=12., a=floor(mod(id,na)); vec4 ha=dado4(ivec2(int(a)+40,s)); float az=6.2832*(a+.45*ha.x)/na, el=mix(.10,1.18,fract(a*.618+hs.z)), sp=truque==3?.15:.050; d=normalize(vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el))+(h.yzw-.5)*sp); vf=(.82+.24*ha.y)*(1.-(truque==3?.42:.13)*h2.x); viva=B.w*(1.-.22*h.x); }
  else if(modo==4){ d=normalize(vec3((h.y+h.z-1.)*.95,1.,(h.w+h2.y-1.)*.95)); vf=.28+.76*sqrt(h2.x); }
  else if(modo==9){ float na=9., a=mod(id,na), f=(a/(na-1.)-.5)*1.66, sp=truque==3?.12:.040; vec3 e=normalize(vec3(H.x,0.,H.z)); d=normalize(e*sin(f)+vec3(0.,cos(f),0.)+(h.yzw-.5)*sp); vf=(1.-.14*abs(f))*(1.-(truque==3?.40:.11)*h2.x); viva=B.w*(1.-.2*h.x); }
  else if(modo==5){ // fonte baixa de faísca na balsa: cada faísca renasce sem parar
    float Lp=.95, c=t/Lp+h.y, uu=fract(c)*Lp, nasc=t-uu; if(nasc<0.||nasc>B.w) return; vec4 hc=dado4(ivec2(qi*7+int(floor(c))*1013,s)); vec3 e=normalize(vec3(H.x,0.,H.z)); C0+=e*((floor(hc.x*7.)/6.-.5)*R); v0=vec3((hc.y-.5)*3.4,6.2+3.0*hc.z,(hc.w-.5)*3.4); forte*=smoothstep(0.,1.2,nasc)*smoothstep(B.w,B.w-1.5,nasc); t=uu; viva=Lp*(.60+.40*hc.y); }
  else if(modo==6){ // estalo: a estrela apagada viaja, e cada uma estoura em oito faíscas brancas num tempo só dela
    float m=floor(id/8.), nm=n/8., y=1.-2.*(m+.5)/nm, r=sqrt(max(1.-y*y,0.)), f=m*2.3999632; vec4 hm=dado4(ivec2(int(m)+300,s)); d=normalize(vec3(cos(f)*r,y,sin(f)*r)+(hm.xyz-.5)*.4); v0=d*(R*k_*(.72+.38*hm.y)); float tc=B.w*(.20+.74*hm.w), uu=t-tc; if(uu<0.||uu>.36) return; vec3 X,V; voa(tc,X,V); C0=X; k_=9.; q_=2.; v0=normalize(h.yzw-.5)*(3.+8.*h2.x)*k_*.5; t=uu; viva=.22; forte*=1.+3.*exp(-uu*26.); }
  bool sobe=modo==7; if(sobe){ viva=B.w; forte=.35+h2.z; } if(modo!=5&&modo!=6) v0=d*(R*k_*vf);
  float a0=max(t-viva,0.), a1=min(dur,t), px, L; if(a1-a0<.002) return;
  // passo igual em metros ao longo da fita: curva redonda no alto do arco e nenhuma quina
  float T0=t-a0, T1=t-a1, SA=length(v0)/k_, SB=max(q_,3.), ue=max(u,0.), te=mix(T0,T1,ue); float S0=SA*(1.-exp(-k_*T0))+SB*T0, S1=SA*(1.-exp(-k_*T1))+SB*T1, S=mix(S0,S1,ue); if(!sobe) for(int i=0;i<4;i++){ float e=exp(-k_*te); te=clamp(te-(SA*(1.-e)+SB*te-S)/(SA*k_*e+SB),T1,T0); }
  float a=t-te; vec3 X,V; float ca=modo==3||modo==9?4.6:2.2;
  if(sobe){ float w=te/B.w, z=1.-w; vec3 D0=H.xyz-A.xyz; X=A.xyz+D0*(1.-z*z)+vec3(sin(te*11.+hs.x*9.)+.4*sin(te*29.+hs.z*7.),0.,cos(te*9.+hs.y*9.))*.55*w+(h.yzw-.5)*(.25+.5*a); V=D0*(2.*z/B.w); S=length(D0)*(1.-z*z); } else voa(te,X,V);
  X.xz+=uVento*.8*a; X.y-=ca*(a-(1.-exp(-2.5*a))*.4); X+=ar(X,a);
  V-=vec3(uVento.x*.8,-ca*(1.-exp(-2.5*a)),uVento.y*.8); // rumo da fita: a estrela contra o ar em que a faísca ficou
  #ifdef ESPELHO
    X.y=-X.y; V.y=-V.y;
  #endif
  vec3 r=X-uOlho; L=length(r); px=L*uPx; r/=L; float z=(a-a0)/max(dur-a0,1e-3), zz=a/dur, w=F.y*mix(1.-.7*zz,1.+1.3*zz,F.w), m=max(w,.93*px), e=m*2.; vec3 lat=cross(V,r); float ll=length(lat), sv=max(ll,.5); lat=ll>.02?lat/ll:normalize(cross(vec3(.01,1.,.01),r)); if(u<0.) X+=normalize(V+1e-3)*m*1.5; X+=lat*(lado_*e);
  // brilho no instante em que a faísca se soltou: nasce branca de quente, firma na cor, treme e falha antes de morrer
  float p=clamp(te/viva,0.,1.), brasa=smoothstep(.25,1.,zz), treme=dado1(ivec2(qi*17+3,int(te*19.)+s)), env=(1.+2.4*exp(-te*6.))*smoothstep(1.,.62,p)*mix(1.,.35+1.1*treme,smoothstep(.35,.95,p)*.85); if(modo==6||modo==5) env=smoothstep(1.,.3,p);
  if(truque==1){ float f=fract(t*(3.6+3.8*h2.x)+h2.y); env=t<viva*.22?.12:step(.84,f)*(1.-(f-.84)*4.)*smoothstep(1.,.85,p); }
  if(sobe) env=(.35+.65*smoothstep(0.,.35,p))*(.55+.9*treme);
  vec3 c=mix(C.rgb,D.rgb,smoothstep(D.w-.10,D.w+.10,p+(h.w-.5)*.16)); c=mix(vec3(1.,.93,.80),c,sobe?1.:smoothstep(.02,.30,te)); if(modo!=6&&modo!=5) c=mix(c,E.rgb,brasa*(.35+.65*F.w));
  float fraco=pow(w/m,.72); vA=vec4(S,lado_*e,m,a-a0); vB=vec4(c*(C.w*forte*env*fraco*smoothstep(1.,.55,zz)),zz); vC=vec4(min(9.,sv/(1.25*px)),E.w*(t>viva?exp(-(t-viva)*.6):1.),F.z,F.w); vD=vec4(px,float((qi*37+s*11)&4095),u<0.?1.:0.,a);
  #ifndef ESPELHO
    vB.rgb*=sobra(X);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(X,1.);
}`;
const FS = `
varying vec4 vA,vB,vC,vD;
// faíscas soltas ao longo da fita. De longe cada grão ocupa uns dois pixels, sempre no mesmo lugar do céu; de perto o rastro se desfaz em faísca por faísca
float graos(float s, float y, float m, float px, float z, float sem){ const float L0=.46; float o=max(log2(2.3*px/L0),0.), b=floor(o), f=o-b, S=0.; for(int k=0;k<2;k++){ float L=L0*exp2(b+float(k)), x=s/L, i=floor(x); vec4 h=dado4(ivec2(int(i)+int(b+float(k))*7919,int(sem))); float ra=max(.10,.62*px), ry=max(.09,m*.62); vec2 q=vec2((x-i-.5-(h.y-.5)*.6)*L/max(ra,L*.20),(y-(h.z-.5)*max(m*2.2-1.6*px,0.))/ry); S+=(k==0?1.-f:f)*exp(-dot(q,q))*smoothstep(0.,.14,h.x*1.12-z)*(.22+4.6*h.w*h.w*h.w*h.w); } return S; }
void main(){ vec3 o;
  if(vC.x<0.){ float d=dot(vA.xy,vA.xy), j=max(1.-d,0.), m=j*j/(1.+vA.z*d); if(m*vB.a<=.0004) discard; o=mix(vec3(1.,.96,.90),vB.rgb/max(max(vB.r,vB.g),max(vB.b,.01)),smoothstep(.0,.10,d)*.62)*(vB.a*m); }
  else { float d=vA.y/vA.z, cap=vD.z, per=exp(-d*d*2.2-cap*cap*3.)-.0002, a=vA.w, b=exp(-a*vC.x)+vC.y*exp(-a*vC.z);
    float G=vC.w*smoothstep(.02,.22,a*vC.z), perto=smoothstep(1.2,3.,vA.z/vD.x), m=per*(1.-G); if(G>.01) m+=G*graos(vA.x,vA.y,vA.z,vD.x,vB.w,vD.y)*mix(per*1.35,1.6*smoothstep(2.,1.2,abs(d)),perto); m*=b; if(m<=.0003) discard; o=vB.rgb*m; } // de perto sobra só faísca: nenhuma faixa
  gl_FragColor=vec4(o,0.);
  #ifndef ESPELHO
    gl_FragColor*=naFrente(vC.x<0.?70.:1.5); // o clarão some macio na linha d'água, sem corte
  #endif
}`;

export function criaFogos({ K, luz, balsas, eixoOrla, nivel }) {
  const metade = nivel < 2, cor = h => { const c = new K.Color(h); return [c.r, c.g, c.b]; };
  // coração em passos iguais
  const cru = Array.from({ length: 721 }, (_, i) => { const t = i / 720 * 2 * Math.PI, s = Math.sin(t); return [16 * s * s * s / 15.5, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) / 15.5]; }), ac = [0]; for (let i = 1; i <= 720; i++) ac.push(ac[i - 1] + Math.hypot(cru[i][0] - cru[i - 1][0], cru[i][1] - cru[i - 1][1])); const corac = []; for (let q = 0, i = 0; q < 64; q++) { while (ac[i + 1] < q / 64 * ac[720]) i++; corac.push(new K.Vector2(...cru[i])); }
  const uPx = { value: .001 }, uPxE = { value: .004 }, grupo = new K.Group(), espelho = new K.Group(), lotes = {};
  // a fita: x vai de -1 (a pontinha arredondada da frente) a 0 (a estrela) e a 1 (o fim do rastro)
  const fita = seg => { const pos = [-1, -1, 0, -1, 1, 0], idx = []; for (let i = 0; i <= seg; i++) pos.push(i / seg, -1, 0, i / seg, 1, 0); for (let i = 0; i <= seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } const geo = new K.InstancedBufferGeometry(); geo.setAttribute('position', new K.BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(idx); geo.instanceCount = 0; return geo; };
  for (const nome of ['longo', 'curto']) {
    const geo = fita(metade ? Math.ceil(SEG[nome] * .7) : SEG[nome]), geoE = fita(SEGE[nome]), dados = new Float32Array(COL * LIN[nome] * 4), tab = new K.DataTexture(dados, COL, LIN[nome], K.RGBAFormat, K.FloatType); tab.needsUpdate = true;
    const faz = (g, px, defines) => { const m = new K.Mesh(g, luz.materialSoma({ uniforms: { uTab: { value: tab }, uPx: px, uCorac: { value: corac } }, defines, vertexShader: VS, fragmentShader: FS })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.name = 'fogos ' + nome; return m; };
    const m = faz(geo, uPx, {}), e = faz(geoE, uPxE, { ESPELHO: 1 }); m.renderOrder = 6; grupo.add(m); espelho.add(e); lotes[nome] = { geo, geoE, dados, tab, n: 0, m, e };
  }
  // ---- eventos: cada bomba já com a subida, as camadas, a luz que joga na cena e a fumaça que larga
  let semente = 1; const eventos = [];
  const INTEIRO = new Set([M.coracao, M.anel]), linha = (c, ev) => ({ ...c, longo: !!c.longo, n: metade && c.modo !== M.clarao ? Math.ceil(c.n * (INTEIRO.has(c.modo) ? .75 : .46) / 8) * 8 : c.n, I: c.I * (metade ? 1.3 : 1), A: cor(c.a), B: cor(c.b), BR: cor(c.br ?? c.a), eixo: c.eixo ?? ev.eixo, s: semente++ % 1999 });
  function monta(e) {
    const b = balsas[e.balsa] ?? null, m = e.m ?? 0, ev = { ...e, x: e.x ?? b.x + eixoOrla.x * e.d + eixoOrla.z * m, z: e.z ?? b.z + eixoOrla.z * e.d - eixoOrla.x * m, eixo: null };
    const tomba = dadoJS(semente + 5) - .5, g = dadoJS(semente + 9) * 6.283; ev.eixo = e.tipo === 'anel' ? [Math.cos(g) * .9, .35 + tomba, Math.sin(g) * .9] : [eixoOrla.x, 0, eixoOrla.z];
    ev.camadas = TIPOS[e.tipo](ev).map(c => linha(c, ev)); ev.fim = Math.max(...ev.camadas.map(c => c.vida + c.dur * 1.3)) + .1; ev.cor = cor(e.a ?? COR.ouro); ev.cor2 = cor(e.b ?? COR.palha);
    ev.luz = LUZ[e.tipo] * Math.pow(e.R / 80, 1.25); ev.fumo = FUMO[e.tipo]; ev.doChao = e.y < 20;
    if (!e.semTiro && !ev.doChao && b) { ev.sobe = 1.25 + e.y / 210; ev.de = [b.x + eixoOrla.x * (dadoJS(semente) - .5) * 12, 5, b.z + eixoOrla.z * (dadoJS(semente) - .5) * 12]; ev.tiro = linha({ modo: M.subida, n: 6, R: 1, k: 1, q: 1, vida: ev.sobe, a: COR.ouro, b: COR.palha, troca: .5, I: 1.7 + 1.7 * dadoJS(semente + 2), br: COR.brasa, T: .30, dur: .95, esfria: 2.8, larg: .13, grao: .95, longo: 1 }, ev); }
    eventos.push(ev); return ev;
  }
  const dadoJS = i => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
  roteiro().forEach(monta); const fixos = eventos.length;
  function escreve(c, t, x, y, z, alvo) { const l = lotes[c.longo ? 'longo' : 'curto'], max = LIN[c.longo ? 'longo' : 'curto'];
    for (let i = 0; i < c.n; i += GRUPO) { if (l.n >= max) return; const o = l.n++ * COL * 4, d = l.dados; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = t; d[o + 4] = c.R; d[o + 5] = c.k; d[o + 6] = c.q; d[o + 7] = c.vida; d[o + 8] = c.A[0]; d[o + 9] = c.A[1]; d[o + 10] = c.A[2]; d[o + 11] = c.I; d[o + 12] = c.B[0]; d[o + 13] = c.B[1]; d[o + 14] = c.B[2]; d[o + 15] = c.troca; d[o + 16] = c.BR[0]; d[o + 17] = c.BR[1]; d[o + 18] = c.BR[2]; d[o + 19] = c.T; d[o + 20] = c.dur || .001; d[o + 21] = c.larg; d[o + 22] = c.esfria; d[o + 23] = c.grao; const e = alvo ?? c.eixo; d[o + 24] = e[0]; d[o + 25] = e[1]; d[o + 26] = e[2]; d[o + 27] = c.modo; d[o + 28] = c.s; d[o + 29] = i; d[o + 30] = c.n; d[o + 31] = c.truque ?? 0; } }
  // força da luz que a explosão joga na cena: clarão curto e depois as estrelas acesas
  const forca = (e, t) => (t < 0 || t > e.fim ? 0 : e.tipo === 'cascata' ? e.luz * Math.min(1, t) * Math.min(1, Math.max(0, (e.dura - t) / 1.5)) * (.9 + .1 * Math.sin(t * 31)) : e.luz * (1.5 * Math.exp(-t * 7) + (e.tipo === 'chorao' ? .62 * Math.exp(-t * .30) : .85 * Math.exp(-t * 1.25)) * Math.min(1, t * 12)));
  const NF = 8, fortes = Array.from({ length: NF }, () => ({ e: null, f: 0, t: 0 }));
  return {
    grupo, espelho, eventos, fixos, fortes, uPx, uPxE, lotes,
    solta(tipo, t, x, y, z, op = {}) { if (!TIPOS[tipo]) return null; if (eventos.length > fixos + 40) eventos.splice(fixos, 1); return monta({ t, tipo, balsa: -1, y, R: 60, d: 0, a: COR.ouro, b: COR.branco, x, z, semTiro: 1, ...op }); },
    // escreve o quadro do instante T (segundos depois da meia-noite). Devolve quantas estrelas estão no ar
    poe(T, olho, solto = false) { // solto: a hora pulou (modo foto), refaz o que se escolhe na hora do estouro
      for (const n in lotes) lotes[n].n = 0; for (const s of fortes) { s.e = null; s.f = 0; }
      for (let i = 0; i < eventos.length; i++) { const e = eventos[i], t = T - e.t; if (t < -4) { if (i < fixos) { i = fixos - 1; } continue; } if (t > e.fim) continue; // os fixos estao em ordem de hora
        if (e.tiro && t > -e.sobe && t < e.tiro.dur * 1.25) escreve(e.tiro, t + e.sobe, e.de[0], e.de[1], e.de[2], [e.x, e.y, e.z]); if (t < 0) continue;
        if (e.tipo === 'coracao' && (!e.virado || solto)) { const x = e.x - olho.x, z = e.z - olho.z, L = Math.hypot(x, z) || 1; e.virado = true; for (const c of e.camadas) c.eixo = [-z / L, 0, x / L]; } // o coracao abre de frente para quem voa
        for (const c of e.camadas) if (t < c.vida + c.dur * 1.25) escreve(c, t, e.x, e.y, e.z);
        const f = forca(e, t); if (f > fortes[NF - 1].f) { const q = fortes[NF - 1]; q.e = e; q.f = f; q.t = t; fortes.sort((a, b) => b.f - a.f); } }
      let q = 0; for (const n in lotes) { const l = lotes[n]; l.geo.instanceCount = l.geoE.instanceCount = l.n * GRUPO; l.m.visible = l.e.visible = l.n > 0; if (l.n) l.tab.needsUpdate = true; q += l.n * GRUPO; } return q;
    },
  };
}
