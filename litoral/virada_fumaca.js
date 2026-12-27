// A fumaça dos fogos: cada explosão larga novelos que crescem, sobem um pouco e vão embora com o vento. De noite ela quase não se vê, até a próxima explosão acender tudo por dentro.
// Cada novelo é um volume de verdade, assado com a luz de seis lados (ferramentas/fumaca.py): a explosão acende o lado que está virado para ela, a borda quando está atrás e o miolo inteiro quando está dentro.
// Desenhada num alvo pequeno (um terço da tela), porque é grande e macia; ao lado da cor vai a distância média, e só na hora de juntar, já na tela cheia, ela é cortada pela asa, pelo morro e pelo prédio.
const VS = `
uniform sampler2D uTab; varying vec4 vU,vD; varying vec3 vP,vR,vT,vF; varying float vRaio;
void main(){ vec4 A=texelFetch(uTab,ivec2(0,gl_InstanceID),0); vD=texelFetch(uTab,ivec2(1,gl_InstanceID),0); vec2 q=position.xy; float sem=vD.z, g=sem*2.4+vD.y*.014*(fract(sem*3.7)-.5); vRaio=A.w;
  vF=normalize(A.xyz-uOlho); vec3 R0=normalize(cross(vF,vec3(0.,1.,.0001))), T0=cross(R0,vF); vec2 cs=vec2(cos(g),sin(g)); vR=R0*cs.x+T0*cs.y; vT=T0*cs.x-R0*cs.y; if(fract(sem*5.3)>.5) vR=-vR;
  vec3 o=(vR*q.x+vT*q.y)*A.w; float deita=smoothstep(6.,30.,vD.y); o+=R0*(dot(o,R0)*.75*deita)-T0*(dot(o,T0)*.24*deita); // com o tempo o vento estica o novelo em faixa
  float a=fract(sem*.731)*4., b=fract(sem*.377+.5)*4., i=floor(a), k=floor(b); vec2 u=q*.488+.5; vU=vec4((u+vec2(mod(i,2.),floor(i*.5)))*.5,(u+vec2(mod(k,2.),floor(k*.5)))*.5); vP=A.xyz+o; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const FS = `
layout(location=0) out vec4 oCor; layout(location=1) out vec4 oLonge;
uniform vec3 uFrente,uLuzC[LUZES]; uniform vec4 uLuzP[LUZES]; uniform sampler2D uFolha; varying vec4 vU,vD; varying vec3 vP,vR,vT,vF; varying float vRaio;
vec4 A_; vec3 B_; float seis(vec3 d){ vec3 q=vec3(dot(d,vR),dot(d,vT),dot(d,vF)), s=q*q; return s.x*(q.x>0.?A_.r:A_.g)+s.y*(q.y>0.?A_.b:B_.r)+s.z*(q.z<0.?B_.g:B_.b); }
void main(){ float f=smoothstep(3.,15.,vD.y); vec2 a=vec2(.5,1.)*vU.xy, b=vec2(.5,1.)*vU.zw; A_=mix(texture(uFolha,a),texture(uFolha,b),f); A_.a=max(A_.a-.022,0.)*1.022; if(A_.a*vD.x<.003) discard; B_=mix(texture(uFolha,a+vec2(.5,0.)).rgb,texture(uFolha,b+vec2(.5,0.)).rgb,f);
  float al=A_.a*vD.x, meio=(A_.r+A_.g+A_.b+B_.r+B_.b)*.2, R2=vRaio*vRaio; vec3 l=vec3(0.);
  for(int i=0;i<LUZES;i++){ if(uLuzP[i].w<=0.) break; vec3 d=uLuzP[i].xyz-vP; float q=dot(d,d); d*=inversesqrt(q+R2*.30); float s=seis(d), dentro=max(1.-dot(d,d),0.); l+=uLuzC[i]*(uLuzP[i].w*(s*s*2.6+dentro*(meio*meio*2.6+.03))/(.22+q*1.25e-4)); }
  float L=dot(l,vec3(.25,.65,.10)); l/=1.+L*.24; // a luz de dentro satura: fumaca nunca vira lampada
  vec3 luar=uSunColor*(seis(uSun)*.95+.08)+ambient(vP,vec3(0.,1.,0.),1.)*(.30+.55*A_.b)+uClarao*(B_.r*.9), c=luar*.38+l*.125, k,v; nevoa(vP,k,v); c=(c*k+v)*uExp; oCor=vec4(c*al,al); oLonge=vec4(dot(vP-uOlho,uFrente)*al,0.,0.,al); }`;
const JUNTA = `uniform sampler2D uS0,uS1; void main(){ vec2 u=gl_FragCoord.xy*uFundoQ.xy; vec4 c=texture(uS0,u), d=texture(uS1,u); if(d.a<.002) discard; gl_FragColor=c*smoothstep(-22.,26.,fundoZ()-d.r/d.a); }`;

// a folha assada: sem ela, a festa acontece igual, só que sem fumaça
export async function abreFolha(K, base) {
  try { const r = await fetch(base + 'fumaca.webp'); if (!r.ok) return null; const i = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = i.data ? new K.DataTexture(i.data, i.width, i.height, K.RGBAFormat) : new K.Texture(i); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = true; t.minFilter = K.LinearMipmapLinearFilter; t.magFilter = K.LinearFilter; t.needsUpdate = true; return t; } catch { return null; }
}

export function criaFumaca({ K, renderer, luz, eventos, nivel, folha }) {
  const simples = nivel < 2, LUZES = simples ? 4 : 8, MAX = simples ? 48 : 150, dados = new Float32Array(MAX * 8), tab = new K.DataTexture(dados, 2, MAX, K.RGBAFormat, K.FloatType), op = { type: K.HalfFloatType, format: K.RGBAFormat, depthBuffer: false, count: 2, minFilter: K.LinearFilter, magFilter: K.LinearFilter }, alvo = new K.WebGLRenderTarget(4, 4, op); tab.needsUpdate = true;
  const geo = new K.InstancedBufferGeometry(); geo.setAttribute('position', new K.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 2, 1, 3]); geo.instanceCount = 0;
  const U = { ...luz.uniforms, uTab: { value: tab }, uFolha: { value: folha ?? luz.preto }, uFrente: { value: new K.Vector3() }, uLuzP: { value: Array.from({ length: LUZES }, () => new K.Vector4()) }, uLuzC: { value: Array.from({ length: LUZES }, () => new K.Vector3()) } }, mat = new K.ShaderMaterial({ glslVersion: K.GLSL3, defines: { LUZES }, uniforms: U, vertexShader: `${luz.glsl} ${VS}`, fragmentShader: `${luz.glsl} ${FS}`, depthTest: false, depthWrite: false, transparent: true, side: K.DoubleSide, blending: K.CustomBlending, blendEquation: K.AddEquation, blendSrc: K.OneFactor, blendDst: K.OneMinusSrcAlphaFactor, blendSrcAlpha: K.OneFactor, blendDstAlpha: K.OneMinusSrcAlphaFactor });
  const malha = new K.Mesh(geo, mat), cena = new K.Scene(); malha.frustumCulled = false; malha.matrixAutoUpdate = false; malha.name = 'fumaca novelos'; cena.add(malha); cena.matrixWorldAutoUpdate = false;
  const tri = new K.BufferGeometry(); tri.setAttribute('position', new K.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const junta = new K.Mesh(tri, luz.materialSoma({ uniforms: { uS0: { value: alvo.textures[0] }, uS1: { value: alvo.textures[1] } }, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: JUNTA })); junta.frustumCulled = false; junta.renderOrder = 2; junta.visible = false; junta.name = 'fumaca';
  const h = i => { const s = Math.sin(i * 78.233 + 1.3) * 43758.5453; return s - Math.floor(s); }, lista = Array.from({ length: 640 }, () => ({ d: 0, v: new Float32Array(8) })), DURA = 46; let qt = 0;
  const bola = (x, y, z, r, opac, idade, sem, olho) => { if (qt >= lista.length || opac < .008) return; const b = lista[qt++], v = b.v; v[0] = x; v[1] = y; v[2] = z; v[3] = r; const d = Math.hypot(x - olho.x, y - olho.y, z - olho.z); v[4] = opac * Math.min(1, Math.max(0, (d - r * .25) / (r * .9))); v[5] = idade; v[6] = sem; v[7] = 0; b.d = d; };
  const sobra = [1e9, 24, 15, 9, 6]; // quando cada novelo se junta ao irmão: nova são cinco bolas, velha é uma faixa só
  return {
    junta, alvo, material: mat, malha, luzes: U,
    tamanho(w, h) { const f = simples ? 4 : 3; alvo.setSize(Math.max(8, Math.round(w / f)), Math.max(8, Math.round(h / f))); },
    aquece(cam) { const era = renderer.getRenderTarget(); renderer.setRenderTarget(alvo); renderer.render(cena, cam); renderer.setRenderTarget(era); },
    // monta a lista do instante T e desenha no alvo pequeno
    poe(T, cam) {
      if (!folha) { junta.visible = false; return 0; } const vx = luz.uniforms.uVento.value.x, vz = luz.uniforms.uVento.value.y, olho = cam.position; qt = 0;
      for (let i = 0; i < eventos.length; i++) { const e = eventos[i], t = T - e.t; if (t < .04 || t > DURA + (e.tipo === 'cascata' ? e.dura : 0) || !e.fumo) continue; const s0 = i * 7.31;
        if (e.tipo === 'cascata') { for (let q = 0; q < e.dura; q += 1.9) { const u = t - q; if (u < 0 || u > 13) continue; const a = h(s0 + q), w = .60 * u; bola(e.x + vx * w, 5 + u * 1.2 + a * 3, e.z + vz * w + (a - .5) * 14, 8 + u * 2.8, .34 * Math.min(1, u * 1.2) * (1 - u / 13) * e.fumo, u, s0 + q, olho); } continue; }
        const n = simples ? 1 : e.doChao ? 2 : e.R > 70 ? 5 : 4, R = e.doChao ? e.R * .46 : e.R; for (let q = 0; q < n; q++) { const solto = Math.min(1, Math.max(0, (sobra[q] + 5 - t) / 5)); if (!solto) continue;
          const a = h(s0 + q), b = h(s0 + q + .37), c = h(s0 + q + .71), cresce = 1 - Math.exp(-t * 1.7), r = R * (.16 + .34 * cresce + .16 * a) + 1.1 * t * (q ? 1 : 1.25), esp = R * (n > 2 ? .58 : .34) * cresce, w = .72 * t * (.80 + .35 * b + e.y * .0012), sobe = e.doChao ? 8 + 26 * (1 - Math.exp(-t * .07)) : t * .32, queda = e.tipo === 'chorao' ? -24 * (1 - Math.exp(-t * .3)) : 0;
          const op = (e.doChao ? .46 : .62) * e.fumo * (simples ? 1.2 : 1) * solto * Math.min(1, t * 2.4) * Math.exp(-t * .036) * Math.min(1, (DURA - t) / 16) * (.65 + .6 * b); bola(e.x + (a - .5) * 2 * esp + vx * w, e.y + (b - .5) * 1.7 * esp + sobe + queda, e.z + (c - .5) * 2 * esp + vz * w, r, op, t, s0 + q * 3.1, olho); } }
      junta.visible = qt > 0; if (!qt) return 0; const v = lista.slice(0, qt).sort((a, b) => b.d - a.d), pula = Math.max(0, qt - MAX), n = Math.min(MAX, qt); if (pula) { const fora = new Set(v.slice().sort((a, b) => a.v[4] * a.v[3] - b.v[4] * b.v[3]).slice(0, pula)); let k = 0; for (const b of v) if (!fora.has(b)) dados.set(b.v, k++ * 8); } else v.forEach((b, k) => dados.set(b.v, k * 8));
      geo.instanceCount = n; tab.needsUpdate = true; cam.getWorldDirection(U.uFrente.value); const era = renderer.getRenderTarget(); renderer.setRenderTarget(alvo); renderer.clear(true, false, false); renderer.render(cena, cam); renderer.setRenderTarget(era); return n;
    },
  };
}
