// Milhares de objetos com poucas chamadas: os dados de cada um ficam numa textura, e cada nivel de detalhe recebe so a lista de indices do quadro.
// Quem anima e o shader; em JS sobra escolher quem aparece e em que nivel.
export const LARG = 1024;

export function sorte(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Da a vez ao navegador entre um pedaco e outro da montagem, para a tela nunca parar. Quem manda na pausa e ctx.vez (motor/vez.js); sem ele (vitrine, teste em Node), a pausa e nossa.
export function folego(limite = 6, vez = null) {
  let t = performance.now(), maior = 0, total = 0; const conta = () => { const d = performance.now() - t; maior = Math.max(maior, d); total += d; globalThis.__fatias?.push([d, new Error().stack.split('\n').slice(3, 6).map(l => l.trim().split('/').pop()).join(' < ')]); }, nossa = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  const f = async () => { if (performance.now() - t < limite) return; conta(); await (vez ? vez.pausa() : nossa()); t = performance.now(); };
  f.fim = () => { conta(); return { maior: +maior.toFixed(1), total: +total.toFixed(1) }; };
  return f;
}

export const texGLSL = `
  #ifndef LOTES
  #define LOTES
  vec3 abreCor(float v){ vec3 c=vec3(floor(v*1.52587890625e-5),mod(floor(v*.00390625),256.),mod(v,256.))*.00392156862745; return c*c*(c*.3+.7); }
  vec3 giraY(vec3 p, float a){ float s=sin(a), c=cos(a); return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x); }
  float semente(float i, float k){ return fract(sin(i*12.9898+k*78.233)*43758.5453); }
  #endif
`;

// Tabela de objetos: `tex` pontos de 4 numeros por objeto, sempre na mesma linha.
export class Tabela {
  constructor(K, n, tex, nome) {
    this.n = 0; this.max = n; this.tex = tex; this.porLinha = Math.floor(LARG / tex); this.nome = nome;
    const h = Math.max(1, Math.ceil(n / this.porLinha));
    this.d = new Float32Array(LARG * h * 4); this.t = new K.DataTexture(this.d, LARG, h, K.RGBAFormat, K.FloatType); this.t.needsUpdate = true;
    this.uniforme = { value: this.t };
    this.glsl = `uniform highp sampler2D ${nome}; vec4 ${nome}_(int i, int k){ return texelFetch(${nome},ivec2((i%${this.porLinha})*${tex}+k,i/${this.porLinha}),0); }`;
  }
  pos(i, k = 0) { return (((i / this.porLinha | 0) * LARG) + (i % this.porLinha) * this.tex + k) * 4; }
  poe(i, k, a, b, c, d) { const p = this.pos(i, k), t = this.d; t[p] = a; t[p + 1] = b; t[p + 2] = c; t[p + 3] = d; }
}

// Indices de um nivel de detalhe
export class Nivel {
  constructor(K, geo, material, max, ate, { ordem = 0, nome = '' } = {}) {
    const g = new K.InstancedBufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index);
    this.ids = new Float32Array(Math.max(1, max)); this.at = new K.InstancedBufferAttribute(this.ids, 1); this.at.setUsage(K.DynamicDrawUsage); g.setAttribute('aId', this.at); g.instanceCount = 0;
    this.malha = new K.Mesh(g, material); this.malha.frustumCulled = false; this.malha.matrixAutoUpdate = false; this.malha.renderOrder = ordem; this.malha.name = nome; this.malha.visible = false;
    this.geo = g; this.n = 0; this.max = max; this.ate = ate; this.tri = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  }
  fecha() {
    const n = Math.min(this.n, this.max); this.geo.instanceCount = n; this.malha.visible = n > 0;
    if (n) { this.at.clearUpdateRanges(); this.at.addUpdateRange(0, n); this.at.needsUpdate = true; }
  }
}

// O que a camera enxerga: quatro planos dos lados e o de perto, tirados da matriz.
export class Olho {
  constructor(K) { this.m = new K.Matrix4(); this.p = new Float32Array(24); this.x = this.y = this.z = 0; this.k = 1; }
  mira(cam) {
    const e = this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, p = this.p, w = [[1, 0], [-1, 0], [1, 1], [-1, 1], [1, 2], [-1, 2]];
    for (let i = 0; i < 6; i++) { const s = w[i][0], c = w[i][1], a = e[3] + s * e[c], b = e[7] + s * e[4 + c], d = e[11] + s * e[8 + c], f = e[15] + s * e[12 + c], l = 1 / Math.hypot(a, b, d); p[i * 4] = a * l; p[i * 4 + 1] = b * l; p[i * 4 + 2] = d * l; p[i * 4 + 3] = f * l; }
    const q = cam.matrixWorld.elements; this.x = q[12]; this.y = q[13]; this.z = q[14];
    this.k = 1.1918 * cam.projectionMatrix.elements[5] / 2; // quanto a lente aproxima: 1 numa vertical de 61,5 graus
  }
  ve(x, y, z, r) { const p = this.p; for (let i = 0; i < 20; i += 4) if (p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3] < -r) return false; return true; }
}

// Um povo de objetos parados, repartido em quadras do chao. Quadra inteira fora da tela custa uma conta so.
export class Quadras {
  constructor(lado = 22) { this.lado = lado; this.itens = []; }
  // t0 e t1: quando ele esta ali, no relogio do voo
  junta(i, x, y, z, r, t0 = -1e9, t1 = 1e9) { this.itens.push([i, x, y, z, r, t0, t1]); }
  fecha() {
    const L = this.lado, g = new Map(); for (const o of this.itens) { const k = Math.floor(o[1] / L) + ',' + Math.floor(o[3] / L); let a = g.get(k); if (!a) g.set(k, a = []); a.push(o); }
    const n = this.itens.length; this.id = new Float32Array(n); this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); this.r = new Float32Array(n); this.t0 = new Float32Array(n); this.t1 = new Float32Array(n); this.q = []; let p = 0;
    for (const a of g.values()) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; const ini = p; for (const o of a) { this.id[p] = o[0]; this.x[p] = o[1]; this.y[p] = o[2]; this.z[p] = o[3]; this.r[p] = o[4]; this.t0[p] = o[5]; this.t1[p] = o[6]; p++; x0 = Math.min(x0, o[1]); x1 = Math.max(x1, o[1]); y0 = Math.min(y0, o[2]); y1 = Math.max(y1, o[2] + o[4]); z0 = Math.min(z0, o[3]); z1 = Math.max(z1, o[3]); }
      const rm = Math.max(...a.map(o => o[4])), me = (k, f) => a.reduce((m, o) => f(m, o[k]), a[0][k]); this.q.push({ cedo: me(5, Math.min), todos: me(5, Math.max), primeiro: me(6, Math.min), ultimo: me(6, Math.max), ini, fim: p, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + rm }); }
    this.itens = null; return this;
  }
  // niveis: do mais perto para o mais longe, cada um com `ate` em metros. folga: quanto alem do proprio tamanho o objeto ainda conta (sombra comprida entra na tela antes do dono).
  escolhe(olho, niveis, k = 1, folga = 0, T = 0) {
    const nn = niveis.length, { x, y, z, id, r, t0, t1 } = this, ox = olho.x, oy = olho.y, oz = olho.z, fim2 = niveis.map(n => (n.ate * k) ** 2);
    for (const q of this.q) {
      if (T < q.cedo || T > q.ultimo) continue; const inteira = T >= q.todos && T <= q.primeiro; // ninguem chegando nem saindo daqui agora
      const dx = q.x - ox, dy = q.y - oy, dz = q.z - oz, d = Math.sqrt(dx * dx + dy * dy + dz * dz), perto = Math.max(0, d - q.r), longe = d + q.r;
      if (perto * perto > fim2[nn - 1] || !olho.ve(q.x, q.y, q.z, q.r + folga)) continue;
      const n = q.fim - q.ini; let a = 0; while (perto * perto > fim2[a]) a++;
      if (inteira && longe * longe <= fim2[a] && (a > 0 || folga)) { const N = niveis[a]; if (N.n + n <= N.max) { N.ids.set(id.subarray(q.ini, q.fim), N.n); N.n += n; } continue; }
      for (let i = q.ini; i < q.fim; i++) { if (!inteira && (T < t0[i] || T > t1[i])) continue; const ex = x[i] - ox, ey = y[i] - oy, ez = z[i] - oz, e = ex * ex + ey * ey + ez * ez; let b = a; while (b < nn && e > fim2[b]) b++; if (b === nn || (b < 2 && !olho.ve(x[i], y[i], z[i], r[i] + folga))) continue; const N = niveis[b]; if (N.n < N.max) N.ids[N.n++] = id[i]; }
    }
  }
}
