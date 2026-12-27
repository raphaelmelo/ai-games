// A praia viva da Enseada: guarda-sois, gente, barracas, calcadao, ciclovia, mar e a noite da virada. Aqui so se monta e se escolhe o que aparece; quem anima e o shader.
import { folego, Tabela, Nivel, Olho, Quadras } from './praia_lotes.js';
import { leOrla, leVia } from './praia_orla.js';
import { malhaGuardaSol, materialGuardaSol } from './praia_guardasol.js';
import { sombraGuardaSol, sombraGente, sombraCaixas, tira } from './praia_sombra.js';
import { arruma, oficina, povoa } from './praia_plano.js';
import { povoaVia } from './praia_via.js';
import { povoaNoite, criaLuzinhas } from './praia_noite.js';
import { planejaMar, criaMarVida } from './mar_vida.js';
import { malhaTraco, materialTraco } from './praia_traco.js';
import { carregaGente, materialGente, TIPO, ROUPA, TRAJE, TEX_GENTE } from './praia_gente.js';
import { assaFormas, materialCoisas, FORMA, TEX_COISA } from './praia_coisas.js';

const NUNCA = 1e9, suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Aceita o contexto inteiro do motor, ou criaPraia(K, luz, terreno, dados).
export async function criaPraia(K, luz, terreno, dados = {}) {
  let ctx = null; if (K?.K) { ctx = K; ({ K, luz, terreno } = ctx); dados = { praia: ctx.praiaJson ??= await fetch((ctx.base ?? 'dados/') + 'praia.json').then(r => r.json(), () => null), lugares: ctx.lugares }; }
  const grupo = new K.Group(), numeros = {}, respira = folego(6, ctx?.vez), leve = luz.nivel < 2, fator = luz.nivel < 1 ? .28 : leve ? .45 : 1; grupo.name = 'praia';
  const orla = leOrla(dados, terreno); if (!orla) { console.warn('praia: sem linha de agua, nada a montar'); return { grupo, atualiza() { }, numeros, vida: {}, achados: [] }; }
  const via = leVia(dados, terreno), sol = luz.uniforms.uSun.value.toArray(), E = dados.praia?.enseada ?? {}, alvo = dados.lugares?.alvo_pouso ?? null, quiosques = E.quiosques ?? []; if (sol[1] < .1) sol.splice(0, 3, -.1956, .1536, -.9686);
  const plano = await arruma(orla, terreno, dados, { fator, sol, respira }), R = await carregaGente(K, respira); await respira();

  // ---- quem esta onde
  const of = oficina(orla, terreno, plano, { sol, alvo }); of.saidas = plano.saidas; of.inicio = [orla.X[0], orla.Z[0]]; of.fim = [orla.X[orla.n - 1], orla.Z[orla.n - 1]];
  const dia = await povoa(orla, terreno, plano, of, { respira, fator, alvo, rampa: dados.lugares?.decolagem ?? null, quiosques, R: R.poses }); await respira();
  const naVia = via ? await povoaVia(via, of, { respira, fator, quiosques, bancos: [...ctx?.cidade?.bancos ?? [], ...ctx?.cidade?.bancosDeck ?? []], terreno }) : null; await respira();
  const mar = ctx ? await planejaMar({ orla, terreno, lugares: dados.lugares }, of, { respira, fator, sol }) : null; await respira();
  for (let i = 0; i < 9 * fator; i++) { const s = [.035, .06, .13, .24, .44, .60, .80, .935, .975][i % 9] * orla.L, a = orla.ponto(s, of.entre(-1.5, 2.6)); of.traz('garca', a[0], a[1], of.giroMar(s) + of.entre(-1.4, 1.4), { ate: 118 }).extra = [0, 0, 0, 0]; }
  const noite = await povoaNoite(orla, terreno, plano, of, { respira, fator, alvo }); await respira();
  const { gente, coisas } = of, { bolas } = dia, C = R.poses.clipes;

  // ---- regua: linha d'agua e avenida (ponto e rumo), quem o JS leva, barcos. Uma textura so, para caber nas 16 do material
  const nO = orla.n, nV = via?.n ?? 0, nT = Math.max(nO, nV, 64, mar?.V.length ?? 0), dO = new Float32Array(nT * 8 * 4); [orla, via].forEach((o, f) => { if (!o) return; for (let i = 0; i < o.n; i++) { dO.set([o.X[i], o.Z[i], o.NX[i], o.NZ[i]], (f * 2 * nT + i) * 4); const a = Math.max(0, i - 1), b = Math.min(o.n - 1, i + 1), x = o.X[b] - o.X[a], z = o.Z[b] - o.Z[a], l = Math.hypot(x, z) || 1; dO.set([x / l, z / l, 99, 0], ((f * 2 + 1) * nT + i) * 4); } });
  await respira(); const tOrla = new K.DataTexture(dO, nT, 8, K.RGBAFormat, K.FloatType); tOrla.needsUpdate = true;
  const FOLGA = 12, FV = 8, U = { uAsa: { value: new K.Vector4(0, 1e4, 0, 0) }, uAsaV: { value: new K.Vector4(0, 0, -1, 0) }, uPx: { value: .0016 }, uOrla: { value: new K.Vector4(nO, orla.passo, FOLGA, 0) }, uVia: { value: new K.Vector4(Math.max(nV, 2), via?.passo ?? 1, FV, via?.faixas.ciclovia?.meio ?? 0) }, uGesto: { value: new K.Vector4(0, .3, 46, 0) }, uDia: { value: new K.Vector4(0, 0, 0, 0) }, uAlvo: { value: new K.Vector4(0, 0, 0, 0) }, uMira: { value: new K.Vector4(-200, 150, 80, 0) }, tOrla: { value: tOrla } };

  // ---- tabelas
  const sois = plano.sois, tS = new Tabela(K, sois.length, 4, 'SOL'), qS = new Quadras(20);
  for (const [i, g] of sois.entries()) { if (!(i & 127)) await respira(); tS.poe(i, 0, g.x, g.y, g.z, g.R); tS.poe(i, 1, g.ex, g.ez, g.giro, g.haste); tS.poe(i, 2, g.c1, g.c2, g.pad, g.sem); tS.poe(i, 3, g.fecha, g.some, 0, 0); qS.junta(i, g.x, g.y + 1, g.z, 2.6, -NUNCA, g.some + .7); } await respira(); qS.fecha(); await respira();
  // quem anda mais depressa da mais passos: o pe nao patina. Metros por volta de cada movimento
  const POR = { anda: .66 * 1.02 / .61, passeia: .52 * 1.02 / .61, deMaos: .52 * 1.02 / .61, deMaosE: .52 * 1.02 / .61, corre: .80 * 1.125 / .36, carrinho: .50 / .61, bandeja: .54 / .61, bicicleta: 5.2 }, passo = g => { const e = R.poses.escala[TIPO[g.tipo]] * g.esc, v = Math.abs(g.mov[0] === 5 ? g.mov[3] : g.mov[2]); return v / ((POR[g.clipe] ?? v / C[g.clipe].ritmo) * (g.clipe === 'bicicleta' ? 1 : e)) / C[g.clipe].ritmo; };
  const nG = gente.length, tG = new Tabela(K, nG, TEX_GENTE, 'GEN'), qG = new Quadras(18), qA = new Quadras(24), moveis = [], ini = new Float32Array(nG), fim = new Float32Array(nG), px = new Float32Array(nG), py = new Float32Array(nG), pz = new Float32Array(nG), andantes = [];
  for (const [i, g] of gente.entries()) {
    const T = TIPO[g.tipo], base = T * R.poses.R, c = C[g.clipe], q = C[g.reacao] ?? c, rp = ['camiseta', 'bermuda', 'canga', 'vestido'].includes(g.traje) ? ROUPA(g.tipo, g.traje) : -1, mv = g.mov[0]; if (!c) throw new Error('movimento desconhecido: ' + g.clipe);
    tG.poe(i, 0, g.x, g.y, g.z, g.ang); tG.poe(i, 1, base + c.ini, c.n, c.ritmo * g.ritmo * (mv === 1 || mv === 5 || mv === 8 ? passo(g) : .85 + .3 * g.sem), g.fase); tG.poe(i, 2, T, g.esc, g.cab, rp); tG.poe(i, 3, g.pele, g.c1, g.c2, g.cc); tG.poe(i, 4, base + q.ini, q.n, g.modo, g.sem); tG.poe(i, 5, ...g.guarda); tG.poe(i, 6, TRAJE[g.traje] ?? 0, g.flags, g.molhado, g.alinha); tG.poe(i, 7, ...g.mov); tG.poe(i, 8, ...(g.vai ?? [NUNCA, 0, 0, 1])); tG.poe(i, 9, ...(g.chega ?? [-NUNCA, 0, 0, 1]));
    if (mv === 14) tG.poe(i, 0, g.x, g.y, g.z, g.ang); ini[i] = g.chega ? g.chega[0] + g.chega[3] : -NUNCA; fim[i] = g.vai ? g.vai[0] : NUNCA; px[i] = g.x; py[i] = mv === 14 ? 2 : g.y; pz[i] = g.z; if (g.vai || g.chega) andantes.push(i);
    if (g.oculto && (mv === 0 || mv === 2)) { /* so o que ele leva aparece */ } else if (mv === 0) qG.junta(i, g.x, g.y + .7, g.z, g.r, ini[i], fim[i]); else if (mv === 2 || mv === 4) qA.junta(i, g.x, .4, g.z, g.r, ini[i], Math.min(fim[i], g.some ?? NUNCA)); else moveis.push(g); if (!(i & 63)) await respira();
  }
  qG.fecha(); await respira(); qA.fecha(); await respira();
  const F = await assaFormas(K, respira), nB = coisas.length, tC = new Tabela(K, nB + bolas.length, TEX_COISA, 'COI'), qC = new Quadras(18), qM = new Quadras(18), qO = new Quadras(40), presas = [], barcos = [];
  for (const [i, c] of coisas.entries()) { if (FORMA[c.forma] === undefined) throw new Error('forma desconhecida: ' + c.forma); tC.poe(i, 0, c.x, c.y, c.z, c.ang); tC.poe(i, 1, FORMA[c.forma], c.esc, c.preso, c.osso); tC.poe(i, 2, c.c1, c.c2, c.est, c.sem); tC.poe(i, 3, ...c.extra); tC.poe(i, 4, c.de, c.ate, c.quando, 0); c.i = i; if (c.preso >= 0) presas.push(c); else if (c.preso === -5) barcos.push(c); else (c.fam === 'o' ? qO : c.fam === 'g' ? qC : qM).junta(i, c.x, c.y + (c.fam === 'o' ? c.r * .3 : .2), c.z, c.r, c.de, c.ate + .5); if (!(i & 127)) await respira(); }
  bolas.forEach((b, k) => { const i = nB + k, t = b.tipo; tC.poe(i, 0, b.x, b.y, b.z, b.w0); tC.poe(i, 1, FORMA.bola, t === 1 ? .30 : .95, -2 - t, 0); tC.poe(i, 2, b.c1 ?? (t ? 0xf2d21a : 0xf0ede2), b.c2 ?? (t ? 0xf2d21a : 0x1a4fb0), 0, (k * .37) % 1); tC.poe(i, 3, b.R, b.k, b.f ?? 0, b.rit ?? 0); tC.poe(i, 4, -NUNCA, b.ate ?? NUNCA, 0, 0); qM.junta(i, b.x, b.y + 1.2, b.z, (t === 2 ? 13 : b.R) + 1.5, -NUNCA, (b.ate ?? NUNCA) + .5); }); await respira(); qC.fecha(); await respira(); qM.fecha(); await respira(); qO.fecha(); await respira();
  if (luz.lampada) for (const [x, y, z, al, h] of dia.lampadas) luz.lampada(x, y, z, 0xffb65c, al, h);

  // ---- niveis de detalhe: perto, meio, longe e ponto
  const gN = (q, max, ate, nome) => new Nivel(K, R.geos[q], materialGente(K, luz, terreno, tG, U, R, q), max, ate, { nome }), cN = (q, max, ate, nome) => new Nivel(K, F.geo(q), materialCoisas(K, luz, terreno, tC, tG, U, R, F, q), max, ate, { nome }), D = leve ? .55 : 1, N = {
    s0: new Nivel(K, malhaGuardaSol(K, 0), materialGuardaSol(K, luz, tS, U, 0), 160, 30 * D, { nome: 'guarda-sol perto' }), s1: new Nivel(K, malhaGuardaSol(K, 1), materialGuardaSol(K, luz, tS, U, 1), 700, 120 * D, { nome: 'guarda-sol meio' }), s2: new Nivel(K, malhaGuardaSol(K, 2), materialGuardaSol(K, luz, tS, U, 2), sois.length, 5000, { nome: 'guarda-sol longe' }),
    g0: gN(0, 110, 14 * D, 'gente perto'), g1: gN(1, 440, 42 * D, 'gente meio'), g2: gN(2, leve ? 900 : 2000, 130 * D, 'gente longe'), g3: gN(3, nG, leve ? 100 : 230, 'gente ponto'), g4: new Nivel(K, malhaTraco(K), materialTraco(K, luz, terreno, tG, U, R), nG, 5000, { nome: 'gente de longe' }),
    o0: cN('o0', 34, 46 * D, 'obra perto'), o1: cN('o1', 220, 1600, 'obra longe'), c0: cN('g0', 90, 22 * D, 'cadeira perto'), c1: cN('g1', 520, 75 * D, 'cadeira meio'), m0: cN('p0', 160, 18 * D, 'miudeza perto'), m1: cN('p1', 900, 60 * D, 'miudeza meio'), l: cN('l', nB + 50, 420 * D, 'coisa longe'),
    zg: new Nivel(K, tira(K, 3), sombraGente(K, luz, terreno, tG, U, R, false), 420, 46 * D, { ordem: 3, nome: 'sombra de gente' }), zl: new Nivel(K, tira(K, 2), sombraGente(K, luz, terreno, tG, U, R, true), nG, 1500 * D, { ordem: 3.1, nome: 'sombra de gente longe' }),
    zc: new Nivel(K, tira(K, 2), sombraCaixas(K, luz, terreno, tC, tG, U, R, F), nB, 260 * D, { ordem: 3.2, nome: 'sombra das coisas' }), zs: new Nivel(K, tira(K, 5), sombraGuardaSol(K, luz, terreno, tS, U), sois.length, 2600, { ordem: 3.3, nome: 'sombra dos guarda-sois' }) };
  const todos = Object.values(N); for (const n of todos) grupo.add(n.malha); await respira();
  const niS = [N.s0, N.s1, N.s2], niG = [N.g0, N.g1, N.g2, N.g3, N.g4], niC = [N.c0, N.c1, N.l], niM = [N.m0, N.m1, N.l], niO = [N.o0, N.o1], ziG = [N.zg, N.zl], luzes = noite.luzes.slice(); for (const i of of.brasas ?? []) luzes.push([i, 9, 3, 0]); for (const i of of.vapores ?? []) for (let k = 0; k < (leve ? 5 : 9); k++) luzes.push([i, k, 4, of.r()]);
  const luzinhas = ctx?.quadro ? criaLuzinhas(K, luz, terreno, tG, U, R, luzes) : null; if (luzinhas) ctx.quadro.soma.add(luzinhas); const vida = mar ? criaMarVida(ctx, U, mar, { orla, nivel: luz.nivel, sol }) : null; if (vida) grupo.add(vida.grupo); await respira();

  // ---- quadro a quadro
  const olho = new Olho(K), nM = moveis.length, id = Int32Array.from(moveis, g => g.i), foi = new Uint8Array(nM), some = Float32Array.from(moveis, g => g.some ?? NUNCA), p = [0, 0, 0], nAnd = andantes.length, quemAnda = Int32Array.from(andantes), foiA = Float32Array.from(andantes, i => (gente[i].vai ? gente[i].vai[0] + gente[i].vai[3] : NUNCA)), vemA = Float32Array.from(andantes, i => (gente[i].chega ? gente[i].chega[0] : -NUNCA)), parado = Uint8Array.from(andantes, i => +[0, 2, 4].includes(gente[i].mov[0])), fase = new Uint8Array(nAnd).fill(9), donoP = Int32Array.from(presas, q => q.preso), dx0 = new Float32Array(nAnd), dz0 = new Float32Array(nAnd), dx1 = new Float32Array(nAnd), dz1 = new Float32Array(nAnd); let vento = 0, atento = 0, antesT = null, alegria = 0;
  // onde cada um que anda esta agora: a mesma conta do shader, so para saber quem aparece na tela
  function anda(t, T, k_, al, pulou) {
    const RR = orla.L - 2 * FOLGA, RC = (via?.L ?? 40) - 2 * FV, dobra = (u, R) => { u %= 2 * R; if (u < 0) u += 2 * R; return u < R ? u : 2 * R - u; };
    for (let k = 0; k < nM; k++) { const g = moveis[k], i = id[k], m = g.mov, mv = m[0]; let x = g.x, z = g.z, y = 1.1; if (T > fim[i]) continue; // esse agora anda pela conta de quem vai embora
      if (mv === 1 || mv === 8) { const w = .17 + .13 * (g.sem * 9.1 % 1), pausa = m[2] < 2 ? .6 * (g.sem * 5.7 % 1) : 0, d = m[1] + m[2] * (t + pausa * Math.sin(t * w + g.sem * 50) / w); if (mv === 1) orla.ponto(FOLGA + dobra(d, RR), m[3], p); else { via.em(FV + dobra(d, RC), m[3] > 50 ? U.uVia.value.w : m[3], p); y = 3.9; } x = p[0]; z = p[1]; }
      else if (mv === 5) { const g5 = g.guarda, bx = m[1] - g.x, bz = m[2] - g.z, tv = Math.hypot(bx, bz) / m[3], to = 2 * tv + g5[2] + g5[3], u = ((t + g.sem * 911) % to + to) % to, q = u < tv ? u / tv : u < tv + g5[2] ? 1 : Math.max(1 - (u - tv - g5[2]) / tv, 0); x += bx * q; z += bz * q; }
      else if (mv === 9) { orla.ponto(m[1], 6 + m[2], p); x = p[0]; z = p[1]; } else if (mv === 13) { orla.ponto(m[1], -10, p); x = p[0]; z = p[1]; }
      else if (mv === 6) { const f = t / 8.2 + m[2] * 8, u = f - 8 * Math.floor(f / 8), q = Math.min(1, Math.max(0, (u - 3.4) / 4)); orla.ponto(m[1] + m[3] * (u < 3.2 ? 24 * u : 76.8 * (1 - q)), -(u < 3.2 ? 100 * (Math.exp((4.33 - u) / 6.25) - 1) : 23 + 76 * q), p); x = p[0]; z = p[1]; }
      else if (mv === 3) { const q = (4 * nT + m[1]) * 4; x = dO[q]; z = dO[q + 2]; } else if (mv === 16) { const q = (6 * nT + m[1]) * 4; x = dO[q]; y = dO[q + 1] + .6; z = dO[q + 2]; if (!dO[(7 * nT + m[1]) * 4 + 3]) { py[i] = -1e3; continue; } }
      else if (mv === 14) y = 2;
      px[i] = x; pz[i] = z; py[i] = y; const r = mv === 13 ? 16 : mv === 14 ? 12 : mv === 9 ? 6 : g.r, quer = T > some[k] ? 1 : 0; if (quer !== foi[k] && (pulou || !olho.ve(x, y, z, r + 2) || (x - olho.x) ** 2 + (z - olho.z) ** 2 > 19600)) foi[k] = quer; if (foi[k]) { py[i] = -1e3; continue; }
      if (g.oculto) continue; poe(niG, i, x, y, z, r, k_); if (g.seco) poe(ziG, i, x, y, z, r, k_, al); }
    // e quem esta chegando ou indo embora a pe. fase: 0 ainda nao veio, 1 chegando, 2 no lugar, 3 indo, 4 ja foi. So quem anda custa conta
    for (let a = 0; a < nAnd; a++) { const i = quemAnda[a], q = T > fim[i] ? (T > foiA[a] ? 4 : 3) : T < ini[i] ? (T < vemA[a] ? 0 : 1) : 2;
      if (q !== fase[a]) { const g = gente[i]; fase[a] = q; if (q === 0 || q === 4) py[i] = -1e3; else if (q === 2) { if (parado[a]) { px[i] = g.x; pz[i] = g.z; } py[i] = g.y; } else if (q === 3) { dx0[a] = parado[a] || pulou ? g.x : px[i]; dz0[a] = parado[a] || pulou ? g.z : pz[i]; dx1[a] = g.vai[1]; dz1[a] = g.vai[2]; } else { dx0[a] = g.chega[1]; dz0[a] = g.chega[2]; dx1[a] = g.x; dz1[a] = g.z; } }
      if (q !== 1 && q !== 3) continue; const u = q === 3 ? (T - fim[i]) / (foiA[a] - fim[i]) : (T - vemA[a]) / (ini[i] - vemA[a]), x = dx0[a] + (dx1[a] - dx0[a]) * u, z = dz0[a] + (dz1[a] - dz0[a]) * u; px[i] = x; pz[i] = z; py[i] = 1.6; poe(niG, i, x, 2.2, z, 2.4, k_); if (al) poe(ziG, i, x, 1.8, z, 2.4, k_, al); } }
  const poe = (niveis, i, x, y, z, r, k, folga = 0) => { const dx = x - olho.x, dy = y - olho.y, dz = z - olho.z, d = dx * dx + dy * dy + dz * dz; for (const n of niveis) if (d < (n.ate * k) ** 2) { if (n.n < n.max && olho.ve(x, y, z, r + folga)) n.ids[n.n++] = i; return; } };

  // crianca que corre atras da SOMBRA da asa: espera em casa, dispara quando a sombra ou a asa passa perto, acena quando ela escapa e volta andando
  const cor = dia.corredores.map((g, i) => { const T = TIPO[g.tipo]; return { g, i, x: g.x, z: g.z, ang: g.ang, fase: (i * .37) % 1, est: 0, t: 0, v: 0, base: T * R.poses.R, e: R.poses.escala[T] * g.esc, lado: (i % 5 - 2) * 1.6, folego: 4 + i * 7 % 5 }; }), sb = { x: 0, z: 0 };
  function corre(dt, P, V, h) {
    let sy = 1e4; if (P) { const s = luz.uniforms.uSun.value, k = Math.max(0, P.y - 1.8) / Math.max(s.y, .05); sb.x = P.x - s.x * k; sb.z = P.z - s.z * k; sy = k * Math.hypot(s.x, s.z); }
    for (const o of cor) { const quem = P && sy < 150 && Math.hypot(sb.x - o.x, sb.z - o.z) < Math.hypot(P.x - o.x, P.z - o.z) ? sb : P, perto = quem === sb ? 17 : h < 15 ? 34 : 0; let n, rit; const dx = quem ? quem.x - o.x : 1e4, dz = quem ? quem.z - o.z : 1e4, d = Math.hypot(dx, dz), vira = (a, k) => { let q = (a - o.ang) % 6.28318; if (q > 3.14159) q -= 6.28318; if (q < -3.14159) q += 6.28318; o.ang += q * Math.min(1, k); };
      if (o.est === 0) { n = o.g.clipe; rit = C[n].ritmo; if (d < perto) { o.est = 1; o.t = 0; } } else if (o.est === 1 && quem) { o.t += dt; const vl = V ? Math.hypot(V.x, V.z) || 1 : 1, ax = quem.x + (V ? -V.z / vl * o.lado : 0), az = quem.z + (V ? V.x / vl * o.lado : 0), q = Math.hypot(ax - o.x, az - o.z); o.v += (Math.min(5.6 * Math.sqrt(o.e / .8), q * .9) - o.v) * Math.min(1, dt * 3.2); vira(Math.atan2(ax - o.x, az - o.z), dt * 7); const X = o.x + Math.sin(o.ang) * o.v * dt, Z = o.z + Math.cos(o.ang) * o.v * dt; if (terreno.mascara('areia', X, Z) > .3 && terreno.margem(X, Z) > .5) { o.x = X; o.z = Z; } else o.t += dt * 3; n = 'correAcena'; rit = o.v / (1.95 * o.e); if (o.t > o.folego || d > 60) { o.est = 2; o.t = 0; } }
      else if (o.est === 1 || o.est === 2) { o.est = 2; o.t += dt; if (P) vira(Math.atan2(P.x - o.x, P.z - o.z), dt * 5); n = 'acenaDois'; rit = C[n].ritmo; if (o.t > 3.2) o.est = 3; } else { const hx = o.g.casa[0] - o.x, hz = o.g.casa[1] - o.z, q = Math.hypot(hx, hz); vira(Math.atan2(hx, hz), dt * 4); const v = Math.min(1.25, q * 2); o.x += Math.sin(o.ang) * v * dt; o.z += Math.cos(o.ang) * v * dt; n = 'anda'; rit = v / (1.10 * o.e); if (q < .4) o.est = 0; if (d < perto * .8) { o.est = 1; o.t = 0; } }
      o.fase = (o.fase + dt * rit) % 1; const c = C[n], k = (4 * nT + o.i) * 4, j = (5 * nT + o.i) * 4; dO[k] = o.x; dO[k + 1] = terreno.altura(o.x, o.z); dO[k + 2] = o.z; dO[k + 3] = o.ang; dO[j] = o.base + c.ini; dO[j + 1] = c.n; dO[j + 2] = o.fase; } }

  const frente = new K.Vector3();
  function atualiza(dt, cam, estado = {}) {
    let c = null; if (cam.K) { c = cam; cam = c.camera; estado = c.estado ?? (c.voo?.estado?.pos ? c.voo.estado : {}); }
    const t0 = performance.now(), t = luz.uniforms.uTime.value, T = c?.dia?.T ?? ctx?.dia?.T ?? 0, pulou = antesT === null || Math.abs(T - antesT) > 3 || !!ctx?.foto; antesT = T; olho.mira(cam); U.uPx.value = 2 / (cam.projectionMatrix.elements[5] * (estado.alturaPx ?? globalThis.innerHeight ?? 720));
    // quem passa voando: o parapente; sem jogo, a camera faz o papel dele
    let P = estado.pos ?? null, V = estado.vel ?? null, h = estado.altSolo ?? 99; if (!P) { P = cam.position; cam.getWorldDirection(frente); V = { x: frente.x * 12, y: 0, z: frente.z * 12 }; h = P.y - Math.max(0, terreno.altura(P.x, P.z)); }
    const seg = dt ? Math.min(1, dt * 3) : 1, G = U.uGesto.value, rente = Math.min(1, Math.max(0, (16 - h) / 8)); vento += (rente - vento) * seg; atento += (Math.min(1, Math.max(0, (140 - h) / 40)) - atento) * seg; U.uAsa.value.set(P.x, P.y, P.z, vento); if (V) U.uAsaV.value.set(V.x, V.y ?? 0, V.z, 0); G.x = atento; G.y = .10 + .32 * (1 - Math.min(1, Math.max(0, (h - 14) / 22))); G.z = 58;
    // a festa: contagem (o povo pula junto), meia-noite, e o pulso dos fogos enquanto durar
    const vir = c?.virada ?? ctx?.virada, forca = vir?.forca ?? 0; G.w = T < 172 ? 0 : T < 185 ? .18 + .34 * suave(172, 184, T) : T < 193 ? 1 : T < 262 ? .50 + .5 * Math.max(forca, suave(248, 256, T)) : .5 * suave(276, 262, T); U.uDia.value.set(T, suave(132, 160, T), T > 174.4 && T < 185.2 ? suave(174.4, 177, T) : 0, T); if (vir?.centro) U.uMira.value.set(vir.centro.x, 150, vir.centro.z, 0);
    let chegou = 0; if (alvo) { const d = Math.hypot(P.x - alvo.x, P.z - alvo.z); chegou = estado.modo === 'pousado' ? suave(40, 16, d) : estado.modo === 'voando' && h < 45 ? .62 * suave(95, 35, d) : 0; } alegria += (chegou - alegria) * (dt ? Math.min(1, dt * 2.5) : 1); U.uAlvo.value.set(0, 0, suave(88, 92, T) * suave(106, 101, T), alegria); // z: palma para o sol que se pos
    corre(dt, P, V, h); if (vida) vida.atualiza(t, T, olho, pulou, P === cam.position && h > 60 ? null : P); tOrla.needsUpdate = true;

    for (const n of todos) n.n = 0; const k = Math.min(1.7, Math.max(.7, olho.k)) * (ctx?.qualidade?.alcance ?? 1), al = Math.min(16, 3 + 1.9 / Math.max(.12, luz.uniforms.uSun.value.y)), comSombra = luz.uniforms.uSunColor.value.x + luz.uniforms.uSunColor.value.z > .02;
    qS.escolhe(olho, niS, k, 0, T); qG.escolhe(olho, niG, k, 0, T); qA.escolhe(olho, niG, k, 0, T); qC.escolhe(olho, niC, k, 0, T); if (olho.y < 260) qM.escolhe(olho, niM, k, 0, T); qO.escolhe(olho, niO, k, 0, T);
    if (comSombra) { qS.escolhe(olho, [N.zs], k, al, T); qG.escolhe(olho, ziG, k, al, T); qO.escolhe(olho, [N.zc], k * 3, al * .8, T); qC.escolhe(olho, [N.zc], k, al * .5, T); if (olho.y < 60) qM.escolhe(olho, [N.zc], k * .3, al * .2, T); }
    anda(t, T, k, comSombra ? al : 0, pulou); if (!comSombra) N.zg.n = N.zl.n = 0;
    const longe = (N.l.ate * k) ** 2; if (olho.y < 260) for (let j = 0; j < presas.length; j++) { const i = donoP[j]; if (py[i] < -900) continue; const x = px[i], z = pz[i], dx = x - olho.x, dz = z - olho.z; if (dx * dx + dz * dz > longe) continue; const q = presas[j]; if (T > q.ate + .5 || T < q.de) continue; const anda_ = T > fim[i] || T < ini[i]; if (q.quando === 1 ? !anda_ : q.quando === 3 && anda_) continue; const y = py[i] + .4; poe(q.fam === 'g' ? niC : niM, q.i, x, y, z, 1.8, k); if (comSombra && q.fam === 'g' && gente[i].seco) poe([N.zc], q.i, x, y, z, 1.8, k, al * .7); }
    if (mar) for (const q of barcos) { const m = (6 * nT + q.osso) * 4; if (dO[(7 * nT + q.osso) * 4 + 3]) poe(niO, q.i, dO[m], dO[m + 1] + 1, dO[m + 2], q.r, k); }
    if (luzinhas) { luzinhas.material.uniforms.uAltPx.value = ctx.quadro.altura || 720; luzinhas.visible = T > 108 || olho.y < 90; }
    let tri = 0, ch = 0; for (const n of todos) { n.fecha(); tri += n.geo.instanceCount * n.tri; if (n.n) ch++; } if (vida) { const [a, b] = vida.conta(); ch += a; tri += b; } if (luzinhas?.visible) ch++;
    numeros.triangulos = Math.round(tri); numeros.chamadas = ch; numeros.js = performance.now() - t0;
  }
  // esquenta os programas e as texturas na carga: nada compila no meio do voo
  if (ctx?.renderer?.compileAsync && !ctx.foto && ctx.renderer.getContext?.()?.getExtension?.('KHR_parallel_shader_compile')) try { const jeito = todos.map(n => [n.malha, n.malha.visible]); for (const [m] of jeito) m.visible = true; await ctx.renderer.compileAsync(grupo, ctx.camera, ctx.cena); for (const o of ctx.quadro.soma.children) if (/luzinhas|respingo|rastro/.test(o.name)) await ctx.renderer.compileAsync(o, ctx.camera, ctx.cena); for (const [m, v] of jeito) m.visible = v; for (const x of [tG.t, tC.t, tS.t, tOrla, F.tex, F.caixas, R.uniforms.tCorpo.value, R.uniforms.tPose.value]) ctx.renderer.initTexture?.(x); } catch (e) { console.warn('praia: sem compilar antes', e); }
  Object.assign(numeros, { guardaSois: sois.length, gente: nG, deNoite: gente.filter(g => g.noite).length, naVia: gente.filter(g => g.mov[0] === 8).length, bicicletas: coisas.filter(c => ['bicicleta', 'bike', 'eletrica', 'patinete'].includes(c.forma)).length, bancos: naVia?.bancos ?? 0, coisas: nB, barcos: mar?.V.length ?? 0, luzinhas: luzes.length, montagem: respira.fim() });
  return { grupo, atualiza, numeros, N, U, gente, onde: { px, py, pz }, orla, via, plano, mar: vida, vida: vida?.vida ?? {}, achados: vida?.achados ?? [] };
}
export default criaPraia;
