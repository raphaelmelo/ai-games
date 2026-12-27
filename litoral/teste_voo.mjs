// teste_voo.mjs: prova em número que o voo faz o que promete. Roda com: node litoral/teste_voo.mjs
// Primeiro a física sozinha, num terreno falso e pequeno no jeito da Enseada (1 a 10). Depois o mapa de verdade, lido de mundo/saida,
// com pilotos de mentira: quem só curva de leve, quem procura o ar que sobe, quem brinca (11 em diante).
import { criaVoo, vooNoMapa, velocimetro, AJUSTE } from './voo.js';
import { existsSync, readFileSync } from 'node:fs';

const G = Math.PI / 180, DT = 1 / 120;
const linhaDagua = (z) => -60 + 70 * Math.sin((z + 200) / 900);
const monte = (x, z, cx, cz, H, sx, sz) => H * Math.exp(-((x - cx) ** 2 / (2 * sx * sx) + (z - cz) ** 2 / (2 * sz * sz)));
const margem = (x, z) => x - linhaDagua(z);
function altura(x, z) {
  const m = margem(x, z), h = m < 0 ? Math.max(-12, m * .03) : Math.min(4, m * .045);
  return h + monte(x, z, -85, -520, 100, 62, 66) + monte(x, z, 95, -575, 95, 70, 70) + monte(x, z, 10, 880, 150, 120, 140) + monte(x, z, -455, 300, 66, 110, 90) + monte(x, z, 640, -240, 165, 170, 330) + monte(x, z, -750, 100, 17, 40, 40);
}
const parado = { x: 0, z: 0 }, brisa = { x: 4.6, z: -3.2 };
const RAMPA = { x: -70, z: -482, proa: 174 * Math.PI / 180, modo: 'pronto' };
const novo = (o = {}) => criaVoo({ altura, margem, vento: parado, ...o });
function roda(voo, seg, cmd, ve) {
  const n = Math.round(seg * 120);
  for (let i = 0; i < n; i++) { voo.passo(DT, typeof cmd === 'function' ? cmd(i * DT, voo.estado) : cmd); if (ve) ve(i * DT, voo.estado); }
}
const f = (x, d = 1) => (+x).toFixed(d);
let falhas = 0;
function confere(nome, ok, texto) { if (!ok) falhas++; console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome}: ${texto}`); }
const acha = (voo, tipo) => voo.eventos.filter((e) => e.tipo === tipo);
const noAr = (o, r) => { const v = novo(o); v.reinicia({ x: -420, z: 300, y: 200, modo: 'voando', ...r }); return v; };

// 1. resposta
{
  const v = noAr(); const giro = []; let quadro1 = 0;
  roda(v, 1.1, { vira: 1 }, (t, e) => { giro.push(e.giroV); if (giro.length === 2) quadro1 = e.inclina / G; });
  const alvo = giro[Math.round(.9 / DT)], i90 = giro.findIndex((g) => g >= alvo * .9);
  confere('resposta', quadro1 > 1 && (i90 + 1) * DT <= .25, `inclina ${f(quadro1)} graus no primeiro quadro de 1/60 s; 90% da taxa de giro (${f(alvo / G)} graus/s) em ${f((i90 + 1) * DT, 3)} s`);
  const v2 = noAr(); roda(v2, .8, { vira: 1 }); const topo = v2.estado.inclina; let t5 = 9, passou = 0;
  roda(v2, 2, {}, (t, e) => { if (t5 > 8 && Math.abs(e.inclina) < 5 * G) t5 = t; passou = Math.min(passou, e.inclina); });
  confere('nivela', t5 > .3 && t5 < .8 && passou > -2 * G, `de ${f(topo / G)} para menos de 5 graus em ${f(t5, 2)} s, passa do prumo ${f(-passou / G)} graus`);
}
// 2. planeio e raio
{
  const v = noAr(); roda(v, 3, {}); const a = { ...v.estado.pos }; roda(v, 20, {}); const b = v.estado.pos;
  const p = Math.hypot(b.x - a.x, b.z - a.z) / (a.y - b.y);
  confere('planeio', p > 7.6 && p < 8.4 && v.estado.v > 13.8 && v.estado.v < 14.6, `${f(p)} metros por metro perdido a ${f(v.estado.v)} m/s`);
  const c = noAr(); roda(c, .6, { vira: 1 }); let s = 0, g = 0; roda(c, .4, { vira: 1 }, (t, e) => { s += e.v * Math.cos(e.gama) * DT; g += e.giroV * DT; });
  confere('raio da curva', s / g > 12 && s / g < 25, `${f(s / g)} m com o comando todo, ${f(c.estado.inclina / G)} graus de inclinação`);
  const m = noAr(); roda(m, .8, { vira: .6 }); s = g = 0; roda(m, .6, { vira: .6 }, (t, e) => { s += e.v * Math.cos(e.gama) * DT; g += e.giroV * DT; });
  confere('raio com 60% do comando', s / g > 18 && s / g < 42, `${f(s / g)} m`);
}
// 3. energia
{
  const a = noAr({}, { y: 300 }); let v24 = 0; roda(a, 7, { acelera: .85 }, (t, e) => { if (t > 5) v24 = e.v; });
  confere('velocímetro crível', Math.round(velocimetro(AJUSTE.cruzeiro)) === 38 && Math.round(velocimetro(AJUSTE.acelerado)) === 57 && velocimetro(60) <= 95, `o instrumento mostra ${f(velocimetro(AJUSTE.lento), 0)} km/h no freio, ${f(velocimetro(AJUSTE.cruzeiro), 0)} no planeio, ${f(velocimetro(AJUSTE.acelerado), 0)} acelerado e ${f(velocimetro(40), 0)} no fundo do mergulho`);
  confere('acelerado', v24 > 22.5 && v24 < 26, `${f(v24)} m/s mantendo`);
  const v = noAr({}, { y: 300 }); roda(v, 1, {}); const h0 = v.estado.pos.y; let vm = 0, mn = 1e9, mx = 0, gm = 0;
  roda(v, 4, { acelera: 1 }, (t, e) => { vm = Math.max(vm, e.v); });
  roda(v, 3, {}, (t, e) => { vm = Math.max(vm, e.v); mn = Math.min(mn, e.pos.y); gm = Math.max(gm, e.g); });
  roda(v, 8, {}, (t, e) => { mx = Math.max(mx, e.pos.y); });
  const r = (mx - mn) / (h0 - mn);
  confere('troca de energia', r > .72 && r < .92 && vm > 37 && vm < 44, `mergulha ${f(h0 - mn)} m até ${f(vm)} m/s, sobe de volta ${f(mx - mn)} m: ${f(r * 100, 0)}%; puxada de ${f(gm)} g`);
}
// 4. manobras
{
  // Lado sozinho, segurado: curva firme e parada no lugar, para rodar na térmica. Nunca vira espiral sem o botão.
  const c = noAr({}, { y: 300 }); let fmax = 0; roda(c, 14, { vira: 1 }, (t, e) => { fmax = Math.max(fmax, e.inclina); });
  confere('curva segurada', acha(c, 'espiral').length === 0 && fmax < 56 * G && 300 - c.estado.pos.y < 45, `14 s com o lado inteiro: ${f(c.estado.inclina / G, 0)} graus, ${f(c.estado.v)} m/s, desce ${f((300 - c.estado.pos.y) / 14)} m/s`);
  const v = noAr({}, { y: 300 }); let menor = 0, antes = 0, gi = 0; roda(v, 7, { vira: 1, manobra: true }, (t, e) => { if (t > .5) { menor = Math.min(menor, e.giroV - antes); gi = Math.max(gi, e.giroV); } antes = e.giroV; });
  const q = acha(v, 'espiral').length;
  confere('espiral', q >= 1 && gi > 95 * G && v.estado.v > 26, `${q} voltas completas em 7 s, giro de 49 a ${f(gi / G, 0)} graus/s, ${f(v.estado.v)} m/s, ${f(v.estado.inclina / G, 0)} graus`);
  const w = noAr({}, { y: 220 }); let hmin = 1e9, hmax = 0, gam = 0; const cada = 2.15;
  roda(w, 13, (t) => ({ vira: Math.floor(t / cada) % 2 ? -1 : 1 }), (t, e) => { if (t > 6) { hmin = Math.min(hmin, e.pos.y); hmax = Math.max(hmax, e.pos.y); gam = Math.max(gam, e.gama); } });
  const ws = acha(w, 'wingover');
  confere('wingover', ws.length >= 4 && ws.every((e, i) => !i || e.lado !== ws[i - 1].lado) && ws.at(-1).angulo > ws[0].angulo, `${ws.length} seguidos alternando, inclinação ${ws.map((e) => f(e.angulo, 0)).join(', ')} graus; sobe e desce ${f(hmax - hmin)} m, nariz a ${f(gam / G, 0)} graus; combo ${w.estado.combo}`);
  const m = noAr(); roda(m, 1, { vira: 1 }); roda(m, .1, { vira: 1, manobra: true }); roda(m, 3, { vira: 1 });
  confere('wingover num toque', acha(m, 'wingover').length >= 1, `${acha(m, 'wingover').map((e) => f(e.angulo, 0)).join(', ')} graus`);
  const l = noAr({}, { y: 160 }); let ini = 0, topo = 0, baixo = 1e9, cab = 0; roda(l, 7.5, (t, e) => ({ manobra: !acha(l, 'loop').length }), (t, e) => { if (!ini && e.manobraAtual === 'loop') ini = t; baixo = Math.min(baixo, e.pos.y); if (ini) topo = Math.max(topo, e.pos.y - baixo); cab = Math.max(cab, e.gama / G); });
  const lo = acha(l, 'loop');
  confere('loop', lo.length === 1 && ini < 2.2 && lo[0].t - ini < 5, `começa ${f(ini)} s depois do botão partindo do cruzeiro, fecha em ${f(lo[0] ? lo[0].t - ini : 0)} s, ${f(topo)} m de altura, gasta ${f(160 - l.estado.pos.y)} m no total`);
}
// 5. rasante
{
  const v = noAr({}, { y: 60, z: 700, x: -500 }); let mn = 1e9, vm = 0, dur = 0; roda(v, 11, { acelera: 1 }, (t, e) => { mn = Math.min(mn, e.altSolo); vm = Math.max(vm, e.v); if (e.rasante > .5) dur += DT; });
  const h0 = v.estado.pos.y, v0 = v.estado.v; let sobe = 0; roda(v, 6, {}, (t, e) => { sobe = Math.max(sobe, e.pos.y - h0); });
  confere('rasante', mn > .9 && acha(v, 'rasante').length >= 1 && acha(v, 'toqueAgua').length > 3 && acha(v, 'agua').length === 0, `mergulho até a água sem bater: peito a ${f(mn, 2)} m, ${f(vm)} m/s, ${f(dur)} s colado, ${acha(v, 'toqueAgua').length} respingos; soltou a ${f(v0)} m/s e subiu ${f(sobe)} m`);
  const n = noAr({}, { y: 8, x: -560, z: 900 }); let cai = 0; roda(n, 60, {}, (t, e) => { if (!cai && e.modo === 'agua') cai = t; });
  confere('mãos fora do comando', cai === 0 || cai > 20, `plana sozinho rente à água por ${cai ? f(cai, 0) + ' s até molhar' : 'mais de 60 s'}`);
}
// 6. pouso e decolagem
{
  const v = noAr({}, { x: 180, z: 60, y: 12 }); let on = 0; roda(v, 12, (t, e) => ({ freia: on || e.altSolo < 3.6 ? (on = 1) : 0 }));
  const p = acha(v, 'pousou')[0];
  confere('pouso', p && p.nota > .85 && p.vn < 1.6, p ? `nota ${f(p.nota, 2)}, toca a ${f(p.vn, 2)} m/s na vertical e ${f(p.v)} m/s na horizontal` : 'não pousou');
  const d = novo({ vento: brisa }); d.reinicia(RAMPA); roda(d, 1, {}); const y0 = d.estado.pos.y; let td = 0; roda(d, 8, (t) => ({ acelera: t < .3 ? 1 : 0 }), (t, e) => { if (!td && e.modo === 'voando') td = t; });
  confere('decolagem', td > 1.6 && td < 2.4 && d.estado.modo === 'voando' && d.estado.altSolo > 12, `pés no ar ${f(td, 2)} s depois do comando; 8 s depois está a ${f(d.estado.altSolo)} m do chão, ${f(d.estado.pos.y - y0)} m em relação à rampa`);
  const s = novo({ vento: brisa }); s.reinicia({ x: 120, z: 60, proa: 0, modo: 'pronto' }); let ms = 0; roda(s, 14, (t) => ({ acelera: t < .3 ? 1 : 0 }), (t, e) => { ms = Math.max(ms, e.altSolo); });
  confere('decola da areia', ms > 28, `a brisa leva a ${f(ms)} m, acima das casas`);
}
// 7. borda da área
{
  let longe = 0, tVolta = 0, tranco = 0; const R = 1100;
  for (let i = 0; i < 16; i++) for (const manda of [{}, { acelera: .85 }, { vira: .25 }]) {
    const v = novo({ obstaculo: null }); const p = i / 16 * Math.PI * 2; v.reinicia({ x: 0, z: 0, y: 330, proa: p, modo: 'voando' }); let saiu = 0, voltou = 0, ga = 0;
    roda(v, 140, (t, e) => (e.pos.y < 60 ? { ...manda, acelera: 0 } : manda), (t, e) => { const d = Math.hypot(e.pos.x, e.pos.z); longe = Math.max(longe, d); if (d > R && !saiu) saiu = t; if (saiu && !voltou && d < R) voltou = t; tranco = Math.max(tranco, Math.abs(e.giroV - ga)); ga = e.giroV; });
    if (saiu) tVolta = Math.max(tVolta, voltou ? voltou - saiu : 999);
  }
  confere('volta à área', longe < R + 260 && tVolta < 40, `48 fugas em todas as direções: passou no máximo ${f(longe - R)} m da borda macia, voltou em até ${f(tVolta)} s, maior salto da taxa de giro por passo ${f(tranco / G, 2)} graus/s`);
}
// 8. obstáculo
{
  const parede = (x, y, z, r) => { // fileira de torres de 42 m, de x 60 a 80
    if (y - r > 42 || x + r < 60 || x - r > 80 || z < -500 || z > 500) return null;
    const a = x + r - 60, b = 80 - (x - r), c = 42 - (y - r), m = Math.min(a, b, c);
    return m === a ? { nx: -1, ny: 0, nz: 0, prof: a, tipo: 'predio' } : m === b ? { nx: 1, ny: 0, nz: 0, prof: b, tipo: 'predio' } : { nx: 0, ny: 1, nz: 0, prof: c, tipo: 'predio' };
  };
  let fundo = 0, minV = 99, quiques = 0, raspou = 0, livre = 0, vivos = 0; for (let i = 0; i < 24; i++) {
    const v = novo({ obstaculo: parede }); v.reinicia({ x: 20, z: -200 + i * 17, y: 30, proa: (32 + i * 5) * G, modo: 'voando', velocidade: 14 + i % 4 * 5 }); let mexeu = 0;
    roda(v, 7, { acelera: i % 2 * .85 }, (t, e) => { const o = parede(e.pos.x, e.pos.y, e.pos.z, 0); if (o) fundo = Math.max(fundo, o.prof); minV = Math.min(minV, e.v); mexeu = Math.max(mexeu, e.chacoalho); });
    const q = acha(v, 'quique').length; quiques += q ? 1 : 0; raspou += !q && mexeu > .1 ? 1 : 0; livre += !q && mexeu <= .1 ? 1 : 0; vivos += v.estado.modo === 'voando' || v.estado.modo === 'pousado' ? 1 : 0;
  }
  confere('batida no prédio', livre === 0 && fundo < .6 && vivos === 24, `24 idas contra a parede: ${quiques} quicaram, ${raspou} só rasparam a ponta e foram empurradas, corpo entrou no máximo ${f(fundo, 2)} m, velocidade mínima ${f(minV)} m/s, ${vivos} seguem inteiros`);
}
// 9. dez minutos de comandos ao acaso
{
  const obst = (x, y, z, r) => { const cx = Math.round(x / 90) * 90 + 20, cz = Math.round(z / 90) * 90, d = Math.hypot(x - cx, z - cz); if (x < 60 || y - r > 45 || d > 11 + r) return null; const m = d || 1; return { nx: (x - cx) / m, ny: 0, nz: (z - cz) / m, prof: 11 + r - d, tipo: 'predio' }; };
  let nan = 0, dentro = 0, eventos = {}, longe = 0, vmax = 0, gmax = 0, passos = 0, t0 = performance.now();
  for (const semente of [1, 2, 3, 4]) {
    let s = semente * 7919; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const v = novo({ vento: brisa, obstaculo: semente % 2 ? obst : null, termicas: [{ x: 150, z: 200, raio: 80, forca: 4.5 }, { x: 180, z: -400, raio: 70, forca: 5 }] });
    v.reinicia(RAMPA); let c = {}, troca = 0, molhado = 0;
    roda(v, 600, (t, e) => {
      if (t >= troca) { troca = t + .2 + sorte() * 3; c = { vira: sorte() < .35 ? 0 : sorte() * 2.4 - 1.2, freia: sorte() < .8 ? 0 : sorte(), acelera: sorte() < .5 ? 0 : sorte() * 1.3, manobra: sorte() < .2 }; }
      if (e.modo === 'agua') { molhado += DT; if (molhado > 2) { molhado = 0; v.resgata(); } }
      return c;
    }, (t, e) => {
      passos++;
      for (const k in e) if (typeof e[k] === 'number' && !Number.isFinite(e[k])) nan++;
      if (!Number.isFinite(e.pos.x + e.pos.y + e.pos.z + e.vel.x + e.vel.y + e.vel.z)) nan++;
      const chao = Math.max(altura(e.pos.x, e.pos.z), 0); if (e.modo !== 'agua' && e.pos.y < chao + .3) dentro++;
      longe = Math.max(longe, Math.hypot(e.pos.x, e.pos.z)); vmax = Math.max(vmax, e.v); gmax = Math.max(gmax, e.g);
      for (const ev of v.eventos.splice(0)) eventos[ev.tipo] = (eventos[ev.tipo] || 0) + 1;
    });
  }
  const us = (performance.now() - t0) * 1000 / passos;
  confere('40 min ao acaso', nan === 0 && dentro === 0 && longe < 1100 + 260 * 1.25, `sem NaN, nunca abaixo do chão, no máximo a ${f(longe, 0)} m do centro, ${f(vmax)} m/s, ${f(gmax)} g; ${f(us, 2)} microssegundos por passo com o relevo falso`);
  console.log('      eventos:', Object.entries(eventos).map(([a, b]) => a + ' ' + b).join(', '));
}
// 10. mesmos comandos, mesmo voo
{
  const voa = () => { const v = novo({ vento: brisa, termicas: [{ x: 0, z: 200, raio: 80, forca: 4 }] }); v.reinicia(RAMPA); roda(v, 120, (t) => ({ acelera: t < 1 || Math.sin(t * .7) > .5 ? 1 : 0, vira: Math.sin(t * .9) * 1.1, freia: Math.sin(t * .23) > .9 ? 1 : 0, manobra: Math.sin(t * .31) > .8 })); return JSON.stringify(v.estado) + JSON.stringify(v.eventos); };
  const a = voa(), b = voa(); confere('determinismo', a === b, `dois voos de 2 minutos iguais até o último bit (${a.length} caracteres comparados)`);
  const v = novo(), w = novo(); v.reinicia({ x: -420, z: 300, y: 200, modo: 'voando' }); w.reinicia({ x: -420, z: 300, y: 200, modo: 'voando' });
  for (let i = 0; i < 600; i++) v.passo(1 / 120, { vira: .5 }); for (let i = 0; i < 150; i++) w.passo(1 / 30, { vira: .5 });
  confere('passo grande', Math.hypot(v.estado.pos.x - w.estado.pos.x, v.estado.pos.z - w.estado.pos.z) < 1e-6, 'passo de 1/30 se reparte e cai no mesmo lugar');
}
// 11. um botão faz tudo, e tudo acaba em voo reto
{
  const plana = (v, seg = 5) => { let t0 = 0; roda(v, seg, {}, (t, e) => { if (Math.abs(e.inclina) > 8 * G || Math.abs(e.gama) > 16 * G || e.v < 10 || e.v > 19) t0 = t + DT; }); return t0; };
  const casos = { loop: [() => ({ manobra: true }), 7], wingover: [(t) => ({ vira: 1, manobra: t > .5 && t < .65 }), 2.4], espiral: [() => ({ vira: -1, manobra: true }), 6] }, sai = [];
  for (const [nome, [cmd, seg]] of Object.entries(casos)) { const v = noAr({}, { y: 220 }); roda(v, seg, cmd); const fez = acha(v, nome).length, y = v.estado.pos.y; const t = plana(v); sai.push([nome, fez, t, y - v.estado.pos.y]); }
  confere('um botão', sai.every(([, n, t]) => n >= 1 && t < 4.5), sai.map(([n, q, t]) => `${n} ${q}x, solta e está reto em ${f(t)} s`).join('; '));
  // De qualquer altura, em qualquer instante da manobra: solta tudo e a asa volta sozinha.
  let pior = 0, molhou = 0, preso = 0, bateu = 0; let s = 77; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) { const v = noAr({}, { x: -560, z: 760, y: 14 + sorte() * 160, velocidade: 11 + sorte() * 22 }), lado = sorte() < .3 ? 0 : sorte() < .5 ? 1 : -1; roda(v, .4 + sorte() * 5, { vira: lado, manobra: true, acelera: sorte() < .3 ? 1 : 0 }); const t = plana(v, 7); pior = Math.max(pior, v.estado.modo === 'voando' ? t : 0); molhou += acha(v, 'agua').length ? 1 : 0; bateu += acha(v, 'quique').length; preso += v.estado.modo === 'voando' && Math.abs(v.estado.inclina) > 20 * G ? 1 : 0; }
  confere('sempre se recupera', pior < 6.5 && preso === 0 && molhou === 0, `300 manobras soltas num instante qualquer, de 14 a 174 m: reto de novo em até ${f(pior)} s, nenhuma presa, ${molhou} na água`);
}
// 12. rasante que dá gosto
{
  const v = criaVoo({ altura: () => -6, vento: parado }); v.reinicia({ x: -560, z: 700, y: 25, modo: 'voando' }); roda(v, 6, { acelera: 1 }); let mn = 9, mx = 0, soma = 0, n = 0, vm = 0, fmx = 0; const d0 = { ...v.estado.pos };
  roda(v, 24, (t) => ({ acelera: 1, vira: Math.sin(t * .9) * .45 }), (t, e) => { mn = Math.min(mn, e.altSolo); mx = Math.max(mx, e.altSolo); soma += e.altSolo; n++; vm += e.v; fmx = Math.max(fmx, Math.abs(e.inclina)); });
  confere('rasante firme', mn > .9 && mx < 2.4 && vm / n > 21 && acha(v, 'agua').length === 0, `24 s costurando rente à água com o acelerador: peito entre ${f(mn, 2)} e ${f(mx, 2)} m (média ${f(soma / n, 2)}), ${f(vm / n)} m/s, inclinando até ${f(fmx / G, 0)} graus, ${acha(v, 'toqueAgua').length} riscos de pé; andou ${f(Math.hypot(v.estado.pos.x - d0.x, v.estado.pos.z - d0.z), 0)} m`);
}

// ------------------------------------------------------------------ o mapa de verdade
const B = new URL('../mundo/saida/', import.meta.url), tem = ['altura.f32', 'margem.f32', 'areia.u8', 'mundo.json', 'lugares.json'].every((n) => existsSync(new URL(n, B)));
if (!tem) console.log('      mapa de verdade: ainda não gravado, pulei');
else {
  const m = JSON.parse(readFileSync(new URL('mundo.json', B))), lugares = JSON.parse(readFileSync(new URL('lugares.json', B))), le = (n) => { const b = readFileSync(new URL(n, B)); return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4); }, H = le('altura.f32'), D = le('margem.f32'), AR = readFileSync(new URL('areia.u8', B)), cel = m.celula ?? 1;
  const lerp = (M, x, z) => { const a = Math.max(0, Math.min(m.nx - 1.001, (x - m.x0) / cel)), b = Math.max(0, Math.min(m.nz - 1.001, (z - m.z0) / cel)), i = a | 0, j = b | 0, u = a - i, w = b - j, k = j * m.nx + i; return (M[k] * (1 - u) + M[k + 1] * u) * (1 - w) + (M[k + m.nx] * (1 - u) + M[k + m.nx + 1] * u) * w; };
  const terreno = { altura: (x, z) => lerp(H, x, z), margem: (x, z) => lerp(D, x, z), area: { x0: m.x0, z0: m.z0, x1: m.x0 + (m.nx - 1) * cel, z1: m.z0 + (m.nz - 1) * cel, lx: (m.nx - 1) * cel, lz: (m.nz - 1) * cel } };
  const areia = (x, z) => AR[Math.round((z - m.z0) / cel) * m.nx + Math.round((x - m.x0) / cel)] > 100, mk = (o = {}) => vooNoMapa({ terreno, lugares, ...o }), lim = (x, a, b) => Math.max(a, Math.min(b, x));
  const sorteador = (s) => { s = (s * 48271) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; }, rumo = (e, x, z) => { const q = Math.atan2(x - e.pos.x, -(z - e.pos.z)) - e.proa; return Math.atan2(Math.sin(q), Math.cos(q)); };
  // O meio da areia em cada trecho da praia, 24 m para dentro da linha d'água.
  const linha = new Map(), praia = (z) => { const k = Math.round(lim(z, -400, 430) / 4) * 4; if (!linha.has(k)) { let x = -160; while (x < 200 && !(terreno.margem(x, k) > 0 && terreno.margem(x + 20, k) > 15 && areia(x + 12, k))) x += 2; linha.set(k, x + 24); } return linha.get(k); };
  const balsas = { balsas: [.24, .62, .82].map((q) => ({ x: praia(-520 + 810 * q) - 240, z: -520 + 810 * q })) }, q = (l, p) => l[Math.min(l.length - 1, Math.floor(p * l.length))];

  // 13. a rampa
  { const v = mk(); v.reinicia(v.rampa); let td = 0, mn = 1e9; roda(v, 10, (t) => ({ acelera: t < .4 ? 1 : 0 }), (t, e) => { if (!td && e.modo === 'voando') td = t; if (td && t > td + 1) mn = Math.min(mn, e.altSolo); });
    confere('rampa do Maluf', td > 1.5 && td < 2.6 && v.estado.modo === 'voando' && mn > 1.6, `(${f(v.rampa.x, 0)}, ${f(v.rampa.z, 0)}), ${f(terreno.altura(v.rampa.x, v.rampa.z), 0)} m, proa ${f(v.rampa.proa / G, 0)}: voa em ${f(td, 2)} s, 10 s depois está a ${f(v.estado.altSolo, 0)} m do chão e nunca a menos de ${f(mn)} m`); }

  { let pior = 0, passos = 0, no = 0, quiques = 0; for (let i = 0; i < 40; i++) { const r = sorteador(i + 5), v = mk(), L = [lugares.lugares.maluf, lugares.lugares.atras_maluf, lugares.lugares.morro_leste][i % 3], a = r() * 6.283, d = 95 + r() * 60, x = L.x + Math.sin(a) * d, z = L.z - Math.cos(a) * d; v.reinicia({ x, z, y: Math.max(0, terreno.altura(x, z)) + 14 + r() * 26, proa: a + 1.2 + r() * .8, modo: 'voando' }); let vira = 0, troca = 0;
      roda(v, 14, (t) => { if (t > troca) { troca = t + 1 + r() * 2.5; vira = r() < .7 ? (r() < .5 ? -1 : 1) : r() - .5; } return { vira }; }, (t, e) => { if (e.modo !== 'voando') return; passos++; const se = Math.sin(e.inclina), up = Math.cos(e.inclina), rx = Math.cos(e.proa), rz = Math.sin(e.proa), ax = e.pos.x + rx * se * 6.9, ay = e.pos.y + up * 6.9, az = e.pos.z + rz * se * 6.9; let f_ = 0; for (const s of [-5.2, -2.6, 0, 2.6, 5.2]) f_ = Math.max(f_, terreno.altura(ax + rx * up * s, az + rz * up * s) - (ay - se * s - Math.abs(s) * .3)); pior = Math.max(pior, f_); if (f_ > .5) no++; }); quiques += acha(v, 'quique').length; }
    confere('velame fora do morro', no / passos < .002 && pior < 3, `40 voos de 14 s com curva cheia rente às encostas do Maluf e do morro leste: o pano entra no máximo ${f(Math.max(pior, 0), 1)} m, em ${f(no / passos * 100, 2)}% do tempo; ${quiques} pancadas do corpo`); }

  // 14. iniciante: só os lados, de leve. Passeia olhando a praia; baixo, metade mira no pano de pouso e metade só segue a areia. Nem freia nem acelera.
  function iniciante(semente) {
    const r = sorteador(semente), v = mk(); v.reinicia(v.rampa); let cmd = {}, prox = 0, alvo = null, muda = 0, fim = null; const fila = [];
    for (let t = 0; t < 300 && !fim; t += 1 / 60) { const e = v.estado; v.relogio(t); if (e.modo === 'pronto' || e.modo === 'correndo') cmd = { acelera: t < .5 ? 1 : 0 };
      else { if (t > prox) { prox = t + .25; if (t > muda) { muda = t + 5 + r() * 9; const z = lim(e.pos.z + 100 + r() * 280, -380, 400); alvo = { x: praia(z) + (r() - .65) * 200, z }; } if (e.altSolo < 42) { const z = semente % 2 ? v.alvo.z : lim(e.pos.z - Math.cos(e.proa) * 70, -400, 430); alvo = { x: praia(z), z }; muda = t + 1; } fila.push(lim((rumo(e, alvo.x, alvo.z) + (r() - .5) * .35) * .55, -.5, .5)); } if (fila.length > 1) cmd = { vira: fila.shift() }; }
      v.passo(1 / 60, cmd); if (t > 4 && (e.modo === 'pousado' || e.modo === 'agua')) fim = { t, modo: e.modo, areia: areia(e.pos.x, e.pos.z), nota: acha(v, 'pousou').at(-1)?.nota ?? 0 }; }
    return fim ?? { t: 300, modo: 'ar' };
  }
  { const N = 60, R = []; for (let i = 1; i <= N; i++) R.push(iniciante(i)); const T = R.map((x) => x.t).sort((a, b) => a - b), na = R.filter((x) => x.modo === 'pousado' && x.areia).length, bom = R.filter((x) => x.t >= 60 && x.t <= 92).length;
    confere('iniciante', na / N >= .95 && bom / N >= .7, `de ${N} voos só curvando de leve: ${na} pousam na areia; duram ${f(T[0], 0)} a ${f(T[N - 1], 0)} s, metade até ${f(q(T, .5), 0)} s, ${bom} entre 60 e 92 s (os outros chegam ao fim da praia e voltam riscando a água); nota média do pouso ${f(R.reduce((a, x) => a + (x.nota ?? 0), 0) / N, 2)} sem tocar no freio`); }

  // 15. médio: sabe que a encosta e os urubus seguram, que de noite a orla segura, e erra a mão
  function medio(semente, { mao = .30, atraso = 2, brinca = .010, ate = 262 } = {}) {
    const r = sorteador(semente), v = mk(), fontes = lugares.termicas.filter((p) => p.x < 300); v.reinicia(v.rampa); let cmd = {}, prox = 0, plano = null, muda = 0, erro = 0, erroA = 0, dive = 0, fim = 0, soma = 0, n = 0, dentro = false; const fila = [];
    for (let t = 0; t < ate && !fim; t += 1 / 60) { const e = v.estado; v.relogio(t, balsas); if (e.modo === 'pronto' || e.modo === 'correndo') cmd = { acelera: t < .5 ? 1 : 0 };
      else { if (t >= prox) { prox = t + 1 / 8; erro += (erroA - erro) * .2; if (r() < .1) erroA = (r() * 2 - 1) * mao; const noite = t > 112, baixo = e.altSolo < 55;
          if (t > muda || (baixo && plano && !plano.sobe)) { muda = t + 9 + r() * 14; dentro = false;
            if (noite) plano = e.altSolo < 70 ? { orla: 1, sobe: 1 } : { x: -60 + (r() - .5) * 240, z: (r() - .5) * 800 };
            else if (baixo || r() < .35) { const ops = [...fontes.map((p) => ({ x: p.x, z: p.z, gira: 1 })), { x: -160, z: -430, oito: 1 }].map((p) => ({ ...p, sobe: 1, d: Math.hypot(p.x - e.pos.x, p.z - e.pos.z) })).sort((a, b) => a.d - b.d); plano = ops[r() < .8 ? 0 : 1]; muda = t + 16 + r() * 16; }
            else plano = { x: -60 + (r() - .5) * 300, z: -40 + (r() - .5) * 800 }; }
          if (r() < brinca && e.altSolo > 70) dive = t + .9 + r() * 1.4;
          let ax = plano.x, az = plano.z, vira; const d = Math.hypot(ax - e.pos.x, az - e.pos.z);
          if (plano.oito) { const k = Math.floor(t / 8) % 2; ax = k ? -205 : -115; az = k ? -470 : -392; }
          if (plano.orla) { plano.dir ??= e.pos.z > 0 ? -1 : 1; if (e.pos.z < -320) plano.dir = 1; if (e.pos.z > 370) plano.dir = -1; az = e.pos.z + plano.dir * 60; ax = praia(az) - 14; }
          if (plano.gira && (d < 45 || dentro)) { dentro = d < 95; vira = .8 + erro; } else vira = lim(rumo(e, ax, az) * 1.3 + erro, -1, 1);
          fila.push({ vira, acelera: t < dive ? 1 : e.altSolo < 4 ? .85 : 0 }); } if (fila.length > atraso) cmd = fila.shift(); }
      v.passo(1 / 60, cmd); soma += e.altSolo; n++; if (t > 5 && (e.modo === 'pousado' || e.modo === 'agua')) fim = t; }
    return { t: fim || ate, media: soma / n };
  }
  { const N = 40, conta = (o) => { const R = []; for (let i = 1; i <= N; i++) R.push(medio(i, o)); const T = R.map((x) => x.t).sort((a, b) => a - b); return { v: R.filter((x) => x.t >= 185).length, f: R.filter((x) => x.t >= 260).length, pior: T[0], media: R.reduce((a, x) => a + x.media, 0) / N }; }, a = conta({}), b = conta({ mao: .55, atraso: 3, brinca: .02 });
    confere('médio chega à virada', a.v / N >= .9 && a.f / N >= .85 && b.v / N >= .8, `de ${N} voos saindo da rampa: ${a.v} no ar aos 185 s e ${a.f} até o fim da queima (altura média ${f(a.media, 0)} m, pior ${f(a.pior, 0)} s); desastrado que vive mergulhando: ${b.v} aos 185 s e ${b.f} aos 260 s`); }

  // 16. noite: a brisa da orla segura quem anda por cima da praia, e o ar quente sobe das balsas
  { const v = mk(), noite = (T) => v.relogio(T, balsas); let mn = 1e9, mx = 0, dir = -1; v.reinicia({ x: praia(300) - 14, z: 300, y: 32, proa: 0, modo: 'voando' }); noite(160);
    roda(v, 90, (t, e) => { if (e.pos.z < -320) dir = 1; if (e.pos.z > 370) dir = -1; return { vira: lim(rumo(e, praia(e.pos.z + dir * 60) - 14, e.pos.z + dir * 60) * 1.5, -1, 1) }; }, (t, e) => { mn = Math.min(mn, e.pos.y); mx = Math.max(mx, e.pos.y); });
    const c = balsas.balsas[1], w = mk(), dia = w.arEm(praia(0) - 14, 26, 0), mal = w.arEm(-190, 80, -455); w.relogio(200, balsas); const cq = w.centroTermica(c, 60);
    confere('ar da noite', mn > 18 && w.arEm(cq.x, 60, cq.z) > 3 && w.arEm(praia(0) - 14, 26, 0) > dia * 2, `90 s indo e voltando pela praia no escuro: entre ${f(mn, 0)} e ${f(mx, 0)} m; orla de ${f(dia)} para ${f(w.arEm(praia(0) - 14, 26, 0))} m/s, encosta do Maluf de ${f(mal)} para ${f(w.arEm(-190, 80, -455))}, ${f(w.arEm(cq.x, 60, cq.z))} m/s em cima da balsa durante os fogos`); }

  // 17. pousar onde quer
  { const v = mk(), A = v.alvo; v.reinicia(v.rampa); let fim = 0, er = 0; roda(v, 200, (t, e) => { if (fim) return {}; if (e.modo !== 'voando') return { acelera: 1 }; const d = Math.hypot(A.x - e.pos.x, A.z - e.pos.z), r = rumo(e, A.x, A.z); if (d < 26 && e.altSolo < 14) return { freia: 1, vira: r * .4 }; if (e.altSolo - 3 > d * .26) return { freia: 1, vira: d < 40 ? .75 : lim(r * 1.4, -.9, .9) }; return { vira: lim(r * 1.4, -.9, .9), acelera: d > 260 ? .85 : 0 }; }, (t, e) => { if (e.modo === 'pousado' && t > 5) { if (!fim) fim = t; er = Math.hypot(A.x - e.pos.x, A.z - e.pos.z); } });
    confere('pouso no alvo', fim > 25 && fim < 110 && er < 18, `alvo a ${f(Math.hypot(A.x - v.rampa.x, A.z - v.rampa.z), 0)} m da rampa: pousa em ${f(fim, 0)} s, para a ${f(er)} m do centro, nota ${f(acha(v, 'pousou').at(-1)?.nota ?? 0, 2)}`);
    const d = mk(); d.reinicia(d.rampa); let fd = 0, fase = 0; roda(d, 120, (t, e) => { if (fd) return {}; if (e.modo !== 'voando') return { acelera: 1 }; const z = -250; if (e.altSolo < 24 && !e.sobreAgua) fase = 1; return { vira: fase ? 0 : lim(rumo(e, praia(z), z) * 1.4, -1, 1), acelera: fase ? 0 : 1, freia: fase }; }, (t, e) => { if (!fd && e.modo === 'pousado') fd = t; });
    confere('desce cedo quem quer', fd > 8 && fd < 60, `mergulha da rampa e segura o freio: na areia em ${f(fd, 0)} s, nota ${f(acha(d, 'pousou').at(-1)?.nota ?? 0, 2)}`); }

  // 18. a volta completa e a borda do mapa
  { const v = mk(); v.reinicia(v.rampa); const L = lugares.lugares, alvos = [[-170, -430], [praia(-150), -150], [praia(260), 260], [L.peninsula.x + 90, L.peninsula.z + 60], [L.ilhota.x, L.ilhota.z], [-300, -200], [-180, -440]]; let i = 0, tempo = 0, mi = 1e9, dist = 0, molhou = 0, bateu = 0;
    roda(v, 420, (t, e) => { if (i >= alvos.length) return {}; const [ax, az] = alvos[i]; if (Math.hypot(ax - e.pos.x, az - e.pos.z) < 75) { i++; tempo = t; } return { vira: lim(rumo(e, ax, az) * 1.4, -.9, .9), acelera: e.modo !== 'voando' ? 1 : e.altSolo < 5 ? .85 : 0 }; }, (t, e) => { if (i < alvos.length && e.modo === 'voando') { mi = Math.min(mi, e.altSolo); dist += Math.hypot(e.vel.x, e.vel.z) * DT; } if (e.modo === 'agua') { molhou++; v.resgata(); } });
    confere('volta completa', i === alvos.length && tempo > 110 && tempo < 320, `Maluf, praia, Península, ilhota e de volta: ${f(dist / 1000, 2)} km em ${f(tempo, 0)} s, altura mínima ${f(mi)} m, molhou ${molhou} vez(es)`);
    // Um casario de mentira por cima do relevo de verdade: 12 minutos ao acaso, com pouso, decolagem, banho e pancada.
    const casa = (x, y, z, r) => { const cx = Math.round(x / 34) * 34, cz = Math.round(z / 30) * 30; if (terreno.margem(cx, cz) < 95 || terreno.altura(cx, cz) > 9) return null; const y1 = terreno.altura(cx, cz) + 7 + ((cx * 7 + cz * 13) % 5 + 5) % 5 * 4, dx = x - cx, dz = z - cz, a = 7 + r - Math.abs(dx), b = 6 + r - Math.abs(dz), c = y1 + r - y; if (a <= 0 || b <= 0 || c <= 0) return null; const k = Math.min(a, b, c); return k === c ? { nx: 0, ny: 1, nz: 0, fundo: c } : k === a ? { nx: Math.sign(dx) || 1, ny: 0, nz: 0, fundo: a } : { nx: 0, ny: 0, nz: Math.sign(dz) || 1, fundo: b }; };
    let nan = 0, baixo = 0, parede = 0, parado = 0, maior = 0, n = 0, longe = -1e9; const conta = {}, t0 = performance.now();
    for (const k of [3, 8, 21]) { const r = sorteador(k), w = mk({ obstaculo: casa }); w.reinicia(w.rampa); let c = { acelera: 1 }, troca = 1, seco = 0; const R0 = Math.min(terreno.area.lx, terreno.area.lz) / 2; roda(w, 240, (t, e) => { w.relogio(t % 260); if (t >= troca) { troca = t + .3 + r() * 3; c = { vira: r() < .35 ? 0 : r() * 2.4 - 1.2, freia: r() < .85 ? 0 : r(), acelera: r() < .5 ? 0 : 1, manobra: r() < .2 }; } if (e.modo === 'agua' && e.tempo > 1.8) w.resgata(); return e.modo === 'pousado' && e.tempo > 1 ? { ...c, acelera: 1 } : c; },
        (t, e) => { n++; if (!Number.isFinite(e.pos.x + e.pos.y + e.pos.z + e.v + e.inclina)) nan++; if (e.modo !== 'agua' && e.pos.y < Math.max(0, terreno.altura(e.pos.x, e.pos.z)) + .3) baixo++; const o = casa(e.pos.x, e.pos.y, e.pos.z, -.6); if (o) parede++; if (e.modo === 'voando') seco = t; maior = Math.max(maior, t - seco); parado = maior; longe = Math.max(longe, Math.hypot(e.pos.x - 100, e.pos.z - 50) - R0); for (const q of w.eventos.splice(0)) conta[q.tipo] = (conta[q.tipo] ?? 0) + 1; }); }
    confere('ninguém fica preso', nan === 0 && baixo === 0 && parede === 0 && parado < 9 && longe < 0, `12 min ao acaso no mapa de verdade com casas: nunca abaixo do chão nem dentro de parede, no máximo ${f(parado)} s fora do ar, sempre a mais de ${f(-longe, 0)} m da beira do mapa; ${f((performance.now() - t0) * 1000 / n, 1)} microssegundos por passo`);
    console.log('      eventos:', Object.entries(conta).map(([a, b]) => a + ' ' + b).join(', ')); }
}
console.log(falhas ? `\n${falhas} falha(s)` : `\nTudo certo. Cruzeiro ${AJUSTE.cruzeiro}, acelerado ${AJUSTE.acelerado}, mergulho ${AJUSTE.mergulho} m/s.`);
process.exit(falhas ? 1 : 0);
