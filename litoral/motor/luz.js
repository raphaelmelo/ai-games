// Uma luz so para tudo: ceu, sol, sombra, nevoa e exposicao. Todo material da cena sai daqui ou termina em finish().
import { TAB, elGLSL } from './atmosfera.js';
import { ruidoGLSL } from './ruido.js';

export function criaLuz(K, { nivel = 2 } = {}) {
  const v3 = (x = 0, y = 0, z = 0) => ({ value: new K.Vector3(x, y, z) }), num = v => ({ value: v }), tex = t => ({ value: t });
  const branco = new K.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), preto = new K.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); branco.needsUpdate = preto.needsUpdate = true;
  const semSombra = new K.DataTexture(new Float32Array([-1e3, 1, 0, 1]), 1, 1, K.RGBAFormat, K.FloatType); semSombra.needsUpdate = true;
  const ceuTab = new K.DataTexture(new Uint16Array(TAB.az * TAB.el * 4 * 4), TAB.az, TAB.el * 4, K.RGBAFormat, K.HalfFloatType); /* quatro andares: ar e poeira do sol, ar e poeira da lua */ ceuTab.minFilter = ceuTab.magFilter = K.LinearFilter;
  const uniforms = {
    uSun: v3(0, 1, 0), uSunColor: v3(5, 4, 3), uSolXZ: { value: new K.Vector2(0, -1) }, uTime: num(0), uExp: num(1), uOlho: v3(), uCeu: tex(ceuTab), uSH: { value: Array.from({ length: 9 }, () => new K.Vector3()) },
    uNevR: v3(), uNevM: v3(), uNevA: v3(), uNevExt: v3(), uNevK: num(1), uPoeiraG: num(.76), uChao: v3(.3, .3, .24),
    uPano: tex(preto), uPanoOn: num(0), uPanoGiro: num(0), uSombra: tex(semSombra), uSombraQ: { value: new K.Vector4(0, 0, 0, 0) }, uVento: { value: new K.Vector2() }, uRuido: tex(branco), uEspuma: tex(branco), uFundo: tex(preto), uFundoQ: { value: new K.Vector4(1, 1, .4, 9e4) },
    uAsaM: { value: new K.Matrix4() }, uAsaOn: num(0), uAsaCor: v3(),
    // hora do dia (dia.js) e virada (virada.js): nomes combinados em docs/SURPRESA.md; tudo neutro de dia
    uNoite: num(0), uAcende: num(0), uArdentia: num(0), uLuzRua: tex(preto), uLuzRuaQ: { value: new K.Vector4(0, 0, 0, 0) },
    uFogo: { value: Array.from({ length: 4 }, () => new K.Vector4()) }, uFogoCor: { value: Array.from({ length: 4 }, () => new K.Vector3()) }, uRastro: { value: Array.from({ length: 24 }, () => new K.Vector4(0, 0, 0, 9)) }, uAsaLuz: { value: new K.Vector4(0, 0, 0, 0) },
    uBrasa: v3(), uSolC: v3(0, 1, 0), uLuaC: v3(.29, .53, .797), uLua: num(0), uClarao: v3(), uSombraM: num(0), uOrla: tex(preto), uOrlaQ: { value: new K.Vector4() }, // o sol e a lua do CEU (uSun e so a luz principal), quanto de lua, e o clarao quente da cidade
  };
  const glsl = `
  #ifndef LUZ
  #define LUZ
  #define NIVEL ${nivel}
  precision highp float; precision highp int; precision highp sampler2D;
  uniform vec3 uSun,uSunColor,uOlho,uSH[9],uNevR,uNevM,uNevA,uNevExt,uChao; uniform vec2 uSolXZ,uVento; uniform vec4 uSombraQ; uniform mat4 uAsaM; uniform float uTime,uExp,uNevK,uPoeiraG,uPanoOn,uPanoGiro,uAsaOn; uniform sampler2D uCeu,uPano,uSombra,uRuido,uEspuma; // uRuido: r manchas, g sombra de nuvem (ladrilho de 2,3 km), b grao, a cristas
  ${ruidoGLSL}
  // Cor guardada em 10 bits: a raiz da curva c/(1+c) deixa sombra e brilho caberem no mesmo alvo, e o MSAA sai liso na borda clara.
  vec3 encode(vec3 c){ c=clamp(c,0.,300.); return sqrt(c/(1.+c)); } vec3 decode(vec3 e){ e*=e; return e/max(1.-e,.0033); }
  float faseM(float c){ float g=uPoeiraG, k=1.+g*g-2.*g*c; return .1193662*(1.-g*g)*(1.+c*c)/((2.+g*g)*k*sqrt(k)); }
  // O ceu sem nuvem numa direcao: ar limpo e poeira guardados em separado, para o clarao em volta do sol sair nitido.
  // De noite o ceu ganha a camada da lua, com o rumo dela, e o clarao da cidade deitado sobre a serra (+x).
  uniform vec3 uSolC,uLuaC,uClarao,uBrasa; uniform float uLua;
  vec3 ceuDaLua(vec3 d, float v){ float az=acos(clamp(dot(d.xz,uLuaC.xz)*inversesqrt(max(dot(d.xz,d.xz)*dot(uLuaC.xz,uLuaC.xz),1e-8)),-1.,1.))*.3183099; vec2 u=vec2((az*${TAB.az - 1}.+.5)/${TAB.az}.,v*.25+.5); return (textureLod(uCeu,u,0.).rgb+textureLod(uCeu,vec2(u.x,u.y+.25),0.).rgb*faseM(dot(d,uLuaC)))*uLua+uClarao*(exp(-7.*max(d.y,0.))*(.16+.84*smoothstep(-.35,1.,d.x))); }
  vec3 ceuLimpo(vec3 d){ float el=asin(clamp(d.y,-1.,1.))*57.29578, az=acos(clamp(dot(d.xz,uSolXZ)*inversesqrt(max(dot(d.xz,d.xz),1e-8)),-1.,1.))*.3183099, v=${elGLSL};
    vec2 u=(vec2(az,v)*${TAB.az - 1}.+.5)/${TAB.az}.; return textureLod(uCeu,vec2(u.x,u.y*.25),0.).rgb+textureLod(uCeu,vec2(u.x,u.y*.25+.25),0.).rgb*faseM(dot(d,uSolC))+(uLua>0.?ceuDaLua(d,u.y):vec3(0.)); }
  vec2 panoUV(vec3 d){ float el=asin(clamp(d.y,-1.,1.))*57.29578; return vec2(fract(atan(d.x,-d.z)*.15915494+.5+uPanoGiro),pow(clamp((el+1.)/91.,0.,1.),.6)); }
  // Nuvens pre-calculadas em volume: r luz do sol que chega ao olho, g luz do ceu, b quao longe, a opacidade.
  vec3 comNuvem(vec3 o, vec3 d, float lod){ if(uPanoOn<.5||d.y<-.012) return o; if(uPanoOn>1.5){ vec4 f=textureLod(uPano,panoUV(d),max(lod-2.,0.)); return o*(1.-f.a)+f.rgb; } /* folha ja acesa por dia.js: uma leitura so */ vec4 t=textureLod(uPano,panoUV(d),lod); if(t.a<.004) return o;
    float km=t.b*60.; vec3 k=exp(-uNevExt*km*760.), h=ceuLimpo(normalize(vec3(d.x,max(d.y*.5,.01),d.z))), nu=uSunColor*(t.r*t.r*1.9)+(uSH[0]*.42+uSH[1]*.25)*(t.g*1.5); nu=nu*k+h*(1.-k); return mix(o,nu,t.a); }
  vec3 skyAt(vec3 d){ d.y=max(d.y,.003); return comNuvem(ceuLimpo(d),d,3.5); }
  vec3 skyAt(vec3 d, float lod){ d.y=max(d.y,.003); return comNuvem(ceuLimpo(d),d,lod); }
  // Luz do ceu que chega a uma face virada para n (irradiancia sobre pi), em harmonicos esfericos com o eixo x no lado do sol.
  vec3 ceuEm(vec3 n){ float X=dot(n.xz,uSolXZ), Z=n.z*uSolXZ.x-n.x*uSolXZ.y, y=n.y; return max(uSH[0]*.282095+.488603*(uSH[1]*y+uSH[2]*Z+uSH[3]*X)+1.092548*(uSH[4]*X*y+uSH[5]*y*Z+uSH[7]*X*Z)+uSH[6]*(.315392*(3.*Z*Z-1.))+uSH[8]*(.546274*(X*X-y*y)),vec3(.01)); }
  // aberto: quanto do ceu o ponto enxerga. O que nao e ceu e terra iluminada, que tambem devolve luz: por isso sombra nunca e preta.
  vec3 ambient(vec3 p, vec3 n, float aberto){ float b=aberto/(.25+.75*aberto); return ceuEm(n)*b+uChao*((.5-.5*n.y)+.35*(1.-b)); }
  float cloudSun(vec3 p){ vec2 q=p.xz-uSun.xz*(p.y/max(uSun.y,.12))-uVento*uTime; return 1.-.70*textureLod(uRuido,q/2300.,1.).g; }
  // S(x,z): altura a partir da qual o sol chega. Resolve sombra de morro, predio e copa em qualquer objeto. g: a que distancia esta quem faz a sombra.
  // rg: mapa de agora, ba: mapa de daqui a pouco, uSombraM desliza de um para o outro (dia_sombra.js). Tres leituras atravessadas ao sol abrem a penumbra dos lados, na medida da distancia.
  uniform float uSombraM; float sombraEm(vec2 u, float y, float g0, out float g){ vec4 t=textureLod(uSombra,u,0.); vec2 s=mix(t.rg,t.ba,uSombraM); g=max(s.g,g0); float w=.13+g*.0098; return smoothstep(-w,w,y-s.r); }
  float sunMap(vec3 p){ vec2 u=(p.xz-uSombraQ.xy)*uSombraQ.zw; if(uSombraQ.z==0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.) return 1.; float g,h,a=sombraEm(u,p.y,0.,g); if(g<14.) return a; vec2 o=normalize(vec2(uSun.z,-uSun.x))*uSombraQ.zw*(min(g,1400.)*.0042); return a*.4+sombraEm(u+o,p.y,g,h)*.3+sombraEm(u-o,p.y,g,h)*.3; }
  float sunAt(vec3 p){ return sunMap(p)*cloudSun(p); }
  // Luzes da noite. luzRua: postes, quiosques e vitrines assados num mapa visto de cima (rgb luz que chega, a altura da lampada vezes o brilho). luzFogo: as quatro explosoes mais fortes; w e a luz que chega a 100 m, na unidade do uSunColor.
  uniform float uNoite,uAcende,uArdentia; uniform sampler2D uLuzRua; uniform vec4 uLuzRuaQ,uFogo[4],uRastro[24]; uniform vec3 uFogoCor[4];
  vec3 luzRua(vec3 p, vec3 n){ if(uAcende<=0.||uLuzRuaQ.z==0.) return vec3(0.); vec2 u=(p.xz-uLuzRuaQ.xy)*uLuzRuaQ.zw; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return vec3(0.); vec4 t=textureLod(uLuzRua,u,0.); float l=dot(t.rgb,vec3(.25,.65,.10)); if(l<1e-4) return vec3(0.); float h=p.y-t.a/l; return t.rgb*((.62+.38*n.y)*exp(-max(h+1.,0.)*.22)/(1.+h*h*.002)); }
  vec3 luzFogo(vec3 p, vec3 n){ vec3 s=vec3(0.); if(uNoite<=0.) return s; for(int i=0;i<4;i++){ if(uFogo[i].w<=0.) continue; vec3 d=uFogo[i].xyz-p; float q=dot(d,d); s+=uFogoCor[i]*(uFogo[i].w*max(dot(n,d)*inversesqrt(q+1.)*.7+.3,0.)/(.06+q*1e-4)); } return s; }
  uniform vec4 uAsaLuz; vec3 luzAsa(vec3 p, vec3 n){ if(uAsaLuz.w<=0.) return vec3(0.); vec3 d=uAsaLuz.xyz-p; float q=dot(d,d); return vec3(1.,.47,.14)*(uAsaLuz.w*max(dot(n,d)*inversesqrt(q+1.)*.65+.35,0.)/(1.+q*.012)); } // o velame aceso como lanterna; quem escreve e asa.js
  vec3 luzExtra(vec3 p, vec3 n){ return luzRua(p,n)+luzFogo(p,n)+luzAsa(p,n); }
  // A asa vista da agua e do chao (asa.js escreve uAsaM, uAsaOn e uAsaCor). No quadro dela o velame e a casca y=.8-.078x², com a corda em z e o piloto pendurado em y=-6,3.
  uniform vec3 uAsaCor; float cascaAsa(vec3 q, vec3 s, float ab){ float A=.078*s.x*s.x, B=.156*q.x*s.x+s.y, C=.078*q.x*q.x+q.y-.8, D=B*B-4.*A*C, o=0.; if(D<0.) return 0.; float k=-.5*(B+(B<0.?-1.:1.)*sqrt(D)); // o raio q+s*t fura a casca em ate dois pontos; ab: quanto a borda abre por metro
    for(int i=0;i<2;i++){ float t=i==0?C/k:k/A; if(!(t>0.)||t>900.) continue; vec3 h=q+s*t; float m=.07+t*ab, b=.026*h.x*h.x; o=max(o,smoothstep(m,-m,abs(h.x)-5.05)*smoothstep(m,-m,b-1.09-h.z)*smoothstep(m,-m,h.z-1.86+b)); } return o; }
  float pilotoAsa(vec3 q, vec3 s, float ab){ vec3 w=q-vec3(0.,-6.3,-.25); float b=s.y, e=dot(s,w), v=clamp((w.y-b*e)/max(1.-b*b,.001),-.55,.55), t=v*b-e, m=.05+max(t,0.)*ab; return t>0.?smoothstep(.27+m,.27-m,length(w+s*t-vec3(0.,v,0.)))*.27/(.20+m):0.; }
  // Sombra da asa: um arco comprido com o sol baixo, com o piloto na ponta de dentro.
  float asaSol(vec3 p){ if(uAsaOn<.5) return 1.; vec3 q=(uAsaM*vec4(p,1.)).xyz, s=mat3(uAsaM)*uSun, l=q-s*dot(q,s); if(dot(l,l)>120.) return 1.; return 1.-uAsaOn*max(.70*cascaAsa(q,s,.0085),.80*min(pilotoAsa(q,s,.0085),1.)); }
  // A lanterna da asa na agua escura: so volta em reflexo, um miolo que faisca na onda e uma aba larga e macia. Difuso pintaria o mar de marrom.
  vec3 brilhoAsa(vec3 p, vec3 n, vec3 V){ if(uAsaLuz.w<=0.) return vec3(0.); vec3 d=uAsaLuz.xyz-p; float q=dot(d,d); if(q>2500.) return vec3(0.); vec3 r=reflect(-V,n); r.y=abs(r.y); float s=max(dot(r,d)*inversesqrt(q),0.); return vec3(1.,.47,.14)*(uAsaLuz.w*(.42*pow(s,40.)+.10*pow(s,7.)+.004)/(1.+q*.010)); }
  // Reflexo da asa na agua: o quanto o olhar devolvido pela onda bate no velame. sig: rugosidade da agua ali.
  float reflexoAsa(vec3 p, vec3 n, vec3 V, float sig){ if(uAsaOn<.5) return 0.; vec3 q=(uAsaM*vec4(p,1.)).xyz; if(dot(q,q)>8e3) return 0.; vec3 r=reflect(-V,n); r.y=abs(r.y); return uAsaOn*cascaAsa(q,mat3(uAsaM)*r,sqrt(sig)*1.1+.01); }
  // Nevoa entre o olho e p. k: o que sobra da luz; l: o que o ar soma. Perto ela tem a cor do ar aceso pelo sol; longe vira o proprio horizonte, e a emenda some.
  void nevoa(vec3 p, out vec3 k, out vec3 l){ vec3 v=p-uOlho; float d=length(v); vec3 r=v/max(d,1e-3); float a=r.y*d/1500., m=exp(-max(uOlho.y,0.)/1500.)*(abs(a)>1e-3?(1.-exp(-clamp(a,-9.,9.)))/a:1.);
    k=exp(-uNevExt*(d*m*uNevK)); float c=dot(r,uSun); vec3 j=uNevR*(1.+c*c)+uNevM*min(faseM(c),1.4)+uNevA, h=ceuLimpo(normalize(vec3(r.x,max(r.y,.006),r.z))); l=mix(j,h,smoothstep(1500.,16000.,d))*(1.-k); }
  vec3 finish(vec3 c, vec3 p){ vec3 k,l; nevoa(p,k,l); return encode((c*k+l)*uExp); }
  #endif
  `;
  let aberto = 'float ceuAberto(vec3 p){ return 1.; }'; // o relevo troca por uma leitura do mapa de superficie
  // Para o que vai em quadro.soma (alvo HDR a parte, alfa pre-multiplicado): somaLuz so acende; somaVeu cobre com cor ja iluminada. naFrente(m): 1 na frente da cena, 0 atras, com m metros de passagem macia.
  const somaGLSL = `uniform sampler2D uFundo; uniform vec4 uFundoQ;
  float fundoZ(){ float d=textureLod(uFundo,gl_FragCoord.xy*uFundoQ.xy,0.).r; return uFundoQ.z*uFundoQ.w/(uFundoQ.w-d*(uFundoQ.w-uFundoQ.z)); } float naFrente(float m){ return clamp((fundoZ()-1./gl_FragCoord.w)/m,0.,1.); }
  vec4 somaLuz(vec3 c, vec3 p){ vec3 k,l; nevoa(p,k,l); return vec4(c*k*uExp,0.); } vec4 somaVeu(vec3 c, float a, vec3 p){ vec3 k,l; nevoa(p,k,l); return vec4((c*k+l)*uExp*a,a); }`;
  const luz = {
    nivel, uniforms, glsl, branco, preto, lampadas: [],
    // Uma lampada acesa a noite: posicao, cor (hexadecimal, K.Color ou [r,g,b] linear, pode passar de 1), alcance da poca de luz em metros e h, o sorteio de 0 a 1 de quando ela acende. dia.js assa a poca e desenha o ponto de luz.
    lampada(x, y, z, cor = 0xffb65c, alcance = 18, h = null) { const c = Array.isArray(cor) ? new K.Color().setRGB(cor[0], cor[1], cor[2]) : new K.Color(cor), s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; luz.lampadas.push({ x, y, z, r: c.r, g: c.g, b: c.b, alcance, h: h ?? s - Math.floor(s) }); },
    get abertoGLSL() { return aberto; }, set abertoGLSL(v) { aberto = v; },
    sol(s, dir) { // s: resultado de atmosfera.paraSol; dir: vetor para o sol
      const u = uniforms, d = ceuTab.image.data; for (let i = 0; i < s.tab.length; i++) d[i] = K.DataUtils.toHalfFloat(Math.min(60000, s.tab[i])); ceuTab.needsUpdate = true;
      u.uSun.value.copy(dir).normalize(); u.uSolC.value.copy(u.uSun.value); u.uSolXZ.value.set(dir.x, dir.z).normalize(); u.uSunColor.value.fromArray(s.sol); s.sh.forEach((c, i) => u.uSH.value[i].fromArray(c));
      u.uNevR.value.fromArray(s.nev.r); u.uNevM.value.fromArray(s.nev.m); u.uNevA.value.fromArray(s.nev.a); u.uNevExt.value.fromArray(s.nev.ext); u.uPoeiraG.value = s.g;
      const up = q => s.sh[0][q] * .282 + s.sh[1][q] * .4886, y = Math.max(.02, u.uSun.value.y); u.uChao.value.set((s.sol[0] * y + up(0)) * .15, (s.sol[1] * y + up(1)) * .165, (s.sol[2] * y + up(2)) * .13);
    },
    // ShaderMaterial para quadro.soma. O fragmento termina com gl_FragColor=somaLuz(cor,p)*naFrente(m) ou somaVeu(cor,a,p); a mistura e a profundidade ja vem prontas.
    materialSoma(op = {}) { return new K.ShaderMaterial({ side: K.DoubleSide, ...op, uniforms: { ...uniforms, ...op.uniforms }, vertexShader: `${glsl} ${op.vertexShader}`, fragmentShader: `${glsl} ${somaGLSL} ${op.fragmentShader}`, transparent: true, depthTest: false, depthWrite: false, blending: K.CustomBlending, blendEquation: K.AddEquation, blendSrc: K.OneFactor, blendDst: K.OneMinusSrcAlphaFactor, blendSrcAlpha: K.OneFactor, blendDstAlpha: K.OneMinusSrcAlphaFactor }); },
    material(op = {}) {
      const V = op.vertex ?? {}, F = op.fragment ?? {};
      const m = new K.ShaderMaterial({
        vertexColors: !!op.vertexColors, side: op.side ?? K.FrontSide, transparent: !!op.transparent, depthWrite: op.depthWrite ?? true, alphaToCoverage: !!op.alphaToCoverage,
        uniforms: { ...uniforms, ...op.uniforms, uColor: { value: new K.Color(op.color ?? 0xffffff) }, uMix: { value: new K.Vector2(op.cloth ?? 0, op.glossAttribute ? -1 : op.gloss ?? 0) } },
        vertexShader: `${glsl} varying vec3 vP,vN,vC,vE; ${op.glossAttribute ? 'attribute float gloss;' : 'const float gloss=0.;'}
        #include <skinning_pars_vertex>
        ${V.pars ?? ''}
        void main(){ mat4 m=modelMatrix; vC=vec3(1.); vE=vec3(uv,gloss);
        #ifdef USE_COLOR
          vC*=color.rgb;
        #endif
        #ifdef USE_INSTANCING
          m=m*instanceMatrix;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vC*=instanceColor.rgb;
        #endif
        vec3 transformed=position, objectNormal=normal;
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <skinning_vertex>
        vec4 w=m*vec4(transformed,1.); ${V.main ?? ''}
        vP=w.xyz; vN=mat3(m)*objectNormal; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `${glsl} ${aberto} uniform vec3 uColor; uniform vec2 uMix; varying vec3 vP,vN,vC,vE; ${F.pars ?? ''}
        void main(){ ${F.main ?? ''}
          vec3 n=vN/max(length(vN),1e-4); if(!gl_FrontFacing) n=-n; vec3 r=vP-uOlho; r/=max(length(r),1e-4);
          vec3 c=uColor*vC; float ao=1.;
          ${F.paint ?? ''}
          float sunPast=sunAt(vP+n*.05); vec2 open=vec2(sunPast,ceuAberto(vP)); vec3 e=uSunColor*sunPast;
          ${F.light ?? `float l=dot(n,uSun), pano=uMix.x, g=uMix.y<0.?vE.z:uMix.y, fr=1.-max(-dot(n,r),0.); fr*=fr*fr;
          vec3 o=c*(e*max((l+.3*pano)/(1.+.3*pano),0.)+ambient(vP,n,open.y)*ao);
          o+=pano*c*e*(max(-l,0.)*.22+fr*pow(max(dot(r,uSun),0.),3.)*.5);
          if(g>.01){ vec3 q=reflect(r,n); float s=max(dot(q,uSun),0.); vec3 ceu=q.y>0.?skyAt(q,mix(6.,2.,g)):mix(skyAt(vec3(q.x,.02,q.z),6.),uChao*1.6,smoothstep(0.,-.3,q.y)); o=mix(o,ceu*open.y+e*pow(s,mix(24.,700.,g*g))*mix(1.2,26.,g*g),g*(.05+.85*fr)); }`}
          o+=c*luzExtra(vP,n)*ao; // poste, vitrine e fogos: entra sozinho em todo material, mesmo com 'light' proprio
          ${F.after ?? ''}
          gl_FragColor=vec4(finish(o,vP),${F.alpha ?? '1.'}); }`,
      });
      return m;
    },
  };
  return luz;
}
