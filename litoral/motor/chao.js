// O material do chao: areia seca e molhada, restinga, copa de mata, granito, rua e quintal, tudo tingido pela cor real do satelite.
import { criaMalha, malhaGLSL } from './malha.js';
import { ondasGLSL } from './ondas.js';
import { orlaGLSL } from './chao_orla.js'; // faixas da avenida
import { areiaGLSL } from './chao_areia.js'; // areia seca
import { pedraGLSL } from './chao_pedra.js'; // costao
import { relvaGLSL, criaRelva } from './chao_relva.js'; // grama, e a folha de verdade na rampa
import { aguaUniformes, ardentiaGLSL } from '../virada_agua.js'; // a lambida que acende de noite (VIRADA), sem textura nova

// Copas vistas de cima: domos de tamanhos diferentes, o mais alto ganha. A mesma conta levanta a malha e pinta o pixel.
export const copasGLSL = `
  #ifndef COPAS
  #define COPAS
  // xy inclinacao, z altura (0 a 1), w numero da copa
  vec4 copa(vec2 p, float lado){ vec2 q=p/lado, i=floor(q); vec4 r=vec4(0.,0.,-1.,0.); float b=-1.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 k=ivec2(i)+ivec2(x,y); vec4 h=dado4(k); vec2 c=vec2(k)+.12+.76*h.xy, d=q-c; float R=.48+.42*h.z, t=1.-dot(d,d)/(R*R); if(t<=0.) continue; float a=R*(.75+.6*h.w), y_=a*sqrt(t); if(y_>b){ b=y_; r=vec4(d*(a/(R*R*max(sqrt(t),.22))),y_,h.w*7.3+h.x); } }
    return r; }
  #endif
`;

// Chao entre os predios: quintal, laje, garagem, jardim. Lotes tortos de tamanhos diferentes, com muro, mato e piscina.
const quintalGLSL = `
  vec3 quintal(vec2 p, vec3 relva, vec4 A, vec4 B_, vec4 C, float pix){ const vec2 T=vec2(12.,17.); vec2 q=(p+(vec2(B_.r,A.a)-.5)*5.)/T, i=floor(q); float a=9.,b=9.; ivec2 id=ivec2(0); vec2 ct=vec2(0.);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 k=ivec2(i)+ivec2(x,y); vec4 h=dado4(k+ivec2(71,13)); vec2 d=(vec2(k)+.15+.7*h.xy-q)*T/(8.+9.*h.z); float L=max(abs(d.x),abs(d.y))+.18*min(abs(d.x),abs(d.y)); if(L<a){ b=a; a=L; id=k; ct=d; } else b=min(b,L); }
    vec4 h=dado4(id+ivec2(5,91)); vec3 v=h.x<.24?relva*1.05:h.x<.50?vec3(.285,.272,.248):h.x<.68?vec3(.170,.165,.160):h.x<.79?vec3(.220,.132,.088):h.x<.91?vec3(.35,.335,.305):vec3(.20,.165,.115); v*=.72+.36*C.b+.28*A.r;
    v=mix(v,relva*(.62+.5*C.b),smoothstep(.44,.60,B_.r*.62+A.a*.26+h.y*.20)*step(.24,h.x)*.92); // mato que cresce no canto do lote
    if(h.w>.91) v=mix(v,vec3(.05,.24,.28),smoothstep(.04,-.04,length(ct*vec2(1.,1.7))-.22)); // piscina
    return mix(v,vec3(.33,.315,.29),smoothstep(.05+pix*.02,.0,b-a)*smoothstep(1.3,.3,pix)*.65); }`;

export function criaChao(K, luz, terreno, { cel, niveis }) {
  aguaUniformes(K, luz); const U = { ...luz.uniforms };
  const orla = orlaGLSL(terreno.mundo);
  const vert = `${luz.glsl} ${terreno.glsl} ${copasGLSL} ${malhaGLSL} ${orla.lugar} uniform float uCopaPerto; varying vec3 vP; varying float vCopa;
  void main(){ float nv; vec2 p=ladrilho(nv); float cel=exp2(nv)*${cel.toFixed(3)}; bool quina=false; if(cel<2.6){ vec2 v=viaAt(p); float d=v.x-ORLA_MAR; if(abs(d)<.52*cel&&orlaVao(p,8.,14.)>.99){ p-=viaG*d; quina=true; } } // a quina do calcadao cai na linha exata: o vertice mais perto anda ate ela
    vP=vec3(p.x,quina?groundAt(p-viaG*1.25,0.):groundAt(p,log2(cel)),p.y); vCopa=0.;
    float mt=textureLod(uMascA,mUV(p),0.).g*naArea(p); // a mata ganha corpo: a malha sobe ate a copa, e o morro fica com silhueta de arvore
    if(mt>.02){ float longe=smoothstep(uCopaPerto,uCopaPerto+80.,distance(vP,uOlho)); float a=7.5; if(cel<6.){ vec4 k=copa(p,8.2); a=mix(7.,2.5+max(k.z,0.)*8.6,smoothstep(6.,2.5,cel)); } vCopa=mt*longe*a; vP.y+=vCopa; }
    gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
  const frag = `${luz.glsl} ${terreno.glsl} ${luz.abertoGLSL} ${copasGLSL} ${ondasGLSL} ${ardentiaGLSL} ${quintalGLSL} ${orla.lugar} ${orla.pinta} ${areiaGLSL} ${pedraGLSL} ${relvaGLSL(terreno.mundo.rampa)} varying vec3 vP; varying float vCopa;
  float lum(vec3 c){ return dot(c,vec3(.25,.65,.10)); }
  void main(){
    vec2 p=vP.xz; vec3 r=vP-uOlho; float dist=length(r); r/=dist; vec2 px=dFdx(p), py=dFdy(p); float pix=sqrt(max(dot(px,px),dot(py,py)));
    if(vP.y<-.5&&naArea(p)>.99&&shoreAt(p)<-18.){ gl_FragColor=vec4(0.,0.,0.,1.); return; } // fundo do mar onde a agua ja e opaca: ninguem ve, nao custa nada (MOTOR)
    float na=naArea(p); vec3 n=groundUp(p), N=n; float ladeira=1.-n.y; vec4 M=maskAt(p); vec2 B=maskB(p); vec3 sat=corSat(p); float s=shoreAt(p); vec2 gs=vec2(shoreAt(p+vec2(4.,0.))-shoreAt(p-vec2(4.,0.)),shoreAt(p+vec2(0.,4.))-shoreAt(p-vec2(0.,4.))); gs/=max(length(gs),1e-3);
    if(s<11.){ vec4 c=maskAt(p+gs*(11.-s)); M=mix(M,c,smoothstep(11.,6.,s)); } // na linha d'agua a mascara acaba; quem manda ali e o que existe logo acima dela
    if(na<1.){ vec4 tl=texture(uCorL,longeUV(p)); vec3 cl=tl.rgb, tp=vec3(0.,max(tl.a*2.-1.,0.),max(1.-tl.a*2.,0.)); if(uTemLonge<.5){ cl=vec3(.035,.055,.03); tp=vec3(0.,1.,0.); } M=mix(vec4(0.,tp.g,0.,tp.b),M,na); B=mix(vec2(0.),B,na); sat=mix(cl,sat,na); s=mix(60.,s,na); }
    vec2 via=na>.5?viaAt(p):vec2(60.); if(via.x>ORLA_MAR-1.&&via.x<ORLA_MAR+14.){ float k=smoothstep(ORLA_MAR+14.,ORLA_MAR+9.,via.x)*orlaVao(p,0.,2.); M=vec4(max(M.x,k),M.yzw*(1.-k)); B*=1.-k; } // a areia encosta no calcadao
    vec4 R1=texture(uRuido,p/61.), R2=texture(uRuido,mat2(.8,.6,-.6,.8)*p/13.7), R3=texture(uRuido,mat2(.6,-.8,.8,.6)*p/3.1); float largo=textureLod(uRuido,p/420.,0.).r-.5;
    float sL=lum(sat); vec3 c=vec3(0.); float gl=0., ao=1.; vec3 albedoMato=mix(sat,vec3(.052,.085,.022),.55);
    // terreno aberto: grama, restinga e terra
    vec3 relva=mix(vec3(.105,.135,.036),vec3(.055,.095,.022),R1.r)*(.75+.5*R2.b); relva=mix(relva,vec3(.19,.145,.085),smoothstep(.62,.80,R1.a*.6+R2.r*.5)*.30); relva=mix(relva,relva*(sat/max(sL,.01))*lum(relva)/max(lum(relva*(sat/max(sL,.01))),.002),.35);
    c=relva; float gra=smoothstep(.15,.55,B.x), grv=0.; vec2 gi=vec2(0.); if(gra>0.&&pix<.6){ float oc, k=gra*smoothstep(.6,.2,pix); vec3 g=gramado(p,pix,R1,R2,R3,gi,oc); c=mix(c,g,k); ao=mix(ao,oc,k); gi*=k; } if(gra>0.) chaoRampa(p,pix,R2,R3,c,gi,ao); grv=gra;
    // cidade: telhado, quintal, piscina e laje sao dos modelos; aqui fica o chao entre eles
    float ur=smoothstep(.25,.7,M.w); if(ur>0.) c=mix(c,mix(quintal(p,relva,R1,R2,R3,pix),sat*1.05,smoothstep(1.5,14.,pix)*.75+.18),ur);
    float ru=B.y; if(ru>.01){ float k=smoothstep(.5-clamp(pix*.25,.03,.4),.5+clamp(pix*.25,.03,.4),ru), cal=smoothstep(.30,.42,ru)*(1.-k), bloco=smoothstep(.47,.53,textureLod(uRuido,p/310.+.17,2.).r); vec3 asf=vec3(.112,.107,.100)*(.80+.30*R3.b+.26*R1.r)*(1.-.22*step(.80,dado1(ivec2(floor(p/vec2(5.3,6.1)))+77)));
      if(bloco>0.){ vec2 q=mat2(.94,.34,-.34,.94)*p/vec2(.21,.135); float li=floor(q.y); q.x+=.5*mod(li,2.); vec2 f=abs(fract(q)-.5); float h=dado1(ivec2(floor(q))+ivec2(12,940)), d=smoothstep(.06,.015,pix); vec3 pd=vec3(.178,.166,.148)*(.80+.24*R1.r+.20*R3.b)*mix(1.,(.74+.52*h)*(1.-.62*smoothstep(.36,.48,max(f.x,f.y))),d); asf=mix(asf,pd,bloco); } // paralelepipedo de granito: metade das ruas do bairro
      c=mix(c,vec3(.36,.345,.32)*(.85+.3*R3.b)*(1.-.25*smoothstep(.5,.8,R2.a)),cal*.9); c=mix(c,asf,k); grv*=1.-max(k,cal); gi*=1.-max(k,cal); }
    // mata: de longe ja e copa
    float mt=smoothstep(.18,.62,M.y+(R2.r-.5)*.25); vec3 nm=n;
    if(mt>.0){ float vis=smoothstep(6.,1.6,pix), vis2=smoothstep(1.2,.25,pix); vec4 k=copa(p,8.2), g=copa(p+37.,27.); vec2 inc=(k.z>0.?k.xy*1.05:vec2(0.))*vis+(g.z>0.?g.xy*.45:vec2(0.))*smoothstep(16.,5.,pix); vec4 fo=vec4(0.); if(vis2>0.){ fo=copa(p*1.+k.w*3.,2.3); inc+=(fo.z>0.?fo.xy*.55:vec2(0.))*vis2; }
      float id=fract(k.w*5.17), id2=fract(k.w*11.3); vec3 v=mix(vec3(.020,.048,.014),vec3(.070,.108,.020),id*id); v=mix(v,vec3(.115,.135,.022),smoothstep(.80,1.,id2)*.8); v=mix(v,vec3(.20,.225,.17),step(.972,id)*.75); /* embauba prateada */ v=mix(v,vec3(.20,.055,.17),step(.988,id2)*.7); /* quaresmeira */
      vec3 medio=vec3(.044,.072,.018); v=mix(medio,v,vis)*(.80+.55*largo+.35*R1.r); v=mix(v,albedoMato*1.05,.30); float fundo=mix(.55,smoothstep(-.05,.62,k.z),vis); ao=mix(ao,(.34+.66*fundo)*mix(1.,.72+.28*smoothstep(-.1,.6,fo.z),vis2),mt); v*=.70+.55*fundo;
      nm=normalize(vec3(n.x+inc.x*n.y,n.y,n.z+inc.y*n.y)); c=mix(c,v,mt); }
    // pedra: granito cinza com listra escura escorrida, liquen e a faixa molhada do mar
    float pe=smoothstep(.22,.6,M.z+(R2.a-.4)*.3); if(pe>.0){ vec3 np; float br,oc; vec3 v=granito(vP,n,ladeira,pix,R1,R2,R3,np,br,oc); gl=mix(gl,br*.75,pe); ao=mix(ao,oc,pe); c=mix(c,v,pe); nm=normalize(mix(nm,np,pe)); grv*=1.-pe; gi*=1.-pe; }
    // areia
    grv*=1.-mt; if(grv>0.) nm=normalize(mix(nm,normalize(n+vec3(gi.x,0.,gi.y)),grv));
    float ar=smoothstep(.32,.62,M.x+(R2.r-.5)*.22), f=0., e=0., m=0., xr=0., som=1.; const vec3 AREIA=vec3(.56,.465,.335);
    if(ar>.0){ vec3 v=AREIA*(.93+.12*R1.r); v*=mix(1.,clamp(sL/.33,.8,1.2),.4); vec2 inc; lambida(p,p-gs*s,s,f,e,m,xr); float um=m*m*(3.-2.*m); areiaSeca(p,s,via.x,px,py,pix,um,R1,R2,R3,v,inc,som); v=mix(v,v*vec3(.43,.40,.37),um*.95); nm=normalize(mix(nm,normalize(n-vec3(inc.x,0.,inc.y)),ar)); m=um; som=mix(1.,som,ar);
      float mu=via.x-ORLA_MAR; if(mu>0.&&mu<1.5&&orlaVao(p,0.,2.)>.5){ float k=smoothstep(.62,.40,mu+(R2.b-.5)*.55+(R3.r-.5)*.35); v=mix(v,vec3(.30,.275,.235)*(.7+.5*R3.b)*mix(.55,1.,smoothstep(.55,.0,mu)),k); } // o murinho do calcadao, com a areia encostada
      c=mix(c,v,ar); gl=mix(gl,m*.96,ar); ao=mix(ao,1.,ar); }
    if(via.x<ORLA_MAR+.5&&via.x>ORLA_FIM-.5){ vec2 io=vec2(0.); float k=orla(p,via,px,py,R1,R2,R3,AREIA*(.86+.12*R1.r+.12*R3.b),c,gl,io); ar*=1.-k; m*=1.-k; som=mix(som,1.,k); ao=mix(ao,1.,k); nm=normalize(mix(nm,normalize(n-vec3(io.x,0.,io.y)),k)); }
    // luz
    float sol=sunAt(vec3(p.x,vP.y+.15,p.y))*asaSol(vP), ab=ceuAberto(vec3(p.x,vP.y+.3,p.y)); vec3 E=uSunColor*(sol*som); float l=max(dot(nm,uSun),0.); l=mix(l,l*.75+.25*max(dot(n,uSun)+.15,0.),mt*(1.-pe)); grv*=1.-ar; l=mix(l,l*.62+.20*smoothstep(-.12,.10,dot(n,uSun)),grv); /* folha em pe pega o sol deitado de frente: gramado na hora dourada acende */
    vec3 o=c*(E*l+(ambient(vP,nm,ab)+luzExtra(vP,nm))*ao); o+=(mt*(1.-pe)*.55+grv*.9)*c*E*(pow(max(dot(r,uSun),0.),4.)*ao); // folha acesa contra o sol
    if(gl>.01){ vec3 nn=normalize(mix(n,vec3(0.,1.,0.),.6*ar)); float cs=max(-dot(r,nn),.02), F=mix(.02+.98*pow(1.-cs,5.),.035+.965*pow(1.-cs,3.8),ar); /* filme d'agua sobre areia lisa: espelho mais aberto que o da pedra */ vec3 q=reflect(r,nn); q.y=abs(q.y)+.01; float h=max(dot(normalize(uSun-r),nn),0.); vec3 ceu=skyAt(q,2.5)*ab; o=mix(o,ceu,F*gl*(.35+.65*max(f,.6*m)))+E*F*gl*pow(h,900.)*mix(40.,9.,uLua); }
    if(e>.01||xr>.02){ vec2 q=vec2(p.x*.60,p.y); const mat2 G=mat2(.6,.8,-.8,.6); float rd=texture(uEspuma,q/13.+vec2(-uTime*.005,textureLod(uRuido,p/900.+uTime*.0006,1.).r*.2)).r+(texture(uEspuma,G*q/5.1+vec2(-uTime*.008,.3)).r-.5)*.16; float es=max(e,xr*.62), fw=.08+fwidth(rd)*.9, k=mix(es*es*.8,smoothstep(-fw*.4,fw,es-(1.-rd)*1.02)*smoothstep(.02,.24,es),smoothstep(3.,.5,pix))*ar; o=mix(o,corEspuma(vP,vec2(0.),.12+.3*smoothstep(.75,1.,e),sol,ab,pix),k*.92); }
    if(ar>.01) o+=ardentiaAreia(p,e,f,m,pix)*ar;
    gl_FragColor=vec4(finish(o,vP),1.); }`;
  const material = new K.ShaderMaterial({ uniforms: U, vertexShader: vert, fragmentShader: frag });
  const a = terreno.area, lim = (x, z, T) => { const q = terreno.faixa(x, z, T); if (q[1] < -1.2) return null; q[1] += 14; return Math.max(Math.abs(x), Math.abs(z)) > terreno.mundo.longe.raio ? null : q; };
  const m = criaMalha(K, material, { cel, niveis, ox: a.x0, oz: a.z0, lim }), relva = criaRelva(K, luz, terreno); m.ordem(2); m.malha.name = 'chao'; /* depois de arvore, casa e gente: o chao e o shader mais caro e so pinta o que sobrou a vista */ if (relva) m.malha.add(relva.malha);
  return { ...m, relva, atualiza(cam, chao, altPx) { relva?.atualiza(cam, altPx); return m.atualiza(cam, chao); } };
}
