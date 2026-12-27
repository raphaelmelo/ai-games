// A cidade que acende. Cada luz.lampada() vira tres coisas: a poca de luz no chao (assada em uLuzRua, vista de cima), o ponto aceso com halo, e a coluna
// tremida na agua (assada na cortina da orla: uma faixa enrolada em volta da baia, rumo x altura, que o mar consulta pelo raio refletido).
// Tudo acende aos poucos com uAcende: quando uma lampada muda, so ela e desenhada, somando a diferenca. Lampada parada custa zero.
import { rampa } from './dia_paleta.js';

export const orlaGLSL = `
  uniform sampler2D uOrla; uniform vec4 uOrlaQ; // uOrlaQ: centro da baia (x,z), recuo das luzes a partir da linha d'agua, liga
  // Luz da orla que a agua devolve na direcao r. Anda pelo raio usando a distancia ate a praia, acha onde ele bate e le a cortina no borrao que a onda pede: agua lisa da ponto, agua mexida da coluna.
  vec3 orla(vec3 p, vec3 r, float sig){ if(uOrlaQ.w<=0.||r.y>.75) return vec3(0.); float hl=max(length(r.xz),.05), t=0., d=0.; vec2 h=r.xz/hl;
    for(int i=0;i<5;i++){ d=uOrlaQ.z-shoreAt(p.xz+h*t); t+=max(d*.97,2.); if(t>1500.) return vec3(0.); } if(d>60.) return vec3(0.);
    vec2 q=p.xz+h*t-uOrlaQ.xy; float y=p.y+r.y/hl*t, s=.9+1.15*sqrt(sig)*t, l=clamp(log2(s*.625)*.63093,0.,2.999), i=floor(l), u=atan(q.y,q.x)*.15915494+.5;
    float a=(clamp(y/(30.+4.8*pow(3.,i)),0.,1.)*23.+.5)/96.+i*.25, b=(clamp(y/(30.+4.8*pow(3.,i+1.)),0.,1.)*23.+.5)/96.+(i+1.)*.25; return mix(textureLod(uOrla,vec2(u,a),0.).rgb,textureLod(uOrla,vec2(u,min(b,.995)),0.).rgb,l-i); }
`;

const acesa = (u, h, s) => { const t = (u - h) / .012; if (t <= 0) return 0; if (t >= 1) return 1; if (s > .38) return t * t * (3 - 2 * t); return t < .14 ? .9 : t < .3 ? .05 : t < .42 ? .75 : t < .58 ? .08 : .5 + .5 * (t - .58) / .42; }; // umas tropecam antes de firmar
const acesaGLSL = 'float acesa(float h, float s){ float t=(uAcende-h)/.012; return t<=0.?0.:t>=1.?1.:s>.38?t*t*(3.-2.*t):t<.14?.9:t<.3?.05:t<.42?.75:t<.58?.08:.5+.5*(t-.58)/.42; }';

// Enquanto a cidade nao registra as dela: poste na calcada a cada 30 m, com sorteio fixo.
function provisorias(luz, terreno) {
  const a = terreno.area, m = terreno.mascara, d = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); }, P = [];
  for (let j = 0; j < a.lz / 14; j++) for (let i = 0; i < a.lx / 14; i++) { const x = a.x0 + (i + d(i, j, 1)) * 14, z = a.z0 + (j + d(i, j, 2)) * 14, v = m('rua', x, z); if (v < .36 || v > .58 || m('mata', x, z) > .4) continue; if (P.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < 29 * 29)) continue; P.push([x, z]); luz.lampada(x, terreno.altura(x, z) + 8.6, z, [1.55, .98, .50], 17, .06 + .6 * d(i, j, 3)); }
}

export function criaLuzesDaCidade(ctx, dia) {
  const { K, luz, terreno, renderer, quadro, camera } = ctx, a = terreno.area, U = luz.uniforms; if (luz.lampadas.length < 24) provisorias(luz, terreno);
  const L = luz.lampadas, n = L.length, sorte = L.map((l, i) => { const s = Math.sin((i + 1) * 91.17) * 43758.5453; return s - Math.floor(s); }), brilho = new Float32Array(n), centro = [-160, 0], RECUO = 72;
  // o poste da orla tambem joga luz para o lado do mar: uma segunda poca, larga e mais fraca, deitada na areia
  const g = (x, z) => { const q = 6, dx = terreno.margem(x + q, z) - terreno.margem(x - q, z), dz = terreno.margem(x, z + q) - terreno.margem(x, z - q), l = Math.hypot(dx, dz) || 1; return [-dx / l, -dz / l]; };
  const praia = L.map(l => { const m = terreno.margem(l.x, l.z); if (m < 16 || m > 125) return null; const [dx, dz] = g(l.x, l.z), x = l.x + dx * 19, z = l.z + dz * 19; return terreno.mascara('areia', x, z) > .55 && terreno.mascara('areia', l.x, l.z) < .5 ? [x, z] : null; });
  const LADO = [512, 800, 1200, 1200][luz.nivel], op = { type: K.HalfFloatType, format: K.RGBAFormat, depthBuffer: false, minFilter: K.LinearFilter, magFilter: K.LinearFilter }, chao = new K.WebGLRenderTarget(LADO, LADO, op), cortina = new K.WebGLRenderTarget(luz.nivel < 2 ? 1024 : 2048, 96, { ...op, wrapS: K.RepeatWrapping });
  const quad = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), mistura = { depthTest: false, depthWrite: false, transparent: true, blending: K.CustomBlending, blendEquation: K.AddEquation, blendSrc: K.OneFactor, blendDst: K.OneFactor, blendSrcAlpha: K.OneFactor, blendDstAlpha: K.OneFactor, side: K.DoubleSide };
  const geo = new K.InstancedBufferGeometry(); geo.setAttribute('position', new K.BufferAttribute(quad, 3)); const aP = new K.InstancedBufferAttribute(new Float32Array(n * 8), 4), aC = new K.InstancedBufferAttribute(new Float32Array(n * 6), 3); aP.setUsage(K.DynamicDrawUsage); aC.setUsage(K.DynamicDrawUsage); geo.setAttribute('aP', aP); geo.setAttribute('aC', aC); geo.instanceCount = 0;
  const geo4 = new K.InstancedBufferGeometry(); geo4.setAttribute('position', new K.BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap(l => [...quad].map((v, i) => (i % 3 === 2 ? l : v)))), 3)); geo4.setAttribute('aP', aP); geo4.setAttribute('aC', aC); geo4.instanceCount = 0; // a mesma lampada nos quatro borroes da cortina
  const f = v => v.toFixed(3), poca = new K.ShaderMaterial({ ...mistura, vertexShader: `attribute vec4 aP; attribute vec3 aC; varying vec3 vC; varying vec4 vQ; void main(){ float R=aP.w*1.55; vC=aC; vQ=vec4(position.xy*R,aP.w,aP.y); vec2 p=aP.xz+position.xy*R; gl_Position=vec4((p-vec2(${f(a.x0)},${f(a.z0)}))/vec2(${f(a.lx)},${f(a.lz)})*2.-1.,0.,1.); }`,
    fragmentShader: 'varying vec3 vC; varying vec4 vQ; void main(){ float d=length(vQ.xy), H=vQ.z*.46, e=H*H/(H*H+d*d); e*=sqrt(e)*smoothstep(1.55,.9,d/vQ.z); vec3 c=vC*(.36*e); gl_FragColor=vec4(c,dot(c,vec3(.25,.65,.10))*vQ.w); }' });
  const coluna = new K.ShaderMaterial({ ...mistura, vertexShader: `attribute vec4 aP; attribute vec3 aC; varying vec3 vC; varying vec4 vQ; void main(){ float l=position.z, s=1.6*pow(3.,l), topo=30.+4.8*pow(3.,l); vec2 q=aP.xz-vec2(${f(centro[0])},${f(centro[1])}); float R=max(length(q),40.), du=1.05/R*.15915494, u=atan(q.y,q.x)*.15915494+.5, y=aP.y+position.y*s*2.6, v=clamp(y/topo,0.,1.); vC=aC/s; vQ=vec4(position.x*2.6,(v*topo-aP.y)/s,0.,0.); float w=max(du,.6/${cortina.width}.); gl_Position=vec4((u+position.x*2.6*w)*2.-1.,((v*23.+.5)/96.+l*.25)*2.-1.,0.,1.); }`,
    fragmentShader: 'varying vec3 vC; varying vec4 vQ; void main(){ gl_FragColor=vec4(vC*exp(-.5*dot(vQ.xy,vQ.xy))*5.2,0.); }' });
  const cenaP = new K.Scene(), cenaC = new K.Scene(), cam = new K.Camera(), mP = new K.Mesh(geo, poca), mC = new K.Mesh(geo4, coluna); mP.frustumCulled = mC.frustumCulled = false; cenaP.add(mP); cenaC.add(mC); let limpo = false;
  U.uLuzRua.value = chao.texture; U.uLuzRuaQ.value.set(a.x0, a.z0, 1 / a.lx, 1 / a.lz); U.uOrla.value = cortina.texture; U.uOrlaQ.value.set(centro[0], centro[1], RECUO, 0);

  // o ponto de luz: miolo que nunca fica menor que um pixel e halo da maresia
  const g_ = new K.BufferGeometry(), pos = new Float32Array(n * 3), cor = new Float32Array(n * 3), dado = new Float32Array(n * 3); L.forEach((l, i) => { pos.set([l.x, l.y, l.z], i * 3); cor.set([l.r, l.g, l.b], i * 3); dado.set([l.h, sorte[i], l.alcance], i * 3); });
  g_.setAttribute('position', new K.BufferAttribute(pos, 3)); g_.setAttribute('aCor', new K.BufferAttribute(cor, 3)); g_.setAttribute('aDado', new K.BufferAttribute(dado, 3));
  const up = { uPx: { value: 900 } }, mat = luz.materialSoma({ uniforms: up,
    vertexShader: `${acesaGLSL} attribute vec3 aCor,aDado; uniform float uPx; varying vec3 vC,vP; varying vec2 vR; void main(){ float b=acesa(aDado.x,aDado.y); gl_PointSize=0.; gl_Position=vec4(2.,2.,2.,1.); if(b<=0.) return; vec4 v=viewMatrix*vec4(position,1.); v.xyz*=1.-min(1.2/max(-v.z,.01),.3); /* anda pelo raio do olho: o ponto fica em cima da luminaria tambem de perto (CENARIO) */ float px=uPx/max(-v.z,.5), tam=clamp(aDado.z*.012,.10,.22), r=tam*px, m=max(r,.78); vC=aCor*(b*11.*pow(min(r/m,1.),1.15)); vP=position; vR=vec2(m,clamp(1.5*px,3.,90.)); gl_PointSize=2.*vR.y+1.; gl_Position=projectionMatrix*v; }`,
    fragmentShader: 'varying vec3 vC,vP; varying vec2 vR; void main(){ vec2 q=(gl_PointCoord-.5)*(2.*vR.y+1.); float d=length(q); vec3 c=vC*(exp(-d*d/(vR.x*vR.x*1.1))+.032*exp(-d/(vR.y*.22))*smoothstep(1.,.6,d/vR.y)); gl_FragColor=somaLuz(c,vP)*naFrente(.6); }' });
  const extra = [], pontos = new K.Points(g_, mat); pontos.frustumCulled = false; pontos.name = 'lampadas'; pontos.visible = false; quadro.soma.add(pontos);

  return {
    pontos, chao, cortina, n,
    aplica(e, d, tudo) {
      const u = U.uAcende.value; up.uPx.value = renderer.domElement.height / 2 / Math.tan(camera.fov * Math.PI / 360); pontos.visible = u > 0; U.uOrlaQ.value.w = u > 0 ? 1 : 0; if (tudo || !limpo) { brilho.fill(0); limpo = false; }
      let k = 0; const P = aP.array, C = aC.array; for (let i = 0; i < n; i++) { const l = L[i], b = acesa(u, l.h, sorte[i]), q = b - brilho[i]; if (!q) continue; brilho[i] = b; P[k * 4] = l.x; P[k * 4 + 1] = l.y; P[k * 4 + 2] = l.z; P[k * 4 + 3] = Math.max(2, l.alcance); C[k * 3] = l.r * q; C[k * 3 + 1] = l.g * q; C[k * 3 + 2] = l.b * q; k++; if (praia[i]) extra.push(i, q); }
      const base = k; for (let j = 0; j < extra.length; j += 2) { const i = extra[j], l = L[i], q = extra[j + 1] * .46; P[k * 4] = praia[i][0]; P[k * 4 + 1] = l.y; P[k * 4 + 2] = praia[i][1]; P[k * 4 + 3] = 21; C[k * 3] = l.r * q; C[k * 3 + 1] = l.g * .90 * q; C[k * 3 + 2] = l.b * .72 * q; k++; } extra.length = 0;
      if (!k && limpo) return; const t = renderer.getRenderTarget(), ac = renderer.getClearAlpha(); for (const at of [aP, aC]) { at.clearUpdateRanges(); at.addUpdateRange(0, k * at.itemSize); at.needsUpdate = true; } geo.instanceCount = k; geo4.instanceCount = base; /* a poca da areia nao e lampada: nao entra na coluna da agua */
      for (const [alvo, cena] of [[chao, cenaP], [cortina, cenaC]]) { renderer.setRenderTarget(alvo); if (!limpo) { renderer.setClearAlpha(0); renderer.clear(true, false, false); renderer.setClearAlpha(ac); } if (k) renderer.render(cena, cam); }
      limpo = true; renderer.setRenderTarget(t); void rampa;
    },
    numeros: () => ({ lampadas: n, naAreia: praia.filter(Boolean).length, acesas: brilho.reduce((s, b) => s + (b > 0), 0) }),
  };
}
