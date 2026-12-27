// Arranque, laco e modo foto do Partiu Litoral.
import * as K from 'three';
import { criaLuz } from './motor/luz.js';
import { criaCeu } from './motor/ceu.js';
import { carregaTerreno } from './motor/relevo.js';
import { criaChao } from './motor/chao.js';
import { criaMar } from './motor/mar.js';
import { criaSombra } from './motor/sombra.js';
import { criaPasse, criaQuadro } from './motor/quadro.js';
import { folhaDeRuido, folhaDeEspuma } from './motor/ruido.js';
import { criaBorrifo } from './motor/borrifo.js';
import { criaQualidade, nivelInicial, relogioDaPlaca } from './motor/qualidade.js';
import { aquece as aqueceTudo } from './motor/aquece.js';
import { criaDia } from './dia.js'; // o relogio do voo: hora dourada, por do sol, noite
import * as cenario from 'cenario'; // mata, cidade, praia, voo, asa, camera: entra o que existir (ferramentas/monta.mjs)

const Q = new URLSearchParams(location.search), num = (k, d) => (Q.has(k) ? +Q.get(k) : d), D = 'dados/';
async function parte() {
  const tela = document.getElementById('tela'), foto = Q.has('foto'), toque = matchMedia('(hover:none) and (pointer:coarse)').matches;
  // A folha (interface.js, aberta por jogo.js) nasce primeiro: e ela que mostra o que ja chegou. No modo foto nao existe.
  const folha = foto ? null : cenario.abre?.() ?? null, tempos = {}; let marca = performance.now(), renderer;
  const passou = (nome, quanto, texto) => { const a = performance.now(); tempos[nome] = Math.round(a - marca); marca = a; performance.mark?.('etapa:' + nome); if (!folha) return null; folha.carrega(quanto, texto); return new Promise(ok => setTimeout(ok)); }; // devolve a vez para a tela poder pintar
  const mostra = () => { document.body.classList.add('pronto'); document.getElementById('cedo')?.remove(); }; if (foto) { tela.style.transition = 'none'; mostra(); } // a tela so aparece com o primeiro quadro pronto
  folha?.carrega(.04, 'Estendendo o pano');
  try { renderer = new K.WebGLRenderer({ canvas: tela, antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); } catch (e) { folha?.naoConsegue(); throw Object.assign(e, { avisado: true }); }
  renderer.autoClear = false; renderer.outputColorSpace = K.LinearSRGBColorSpace; renderer.info.autoReset = false; renderer.debug.checkShaderErrors = foto || Q.has('erros');
  const mundo = await (await fetch(D + 'mundo.json')).json(), lugares = await fetch(D + 'lugares.json').then(r => (r.ok ? r.json() : {}), () => ({}));
  const luz = criaLuz(K, { nivel: nivelInicial(renderer.getContext(), { pedido: num('nivel', null), toque, foto, renderer }) }), { passe } = criaPasse(K, renderer), U = luz.uniforms;
  const umaVez = (alvo, fs, u = {}) => { const p = passe(u, 'precision highp float; precision highp int;' + fs); p(alvo); p.material.dispose(); };
  U.uRuido.value = folhaDeRuido(K, umaVez); U.uRuido.value.anisotropy = 4; U.uEspuma.value = folhaDeEspuma(K, umaVez); await passou('arranque', .12);
  const ceu = criaCeu(K, luz), sol = new K.Vector3(...mundo.sol); ceu.sol(sol); ceu.vento(5.2, 1.6);
  const terreno = await carregaTerreno(K, renderer, luz, mundo, D), cena = new K.Scene(); cena.matrixWorldAutoUpdate = true; await passou('terreno', .38, 'Conferindo as linhas');
  const cel = mundo.area.cel * (luz.nivel < 1 ? 2 : 1), alc = (c, m) => Math.ceil(Math.log2(m / (128 * c))) + 1;
  const chao = criaChao(K, luz, terreno, { cel, niveis: alc(cel, mundo.longe.raio) }), mar = criaMar(K, renderer, luz, terreno, passe, { cel: Math.max(1, cel / 1), niveis: alc(Math.max(1, cel), mundo.longe.marRaio) });
  const sombra = criaSombra(K, luz, terreno, passe, renderer), quadro = criaQuadro(K, renderer, luz, passe);
  luz.superficie = (malha, material) => sombra.registra(malha, material); luz.refazSombra = () => sombra.recalcula(); luz.materialAltura = sombra.materialAltura;
  cena.add(chao.malha, mar.malha, ceu.malha); const borrifo = criaBorrifo(K, luz, terreno, quadro);
  const camera = new K.PerspectiveCamera(60, 1, .4, 90000), ctx = { K, luz, terreno, cena, camera, renderer, mundo, lugares, quadro, foto, base: D, passe, ceu, sombra, borrifo, tela: folha }; await passou('motor', .42); ctx.dia = await criaDia(ctx); await passou('dia', .5);
  // Modulo que falha ao nascer fica de fora e o resto segue; modulo que falha no quadro (la embaixo) sai da roda depois de cinco avisos.
  // A mata trabalha quase toda num Worker: comeca ja e termina enquanto o resto nasce aqui. O jogo e o ultimo, porque precisa de todos.
  const partes = [], ate = { cidade: .62, praia: .74, virada: .77, mata: .84, jogo: .86 }, vez = Object.keys(ate), nasce = async (nome, cria) => { try { return await cria(ctx); } catch (e) { console.error(`modulo ${nome}:`, e); return null; } }, P = cenario.partes, mata = P.mata && nasce('mata', P.mata);
  for (const nome of Object.keys(P).sort((a, b) => vez.indexOf(a) - vez.indexOf(b))) { const p = await (nome === 'mata' ? mata : nasce(nome, P[nome])); if (p) { if (p.grupo) cena.add(p.grupo); p.nome ??= nome; partes.push(p); ctx[nome] = p; } await passou(nome, ate[nome] ?? .86, nome === 'praia' ? 'Esperando o vento' : undefined); }
  const falhou = (p, e) => { if (!(p.falhas = (p.falhas ?? 0) + 1) || p.falhas === 1) console.error(`modulo ${p.nome}, no quadro:`, e); };
  await ctx.dia.pronto(); if (Q.has('hora')) ctx.dia.poeHora(+Q.get('hora'));
  let W = 0, H = 0; const ajusta = () => { const r = Math.min(devicePixelRatio, toque ? 1.5 : 2, Math.sqrt([1e6, 1.7e6, 3.2e6, 4.2e6][luz.nivel] / (innerWidth * innerHeight))); renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); W = tela.width; H = tela.height; camera.aspect = W / H; camera.updateProjectionMatrix(); const q = qual.atual; quadro.tamanho(W, H, q.escala, q.amostras); };
  const placa = foto ? null : relogioDaPlaca(renderer.getContext()), qual = ctx.qualidade = criaQualidade({ nivel: luz.nivel, foto, relogio: placa, aplica: q => quadro.tamanho(W, H, q.escala, q.amostras) }); /* so o alvo muda de tamanho; a tela fica */ addEventListener('resize', ajusta); ajusta();
  const st = { t: 0, js: 0 };
  function desenha(dt, extra) {
    const t0 = performance.now(); qual.passa(t0, st.js); placa?.comeca(); if (quadro.raios) quadro.raios.ligado = qual.aperto < 1; camera.updateMatrixWorld(); U.uOlho.value.copy(camera.position); U.uTime.value = st.t; renderer.info.reset();
    st.chao = chao.atualiza(camera, Math.max(0, terreno.altura(camera.position.x, camera.position.z))); ctx.dia.atualiza(dt, ctx, st.t); for (const p of partes) if (p.atualiza && !(p.falhas > 5)) { const t1 = performance.now(); try { p.atualiza(dt, ctx, st.t); } catch (e) { falhou(p, e); } p.ms = performance.now() - t1; } borrifo.atualiza(st.t); st.mar = mar.atualiza(camera, quadro.altura); quadro.desenha(cena, camera, dt, extra); placa?.termina(); st.js = performance.now() - t0;
  }
  // Foto de postar: um quadro em outro tamanho e tudo volta como estava (quem chama redesenha depois).
  ctx.emTamanho = (w, h, faz) => { renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); quadro.tamanho(w, h, 1, 4); try { return faz(); } finally { ajusta(); } };
  // Compila todos os shaders e sobe toda malha e textura agora, com a tela de carregar na frente (motor/aquece.js): no meio do voo isso seria engasgo. No fim, a placa mostra quanto aguenta e a escala ja sai certa.
  async function aquece() {
    const D = lugares.decolagem ?? ini, A = lugares.alvo_pouso ?? ini, P = lugares.lugares?.peninsula ?? ini, meio = (a, b) => (a + b) / 2, T = ctx.dia.T, chaoEm = (x, z) => Math.max(0, terreno.altura(x, z));
    const vistas = [{ x: D.x, y: (D.altura ?? 100) + 6, z: D.z, proa: D.proa ?? 0, arfa: -10, fov: 64 }, { x: meio(D.x, A.x), y: 60, z: meio(D.z, A.z), proa: 150, arfa: -20 }, { x: A.x - 60, y: 5, z: A.z, proa: 0, arfa: 0 }, { x: A.x, y: chaoEm(A.x, A.z) + 3, z: A.z, proa: 170, arfa: -5 }, { x: A.x + 60, y: 40, z: A.z - 80, proa: 60, arfa: -15 }, { x: meio(P.x, A.x), y: 50, z: P.z, proa: -90, arfa: -8 }, { x: meio(P.x, A.x), y: 320, z: meio(P.z, D.z), proa: 90, arfa: -35 }];
    try { ctx.aquecimento = await aqueceTudo({ K, renderer, cena, camera, quadro, desenha: () => desenha(0), vistas, noite: { vai: () => ctx.dia.poe(187.4), volta: () => ctx.dia.poe(T) }, avisa: k => folha?.carrega(.86 + .1 * k) }); } catch (e) { console.error('aquecimento:', e); quadro.selo(false); ctx.dia.poe(T); }
    ajusta(); poe(vistas[0]); qual.largada(() => { desenha(0); return st.js; }, renderer.getContext()); await passou('aquece', .97);
  }
  const poe = c => { camera.position.set(c.x, c.y, c.z); camera.rotation.set((c.arfa ?? 0) * Math.PI / 180, -(c.proa ?? 0) * Math.PI / 180, (c.rola ?? 0) * Math.PI / 180, 'YXZ'); if (c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); } if (c.t !== undefined) st.t = c.t; if (c.solo) camera.position.y = terreno.altura(c.x, c.z) + c.solo; };
  const api = { K, luz, terreno, cena, camera, quadro, partes: ctx, renderer, mundo, lugares, sombra, st, desenha, chao, mar, tempos, jogo: ctx.jogo,
    async foto(c) { poe(c); if (c.hora !== undefined) ctx.dia.poeHora(c.hora); if (c.solAlt !== undefined) ctx.dia.poeSol(c.solAlt); quadro.corte(); desenha(0, c.quadro); const g = renderer.getContext(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); const i = renderer.info.render; return { chamadas: i.calls, triangulos: i.triangles, js: +st.js.toFixed(2), ladChao: st.chao, ladMar: st.mar }; } };
  const ini = { x: num('x', lugares.decolagem?.x ?? mundo.vista?.x ?? 0), y: num('y', lugares.decolagem ? lugares.decolagem.altura + 8 : 120), z: num('z', lugares.decolagem?.z ?? mundo.vista?.z ?? 0), proa: num('proa', 0), arfa: num('arfa', -6), fov: num('fov', 60), t: num('t', 40) };
  if (foto) { await api.foto(ini); return api; }
  poe(ini); const tec = {}; let rx = 0, ry = 0; addEventListener('keydown', e => { tec[e.code] = 1; }); addEventListener('keyup', e => { tec[e.code] = 0; }); tela.addEventListener('pointermove', e => { if (e.buttons) { rx -= e.movementX * .0032; ry -= e.movementY * .0032; } });
  const e = camera.rotation; rx = e.y; ry = e.x; let antes = performance.now(); const v = new K.Vector3();
  if (ctx.jogo?.laco) { await passou('luz', .88); if (!Q.has('frio')) await aquece(); await ctx.jogo.laco({ desenha, st, ctx, mostra }); return api; }
  mostra();
  renderer.setAnimationLoop(agora => { const dt = Math.min(.1, (agora - antes) / 1000); antes = agora; st.t += dt; camera.rotation.set(ry = Math.max(-1.55, Math.min(1.55, ry)), rx, 0, 'YXZ'); v.set((tec.KeyD ?? 0) - (tec.KeyA ?? 0), (tec.KeyE ?? 0) - (tec.KeyQ ?? 0), (tec.KeyS ?? 0) - (tec.KeyW ?? 0)).applyQuaternion(camera.quaternion).multiplyScalar(dt * (tec.ShiftLeft ? 160 : 40)); camera.position.add(v); camera.position.y = Math.max(camera.position.y, Math.max(0, terreno.altura(camera.position.x, camera.position.z)) + 1.6); desenha(dt); });
  return api;
}
window.partiu = { pronto: parte().then(a => Object.assign(window.partiu, a), e => { console.error(e); document.body.dataset.erro = String(e?.stack ?? e); if (!e?.avisado) cenario.falhou?.(e); throw e; }) };
