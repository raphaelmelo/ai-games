// A linha d'agua como uma regua: `s` anda ao longo da praia, `d` se afasta da agua (positivo em terra). Tudo na praia e posto nessas duas medidas.
export function leOrla(dados, terreno, { alisa = 1 } = {}) {
  const cru = dados?.praia?.enseada ?? dados?.praia ?? dados?.orla, pts = pontosDe(cru) ?? daMargem(terreno); if (!pts || pts.length < 4) return null;
  // reamostra a cada 4 m e amacia a direcao, para fileira e caminhada nao fazerem quina
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const L = S[S.length - 1], n = Math.max(8, Math.round(L / 4) + 1), passo = L / (n - 1), X = new Float32Array(n), Z = new Float32Array(n), W = new Float32Array(n); let k = 0;
  for (let i = 0; i < n; i++) { const s = i * passo; while (k < S.length - 2 && S[k + 1] < s) k++; const f = Math.min(1, Math.max(0, (s - S[k]) / Math.max(1e-6, S[k + 1] - S[k]))), a = pts[k], b = pts[k + 1]; X[i] = a.x + (b.x - a.x) * f; Z[i] = a.z + (b.z - a.z) * f; W[i] = a.w + (b.w - a.w) * f; }
  const liso = (A, v) => { for (let r = 0; r < v; r++) { let ant = A[0]; for (let i = 1; i < n - 1; i++) { const t = A[i]; A[i] = (ant + 2 * t + A[i + 1]) / 4; ant = t; } } }; liso(X, Math.round(4 * alisa)); liso(Z, Math.round(4 * alisa)); liso(W, 6);
  let NX = new Float32Array(n), NZ = new Float32Array(n); for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1; NX[i] = -dz / l; NZ[i] = dx / l; }
  // a normal aponta para a terra
  let v = 0; for (let i = 0; i < n; i += 3) v += terreno.margem(X[i] + NX[i] * 14, Z[i] + NZ[i] * 14) - terreno.margem(X[i] - NX[i] * 14, Z[i] - NZ[i] * 14); if (v < 0) for (let i = 0; i < n; i++) { NX[i] = -NX[i]; NZ[i] = -NZ[i]; }
  liso(NX, 6); liso(NZ, 6);
  const o = {
    n, passo, L, X, Z, NX, NZ, W, cru,
    // ponto na regua; devolve [x, z, rumo da praia no sentido de s crescente]
    ponto(s, d, a = [0, 0, 0]) { const q = Math.min(n - 1.001, Math.max(0, s / passo)), i = q | 0, f = q - i, nx = NX[i] + (NX[i + 1] - NX[i]) * f, nz = NZ[i] + (NZ[i + 1] - NZ[i]) * f; a[0] = X[i] + (X[i + 1] - X[i]) * f + nx * d; a[1] = Z[i] + (Z[i + 1] - Z[i]) * f + nz * d; const dx = X[i + 1] - X[i], dz = Z[i + 1] - Z[i]; a[2] = Math.atan2(dx, dz); return a; },
    normal(s, a = [0, 0]) { const q = Math.min(n - 1.001, Math.max(0, s / passo)), i = q | 0, f = q - i; a[0] = NX[i] + (NX[i + 1] - NX[i]) * f; a[1] = NZ[i] + (NZ[i + 1] - NZ[i]) * f; return a; },
    largura(s) { const q = Math.min(n - 1.001, Math.max(0, s / passo)), i = q | 0; return W[i] + (W[i + 1] - W[i]) * (q - i); },
    perto(x, z) { let m = 1e9, k = 0; for (let i = 0; i < n; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < m) { m = d; k = i; } } const s = k * passo, a = [0, 0]; o.normal(s, a); return [s + ((x - X[k]) * -a[1] + (z - Z[k]) * a[0]) * (((X[Math.min(n - 1, k + 1)] - X[Math.max(0, k - 1)]) * -a[1] + (Z[Math.min(n - 1, k + 1)] - Z[Math.max(0, k - 1)]) * a[0]) < 0 ? -1 : 1), (x - X[k]) * a[0] + (z - Z[k]) * a[1]]; },
  };
  return o;
}
// A avenida como regua: `s` metros andados do Maluf para a Peninsula, `x` metros do eixo para o MAR. As faixas (calcadao, ciclovia, guarda_corpo...) vem de mundo.orla, pelo nome.
export function leVia(dados, terreno) {
  const E = dados?.praia?.enseada, av = E?.avenida; if (!Array.isArray(av) || av.length < 4) return null; const o = leOrla({ praia: { pontos: av.map(p => [p[0] ?? p.x, p[1] ?? p.z]) } }, terreno, { alisa: .25 }); if (!o) return null;
  const F = {}; for (const f of terreno.mundo?.orla ?? dados?.mundo?.orla ?? []) { const [n, a, b] = Array.isArray(f) ? f : [f.nome, f.de, f.ate]; F[n] ??= { a: Math.min(a, b ?? a), b: Math.max(a, b ?? a) }; }
  for (const k in F) { F[k].meio = (F[k].a + F[k].b) / 2; F[k].larg = F[k].b - F[k].a; }
  const em = (s, x, a = [0, 0, 0]) => o.ponto(s, -x, a), perto = (x, z) => { const [s, d] = o.perto(x, z); return [s, -d]; };
  return { ...o, faixas: F, em, onde: perto, maior: Math.max(...Object.values(F).map(f => f.b), 0) };
}
const num = (o, ...ks) => { for (const k of ks) if (typeof o?.[k] === 'number') return o[k]; };
function pontosDe(c) {
  if (!c) return null; let a = Array.isArray(c) ? c : null; if (!a) for (const k of ['linha_dagua', 'linha', 'agua', 'pontos', 'orla', 'enseada', 'praia']) { const v = c[k]; if (Array.isArray(v) && v.length > 3) { a = v; break; } if (v && Array.isArray(v.pontos)) { a = v.pontos; break; } } if (!a) return null;
  return a.map(p => Array.isArray(p) ? { x: p[0], z: p[1], w: p[4] ?? p[2] ?? 45 } : { x: num(p, 'x'), z: num(p, 'z'), w: num(p, 'larg', 'largura', 'areia', 'largura_areia', 'w') ?? 45 }).filter(p => Number.isFinite(p.x) && Number.isFinite(p.z));
}
// Sem o arquivo da praia: acha a linha d'agua pela propria margem do terreno, andando em cima do zero onde ha areia.
function daMargem(t) {
  const a = t.area ?? { x0: -400, z0: -700, x1: 400, z1: 700 }, P = []; let melhor = null;
  const zero = (x, z) => { for (let i = 0; i < 12; i++) { const m = t.margem(x, z); if (Math.abs(m) < .15) break; const gx = t.margem(x + 2, z) - t.margem(x - 2, z), gz = t.margem(x, z + 2) - t.margem(x, z - 2), g = gx * gx + gz * gz; if (g < 1e-4) return null; const p = Math.max(-6, Math.min(6, m)) * 4 / g; x -= gx * p / 4; z -= gz * p / 4; } return Math.abs(t.margem(x, z)) < 1 ? [x, z] : null; };
  const praia = (x, z) => { const gx = t.margem(x + 2, z) - t.margem(x - 2, z), gz = t.margem(x, z + 2) - t.margem(x, z - 2), l = Math.hypot(gx, gz) || 1; let w = 0; for (let d = 4; d < 110; d += 3) { if (t.mascara('areia', x + gx / l * d, z + gz / l * d) > .4) w = d; else if (d > w + 9) break; } return [w, gx / l, gz / l]; };
  const cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2;
  for (let i = 0; i < 60; i++) { const z = cz + ((i % 2 ? 1 : -1) * (i >> 1)) * 12; for (let x = Math.min(a.x1 - 5, cx + 500); x > cx - 300; x -= 4) if (t.margem(x, z) > 0 && t.margem(x - 4, z) <= 0) { const p = zero(x, z); if (p && praia(...p)[0] > 14) { melhor = p; break; } } if (melhor) break; } if (!melhor) return null;
  for (const s of [1, -1]) { let [x, z] = melhor; const Q = []; let falta = 0; for (let i = 0; i < 400 && falta < 6; i++) { const [w, nx, nz] = praia(x, z); if (w < 10) falta++; else falta = 0; Q.push({ x, z, w: Math.max(w, 10) }); const p = zero(x - nz * 5 * s, z + nx * 5 * s); if (!p) break; [x, z] = p; } Q.length -= Math.min(falta, Q.length); if (s > 0) P.push(...Q.reverse()); else P.push(...Q.slice(1)); }
  return P;
}
