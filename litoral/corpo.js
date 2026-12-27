// corpo.js: voar com o corpo. A câmera vê a pessoa, o aparelho entende a pose e os braços viram batoque.
//
//   const corpo = criaCorpo({ tela, comandos });   // leve: não baixa nem liga nada até a pessoa pedir
//   corpo.para();                                  // desliga a câmera
//
// O resto é sozinho: comandos.le(dt) puxa a leitura, e a conversa com o jogo passa pelos eventos que a tela já tem (hora, voar, continua).
// O vídeo nunca sai do aparelho: a leitura roda aqui, com o MediaPipe (Google, Apache 2.0) servido da nossa pasta corpo/.
//
// Os gestos, com as mãos no alto como quem segura os batoques:
//   baixar a mão esquerda vira para a esquerda, a direita para a direita, as duas freiam
//   inclinar o corpo para a frente mergulha; jogar os dois braços para baixo com força (e segurar) faz a manobra
// criaGestos() é só conta: sem câmera, sem tela, sem relógio. litoral/teste_corpo.mjs prova com poses de mentira.

const limita = (x, a, b) => (x < a ? a : x > b ? b : x), mistura = (a, b, t) => a + (b - a) * t;
const suave = (a, b, x) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const meio = (v) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const COR = { petroleo: '#0b3d47', areia: '#fff6e2', sol: '#ffc22e', laranja: '#f07a1e' };

// Os 33 pontos da pose, os que interessam. Esquerda é a esquerda da PESSOA (na imagem da câmera ela aparece à direita).
const N = 5, ORELHA_E = 7, ORELHA_D = 8, OMBRO_E = 11, OMBRO_D = 12, COTOVELO_E = 13, COTOVELO_D = 14, PUNHO_E = 15, PUNHO_D = 16, DEDO_E = 19, DEDO_D = 20, QUADRIL_E = 23, QUADRIL_D = 24;

// Tudo o que muda a sensação. Distâncias em larguras de ombro, ângulos em radianos, tempos em segundos.
export const GESTO = {
  calibra: 2, acima: .12,                      // mãos pelo menos isto acima dos ombros para começar a contar
  morto: .11, curso: [.72, 1.25],               // folga em volta do neutro e quanto a mão desce até o comando cheio
  peso: .9,                                    // quanto o corpo pendendo para o lado ajuda a curva
  frente: [.16, .54], perto: [.12, .34],        // inclinação que começa a mergulhar e a que mergulha tudo: pelo tronco no espaço e pelo ombro que cresce e desce na imagem
  tranco: 4.0, queda: .85, fundo: -.32, janela: .36, // manobra: velocidade das mãos, quanto elas caem, até onde chegam (abaixo do ombro) e em quanto tempo
  segura: 2.3, seguraMax: 5,                    // a manobra fica acesa pelo menos isto; com os braços embaixo, até o máximo
  corte: 1.7, veloz: 1.15, adianta: .045,       // alisa quando parado, solta quando mexe, e olha um tico à frente
  some: .45, volta: .3,                        // sem pessoa por isto, devolve o comando; com pessoa por isto, retoma
};

// Filtro de um euro: parado, segura o tremor; em movimento, solta na hora. (Casiez, Roussel e Vogel, 2012)
function macio(corte, veloz) {
  let x, d = 0; const k = (dt, f) => dt / (dt + 1 / (2 * Math.PI * f));
  return { poe(v, dt) { if (x === undefined || !(dt > 0)) { x = v; d = 0; return x; } d += ((v - x) / dt - d) * k(dt, 1.4); x += (v - x) * k(dt, corte + veloz * Math.abs(d)); return x; }, get v() { return x; }, get d() { return d; }, zera() { x = undefined; d = 0; } };
}

export function criaGestos(ajuste = {}) {
  const A = { ...GESTO, ...ajuste }, comando = { vira: 0, freia: 0, acelera: 0, manobra: false }, alvo = { vira: 0, freia: 0, acelera: 0 };
  const F = { e: macio(A.corte, A.veloz), d: macio(A.corte, A.veloz), f: macio(1.1, .9), l: macio(1.1, .8), y: macio(1.1, .9), r: macio(1.1, .9), u: macio(.5, .2) }, passado = [];
  let estado = 'calibrando', calibragem = 0, amostras = [], neutro = null, presenca = 0, aviso = null, semVer = 9, cego = 0, vendo = 0, semMao = 0, t = 0, tv = 0, lance = -9, solta = false, calmo = 0, avisoT = 0, novoAviso = null, puxa = { e: 0, d: 0 }, tomou = 0;

  // Uma leitura. pose: 33 pontos x (x, y, z, visibilidade, presença), de 0 a 1 na imagem. mundo: 33 x (x, y, z) em metros, com o quadril no zero.
  function mede(pose, mundo, aspecto) {
    const X = (i) => pose[i * N] * aspecto, Y = (i) => pose[i * N + 1], V = (i) => Math.min(pose[i * N + 3], pose[i * N + 4] ?? 1);
    const larg = Math.hypot(X(OMBRO_E) - X(OMBRO_D), Y(OMBRO_E) - Y(OMBRO_D)), sx = (X(OMBRO_E) + X(OMBRO_D)) / 2, sy = (Y(OMBRO_E) + Y(OMBRO_D)) / 2, tronco = Math.hypot(sx - (X(QUADRIL_E) + X(QUADRIL_D)) / 2, sy - (Y(QUADRIL_E) + Y(QUADRIL_D)) / 2);
    // De lado o ombro encolhe: o tronco segura a régua. Sentado e sem quadril à vista, vale só o ombro.
    const quadril = Math.min(V(QUADRIL_E), V(QUADRIL_D)), u = Math.max(larg, quadril > .5 ? tronco * .52 : 0, 1e-3), mao = (p, d) => Y(p) * .7 + Y(d) * .3;
    const m = { u, ombros: Math.min(V(OMBRO_E), V(OMBRO_D)), ve: V(PUNHO_E), vd: V(PUNHO_D), he: (Y(OMBRO_E) - mao(PUNHO_E, DEDO_E)) / u, hd: (Y(OMBRO_D) - mao(PUNHO_D, DEDO_D)) / u,
      lado: (Y(OMBRO_E) - Y(OMBRO_D)) / Math.max(larg, .5 * u), sy, larg, topo: Math.min(Y(PUNHO_E), Y(PUNHO_D)), borda: Math.min(X(PUNHO_E), X(PUNHO_D), aspecto - X(PUNHO_E), aspecto - X(PUNHO_D)), frente: null };
    if (mundo) { const my = (mundo[OMBRO_E * 3 + 1] + mundo[OMBRO_D * 3 + 1]) / 2, mz = (mundo[OMBRO_E * 3 + 2] + mundo[OMBRO_D * 3 + 2]) / 2; if (my < -.05) m.frente = Math.atan2(-mz, -my); }
    return m;
  }
  const pede = (v) => { if (v !== novoAviso) { novoAviso = v; avisoT = 0; } };            // o aviso só aparece se durar: piscada de leitura não vira bronca

  function ve(pose, mundo, aspecto = 4 / 3, dt = .033, luz = null) {
    dt = limita(dt, .005, .25); tv += dt; const m = pose && mede(pose, mundo, aspecto), viu = !!m && m.ombros > .4;
    if (!viu) { cego += dt; if (cego < .3) return; vendo = 0; pede(luz !== null && luz < 26 ? 'pouca_luz' : 'sem_pessoa'); if (estado === 'calibrando') { calibragem = Math.max(0, calibragem - dt * .8); if (!calibragem) amostras.length = 0; } return; }   // piscada de leitura não é sumiço
    semVer = cego = 0; vendo += dt; const maos = m.ve > .28 && m.vd > .28, fora = m.topo < -.02 || m.borda < -.04; semMao = maos ? 0 : semMao + dt;
    pede(m.larg > .62 * Math.max(aspecto, 1) || m.larg > .74 * aspecto ? 'muito_perto' : !maos || fora ? 'maos_fora' : luz !== null && luz < 26 ? 'pouca_luz' : null);
    if (estado === 'calibrando') {
      const alto = maos && m.he > A.acima && m.hd > A.acima, ult = amostras.at(-1), quieto = !ult || Math.abs(m.he - ult.he) + Math.abs(m.hd - ult.hd) < .34;
      if (alto && quieto) { calibragem = Math.min(1, calibragem + dt / A.calibra); amostras.push(m); if (amostras.length > 90) amostras.shift(); } else { calibragem = Math.max(0, calibragem - dt * (alto ? .5 : 1.2)); if (amostras.length > 6) amostras.splice(0, 2); amostras.push(m); if (!calibragem) amostras.length = 0; }
      if (calibragem >= 1 && amostras.length > 5) acerta(); return;
    }
    const n = neutro, u = F.u.poe(limita(m.u, n.u * .55, n.u * 1.7), dt), k = m.u / u;                   // a régua muda devagar: girar o tronco não vira comando
    const he = maos || m.ve > .28 ? F.e.poe(m.he * k, dt) : F.e.v ?? n.he, hd = maos || m.vd > .28 ? F.d.poe(m.hd * k, dt) : F.d.v ?? n.hd, lado = F.l.poe(m.lado - n.lado, dt);
    const troncoF = F.f.poe(m.frente === null ? 0 : m.frente - n.frente, dt), cresce = F.r.poe(m.u / n.u - 1, dt), cai = F.y.poe((m.sy - n.sy) / n.u, dt);

    // Quanto cada mão desceu do neutro, de 0 a 1, olhando um tico à frente para compensar o tempo da câmera.
    const curso = (h0) => limita(h0 * .8 + .28, ...A.curso), desce = (h, v, h0) => (h0 - (h + limita(v, -7, 7) * A.adianta) - A.morto) / (curso(h0) - A.morto);
    puxa = { e: limita(desce(he, F.e.d, n.he), -.2, 1.15), d: limita(desce(hd, F.d.d, n.hd), -.2, 1.15) };
    const pe = Math.max(puxa.e, 0), pd = Math.max(puxa.d, 0), dif = pd - pe + limita(-lado * A.peso, -.45, .45) * suave(.10, .24, Math.abs(lado));
    const s = Math.sign(dif), a = Math.max(Math.abs(dif) - .07, 0) / .8; alvo.vira = s * Math.pow(limita(a, 0, 1), 1.12);
    alvo.freia = Math.pow(limita((Math.min(pe, pd) - .16) / .7, 0, 1), 1.1); if (Math.min(-F.e.d, -F.d.d) > 2.1) alvo.freia = Math.min(alvo.freia, comando.freia);   // as duas despencando: pode ser manobra, então espera um tico antes de frear
    if (alvo.freia > .3) alvo.vira *= .75;
    // Para a frente: o ângulo do tronco no espaço, e o ombro que cresce E desce na imagem (quem só dá um passo à frente cresce e sobe). Somam: um deles basta para mergulhar.
    const f1 = suave(...A.frente, troncoF), f2 = suave(...A.perto, cresce + cai) * suave(0, .07, cai) * suave(.03, .10, cresce); alvo.acelera = m.frente === null ? f2 : limita(f1 + f2 * .5, 0, 1); if (alvo.acelera > .92) alvo.acelera = 1;
    alvo.freia *= 1 - .95 * suave(.15, .6, alvo.acelera);                    // quem se inclina leva as mãos junto: isso é mergulho, não é freio

    // Manobra: as duas mãos despencam juntas. Freio de verdade desce devagar, então quem separa os dois é a velocidade.
    passado.push([tv, m.he * k, m.hd * k]); while (passado.length && tv - passado[0][0] > A.janela) passado.shift();
    if (passado.length > 2 && t - lance > 1 && despencou(1) && despencou(2)) { lance = t; solta = false; }
    const baixo = Math.min(pe, pd) > .55; if (t - lance > .3 && !baixo) solta = true;
    // O neutro acompanha o braço que cansa: mãos paradas e juntas, um pouco mais baixas, viram o novo descanso.
    const parado = Math.abs(F.e.d) + Math.abs(F.d.d) < .5 && Math.abs(puxa.e - puxa.d) < .16 && Math.max(pe, pd) < .34; calmo = parado ? calmo + dt : 0;
    if (calmo > .9) { const q = dt / 5; n.he += (limita(he, A.acima, n.he0 * 1.4) - n.he) * q; n.hd += (limita(hd, A.acima, n.hd0 * 1.4) - n.hd) * q; n.frente += limita(troncoF, -.06, .06) * q; n.sy += (m.sy - n.sy) * q; n.u += (limita(m.u, n.u * .9, n.u * 1.1) - n.u) * q; }
  }
  // Uma mão despencou: saiu de cima do ombro, caiu bastante, chegou embaixo dele e no caminho passou depressa.
  function despencou(i) {
    let alto = -9, v = 0; for (let k = 0; k < passado.length; k++) { alto = Math.max(alto, passado[k][i]); if (k) v = Math.max(v, (passado[k - 1][i] - passado[k][i]) / Math.max(passado[k][0] - passado[k - 1][0], .012)); }
    const fim = passado.at(-1)[i]; return alto > .1 && alto - fim > A.queda && fim < A.fundo && v > A.tranco;
  }
  function acerta() {
    const q = amostras.slice(-45), m = (k) => meio(q.map((a) => a[k])), fr = q.filter((a) => a.frente !== null);
    neutro = { u: m('u'), he: m('he'), hd: m('hd'), he0: m('he'), hd0: m('hd'), lado: m('lado'), sy: m('sy'), frente: fr.length ? meio(fr.map((a) => a.frente)) : 0 };
    for (const f of Object.values(F)) f.zera(); passado.length = 0; estado = 'pronto'; calibragem = 1; amostras = []; lance = -9; tomou = 0; F.u.poe(neutro.u, 0);
  }

  // Um quadro do jogo: leva o comando até o alvo sem degrau e cuida de quem sumiu.
  function passo(dt) {
    t += dt; semVer += dt; avisoT += dt; if (avisoT > (novoAviso ? .6 : .25)) aviso = novoAviso;
    if (semVer > A.some) { vendo = 0; if (semVer > .6) pede(novoAviso === 'pouca_luz' ? 'pouca_luz' : 'sem_pessoa'); }
    const ha = estado === 'pronto' && semVer < A.some && (vendo > A.volta || presenca > .5); presenca += ((ha ? 1 : 0) - presenca) * (1 - Math.exp(-dt / (ha ? .22 : .16))); if (presenca < .01 && !ha) presenca = 0;
    if (estado !== 'pronto') { comando.vira = comando.freia = comando.acelera = 0; comando.manobra = false; return comando; }
    tomou = presenca > .5 ? tomou + dt : 0; const perdida = semVer > .22 || semMao > .5, k = 1 - Math.exp(-dt / (perdida ? .3 : .026)), j = t - lance, ativa = j < A.seguraMax && (j < A.segura || !solta);
    comando.manobra = ativa && semVer < .6; const freia = perdida || (j < A.seguraMax + 1 && (ativa || !solta)) ? 0 : alvo.freia, vira = perdida ? 0 : ativa && Math.abs(alvo.vira) < .45 ? 0 : alvo.vira;
    comando.vira += (vira - comando.vira) * k; comando.freia += (freia - comando.freia) * k; comando.acelera += ((perdida || ativa ? 0 : alvo.acelera) - comando.acelera) * k;
    return comando;
  }
  function recalibra() { estado = 'calibrando'; calibragem = 0; amostras = []; presenca = 0; neutro = null; }
  return { ve, passo, recalibra, comando, get presenca() { return presenca; }, get aviso() { return aviso; }, get calibragem() { return calibragem; }, get estado() { return estado; }, get puxa() { return puxa; }, get neutro() { return neutro; }, get manobrando() { return comando.manobra; } };
}

// ------------------------------------------------------------------ a pessoa desenhada: a mesma figura do botão, viva e espelhada
export function desenhaPessoa(g, w, h, pose, aspecto, { puxa = { e: 0, d: 0 }, manobra = false, alfa = 1, moldura = null } = {}) {
  if (!pose) return; const X = (i) => (1 - pose[i * N]) * aspecto, Y = (i) => pose[i * N + 1], larg = Math.max(.02, Math.hypot(X(OMBRO_E) - X(OMBRO_D), Y(OMBRO_E) - Y(OMBRO_D)));
  const cx = (X(OMBRO_E) + X(OMBRO_D)) / 2, cy = (Y(OMBRO_E) + Y(OMBRO_D)) / 2, e = moldura ?? Math.min(w * .235 / larg, h * .9), ox = moldura ? w / 2 : w * .5, oy = moldura ? h / 2 : h * .56, p = (i) => [ox + (X(i) - (moldura ? aspecto / 2 : cx)) * e, oy + (Y(i) - (moldura ? .5 : cy)) * e];
  const oe = p(OMBRO_E), od = p(OMBRO_D), ce = p(COTOVELO_E), cd = p(COTOVELO_D), me = p(PUNHO_E), md = p(PUNHO_D), re = p(ORELHA_E), rd = p(ORELHA_D), L = larg * e, tem = Math.min(pose[QUADRIL_E * N + 3], pose[QUADRIL_D * N + 3]) > .4, qe = tem ? p(QUADRIL_E) : [mistura(oe[0], od[0], .16), oe[1] + L * 1.5], qd = tem ? p(QUADRIL_D) : [mistura(od[0], oe[0], .16), od[1] + L * 1.5];
  const cab = [(re[0] + rd[0]) / 2, (re[1] + rd[1]) / 2 - L * .04], r = Math.max(L * .27, Math.hypot(re[0] - rd[0], re[1] - rd[1]) * .62), corpo = () => { g.beginPath(); g.moveTo(...me); g.lineTo(...ce); g.lineTo(...oe); g.lineTo(...od); g.lineTo(...cd); g.lineTo(...md); g.moveTo(...oe); g.lineTo(...qe); g.lineTo(...qd); g.lineTo(...od); g.closePath(); };
  g.save(); g.globalAlpha *= alfa; g.lineCap = g.lineJoin = 'round';
  // os batoques: a corda sobe da mão até o céu
  g.strokeStyle = COR.petroleo; g.lineWidth = L * .085; g.beginPath(); for (const [m, s] of [[me, -1], [md, 1]]) { g.moveTo(m[0], m[1]); g.lineTo(m[0] + s * L * .16, Math.min(m[1] - L * .5, -8)); } g.stroke(); g.strokeStyle = COR.areia; g.lineWidth = L * .034; g.stroke();
  g.strokeStyle = COR.petroleo; g.lineWidth = L * .40; corpo(); g.stroke(); g.beginPath(); g.arc(cab[0], cab[1], r + L * .07, 0, 7); g.fillStyle = COR.petroleo; g.fill();
  g.strokeStyle = g.fillStyle = COR.areia; g.lineWidth = L * .27; corpo(); g.stroke(); g.beginPath(); g.moveTo(...oe); g.lineTo(...od); g.lineTo(...qd); g.lineTo(...qe); g.fill(); g.beginPath(); g.arc(cab[0], cab[1], r, 0, 7); g.fill();
  for (const [m, q] of [[me, puxa.e], [md, puxa.d]]) { g.beginPath(); g.arc(m[0], m[1], L * .17, 0, 7); g.fillStyle = manobra || q > .3 ? COR.sol : COR.laranja; g.strokeStyle = COR.petroleo; g.lineWidth = L * .075; g.stroke(); g.fill(); }
  g.restore();
}

// ------------------------------------------------------------------ câmera, leitor e a conversa com a tela
const memoria = { chave: 'partiu.corpo', guarda(v) { try { sessionStorage.setItem(this.chave, JSON.stringify(v)); } catch { /* sem memória: a volta é pelo botão */ } }, pega() { try { const v = JSON.parse(sessionStorage.getItem(this.chave)); sessionStorage.removeItem(this.chave); return v && Date.now() - v.quando < 6e5 ? v : null; } catch { return null; } }, esquece() { try { sessionStorage.removeItem(this.chave); } catch { /* nada a esquecer */ } } };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export function criaCorpo({ tela, comandos, base = 'corpo/', janela = globalThis } = {}) {
  const G = criaGestos(), doc = janela.document, midia = janela.navigator?.mediaDevices; let estado = 'desligado', video = null, trilha = null, leitor = null, vez = 0, pose = null, mundo = null, aspecto = 4 / 3, luz = null, ocupado = false, nQuadro = 0, tMandou = 0, tPose = 0, demora = 40, continua = false, ultimoV = -1, ms = 0, negada = !midia?.getUserMedia, permissao = null, quantos = 0;
  const naPagina = !!janela.claude?.use;

  // Dentro do claude.ai a câmera passa por uma autorização da página; no aplicativo do celular ela nem existe. Perguntar é barato e ninguém espera a resposta.
  if (naPagina) janela.claude.use('permissions').then((p) => p?.state?.('camera')).then((s) => { permissao = s ?? null; if (s === 'unavailable' || s === 'denied') { negada = true; tela.semCorpo?.(true); } }).catch(() => {});
  if (negada) tela.semCorpo?.(true);

  async function abreCamera() {
    if (!midia?.getUserMedia) throw Object.assign(new Error('sem câmera'), { motivo: 'negada' });
    let fluxo; try { fluxo = await midia.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }); }
    catch (e) { throw Object.assign(new Error(e?.message || e?.name || 'câmera'), { nome: e?.name, motivo: /NotFound|DevicesNotFound|Overconstrained/.test(e?.name) ? 'sem_camera' : /NotReadable|TrackStart|Abort/.test(e?.name) ? 'ocupada' : 'negada' }); }
    video = doc.createElement('video'); video.muted = video.playsInline = true; video.setAttribute('playsinline', ''); video.srcObject = fluxo; trilha = fluxo.getVideoTracks()[0]; const minha = vez; trilha?.addEventListener?.('ended', () => { if (minha === vez) caiu(); });
    await video.play().catch(() => {}); for (let i = 0; i < 50 && !video.videoWidth; i++) await espera(60); if (!video.videoWidth) throw Object.assign(new Error('câmera muda'), { motivo: 'ocupada' }); aspecto = video.videoWidth / video.videoHeight;
  }

  // O pacote vem inteiro numa caixa .wasm (motor de leitura e modelo). Baixa uma vez e fica pronto para o próximo voo.
  async function abreLeitor(progresso) {
    if (leitor) return leitor; const url = (n) => new URL(base + n, doc.baseURI).href, r = await fetch(url('corpo.wasm')); if (!r.ok) throw new Error(`corpo.wasm: ${r.status}`);
    const total = +r.headers.get('content-length') || 78e5, partes = []; let n = 0; if (r.body?.getReader) { const l = r.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; partes.push(value); n += value.length; progresso(Math.min(.94, n / total * .94)); } } else { const b = new Uint8Array(await r.arrayBuffer()); partes.push(b); n = b.length; }
    const b = new Uint8Array(n); let i = 0; for (const p of partes) { b.set(p, i); i += p.length; } progresso(.95);
    // Três jeitos, do melhor ao que sempre dá: oficina com o arquivo, oficina por um blob (quando a página só aceita assim) e, no fim, na própria página.
    return (leitor = await emOficina(url('leitor.js'), b).catch(() => emOficina(url('leitor.js'), b, true)).catch((e) => { console.info('corpo: lendo na própria página,', e.message); return naFolha(url('leitor.js'), b); }));
  }
  // De preferência fora da linha do jogo, para a leitura nunca roubar um quadro.
  function emOficina(url, bytes, porBlob = false) {
    return new Promise((ok, erro) => {
      if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function' || typeof createImageBitmap !== 'function') { erro(new Error('navegador sem oficina')); return; }
      let w; try { w = new Worker(porBlob ? URL.createObjectURL(new Blob([`importScripts(${JSON.stringify(url)})`], { type: 'text/javascript' })) : url); } catch (e) { erro(e); return; }
      const prazo = setTimeout(() => { w.terminate(); erro(new Error('oficina demorou')); }, 45e3), copia = bytes.slice(0);
      w.onerror = (e) => { e.preventDefault?.(); clearTimeout(prazo); w.terminate(); erro(new Error(e.message || 'oficina')); };
      w.onmessage = ({ data: d }) => { if (d.tipo === 'pronto') { clearTimeout(prazo); w.onmessage = ({ data }) => chegou(data); w.onerror = (e) => { e.preventDefault?.(); ocupado = false; }; ok({ manda: (img, t, n) => w.postMessage({ tipo: 'quadro', img, t, n }, [img]), fecha: () => w.terminate(), onde: 'oficina' }); } else if (d.tipo === 'erro') { clearTimeout(prazo); w.terminate(); erro(new Error(d.texto)); } };
      w.postMessage({ tipo: 'abre', caixa: copia.buffer }, [copia.buffer]);
    });
  }
  async function naFolha(url, bytes) {
    if (!janela.PartiuLeitor) await new Promise((ok, erro) => { const s = doc.createElement('script'); s.src = url; s.onload = ok; s.onerror = () => erro(new Error('leitor.js')); doc.head.append(s); });
    await janela.PartiuLeitor.abre(bytes.buffer); return { manda: (img, t, n) => { let r; try { r = janela.PartiuLeitor.le(img, t); } catch (e) { r = {}; console.warn(e); } img.close?.(); Promise.resolve().then(() => chegou({ tipo: 'pose', n, ...r })); }, fecha() {}, onde: 'folha' };
  }

  function chegou(d) {
    ocupado = false; if (d.tipo !== 'pose' || estado === 'desligado') return; const agora = performance.now(), dt = tPose ? (agora - tPose) / 1000 : .033; tPose = agora; demora += (agora - tMandou - demora) * .1; ms = d.ms || 0; quantos++; if (d.luz !== undefined) luz = d.luz;
    if (d.p) { pose = d.p; mundo = d.m; } else if (G.presenca < .3) pose = null; G.ve(d.p, d.m, aspecto, dt, luz);
  }
  async function fotografa() {
    const v = video; if (!v || ocupado || !leitor || v.readyState < 2 || doc.hidden) return; const marca = v.requestVideoFrameCallback ? nQuadro : v.currentTime; if (marca === ultimoV && performance.now() - tMandou < 250) return; ultimoV = marca; ocupado = true; const agora = performance.now();
    if (v.videoWidth) aspecto = v.videoWidth / v.videoHeight; const alt = Math.min(384, v.videoHeight), larg = Math.round(alt * aspecto); let img; try { img = await createImageBitmap(v, { resizeWidth: larg, resizeHeight: alt, resizeQuality: 'low' }); } catch { try { img = await createImageBitmap(v); } catch { ocupado = false; return; } }
    if (!leitor || estado === 'desligado') { img.close?.(); ocupado = false; return; } tMandou = agora; leitor.manda(img, agora, ++nMandados);
  }
  let nMandados = 0; const conta = () => { nQuadro++; if (video?.requestVideoFrameCallback && estado !== 'desligado') video.requestVideoFrameCallback(conta); };

  // ---------------------------------------------------------------- o caminho inteiro, do botão ao voo
  async function liga({ volta = false, dePausa = false } = {}) {
    const minha = ++vez, minhaVez = () => minha === vez; continua = dePausa; estado = 'abrindo'; pose = null; tela.corpo('baixa', { passo: 'camera', fracao: 0 });
    // A autorização recarrega a página: antes de pedir, deixa um bilhete dizendo de onde continuar.
    if (!volta && naPagina && permissao !== 'granted') memoria.guarda({ T: tela.hora ?? 0, quando: Date.now() });
    try { await abreCamera(); }
    catch (e) {
      // Quem acabou de autorizar também recebe NotAllowedError, um instante antes de a página recarregar. Só depois dessa folga é recusa de verdade.
      if (e.motivo === 'negada' && naPagina && !volta) await espera(3000); if (!minhaVez()) return; memoria.esquece(); solta(); estado = 'desligado'; if (e.motivo === 'negada') { negada = true; tela.semCorpo?.(true); } tela.corpo('erro', { motivo: e.motivo || 'falhou', dePausa: continua }); return;
    }
    memoria.esquece(); if (!minhaVez()) return; if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(conta);
    tela.corpo('baixa', { passo: 'leitor', fracao: leitor ? .95 : .01, corpo: eu });
    try { await abreLeitor((f) => { if (minhaVez()) tela.corpo('baixa', { passo: 'leitor', fracao: f, corpo: eu }); }); } catch (e) { console.warn('corpo:', e); if (!minhaVez()) return; solta(); estado = 'desligado'; tela.corpo('erro', { motivo: 'falhou', dePausa: continua }); return; }
    if (!minhaVez()) return; G.recalibra(); ocupado = false; tPose = 0; estado = 'calibrando'; comandos.corpo = eu;
  }
  function comeca() {
    estado = 'voando'; tela.fechaFolha(); tela.avisa(continua ? 'continua' : 'voar');
    // Depois da recarga ninguém tocou em nada, e som só começa com um toque: melhor pedir do que voar mudo.
    if (janela.navigator?.userActivation && !janela.navigator.userActivation.hasBeenActive) setTimeout(() => tela.linha?.('Toque na tela ou aperte uma tecla para ligar o som', 3.4, ['Fique no ar até a virada', 2.8]), 1200);
  }
  function solta() { try { for (const t of video?.srcObject?.getTracks?.() || []) t.stop(); } catch { /* já estava solta */ } if (video) video.srcObject = null; video = trilha = null; pose = null; }
  function para() { vez++; memoria.esquece(); solta(); estado = 'desligado'; ocupado = false; if (comandos.corpo === eu) comandos.corpo = null; }
  function caiu() { const voava = estado === 'voando'; para(); if (voava) tela.linha?.('A câmera parou. O teclado e os dedos continuam valendo', 4); else tela.corpo('erro', { motivo: 'ocupada', dePausa: continua }); }

  function passo(dt) {
    if (estado === 'desligado' || estado === 'abrindo') return; fotografa(); G.passo(dt);
    if (estado === 'calibrando') { tela.corpo('calibra', { fracao: G.calibragem, corpo: eu, aviso: G.aviso }); if (G.estado === 'pronto') comeca(); }
  }
  const eu = {
    passo, para, liga, gestos: G, comando: G.comando, get presenca() { return estado === 'voando' ? G.presenca : 0; }, get aviso() { return G.aviso; }, get calibragem() { return G.calibragem; }, get estado() { return estado; }, get disponivel() { return !negada; },
    get medidas() { return { onde: leitor?.onde, demora: Math.round(demora), ms: Math.round(ms), quantos, luz, aspecto }; },
    // O contorno do canto. Perdida a pessoa, ele apaga devagar.
    desenha(g, w, h) { desenhaPessoa(g, w, h, pose, aspecto, { puxa: G.estado === 'pronto' ? G.puxa : undefined, manobra: G.manobrando, alfa: estado === 'voando' ? .25 + .75 * G.presenca : 1 }); },
    // O espelho da calibragem: a imagem da própria câmera, tingida, recortada em círculo, com a figura encaixada em cima da pessoa.
    espelho(g, w, h) {
      if (!video?.videoWidth) return false; const a = video.videoWidth / video.videoHeight, e = Math.max(w / a, h), lw = e * a; g.save(); g.beginPath(); g.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, 7); g.clip(); g.save(); g.translate(w, 0); g.scale(-1, 1); try { g.drawImage(video, (w - lw) / 2, (h - e) / 2, lw, e); } catch { /* quadro ainda não veio */ } g.restore();
      g.globalCompositeOperation = 'color'; g.fillStyle = '#17616b'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(7,40,47,.42)'; g.fillRect(0, 0, w, h); if (pose) desenhaPessoa(g, w, h, pose, a, { moldura: e, alfa: .92 }); g.restore(); return true;
    },
  };
  tela.em('ligaCamera', (dePausa) => liga({ dePausa: dePausa === true || dePausa === 'pausa' })); tela.em('desisteCorpo', para); tela.em('teclado', para);
  janela.addEventListener?.('pagehide', () => { if (estado !== 'abrindo') para(); });
  // Voltou da recarga que a própria autorização provocou: segue direto para a calibragem, na hora que a pessoa tinha escolhido.
  let jaVoltou = false; tela.em('abriu', () => { if (jaVoltou) return; jaVoltou = true; const v = memoria.pega(); if (!v || negada) return; if (Number.isFinite(v.T)) { tela.poeHora?.(v.T); tela.avisa('hora', v.T); } setTimeout(() => liga({ volta: true }), 60); });
  return eu;
}
