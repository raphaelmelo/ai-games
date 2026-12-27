// Calcadao e ciclovia. Na foto de rua que o dono mandou, o que mais tem e bicicleta: moca de cesta, senhor de bone, eletrica com farol aceso. Todo mundo na sua mao.
// Posicoes pela regua da avenida (praia_orla.js, leVia): metros do eixo para o mar, faixas pelo nome.
import { PANOS as P } from './praia_plano.js';
import { CABELO } from './praia_gente.js';

const QUADRO = [P.vermelho, P.azul, P.verde, 0x1c1c1c, P.branco, P.amarelo, P.turquesa, P.rosa, 0x2b2b33, P.laranja, P.ceu], BLUSA = [P.branco, P.branco, 0x2f6b4c, 0x3a3f45, P.marinho, P.vermelho, P.ceu, P.amarelo, 0x181818, 0x7f8a90, P.laranja, P.turquesa], CALCA = [0x181818, P.marinho, 0x3a3a3a, 0x24364a, 0x6b5a44, P.vermelho, 0x5b6b74], GARI = 0x1f4fae;

export async function povoaVia(via, of, { respira = async () => { }, fator = 1, quiosques = [], bancos = null, terreno } = {}) {
  const { r, um, entre, corpo, atleta, poe, prende, alt } = of, F = via.faixas, C = via.L, cic = F.ciclovia, cal = F.calcadao; if (!cic || !cal) return { bancos: 0 };
  const a = [0, 0, 0], VIA = (v, x) => [8, r() * 4 * C, v, x], MAO = l => 100 + l, fica = g => { g.flags |= 128; return g; }; // MAO: metros do meio da ciclovia, sempre do lado direito de quem vai
  const veste = (o, blusa = um(BLUSA), calca = um(CALCA)) => { o.traje = 'camiseta'; if (!o.hm && r() < .35) o.traje = 'vestido'; if (o.tipo === 'crianca' || o.tipo === 'pequena') o.traje = o.hm ? 'bermuda' : 'vestido'; o.c1 = blusa; o.c2 = o.flags & 16 ? o.c2 : calca; return o; };

  // ---- ciclovia: em bando, em dupla, sozinho
  const pedala = (jeito, mov, op = {}) => { const o = op.o ?? corpo(op.q), g = fica(poe(o, 0, 0, 0, jeito === 'eletrica' ? 'eletrica' : jeito === 'patinete' ? 'patina' : 'bicicleta', 'pedala', { mov, r: 1.7 })); g.esc = 1; if (g.tipo === 'crianca' || g.tipo === 'pequena') g.tipo = 'teen'; prende(g, jeito, -1, [0, 0, -.02], 0, 0, 0, { c1: op.cor ?? um(QUADRO), c2: um(QUADRO), esc: g.tipo === 'teen' && jeito !== 'patinete' ? .93 : 1 }); return g; };
  const n = Math.round(168 * fator); for (let i = 0; i < n; i++) { if (!(i & 15)) await respira(); const q = r(), v = entre(3.1, 5.4), lado = entre(.42, .92);
    if (q < .30) { const o = veste(corpo('f')); o.cab = CABELO[um(['comprido', 'rabo', 'comprido', 'chanel', 'bone'])]; if (o.tipo === 'madura' && r() < .5) o.tipo = 'mulher'; pedala('bicicleta', VIA(entre(2.9, 4.1), MAO(lado)), { o }); } // moca de cesta
    else if (q < .50) { const o = veste(corpo('m')); if (r() < .6) o.tipo = um(['comum', 'barrigudo', 'comum']); o.cab = CABELO.bone; o.flags = (o.flags & 12) | 16; o.c2 = um([P.marinho, 0x181818, P.branco, P.azul]); o.cc = um([0x6f6a64, 0x9a958d, 0x2c1b11]); pedala(r() < .6 ? 'bike' : 'bicicleta', VIA(entre(2.7, 3.9), MAO(lado)), { o }); } // senhor de bone
    else if (q < .70) { const o = veste(corpo()); pedala('eletrica', VIA(entre(5.2, 7.2), MAO(entre(.35, .8))), { o, cor: um([0x1c1c1c, 0x2b2b33, 0x1c1c1c, P.branco, P.vermelho]) }); }
    else if (q < .82) { const k = 2 + (r() < .4), s0 = r() * 4 * C, w = entre(2.9, 3.8); for (let j = 0; j < k; j++) { const o = r() < .4 ? corpo('jovem') : corpo(); if (r() < .6) veste(o); pedala(um(['bike', 'bicicleta', 'bike']), [8, s0 + j * entre(1.9, 2.8), w, MAO(j % 2 ? .95 : .38)], { o }); } i += k - 1; } // turma
    else if (q < .93) pedala('bike', VIA(v, MAO(lado)), { o: r() < .5 ? atleta('jovem') : veste(atleta()) });
    else { const s0 = r() * 4 * C, w = entre(2.2, 2.9); pedala('bike', [8, s0, w, MAO(.40)], { o: veste(corpo('m')) }); const g = pedala('bike', [8, s0 + 2.3, w, MAO(.75)], { q: um(['menino', 'menina']) }); g.esc = .88; i++; } } // pai e filho
  await respira(); for (let i = 0; i < 22 * fator; i++) pedala('patinete', VIA(entre(4.2, 6.2), MAO(entre(.4, .9))), { o: veste(corpo(r() < .5 ? 'jovem' : undefined)) });
  for (let i = 0; i < 26 * fator; i++) { const o = atleta(r() < .55 ? 'm' : 'f'); if (r() < .5) o.traje = o.hm ? 'camiseta' : 'maio'; fica(poe(o, 0, 0, 0, 'corre', 'anda', { mov: VIA(entre(2.5, 3.5), r() < .5 ? MAO(entre(.8, 1.15)) : entre(...(F.passeio ? [F.passeio.a + .4, F.passeio.b - .5] : [cal.a + .5, cal.b - .5]))) })); }

  // ---- calcadao: gente andando nos dois sentidos. O quiosque agora fica do lado da areia: ninguem desvia
  await respira(); const l0 = cal.a + .55, l1 = cal.b - 1.05, faixa = () => entre(l0, l1), solto = o => { if (r() < .55) veste(o); else if (o.traje === 'sunga') o.traje = 'bermuda'; return o; };
  for (let i = 0; i < 128 * fator; i++) { if (!(i & 15)) await respira(); const g = fica(poe(solto(corpo(r() < .12 ? 'jovem' : undefined)), 0, 0, 0, r() < .6 ? 'anda' : 'passeia', 'anda', { mov: VIA(entre(.85, 1.40), faixa()) })); if (r() < .16) prende(g, um(['fechada', 'bolsa', 'termica', 'solFechado']), -1, [r() < .5 ? .31 : -.31, .44, 0], 1.57, 0, 0, { est: 1 }); }
  for (let i = 0; i < 84 * fator; i++) { if (!(i & 15)) await respira(); const s0 = r() * 4 * C, v = entre(.72, 1.08), x = entre(l0 + .4, l1 - .5), sem = r(), k = r() < .55 ? 2 : r() < .7 ? 3 : 4, mao = k === 2 && r() < .5; for (let j = 0; j < k; j++) { const o = solto(corpo(j < 2 ? (j ? 'f' : 'm') : um(['menino', 'menina', 'bebe']))), g = fica(poe(o, 0, 0, 0, mao ? (j ? 'deMaos' : 'deMaosE') : j < 2 ? 'passeia' : 'anda', 'anda', { mov: [8, s0 + (j > 1 ? entre(.6, 1.6) : 0), v, Math.min(l1 + .3, x + (j % 2 ? .66 : 0) + (j > 1 ? entre(-.5, .3) : 0))], ritmo: 1 })); g.sem = sem; } }
  for (let i = 0; i < 11 * fator; i++) { const g = fica(poe(solto(corpo(r() < .7 ? 'f' : 'm')), 0, 0, 0, 'carrinho', 'nada', { mov: VIA(entre(.7, .95), faixa()), r: 1.8 })); prende(g, 'bebe', -1, [0, 0, .94], 0, 0, 0, { c1: um([P.marinho, 0x3a3a3a, P.turquesa, P.rosa]), c2: um([0x2b2b33, P.marinho, P.creme]) }); }
  for (let i = 0; i < 9 * fator; i++) { const g = fica(poe(solto(corpo()), 0, 0, 0, 'passeia', 'anda', { mov: VIA(entre(.75, 1.05), faixa()) })); prende(g, 'cachorro', -1, [r() < .5 ? .6 : -.6, 0, entre(.4, .9)], 0, 0, 0, { ...um([{ c1: 0xb5793f, c2: 0x7d4f28 }, { c1: 0xe3d7c2, c2: 0x9a6a3c }, { c1: 0x1e1a18, c2: 0x2d2622 }]), esc: entre(.7, 1) }); }

  // ---- gari de azul: varre parado num trecho, com o carro do lado
  for (let i = 0; i < Math.max(2, 9 * fator); i++) { const s = C * (i + entre(.25, .75)) / Math.max(2, 9 * fator), x = entre(l0 + .2, l1), o = corpo('m'); via.em(s, x, a); const n = via.normal(s), ang = Math.atan2(-n[0], -n[1]) + entre(-1.2, 1.2), g = poe(o, a[0], a[1], ang, 'varre', 'pe', { r: 1.6 }); Object.assign(g, { traje: 'camiseta', c1: GARI, c2: GARI, cab: CABELO.bone, reacao: 'acena' }); g.flags = 16; if (g.tipo === 'barrigudo') g.tipo = 'comum'; prende(g, 'vassoura', -1, [0, 0, 0], 0, 0, 0, { c1: P.azul }); via.em(s + 1.5, x + .5, a); of.traz('carroGari', a[0], a[1], ang + .6, { c1: P.azul }); }

  // ---- debrucado no guarda-corpo, vendo o sol: a fila mais bonita da orla. Some nas passagens e nos quiosques
  if (F.guarda_corpo) { const x = F.guarda_corpo.a, vao = [...of.saidas ?? [], ...quiosques].map(q => via.onde(q.x, q.z)[0]), livre = s => vao.every(v => Math.abs(v - s) > 4.4), [s0] = via.onde(of.inicio[0], of.inicio[1]), [s1] = via.onde(of.fim[0], of.fim[1]); let m = 0;
    for (let s = Math.min(s0, s1) + 12; s < Math.max(s0, s1) - 6; s += entre(1.1, 9) / Math.max(.4, fator)) { if (!livre(s)) continue; const k = r() < .5 ? 2 : r() < .8 ? 1 : 3; for (let j = 0; j < k; j++) { via.em(s + j * .74, x - .42, a); const n = via.normal(s), mar = Math.atan2(-n[0], -n[1]), g = fica(poe(solto(corpo(r() < .1 ? 'jovem' : undefined)), a[0], a[1], of.mistura(mar, of.giroSol, entre(.0, .35)), r() < .72 ? 'debruca' : um(['foto', 'relaxado', 'celular']), 'pe', { r: 1.2 })); g.flags |= 256; if (g.clipe !== 'debruca') { of.naMao(g); g.ang = of.giroSol + entre(-.2, .2); } else if (g.reacao !== 'filma') g.reacao = 'acena'; m++; } } }

  // ---- banco: so onde o cenario disser que ha banco
  let nb = 0; for (const b of bancos ?? []) { if (r() > .62 * Math.min(1, fator * 1.3)) continue; const k = r() < .5 ? 2 : 1; for (let j = 0; j < k; j++) { const l = k > 1 ? (j ? .30 : -.30) : entre(-.3, .3), g = fica(poe(solto(corpo()), b.x + Math.cos(b.ang) * l, b.z - Math.sin(b.ang) * l, b.ang, 'banco', 'cadeira', { y: b.y - .45, r: 1.1 })); g.reacao = 'acenaBar'; g.flags |= 256; nb++; } }
  void alt; void terreno; return { bancos: nb };
}
