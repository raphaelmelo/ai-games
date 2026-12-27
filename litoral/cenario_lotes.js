// Quadras de instancias com niveis de detalhe. Cada objeto ocupa 16 bytes; por quadro copiam-se so as quadras visiveis.
// Serve a mata inteira (umas 40 mil arvores) com poucas chamadas de desenho e quase nada de JS.
export const respiro = (fatia = 8) => { let t = performance.now(); return async () => { if (performance.now() - t > fatia) { await new Promise(r => (globalThis.scheduler?.yield ? scheduler.yield().then(r) : setTimeout(r))); t = performance.now(); } }; };

export function criaLotes(K, { inst, grupo, grupos, lado = 40, sobe = 12, desce = 2 }) {
  const n = grupo.length; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let i = 0; i < n; i++) { const x = inst[i * 4], z = inst[i * 4 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const nx = Math.max(1, Math.ceil((x1 - x0 + .1) / lado)), nz = Math.max(1, Math.ceil((z1 - z0 + .1) / lado)), nq = nx * nz, chave = new Uint32Array(n), conta = new Uint32Array(nq * grupos + 1);
  for (let i = 0; i < n; i++) { const q = Math.min(nz - 1, (inst[i * 4 + 2] - z0) / lado | 0) * nx + Math.min(nx - 1, (inst[i * 4] - x0) / lado | 0); conta[(chave[i] = q * grupos + grupo[i]) + 1]++; }
  for (let i = 0; i < nq * grupos; i++) conta[i + 1] += conta[i]; const vai = conta.slice(), dados = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const o = vai[chave[i]]++; dados[o * 4] = inst[i * 4]; dados[o * 4 + 1] = inst[i * 4 + 1]; dados[o * 4 + 2] = inst[i * 4 + 2]; dados[o * 4 + 3] = inst[i * 4 + 3]; }
  // caixa de cada quadra com gente
  const Q = []; for (let q = 0; q < nq; q++) { const a = conta[q * grupos], b = conta[(q + 1) * grupos]; if (a === b) continue; let mi = 1e9, ma = -1e9, xa = 1e9, xb = -1e9, za = 1e9, zb = -1e9; for (let i = a; i < b; i++) { const x = dados[i * 4], y = dados[i * 4 + 1], z = dados[i * 4 + 2]; if (y < mi) mi = y; if (y > ma) ma = y; if (x < xa) xa = x; if (x > xb) xb = x; if (z < za) za = z; if (z > zb) zb = z; } const g = []; for (let k = 0; k < grupos; k++) if (conta[q * grupos + k + 1] > conta[q * grupos + k]) g.push(k, conta[q * grupos + k], conta[q * grupos + k + 1]); Q.push({ a, b, g, cx: (xa + xb) / 2, cy: (mi + ma) / 2 + (sobe - desce) / 2, cz: (za + zb) / 2, hx: (xb - xa) / 2 + 6, hy: (ma - mi) / 2 + (sobe + desce) / 2, hz: (zb - za) / 2 + 6 }); }
  const m = Q.length, dmin = new Float32Array(m), dmax = new Float32Array(m), vis = new Uint16Array(m), fr = new K.Frustum(), pv = new K.Matrix4();
  return {
    dados, n, quadras: m,
    // quem esta na tela, do mais perto para o mais longe (o de perto tapa o de longe antes de pagar o pixel)
    olha(cam, folga = 8) {
      fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const P = fr.planes, { x, y, z } = cam.position; let k = 0;
      for (let i = 0; i < m; i++) { const q = Q[i], dx = Math.abs(x - q.cx), dy = Math.abs(y - q.cy), dz = Math.abs(z - q.cz), ax = Math.max(0, dx - q.hx), ay = Math.max(0, dy - q.hy), az = Math.max(0, dz - q.hz), d = Math.sqrt(ax * ax + ay * ay + az * az), f = folga + d * .03; let dentro = true;
        for (let p = 0; p < 6; p++) { const N = P[p].normal; if (N.x * q.cx + N.y * q.cy + N.z * q.cz + P[p].constant + Math.abs(N.x) * q.hx + Math.abs(N.y) * q.hy + Math.abs(N.z) * q.hz < -f) { dentro = false; break; } }
        if (!dentro) continue; dmin[i] = d; dmax[i] = Math.sqrt((dx + q.hx) ** 2 + (dy + q.hy) ** 2 + (dz + q.hz) ** 2); vis[k++] = i; }
      const s = vis.subarray(0, k); s.sort((a, b) => dmin[a] - dmin[b]); return s;
    },
    // niveis de perto: escolhe objeto por objeto (a quadra inteira seria desperdicio de triangulo). saida.k0 e .k1 encurtam o comeco e o fim da faixa so para aquele grupo
    peneira(cam, s, de, ate, saidas, raio = 9) {
      for (const o of saidas) if (o) o.n = 0; const P = fr.planes, { x, y, z } = cam.position;
      for (let j = 0; j < s.length; j++) { const i = s[j]; if (dmin[i] > ate) break; const g = Q[i].g;
        for (let k = 0; k < g.length; k += 3) { const o = saidas[g[k]]; if (!o) continue; const a0 = de * (o.k0 ?? 1), a1 = ate * (o.k1 ?? 1); if (dmin[i] > a1 || dmax[i] < a0) continue; const d0 = a0 > 0 ? a0 * a0 : -1, d1 = a1 * a1, h = o.meio ?? 5; if (o.n + g[k + 2] - g[k + 1] > o.cap) o.cresce(o.n + g[k + 2] - g[k + 1]); let n = o.n; const A = o.arr;
          for (let q = g[k + 1] * 4, f = g[k + 2] * 4; q < f; q += 4) { const X = dados[q], Y = dados[q + 1] + h, Z = dados[q + 2], u = X - x, v = Y - y, w = Z - z, d = u * u + v * v + w * w; if (d > d1 || d < d0) continue; let fora = false; for (let p = 0; p < 5; p++) { const N = P[p].normal; if (N.x * X + N.y * Y + N.z * Z + P[p].constant < -raio) { fora = true; break; } } if (fora) continue; const c = n++ * 4; A[c] = X; A[c + 1] = dados[q + 1]; A[c + 2] = Z; A[c + 3] = dados[q + 3]; } o.n = n; } }
    },
    // copia para cada saida as instancias das quadras que tocam a faixa [de, ate]. saidas: uma por grupo, ou uma so para todos
    enche(s, de, ate, saidas) {
      for (const o of saidas) if (o) o.n = 0; const junto = saidas.length === 1;
      for (let j = 0; j < s.length; j++) { const i = s[j]; if (dmin[i] > ate) break; if (dmax[i] < de) continue; const q = Q[i];
        if (junto) poe(saidas[0], q.a, q.b); else for (let k = 0; k < q.g.length; k += 3) { const o = saidas[q.g[k]]; if (o) poe(o, q.g[k + 1], q.g[k + 2]); } }
      function poe(o, a, b) { const c = b - a; if (o.n + c > o.cap) o.cresce(o.n + c); o.arr.set(dados.subarray(a * 4, b * 4), o.n * 4); o.n += c; }
    },
  };
}

// Malha instanciada cuja lista e refeita quando a camera anda
export function saidaDeLote(K, base, material, cap = 256) {
  const o = { n: 0, cap: 0, arr: null, tri: (base.index ? base.index.count : base.attributes.position.count) / 3 }, faz = c => { const g = new K.InstancedBufferGeometry(); g.setIndex(base.index); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); const a = new K.InstancedBufferAttribute(new Float32Array(c * 4), 4); a.setUsage(K.DynamicDrawUsage); if (o.arr) a.array.set(o.arr); g.setAttribute('aI', a); g.instanceCount = o.n; o.arr = a.array; o.at = a; o.cap = c; return g; };
  const malha = o.malha = new K.Mesh(faz(cap), material); malha.frustumCulled = false; malha.matrixAutoUpdate = false; malha.visible = false;
  o.cresce = q => { const v = malha.geometry; malha.geometry = faz(Math.ceil(q * 1.5)); v.index = null; v.dispose(); };
  o.fecha = () => { malha.visible = o.n > 0; malha.geometry.instanceCount = o.n; if (!o.n) return; o.at.clearUpdateRanges(); o.at.addUpdateRange(0, o.n * 4); o.at.needsUpdate = true; };
  return o;
}

// Primeira aparicao sem engasgo: cada malha e desenhada uma vez (um triangulo so) num alvo minusculo durante a montagem, com folga entre uma e outra.
// Assim programa, textura e vertice ja estao na placa quando a camera olhar para elas. Quadras que dividem material e vertices entram uma vez.
export async function aquece(ctx, raiz, sopra = async () => {}) {
  const { K, renderer, camera } = ctx; if (!renderer?.isWebGLRenderer) return; const alvo = new K.WebGLRenderTarget(4, 4, { depthBuffer: true }), cena = new K.Scene(), L = [], visto = new Map(); cena.matrixWorldAutoUpdate = false;
  raiz.traverse(o => { const p = o.isMesh && o.geometry?.attributes?.position; if (!p) return; const m = visto.get(p) ?? visto.set(p, new Set()).get(p), k = o.material.vertexShader ? o.material.vertexShader + o.material.fragmentShader : o.material.uuid; if (m.has(k) && !o.geometry.isInstancedBufferGeometry) return; m.add(k); L.push(o); });
  for (const m of L) { const g = m.geometry, pai = m.parent, vis = m.visible, fc = m.frustumCulled, n = g.instanceCount, d = { ...g.drawRange }, guarda = renderer.getRenderTarget(); m.visible = true; m.frustumCulled = false; if (g.isInstancedBufferGeometry) g.instanceCount = 1; g.setDrawRange(d.start, 3); cena.children.push(m); m.parent = cena; renderer.setRenderTarget(alvo);
    try { renderer.render(cena, camera); } catch (e) { console.warn('aquece:', m.name, e?.message); } renderer.setRenderTarget(guarda); cena.children.length = 0; m.parent = pai; m.visible = vis; m.frustumCulled = fc; if (g.isInstancedBufferGeometry) g.instanceCount = n; g.setDrawRange(d.start, d.count); await sopra(); }
  alvo.dispose();
}
