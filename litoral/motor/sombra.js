// Mapa de altura de sombra: para cada ponto do chao, a altura a partir da qual o sol chega.
// S(p) = maior valor de (superficie em p + d) - |d| tan(sol). Dobrando o alcance a cada passada, 10 passadas cobrem 1 km de sombra.
export function criaSombra(K, luz, terreno, passe, renderer) {
  const a = terreno.area, passo = Math.max(1, a.cel) * (luz.nivel < 2 ? 2 : 1), W = Math.min(4096, Math.round(a.lx / passo)), H = Math.min(4096, Math.round(a.lz / passo)), f = v => v.toFixed(3);
  const op = { type: K.HalfFloatType, format: K.RGFormat, depthBuffer: false, minFilter: K.LinearFilter, magFilter: K.LinearFilter };
  const sup = new K.WebGLRenderTarget(W, H, { ...op, format: K.RedFormat, generateMipmaps: true, minFilter: K.LinearMipmapLinearFilter }), A = new K.WebGLRenderTarget(W, H, op), B = new K.WebGLRenderTarget(W, H, op);
  const cam = new K.OrthographicCamera(-a.lx / 2, a.lx / 2, -a.lz / 2, a.lz / 2, 0, 4000); cam.position.set((a.x0 + a.x1) / 2, 2500, (a.z0 + a.z1) / 2); cam.rotation.x = -Math.PI / 2; cam.updateMatrixWorld(); // topo e base trocados: v cresce com z
  const cena = new K.Scene(), fontes = [], troca = [];
  const materialAltura = new K.ShaderMaterial({ side: K.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: K.CustomBlending, blendEquation: K.MaxEquation, blendSrc: K.OneFactor, blendDst: K.OneFactor,
    vertexShader: 'varying float vY; void main(){ mat4 m=modelMatrix;\n#ifdef USE_INSTANCING\n m=m*instanceMatrix;\n#endif\n vec4 w=m*vec4(position,1.); vY=w.y; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float vY; void main(){ gl_FragColor=vec4(vY,0.,0.,1.); }' });
  const U = { t: { value: null }, d: { value: new K.Vector2() }, q: { value: 0 }, ini: { value: 0 } };
  // mundo.sombraTeto [x, z, raio, teto]: morro que cresceu alem do tamanho real so faz sombra ate a altura verdadeira, para nao apagar a praia com sol baixo
  const teto = terreno.mundo.sombraTeto, corta = teto ? `h=mix(h,min(h,${f(teto[3])}),smoothstep(${f(teto[2])},${f(teto[2] * .75)},distance(p,vec2(${f(teto[0])},${f(teto[1])}))));` : '';
  const base = passe({ ...luz.uniforms }, `${luz.glsl} ${terreno.glsl} varying vec2 vUv; void main(){ vec2 p=vec2(${f(a.x0)},${f(a.z0)})+vUv*vec2(${f(a.lx)},${f(a.lz)}); float h=groundAt(p); ${corta} gl_FragColor=vec4(h<.05?-40.:h,0.,0.,1.); }`); // o mar fica fundo de proposito: nao faz sombra em si mesmo, a onda se resolve no shader dela
  const dobra = passe(U, `precision highp float; precision highp sampler2D; uniform sampler2D t; uniform vec2 d; uniform float q,ini; varying vec2 vUv; // d: quanto andar na textura; q: quanto a linha do sol desce nesse passo
    void main(){ vec2 v=vUv+d; float dentro=step(0.,min(min(v.x,v.y),min(1.-v.x,1.-v.y))); vec2 b=textureLod(t,v,0.).rg; b=vec2(mix(-900.,b.r-q,dentro),(ini>.5?0.:b.g)+length(d*vec2(${f(a.lx)},${f(a.lz)}))); vec2 a=textureLod(t,vUv,0.).rg; gl_FragColor=ini>.5?vec4(b,0.,1.):vec4(a.r>=b.r?a:b,0.,1.); }`);
  function superficie() { // o que faz sombra, visto de cima
    const alvo = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false;
    base(sup);
    if (fontes.length) {
      for (const o of fontes) { troca.push([o.malha, o.malha.parent, o.malha.material, o.malha.visible, o.malha.frustumCulled]); o.malha.material = o.material ?? materialAltura; o.malha.visible = true; o.malha.frustumCulled = false; cena.add(o.malha); }
      renderer.setRenderTarget(sup); renderer.render(cena, cam);
      while (troca.length) { const [m, pai, mat, vis, fc] = troca.pop(); m.material = mat; m.visible = vis; m.frustumCulled = fc; if (pai) pai.add(m); else cena.remove(m); }
    }
    luz.uniforms.uSup.value = sup.texture; luz.uniforms.uSupOn.value = 1; luz.uniforms.uSupPasso.value = passo; renderer.setRenderTarget(alvo); renderer.autoClear = auto;
  }
  function recalcula() { // mapa inteiro de uma vez; no jogo quem cuida disso, em faixas, e dia_sombra.js
    superficie(); const alvo = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false;
    const s = luz.uniforms.uSun.value, h = Math.hypot(s.x, s.z), tan = s.y / h, dx = s.x / h, dz = s.z / h; let de = sup, para = A, L = passo;
    for (let i = 0; i < 10; i++) { U.ini.value = i ? 0 : 1; U.t.value = de.texture; U.d.value.set(dx * L / a.lx, dz * L / a.lz); U.q.value = L * tan; dobra(para); de = para; para = para === A ? B : A; if (i) L *= 2; }
    luz.uniforms.uSombra.value = de.texture; luz.uniforms.uSombraQ.value.set(a.x0, a.z0, 1 / a.lx, 1 / a.lz); luz.uniforms.uSombraM.value = 0;
    renderer.setRenderTarget(alvo); renderer.autoClear = auto;
  }
  return { recalcula, superficie, sup, A, B, W, H, passo, registra(malha, material) { fontes.push({ malha, material }); }, tira(malha) { const i = fontes.findIndex(o => o.malha === malha); if (i >= 0) fontes.splice(i, 1); }, materialAltura };
}
