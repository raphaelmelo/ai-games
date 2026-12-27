// jogo.js: liga tudo num voo só. Título contra o sol, giro que revela a Enseada, corrida, voo que atravessa o dia, virada, pouso, cartão, e de novo.
// Aqui não mora física, desenho nem regra: este arquivo só diz quem fala com quem, e em que ordem.
//
//   const jogo = criaJogo(ctx);             // ctx do motor (principal.js). Devolve { grupo, atualiza, laco, ... }
//   jogo.laco({ desenha, st, ctx });        // assume o laço de quadros
// Para testes (ferramentas/joga.mjs), em window.partiu.jogo:
//   jogo.manual(true);                      // para o laço de verdade: quem manda no tempo é o teste
//   jogo.passo(1 / 60, comandos);           // um passo sem desenhar; sem comandos, lê teclado, dedo e controle
//   jogo.pinta();                           // desenha o instante atual
//
// Estados: titulo > revelacao > corrida > voo > pouso > cartao. Por cima deles: pausa e foto.
import * as V from './voo.js';
import { criaAsa } from './asa.js';
import { criaCamera } from './camera.js';
import { criaComandos } from './comandos.js';
import { criaRegras } from './regras.js';
import { criaInterface } from './interface.js';
import { criaSom } from './som.js';
import { criaCorpo } from './corpo.js';
import { criaAlvo } from './jogo_alvo.js';
import { gradeDeCopas, obstaculos } from './jogo_copa.js';

const GRAU = Math.PI / 180, NADA = Object.freeze({ vira: 0, freia: 0, acelera: 0, manobra: false }), CORRE = Object.freeze({ ...NADA, acelera: 1 }), SOLTA = Object.freeze({ ...NADA, freia: .25 });
const limita = (x, a, b) => (x < a ? a : x > b ? b : x), suave = (a, b, x) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const guarda = (onde, k, v) => { try { v === null ? onde().removeItem(k) : onde().setItem(k, JSON.stringify(v)); } catch { /* navegador sem memória: tudo segue igual */ } };
const lembra = (onde, k) => { try { return JSON.parse(onde().getItem(k)); } catch { return null; } };
const sempre = () => localStorage, agoraMesmo = () => sessionStorage;

/** A tela nasce antes do motor, para ter o que mostrar enquanto o resto chega. */
let folha = null;
export const abreTela = (op) => { folha = criaInterface(document.body, op); folha.em('tentar', () => location.reload()); document.getElementById('cedo')?.remove(); return folha; };
/** O motor não conseguiu nascer: rede caiu, arquivo faltou. Aviso bonito com botão de tentar, nunca tela preta. */
export const falhou = () => { folha?.erro(); };

export function criaJogo(ctx) {
  const Q = new URLSearchParams(location.search); if (ctx.foto && !Q.has('jogo')) return null;          // no modo foto a cena fica como cada um deixou
  const { K, luz, terreno, camera: lente, lugares, quadro, renderer } = ctx, dom = renderer.domElement, dia = ctx.dia, virada = ctx.virada;
  const tela = ctx.tela ?? abreTela(), comandos = criaComandos(dom), som = criaSom({ lugares }), grupo = new K.Group(); grupo.name = 'jogo';

  // ---------------------------------------------------------------- quem é quem
  let copa = () => 0; try { copa = gradeDeCopas(ctx); } catch (e) { console.error('jogo, copas:', e); }
  const bate = obstaculos(ctx, copa), predio = ctx.cidade?.obstaculo ?? null;
  const voo = V.vooNoMapa ? V.vooNoMapa({ terreno, lugares, obstaculo: bate }) : V.criaVoo({ altura: terreno.altura, margem: terreno.margem, obstaculo: bate, termicas: lugares.termicas, vento: lugares.vento, area: { x: 60, z: 60, raio: 1050 } });
  const D = lugares.decolagem ?? { x: 0, z: 0, proa: 0 }, rampa = voo.rampa ?? { x: D.x, z: D.z, proa: (D.proa ?? 0) * GRAU, modo: 'pronto' }, E = voo.estado;
  const asa = criaAsa(K, luz), cam = criaCamera(K, lente), nu = { altura: terreno.altura, obstaculo: predio }, solo = { altura: (x, z) => Math.max(terreno.altura(x, z), copa(x, z)), obstaculo: predio }; cam.asa = asa; grupo.add(asa.grupo);
  // Torre, para a regra de passar entre prédios: o que passa de 20 m e tem corpo.
  const torres = (ctx.cidade?.blocos ?? []).filter((b) => b.y1 > 20 && Math.min(b.ha, b.hb) > 3).map((b) => ({ x: b.x, z: b.z, raio: (b.ha + b.hb) / 2, altura: b.y1 }));
  const regras = criaRegras({ terreno, lugares: { ...lugares, torres }, vida: ctx.praia?.vida ?? {} });
  try { grupo.add(criaAlvo(ctx, regras.alvo).grupo); } catch (e) { console.error('jogo, alvo:', e); }
  ctx.estado = E; ctx.voo = voo; ctx.asa = asa; ctx.regras = regras; ctx.som = som;

  // ---------------------------------------------------------------- o que o jogo precisa lembrar
  const J = { estado: 'titulo', volta: null, t: 0, T0: 0, molhado: 0, espera: 0, giro: 0, flagra: [], foco: new Map(), repinta: 0, manual: Q.has('teste'), voos: 0, erros: {} };
  let st = { t: 40 }, pinta_ = () => {}, antes = 0;
  const cortina = document.createElement('div'); cortina.className = 'pl-cortina'; cortina.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity .17s ease;background:linear-gradient(#f6dfb4,#f1b98a 62%,#4e8d92)'; document.body.append(cortina);
  // Um pedaço que falha não derruba o voo: avisa uma vez e, se insistir, sai da roda.
  function segura(nome, f) { const n = J.erros[nome] || 0; if (n > 5) return; try { f(); } catch (e) { J.erros[nome] = n + 1; if (!n) console.error(`jogo, ${nome}:`, e); } }
  const T = () => dia?.T ?? J.T0, horaT = () => dia?.horaDe?.(dia.T) ?? dia?.hora, muda = (e) => { J.estado = e; J.t = 0; document.body.dataset.estado = e; };
  const voando = () => J.estado === 'voo' || J.estado === 'corrida' || J.estado === 'revelacao' || J.estado === 'pouso';
  const sol = () => { const s = luz.uniforms.uSun.value; return { x: s.x, y: s.y, z: s.z }; };

  // ---------------------------------------------------------------- mudanças de cena
  function naRampa() {
    voo.reinicia(rampa); asa.corta?.(); regras.reinicia(); tela.esqueceFotos(); dia?.poe(J.T0); voo.relogio?.(T(), virada);
    J.molhado = J.espera = J.giro = 0; J.festa = J.avisou = J.toque = false; J.flagra.length = 0; J.foco.clear(); cam.virada?.(null); cam.modo = 'atras'; cam.titulo({ sol: sol(), x: .55 }); quadro.corte();
  }
  // Da segunda vez a abertura é curta: o pano sobe com a pessoa já correndo e a câmera chega nas costas dela enquanto o pé sai do chão.
  function largaJa() { naRampa(); J.voos++; J.largada = 0; muda('revelacao'); tela.voo(); comandos.ativo = true; const L = cam.lente?.titulo; if (L) { J.dura ||= L.dura; L.dura = 1.35; } cam.revela(); dom.focus({ preventScroll: true }); }
  // Troca de cena por baixo de um pano da cor do céu: ninguém vê a mobília andando.
  function porBaixo(f, tempo = 260) { if (J.manual) { f(); return; } cortina.style.opacity = 1; setTimeout(() => { f(); requestAnimationFrame(() => requestAnimationFrame(() => { cortina.style.opacity = 0; })); }, tempo); }
  function titulo() { naRampa(); comandos.ativo = false; muda('titulo'); tela.abertura(J.T0); }
  function partiu() {
    if (J.estado !== 'titulo') return; som.inicia(); som.recomeca(); som.evento('botao'); J.voos++; J.largada = 1.05; muda('revelacao'); tela.voo(); comandos.ativo = true; cam.revela(); dom.focus({ preventScroll: true });
  }
  function deNovo() { som.inicia(); som.recomeca(); som.pausa(false); porBaixo(largaJa, 170); }
  function para() { if (!voando()) return; J.volta = J.estado; J.tVolta = J.t; J.estado = 'pausa'; document.body.dataset.estado = 'pausa'; comandos.ativo = false; som.evento('abre'); som.pausa(true); tela.pausa(); }
  function segue() { if (J.estado !== 'pausa' && J.estado !== 'foto') return; const t = J.tVolta; muda(J.volta ?? 'voo'); J.t = t; J.volta = null; comandos.ativo = true; som.pausa(false); tela.continua?.(); antes = performance.now(); dom.focus({ preventScroll: true }); }
  const VIRADA_AS = 23 + 50 / 60, partida = (t) => (t > 110 && dia?.Tde ? dia.Tde(VIRADA_AS) : t);      // quem escolhe Virada decola às 23h50: vinte segundos até a festa
  function mudaHora(t) { J.T0 = partida(t); som.inicia(); som.evento('botao'); if (J.estado === 'titulo') porBaixo(naRampa, 200); }
  function cartao() {
    muda('cartao'); comandos.ativo = false; const r = regras.resumo(); for (const m of r.momentos ?? []) m.foco = J.foco.get(m.id); tela.cartao(r);
  }

  // ---------------------------------------------------------------- foto
  function copia(max = 1600) { const k = Math.min(1, max / Math.max(dom.width, dom.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(dom.width * k)); c.height = Math.max(1, Math.round(dom.height * k)); c.getContext('2d').drawImage(dom, 0, 0, c.width, c.height); return c; }
  // A mesma cena parada, redesenhada no tamanho de postar. O campo abre o que for preciso para a asa caber de ponta a ponta no formato pedido.
  function fotografa(w, h) {
    if (!ctx.emTamanho) { pinta(0); return copia(2400); } const era = lente.fov, as = w / h, d = lente.position.distanceTo(asa.pontos.peito), precisa = 2 * Math.atan(5.35 / (d + .6) / (as * .94)) / GRAU, de = lente.aspect;
    const c = ctx.emTamanho(w, h, () => { lente.fov = as < de - .05 ? limita(precisa, era, 86) : as > de + .05 ? Math.min(era, 60) : era; lente.updateProjectionMatrix(); pinta_(0, {}); return copia(1920); }); lente.fov = era; lente.updateProjectionMatrix(); pinta(0); return c;
  }
  function foto() {
    if (!voando()) return; J.volta = J.estado; J.tVolta = J.t; J.estado = 'foto'; document.body.dataset.estado = 'foto'; comandos.ativo = false; som.evento('foto'); som.pausa(true);
    tela.foto({ retrato: () => fotografa(1080, 1920), paisagem: () => fotografa(1920, 1080), lugar: regras.lugar(E.pos.x, E.pos.z) });
  }

  // ---------------------------------------------------------------- botões, teclas
  const somLiga = () => { const m = som.mudo(); tela.som(!m); guarda(sempre, 'partiu.mudo', m); if (voando()) tela.diz(m ? 'som desligado' : 'som ligado'); };
  const outraCamera = () => { if (J.estado !== 'voo') return; const m = cam.troca(); tela.diz({ atras: 'de longe', perto: 'de perto', dentro: 'de dentro' }[m] ?? m); };
  const cheia = () => { const d = document, r = d.documentElement; try { (d.fullscreenElement ? d.exitFullscreen() : r.requestFullscreen({ navigationUI: 'hide' }))?.catch?.(() => {}); } catch { /* sem tela cheia aqui */ } };
  const liga = { voar: partiu, recomeca: deNovo, continua: segue, fechaFoto: segue, hora: mudaHora, som: somLiga, camera: outraCamera, foto, pausa: para, telaCheia: cheia };
  for (const [n, f] of Object.entries(liga)) tela.em(n, f);
  comandos.em('pausa', () => (voando() ? para() : tela.volta())); comandos.em('foto', foto); comandos.em('som', somLiga); comandos.em('camera', outraCamera);
  comandos.em('baixo', () => tela.anda(1)); comandos.em('cima', () => tela.anda(-1)); comandos.em('confirma', () => tela.confirma()); comandos.em('volta', () => tela.volta());
  addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) cheia(); });
  addEventListener('resize', () => { J.repinta = 3; }); dom.addEventListener('pointerdown', () => { J.toque = true; });
  document.addEventListener('visibilitychange', () => { antes = performance.now(); if (document.hidden) para(); else J.repinta = 3; });
  if (lembra(sempre, 'partiu.mudo')) { som.mudo(true); tela.som(false); }

  // Voar com o corpo: corpo.js conversa pelos eventos que a tela já tem (hora, voar, continua) e só liga a câmera quando a pessoa pede.
  try { ctx.corpo = criaCorpo({ tela, comandos }); } catch (e) { console.error('jogo, corpo:', e); }

  // A placa de vídeo pode soltar a página (celular que dormiu, driver que caiu). O voo fica guardado, a página recarrega e a pessoa volta para o mesmo ponto do céu.
  function perdeu() {
    if (J.perdeu) return; J.perdeu = true; renderer.setAnimationLoop(null); comandos.ativo = false; som.pausa(true); const agora = Date.now(), quedas = (lembra(agoraMesmo, 'partiu.quedas') ?? []).filter((t) => agora - t < 240000); quedas.push(agora); guarda(agoraMesmo, 'partiu.quedas', quedas);
    if (E.modo === 'voando' && J.estado !== 'titulo' && J.estado !== 'cartao') guarda(agoraMesmo, 'partiu.volta', { x: E.pos.x, y: E.pos.y, z: E.pos.z, proa: E.proa, v: E.v, T: T(), T0: J.T0, quando: agora });
    if (quedas.length > 1 && luz.nivel > 0) guarda(sempre, 'partiu.qualidade', { nivel: luz.nivel - 1, degrau: 1 });          // caiu de novo em seguida: volta mais leve
    tela.erro({ titulo: 'A imagem caiu', texto: 'A placa de vídeo soltou o jogo. O seu voo está guardado.', acao: 'Voltar ao voo' }); if (quedas.length < 3) setTimeout(() => location.reload(), 1600);
  }
  dom.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdeu(); });
  function retoma() {
    const v = lembra(agoraMesmo, 'partiu.volta'); guarda(agoraMesmo, 'partiu.volta', null); if (!v || !(Date.now() - v.quando < 180000) || ![v.x, v.y, v.z, v.proa, v.v, v.T].every(Number.isFinite)) return false;
    J.T0 = v.T0 ?? 0; naRampa(); cam.titulo && cam.revela?.(1); voo.reinicia({ x: v.x, z: v.z, y: v.y, proa: v.proa, modo: 'voando', velocidade: v.v }); dia?.poe(v.T); asa.corta?.(); tela.voo({ rampa: '' }); muda('voo'); passo(1 / 60); cam.corte(); passo(1 / 60); para(); return true;
  }

  // ---------------------------------------------------------------- a virada: câmera e som
  virada?.aoExplodir?.((p, R, tipo) => {
    const dx = p.x - lente.position.x, dy = p.y - lente.position.y, dz = p.z - lente.position.z, d = Math.hypot(dx, dy, dz); lente.getWorldDirection(frente);
    som.evento('fogo', { distancia: d, atraso: d / 343, tamanho: R, qual: tipo, lado: limita((-dx * frente.z + dz * frente.x) / Math.max(d, 1), -1, 1) });
    if (R > 60) cam.estouro?.(.12 * suave(420, 80, d));
  });
  virada?.aoSubir?.((p) => { som.evento('subida', { distancia: Math.hypot(p.x - lente.position.x, p.y - lente.position.y, p.z - lente.position.z) }); });

  // ---------------------------------------------------------------- um passo: tudo, menos desenhar
  const frente = new K.Vector3(), ponto = new K.Vector3(), naT = { x: 0, y: 0 }, alvoT = { x: 0, y: 0, distancia: 0 }, X = {}, W = () => dom.clientWidth || innerWidth, H = () => dom.clientHeight || innerHeight;
  // Onde um ponto do mundo cai na tela, em pixels de CSS; com f, em fração. Atrás da câmera devolve null.
  function naTela(p, f) { ponto.copy(p).project(lente); if (ponto.z > 1) return null; const x = ponto.x * .5 + .5, y = .5 - ponto.y * .5; if (f) return { x, y }; naT.x = x * W(); naT.y = y * H(); return naT; }
  function acontece(e) {
    regras.evento(e.tipo, e); som.evento(e.tipo, e);
    if (e.tipo === 'decolou') { if (J.estado !== 'voo') muda('voo'); comandos.treme(.5, 60); }
    else if (e.tipo === 'pousou') { if (J.estado === 'voo') { muda('pouso'); J.festa = T() > 150 && T() < 256; J.espera = J.festa ? 1e9 : 2.6; if (J.festa) tela.linha(T() < 185 ? 'Falta pouco. Veja a virada da areia.' : 'A festa é na areia também.', 5); } }
    else if (e.tipo === 'agua') J.molhado = 1.9;
    if (/^(toque|quique|pousou|agua)/.test(e.tipo)) comandos.treme(e.forca || .5);
  }
  function passo(dt, manda) {
    const lido = comandos.le(dt); if (J.estado === 'pausa' || J.estado === 'foto') return E;
    st.t += dt; J.t += dt; let c = manda ?? lido;
    if (J.estado === 'titulo' || J.estado === 'cartao') c = NADA; else if (J.estado === 'revelacao') c = J.t > J.largada ? CORRE : NADA; else if (J.estado === 'pouso') c = SOLTA;
    voo.relogio?.(T(), virada); voo.passo(dt, c); if (J.estado === 'revelacao' && E.modo === 'correndo') muda('corrida');
    if (voo.eventos.length) for (const e of voo.eventos.splice(0)) acontece(e);
    if (J.estado === 'voo' || (J.festa && (J.estado === 'pouso' || J.estado === 'cartao') && T() < 268)) dia?.anda(dt);      // quem pousou perto da meia-noite vê a virada da areia, e os fogos seguem atrás do cartão
    if (J.molhado > 0 && (J.molhado -= dt) <= 0 && E.modo === 'agua') voo.resgata();
    segura('asa', () => { X.vista = cam.modo === 'dentro' ? 'dentro' : 'fora'; asa.atualiza(dt, E, X); });
    segura('câmera', () => { cam.relogio?.(T(), virada); cam.atualiza(dt, E, J.estado === 'voo' ? solo : nu); if (J.dura && cam.abrindo >= 1) { cam.lente.titulo.dura = J.dura; J.dura = 0; } if (J.estado === 'cartao' || (J.estado === 'pouso' && !J.festa)) passeia(dt); });
    segura('efeitos', () => asa.efeitos?.(dt, E, ctx, { manobra: J.estado === 'voo' && c.manobra }));
    const sT = T(), hora = horaT();               // o mesmo T que a luz usa: dia.hora só anda quando a cena é desenhada
    if (J.estado !== 'titulo' && J.estado !== 'cartao') for (const n of regras.atualiza(dt, E, { T: sT, hora, sol: solXYZ(), fogo: virada?.forca ?? null, contagem: virada?.contagem ?? null })) {
      if (n.tipo === 'momento') { J.flagra.push(n); J.foco.set(n.id, naTela(asa.pontos.velame, {}) ?? { x: .5, y: .45 }); continue; }
      tela.novidade(n); if (n.tipo !== 'decolou') som.evento(n.tipo, n);
    }
    segura('tela', () => {
      const vivo = J.estado !== 'titulo' && J.estado !== 'cartao', a = vivo ? naTela(asa.pontos.velame) : null, guia = vivo ? regras.guia(E) : null, mostra = guia && J.estado === 'voo' && Math.abs(guia.angulo) < 1.1 && guia.distancia < 460 && guia.distancia > 14 && E.pos.y < 95 && (regras.tempo > 20) && !(sT > 170 && sT < 262);
      let alvo; if (mostra) { ponto.set(regras.alvo.x, regras.alvo.y + 2, regras.alvo.z).project(lente); if (ponto.z < 1 && Math.abs(ponto.x) < .96 && Math.abs(ponto.y) < .94) { alvoT.x = (ponto.x * .5 + .5) * W(); alvoT.y = (.5 - ponto.y * .5) * H(); alvoT.distancia = guia.distancia; alvo = alvoT; } }
      tela.atualiza(dt, vivo ? E : null, { T: sT, hora, vibe: regras.vibe, nivel: regras.nivel, usou: comandos.usou, fonte: comandos.fonte, asa: a ?? undefined, alvo, guia, contagem: undefined, dentro: cam.modo === 'dentro', corpo: comandos.corpo });
    });
    segura('som', () => som.atualiza(dt, E, { margem: terreno.margem(E.pos.x, E.pos.z), T: sT, hora, mata: terreno.mascara('mata', E.pos.x, E.pos.z), dentro: cam.modo === 'dentro', virada, estado: J.estado }));
    if (J.estado === 'pouso') { if (J.festa && J.t > 5 && !J.avisou) { J.avisou = true; tela.linha(comandos.fonte === 'toque' ? 'Toque para abrir o cartão' : 'Espaço abre o cartão', 4); } if (J.festa && ((J.t > 1.6 && (lido.manobra || J.toque)) || T() > 263)) J.espera = 0; if ((J.espera -= dt) <= 0) cartao(); } J.toque = false;
    return E;
  }
  const s3 = [0, 0, 0], solXYZ = () => { const s = dia?.dirSol ?? luz.uniforms.uSun.value; s3[0] = s.x; s3[1] = s.y; s3[2] = s.z; return s3; };
  // Depois do pouso a câmera dá a volta devagar em torno de quem pousou.
  const eixo = new K.Vector3(0, 1, 0), gira = new K.Quaternion();
  function passeia(dt) {
    J.giro += dt * .10 * suave(0, 3, J.giro * 10 + J.t); const p = lente.position, x = p.x - E.pos.x, z = p.z - E.pos.z, s = Math.sin(J.giro), k = Math.cos(J.giro); p.x = E.pos.x + x * k + z * s; p.z = E.pos.z - x * s + z * k; p.y = Math.max(p.y, Math.max(0, terreno.altura(p.x, p.z)) + 1.1);
    lente.quaternion.premultiply(gira.setFromAxisAngle(eixo, J.giro)); lente.updateMatrixWorld();
  }

  // ---------------------------------------------------------------- desenhar e o laço
  const extra = { fuga: 0 };
  function pinta(dt = 0) {
    extra.fuga = luz.nivel > 1 && J.estado === 'voo' ? .05 * suave(19, 38, E.v) * (.35 + .65 * (E.rasante || 0)) : 0; pinta_(dt, extra);
    if (J.flagra.length) for (const n of J.flagra.splice(0)) segura('flagrante', () => tela.guarda(n.id, copia(), n.troca));
  }
  function laco(o) {
    pinta_ = o.desenha; st = o.st; if (!retoma()) { titulo(); passo(1 / 60); } pinta(0); o.mostra?.(); tela.carrega(1); antes = performance.now();
    renderer.setAnimationLoop((agora) => {
      if (J.manual) return; const dt = limita((agora - antes) / 1000, 0, .1); antes = agora;
      if (J.estado === 'pausa' || J.estado === 'foto') { comandos.le(dt); if (J.repinta > 0) { J.repinta--; pinta(0); } return; }
      passo(dt); pinta(dt);
    });
  }

  const jogo = {
    grupo, atualiza() {}, laco, copa, passo, pinta, voo, asa, cam, regras, comandos, som, tela, J, E, get estado() { return J.estado; }, get T() { return T(); },
    manual(sim = true) { J.manual = !!sim; antes = performance.now(); return jogo; },
    partiu, deNovo, titulo, para, segue, mudaHora, cartao, foto, copia, perdeu,
  };
  return jogo;
}
export default criaJogo;
