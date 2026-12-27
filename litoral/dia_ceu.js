// O ceu do voo: junta sol e lua numa tabela so, acende as nuvens com a luz da hora e desenha o domo com o disco do sol, a lua e a Via Lactea.
// Tudo que reflete ou enevoa le o que sai daqui (uCeu e a folha de nuvem em uPano), por isso mar, areia molhada, vidro e horizonte mudam juntos.
import { TAB } from './motor/atmosfera.js';
import { existe } from './motor/carrega.js';
import { ALTURAS, acha } from './dia_paleta.js';

export async function criaCeuDoDia(ctx, paleta) {
  const { K, luz, passe, renderer, base, ceu } = ctx, U = luz.uniforms, reduz = luz.nivel < 2, N = ALTURAS.length, meio = K.DataUtils.toHalfFloat, T = TAB.az * TAB.el * 2 * 4;
  // tabelas do ceu, uma por altura do sol; a ultima camada e a da lua
  const d = new Uint16Array((N + 1) * T); for (let i = 0; i < N * T; i++) d[i] = meio(paleta.tabs[i]); for (let i = 0; i < T; i++) d[N * T + i] = meio(paleta.lua.tab[i]);
  const tabs = new K.DataArrayTexture(d, TAB.az, TAB.el * 2, N + 1); tabs.format = K.RGBAFormat; tabs.type = K.HalfFloatType; tabs.minFilter = tabs.magFilter = K.NearestFilter; tabs.needsUpdate = true;
  const alvoCeu = new K.WebGLRenderTarget(TAB.az, TAB.el * 4, { type: K.HalfFloatType, format: K.RGBAFormat, depthBuffer: false, minFilter: K.LinearFilter, magFilter: K.LinearFilter });
  const junta = passe({ uTab: { value: tabs }, uK: { value: 0 }, uF: { value: 0 } }, `precision highp float; precision highp sampler2DArray; uniform sampler2DArray uTab; uniform float uK,uF;
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy); int k=int(uK); gl_FragColor=p.y<${TAB.el * 2}?mix(texelFetch(uTab,ivec3(p,k),0),texelFetch(uTab,ivec3(p,k+1),0),uF):texelFetch(uTab,ivec3(p.x,p.y-${TAB.el * 2},${N}),0); }`);

  // nuvens: uma forma, seis luzes. A: dourada, luz do ceu, distancia, opacidade. B: sol a 4, sol a 1, fogo por baixo. C: lua, tarde clara, altura da camada.
  const abre = async nome => { const r = await existe(base + nome); if (!r) return luz.preto; const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; if (luz.nivel < 2) { o.resizeWidth = [2048, 2560][luz.nivel]; o.resizeHeight = [384, 480][luz.nivel]; o.resizeQuality = 'high'; } const i = await createImageBitmap(await r.blob(), o), t = new K.Texture(i); t.wrapS = K.RepeatWrapping; t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = true; t.minFilter = K.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const [A, B, C] = await Promise.all(['nuvens.webp', 'nuvens_hora.webp', 'nuvens_noite.webp'].map(abre));
  const meu = { uNuvA: { value: A }, uNuvB: { value: B }, uNuvC: { value: C }, uNuvP: { value: new K.Vector4(1, 0, 0, 0) }, uNuvQ: { value: new K.Vector3(0, 0, 0) }, uCumulo: { value: new K.Vector3() }, uCirro: { value: new K.Vector3() }, uNuvLua: { value: new K.Vector3() }, uNuvCidade: { value: new K.Vector3() }, uNuvAmb: { value: new K.Vector3(1, 1, 1) } };
  const nuvemGLSL = `uniform sampler2D uNuvA,uNuvB,uNuvC; uniform vec4 uNuvP; uniform vec3 uNuvQ; uniform vec3 uCumulo,uCirro,uNuvLua,uNuvCidade,uNuvAmb; // uNuvQ: x borrao da noite, y peso da tarde clara, z quanto a sombra da Terra ja subiu pelo leste
  vec4 nuvem(vec3 d, vec2 u, float lod){ lod+=uNuvQ.x; vec4 a=textureLod(uNuvA,u,lod); if(d.y<-.012||a.a<.004) return vec4(0.); vec3 b=textureLod(uNuvB,u,lod).rgb, c=textureLod(uNuvC,u,lod).rgb;
    float s=dot(vec4(a.r*a.r,b*b),uNuvP)+c.g*c.g*uNuvQ.y, km=a.b*60.; { vec3 b2=textureLod(uNuvB,u,lod+3.4).rgb; float a2=textureLod(uNuvA,u,lod+3.4).r; s=max(s+(s-dot(vec4(a2*a2,b2*b2),uNuvP)-c.g*c.g*uNuvQ.y)*1.15,s*.35); } s*=mix(.62,1.25,smoothstep(.12,.50,s)); /* relevo no lado aceso: a diferenca para a nuvem borrada volta somada */ s*=mix(1.,mix(.10+.90*smoothstep(-.75,.80,dot(d.xz,uSolXZ)*inversesqrt(max(dot(d.xz,d.xz),1e-5))),1.,c.b*.55),uNuvQ.z); float lu=max(dot(d,uLuaC),0.); lu=.10+.30*lu*lu+1.1*pow(lu,14.); /* luar na nuvem: fio de prata perto da lua, vulto longe dela */ vec3 k=exp(-uNevExt*km*760.), h=ceuLimpo(normalize(vec3(d.x,max(d.y*.5,.01),d.z)));
    vec3 nu=mix(uCumulo*1.5,uCirro*1.75,c.b)*s+uNuvLua*(c.r*c.r*1.9*lu)+(uSH[0]*.42+uSH[1]*.25)*(a.g*1.5*uNuvAmb)+uNuvCidade*((1.-.75*a.g)*(1.-c.b)*(.25+.75*smoothstep(-.4,1.,d.x))); return vec4(nu*k+h*(1.-k),1.)*a.a; }`;
  // a folha: o panorama inteiro ja aceso, pequeno, com mipmap. Reflexo no mar, na areia e no vidro custa uma leitura.
  const LF = reduz ? 512 : 1024, HF = LF * 3 / 16, folha = new K.WebGLRenderTarget(LF, HF, { type: K.HalfFloatType, format: K.RGBAFormat, depthBuffer: false, generateMipmaps: false, minFilter: K.LinearMipmapLinearFilter, magFilter: K.LinearFilter, wrapS: K.RepeatWrapping });
  const acende = passe({ ...U, ...meu }, `${luz.glsl} ${nuvemGLSL} varying vec2 vUv; void main(){ float az=(vUv.x-.5)*6.2831853, el=(pow(vUv.y,1./.6)*91.-1.)*.01745329, ce=cos(el); gl_FragColor=nuvem(vec3(sin(az)*ce,sin(el),-cos(az)*ce),vUv,${Math.log2(4096 / LF).toFixed(1)}); }`);
  const FATIAS = 6; let vez = 0;
  function pintaFolha(tudo) { // em faixas: uma por quadro; os mipmaps fecham junto com a ultima
    const alvo = folha, t = renderer.getRenderTarget(); if (tudo) { alvo.scissorTest = false; alvo.texture.generateMipmaps = true; acende(alvo); vez = 0; }
    else { alvo.scissorTest = true; const w = Math.ceil(LF / FATIAS); alvo.scissor.set(vez * w, 0, w, HF); alvo.texture.generateMipmaps = vez === FATIAS - 1; acende(alvo); vez = (vez + 1) % FATIAS; alvo.scissorTest = false; }
    renderer.setRenderTarget(t);
  }

  // o domo
  const astros = { uDisco: { value: new K.Vector4(0, .15, -1, .012) }, uAchata: { value: 1 }, uDiscoA: { value: new K.Vector3() }, uDiscoB: { value: new K.Vector3() }, uCoroa: { value: new K.Vector3() }, uAura: { value: new K.Vector4() }, uLuaT: { value: luz.preto }, uLuaN: { value: new K.Vector3(0, 1, 0) }, uLuaCor: { value: new K.Vector3() }, uGal: { value: new K.Matrix3() }, uEstrelas: { value: 0 } };
  const m = new K.ShaderMaterial({ side: K.BackSide, depthWrite: false, depthTest: true, uniforms: { ...U, ...meu, ...astros },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `${luz.glsl} ${nuvemGLSL} varying vec3 vD; uniform vec4 uDisco,uAura; uniform float uAchata,uEstrelas; uniform vec3 uDiscoA,uDiscoB,uCoroa,uLuaN,uLuaCor; uniform sampler2D uLuaT; uniform mat3 uGal;
    // Via Lactea: faixa com bojo do lado do centro, nuvens de estrela e os rasgos escuros de poeira no meio. g: direcao em coordenadas galacticas (z aponta para o polo, x para o centro)
    vec3 viaLactea(vec3 g){ float b=asin(clamp(g.z,-1.,1.)), l=atan(g.y,g.x), c=.5+.5*cos(l); vec2 p=vec2(l*2.2,b*7.); float n=fbm(p*1.9+3.,5), r=fbm(p*vec2(3.1,4.2)+11.,5), larg=mix(.13,.26,c*c); float f=exp(-b*b/(larg*larg))*(.42+.95*smoothstep(.30,.75,n))*(.55+.75*c*c*c); float po=smoothstep(.46,.66,r)*exp(-pow((b-.015*sin(l*3.))/(.075+.05*c),2.)); f*=1.-.80*po; return mix(vec3(.62,.74,1.),vec3(1.,.86,.68),c*c*c*.8)*f; }
    void main(){ vec3 d=normalize(vD); float pix=max(length(dFdx(d)),length(dFdy(d))), ce=max(length(d.xz),.05); vec3 o=ceuLimpo(vec3(d.x,max(d.y,-.004),d.z)); vec2 u=panoUV(d); vec4 nu=nuvem(d,u,log2(max(pix*651.9/ce,1.)));
      if(uEstrelas>0.) o+=viaLactea(uGal*d)*(uEstrelas*smoothstep(-.02,.30,d.y));
      // sol: disco achatado pela refracao, mais claro no meio, mais vermelho embaixo; coroa que aquece o ar em volta
      float s=dot(d,uDisco.xyz), g=max(1.-s,0.); o+=uCoroa*(.0042/(g+.0004)*smoothstep(.05,0.,g)*(1.-.97*nu.a));
      if(uAura.w>0.){ float gr=max(sqrt(2.*g)-uDisco.w,0.)*57.29578; o=mix(o,uAura.rgb,uAura.w*(.72*exp(-gr/2.6)+.28*exp(-gr/9.))*(1.-.85*nu.a)); } // aureola: mais clara que o disco, e ela que mostra o vermelho dele
      if(g<.02){ vec3 lado=normalize(vec3(-uDisco.z,0.,uDisco.x)), cima=cross(lado,uDisco.xyz); cima*=sign(cima.y); vec2 q=vec2(dot(d,lado),dot(d,cima)/uAchata)/uDisco.w; q.x*=1.+.05*sin(q.y*9.+1.)*smoothstep(.04,.0,uDisco.y); /* o ar quente rente ao mar ondula a borda */ float r=length(q), a=smoothstep(1.+pix/uDisco.w,1.-pix/uDisco.w,r); if(a>0.) o=mix(o,mix(uDiscoB,uDiscoA,smoothstep(-1.,.75,q.y))*(.74+.26*sqrt(max(1.-r*r,0.))),a*(1.-nu.a)); }
      // lua: o mapa de verdade, virado como se ve do hemisferio sul, com halo que a umidade faz. O ar fica na frente dela, por isso ela so soma luz: no lilas os mares tem a cor do ceu
      if(uLuaCor.x>0.){ float gl=max(1.-dot(d,uLuaC),0.); o+=uLuaCor*(.000055/(gl+.00011)+.05*exp(-gl*90.))*(1.-.85*nu.a); if(gl<.002){ vec3 y=normalize(uLuaN-uLuaC*dot(uLuaN,uLuaC)), x=cross(uLuaC,y); const float LR=.0262; vec2 q=vec2(dot(d,x),dot(d,y))/LR; float a=smoothstep(1.+pix/LR,1.-pix/LR,length(q)); if(a>0.) o+=uLuaCor*(texture(uLuaT,q*vec2(.5,-.5)+.5).r*a*(1.-nu.a)); } }
      o=o*(1.-nu.a)+nu.rgb;
      gl_FragColor=vec4(encode(o*uExp)+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/1023.,1.); }` });
  const li = await existe(base + 'lua.webp'); if (li) { const t = new K.Texture(await createImageBitmap(await li.blob())); t.flipY = false; t.generateMipmaps = true; t.minFilter = K.LinearMipmapLinearFilter; t.needsUpdate = true; astros.uLuaT.value = t; }
  ceu.malha.material = m; U.uPanoOn.value = 2; U.uPano.value = folha.texture; U.uCeu.value = alvoCeu.texture;

  const v = [0, 0, 0], SH = Array.from({ length: 9 }, () => [0, 0, 0]);
  return {
    astros, meu, material: m, folha, nuvemGLSL,
    // mistura a tabela da altura do sol e devolve os coeficientes da hora, ja com a parte da lua somada no referencial do sol
    aplica(e, tudo) {
      const [k, f] = acha(ALTURAS, Math.min(ALTURAS[0], Math.max(ALTURAS[N - 1], e.alt))), a = paleta.chaves[k], b = paleta.chaves[k + 1], mi = (x, y) => { for (let q = 0; q < 3; q++) v[q] = x[q] + (y[q] - x[q]) * f; return v; }, L = paleta.lua, q0 = e.lua;
      junta.u.uK.value = k; junta.u.uF.value = f; const t = renderer.getRenderTarget(); junta(alvoCeu); renderer.setRenderTarget(t);
      giraSH(L.sh, e.solXZ, e.luaXZ, SH); for (let n = 0; n < 9; n++) { mi(a.sh[n], b.sh[n]); U.uSH.value[n].set(v[0] + SH[n][0] * q0, v[1] + SH[n][1] * q0, v[2] + SH[n][2] * q0); }
      if (e.clarao) U.uSH.value[0].add(e.shClarao);
      U.uNevExt.value.fromArray(paleta.ext); U.uPoeiraG.value = paleta.g;
      mi(a.nev.r, b.nev.r); U.uNevR.value.set(v[0] + L.nev.r[0] * q0, v[1] + L.nev.r[1] * q0, v[2] + L.nev.r[2] * q0); mi(a.nev.m, b.nev.m); U.uNevM.value.set(v[0] + L.nev.m[0] * q0, v[1] + L.nev.m[1] * q0, v[2] + L.nev.m[2] * q0); mi(a.nev.a, b.nev.a); U.uNevA.value.set(v[0] + L.nev.a[0] * q0, v[1] + L.nev.a[1] * q0, v[2] + L.nev.a[2] * q0);
      e.sol = mi(a.sol, b.sol).slice(); meu.uCumulo.value.fromArray(mi(a.cumulo, b.cumulo)); meu.uCirro.value.fromArray(mi(a.cirro, b.cirro));
      return e;
    },
    pintaFolha,
  };
}

// Roda os harmonicos da lua (que nascem com o eixo no rumo dela) para o eixo do sol, que e o que ceuEm() usa.
function giraSH(sh, s, l, o) {
  const c = s.x * l.x + s.y * l.y, w = s.x * l.y - s.y * l.x; // coseno e seno do angulo do sol ate a lua
  for (let q = 0; q < 3; q++) {
    o[0][q] = sh[0][q]; o[1][q] = sh[1][q]; o[2][q] = sh[2][q] * c + sh[3][q] * w; o[3][q] = sh[3][q] * c - sh[2][q] * w; o[4][q] = sh[4][q] * c - sh[5][q] * w; o[5][q] = sh[4][q] * w + sh[5][q] * c;
    const k6 = sh[6][q] * .315392, k8 = sh[8][q] * .546274, k7 = sh[7][q] * 1.092548, z = 3 * k6 + k8, x = 2 * k8, A = x * c * c + z * w * w - k7 * c * w, B = x * w * w + z * c * c + k7 * c * w, C = 2 * c * w * (x - z) + k7 * (c * c - w * w);
    o[8][q] = A / 2 / .546274; o[6][q] = (B - A / 2) / 3 / .315392; o[7][q] = C / 1.092548;
  }
}
