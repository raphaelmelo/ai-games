// node litoral/teste_corpo.mjs: a conta dos gestos com gente de mentira. Um boneco de ossos em 3D passa por uma câmera de mentira,
// com tremor, atraso e quadros perdidos parecidos com os do leitor de verdade, e a conta tem de entender o que ele fez.
import { criaGestos, GESTO } from './corpo.js';
let falhas = 0; const ok = (c, t) => { if (!c) falhas++; console.log((c ? '  ok    ' : '  FALHA ') + t); };
const limita = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, suave = (t) => { t = limita(t, 0, 1); return t * t * (3 - 2 * t); };
let s0 = 7; const sorte = () => { s0 = (s0 + 0x6D2B79F5) >>> 0; let t = s0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, sino = () => (sorte() + sorte() + sorte() + sorte() - 2) * .87;

// Boneco em metros: x para a direita da pessoa, y para cima, z para a câmera. e, d: altura de cada punho acima do ombro. frente: inclinação em graus. lado: graus para a direita.
function boneco({ e = .30, d = .30, frente = 0, lado = 0, junto = false, ombro = .37, tronco = .50, braco = .28, ante = .25, pesco = .24 }) {
  const G = Math.PI / 180, cf = Math.cos(frente * G), sf = Math.sin(frente * G), cl = Math.cos(lado * G), sl = Math.sin(lado * G), sobe = (x, y) => { const X = x * cl + y * sl, Y = -x * sl + y * cl; return [X, Y * cf, Y * sf]; }, P = Array.from({ length: 33 }, () => [0, 0, 0]);
  P[23] = [-.11, 0, 0]; P[24] = [.11, 0, 0]; P[11] = sobe(-ombro / 2, tronco); P[12] = sobe(ombro / 2, tronco); P[7] = sobe(-.075, tronco + pesco); P[8] = sobe(.075, tronco + pesco); P[0] = sobe(0, tronco + pesco - .02); P[0][2] += .09;
  for (const [o, c, m, dd, s, h] of [[11, 13, 15, 19, -1, e], [12, 14, 16, 20, 1, d]]) { const O = P[o], dx = Math.sqrt(Math.max(.01, (braco + ante) ** 2 * .72 - h * h)) * .55; P[m] = [O[0] + s * dx, O[1] + h, O[2] + .10]; P[c] = [O[0] + s * (dx * .5 + .10), O[1] + h * .5 - .10, O[2] + .05]; P[dd] = [P[m][0], P[m][1] + .07, P[m][2] + .01]; }
  if (junto) for (const [o, m, c, dd] of [[11, 15, 13, 19], [12, 16, 14, 20]]) for (const i of [m, c, dd]) { const O = P[o], y = P[i][1] - O[1], z = P[i][2] - O[2]; P[i] = [P[i][0], O[1] + y * cf - z * sf, O[2] + y * sf + z * cf]; }   // os braços vão com o tronco
  return P;
}
// Câmera: a 'longe' metros, 'alta' metros acima do quadril, apontando 'mira' graus para cima; imagem de 0 a 1, com a pessoa espelhada como a câmera vê.
function camera(P, { longe = 1.5, alta = .35, mira = 0, campo = 58, aspecto = 4 / 3, treme = .0035, gira = 0, some = [] } = {}) {
  const f = .5 / Math.tan(campo * Math.PI / 360), G = Math.PI / 180, cm = Math.cos(mira * G), sm = Math.sin(mira * G), cg = Math.cos(gira * G), sg = Math.sin(gira * G), p = new Float32Array(165), w = new Float32Array(99);
  P.forEach(([x, y, z], i) => { const X = x * cg + z * sg, Z = -x * sg + z * cg, dy = y - alta, prof = longe - Z, Y = dy * cm - prof * sm, D = prof * cm + dy * sm, u = f * -X / D / aspecto + .5, v = .5 - f * Y / D; p.set([u + sino() * treme, v + sino() * treme, -Z / 2, some.includes(i) ? .05 : .95, .99], i * 5); w.set([-X + sino() * .008, -y + sino() * .008, -Z + sino() * .018], i * 3); });
  return [p, w];
}
// Roda o gesto a 60 quadros por segundo de jogo e 'fps' leituras, com 'atraso' da câmera. pose(t) diz como o boneco está. Devolve a lista de comandos.
function roda(G, seg, pose, { fps = 27, atraso = .055, cam = {}, perde = 0 } = {}) {
  const L = [], fila = []; let prox = 0, antes = 0; for (let q = 0, t = 0; t < seg; q++, t = q / 60) {
    if (t >= prox) { prox += 1 / fps * (1 + sino() * .12); const b = pose(t); fila.push([t + atraso, sorte() < perde ? null : b && camera(boneco(b), { ...cam, ...(b.cam || {}) }), t]); }
    while (fila.length && fila[0][0] <= t) { const [, r, tq] = fila.shift(); G.ve(r?.[0] ?? null, r?.[1] ?? null, cam.aspecto ?? 4 / 3, tq - antes || .033, 90); antes = tq; }
    const c = G.passo(1 / 60); L.push({ t, ...c, presenca: G.presenca, aviso: G.aviso, estado: G.estado });
  } return L;
}
const alto = { e: .30, d: .30 }, pronto = (o = {}, b = alto) => { const G = criaGestos(), L = roda(G, 3.2, () => b, o); G.tempo = L.find((x) => x.estado === 'pronto')?.t; return G; };
const pico = (L, k, a = 0, b = 99) => L.filter((x) => x.t >= a && x.t < b).reduce((m, x) => (Math.abs(x[k]) > Math.abs(m) ? +x[k] : m), 0), chega = (L, k, v, de) => { const x = L.find((q) => q.t >= de && (v < 0 ? q[k] <= v : q[k] >= v)); return x ? (x.t - de) * 1000 : Infinity; };

console.log('calibragem');
{ const G = pronto(); ok(G.estado === 'pronto' && G.tempo > 1.9 && G.tempo < 2.35, `mãos no alto e paradas: pronto em ${G.tempo?.toFixed(2)} s`); }
{ const G = criaGestos(), L = roda(G, 3, () => ({ e: -.3, d: -.3 })); ok(L.at(-1).estado === 'calibrando' && G.calibragem === 0, 'braços caídos não calibram'); }
{ const G = criaGestos(), L = roda(G, 5, (t) => (t < 1.2 ? alto : t < 1.9 ? { e: -.4, d: -.4 } : alto)); const f = L.find((x) => x.estado === 'pronto')?.t; ok(f > 3 && f < 4.2, `baixou no meio, recomeça e termina em ${f?.toFixed(2)} s`); }
{ const G = criaGestos(), L = roda(G, 2, () => null); ok(L.at(-1).aviso === 'sem_pessoa', 'ninguém na frente: avisa'); }
{ const G = criaGestos(), L = roda(G, 2, () => ({ ...alto, cam: { longe: .62, alta: .5 } })); ok(/muito_perto|maos_fora/.test(L.at(-1).aviso), `colado na câmera: ${L.at(-1).aviso}`); }

console.log('comandos');
{ const G = pronto(), L = roda(G, 6, () => alto); ok(Math.abs(pico(L, 'vira')) < .05 && Math.abs(pico(L, 'freia')) < .03 && Math.abs(pico(L, 'acelera')) < .06 && !pico(L, 'manobra'), `parado não mexe: vira ${pico(L, 'vira').toFixed(3)}, freia ${pico(L, 'freia').toFixed(3)}, mergulha ${pico(L, 'acelera').toFixed(3)}`); }
{ const G = pronto(), L = roda(G, 2, (t) => ({ e: lerp(.30, -.06, suave((t - .5) / .28)), d: .30 })); const a = chega(L, 'vira', -.5, .5), b = chega(L, 'vira', -.9, .5); ok(L.at(-1).vira < -.92 && L.at(-1).freia < .08, `mão esquerda embaixo: vira ${L.at(-1).vira.toFixed(2)}, freia ${L.at(-1).freia.toFixed(2)}`); ok(a < 290 && b < 380, `do começo do gesto (280 ms de braço, 55 ms de câmera) até meia curva ${a.toFixed(0)} ms, curva cheia ${b.toFixed(0)} ms`); }
{ const G = pronto(), L = roda(G, 2, (t) => ({ e: .30, d: lerp(.30, -.06, suave((t - .3) / .28)) })); ok(L.at(-1).vira > .92, `mão direita embaixo: vira ${L.at(-1).vira.toFixed(2)}`); }
{ const G = pronto(), L = roda(G, 2.4, (t) => ({ e: .30, d: lerp(.30, .13, suave((t - .3) / .3)) })); ok(L.at(-1).vira > .22 && L.at(-1).vira < .7, `meio puxão dá meia curva: ${L.at(-1).vira.toFixed(2)}`); const v = L.slice(-60).map((x) => x.vira), m = Math.max(...v) - Math.min(...v); ok(m < .10, `e fica firme, tremendo ${m.toFixed(3)}`); }
{ const G = pronto(), L = roda(G, 2.4, (t) => { const h = lerp(.30, -.05, suave((t - .3) / .6)); return { e: h, d: h }; }); ok(L.at(-1).freia > .85 && Math.abs(L.at(-1).vira) < .1 && !pico(L, 'manobra'), `as duas devagar freiam: ${L.at(-1).freia.toFixed(2)}, sem manobra`); }
{ const G = pronto(), L = roda(G, 2, (t) => { const h = lerp(.30, -.06, suave((t - .3) / .33)); return { e: h, d: h }; }); ok(!pico(L, 'manobra') && L.at(-1).freia > .85, `freada rápida continua sendo freada: ${L.at(-1).freia.toFixed(2)}`); }
{ const G = pronto(), L = roda(G, 2.6, (t) => ({ ...alto, frente: 34 * suave((t - .3) / .4) })); ok(L.at(-1).acelera > .9 && Math.abs(L.at(-1).vira) < .12 && L.at(-1).freia < .1, `corpo 34 graus para a frente mergulha: ${L.at(-1).acelera.toFixed(2)}`); const M = roda(G, 1.4, (t) => ({ ...alto, frente: 34 * (1 - suave(t / .35)) })); ok(M.at(-1).acelera < .08, 'voltou a sentar, parou de mergulhar'); }
{ const G = pronto(), L = roda(G, 2.6, (t) => ({ ...alto, junto: true, frente: 34 * suave((t - .3) / .4) })); ok(L.at(-1).acelera > .9 && pico(L, 'freia') < .3 && L.at(-1).freia < .1, `inclinado com os braços indo junto: mergulha ${L.at(-1).acelera.toFixed(2)} e não freia ${L.at(-1).freia.toFixed(2)}`); }
{ const G = pronto(), L = roda(G, 2, () => ({ ...alto, frente: 8 })); ok(pico(L, 'acelera', .5) < .12, `cair 8 graus para a frente não conta: ${pico(L, 'acelera', .5).toFixed(2)}`); }
{ const G = pronto(), L = roda(G, 2, (t) => ({ ...alto, lado: 16 * suave((t - .3) / .4) })); ok(L.at(-1).vira > .12 && L.at(-1).vira < .7, `pender 16 graus para a direita ajuda a curva: ${L.at(-1).vira.toFixed(2)}`); }

console.log('manobra');
{ const G = pronto(), L = roda(G, 5.5, (t) => { const h = t < .5 ? .30 : t < 2.6 ? lerp(.30, -.46, suave((t - .5) / .24)) : lerp(-.46, .30, suave((t - 2.6) / .4)); return { e: h, d: h }; }); const a = L.find((x) => x.manobra)?.t, b = L.filter((x) => x.manobra).at(-1)?.t; ok(a - .5 < .36, `jogou os braços: manobra em ${((a - .5) * 1000).toFixed(0)} ms`); ok(b - a >= 2.2 && b - a < 3.2, `fica acesa ${(b - a).toFixed(1)} s, dá para fechar o loop`); ok(pico(L, 'freia', .5, 2.6) < .12, `e não freia no meio dela: ${pico(L, 'freia', .5, 2.6).toFixed(2)}`); const n = L.reduce((s, x, i) => s + (x.manobra && !L[i - 1]?.manobra ? 1 : 0), 0); ok(n === 1, `uma jogada, uma manobra (${n})`); }
{ const G = pronto(), L = roda(G, 6.5, (t) => { const h = lerp(.30, -.46, suave((t - .4) / .22)); return { e: h, d: h }; }); const b = L.filter((x) => x.manobra).at(-1)?.t; ok(b > 4.6 && b < 6, `braços embaixo seguram a manobra até ${b?.toFixed(1)} s, com teto`); }
{ const G = pronto(), L = roda(G, 2, (t) => ({ e: lerp(.30, -.46, suave((t - .4) / .22)), d: .30 })); ok(!pico(L, 'manobra') && L.at(-1).vira < -.9, 'um braço só despencando é curva, não manobra'); }

console.log('gente diferente, câmera diferente');
const curvas = (nome, o, b = alto, tam = {}) => { const G = pronto(o, { ...b, ...tam }), h = b.e; if (G.estado !== 'pronto') { ok(false, `${nome}: não calibrou (${G.aviso})`); return; } const q = (x, y) => roda(G, 1.3, (t) => ({ ...tam, e: lerp(h, x, suave(t / .3)), d: lerp(h, y, suave(t / .3)) }), o).at(-1), r = [q(-.07 * (tam.ombro ?? .37) / .37, h).vira, (roda(G, .8, () => ({ ...b, ...tam }), o), q(h, -.07 * (tam.ombro ?? .37) / .37).vira), (roda(G, .8, () => ({ ...b, ...tam }), o), q(-.07 * (tam.ombro ?? .37) / .37, -.07 * (tam.ombro ?? .37) / .37).freia)]; const L = (roda(G, 1, () => ({ ...b, ...tam }), o)); ok(r[0] < -.85 && r[1] > .85 && r[2] > .75 && Math.abs(L.at(-1).vira) < .06, `${nome}: esquerda ${r[0].toFixed(2)}, direita ${r[1].toFixed(2)}, freio ${r[2].toFixed(2)}, neutro ${L.at(-1).vira.toFixed(2)}`); };
curvas('de pé, a 2,4 m', { cam: { longe: 2.4 } }); curvas('sentado, a 1 m, quadril fora do quadro', { cam: { longe: 1.05, alta: .55, some: [23, 24] } });
curvas('celular em pé, no chão, olhando para cima', { cam: { longe: 1.9, alta: -.3, mira: 18, aspecto: 3 / 4, campo: 72 } }); curvas('criança', { cam: { longe: 1.5, alta: .22 } }, { e: .20, d: .20 }, { ombro: .27, tronco: .36, braco: .2, ante: .18, pesco: .20 });
curvas('de lado, 28 graus', { cam: { gira: 28 } }); curvas('leitura lenta, 14 por segundo', { fps: 14, atraso: .1 }); curvas('leitura falhando em um quadro de cada cinco', { perde: .2 }); curvas('imagem ruim, tremor em dobro', { cam: { treme: .007 } });
curvas('mãos na altura da orelha', {}, { e: .16, d: .16 });

console.log('sumiu, voltou, cansou');
{ const G = pronto(); roda(G, 1, () => ({ e: -.06, d: .30 })); const L = roda(G, 2, () => null); ok(L[24].vira < -.5 || L[12].vira < -.5, 'sumiu agora mesmo: o comando não cai de uma vez'); ok(Math.abs(L[45].vira) < .25, `em 0,75 s a asa já endireitou (${L[45].vira.toFixed(2)})`); ok(L.at(-1).presenca === 0 && L.at(-1).aviso === 'sem_pessoa', 'devolve o comando e avisa'); const M = roda(G, 1.5, () => alto); const v = M.find((x) => x.presenca > .5)?.t; ok(v > .25 && v < .8, `voltou: retoma em ${v?.toFixed(2)} s`); ok(M.at(-1).aviso === null, 'e o aviso some'); const deg = Math.max(...M.slice(1).map((x, i) => Math.abs(x.presenca - M[i].presenca))); ok(deg < .12, `sem tranco na volta (${deg.toFixed(3)} por quadro)`); }
{ const G = pronto(), L = roda(G, 1.2, (t) => (t > .4 && t < .55 ? null : { e: -.06, d: .30 })); ok(pico(L.filter((x) => x.t > .4), 'vira') < -.8 && Math.min(...L.filter((x) => x.t > .45).map((x) => -x.vira)) > .6, 'piscada de 150 ms no meio da curva passa batida'); }
{ const G = pronto(), L = roda(G, 26, (t) => { const h = lerp(.30, .20, t / 24); return { e: h, d: h }; }); ok(Math.abs(pico(L, 'freia', 1)) < .12, `braço que cansa 10 cm em 24 s não vira freio: ${pico(L, 'freia', 1).toFixed(2)}`); const M = roda(G, 1.4, (t) => ({ e: lerp(.20, -.12, suave(t / .3)), d: .20 })); ok(M.at(-1).vira < -.85, `e a curva continua inteira: ${M.at(-1).vira.toFixed(2)}`); }
{ const G = pronto(), L = roda(G, 1.6, (t) => ({ ...alto, cam: { longe: lerp(1.5, 1.2, suave(t / .8)) } })); ok(Math.abs(pico(L, 'vira')) < .1 && pico(L, 'freia') < .1, 'um passo à frente não vira comando'); }
{ const G = pronto(), t0 = process.hrtime.bigint(), [p, w] = camera(boneco(alto)); for (let i = 0; i < 5000; i++) { G.ve(p, w, 4 / 3, .033, 90); G.passo(.0167); } const us = Number(process.hrtime.bigint() - t0) / 5e6; ok(us < 60, `${us.toFixed(1)} microssegundos por leitura`); }
void GESTO; console.log(falhas ? `${falhas} falha(s)` : 'corpo: tudo certo'); process.exit(falhas ? 1 : 0);
