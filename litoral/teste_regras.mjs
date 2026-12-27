// node litoral/teste_regras.mjs: as regras num mundo de mentira, com voos escritos à mão. Cada achado, a vibe, o pouso, os momentos e o determinismo.
import { criaRegras, ACHADOS } from './regras.js';
import { readFileSync } from 'node:fs';
let falhas = 0; const ok = (c, t) => { if (!c) falhas++; console.log((c ? '  ok    ' : '  FALHA ') + t); };
const DT = 1 / 60, lerp = (a, b, t) => a + (b - a) * t;
const maluf = { x: -84, z: -518 }, morro = (x, z) => 46 * Math.exp(-((x - maluf.x) ** 2 + (z - maluf.z) ** 2) / (2 * 42 ** 2));
const terreno = { altura: (x, z) => (Math.max(morro(x, z) - 3, 0) || (x > 0 ? 3 : -2)), margem: (x) => x, mascara: (n, x, z) => (n === 'areia' ? (x > 0 && x < 40 && morro(x, z) < 3 ? 1 : 0) : n === 'rocha' ? (morro(x, z) > 4 && morro(x, z) < 20 ? 1 : 0) : 0) };
const lugares = JSON.parse(readFileSync(new URL('../publico/dados/lugares.json', import.meta.url)));
const novo = (vida = {}, mais = {}) => criaRegras({ terreno, lugares: { ...lugares, ...mais }, vida });
// voa por uma lista de pontos [x, y, z] na velocidade dada e devolve tudo o que as regras disseram
function voa(r, pts, v = 15, extra = {}, eventos = {}, T0 = 0, mais) {
  const ditos = []; let p = { x: pts[0][0], y: pts[0][1], z: pts[0][2] }, t = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x, y, z] = pts[i], d = Math.hypot(x - p.x, y - p.y, z - p.z), n = Math.max(1, Math.round(d / v / DT)), a = { ...p }, vel = { x: (x - a.x) / (n * DT), y: (y - a.y) / (n * DT), z: (z - a.z) / (n * DT) };
    for (let k = 1; k <= n; k++) {
      p = { x: lerp(a.x, x, k / n), y: lerp(a.y, y, k / n), z: lerp(a.z, z, k / n) }; t += DT; for (const e of eventos[i] && k === 1 ? eventos[i] : []) r.evento(...e);
      const h = p.y - Math.max(0, terreno.altura(p.x, p.z)), agua = terreno.altura(p.x, p.z) < 0; ditos.push(...r.atualiza(DT, { pos: p, vel, v, altSolo: h, sobreAgua: agua, modo: 'voando', rasante: h < 3 && v > 9 ? 1 : 0, termica: 0, inclina: 0, loop: 0, ...extra }, { T: T0 + t, hora: undefined, ...mais?.(T0 + t) }));
    }
  } return ditos;
}
const roda = (cx, cz, R, y, voltas, ini = 0) => Array.from({ length: Math.round(voltas * 48) + 1 }, (_, i) => { const a = ini + i / 48 * Math.PI * 2; return [cx + R * Math.sin(a), y, cz + R * Math.cos(a)]; });
const tem = (d, id) => d.some((n) => n.tipo === 'achado' && n.id === id), falou = (d, re) => d.some((n) => n.tipo === 'vibe' && re.test(n.texto));

console.log('achados');
{ const d = voa(novo({ golfinhos: [{ x: -300, y: 0, z: 0 }, { x: -310, y: 0, z: 8 }] }), [[-300, 40, 200], [-300, 40, 60]]); ok(tem(d, 'golfinhos'), 'golfinhos: passou perto e de frente'); }
{ const d = voa(novo({ golfinhos: { x: -300, y: 0, z: 0 } }), [[-300, 40, -30], [-300, 40, -400]]); ok(!tem(d, 'golfinhos'), 'golfinhos: de costas não conta'); }
{ const d = voa(novo({ golfinhos: { x: -300, y: 0, z: 0, visivel: false } }), [[-300, 40, 200], [-300, 40, 40]]); ok(!tem(d, 'golfinhos'), 'golfinhos mergulhados não contam'); }
{ const d = voa(novo({ tartaruga: () => ({ pos: { x: -60, y: 0, z: -470 } }), raia: { position: { x: -20, y: 0, z: 100 } } }), [[-20, 25, 200], [-20, 25, 80], [-60, 25, -440]]); ok(tem(d, 'tartaruga') && tem(d, 'raia'), 'tartaruga por função e raia por position'); }
{ const v = { urubus: { x: 200, y: 120, z: 0 } }; ok(tem(voa(novo(v), roda(200, 0, 35, 120, 1)), 'urubus'), 'urubus: girou junto'); ok(!tem(voa(novo(v), [[150, 120, 300], [180, 120, -300]]), 'urubus'), 'urubus: passar reto não conta'); }
{ const v = { banana: { x: -150, y: 0, z: 0 } }; ok(tem(voa(novo(v), [[-150, 14, 80], [-150, 14, -80]]), 'banana'), 'banana boat: por cima'); ok(!tem(voa(novo(v), [[-110, 14, 80], [-110, 14, -80]]), 'banana'), 'banana boat: do lado não conta'); }
{ const v = { aviaozinho: { x: -200, y: 90, z: -100 } }; ok(tem(voa(novo(v), [[-180, 80, 100], [-180, 80, 0]]), 'aviao'), 'aviãozinho, com apelido no nome'); }
{ const il = lugares.lugares.ilhota, d = voa(novo(), roda(il.x, il.z, 120, 40, 1.02)); ok(tem(d, 'ilhota') && falou(d, /meia volta/), 'ilhota: volta inteira, com aviso na metade'); ok(!tem(voa(novo(), roda(il.x, il.z, 120, 40, .7)), 'ilhota'), 'ilhota: volta incompleta não conta'); ok(tem(voa(novo(), roda(il.x, il.z, 120, 40, 1.02).reverse()), 'ilhota'), 'ilhota: vale nos dois sentidos'); }
{ const d = voa(novo(), roda(maluf.x, maluf.z, 68, 12, .5)); ok(tem(d, 'maluf'), 'costão do Maluf rente'); ok(!tem(voa(novo(), roda(maluf.x, maluf.z, 68, 90, .5)), 'maluf'), 'costão do Maluf lá do alto não conta'); }
{ ok(tem(voa(novo(), [[40, 16, 200], [40, 16, 100]]), 'coqueiral'), 'coqueiral pela faixa da orla'); ok(tem(voa(novo({}, { coqueiral: Array.from({ length: 20 }, (_, i) => ({ x: 300, z: i * 8 })) }), [[304, 18, 160], [304, 18, 60]]), 'coqueiral'), 'coqueiral pelos pontos dos dados'); }
{ const s = [Math.sin(-11.4 * Math.PI / 180), -Math.cos(11.4 * Math.PI / 180)], m = 1, f = (d, y) => [-300 + s[0] / m * d, y, 300 + s[1] / m * d]; ok(tem(voa(novo(), [f(0, 12), f(80, 12)]), 'sol'), 'sol: reto para ele, baixo'); ok(!tem(voa(novo(), [f(0, 12), f(80, 12)], 15, {}, {}, 120), 'sol'), 'sol: depois que ele se pôs não conta'); ok(!tem(voa(novo(), [f(0, 40), f(200, 40)]), 'sol'), 'sol: alto demais não conta'); ok(!tem(voa(novo(), [[-300, 12, 300], [-380, 12, 200]]), 'sol'), 'sol: fora da linha não conta'); }

console.log('vibe');
{ const r = novo(), d = voa(r, [[-200, 1.8, 300], [-200, 1.8, 200]], 20), c = d.filter((n) => n.chave === 'rasante').map((n) => n.texto); ok(c.join('|') === 'rasante 2 s|rasante 3 s|rasante 4 s', `conta o rasante: ${c.join(', ')}`); ok(r.nivel >= 2, `rasante de 5 s leva a vibe a ${r.nivel}`); const n1 = r.vibe; voa(r, [[-200, 90, 200], [-200, 88, -100]], 15); ok(r.vibe < n1 * .25, `voar parado escorre: ${n1.toFixed(2)} para ${r.vibe.toFixed(2)} em 20 s`); ok(Math.abs(r.resumo().rasanteMaior - 5) < .2, `maior rasante ${r.resumo().rasanteMaior.toFixed(1)} s`); }
{ const r = novo({}, { torres: [{ x: 100, z: 0, raio: 8, altura: 60 }, { x: 140, z: 4, raio: 8, altura: 60 }] }); ok(falou(voa(r, [[120, 30, 90], [120, 30, -90]]), /entre os prédios/), 'entre os prédios'); ok(!falou(voa(novo({}, { torres: [{ x: 100, z: 0, raio: 8, altura: 60 }] }), [[120, 30, 90], [120, 30, -90]]), /prédios/), 'uma torre só não é entre'); }
{ const r = novo(), d = voa(r, [[-300, 130, 300], [-300, 60, 240], [-300, 60, 200]], 24); ok(falou(d, /mergulho de 7\d m/), 'mergulho contado em metros'); }
{ const r = novo(), d = voa(r, [[-300, 90, 300], [-300, 90, 250], [-300, 90, 200], [-300, 90, 150]], 18, {}, { 1: [['wingover', { seguidos: 1, lado: 1 }]], 2: [['wingover', { seguidos: 2, lado: -1 }], ['loop', { combo: 3 }]], 3: [['espiral', {}], ['espiral', {}]] }); ok(d.filter((n) => n.tipo === 'vibe').map((n) => n.texto).join('|') === 'wingover|2 wingovers|loop|espiral|espiral, 2 voltas', 'manobras em texto curto'); const s = r.resumo().manobras; ok(s.total === 5 && s.texto === '2 wingovers, 1 loop, 2 voltas de espiral', `resumo: ${s.texto}`); }

console.log('pouso');
{ const p = (dx, nota) => { const r = novo(); r.evento('pousou', { x: r.alvo.x + dx, z: r.alvo.z, nota }); return r.atualiza(DT, { pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 0 }, modo: 'pousado' }).find((n) => n.tipo === 'pouso'); };
  const a = p(1, .98), b = p(7, .9), c = p(45, .9), e = p(1, .1); ok(a.nota > 9.7 && a.titulo === 'No meio do pano', `no meio e macio: ${a.nota}, ${a.titulo}`); ok(b.nota < a.nota && b.nota > 7.5, `dentro do pano: ${b.nota}, ${b.titulo}`); ok(c.nota < b.nota && /a 45 m do pano/.test(c.texto), `longe: ${c.nota}, ${c.texto}`); ok(e.nota < 6.2, `no meio mas com tombo: ${e.nota}, ${e.como}`); }

console.log('momentos');
{ const r = novo({ golfinhos: { x: -300, y: 0, z: -200 } }); r.evento('decolou', {}); const d = voa(r, [[-300, 90, 600], [-300, 60, 300], [-300, 1.8, 200], [-300, 1.8, 60], [-300, 40, -100], [-300, 60, -300], [-300, 60, -900]], 18, {}, { 6: [['loop', { combo: 1 }]] }); const m = r.resumo().momentos, q = d.filter((n) => n.tipo === 'momento').length; ok(m.length === 3, `três fotos: ${m.map((x) => `${x.legenda} (${x.nota.toFixed(2)})`).join(', ')}`); ok(q <= 14, `pediu ${q} fotos no voo todo`); const vivos = new Set(); for (const n of d) if (n.tipo === 'momento') { vivos.add(n.id); if (n.troca) vivos.delete(n.troca); } ok(vivos.size === 3 && m.every((x) => vivos.has(x.id)), 'quem segue id e troca termina com as mesmas três'); }
{ const r = novo(); r.evento('decolou', {}); voa(r, [[-300, 90, 1000], [-300, 60, 0]], 12); ok(r.resumo().momentos.length === 3, 'voo calmo também leva três'); }

console.log('a virada');
{ const r = novo(); r.evento('decolou', {}); const d = voa(r, [[-60, 120, 800], [-300, 70, 0], [-420, 60, -300], [-300, 60, 300], [-300, 50, 0], [-300, 60, 300], [-300, 40, -300], [-300, 60, 200], [-300, 60, -400]], 15, {}, {}, 0, (T) => ({ contagem: T >= 175 && T < 185 ? 185 - T : null })), s = r.resumo(); const c = s.momentos.map((m) => m.legenda); ok(s.virada.chegou && d.some((n) => n.tipo === 'virada'), 'estava no ar à meia-noite: virou o ano voando'); ok(c[0] === 'Virada' && c[1] === 'Pôr do sol' && c.length === 3, `capa do cartão: ${c.join(', ')}`); const vivos = new Set(); for (const n of d) if (n.tipo === 'momento') { vivos.add(n.id); if (n.troca) vivos.delete(n.troca); } ok(vivos.size === 3 && s.momentos.every((x) => vivos.has(x.id)), 'id e troca continuam batendo com as reservas'); ok(d.filter((n) => n.tipo === 'momento').length < 26, `pediu ${d.filter((n) => n.tipo === 'momento').length} fotos em ${s.tempo.toFixed(0)} s`); }
{ const r = novo(); r.evento('decolou', {}); voa(r, [[-300, 90, 300], [-300, 40, -300]], 15); r.evento('pousou', { x: r.alvo.x, z: r.alvo.z, nota: .9 }); r.atualiza(DT, { pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 0 }, modo: 'pousado' }, { T: 40, hora: 17.9 }); r.atualiza(DT, { pos: { x: 0, y: 1, z: 0 }, vel: { x: 0, y: 0, z: 0 }, modo: 'pousado' }, { T: 300, hora: 24.1 }); const v = r.resumo().virada; ok(!v.chegou && v.T < 50, `pousou antes: o relógio do cartão para no pouso (T ${v.T.toFixed(0)})`); }
{ const r = novo(), d = voa(r, [[-300, 2, 300], [-300, 2, 280], [-300, 2, 260]], 18, {}, { 2: [['toqueAgua', { forca: .5 }]] }, 152); ok(falou(d, /^ardentia$/), 'à noite o primeiro toque na água diz ardentia'); }

{ const r = novo(), m = lugares.lugares.maluf, p = lugares.lugares.peninsula || lugares.lugares.ponta_sudeste; ok(/^Canto do Maluf/.test(r.lugar(m.x + 110, m.z + 70)) && /^Rampa do Morro do Maluf/.test(r.lugar(lugares.decolagem.x, lugares.decolagem.z)) && /^Península/.test(r.lugar(p.x, p.z)) && r.lugar(0, 60) === 'Praia da Enseada, Guarujá', `lugares: ${r.lugar(m.x + 110, m.z + 70)}; ${r.lugar(p.x, p.z)}; ${r.lugar(0, 60)}`); const a = criaRegras({ terreno, lugares: { lugares: { areas: [{ nome: 'Península', pontos: [[0, 0], [100, 0], [100, 100], [0, 100]] }] } } }); ok(a.lugar(50, 50) === 'Península, Guarujá' && a.lugar(150, 50) === 'Praia da Enseada, Guarujá', 'áreas desenhadas em polígono'); }
console.log('miúdos');
{ const f = () => { const r = novo({ golfinhos: { x: -300, y: 0, z: 0 } }); r.evento('decolou', {}); return JSON.stringify([voa(r, [[-300, 90, 500], [-280, 1.8, 200], [-300, 30, 40], [100, 60, -300]], 17), r.resumo()]); }; ok(f() === f(), 'mesmo voo, mesmo resultado, letra por letra'); }
{ const r = criaRegras(); let e = null; try { r.atualiza(DT, { pos: { x: 0, y: 10, z: 0 }, vel: { x: 0, y: 0, z: -12 }, modo: 'voando' }); r.resumo(); } catch (x) { e = x; } ok(!e, 'sem mapa, sem bicho e sem lugares não quebra'); }
{ const t = ACHADOS.flatMap((a) => [a.titulo, a.linha]).join(' '); ok(!/[\u2014\u2013]/.test(t) && ACHADOS.length === 10 && ACHADOS.every((a) => a.linha.length <= 36), 'dez achados, linhas curtas, sem travessão'); }
{ const r = novo(), t = process.hrtime.bigint(); voa(r, [[-300, 90, 600], [100, 60, -600], [-300, 50, 600]], 15); const us = Number(process.hrtime.bigint() - t) / 1e3, n = 2 * Math.hypot(400, 1200) / 15 * 60; ok(us / n < 40, `${(us / n).toFixed(1)} microssegundos por quadro`); }
console.log(falhas ? `${falhas} falha(s)` : 'regras: tudo certo'); process.exit(falhas ? 1 : 0);
