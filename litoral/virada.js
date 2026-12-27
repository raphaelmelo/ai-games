// A virada do ano na Enseada: drones que contam 5, 4, 3, 2, 1, setenta e cinco segundos de fogos em volta da asa, fumaça acesa por dentro, reflexo no mar, ardentia e a faísca do piloto.
// Tudo é função do relógio (ctx.dia.T, meia-noite em T = 185): a mesma hora dá sempre a mesma imagem.
import { criaFogos } from './virada_fogos.js';
import { criaDrones } from './virada_drones.js';
import { criaFumaca, abreFolha } from './virada_fumaca.js';
import { criaFaisca } from './virada_faisca.js';
import { criaBalsas } from './virada_balsas.js';
import { aguaUniformes } from './virada_agua.js';

export const MEIA_NOITE = 185, CONTAGEM = 175;
const FORCA = 2.4; // luz que uma explosão de 80 m de raio faz chegar a 100 m, na unidade do uSunColor

export async function criaVirada(ctx) {
  const { K, luz, terreno, quadro, lugares, renderer } = ctx, U = aguaUniformes(K, luz), nivel = luz.nivel, folha = await abreFolha(K, ctx.base ?? 'dados/');
  // lugares: tudo sai da linha d'água e dos morros do mapa, nenhuma coordenada mora aqui
  const L = lugares.lugares ?? {}, z0 = L.maluf?.z ?? -520, z1 = (L.peninsula ?? L.ponta_sudeste)?.z ?? 290, zDe = f => z0 + (z1 - z0) * f;
  // dist é medida da linha d'água para fora, no rumo do mar aberto. A margem do mapa não serve para isso: ela conta também a Península e a ilhota, e no meio da baía nunca passa de 250 m
  const mar = (f, dist) => { const z = zDe(f); let x = 160; while (x > -300 && terreno.margem(x, z) > 0) x -= 2; let q = x - dist; while (q < x - 90 && terreno.margem(q, z) > -55) q += 5; return { x: q, z, areia: x }; };
  // três plateias: a rampa do Maluf (olha a praia de ponta a ponta), quem voa no meio da baía e quem está na areia. As balsas ficam em frente ao meio da praia, em arco: da rampa abrem em leque, da areia cercam os drones.
  const balsas = [mar(.459, 245), mar(.598, 299), mar(.783, 285)], eixoOrla = (() => { const a = mar(.22, 0), b = mar(.84, 0), dx = b.areia - a.areia, dz = b.z - a.z, c = Math.hypot(dx, dz); return { x: dx / c, z: dz / c }; })();
  const D = mar(.72, 112), centro = { x: D.x, y: 137, z: D.z }, mirantes = []; for (const q of [.24, .34, .44, .54, .64, .74, .84, .94]) for (const d of [88, 150, 390]) { const v = mar(q, d); mirantes.push({ x: v.x, z: v.z }); }
  const pouso = { x: D.areia + 34, y: Math.max(1, terreno.altura(D.areia + 34, D.z)) + 1.2, z: D.z };

  // O bando se forma onde fica bonito para quem está voando agora: nem perto nem longe, ao lado dos fogos e não na frente deles, sem morro no meio. Escolhido o lugar, ele fica; se a pessoa se afasta, o bando desliza devagar atrás do lugar novo.
  let meta = null; const frente = new K.Vector3(), giraA = a => a - Math.round(a / 6.28318) * 6.28318;
  function escolhe(cam, solto, dt) {
    const o = cam.position, olha = (cam.getWorldDirection(frente), Math.atan2(frente.x, frente.z)); let melhor = null, nota = 1e9, daMeta = 1e9;
    for (const m of mirantes) { const dx = m.x - o.x, dz = m.z - o.z, d = Math.hypot(dx, dz), az = Math.atan2(dx, dz), meia = Math.atan(142 / d); let n = 1.1 * Math.abs(Math.log(d / 440)) + (d < 230 ? 2 : 0) + 1.5 * Math.max(0, Math.abs(giraA(az - olha)) + meia - .80) + .35 * Math.max(0, meia - .5);
      for (const b of balsas) { const fx = b.x - eixoOrla.z * 85 - o.x, fz = b.z + eixoOrla.x * 85 - o.z, db = Math.hypot(fx, fz), s = Math.abs(giraA(Math.atan2(fx, fz) - az)), q = meia + .19, e = Math.abs(Math.atan((215 - o.y) / db) - Math.atan((centro.y - o.y) / d)), qe = Math.atan(48 / d) + Math.atan(100 / db); if (s < q && e < qe) n += .75 * (1 - s / q) * Math.min(1, 1.6 * (1 - e / qe)); } // lado a lado ou um em cima do outro, nunca embolados
      for (let i = 1; i < 9; i++) { const t = i / 9; if (terreno.altura(o.x + dx * t, o.z + dz * t) > o.y + (96 - o.y) * t) { n += 1.5; break; } }
      if (n < nota) { nota = n; melhor = m; } if (m === meta) daMeta = n; }
    if (!meta || solto || daMeta > nota + .45) meta = melhor; if (solto) { centro.x = meta.x; centro.z = meta.z; return; }
    const dx = meta.x - centro.x, dz = meta.z - centro.z, L = Math.hypot(dx, dz), p = Math.min(L, 6.5 * dt * Math.min(1, L / 30)); if (L > .01) { centro.x += dx / L * p; centro.z += dz / L * p; }
  }

  const grupo = new K.Group(), brilho = new K.Group(), espelhado = new K.Scene(); espelhado.matrixWorldAutoUpdate = false; brilho.name = 'virada'; brilho.visible = false; quadro.soma.add(brilho);
  const fogos = criaFogos({ K, luz, balsas, eixoOrla, nivel }), drones = criaDrones({ K, luz, centro, pouso, nivel }), fumaca = criaFumaca({ K, renderer, luz, eventos: fogos.eventos, nivel, folha }), faisca = criaFaisca({ K, luz, nivel }), barcas = criaBalsas({ K, luz, balsas, eixoOrla });
  grupo.add(barcas.malha); brilho.add(fumaca.junta, fogos.grupo, drones.malha, faisca.malha); espelhado.add(fogos.espelho, drones.espelho, faisca.espelho);

  // relógio de reserva, para quando dia.js ainda não existe
  const Q = new URLSearchParams(globalThis.location?.search ?? ''), deHora = h => (h > 23.9 ? MEIA_NOITE + (h - 24) * 3600 : h > 19.75 ? 150 + (h - 19.75) / 4.167 * 15 : (h - 18.17) / 1.58 * 150), meu = { T: Q.has('hora') ? deHora(+Q.get('hora')) : Q.has('T') ? +Q.get('T') : 160 };
  const ondeT = () => ctx.dia?.T ?? meu.T;

  // o espelho: a mesma queima de cabeça para baixo, num quarto da tela, antes de o mundo ser desenhado
  const alvoE = new K.WebGLRenderTarget(4, 4, { type: K.HalfFloatType, format: K.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: K.LinearMipmapLinearFilter, magFilter: K.LinearFilter }), tam = new K.Vector2(), passa = new K.Vector3(0, -9e3, 0), inv = new K.Matrix4(); let T = 0, tau = 0, aceso = false, festa = false, agora = 0;
  let fria = 2; // os dois primeiros quadros (tela de carregar) desenham tudo no espelho, para nenhum shader nascer no meio do voo
  quadro.antes.push(cam => {
    if (fria > 0) { fria--; const era = []; espelhado.traverse(o => { era.push([o, o.visible]); o.visible = true; }); const alvo = renderer.getRenderTarget(); renderer.setRenderTarget(alvoE); renderer.render(espelhado, cam); renderer.setRenderTarget(alvo); for (const [o, v] of era) o.visible = v; fumaca.aquece(cam); }
    if (!aceso) { U.uEspelhoOn.value = 0; return; } renderer.getDrawingBufferSize(tam); const w = Math.max(8, tam.x >> (nivel < 2 ? 2 : 1)), h = Math.max(8, tam.y >> (nivel < 2 ? 2 : 1)), px = 2 * Math.tan(cam.fov * Math.PI / 360);
    if (alvoE.width !== w || alvoE.height !== h) alvoE.setSize(w, h); if (fumaca.larg !== tam.x || fumaca.alt !== tam.y) { fumaca.larg = tam.x; fumaca.alt = tam.y; fumaca.tamanho(tam.x, tam.y); }
    for (const p of [fogos, drones, faisca]) { p.uPx.value = px / tam.y; p.uPxE.value = px / h; }
    U.uEspelhoM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const era = renderer.getRenderTarget(); renderer.setRenderTarget(alvoE); renderer.clear(true, false, false); renderer.render(espelhado, cam); renderer.setRenderTarget(era); U.uEspelho.value = alvoE.texture; U.uEspelhoOn.value = 1;
    if (festa) fumaca.poe(tau, cam); else fumaca.junta.visible = false;
  });

  // rastro de ardentia: os 24 toques mais novos na água, cada um com a hora em que nasceu
  const toques = Array.from({ length: 24 }, () => ({ x: 0, z: 0, f: 0, n: -99 })); let vez = 0;
  function rastro(x, z, forca = 1, idade = 0) { if (!idade) for (const q of toques) if (agora - q.n < .5 && agora >= q.n && (q.x - x) ** 2 + (q.z - z) ** 2 < .8 * forca + .3) { q.f = Math.max(q.f, forca); return; } const q = toques[vez]; vez = (vez + 1) % 24; q.x = x; q.z = z; q.f = forca; q.n = agora - idade; }
  function poeRastro() { let n = 0, sx = 0, sz = 0; toques.forEach((q, i) => { const id = agora - q.n, v = U.uRastro.value[i]; if (id > 3 || id < 0 || !q.f) { v.w = 9; return; } v.set(q.x, q.z, q.f, id); n++; sx += q.x; sz += q.z; }); if (!n) { U.uRastroQ.value.w = 0; return; } sx /= n; sz /= n; let r = 0; for (const v of U.uRastro.value) if (v.w < 3) r = Math.max(r, Math.hypot(v.x - sx, v.y - sz) + 5); U.uRastroQ.value.set(sx, sz, r, 1); }

  const ouvem = [], sobem = [], c1 = new K.Vector3(), c2 = new K.Vector3(), branco = new K.Vector3(1, .94, .82), mede = v => { const m = Math.max(v.x, v.y, v.z, .001); return v.multiplyScalar(1 / m); }; let antes = null;
  const api = {
    grupo, brilho, centro, balsas, get alvo() { let x = 0, z = 0; for (const b of balsas) { x += b.x / 3; z += b.z / 3; } return { x: centro.x * .45 + x * .55, y: 172, z: centro.z * .45 + z * .55 }; }, // para onde olhar na hora da festa: entre os drones e os fogos
    fogos0: fogos, drones, fumaca, faiscas: faisca,
    get contagem() { return T < CONTAGEM || T > MEIA_NOITE + 2.5 ? null : T >= MEIA_NOITE ? 0 : Math.ceil(MEIA_NOITE - T - 1e-6); },
    fogos(tipo, x, y, z, op) { return fogos.solta(tipo, tau, x, y, z, op); },
    aoExplodir(fn) { ouvem.push(fn); return () => ouvem.splice(ouvem.indexOf(fn), 1); }, aoSubir(fn) { sobem.push(fn); return () => sobem.splice(sobem.indexOf(fn), 1); },
    get forca() { return Math.min(1, fogos.fortes.reduce((s, f, i) => s + (i < 4 ? f.f : 0), 0) / 3.2); }, // 0 a 1: quanto está explodindo agora (regras e câmera)
    rastro, faisca(ligada, posicao, velocidade, forca) { faisca.risca(ligada, posicao, velocidade, agora, forca); },
    poe(v) { meu.T = v; }, // só vale sem dia.js
    atualiza(dt, _ctx, t) {
      agora = t; if (!ctx.dia && dt) meu.T += dt; T = ondeT(); tau = T - MEIA_NOITE; const pulou = ctx.foto || antes === null || Math.abs(tau - antes) > .6, cam = ctx.camera.position;
      festa = (tau > -4 && tau < 460) || fogos.eventos.length > fogos.fixos; const noAr = festa ? fogos.poe(tau, cam, pulou) : 0; fogos.grupo.visible = fogos.espelho.visible = noAr > 0;
      if (U.uAsaOn.value > .5) { inv.copy(U.uAsaM.value).invert(); passa.setFromMatrixPosition(inv); } else passa.copy(cam); if (tau > -45 && tau < 145) escolhe(ctx.camera, pulou || tau < -30, dt); const voam = drones.poe(tau, dt, cam, passa, pulou, festa ? api.forca : 0), risco = faisca.poe(t);
      aceso = noAr > 0 || voam || risco || (festa && tau > 0); brilho.visible = aceso; U.uFesta.value.set(tau > 0 ? balsas[1].x * .5 + centro.x * .5 : centro.x, 150, centro.z * .6 + balsas[1].z * .4, 1);
      if (risco && !noAr && !voam) U.uFesta.value.set(passa.x, passa.y, passa.z, 1);
      // as quatro explosões mais fortes acendem morro, prédio, areia, gente e asa; as oito mais fortes, a fumaça
      const LP = fumaca.luzes.uLuzP.value, LC = fumaca.luzes.uLuzC.value; for (let i = 0; i < 8; i++) { const s = festa ? fogos.fortes[i] : null, v = i < 4 ? U.uFogo.value[i] : LP[i]; if (!v) break; if (!s?.e) { v.w = 0; if (LP[i]) LP[i].w = 0; continue; } const e = s.e, y = e.doChao ? 14 : e.y - Math.min(40, s.t * (e.tipo === 'chorao' ? 7 : 3)); v.set(e.x, y, e.z, s.f * FORCA); c1.fromArray(e.cor); c2.fromArray(e.cor2); mede(c1); mede(c2); c1.lerp(c2, Math.min(.35, s.t * .15)).lerp(branco, .22 + .55 * Math.exp(-s.t * 9)); if (i < 4) U.uFogoCor.value[i].copy(c1); if (LP[i]) { LP[i].copy(v); LC[i].copy(c1); } }
      poeRastro(); if (dt) barcas.balanca(t);
      if (antes !== null && tau > antes && tau - antes < .6) for (const e of fogos.eventos) { if (e.t > antes && e.t <= tau) for (const f of ouvem) f({ x: e.x, y: e.y, z: e.z }, e.R, e.tipo); if (e.sobe && e.t - e.sobe > antes && e.t - e.sobe <= tau) for (const f of sobem) f({ x: e.de[0], y: e.de[1], z: e.de[2] }, e.sobe, 'subida'); }
      antes = tau;
    },
  };
  return api;
}
