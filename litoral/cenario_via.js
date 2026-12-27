// A avenida da orla como regua: `s` anda nela (do Maluf para a Peninsula), `lat` se afasta do eixo (positivo para o mar).
// E a mesma conta do mapa (mundo/scripts/orla.py): o objeto cai em cima da tinta do chao. As faixas vem SEMPRE de mundo.orla, pelo nome.
const PADRAO = [['calcada', -10.5, -7.9], ['pista', -7.9, -.7], ['separador', -.7, -.35], ['ciclovia', -.35, 2.45], ['passeio', 2.45, 4.65], ['jardim', 4.65, 8.15], ['calcadao', 8.15, 13.4], ['guarda_corpo', 13.4, 13.4]];
const PASSO = .5, liga = (a, b, t) => a + (b - a) * t;

export function leFaixas(orla) {
  const F = {}, L = Array.isArray(orla) && orla.length ? orla : PADRAO; for (const [n, a, b] of L) { const q = [Math.min(a, b ?? a + 60), Math.max(a, b ?? a + 60)]; if (!F[n] || q[0] < F[n][0]) F[n] = q; }
  if (!F.jardim) { const c = F.calcadao ?? [11, 16.7], v = F.ciclovia ?? [8.2, 11]; F.passeio = [c[0], c[0] + .6]; F.jardim = [c[0] + .4, c[0] + 3]; F.separador ??= [v[0] - .5, v[0] - .15]; F.guarda_corpo ??= [c[1], c[1]]; F.calcadao = [c[0] + 3, c[1]]; } // mapa antigo, enquanto o novo nao chega
  F.guarda_corpo ??= [F.calcadao[1], F.calcadao[1]]; F.separador ??= [F.ciclovia[0] - .35, F.ciclovia[0]]; return F;
}

export async function abreVia(ctx) { return ctx.viaOrla ??= await monta(ctx); }
async function monta(ctx) {
  const { terreno } = ctx, praia = ctx.praiaJson ??= await fetch(ctx.base + 'praia.json').then(q => (q.ok ? q.json() : null), () => null), E = praia?.enseada, av = E?.avenida; if (!(av?.length > 3)) return null;
  const u = [0]; for (let i = 1; i < av.length; i++) u.push(u[i - 1] + Math.hypot(av[i][0] - av[i - 1][0], av[i][1] - av[i - 1][1])); const n = Math.ceil(u.at(-1) / PASSO), cx = new Float64Array(n), cz = new Float64Array(n);
  for (let i = 0, k = 0; i < n; i++) { const w = i * PASSO; while (k < u.length - 2 && u[k + 1] < w) k++; const t = (w - u[k]) / Math.max(1e-6, u[k + 1] - u[k]); cx[i] = liga(av[k][0], av[k + 1][0], t); cz[i] = liga(av[k][1], av[k + 1][1], t); }
  const R = 32, G = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-.5 * ((i - R) / 8) ** 2)), sg = G.reduce((a, b) => a + b), X = new Float64Array(n), Z = new Float64Array(n), TX = new Float64Array(n), TZ = new Float64Array(n);
  for (let i = 0; i < n; i++) { let a = 0, b = 0; for (let k = -R; k <= R; k++) { const j = Math.min(n - 1, Math.max(0, i + k)); a += cx[j] * G[k + R]; b += cz[j] * G[k + R]; } X[i] = a / sg; Z[i] = b / sg; }
  let soma = 0; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1; TX[i] = dx / l; TZ[i] = dz / l; soma += TZ[i]; } const lado = soma > 0 ? -1 : 1; // a normal aponta para o mar, que fica em -x
  const F = leFaixas(terreno.mundo?.orla), L = (n - 1) * PASSO, idx = s => { const q = Math.min(n - 1.0001, Math.max(0, s / PASSO)); return q; };
  const via = {
    L, F, praia, enseada: E, faixa: k => F[k], meio: k => (F[k][0] + F[k][1]) / 2, borda: F.guarda_corpo[0], cidade: F.calcada?.[0] ?? F.pista[0] - 2.6,
    em(s, lat, a = [0, 0]) { const q = idx(s), i = q | 0, t = q - i, tx = liga(TX[i], TX[i + 1], t), tz = liga(TZ[i], TZ[i + 1], t), l = lado / (Math.hypot(tx, tz) || 1), fora = s < 0 ? s : s > L ? s - L : 0; a[0] = liga(X[i], X[i + 1], t) + tz * l * lat + tx * fora; a[1] = liga(Z[i], Z[i + 1], t) - tx * l * lat + tz * fora; return a; },
    tan(s, a = [0, 0]) { const q = idx(s), i = q | 0, t = q - i, x = liga(TX[i], TX[i + 1], t), z = liga(TZ[i], TZ[i + 1], t), l = Math.hypot(x, z) || 1; a[0] = x / l; a[1] = z / l; return a; },
    mar(s, a = [0, 0]) { via.tan(s, a); const x = a[0]; a[0] = a[1] * lado; a[1] = -x * lado; return a; }, // rumo do mar
    ang(s) { const t = via.tan(s); return Math.atan2(-t[1], t[0]); }, // giro que leva o x do molde para `s` crescente e o z para o mar
    perto(x, z) { let m = 1e12, k = 0; for (let i = 0; i < n; i += 4) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < m) { m = d; k = i; } } for (let i = Math.max(0, k - 5); i <= Math.min(n - 1, k + 5); i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < m) { m = d; k = i; } } const dx = x - X[k], dz = z - Z[k]; return [k * PASSO + dx * TX[k] + dz * TZ[k], (dx * TZ[k] - dz * TX[k]) * lado]; },
    alt(s, lat) { const p = via.em(s, lat); return terreno.altura(p[0], p[1]); },
  };
  // onde a avenida encosta na areia: so ali existe jardim, calcadao e guarda-corpo
  let a0 = -1, ini = 0, fim = 0; for (let s = 0; s <= L; s += 2) { const p = via.em(s, via.borda + 7), ok = terreno.mascara('areia', p[0], p[1]) > .35; if (ok && a0 < 0) a0 = s; if ((!ok || s + 2 > L) && a0 >= 0) { if (s - a0 > fim - ini) { ini = a0; fim = s; } a0 = -1; } } via.ini = ini; via.fim = fim;
  // boca de rua do lado da cidade
  const boca = new Uint8Array(Math.ceil(L) + 1); for (let s = 0; s <= L; s++) { const p = via.em(s, via.cidade - 4), q = via.em(s, via.cidade - 9); boca[s] = terreno.mascara('rua', p[0], p[1]) > .55 && terreno.mascara('rua', q[0], q[1]) > .55 ? 1 : 0; } via.boca = s => boca[Math.round(Math.min(L, Math.max(0, s)))] === 1;
  via.quarteiroes = []; for (let s = 0, a = -1; s <= L + 1; s++) { const v = s <= L && !boca[s]; if (v && a < 0) a = s; if (!v && a >= 0) { if (s - a > 6) via.quarteiroes.push([a, s - 1]); a = -1; } }
  return via;
}
