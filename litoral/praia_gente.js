// Gente. Um so desenho por nivel de detalhe: corpo, cabelo e roupa saem de uma textura conforme o tipo de cada pessoa, e o esqueleto anima no shader.
import { texGLSL } from './praia_lotes.js';
import { CORPOS, CORPOS_GZ } from './praia_corpos.js';
import { PAI, OSSOS, assaPoses } from './praia_poses.js';
import { ondasGLSL } from './motor/ondas.js';

export const TIPO = Object.fromEntries(CORPOS.tipos.map((n, i) => [n, i])), CABELO = Object.fromEntries(CORPOS.cabelos.map((n, i) => [n, i])), ROUPA = (tipo, q) => CORPOS.roupas.findIndex(r => r[0] === tipo && r[1] === q);
export const TRAJE = { sunga: 0, biquini: 1, maio: 2, bermuda: 3, lycra: 4, camiseta: 5, canga: 6, vestido: 7, faixa: 8 };
export const TEX_GENTE = 10;

async function abre() {
  const s = atob(CORPOS_GZ), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
// Le os corpos, monta a textura deles, assa as poses e devolve o que os materiais precisam.
export async function carregaGente(K, respira) {
  const buf = await abre(), C = CORPOS, T = C.tipos.length, blocos = []; let tot = 0; await respira();
  const V = (Tipo, o, n) => new Tipo(buf, o, n), niveis = C.niveis.map(N => {
    const nv = N.nv, can = V(Int16Array, N.can, nv * 3), jw = V(Uint8Array, N.jw, nv * 2), off = V(Int16Array, N.off, nv * T * 3), nor = V(Int8Array, N.nor, nv * T * 4), idx = V(Uint16Array, N.i, N.tri * 3), n = { nv, can, jw, off, nor, idx, base: [tot, 0, 0], q: [nv, 0, 0] }; blocos.push([tot, nv * T, 2, i => [off[i * 3] / 16000, off[i * 3 + 1] / 16000, off[i * 3 + 2] / 16000, 0, nor[i * 4] / 127, nor[i * 4 + 1] / 127, nor[i * 4 + 2] / 127, nor[i * 4 + 3] / 127]]); tot += nv * T * 2;
    ['cab', 'roupa'].forEach((k, c) => { const P = N[k]; if (!P) return; const m = P.t * 3, S = P.uni.length, I = V(Uint16Array, P.i, S * m), p = V(Int16Array, P.p, P.n * 3), a = V(Int8Array, P.m, P.n * 4), w = V(Uint8Array, P.w, P.n * 4); n.base[c + 1] = tot; n.q[c + 1] = m; n[k] = { p, I, m, w }; blocos.push([tot, S * m, 3, i => { const v = I[i], j = w[v * 4]; return [p[v * 3] / 16000, p[v * 3 + 1] / 16000, p[v * 3 + 2] / 16000, w[v * 4 + 2], a[v * 4] / 127, a[v * 4 + 1] / 127, a[v * 4 + 2] / 127, a[v * 4 + 3] / 127, j, w[v * 4 + 1] / 255, 0, 0]; }]); tot += S * m * 3; }); return n; });
  const LG = 1024, h = Math.ceil(tot / LG), d = new Float32Array(LG * h * 4); for (const [ini, n, , f] of blocos) { let o = ini * 4; for (let i = 0; i < n; i++) { const a = f(i); for (let k = 0; k < a.length; k++) d[o++] = a[k]; if (!(i & 4095)) await respira(); } }
  const tC = new K.DataTexture(d, LG, h, K.RGBAFormat, K.FloatType); tC.needsUpdate = true;
  const n2 = niveis[2], poses = await assaPoses(C, t => { const o = new Float32Array(n2.nv * 3), j = new Uint8Array(n2.nv), w = new Float32Array(n2.nv); for (let i = 0; i < n2.nv; i++) { for (let k = 0; k < 3; k++) o[i * 3 + k] = n2.off[(t * n2.nv + i) * 3 + k] / 16000; j[i] = n2.jw[i * 2]; w[i] = n2.jw[i * 2 + 1] / 255; } return { o, j, w }; }, respira);
  const tP = new K.DataTexture(poses.d, poses.L, poses.H, K.RGBAFormat, K.FloatType); tP.needsUpdate = true;
  const geos = niveis.map(N => { const nT = N.nv + N.q[1] + N.q[2], pos = new Float32Array(nT * 3), aV = new Float32Array(nT * 4), idx = new Uint16Array(N.idx.length + N.q[1] + N.q[2]); for (let i = 0; i < N.nv; i++) { for (let k = 0; k < 3; k++) pos[i * 3 + k] = N.can[i * 3 + k] / 16000; aV.set([i, 0, N.jw[i * 2], N.jw[i * 2 + 1] / 255], i * 4); } let v = N.nv, q = N.idx.length; idx.set(N.idx); for (const c of [1, 2]) for (let i = 0; i < N.q[c]; i++) { aV.set([i, c, 0, 0], v * 4); idx[q++] = v++; }
    const g = new K.BufferGeometry(); g.setAttribute('position', new K.BufferAttribute(pos, 3)); g.setAttribute('aV', new K.BufferAttribute(aV, 4)); g.setIndex(new K.BufferAttribute(idx, 1)); return g; });
  await respira(); return { C, niveis, geos, poses, uniforms: { tCorpo: { value: tC }, tPose: { value: tP }, uCabeca: { value: C.cabeca.map(a => new K.Vector4(...a)) }, uEscalaT: { value: poses.escala } } };
}

// Altura da onda neste ponto, pela mesma conta do mar. Se o motor mudar a assinatura, fica agua parada em vez de shader quebrado.
export const alturaOnda = /Onda\s+onda\(vec2 p, float D, bool pinta\)/.test(ondasGLSL) ? 'float alturaOnda(vec2 p, float D){ return onda(p,D,false).h; }' : 'float alturaOnda(vec2 p, float D){ return 0.; }';

// Ate onde a lingua de agua chega agora na areia, pela mesma conta da lambida do motor. dt adianta o relogio.
const temLambida = ['float ondaFase(vec2 p, float D)', 'float ondaForca(vec2 p, float i)', 'float arco(vec2 p, float n)'].every(k => ondasGLSL.includes(k));
export const frenteAgua = temLambida ? `float frenteAgua(vec2 o, float dt){ float fz=ondaFase(o,0.)+dt/8.2, i=floor(fz), q=fz-i, R=-9.; for(int k=0;k<4;k++){ float j=i-float(k), u=(q+float(k)-.12)/1.12; if(u>1.) continue; float a=(2.6+10.5*ondaForca(o,j)+2.2*dado1(ivec2(int(j),5)))*(.30+.85*arco(o/27.+j*7.31,j)); R=max(R,a*(u<0.?-1.:u<.30?sin(u*5.236):cos((u-.30)*2.244))); } return R; }` : 'float frenteAgua(vec2 o, float dt){ return 4.+3.*sin((uTime+dt)*.76+o.y*.05); }';

// Onde cada pessoa esta e em que quadro do movimento. A sombra, as coisas na mao e a luzinha do celular usam a mesma conta.
// Texel 7 (mov): 0 parado | 1 anda na linha d'agua | 2 boia na agua | 3 quem o JS leva | 4 pula a onda | 5 vai ate ali, fica e volta | 6 surfa | 7 roda | 8 calcadao e ciclovia | 9 foge da espuma | 13 desce no bodyboard | 14 pelada | 16 dentro de um barco
// Texel 8: vai embora (T, x, z, segundos de caminhada). Texel 9: chega (T, x, z, segundos). T e o relogio do voo: a praia esvazia e enche a pe, sem ninguem sumir no ar.
export const pessoaGLSL = (terreno, R) => { const C = R.poses.clipes, c = n => `vec2(${C[n].ini}.,${C[n].n}.)`; return `

#define SO_AREA
  ${terreno.glsl} ${ondasGLSL} ${alturaOnda} ${frenteAgua}
  uniform highp sampler2D tPose,tOrla; // tOrla: 0 e 1 linha d'agua (ponto, rumo), 2 e 3 avenida, 4 e 5 quem o JS leva, 6 e 7 barcos
  uniform vec4 uAsa,uAsaV,uOrla,uVia,uGesto,uDia,uAlvo,uMira;
  // uOrla, uVia: pontos, passo, folga nas pontas e (na via) meio da ciclovia. uGesto: atencao, fracao que reage de longe, raio, festa. uDia: relogio do voo, roupa branca, pulo junto, fase do pulo. uAlvo: pano de pouso (x, z, alcance, festa ali). uMira: para onde o povo olha na festa
  #define RP ${R.poses.R}
  vec4 pose(int l, int k){ return texelFetch(tPose,ivec2((l%8)*32+k,l/8),0); }
  vec3 giraQ(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
  vec4 junta(vec4 a, vec4 b){ return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz)); }
  // a, b, f: quadros do movimento. ra, rb, rf, kr: segundo movimento e quanto dele. anda: metros andados (roda de bicicleta). vivo: 0 some. olha: giro da cabeca. solto: 1 leva a prancha na mao
  struct Gente { vec3 pe; float ang; int a,b; float f; int ra,rb; float rf,kr,modo,esc; int tipo; vec3 cima; float anda,vivo,solto; vec2 olha; };
  vec4 naOrla(float s, int l, vec4 O){ float q=clamp(s/O.y,0.,O.x-1.001); int i=int(q); return mix(texelFetch(tOrla,ivec2(i,l),0),texelFetch(tOrla,ivec2(i+1,l),0),q-float(i)); }
  vec4 rumoOrla(float s, int l, vec4 O){ return texelFetch(tOrla,ivec2(int(clamp(s/O.y+.5,0.,O.x-1.)),l),0); }
  float volta(float a){ return mod(a+3.14159265,6.2831853)-3.14159265; }
  // Quanto a asa chama daqui (x) e se ela esta em cima, a menos de 25 m (y). Fica um tempo depois que passou.
  vec2 atento(vec2 p){ vec2 a=uAsa.xz, b=a-uAsaV.xz*3.2, d=b-a; float t=clamp(dot(p-a,d)/max(dot(d,d),1e-3),0.,1.), l=length(p-a-d*t); return uGesto.x*(1.-.8*t*t)*vec2(smoothstep(uGesto.z,uGesto.z*.55,l),smoothstep(31.,22.,l)); }
  // pelada: a bola passeia pelo campo e cada um corre para onde ela estava ha pouco
  vec2 bolaP(float t, float s){ return vec2(10.5*(.62*sin(.53*t+s*40.)+.38*sin(.97*t+s*71.)),5.2*(.55*sin(.71*t+s*23.)+.45*sin(1.31*t+s*57.))); }
  vec2 jogaP(vec4 m, float t, float s, float eu){ vec2 k=bolaP(t-.3-.6*fract(eu*5.3),s), o=vec2(cos(eu*40.),sin(eu*40.)); return mix(m.yz,k+o*(1.2+2.4*fract(eu*3.7)),m.w); }
  Gente pessoa(int i){
    vec4 g0=GEN_(i,0), g1=GEN_(i,1), g2=GEN_(i,2), g4=GEN_(i,4), g6=GEN_(i,6), g7=GEN_(i,7), g8=GEN_(i,8), g9=GEN_(i,9); Gente g; g.pe=g0.xyz; g.ang=g0.w; g.tipo=int(g2.x+.5); g.esc=g2.y; g.cima=vec3(0.,1.,0.); g.anda=0.; g.vivo=1.; g.solto=0.; g.olha=vec2(0.); g.kr=0.; g.modo=g4.z;
    float rit=g1.z, fas=g1.w, sem=g4.w, T=uDia.x, duplo=0., f2=0.; vec4 l=vec4(g1.xy,g4.xy); vec2 l2=vec2(0.), base=vec2(float(g.tipo*RP),0.); int mv=int(g7.x+.5), fl=int(g6.y+.5); bool chao=g6.w>.5;
    if(mv==1||mv==8){ // anda na regua; quem passeia para um pouco, olha, segue
      vec4 O=mv==1?uOrla:uVia; int L=mv==1?0:2; float R=O.y*(O.x-1.)-2.*O.z, w=.17+.13*fract(sem*9.1), pausa=g7.z<2.?.6*fract(sem*5.7):0., dist=g7.z*(uTime+pausa*sin(uTime*w+sem*50.)/w), u=mod(g7.y+dist,2.*R), s=O.z+(u<R?u:2.*R-u), v=u<R?1.:-1., d=g7.w; vec4 o=naOrla(s,L,O), t=rumoOrla(s,L+1,O)*v;
      if(mv==8) d=d>50.?-(O.w+(d-100.)*v):-min(d+.12*sin(s*.11+sem*40.),t.z*v); else d+=.9*sin(s*.09+sem*40.); // na via o numero e metros do eixo para o mar; quem pedala fica na sua mao
      vec2 p=o.xy+o.zw*d; g.pe=vec3(p.x,groundAt(p),p.y); g.ang=atan(t.x,t.y); g.anda=dist; fas+=dist*rit/g7.z; rit=0.; }
    else if(mv==5){ // vai ate la, fica um pouco, volta. Texel 5: quadro + ritmo/10, quadros, espera la, espera aqui
      vec4 g5=GEN_(i,5); vec2 D_=g7.yz-g0.xz; float len=length(D_), tv=len/g7.w, to=2.*tv+g5.z+g5.w, u=mod(uTime+sem*911.,to), k=u<tv?u/tv:u<tv+g5.z?1.:max(1.-(u-tv-g5.z)/tv,0.); bool vai=u<tv, vem=u>tv+g5.z&&k>0.;
      vec2 t=D_/len, p=g0.xz+D_*k+vec2(-t.y,t.x)*sin(k*len*.16+sem*9.)*.7*sin(3.14159*k); g.pe=vec3(p.x,groundAt(p),p.y); g.anda=len*k;
      if(vai||vem){ g.ang=atan(t.x,t.y)+(vai?0.:3.14159)+.25*cos(k*len*.16+sem*9.)*sin(3.14159*k); fas+=len*k*(vai?1.:-1.)*rit/g7.w; rit=0.; } else if(k>.5){ l.xy=vec2(floor(g5.x),g5.y); rit=fract(g5.x)*10.; } else { l.xy=base+${c('relaxado')}; rit=.11; } }
    else if(mv==7){ float a=g7.w+g7.z*uTime, R=g7.y*(1.+.20*sin(a*2.+sem*30.)+.10*sin(a*3.3)), da=sign(g7.z); vec2 e=vec2(cos(a),sin(a)), p=g0.xz+e*R; g.pe=vec3(p.x,groundAt(p),p.y); g.ang=atan(-e.y*da,e.x*da); }
    else if(mv==4){ // espera a onda e pula com ela: a mesma fase do mar
      float D=-shoreAt(g0.xz), fz=ondaFase(g0.xz,D), n=floor(fz), tj=(fz-n-.055-.02*sem)*9.4, fo=ondaForca(g0.xz,n), h=alturaOnda(g0.xz,D); g.pe.y=max(groundAt(g0.xz),h-g7.y); g.ang+=.30*sin(uTime*.23+sem*30.);
      if(tj>0.&&tj<1.){ duplo=smoothstep(0.,.14,tj)*smoothstep(1.,.86,tj); l2=base+${c('pula')}; f2=.28+.70*tj; g.pe.y+=sin(3.14159*tj)*.34*smoothstep(.10,.45,fo)*(.7+.6*sem)*g.esc; } }
    else if(mv==9){ vec4 o=naOrla(g7.y,0,uOrla); float R=frenteAgua(o.xy,0.), v=(frenteAgua(o.xy,.18)-frenteAgua(o.xy,-.18))/.36, d=clamp(R+.55+g7.z,.4,22.); vec2 p=o.xy+o.zw*d+rumoOrla(g7.y,1,uOrla).xy*(.8*sin(uTime*.31+sem*20.)); g.pe=vec3(p.x,groundAt(p),p.y); vec2 t=v>0.?o.zw:-o.zw; g.ang=atan(t.x,t.y); duplo=smoothstep(.45,.95,abs(v)); l2=base+${c('corre')}; f2=fract(fas+sem+uTime*clamp(abs(v)*.55,.9,1.9)); }
    else if(mv==6){ // desce a onda: acha a crista desta onda e corre de lado na frente dela; depois rema de volta e espera sentado
      vec4 o=naOrla(g7.y,0,uOrla); vec2 p=o.xy-o.zw*55.; float ph=uTime/8.2+g7.z*8., u=ph-8.*floor(ph/8.), no=ondaFase(p,0.)-uTime/8.2, i0=floor(uTime/8.2-u+4.33+no+.5), D=100.*(exp((4.33-u)/6.25)-1.), s=g7.y+g7.w*24.*min(u,3.2), ang; bool desce_=u<3.2;
      if(desce_){ for(int n=0;n<2;n++){ o=naOrla(s,0,uOrla); p=o.xy-o.zw*D; no=ondaFase(p,0.)-uTime/8.2; D=100.*(exp((i0+.13-uTime/8.2-no)/6.25)-1.); } D=clamp(D-1.6,3.,120.); vec2 t=normalize(rumoOrla(s,1,uOrla).xy*g7.w*.82+o.zw*.57); ang=atan(t.x,t.y); }
      else { float q=clamp((u-3.4)/4.,0.,1.); s=g7.y+g7.w*76.8*(1.-q); D=mix(23.,99.,q); o=naOrla(s,0,uOrla); ang=atan(-o.z,-o.w); l.xy=u<7.4?g4.xy:base+${c('pranchaSenta')}; }
      p=o.xy-o.zw*D; float h=alturaOnda(p,D); g.pe=vec3(p.x,h+.03,p.y); g.ang=ang; chao=false; if(desce_) g.cima=normalize(vec3(o.z,1.6,o.w)); }
    else if(mv==13){ // bodyboard: pega a espuma, vem de barriga ate a areia, levanta e volta andando com a prancha na mao
      vec4 o=naOrla(g7.y,0,uOrla); vec2 p=o.xy-o.zw*13.; float t=uTime/8.2, ph=t+g7.z*4., u=ph-4.*floor(ph/4.), no=ondaFase(p,0.)-t, i0=floor(t-u+1.494+no+.5), D=100.*(exp(min((i0+.10-t-no)/6.25,1.))-1.), fim=i0+.10-no-.10, tw=t-fim, s=g7.y+g7.w*min(u,1.6)*3.;
      if(tw<0.){ D=mix(27.,max(D,1.6),smoothstep(0.,.45,u)); o=naOrla(s,0,uOrla); p=o.xy-o.zw*D; g.pe=vec3(p.x,alturaOnda(p,D)+.05,p.y); g.ang=atan(o.z,o.w)-g7.w*.35; }
      else { float dw=1.6+tw*12.3; D=min(dw,27.); s=mix(g7.y+g7.w*4.8,g7.y,clamp((D-1.6)/20.,0.,1.)); o=naOrla(s,0,uOrla); p=o.xy-o.zw*D; g.pe=vec3(p.x,max(groundAt(p),alturaOnda(p,D)-1.05*g.esc*g7.w*g7.w),p.y); g.solto=1.; g.ang=atan(-o.z,-o.w); l.xy=base+(dw<27.?${c('anda')}:${c('aguaPe')}); if(dw<27.){ fas=dw*.906/(g.esc*(g.tipo>6?.62:.95)); rit=0.; } else rit=.22; } chao=false; }
    else if(mv==14){ float a=sin(g0.w), b=cos(g0.w), s=g0.y; vec2 q=jogaP(g7,uTime,s,sem), v=(jogaP(g7,uTime+.14,s,sem)-q)/.14, k=bolaP(uTime,s)-q; vec2 p=g0.xz+vec2(b*q.x+a*q.y,b*q.y-a*q.x); g.pe=vec3(p.x,groundAt(p),p.y); float ve=length(v); vec2 t=v+normalize(k+vec2(1e-3))*.8; g.ang=atan(b*t.x+a*t.y,b*t.y-a*t.x); duplo=smoothstep(.5,1.7,ve); l2=base+${c('corre')}; f2=fract(sem*17.+uTime*(1.15+.3*sem)); }
    else if(mv==3){ vec4 a=texelFetch(tOrla,ivec2(int(g7.y+.5),4),0), b=texelFetch(tOrla,ivec2(int(g7.y+.5),5),0); g.pe=a.xyz; g.ang=a.w; l.xy=b.xy; rit=0.; fas=b.z; }
    else if(mv==16){ int v=int(g7.y+.5); vec4 a=texelFetch(tOrla,ivec2(v,6),0), b=texelFetch(tOrla,ivec2(v,7),0); vec3 u=normalize(vec3(b.x,1.,b.y)); float s=sin(a.w), k=cos(a.w); vec3 z=normalize(cross(vec3(k,0.,-s),u)), x=cross(u,z); g.pe=a.xyz+x*g0.x+u*g0.y+z*g0.z; g.ang=a.w+g0.w; g.cima=u; g.vivo=b.w; chao=false; fas+=b.z; }
    if(mv==2){ float h=alturaOnda(g.pe.xz,-shoreAt(g.pe.xz)); g.pe.y=g7.y>5.?h-.03:max(groundAt(g.pe.xz),h-g7.y); g.ang+=.35*sin(uTime*.21+sem*30.); }
    // chega e vai embora a pe
    if(T<g9.x+g9.w||T>g8.x){ bool vai=T>g8.x; vec2 A=vai?g.pe.xz:g9.yz, B=vai?g8.yz:g.pe.xz, D_=B-A; float dt=vai?T-g8.x:T-g9.x, k=clamp(dt/(vai?g8.w:g9.w),0.,1.), len=max(length(D_),.1); vec2 t=D_/len, p=A+D_*k+vec2(-t.y,t.x)*sin(k*len*.13+sem*9.)*.9*sin(3.14159*k); g.pe=vec3(p.x,max(groundAt(p),-1.05*g.esc),p.y); g.anda=k*len; chao=false; mv=1;
      float a=atan(t.x,t.y)+.2*cos(k*len*.13+sem*9.)*sin(3.14159*k), q=vai?smoothstep(0.,1.1,dt):smoothstep(0.,1.2,g9.w-dt); g.vivo=dt<0.?0.:vai?smoothstep(1.,.988,k):smoothstep(0.,.012,k); g.ang+=volta(a-g.ang)*q; l2=base+${c('anda')}; f2=fract(fas+k*len*.906/(g.esc*(g.tipo>6?.62:.95))); duplo=q; if(q>=1.){ l.xy=l2; fas=f2; rit=0.; duplo=0.; } }
    if(chao) g.cima=groundUp(g.pe.xz);
    float q=fract(fas+uTime*rit); if(abs(l.x-base.x-${C.viraCanga.ini}.)<.5) q=q<.44?0.:q<.50?(q-.44)*6.25:q<.94?.40:.5+(q-.94)*6.; q*=l.y; int k=int(q); // quem toma sol fica parado e se vira de uma vez
    g.f=q-float(k); if(l.y<2.5) g.f=g.f*g.f*(3.-2.*g.f); g.a=int(l.x+.5)+k; g.b=int(l.x+.5)+(k+1>=int(l.y+.5)?0:k+1);
    if(duplo>0.){ g.kr=duplo; g.modo=1.; float q2=fract(f2)*l2.y; int m=int(q2); g.rf=q2-float(m); g.ra=int(l2.x+.5)+m; g.rb=int(l2.x+.5)+(m+1>=int(l2.y+.5)?0:m+1); }
    else if(g.modo>.5&&uGesto.x+uGesto.w+uAlvo.w>.001){ vec2 at=atento(g.pe.xz); float hs=fract(sem*7.31), k2=clamp(at.x*1.35-sem*.35,0.,1.)*step(hs,mix(uGesto.y,.97,at.y)), fe=clamp(uGesto.w*1.6-sem*.6,0.,1.); k2=max(k2,clamp(at.y*1.5-sem*.4,0.,1.)*step(hs,.97)); if((fl&64)>0) k2=max(k2,clamp(uAlvo.w*1.7-sem*.7,0.,1.)); bool ceu=fe>k2; k2=max(k2,fe); g.kr=k2*k2*(3.-2.*k2);
      vec3 av=(ceu?uMira.xyz:uAsa.xyz)-g.pe-vec3(0.,1.45*g.esc,0.); float al=volta(atan(av.x,av.z)-g.ang), cab=max(smoothstep(.02,.5,at.x*(1.-.3*sem)),fe);
      if(g.kr>.001){ float q2=fract(fas+uTime*(1.15+.5*sem))*l.w; int m2=int(q2); g.rf=q2-float(m2); g.ra=int(l.z+.5)+m2; g.rb=int(l.z+.5)+(m2+1>=int(l.w+.5)?0:m2+1); float lim=g.modo<1.5?3.2:g.modo<2.5?.0:.55, a=clamp(al,-lim,lim)*g.kr; g.ang+=a; al-=a; }
      if(g6.w<.5&&abs(al)<2.6) g.olha=vec2(clamp(al,-1.05,1.05),clamp(atan(av.y,length(av.xz)),-.2,.75)*(1.-.75*g.kr))*cab*smoothstep(2.6,1.9,abs(al)); } // antes do braco, a cabeca acompanha
    if(uDia.z>0.&&mv!=16&&abs(g4.z-1.)<.5) g.pe.y+=max(0.,sin(3.14159*fract(uDia.w+.09*sem)))*.26*uDia.z*smoothstep(-.1,.9,fract(sem*3.3))*g.esc; // a contagem: o povo inteiro pula junto, um por segundo
    g.esc*=g.vivo; return g;
  }
  void osso1(int j, int a, int b, float f, out vec4 q, out vec3 t){ q=pose(a,j*2); t=pose(a,j*2+1).xyz;
  #ifndef RIGIDO
    vec4 q1=pose(b,j*2); if(dot(q,q1)<0.) q1=-q1; q=normalize(mix(q,q1,f)); t=mix(t,pose(b,j*2+1).xyz,f);
  #endif
  }
  void osso(Gente g, int j, out vec4 q, out vec3 t){ osso1(j,g.a,g.b,g.f,q,t);
    if(g.kr>.001){ float k=g.kr; vec4 q2; vec3 t2; osso1(j,g.ra,g.rb,g.rf,q2,t2); if(g.modo>1.5&&g.modo<2.5){ if(j<3||j>9) k=0.; else t2+=pose(g.a,5).xyz-pose(g.ra,5).xyz; } if(dot(q,q2)<0.) q2=-q2; q=normalize(mix(q,q2,k)); t=mix(t,t2,k); }
    if(j==3&&(g.olha.x!=0.||g.olha.y!=0.)){ vec2 a=g.olha*.5; q=junta(junta(vec4(0.,sin(a.x),0.,cos(a.x)),vec4(-sin(a.y),0.,0.,cos(a.y))),q); } }
  // do corpo para o mundo
  mat4 mundoDe(Gente g){ float s=sin(g.ang), c=cos(g.ang); vec3 u=g.cima, fz=normalize(cross(vec3(c,0.,-s),u)), fx=cross(u,fz); return mat4(vec4(fx*g.esc,0.),vec4(u*g.esc,0.),vec4(fz*g.esc,0.),vec4(g.pe,1.)); }
`; };

const pinta = `
  float bd(float d){ return clamp(.5-d/max(fwidth(d),1e-5),0.,1.); } // borda nitida em qualquer distancia
  float eli(vec2 p, vec2 r){ return (length(p/r)-1.)*min(r.x,r.y); }
  // Roupa de banho desenhada no corpo em repouso: a linha do pano nao depende da malha. x: quanto cobre, y: 0 peca de cima, 1 de baixo
  vec2 roupa(vec3 p, int tr){
    float X=abs(p.x), y=p.y, f=step(0.,p.z), braco=step(.185,X)*step(.75,y)*step(y,1.5), tb=dot(vec2(X-.180,y-1.424),vec2(.641,-.766))/.29; if(braco>.5&&tr!=4&&tr!=5) return vec2(0.);
    float cava=mix(.800+(X-.02)*.60-y,.815+(X-.030)*1.08-y,f)*.72, cos_=y-(.957-.012*f), baixo=max(cos_,cava), cor=1., d=9.;
    if(tr==0) d=max(y-.968,.842-X*.22-y);
    else if(tr==1||tr==6||tr==8){ d=tr==6?max(y-.965,.44-y):baixo; float c=tr==8?max(abs(y-1.283)-.050,-1.):max(max(1.232-y,(y-1.372+abs(X-.084)*1.86)*.47),-p.z+.01); c=min(c,max(abs(y-1.236)-.0055,X-.2)); if(tr!=8) c=min(c,max(max(abs(X-.084+max(y-1.36,0.)*.40)-.0048,1.33-y),y-1.475)); if(c<d){ d=c; cor=0.; } }
    else if(tr==2){ float dec=mix(1.215+X*X*7.,1.292+X*X*6.5,f); d=max(max(y-min(dec,1.352),cava),-1.); d=min(d,max(max(abs(X-.092)-.010,1.25-y),y-1.462)); cor=0.; }
    else if(tr==3) d=max(y-.985,.575-y);
    else if(tr==4){ float c=braco>.5?tb-.98-.9*step(.5,fract(p.x*0.+.3)):max(.955-y,y-1.492); d=max(y-.985,.60-y); if(braco>.5||y>.955){ d=c; cor=0.; } }
    else if(tr==5){ float c=braco>.5?(tb-.60)*.29:max(.93-y,y-1.480+f*max(0.,.05-X)*.8); d=max(y-.985,.575-y); if(braco>.5||y>.93){ d=c; cor=0.; } }
    else if(tr==7){ d=max(y-1.362,.665-y); d=min(d,max(max(abs(X-.088)-.007,1.34-y),y-1.465)); cor=0.; }
    return vec2(bd(d),cor);
  }
  vec3 estampa(vec3 a, vec3 b, vec2 u, float s){ float k=floor(s*9.); if(k<4.) return a; if(k<5.) return mix(a,b,bd(abs(fract(u.y*13.)-.5)*.077-.019)); if(k<6.) return mix(a,b,bd(abs(fract(u.x*15.)-.5)*.067-.017)); if(k<8.){ float v=vale(u*22.+s*90.), w=vale(u*34.+s*50.+7.); return mix(mix(a,b,smoothstep(.52,.58,v)),vec3(.82,.76,.58),smoothstep(.66,.70,w)*.8); } return mix(a,b,smoothstep(.02,-.02,u.y-.80)); }
`;

export function materialGente(K, luz, terreno, tab, U, R, nivel) {
  const N = R.niveis[nivel], b = N.base, q = N.q, longe = nivel >= 2;
  return luz.material({
    uniforms: { GEN: tab.uniforme, ...R.uniforms, ...U, ...(terreno.uniforms ?? {}) },
    vertex: {
      pars: `${longe ? '#define RIGIDO' : ''}
      ${texGLSL} ${tab.glsl} ${pessoaGLSL(terreno, R)} uniform highp sampler2D tCorpo; uniform vec4 uCabeca[${R.C.tipos.length}]; uniform float uPx; attribute float aId; attribute vec4 aV; varying vec3 vB; varying vec3 vAS; flat out vec3 fPe,fA,fB,fCa; flat out vec4 fK; const int PAI[16]=int[16](${PAI.join()});
      vec4 corpo(int i){ return texelFetch(tCorpo,ivec2(i&1023,i>>10),0); }`,
      main: `
      int i=int(aId+.5); Gente g=pessoa(i); vec4 g2=GEN_(i,2), g3=GEN_(i,3), g5=GEN_(i,5), g6=GEN_(i,6); int peca=int(aV.y+.5), v=int(aV.x+.5), jn; float pw; vec4 A,B; vB=position; float parte=0.; bool nada=false;
      if(peca==0){ int e=${b[0]}+(g.tipo*${q[0]}+v)*2; A=corpo(e); B=corpo(e+1); jn=int(aV.z+.5); pw=aV.w; }
      ${q[1] ? `else if(peca==1){ int st=int(floor(g2.z+.5)); nada=st<0; int e=${b[1]}+(max(st,0)*${q[1]}+v)*3; A=corpo(e); B=corpo(e+1); vB=A.xyz; vec4 h=uCabeca[g.tipo]; A.xyz=h.xyz+A.xyz*h.w; jn=3; pw=1.; }` : ''}
      ${q[2] ? `else { int st=int(floor(g2.w+.5)); nada=st<0; int e=${b[2]}+(max(st,0)*${q[2]}+v)*3; A=corpo(e); B=corpo(e+1); vec4 C=corpo(e+2); parte=A.w; jn=int(C.x+.5); pw=C.y; vB=vec3(A.x+(jn==10?.1:jn==13?-.1:0.),A.y+(jn>=10?.9:jn==4||jn==7?1.4:jn==2?1.2:1.),A.z); }` : ''}
      vec4 qp,qf; vec3 tf,tp; osso(g,jn,qf,tf); 
      ${longe ? 'if(pw<.5) osso(g,PAI[jn],qf,tp);' : 'if(pw<.997){ osso(g,PAI[jn],qp,tp); if(dot(qp,qf)<0.) qp=-qp; qf=normalize(mix(qp,qf,pw)); }'}
      transformed=nada?tf:tf+giraQ(qf,A.xyz); objectNormal=giraQ(qf,B.xyz); m=mundoDe(g); w=m*vec4(transformed,1.);
      ${nivel === 3 ? 'float gros=max(uPx*length(cameraPosition-w.xyz)*.55-.05,0.); w.xyz+=normalize(mat3(m)*objectNormal)*gros;' : ''}
      vec3 cx=g5.xyz-w.xyz; float so=0.; if(g5.w>0.&&(int(g6.y+.5)&32)==0){ float t=dot(cx,uSun); vec3 dd=cx-uSun*t; so=smoothstep(g5.w*1.0,g5.w*.86,length(dd))*step(0.,t); }
      vAS=vec3(clamp(B.w*1.15-.05,0.,1.),so,g.pe.y); fPe=abreCor(g3.x); fA=abreCor(g3.y); fB=abreCor(g3.z); fCa=abreCor(g3.w); if((int(g6.y+.5)&128)>0){ vec3 br=vec3(.80,.79,.76)*(.86+.14*fract(g2.y*91.)); fA=mix(fA,br,uDia.y); fB=mix(fB,br,uDia.y*.9); } fK=vec4(g6.x,g6.y,g6.z,float(peca)+parte*.1+fract(g6.x)*0.); vE.x=GEN_(i,4).w; vE.z=0.;`,
    },
    fragment: {
      pars: `varying vec3 vB; varying vec3 vAS; flat in vec3 fPe,fA,fB,fCa; flat in vec4 fK; float pele,brilho; ${pinta}`,
      paint: `
      int peca=int(fK.w+.02), tr=int(fK.x+.5), fl=int(fK.y+.5); float sem=vE.x; pele=0.; brilho=fK.z*.6; ao=mix(1.,vAS.x,.85);
      if(peca==0){ c=fPe; pele=1.; vec3 h=vB-vec3(0.,1.662,.006); float X=abs(h.x);
        ${longe ? '' : `c*=1.-.10*smoothstep(.02,.0,abs(vB.y-1.06)*.5+abs(vB.x))*step(0.,vB.z); c=mix(c,c*vec3(1.10,.80,.74),.55*smoothstep(1.50,1.60,vB.y)*smoothstep(.02,.08,h.z)*smoothstep(.02,.05,X)*smoothstep(.0,-.03,h.y));`}
        vec2 rp=roupa(vB,tr); if(rp.x>0.){ vec3 t=rp.y<.5?estampa(fA,fB,vB.xy+vB.z*.3,fract(sem*7.13)):estampa(tr==4||tr==5?fB:fA,tr==4||tr==5?fA:fB,vB.xy+vB.z*.3,fract(sem*5.31)); c=mix(c,t,rp.x); pele=1.-rp.x; }
        if(vB.y>1.5){ float z=h.z, ln=z>.02?mix(.004,.064,smoothstep(.02,.088,z)):mix(.004,-.066,smoothstep(.01,-.085,z)); float cb=(fl&1)>0?0.:smoothstep(-.004,.006,h.y-ln); c=mix(c,fCa,cb*((fl&2)>0?.62:.96)); pele*=1.-cb;
          ${longe ? '' : `if(z>.02){ if((fl&8)>0){ float b=smoothstep(-.012,-.032,h.y)*(1.-.6*smoothstep(.016,.010,abs(h.y+.052))*smoothstep(.024,.018,X))*smoothstep(.0,.03,z); c=mix(c,fCa*1.1,b*.72); }
            if((fl&4)>0){ float o_=max(abs(h.y-.004)-.0165+.006*smoothstep(.02,.0,X),X-.069); float k=bd(o_); c=mix(c,vec3(.012,.012,.014),k); pele*=1.-k; brilho=mix(brilho,1.,k); }
            else { float o_=smoothstep(1.25,.75,length((vec2(X-.031,h.y-.003))/vec2(.0135,.0062))); c=mix(c,vec3(.018,.012,.010),o_*.88); c=mix(c,mix(c,fCa,.75),smoothstep(1.2,.7,length(vec2(X-.032,h.y-.021+X*.05)/vec2(.018,.0038)))); c*=1.-.22*smoothstep(1.6,.8,length(vec2(X-.031,h.y-.004)/vec2(.021,.014))); }
            c=mix(c,c*vec3(.92,.52,.50),smoothstep(1.2,.7,length(vec2(X,h.y+.052)/vec2(.0215,.0062)))); }`} }
      }
      else if(peca==1){ c=fCa; ${longe ? '' : 'float fio=vale(vec2(atan(vB.x,vB.z)*9.,vB.y*26.)); c*=.70+.6*fio;'} if((fl&16)>0){ c=fB; ${longe ? '' : 'c*=.90+.20*step(.5,fract(vB.y*95.+length(vB.xz)*60.)); if(vB.y>.036&&vB.y<.056&&length(vB.xz)<.105) c=mix(c,fA,.85);'} } brilho=(fl&16)>0?.02:.18+.4*fK.z; }
      else { float parte=fract(fK.w)*10.; int pt=int(parte+.5); c=pt==0?estampa(tr==5?fB:fA,tr==5?fA:fB,vB.xy+vB.z*.3,fract(sem*5.31)):estampa(fA,fB,vB.xy+vB.z*.3,fract(sem*7.13)); brilho=.03+.4*fK.z; ${longe ? '' : 'c*=.90+.18*vale(vec2(vB.x*26.+vB.z*22.,vB.y*9.));'} }`,
      light: `
      e*=1.-.88*vAS.y; float l=dot(n,uSun), va=max(-dot(n,r),0.), fr=1.-va, ct=max(dot(r,uSun),0.); fr*=fr*fr;
      vec3 df=mix(vec3(max((l+.10)/1.10,0.)),vec3(max((l+.26)/1.26,0.),max((l+.10)/1.10,0.),max(l,0.)),pele);
      vec3 o=c*(e*df+ambient(vP,n,open.y*(1.-.35*vAS.y))*ao);
      vec3 hh=normalize(uSun-r); float g_=mix(.16,1.,brilho); o+=e*pow(max(dot(n,hh),0.),mix(14.,120.,g_))*mix(.030,.55,g_*g_)*step(0.,l)*(.35+.65*fr)*2.;
      o+=mix(c,vec3(1.),.10)*e*fr*ct*ct*.62*smoothstep(-.7,.25,l)*ao; // beirada acesa contra o sol
      if(brilho>.15){ vec3 q=reflect(r,n); o=mix(o,skyAt(vec3(q.x,abs(q.y)+.02,q.z)),brilho*(.03+.5*fr)); }`,
    },
  });
}
