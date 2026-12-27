// A sombra que anda com o sol. O mapa guarda, em cada ponto, a altura a partir da qual a luz chega; altura mistura bem, entao o jogo tem sempre dois mapas
// (o de agora e o de daqui a pouco) na mesma textura, desliza de um para o outro e calcula o seguinte em faixas, umas poucas por quadro. Nada pula.
export function criaSombraDoDia(ctx, dia) {
  const { K, luz, terreno, passe, renderer, sombra } = ctx, { sup, A, B, W, H, passo } = sombra, a = terreno.area, U = luz.uniforms, f = v => v.toFixed(3), gl = renderer.getContext();
  const PASSADAS = Math.ceil(Math.log2(3200 / passo)) + 1, LINHAS = Math.max(8, Math.round([5e5, 5e5, 7e5, 1.4e6][luz.nivel] / W)), ALCANCE = 2.6; // LINHAS: quantas linhas do mapa por quadro; ALCANCE: segundos de relogio que cada mapa novo adianta
  const par = new K.WebGLRenderTarget(W, H, { type: K.HalfFloatType, format: K.RGBAFormat, depthBuffer: false, minFilter: K.LinearFilter, magFilter: K.LinearFilter }); // rg um mapa, ba o outro
  const u = { t: { value: null }, d: { value: new K.Vector2() }, q: { value: 0 }, ini: { value: 0 } };
  const dobra = passe(u, `precision highp float; precision highp sampler2D; uniform sampler2D t; uniform vec2 d; uniform float q,ini; varying vec2 vUv; // d: quanto andar na textura; q: quanto a linha do sol desce nesse passo
    void main(){ vec2 v=vUv+d; float dentro=step(0.,min(min(v.x,v.y),min(1.-v.x,1.-v.y))); vec2 b=textureLod(t,v,0.).rg; b=vec2(mix(-900.,b.r-q,dentro),(ini>.5?0.:b.g)+length(d*vec2(${f(a.lx)},${f(a.lz)}))); vec2 a=textureLod(t,vUv,0.).rg; gl_FragColor=ini>.5?vec4(b,0.,1.):vec4(a.r>=b.r?a:b,0.,1.); }`);
  // acabamento: o degrau do lado da sombra vira rampa (contorno liso, sem serra), a distancia de quem faz a sombra vaza para fora da borda, e quem esta colado no chao nao se risca
  const ua = { t: { value: null }, uBase: { value: sup.texture }, uPx: { value: new K.Vector2(1 / W, 1 / H) }, uLado: { value: new K.Vector2() } };
  const acaba = passe(ua, `precision highp float; precision highp sampler2D; uniform sampler2D t,uBase; uniform vec2 uPx,uLado; varying vec2 vUv;
    void main(){ vec2 s=textureLod(t,vUv,0.).rg; float b=max(textureLod(uBase,vUv,0.).r,-.5), g=s.r>b-1.?s.g:0.; for(int i=-2;i<=2;i++){ if(i==0) continue; vec2 q=textureLod(t,vUv+uLado*(float(i)*2.6),0.).rg; if(q.r>b-1.) g=max(g,q.g); }
      float S=0.,P=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); S+=w*max(textureLod(t,vUv+vec2(x,y)*uPx*.85,0.).r,b-5.); P+=w; }
      gl_FragColor=vec2(S/P-.32*exp(-g*.12),g).xyxy; }`);
  const mapas = [null, null]; let fila = null, ativo = 0, inicio = 0;
  const erguido = a => (a >= 8.8 ? a : a + (8.8 - a) * .42);
  const direcao = T => { const h = dia.horaDe(T), v = new K.Vector3(), alt = dia.altDe(h); if (alt < -1.3) return { quem: 'lua', T, v: dia.luaEm(T) }; dia.vetor(erguido(alt), dia.rumoDe(h), v); return { quem: 'sol', T, alt, v }; };
  const tan = m => m.v.y / Math.hypot(m.v.x, m.v.z);
  const comeca = m => { const h = Math.hypot(m.v.x, m.v.z); fila = { m, i: 0, y: 0, de: sup, para: A, L: passo, dx: m.v.x / h, dz: m.v.z / h, tan: m.v.y / h, fase: 0 }; };
  // uma faixa de linhas; devolve true quando o mapa inteiro ficou pronto para o acabamento
  function anda(linhas) {
    const q = fila; while (linhas > 0 && q.i < PASSADAS) {
      const n = Math.min(linhas, H - q.y); u.ini.value = q.i ? 0 : 1; u.t.value = q.de.texture; u.d.value.set(q.dx * q.L / a.lx, q.dz * q.L / a.lz); u.q.value = q.L * q.tan;
      q.para.scissorTest = n < H; q.para.scissor.set(0, q.y, W, n); dobra(q.para); q.para.scissorTest = false; q.y += n; linhas -= n;
      if (q.y >= H) { q.de = q.para; q.para = q.de === A ? B : A; if (q.i) q.L *= 2; q.i++; q.y = 0; }
    }
    return q.i >= PASSADAS;
  }
  function grava(lado, y = 0, n = H) { const q = fila; ua.t.value = q.de.texture; ua.uLado.value.set(-q.dz / a.lx, q.dx / a.lz); par.scissorTest = n < H; par.scissor.set(0, y, W, n); renderer.setRenderTarget(par); gl.colorMask(!lado, !lado, !!lado, !!lado); acaba(par); gl.colorMask(true, true, true, true); par.scissorTest = false; }
  function tudo() { // de uma vez: abertura, foto e salto no relogio
    const t = renderer.getRenderTarget(), m = direcao(dia.T); comeca(m); anda(1e9); grava(0); grava(1); mapas[0] = mapas[1] = m; ativo = 0; inicio = dia.T; fila = null; U.uSombra.value = par.texture; U.uSombraM.value = 0; U.uSombraQ.value.set(a.x0, a.z0, 1 / a.lx, 1 / a.lz); renderer.setRenderTarget(t);
  }
  return {
    tudo, par, info: { PASSADAS, LINHAS, W, H, passo },
    refaz() { sombra.superficie(); tudo(); },
    aplica(e, d, inteiro) {
      if (inteiro) return tudo();
      const t = renderer.getRenderTarget(), v = mapas[1 - ativo], ag = direcao(dia.T); // ag: a luz de agora; v: o mapa para onde estamos deslizando
      if (v.T > inicio) { const x = v.quem === mapas[ativo].quem ? (tan(ag) - tan(mapas[ativo])) / ((tan(v) - tan(mapas[ativo])) || 1e-6) : v.quem === dia.principal ? 1 : 0; U.uSombraM.value = ativo ? 1 - Math.min(1, Math.max(0, x)) : Math.min(1, Math.max(0, x)); }
      if (!fila) { const alvo = Math.max(v.T, dia.T) + ALCANCE, m = direcao(alvo); if (m.quem !== v.quem || m.v.distanceToSquared(v.v) > 2e-5) comeca(m); }
      else if (!fila.fase) { if (anda(LINHAS)) fila.fase = 1; }
      else if (dia.T >= v.T - .02 || v === mapas[ativo]) { // chegamos no mapa de destino: ele vira a origem, e a metade velha recebe o proximo
        const lado = ativo; U.uSombraM.value = ativo ? 0 : 1; grava(lado, fila.y, Math.min(LINHAS * 2, H - fila.y)); fila.y += LINHAS * 2; if (fila.y >= H) { mapas[1 - lado] = { ...v, v: ag.v.clone() }; mapas[lado] = fila.m; ativo = 1 - lado; inicio = dia.T; fila = null; }
      }
      renderer.setRenderTarget(t);
    },
  };
}
