// Mata Atlantica dos morros, coqueiros e chapeus-de-sol da orla.
// Tres niveis: arvore com tufo de folha de verdade, a mesma arvore mais leve, e um cartao assado dela (com normal e fundo) dai ate o fim da area.
import { abreOficina } from './cenario_oficina.js';
import { criaLotes, saidaDeLote, respiro, aquece } from './cenario_lotes.js';
import { espalhaMata } from './cenario_plantio.js';

export const ESPECIES = ['redondaA', 'redondaB', 'redondaC', 'miudaA', 'miudaB', 'guarda', 'emergente', 'palmito', 'embauba', 'manaca', 'moita', 'buganvilia', 'amendoeira', 'coqueiroA', 'coqueiroB', 'palmeironaA', 'palmeironaB', 'palmeirinha'];
// quanto do alcance do nivel de perto cada especie usa: folha de palmeira custa caro e a fila da orla tem centenas
const PERTO = { palmeironaA: .52, palmeironaB: .52, coqueiroA: .8, coqueiroB: .8, palmeirinha: .42, buganvilia: .7, moita: .8 };
// w da instancia: raio (6 bits), giro (6), tom (5), especie (resto). Cabe exato num float.
export const empacota = (raio, giro, tom, esp) => Math.min(63, Math.max(0, Math.round((raio - 1.5) / .12))) + 64 * (Math.floor(giro / (Math.PI * 2) * 64) & 63) + 4096 * Math.min(31, Math.max(0, Math.round(tom * 31))) + 131072 * esp;

const ABRE = `
  attribute vec4 aI;
  void abre(vec4 I, out float raio, out float ang, out float tom, out float esp){ float q=floor(I.w+.5); raio=1.5+mod(q,64.)*.12; q=floor(q/64.); ang=mod(q,64.)*.09817477; q=floor(q/64.); tom=mod(q,32.)/31.; esp=floor(q/32.); }
  float ac(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float alt1(vec4 I){ return .86+.32*ac(I.xz); }`;

// Luz da folhagem, a mesma de perto e de longe. q: lugar dentro da copa (esfera unitaria); su: direcao do sol nesse espaco, por metro.
// O sol gasta-se atravessando a propria copa; o que passa sai amarelo-verde pelo outro lado, e a borda contra o sol acende.
const LUZ_FOLHA = `
  vec3 folhagem(vec3 c, vec3 n, vec3 p, vec3 r, vec3 q, vec3 su, float k, float ao, float tr){
    float a=dot(su,su), b=dot(q,su), g=dot(q,q)-1., t=max((-b+sqrt(max(b*b-a*g,0.)))/a,0.);
    float fora=sunAt(p+uSun*(t+1.4)), passa=exp(-t*k), d=dot(n,uSun), contra=max(dot(r,uSun),0.), c4=contra*contra; c4*=c4;
    vec3 S=uSunColor*fora*passa; float ab=ceuAberto(p+vec3(0.,.8,0.));
    vec3 o=c*S*clamp((d+.18)/1.18,0.,1.)*mix(.55,1.,ao);
    float flor=smoothstep(.0,.05,c.b-c.g*.85); vec3 fo=mix(vec3(c.g*.66,c.g*1.18,c.b*.55),c*.95,flor); tr=max(tr,flor*.6); o+=fo*S*tr*(.16+1.5*c4)*clamp(.72-.55*d,.1,1.2)*mix(.35,1.,ao);
    o+=c*ambient(p,n,ab*(.25+.75*ao))*ao;
    float fr=1.-max(-dot(n,r),0.); fr*=fr; fr*=fr; float br=max(dot(n,normalize(uSun-r)),0.); br*=br; br*=br; br*=br; br*=br;
    o+=(S*(br*.11+fr*contra*.05)+skyAt(normalize(vec3(n.x,abs(n.y)+.15,n.z)),5.)*fr*.045*ab)*ao;
    return o; }
  // variacao de pe para pe: do verde fundo ao amarelado, e uma ou outra copa trocando folha
  vec3 tinta(vec3 c, float tom, float s, float so){ float flor=smoothstep(.0,.06,c.b-c.g*.8); vec3 v=mix(vec3(.55,.70,.95),vec3(1.95,1.38,.80),tom)*(.74+.52*fract(s*7.31)); v=mix(v,vec3(2.3,.95,.9),step(.975,fract(s*3.77))*.8*so); return c*mix(v,vec3(.9+.3*fract(s*5.1)),flor); }`;

export async function criaMata(ctx) {
  const { K, luz, terreno } = ctx, U = luz.uniforms, leve = luz.nivel < 2, sopra = respiro(8), grupo = new K.Group(); grupo.name = 'mata';
  const NE = ESPECIES.length, t0 = performance.now();
  const [of, plantio] = await Promise.all([abreOficina({ lado: leve ? 256 : 512, vistas: 8, px: leve ? 48 : 80, SS: leve ? 3 : 4, especies: ESPECIES }), ctx.plantio ?? espalhaMata(ctx, { ESPECIES, empacota, sopra })]);
  const tOf = performance.now() - t0;

  // texturas: uma camada por folha e uma por especie
  const pilha = (d, w, n, rep) => { const t = new K.DataArrayTexture(d, w, w, n); t.format = K.RGBAFormat; t.type = K.UnsignedByteType; t.wrapS = t.wrapT = rep ? K.RepeatWrapping : K.ClampToEdgeWrapping; t.minFilter = K.LinearMipmapLinearFilter; t.magFilter = K.LinearFilter; t.generateMipmaps = true; t.anisotropy = rep ? 4 : 1; t.needsUpdate = true; return t; };
  const CW = of.vistas * of.px, cA = new Uint8Array(CW * CW * 4 * NE), cB = new Uint8Array(CW * CW * 4 * NE); of.especies.forEach((e, i) => { cA.set(e.cartao.a, i * CW * CW * 4); cB.set(e.cartao.b, i * CW * CW * 4); });
  const uF = { uFA: { value: pilha(of.folhaA, of.lado, of.camadas, true) }, uFB: { value: pilha(of.folhaB, of.lado, of.camadas, true) }, uCA: { value: pilha(cA, CW, NE, false) }, uCB: { value: pilha(cB, CW, NE, false) }, uCarga: { value: of.especies.map(e => new K.Vector4(e.centro, e.meia, e.R, e.k)) }, uCopaE: { value: of.especies.map(e => new K.Vector4(e.copa[0], e.copa[1], e.copa[2], e.alt)) }, uFaixa: { value: new K.Vector4(90, 280, 4000, .16) }, uVentoF: { value: 1 } };
  await sopra();

  const BALANCO = `
  // vento do mar: a copa inteira cede devagar, o tufo treme depressa
  vec3 vento(vec3 p, vec3 raiz, float f){ float a=uTime*.9+dot(raiz.xz,vec2(.021,.034)), raj=.55+.45*sin(uTime*.31+dot(raiz.xz,vec2(.006,-.009))); float s=sin(a)+.5*sin(a*2.3+1.7); vec2 d=vec2(.82,-.32)*(s*.085+.05)*raj*max(p.y-raiz.y,0.)*.11; float tr=uTime*4.1+dot(p.xz,vec2(1.7,2.3))+p.y*1.9; return p+vec3(d.x*f*3.+sin(tr)*.030*f*raj,(cos(tr*1.21)*.035)*f*raj,d.y*f*3.+cos(tr*.87)*.030*f*raj)*uVentoF; }`;
  // ---- perto e meio: malha com tufos
  const malhaDe = (e, i, perto) => { const g = perto ? e.perto : e.medio, ib = new K.InterleavedBuffer(g.v, 14), b = new K.BufferGeometry(); b.setAttribute('position', new K.InterleavedBufferAttribute(ib, 3, 0)); b.setAttribute('normal', new K.InterleavedBufferAttribute(ib, 3, 3)); b.setAttribute('uv', new K.InterleavedBufferAttribute(ib, 2, 6)); b.setAttribute('aF', new K.InterleavedBufferAttribute(ib, 3, 8)); b.setAttribute('aC', new K.InterleavedBufferAttribute(ib, 3, 11)); b.setIndex(new K.BufferAttribute(g.ix, 1)); return b; };
  const doc = (perto, e) => luz.material({
    side: K.DoubleSide, alphaToCoverage: luz.nivel > 0, uniforms: { ...uF, uE: { value: new K.Vector4(e.copa[1], e.copa[0], e.copa[2], e.k) }, uP: { value: new K.Vector4(/^(manaca|buganvilia)/.test(e.nome) ? .55 : /^(coqueiro|palm)/.test(e.nome) ? .52 : 1, /^(redonda|miuda|guarda|emergente)/.test(e.nome) ? 1 : 0, PERTO[e.nome] ?? 1, 0) } },
    vertex: { pars: `${ABRE} attribute vec3 aF,aC; uniform vec4 uE,uP,uFaixa; uniform float uVentoF; varying vec3 vK,vSu; varying vec4 vF; varying vec2 vTroca; varying float vTr; ${BALANCO}`,
      main: `float raio,ang,tom,esp; abre(aI,raio,ang,tom,esp); float s1=raio/uE.x, sy=mix(s1,1.,.35)*alt1(aI), co=cos(ang), se=sin(ang); vec3 cen=aI.xyz+vec3(0.,uE.y*sy,0.);
        m=mat4(co*s1,0.,-se*s1,0., 0.,sy,0.,0., se*s1,0.,co*s1,0., aI.xyz,1.); w=m*vec4(transformed,1.); w.xyz=vento(w.xyz,aI.xyz,aF.z);
        vK=(transformed-vec3(0.,uE.y,0.))/vec3(uE.x,uE.z,uE.x); vSu=vec3(co*uSun.x-se*uSun.z,uSun.y,se*uSun.x+co*uSun.z)/vec3(uE.x*s1,uE.z*sy,uE.x*s1); vF=vec4(aF.xy,tom,ac(aI.xz+3.1)); vC=aC; vTr=uP.x;
        float d=distance(uOlho,cen), px_=uFaixa.x*uP.z; vTroca=${perto ? 'vec2(smoothstep(px_*(1.-uFaixa.w*.5),px_,d),1.)' : 'vec2(smoothstep(uFaixa.y*(1.-uFaixa.w*.5),uFaixa.y,d),smoothstep(px_*(1.-uFaixa.w),px_*(1.-uFaixa.w*.5),d))'}; if(vTroca.x>=1.||vTroca.y<=0.) w=vec4(uOlho,1.);` },
    fragment: { pars: `precision highp sampler2DArray; uniform sampler2DArray uFA,uFB; uniform vec4 uE,uP; varying vec3 vK,vSu; varying vec4 vF; varying vec2 vTroca; varying float vTr; float aF; ${LUZ_FOLHA}`,
      paint: `float ru=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(ru<vTroca.x||ru>=vTroca.y) discard;
        float cam=floor(vF.x+.5); bool op=cam>31.5; if(op) cam-=32.; vec2 tq=vE.xy*${of.lado}.; vec2 d1=dFdx(tq), d2=dFdy(tq); float lod=.5*log2(max(max(dot(d1,d1),dot(d2,d2)),1e-6)); vec2 tu=op?vE.xy:clamp(vE.xy,.004,.996); vec4 A=texture(uFA,vec3(tu,cam),-.6), B=texture(uFB,vec3(tu,cam),-.4);
        float al=A.a*(1.+max(lod-.6,0.)*.22), fw=max(fwidth(al),.03); aF=op?1.:clamp((al-.45)/fw+.5,0.,1.); if(aF<${luz.nivel > 0 ? '.06' : '.5'}) discard;
        n=normalize(vN); vec3 p1=dFdx(vP), p2=dFdy(vP), T=p1*d2.y-p2*d1.y, Bt=p2*d1.x-p1*d2.x; float dt=max(dot(T,T),dot(Bt,Bt)); vec2 e2=(B.xy*2.-1.)*(op&&cam<8.?.5:.95); if(dt>0.) n=normalize(n+(T*e2.x+Bt*e2.y)*inversesqrt(dt));
        bool pau=B.a<.12; vec3 bruto=A.rgb*A.rgb*vC; c=pau?bruto:tinta(bruto,vF.z,vF.w,uP.y); ao=vF.y*B.z;`,
      light: `vec3 o; if(pau){ float so=sunAt(vP+n*.4)*exp(-max(1.-dot(vK,vK),0.)*1.2); o=c*(uSunColor*so*max(dot(n,uSun),0.)+ambient(vP,n,open.y*ao)*ao); } else o=folhagem(c,n,vP,r,vK,vSu,uE.w,ao,vTr);`, alpha: 'aF' },
  });
  const nivelDe = (perto, cap) => of.especies.map((e, i) => { const o = saidaDeLote(K, malhaDe(e, i, perto), doc(perto, e), cap); o.meio = e.copa[0]; if (perto) o.k1 = PERTO[e.nome] ?? 1; else o.k0 = PERTO[e.nome] ?? 1; o.malha.name = `${e.nome} ${perto ? 'perto' : 'meio'}`; grupo.add(o.malha); return o; });
  const S0 = nivelDe(true, 96), S1 = nivelDe(false, 384); await sopra();

  // ---- longe: um cartao por arvore, misturando as tres vistas assadas mais proximas
  const quad = new K.BufferGeometry(); quad.setAttribute('position', new K.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); quad.setAttribute('normal', new K.BufferAttribute(new Float32Array(12), 3)); quad.setAttribute('uv', new K.BufferAttribute(new Float32Array(8), 2)); quad.setIndex([0, 1, 2, 2, 1, 3]);
  const NV = of.vistas, tres = luz.nivel > 0;
  const matL = luz.material({
    alphaToCoverage: luz.nivel > 0, uniforms: uF, side: K.DoubleSide,
    vertex: { pars: `${ABRE} uniform vec4 uCarga[${NE}],uCopaE[${NE}],uFaixa; flat varying vec4 vPeso,vD0; flat varying vec3 vSu,vRa,vE1,vE2; flat varying vec2 vGiro; varying vec4 vUa; varying vec2 vUb; varying vec3 vLo; flat varying float vTroca;
      vec3 meioOcta(vec2 e){ vec2 t=vec2(e.x+e.y,e.x-e.y)*.5; return normalize(vec3(t.x,max(1.-abs(t.x)-abs(t.y),0.),t.y)); }
      vec2 naVista(vec3 d, vec3 olho, vec3 raio, out vec3 X, out vec3 Y){ X=normalize(cross(vec3(0.,1.,0.),d)); Y=cross(d,X); float t=-dot(olho,d)/min(dot(raio,d),-.02); vec3 q=olho+raio*t; return vec2(dot(q,X),dot(q,Y)); }`,
      main: `float raio,ang,tom,esp; abre(aI,raio,ang,tom,esp); int E=int(esp); vec4 G=uCarga[E], F=uCopaE[E]; float s1=raio/F.y, sy=mix(s1,1.,.35)*alt1(aI), co=cos(ang), se=sin(ang);
        vec3 o=uOlho-aI.xyz; o=vec3((co*o.x-se*o.z)/s1,o.y/sy,(se*o.x+co*o.z)/s1)-vec3(0.,G.x,0.); o/=G.y; vec3 d=normalize(o); d.y=max(d.y,.03); d=normalize(d); vec3 X=normalize(cross(vec3(0.,1.,0.),d)), Y=cross(d,X);
        vec3 v=X*position.x+Y*position.y, rd=v-o; vec2 e=d.xz/(abs(d.x)+abs(d.y)+abs(d.z)); e=vec2(e.x+e.y,e.x-e.y); vec2 g=(e*.5+.5)*${NV - 1}., i0=min(floor(g),vec2(${NV - 2}.)), f=g-i0; float lado=step(f.y,f.x);
        vec2 q0=i0, q1=i0+mix(vec2(0.,1.),vec2(1.,0.),lado), q2=i0+1.; vPeso=vec4(1.-max(f.x,f.y),abs(f.x-f.y),min(f.x,f.y),esp); vec3 X0,Y0,X1,Y1,X2,Y2; vec3 D0=meioOcta(q0/${NV - 1}.*2.-1.), D1=meioOcta(q1/${NV - 1}.*2.-1.), D2=meioOcta(q2/${NV - 1}.*2.-1.);
        vUa=vec4(naVista(D0,o,rd,X0,Y0),naVista(D1,o,rd,X1,Y1)); vUb=naVista(D2,o,rd,X2,Y2); vE1=vec3(q0,q1.x); vE2=vec3(q1.y,q2); vD0=vec4(d,ac(aI.xz+3.1)); vLo=v;
        vGiro=vec2(co,se); vRa=vec3(s1,sy,tom); vSu=vec3(co*uSun.x-se*uSun.z,uSun.y,se*uSun.x+co*uSun.z)/vec3(F.y*s1,F.z*sy,F.y*s1);
        vec3 l=(v*G.y+vec3(0.,G.x,0.))*vec3(s1,sy,s1); w=vec4(aI.xyz+vec3(co*l.x+se*l.z,l.y,-se*l.x+co*l.z),1.); m=mat4(1.); objectNormal=vec3(0.,1.,0.);
        float di=distance(uOlho,aI.xyz+vec3(0.,F.x*sy,0.)); vTroca=smoothstep(uFaixa.y*(1.-uFaixa.w),uFaixa.y*(1.-uFaixa.w*.5),di)*(1.-smoothstep(uFaixa.z*.86,uFaixa.z,di)); if(vTroca<=0.) w=vec4(uOlho,1.);` },
    fragment: { pars: `precision highp sampler2DArray; uniform sampler2DArray uCA,uCB; uniform vec4 uCarga[${NE}],uCopaE[${NE}]; flat varying vec4 vPeso,vD0; flat varying vec3 vSu,vRa,vE1,vE2; flat varying vec2 vGiro; varying vec4 vUa; varying vec2 vUb; varying vec3 vLo; flat varying float vTroca; float aF,folhaL; vec3 pq,pm; float kk; ${LUZ_FOLHA}
      vec3 deocta(vec2 e){ e=e*2.-1.; vec3 n=vec3(e.x,1.-abs(e.x)-abs(e.y),e.y); if(n.y<0.) n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); return normalize(n); }
      void le(vec2 u, vec2 cel, float p, vec2 gx, vec2 gy, inout vec4 A, inout vec4 B, inout vec3 N){ if(p<.004||max(abs(u.x),abs(u.y))>.985) return; vec3 t=vec3((cel+u*.5+.5)/${NV}.,vPeso.w); vec4 a=textureGrad(uCA,t,gx,gy), b=textureGrad(uCB,t,gx,gy); float k=p*a.a; A.rgb+=a.rgb*k; A.a+=k; N+=deocta(b.xy)*k; B.zw+=b.zw*k; }`,
      paint: `float ru=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(ru>=vTroca) discard;
        vec4 A=vec4(0.), B=vec4(0.); vec3 N=vec3(0.); vec2 gx=dFdx(vUa.xy)*${(.5 / NV).toFixed(6)}, gy=dFdy(vUa.xy)*${(.5 / NV).toFixed(6)}; float lod=max(.5*log2(max(max(dot(gx,gx),dot(gy,gy)),1e-12))+${Math.log2(CW).toFixed(4)},0.); if(lod>4.){ float q=exp2(4.-lod); gx*=q; gy*=q; }
        ${tres ? 'le(vUa.xy,vE1.xy,vPeso.x,gx,gy,A,B,N); le(vUa.zw,vec2(vE1.z,vE2.x),vPeso.y,gx,gy,A,B,N); le(vUb,vE2.yz,vPeso.z,gx,gy,A,B,N);' : 'if(vPeso.x>vPeso.y&&vPeso.x>vPeso.z) le(vUa.xy,vE1.xy,1.,gx,gy,A,B,N); else if(vPeso.y>vPeso.z) le(vUa.zw,vec2(vE1.z,vE2.x),1.,gx,gy,A,B,N); else le(vUb,vE2.yz,1.,gx,gy,A,B,N);'}
        float al=A.a*(1.+min(lod,4.)*.16), fw=max(fwidth(al),.05); aF=clamp((al-.42)/fw+.5,0.,1.); if(aF<${luz.nivel > 0 ? '.06' : '.5'}) discard; float iv=1./max(A.a,1e-3); A.rgb*=iv; B*=iv; N=normalize(N);
        int E=int(vPeso.w+.5); vec4 G=uCarga[E], F=uCopaE[E]; vec3 l=vLo+vD0.xyz*(B.w*2.-1.-dot(vLo,vD0.xyz)); l=l*G.y+vec3(0.,G.x,0.); pq=(l-vec3(0.,F.x,0.))/vec3(F.y,F.z,F.y); kk=G.w; l*=vec3(vRa.x,vRa.y,vRa.x); // o ponto de verdade, tirado do fundo assado
        float per=smoothstep(3.2,1.2,lod); if(per>0.){ vec2 q=(vLo.xz+vLo.yy*vec2(.7,-.4))*G.y; float g1=texture(uRuido,q*.17+vD0.w*7.).b, g2=texture(uRuido,q*.41-vD0.w*3.).a; float g=(g1-.45)*1.5+(g2-.35)*1.1; A.rgb*=1.+.22*g*per; B.z*=clamp(1.+.55*g*per,.25,1.15); N=normalize(N+vec3(g1-.45,g2-.35,g1-g2)*.8*per); }
        n=normalize(vec3(vGiro.x*N.x+vGiro.y*N.z,N.y,-vGiro.y*N.x+vGiro.x*N.z)); vec3 lc=vLo*G.y*vec3(vRa.x,vRa.y,vRa.x)+vec3(0.,G.x*vRa.y,0.), dl=l-lc; pm=vP+vec3(vGiro.x*dl.x+vGiro.y*dl.z,dl.y,-vGiro.y*dl.x+vGiro.x*dl.z);
        vec3 cr=A.rgb*A.rgb; folhaL=smoothstep(.12,.34,(cr.g-max(cr.r,cr.b*1.2))/max(cr.g,1e-3)); c=mix(cr,tinta(cr,vRa.z,vD0.w,E<7?1.:0.),max(folhaL,smoothstep(.0,.05,cr.b-cr.g*.95))); ao=B.z;`,
      light: `vec3 o=folhagem(c,n,pm,r,pq,vSu,kk,ao,folhaL);`, alpha: 'aF' },
  });
  const longe = saidaDeLote(K, quad, matL, Math.max(1024, plantio.n)); longe.malha.name = 'mata cartoes'; longe.malha.renderOrder = 1; grupo.add(longe.malha);

  // ---- copas no mapa de altura: sao elas que sombreiam o chao, os predios e umas as outras
  { const an = 9, p = [0, 1, 0]; for (const [r, y] of [[.62, .80], [1, .12]]) for (let k = 0; k < an; k++) { const a = k / an * Math.PI * 2 + r; p.push(Math.cos(a) * r, y, Math.sin(a) * r); } const ix = []; for (let k = 0; k < an; k++) { const a = 1 + k, b = 1 + (k + 1) % an, c = a + an, d = b + an; ix.push(0, b, a, a, b, c, c, b, d); }
    const g = new K.InstancedBufferGeometry(); g.setAttribute('position', new K.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new K.BufferAttribute(new Float32Array(p.length), 3)); g.setIndex(ix); g.setAttribute('aI', new K.InstancedBufferAttribute(plantio.inst, 4)); g.instanceCount = plantio.n;
    // a mata do Maluf respeita o mesmo teto de sombra do relevo (mundo.sombraTeto); sem isso a copa la do alto apagava os primeiros 200 m da praia na hora dourada
    const tt = terreno.mundo?.sombraTeto, corta = tt ? `vY=mix(vY,min(vY,${(tt[3] + 3).toFixed(1)}),smoothstep(${tt[2].toFixed(1)},${(tt[2] * .75).toFixed(1)},distance(p.xz,vec2(${tt[0].toFixed(1)},${tt[1].toFixed(1)}))));` : '';
    const mt = new K.ShaderMaterial({ uniforms: { uCopaE: uF.uCopaE }, side: K.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: K.CustomBlending, blendEquation: K.MaxEquation, blendSrc: K.OneFactor, blendDst: K.OneFactor,
      vertexShader: `${ABRE} uniform vec4 uCopaE[${NE}]; varying float vY; void main(){ float raio,ang,tom,esp; abre(aI,raio,ang,tom,esp); vec4 F=uCopaE[int(esp)]; float s1=raio/F.y, sy=mix(s1,1.,.35)*alt1(aI); float pal=step(12.5,esp)+step(6.5,esp)*step(esp,8.5); vec3 q=position; float an=atan(q.z,q.x); q.xz*=mix(1.+.16*sin(an*3.+ac(aI.xz)*6.),esp>14.5?step(.45,ac(aI.zx+7.))*.42:.62,min(pal,1.)); vec3 p=aI.xyz+vec3(q.x*F.y*s1,(F.x+F.z*(q.y*1.0)-.35*F.z*min(pal,1.))*sy,q.z*F.y*s1); vY=p.y; ${corta} gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.); }`, fragmentShader: 'varying float vY; void main(){ gl_FragColor=vec4(vY,0.,0.,1.); }' });
    const s = new K.Mesh(g, mt); s.frustumCulled = false; luz.superficie?.(s, mt); }

  // ---- quem aparece em cada quadro
  const lotes = criaLotes(K, { inst: plantio.inst, grupo: plantio.grupo, grupos: NE, lado: 40, sobe: 26, desce: 2 }), F = uF.uFaixa.value, BASE = leve ? [30, 90, 1500] : [80, 210, 9000], LIMITE = leve ? 210e3 : 640e3; F.set(BASE[0], BASE[1], BASE[2], .16); U.uCopaPerto && (U.uCopaPerto.value = BASE[2] > 4000 ? 9000 : BASE[2] * .9);
  let esc = 1; const ult = new Float64Array(8).fill(1e9), dir = new K.Vector3(), numeros = { arvores: plantio.n, quadras: lotes.quadras, montagem: 0, oficina: Math.round(tOf), quadro: null, especies: Object.fromEntries(of.especies.map((e, i) => [e.nome, [e.perto.tri, e.medio.tri, plantio.conta[i]]])) };
  const forca = { nivel: null };
  const lista = cam => { const s = lotes.olha(cam); let tri = 0, ch = 0; for (let volta = 0; volta < 6; volta++) { const al = esc * (ctx.qualidade?.alcance ?? 1); F.x = forca.nivel === 0 ? 9e3 : forca.nivel > 0 ? .02 : BASE[0] * al; F.y = forca.nivel !== null && forca.nivel < 2 ? 1e4 : forca.nivel === 2 ? .03 : BASE[1] * al; lotes.peneira(cam, s, 0, F.x + 3, S0); lotes.peneira(cam, s, F.x * (1 - F.w) - 3, F.y + 3, S1); lotes.enche(s, F.y * (1 - F.w) - 3, F.z, [longe]); tri = longe.n * 2; for (const o of S0) tri += o.n * o.tri; for (const o of S1) tri += o.n * o.tri; if (tri > LIMITE && forca.nivel === null) { esc *= Math.max(.8, Math.sqrt(LIMITE / tri) * .98); continue; } if (tri < LIMITE * .82 && esc < 1 && volta === 0) esc = Math.min(1, esc * 1.03); break; }
    for (const o of S0) { o.fecha(); ch += o.malha.visible; } for (const o of S1) { o.fecha(); ch += o.malha.visible; } longe.fecha(); ch += longe.malha.visible; numeros.quadro = { triangulos: Math.round(tri), chamadas: ch, perto: S0.reduce((a, o) => a + o.n, 0), meio: S1.reduce((a, o) => a + o.n, 0), longe: longe.n, alcance: [Math.round(F.x), Math.round(F.y)] }; };
  await aquece(ctx, grupo, sopra); numeros.montagem = Math.round(performance.now() - t0);
  return { grupo, numeros, lotes, plantio, uniforms: uF, oficina: of, forca, refaz: () => ult.fill(1e9),
    atualiza(dt, c2, t) { const cam = c2?.camera ?? c2 ?? ctx.camera, p = cam.position; cam.getWorldDirection(dir); // refaz a lista so quando o olhar mudou o bastante
      if ((p.x - ult[0]) ** 2 + (p.y - ult[1]) ** 2 + (p.z - ult[2]) ** 2 < 4 && dir.x * ult[3] + dir.y * ult[4] + dir.z * ult[5] > .9998 && ult[6] === cam.fov && ult[7] === cam.aspect) return; ult[0] = p.x; ult[1] = p.y; ult[2] = p.z; ult[3] = dir.x; ult[4] = dir.y; ult[5] = dir.z; ult[6] = cam.fov; ult[7] = cam.aspect; cam.updateMatrixWorld(); lista(cam); } };
}
