// piloto.mjs: o piloto de mentira e o fiscal. Roda dentro da pagina (joga.mjs) e tambem em Node, sem navegador (ensaio.mjs): por isso nao enxerga nada de fora da funcao.
export function instala() {
  const { jogo: J, partes: ctx } = window.partiu, E = J.E, terreno = ctx.terreno, cam = ctx.camera, L = ctx.lugares, G = Math.PI / 180, cid = ctx.cidade?.obstaculo;
  const F = { passos: 0, nan: 0, asaNoMorro: 0, asaNaCopa: 0, asaNoPredio: 0, corpoNoPredio: 0, camNoChao: 0, camNoPredio: 0, pior: {}, eventos: {}, alturaMax: 0, vMax: 0, js: {}, fotos: 0 };
  const chao = (x, z) => Math.max(0, terreno.altura(x, z)), ruim = (k, v, onde) => { F[k]++; if (!(F.pior[k]?.v > v)) F.pior[k] = { v: +v.toFixed(2), ...onde }; };
  const evento = J.regras.evento; J.regras.evento = (t, d) => { F.eventos[t] = (F.eventos[t] || 0) + 1; return evento(t, d); };
  // O fiscal olha cada passo. Ponta da asa pode rocar a copa; o que nao pode e entrar no morro ou na parede.
  function confere() {
    F.passos++; const p = E.pos, q = cam.position, onde = { T: +J.T.toFixed(1), x: Math.round(p.x), y: +p.y.toFixed(1), z: Math.round(p.z), modo: E.modo };
    if (![p.x, p.y, p.z, E.v, E.proa, E.inclina, q.x, q.y, q.z, cam.quaternion.w, cam.fov, J.T].every(Number.isFinite)) { F.nan++; F.pior.nan ??= onde; }
    if (E.modo === 'voando') {
      F.alturaMax = Math.max(F.alturaMax, p.y); F.vMax = Math.max(F.vMax, E.v); const P = J.asa.pontos;
      for (const v of [P.velame, P.pontaE, P.pontaD]) { const f = chao(v.x, v.z) - v.y; if (f > .6) ruim('asaNoMorro', f, onde); const m = (J.copa?.(v.x, v.z) ?? 0) - v.y; if (m > 2.5) ruim('asaNaCopa', m, onde); if (cid) { const o = cid(v.x, v.y, v.z, .05); if (o && (o.fundo ?? 0) > .5) ruim('asaNoPredio', o.fundo, onde); } }
      if (cid) { const o = cid(p.x, p.y, p.z, .05); if (o) ruim('corpoNoPredio', o.fundo ?? 0, onde); }
    }
    const f = chao(q.x, q.z) + .3 - q.y; if (f > 0) ruim('camNoChao', f, { ...onde, cx: Math.round(q.x), cy: +q.y.toFixed(1), cz: Math.round(q.z) }); if (cid && J.estado !== 'titulo') { const o = cid(q.x, q.y, q.z, .1); if (o) ruim('camNoPredio', o.fundo ?? 0, onde); }
  }
  // O plano: ganha altura na frente do Maluf, faz wingover e loop la em cima, desce num rasante contra o sol que se poe, sobe de novo surfando a fileira de casas, ve a virada e pousa no pano.
  const rumo = (x, z) => { const q = Math.atan2(x - E.pos.x, -(z - E.pos.z)) - E.proa; return Math.atan2(Math.sin(q), Math.cos(q)); }, vai = (x, z, g = 1.4) => Math.max(-1, Math.min(1, rumo(x, z) * g)), dist = (x, z) => Math.hypot(x - E.pos.x, z - E.pos.z);
  const M = L.lugares.maluf, D = L.decolagem, alvo = L.alvo_pouso, borda = (z) => { let x = 160; while (x > -300 && terreno.margem(x, z) > 0) x -= 4; return x; };
  const oito = [[M.x - 50, M.z + 92], [M.x + 44, M.z + 150]]; let puxa = 0, k = 0, dir = 1, desde = 0, fase = 'sobe', nota = '', comecou = 0;
  const troca = (f) => { fase = f; desde = J.T; comecou = 0; };
  function decide() {
    const h = E.altSolo, T = J.T, y = E.pos.y, t = T - desde, c = { vira: 0, acelera: 0, freia: 0, manobra: false }; if (J.estado !== 'voo' || E.modo !== 'voando') return c;
    const encosta = () => { const folga = h < 26 ? 34 : 0, [x, z] = oito[k]; if (dist(x, z + folga) < 38) k = 1 - k; c.vira = vai(oito[k][0], oito[k][1] + folga, 1.25); }, orla = () => { if (E.pos.z > 330) dir = -1; if (E.pos.z < -330) dir = 1; const z = E.pos.z + dir * 70; c.vira = vai(borda(z) + 8, z, 1.6); };
    if (fase === 'sobe') { encosta(); if (window.__T0 > 100 ? T > window.__T0 + 8 : y > 104 && T > (window.__T0 ?? 0) + 20) troca(window.__T0 > 100 ? 'espera' : 'wingover'); }
    else if (fase === 'wingover') { c.vira = Math.floor(t / 2.15) % 2 ? -1 : 1; if (t > 9 || y < 48) troca('volta'); }
    else if (fase === 'volta') { encosta(); if (y > 92 && t > 4) troca('loop'); }
    else if (fase === 'loop') { c.manobra = !(F.eventos.loop > 0); if (t > 9 || F.eventos.loop > 0) troca('passeio'); }
    else if (fase === 'passeio') { orla(); if (T > (window.__T0 ?? 0) + 60) troca('mergulha'); }          // a praia inteira no ouro, vista de cima
    else if (fase === 'mergulha') { const p = [-190, -60]; c.vira = dist(...p) > 60 ? vai(...p) : vai(M.x - 220, M.z); c.acelera = h > 12 ? 1 : .9; if (h < 5) troca('rasante'); }
    else if (fase === 'rasante') { const s = ctx.dia?.dirSol; c.vira = Math.max(-.6, Math.min(.6, rumo(E.pos.x + (s?.x ?? 0) * 400, E.pos.z + (s?.z ?? -1) * 400) * 1.2)); c.acelera = h > 2.2 ? 1 : .9; if (terreno.margem(E.pos.x + Math.sin(E.proa) * 130, E.pos.z - Math.cos(E.proa) * 130) > -20 || (t > 9 && (T > 97 || T < 60))) troca('espera'); }          // na hora dourada segura o rasante ate o sol encostar no mar
    else if (fase === 'espera') { orla(); if (puxa ? E.v > 13 : h < 5 && E.v > 23) { puxa = 1; c.freia = .7; } else { puxa = 0; if (h < 5) c.acelera = .9; } if (T > 186) troca('festa'); }          // colado na agua: puxa com a velocidade que sobrou e entra na faixa que sobe em frente as casas
    else if (fase === 'festa') { orla(); if (T > 206) troca('pousa'); }
    else if (fase === 'pousa') { const d = dist(alvo.x, alvo.z); if (d < 26 && h < 14) { c.freia = 1; c.vira = vai(alvo.x, alvo.z) * .4; } else if (h - 3 > d * .30) { c.freia = 1; c.vira = d < 40 ? .75 : vai(alvo.x, alvo.z); } else { c.vira = vai(alvo.x, alvo.z); c.acelera = d > 260 ? .85 : 0; } }
    if (T > 150 && T < 170 && fase === 'espera' && h > 20) c.manobra = T % 7 > 5.4 && !comecou;       // risca o ceu com faisca
    return c;
  }
  let flagras = 0, conta = 0;
  window.__fiscal = F; window.__fase = (f) => (f ? troca(f) : fase);
  // Anda n passos de dt. Para no primeiro que cumprir a condicao pedida. Os flagrantes das regras sao desenhados na hora, ate o limite.
  window.__anda = ({ n = 6, dt = 1 / 60, pede = null, flagra = 14 }) => {
    const quer = pede ? new Function('E', 'J', 'F', 'fase', `return ${pede}`) : null; let achou = false, js = performance.now();
    for (let i = 0; i < n && !achou; i++) { J.passo(dt); confere(); conta++; if (J.J.flagra.length) { if (flagras < flagra) { flagras++; J.pinta(0); F.fotos++; } else J.J.flagra.length = 0; } if (quer?.(E, J, F, fase)) achou = true; }
    F.js.passo = (F.js.passo || 0) + performance.now() - js; const c = decide();
    return { achou, estado: J.estado, T: J.T, x: E.pos.x, y: E.pos.y, z: E.pos.z, v: E.v, h: E.altSolo, modo: E.modo, fase, c, nota, folha: J.tela.tela, polegar: J.comandos.polegar.ativo ? [J.comandos.polegar.x0, J.comandos.polegar.y0] : null };
  };
}
