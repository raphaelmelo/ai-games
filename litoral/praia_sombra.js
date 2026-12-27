// Sombra comprida de tudo o que esta em pe na areia. Um pano fino colado no chao, alinhado ao sol, que MULTIPLICA o que ja esta desenhado:
// a areia continua aparecendo por baixo. A forma nao vem de imagem: cada ponto do chao pergunta se a reta ate o sol passa pelo objeto.
import { texGLSL } from './praia_lotes.js';
import { guardaSolGLSL } from './praia_guardasol.js';
import { pessoaGLSL } from './praia_gente.js';

const comum = `
  float seg(vec2 p, vec2 a, vec2 b){ vec2 v=b-a, w=p-a; return length(w-v*clamp(dot(w,v)/max(dot(v,v),1e-6),0.,1.)); }
  // Quanto escurecer: a razao entre a areia na sombra e a mesma areia ao sol, ja com nevoa e exposicao. Assim o decalque some na distancia e onde o sol nem chega.
  vec3 escurece(vec3 p, vec3 n, vec3 luzDoSol, float ceu){ vec3 a=vec3(.52,.42,.31), e=uSunColor*(sunAt(p+n*.05)*max(dot(n,uSun),0.)), b=ambient(p,n,1.); return finish(a*(e*luzDoSol+b*ceu),p)/max(finish(a*(e+b),p),vec3(1e-3)); }
  vec2 contraSol(){ return -normalize(uSun.xz); } float cota(){ return length(uSun.xz)/max(uSun.y,.12); }
`;
export function materialSombra(K, luz, terreno, op) {
  return new K.ShaderMaterial({
    uniforms: { ...luz.uniforms, ...(terreno.uniforms ?? {}), ...op.uniforms }, transparent: true, depthWrite: false, side: K.DoubleSide,
    blending: K.CustomBlending, blendEquation: K.AddEquation, blendSrc: K.ZeroFactor, blendDst: K.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: `${luz.glsl}\n#define SO_AREA\n${terreno.glsl} ${texGLSL} ${comum} ${op.pars} attribute float aId; varying vec3 vQ,vNq;
      vec3 noChao(vec2 p){ float y=groundAt(p); vec3 q=vec3(p.x,y,p.y); return q+vec3(0.,.022+distance(cameraPosition,q)*.0007,0.); }
      void main(){ vec2 p; ${op.vertice} vec3 q_=noChao(p); vQ=vec3(p.x,groundAt(p),p.y); vNq=groundUp(p); gl_Position=projectionMatrix*viewMatrix*vec4(q_,1.); }`,
    fragmentShader: `${luz.glsl} ${comum} ${op.parsF} varying vec3 vQ,vNq; void main(){ vec3 sol=vec3(1.); float ceu=1.; vec3 q=vQ; ${op.pinta} gl_FragColor=vec4(escurece(q,normalize(vNq),sol,ceu),1.); }`,
  });
}
// Tira de chao: x de -1 a 1 na largura, y de 0 a 1 no comprimento
export function tira(K, n, m = 1) {
  const P = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) P.push(i / m * 2 - 1, j / n, 0);
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i; I.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); }
  const g = new K.BufferGeometry(); g.setAttribute('position', new K.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); return g;
}

export function sombraGuardaSol(K, luz, terreno, tab, U) {
  return materialSombra(K, luz, terreno, {
    uniforms: { SOL: tab.uniforme, ...U },
    pars: `${tab.glsl} ${guardaSolGLSL} flat out vec3 fPe,fJ,fC,fE,fX,fT; flat out vec2 fR;`,
    vertice: `int i=int(aId+.5); vec3 pe,eixo; float haste,R,giro,ar; guardaSol(i,pe,haste,eixo,R,giro,ar); R=max(R*mix(1.,.15,gsFecha),1e-3); vec4 cor=SOL_(i,2);
      vec3 X=normalize(vec3(eixo.y,-eixo.x,0.)), Z=cross(X,eixo); fX=X*cos(giro)+Z*sin(giro); fPe=pe; fJ=pe+vec3(0.,haste*.62,0.); fC=fJ+eixo*(haste*.38); fE=eixo; fR=vec2(R,haste); vec3 A=abreCor(cor.x), B=abreCor(cor.y); int pad=int(cor.z+.5); fT=pad==0?A:mix(A,B,.42);
      vec2 a=contraSol(), l=vec2(-a.y,a.x); float k=cota(), alto=fC.y-pe.y, ini=-R*.8, fim=alto*k+dot(eixo.xz,a)*haste*.38+R*(1.05+.40*k*.5); float desvio=dot(fC.xz-pe.xz,l);
      p=pe.xz+(a*mix(ini,fim,position.y)+l*(position.x*max(R*1.06,.06)+desvio*smoothstep(0.,.5,position.y)))*step(.02,gsVivo);`,
    parsF: `flat in vec3 fPe,fJ,fC,fE,fX,fT; flat in vec2 fR;`,
    pinta: `float R=fR.x, dn=dot(uSun,fE), s=-9., t=0.; vec3 Z=cross(fX,fE);
      if(dn>.04){ t=dot(fC-q,fE)/dn; vec3 p=q+uSun*t-fC, dh=(uSun-fE*dn)/dn; for(int k=0;k<4;k++){ float y=float(k)*.27; vec3 v=p+dh*(y*.40*R); float a=atan(dot(v,Z),dot(v,fX)), oc=.92388/cos(mod(a,.785398)-.392699); s=max(s,R*pow(1.-y,.571)*mix(oc,1.,y)-length(v)); } }
      float pen=.010+max(t,0.)*.0055+fwidth(s)*.6, pano=smoothstep(-pen,pen,s); vec2 pj=fJ.xz-uSun.xz*((fJ.y-q.y)/uSun.y), pc=fC.xz-uSun.xz*((fC.y-q.y)/uSun.y);
      float px=max(length(fwidth(q.xz)),1e-3)*.75, d=min(seg(q.xz,fPe.xz,pj),seg(q.xz,pj,pc)), hs=clamp((.0145+px*.5-d)/px,0.,1.)*min(1.,.029/px);
      sol=mix(vec3(1.),fT*fT*.06+fT*.09,pano)*(1.-hs); float w=length(q.xz-fPe.xz)/R; ceu=1.-.26*exp(-w*w*1.6)-.10*exp(-w*w*40.);`,
  });
}

// Sombra de gente: cada membro vira uma capsula deitada no chao pela luz. Acompanha o gesto, porque le o mesmo esqueleto.
export function sombraGente(K, luz, terreno, tab, U, R, longe) {
  return materialSombra(K, luz, terreno, {
    uniforms: { GEN: tab.uniforme, ...R.uniforms, ...U },
    pars: `${longe ? '#define RIGIDO' : ''}
      ${tab.glsl} ${pessoaGLSL(terreno, R)} uniform vec4 uCabeca[${R.C.tipos.length}]; flat out vec4 fS[${longe ? 2 : 9}]; flat out vec4 fG; flat out float fF;
      vec2 deita(vec3 p, float y){ return p.xz-uSun.xz*((p.y-y)/max(uSun.y,.12)); }`,
    vertice: `int i=int(aId+.5); Gente g=pessoa(i); mat4 M=mundoDe(g); vec2 S[18]; vec4 q; vec3 t,t2; float y0=g.pe.y; vec2 a=contraSol(), l=vec2(-a.y,a.x); vec4 cb=uCabeca[g.tipo];
      #define PT(k,v) S[k]=deita((M*vec4(v,1.)).xyz,y0)
      ${longe ? `osso(g,3,q,t); vec3 c=t+giraQ(q,cb.xyz*.85); PT(0,c); osso(g,0,q,t); PT(1,t); osso(g,12,q,t); PT(2,t); osso(g,15,q,t); PT(3,t); const int N=4;`
        : `osso(g,3,q,t); PT(4,t); vec3 c=t+giraQ(q,cb.xyz); PT(6,c); osso(g,0,q,t); PT(5,t);
      for(int s=0;s<2;s++){ int b=4+3*s, p=10+3*s; osso(g,b,q,t); PT(s,t); osso(g,b+1,q,t); PT(7+s,t); osso(g,b+2,q,t2); PT(9+s,t2+normalize(t2-t)*(.105*cb.w)); osso(g,p,q,t); PT(2+s,t); osso(g,p+1,q,t); PT(11+s,t); osso(g,p+2,q,t); PT(13+s,t); PT(15+s,t+giraQ(q,vec3(s==0?.03:-.03,-.055,.16)*cb.w)); } S[17]=S[6]; const int N=18;`}
      vec2 mi=vec2(1e9), ma=vec2(-1e9); for(int k=0;k<N;k++){ vec2 v=vec2(dot(S[k]-g.pe.xz,l),dot(S[k]-g.pe.xz,a)); mi=min(mi,v); ma=max(ma,v); } mi-=.17*g.esc; ma+=.17*g.esc; vec2 u=mix(mi,ma,vec2(position.x*.5+.5,position.y));
      p=g.pe.xz+l*u.x+a*u.y; for(int k=0;k<${longe ? 2 : 9};k++) fS[k]=vec4(S[k*2],S[k*2+1]); fG=vec4(g.pe.xz,y0,g.esc*cb.w); fF=mix(.5,1.,smoothstep(3.,13.,shoreAt(g.pe.xz)));`,
    parsF: `flat in vec4 fS[${longe ? 2 : 9}]; flat in vec4 fG; flat in float fF; float cap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 v=b-a, w=p-a; float h=clamp(dot(w,v)/max(dot(v,v),1e-6),0.,1.); return mix(ra,rb,h)-length(w-v*h); }`,
    pinta: `vec2 p=q.xz+uSun.xz*((fG.z-q.y)/max(uSun.y,.12)); float k=fG.w, px=max(length(fwidth(q.xz)),1e-3)*.7, s=-9.; ${longe ? 'float e=max(px*.45-.05,0.); s=max(cap(p,fS[0].xy,fS[0].zw,.105*k+e,.150*k+e),max(cap(p,fS[0].zw,fS[1].xy,.10*k+e,.045*k+e),cap(p,fS[0].zw,fS[1].zw,.10*k+e,.045*k+e)));'
      : `vec2 sE=fS[0].xy,sD=fS[0].zw,hE=fS[1].xy,hD=fS[1].zw,pc=fS[2].xy,pv=fS[2].zw,cb=fS[3].xy;
      s=max(cap(p,sE,hE,.070*k,.085*k),cap(p,sD,hD,.070*k,.085*k)); s=max(s,cap(p,pc,pv,.085*k,.125*k)); s=max(s,cap(p,pc,cb,.052*k,.105*k)); s=max(s,cap(p,sE,sD,.060*k,.060*k));
      s=max(s,max(cap(p,sE,fS[3].zw,.050*k,.040*k),cap(p,sD,fS[4].xy,.050*k,.040*k))); s=max(s,max(cap(p,fS[3].zw,fS[4].zw,.040*k,.032*k),cap(p,fS[4].xy,fS[5].xy,.040*k,.032*k)));
      s=max(s,max(cap(p,hE,fS[5].zw,.088*k,.056*k),cap(p,hD,fS[6].xy,.088*k,.056*k))); s=max(s,max(cap(p,fS[5].zw,fS[6].zw,.056*k,.036*k),cap(p,fS[6].xy,fS[7].xy,.056*k,.036*k))); s=max(s,max(cap(p,fS[6].zw,fS[7].zw,.038*k,.032*k),cap(p,fS[7].xy,fS[8].xy,.038*k,.032*k)));`}
      float alto=max(dot(q.xz-fG.xy,contraSol()),0.)/cota(), w=.008+.012*alto+px*.5; float c=smoothstep(-w,w,s); sol=vec3(1.-c*fF); ceu=1.-.34*exp(-dot(q.xz-fG.xy,q.xz-fG.xy)/(.09*k*k));`,
  });
}

// Sombra de coisa feita de caixas (cadeira, caixa termica, carrinho, quiosque, torre): a reta do chao ao sol corta alguma delas?
// Tabela por tipo: ate 10 caixas, cada uma com centro, meio tamanho e giro em volta de x.
export function sombraCaixas(K, luz, terreno, tab, gente, U, R, formas) {
  return materialSombra(K, luz, terreno, {
    uniforms: { COI: tab.uniforme, GEN: gente.uniforme, ...R.uniforms, tCaixas: { value: formas.caixas }, ...U },
    pars: `#define RIGIDO
      ${tab.glsl} ${gente.glsl} ${pessoaGLSL(terreno, R)} uniform highp sampler2D tCaixas; flat out vec4 fO; flat out vec2 fT;`,
    vertice: `int i=int(aId+.5); vec4 a0=COI_(i,0), a1=COI_(i,1), a4=COI_(i,4); a1.y*=clamp((uDia.x-a4.x)*1.8,0.,1.)*clamp((a4.y-uDia.x)*2.2,0.,1.); if(a4.z>.5&&a4.z<2.5||a1.z<-1.5) a1.y=0.; if(a1.z>-.5){ Gente g=pessoa(int(a1.z+.5)); a1.y*=g.vivo; a0=vec4((mundoDe(g)*vec4(a0.xyz,1.)).xyz,g.ang+a0.w); a0.y=min(a0.y,g.pe.y+a0.y*0.+COI_(i,0).y); } int tp=int(a1.x+.5); vec4 lim=texelFetch(tCaixas,ivec2(0,tp),0); float esc=a1.y, y0=a0.y; vec2 a=contraSol(), l=vec2(-a.y,a.x); float k=cota(); vec2 mi=vec2(1e9), ma=vec2(-1e9); float sn=sin(a0.w), cs=cos(a0.w);
      if(esc<=0.) lim=vec4(0.); for(int z=0;z<8;z++){ vec3 c=vec3((z&1)==0?-lim.x:lim.x,(z&2)==0?0.:lim.y,(z&4)==0?-lim.z:lim.z)*esc; vec2 r=vec2(cs*c.x+sn*c.z,cs*c.z-sn*c.x)-uSun.xz*(c.y/max(uSun.y,.12)), v=vec2(dot(r,l),dot(r,a)); mi=min(mi,v); ma=max(ma,v); } if(esc>0.){ mi-=.06; ma+=.06; } vec2 u=mix(mi,ma,vec2(position.x*.5+.5,position.y)); p=a0.xz+l*u.x+a*u.y; fO=a0; fT=vec2(a1.x,max(esc,.01));`,
    parsF: `uniform highp sampler2D tCaixas; flat in vec4 fO; flat in vec2 fT;`,
    pinta: `int tp=int(fT.x+.5); float n=texelFetch(tCaixas,ivec2(0,tp),0).w, sn=sin(fO.w), cs=cos(fO.w), px=max(length(fwidth(q.xz)),1e-3)*.7, tot=0.; vec3 r=(q-fO.xyz)/fT.y, S=vec3(cs*uSun.x-sn*uSun.z,uSun.y,cs*uSun.z+sn*uSun.x); r=vec3(cs*r.x-sn*r.z,r.y,cs*r.z+sn*r.x);
      for(int b=0;b<10;b++){ if(float(b)>=n) break; vec4 c=texelFetch(tCaixas,ivec2(1+b*2,tp),0), h=texelFetch(tCaixas,ivec2(2+b*2,tp),0); float s=sin(h.w), o=cos(h.w); vec3 p=r-c.xyz, d=S; p.yz=vec2(o*p.y+s*p.z,o*p.z-s*p.y); d.yz=vec2(o*d.y+s*d.z,o*d.z-s*d.y);
        vec3 id=1./(d+sign(d)*1e-4+vec3(1e-6)), t0=-(p*id), dt=abs(id)*(h.xyz+px*.25), ta=t0-dt, tb=t0+dt; float e=min(min(tb.x,tb.y),tb.z)-max(max(ta.x,ta.y),ta.z), alto=max(min(min(tb.x,tb.y),tb.z),0.)*S.y; float w=.012+.016*alto+px*1.2; tot=max(tot,c.w*smoothstep(-w*.2,w,e*.6)*step(0.,min(min(tb.x,tb.y),tb.z))); }
      sol=vec3(1.-tot); vec2 m=abs(r.xz)/max(texelFetch(tCaixas,ivec2(0,tp),0).xz,vec2(.05)); ceu=1.-.30*smoothstep(1.25,.6,max(m.x,m.y));`,
  });
}
