// regras.js: o que diverte e o que fica guardado. Vibe, achados, melhores momentos, alvo de pouso e resumo do voo.
// Não sorteia, não olha relógio, não conhece posição nenhuma: tudo vem de fora e o mesmo voo dá sempre o mesmo resultado.
//
//   const regras = criaRegras({ terreno, lugares, vida, sol });
//     terreno  { altura(x,z), margem(x,z), mascara(nome,x,z) }                   o que faltar é ignorado sem quebrar
//     lugares  o conteúdo de dados/lugares.json: { lugares: { maluf, ilhota, acqua_mundo... }, alvo_pouso, decolagem }
//              aceita também coqueiral: [{x,z}...], torres: [{x,z,raio,altura}...] (altura do topo, em metros do mar) e
//              areas: [{ nome, x, z, raio }] ou [{ nome, pontos: [[x,z]...] }], que viram o nome do lugar na foto
//     vida     { golfinhos, tartaruga, raia, urubus, banana, aviao }: { x, y, z } vivo, { pos }, lista deles, ou função que devolve isso
//   regras.evento(tipo, dados);                       // cada item de voo.eventos, antes do atualiza
//   for (const n of regras.atualiza(dt, estado, { T, hora, sol, fogo, contagem })) ...
//     T segundos do dia do jogo, hora em número, sol [x, y, z] do momento, fogo 0 a 1 (quanto está explodindo agora), contagem 10 a 0 ou null
//     novidades: decolou, vibe, achado, momento, virada, pouso, agua
//   regras.resumo()                                   // vai inteiro para interface.cartao()

const TAU = Math.PI * 2;
const limita = (x, a, b) => (x < a ? a : x > b ? b : x);
const suave = (a, b, x) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const volta = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const dist2 = (a, x, z) => Math.hypot(a.x - x, a.z - z);
const ORDEM = { voo: 0, sol: 2, fogos: 4 };                      // na capa do cartão: fogos, depois o poente, depois a manobra
const um = (n, s, p) => `${n} ${n === 1 ? s : p}`;

export const ACHADOS = [
  { id: 'golfinhos', titulo: 'Golfinhos na baía', linha: 'Nadando junto com você.' },
  { id: 'tartaruga', titulo: 'Tartaruga no costão', linha: 'Um casco entre a pedra e a espuma.' },
  { id: 'raia', titulo: 'Raia no raso claro', linha: 'Uma sombra que bate asa.' },
  { id: 'urubus', titulo: 'Urubus na térmica', linha: 'Eles sabem onde o ar sobe.' },
  { id: 'banana', titulo: 'Banana boat', linha: 'Passou por cima da turma.' },
  { id: 'aviao', titulo: 'O aviãozinho da faixa', linha: 'Dois no mesmo céu.' },
  { id: 'ilhota', titulo: 'A volta na ilhota', linha: 'Volta inteira, mar dos dois lados.' },
  { id: 'maluf', titulo: 'O costão do Maluf', linha: 'Entre Pitangueiras e a Enseada.' },
  { id: 'coqueiral', titulo: 'O coqueiral da orla', linha: 'Enseada, a maior praia da cidade.' },
  { id: 'sol', titulo: 'O sol na ponta do Maluf', linha: 'Em dezembro ele se põe às 18h53.' },
];

// Distâncias em metros e tempos em segundos. A praia tem 1 km: tudo é perto e acontece depressa.
export const MEDIDAS = {
  golfinhos: 95, tartaruga: 62, raia: 62, aviao: 120, urubus: 62, girar: 5,
  bananaLado: 15, bananaAlto: 32, ilhota: 200, malufZona: 150, malufRente: 18, malufTempo: .7,
  coqueiroLado: 16, coqueiroAlto: 20, coqueiralTempo: 1.6, solAngulo: 9, solAltura: 20, solTempo: 3, solFim: 98, alvoRaio: 9,
  virada: 185, poente: 90, poenteDe: 66, poenteAte: 106,          // no relógio do jogo: meia-noite, sol encostando no mar e a janela da foto dele
};

const APELIDO = { golfinhos: ['golfinhos', 'golfinho'], tartaruga: ['tartaruga', 'tartarugas'], raia: ['raia', 'raias'], urubus: ['urubus', 'urubu'],
  banana: ['banana', 'bananaBoat', 'banana_boat'], aviao: ['aviao', 'aviaozinho', 'faixa'] };

export function criaRegras({ terreno = {}, lugares = {}, vida = {}, medidas = {} } = {}) {
  const M = { ...MEDIDAS, ...medidas }, L = { ...lugares, ...(lugares.lugares || {}) };
  const ponto = (...nomes) => { for (const n of nomes) { const p = L[n]; if (Array.isArray(p) && typeof p[0] === 'number') return { x: p[0], z: p[1] }; if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) return p; } return null; };
  const altura = (x, z) => Math.max(0, terreno.altura?.(x, z) || 0), margem = terreno.margem ? (x, z) => terreno.margem(x, z) : null;
  const maluf = ponto('maluf'), ilhota = ponto('ilhota'), acqua = ponto('acqua_mundo', 'acquamundo'), pitangueiras = ponto('pitangueiras');
  const coqueiros = Array.isArray(L.coqueiral) ? L.coqueiral.map((p) => (Array.isArray(p) ? { x: p[0], z: p[1] } : p)) : null;
  // Rumo do sol no plano. Sem ele, a conta de dezembro: 252 graus às 17h10, 248,6 às 18h10 e 244 quando encosta no mar (o nosso -z aponta para 260).
  let sx = 0, sz = -1;
  function miraSol(T, v) { if (v) { const x = v[0] ?? v.x, z = v[2] ?? v.z, m = Math.hypot(x, z) || 1; sx = x / m; sz = z / m; } else { const d = (T < 0 ? -11.4 - 3.4 * T / 70 : -11.4 - 4.6 * Math.min(T / 92, 1)) * Math.PI / 180; sx = Math.sin(d); sz = -Math.cos(d); } }
  miraSol(0);

  // Torres e coqueiros em quadras de 60 m, para perguntar só para os vizinhos.
  const quadras = (lista) => { const m = new Map(); for (const o of lista || []) { const k = `${Math.floor(o.x / 60)},${Math.floor(o.z / 60)}`; (m.get(k) || m.set(k, []).get(k)).push(o); } return m; };
  const torres = quadras(L.torres || L.predios), palmas = quadras(coqueiros);
  function* perto(m, x, z) { const i = Math.floor(x / 60), j = Math.floor(z / 60); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) yield* m.get(`${i + a},${j + b}`) || []; }

  // Alvo: o que vier dos dados; sem ele, o meio da areia mais perto do Maluf.
  function achaAlvo() {
    const p = ponto('alvo_pouso', 'alvo', 'pouso'); if (p) return { x: p.x, z: p.z, raio: p.raio || M.alvoRaio };
    if (maluf && margem) for (let dz = 60; dz < 400; dz += 10) for (let dx = -300; dx < 400; dx += 5) {
      const x = maluf.x + dx, z = maluf.z + dz, m = margem(x, z); if (m > 14 && m < 22 && altura(x, z) < 4) return { x, z, raio: M.alvoRaio };
    }
    return { x: maluf ? maluf.x + 60 : 0, z: maluf ? maluf.z + 120 : 0, raio: M.alvoRaio };
  }
  const alvo = achaAlvo(); alvo.y = altura(alvo.x, alvo.z);

  // Um bicho pode ser um, pode ser bando, pode se mexer. Devolve o mais perto, com a distância.
  const vistos = {};
  function onde(id, P) {
    let v; for (const n of APELIDO[id]) if ((v = vida?.[n]) != null) break;
    if (v == null) v = vida?.onde?.(id); if (typeof v === 'function') v = v(); if (v == null) return null;
    let melhor = null, dm = 1e9;
    for (let p of Array.isArray(v) ? v : [v]) {
      if (!p) continue; const some = p.visivel === false || p.visible === false; p = p.pos || p.position || p; if (some || !Number.isFinite(p.x)) continue;
      const d = Math.hypot(p.x - P.x, (p.y || 0) - P.y, p.z - P.z); if (d < dm) { dm = d; melhor = p; }
    }
    return melhor && ((vistos.p = melhor), (vistos.d = dm), vistos);
  }

  let fila, calor, tempo, voando, TT, antesT, fogo, contagem, achados, conta, momentos, serial, relogios, fala, anterior, ganhos;
  function reinicia() {
    fila = []; calor = 0; tempo = 0; voando = 0; TT = 0; antesT = null; fogo = null; contagem = null; achados = []; momentos = []; serial = 0; fala = {}; anterior = null;
    conta = { alturaMax: 0, rasante: 0, rasanteMaior: 0, wingover: 0, loop: 0, espiral: 0, toques: 0, banhos: 0, vibeMax: 1, pouso: null, virou: false, T: 0, hora: null };
    relogios = { girar: 0, sol: 0, maluf: 0, coco: 0, ilha: 0, angIlha: null, torres: 9, pedra: 9, copa: 9, momento: 9, achado: 9, manobra: 9, queda: null, meia: false, visto: {}, brilho: 0, espirais: 0, tEspiral: 9 };
    ganhos = 0;
  }
  reinicia();

  const nivel = () => 1 + Math.min(4, Math.floor(calor));
  function esquenta(q) { calor = limita(calor + q, 0, 5); if (nivel() > conta.vibeMax) conta.vibeMax = nivel(); }
  function diz(chave, texto, forca = .5) { fila.push({ tipo: 'vibe', chave, texto, nivel: nivel(), forca }); }
  const tem = (id) => achados.some((a) => a.id === id);
  function achou(id) {
    if (tem(id)) return; const a = ACHADOS.find((q) => q.id === id); achados.push({ ...a, t: voando });
    esquenta(1.1); relogios.achado = 0; relogios.brilho = 1; relogios.ultimo = a.titulo;
    fila.push({ tipo: 'achado', ...a, n: achados.length, total: ACHADOS.length });
  }

  // ------------------------------------------------------------- o que o voo conta
  function evento(tipo, d = {}) {
    const R = relogios;
    if (tipo === 'decolou') { conta.pouso = null; esquenta(.5); R.decolagem = 0; fila.push({ tipo: 'decolou' }); }
    else if (tipo === 'wingover') { conta.wingover++; R.manobra = 0; R.motivo = 'Wingover'; esquenta(.55 + .12 * Math.min(d.seguidos || 1, 5)); diz('wingover', d.seguidos > 1 ? `${d.seguidos} wingovers` : 'wingover', .8); }
    else if (tipo === 'loop') { conta.loop++; R.manobra = 0; R.motivo = 'Loop'; esquenta(1); diz('loop', d.combo > 1 && R.loops ? `${++R.loops} loops` : (R.loops = 1, 'loop'), 1); }
    else if (tipo === 'espiral') { conta.espiral++; R.espirais = R.tEspiral < 6 ? R.espirais + 1 : 1; R.tEspiral = 0; R.manobra = 0; R.motivo = 'Espiral'; esquenta(.4); diz('espiral', R.espirais > 1 ? `espiral, ${R.espirais} voltas` : 'espiral', .7); }
    else if (tipo === 'termicaEntrou') { esquenta(.2); diz('termica', 'ar que sobe', .5); }
    else if (tipo === 'toqueAgua') { conta.toques++; esquenta(.12); if (TT > 140 && !R.ardeu) { R.ardeu = true; diz('ardentia', 'ardentia', .8); } else if (!(R.pe < 4)) diz('pe', 'pé na água', .6); R.pe = 0; }
    else if (tipo === 'rasanteFim') { fechaRasante(d.duracao); }
    else if (tipo === 'quique') { calor = Math.max(0, calor - .8); diz('quique', 'raspou', .4); }
    else if (tipo === 'agua') { conta.banhos++; calor = 0; conta.rasante = 0; diz('agua', 'banho de mar', .8); fila.push({ tipo: 'agua' }); }
    else if (tipo === 'pousou') pousou(d);
  }
  function fechaRasante(seg) {
    const s = Math.max(conta.rasante, seg || 0); if (s > conta.rasanteMaior) conta.rasanteMaior = s; conta.rasante = 0;
  }
  function pousou(d) {
    fechaRasante(); const P = { x: d.x ?? anterior?.x ?? alvo.x, z: d.z ?? anterior?.z ?? alvo.z }, dist = dist2(alvo, P.x, P.z), r = alvo.raio;
    const macio = limita(d.nota ?? d.suavidade ?? .5, 0, 1);
    const precisao = dist <= r * .3 ? 1 : dist <= r ? 1 - .25 * (dist - r * .3) / (r * .7) : .75 * suave(r + 70, r, dist);
    const nota = Math.round((precisao * .55 + macio * .45) * 100) / 10, areia = terreno.mascara ? terreno.mascara('areia', P.x, P.z) > .4 : true;
    const titulo = dist <= r * .3 ? 'No meio do pano' : dist <= r ? 'Dentro do pano' : dist <= r + 10 ? 'Na beira do pano' : areia ? 'Pouso na areia' : 'Pouso fora da praia';
    const como = macio > .85 ? 'macio' : macio > .6 ? 'firme' : macio > .3 ? 'com um tranco' : 'com um tombo';
    conta.pouso = { nota, distancia: dist, suavidade: macio, titulo, como, texto: dist > r + 10 ? `a ${Math.round(dist)} m do pano, ${como}` : como, noAlvo: dist <= r };
    esquenta(precisao > .7 ? 1 : .2); relogios.brilho = precisao; relogios.ultimo = titulo; fila.push({ tipo: 'pouso', ...conta.pouso });
  }

  // ------------------------------------------------------------- a cada quadro
  function atualiza(dt, E, extra = {}) {
    const R = relogios, P = E.pos, V = E.vel || { x: 0, y: 0, z: 0 }, ar = E.modo === 'voando'; tempo += dt;
    TT = extra.T ?? tempo; fogo = extra.fogo ?? null; contagem = extra.contagem ?? null; miraSol(TT, extra.sol); if (ar || !conta.pouso) { conta.T = TT; conta.hora = extra.hora ?? null; }
    if (antesT !== null && antesT < M.virada && TT >= M.virada) { conta.virou = ar || E.modo === 'agua'; if (conta.virou) { esquenta(2); fila.push({ tipo: 'virada' }); } } antesT = TT;
    for (const k of ['torres', 'pedra', 'copa', 'momento', 'achado', 'manobra', 'tEspiral']) R[k] += dt;
    if (R.pe !== undefined) R.pe += dt; if (R.decolagem !== undefined) R.decolagem += dt;
    R.brilho *= Math.exp(-dt / .9);
    if (ar) {
      voando += dt; const agua = E.sobreAgua, alto = P.y, h = E.altSolo ?? P.y - altura(P.x, P.z), v = E.v || Math.hypot(V.x, V.y, V.z), vh = Math.hypot(V.x, V.z) || 1, fx = V.x / vh, fz = V.z / vh;
      if (alto > conta.alturaMax) conta.alturaMax = alto;
      const rumo = Math.atan2(V.x, -V.z), giro = anterior && dt > 0 ? volta(rumo - anterior.rumo) / dt : 0; R.giro = (R.giro || 0) + (giro - (R.giro || 0)) * (1 - Math.exp(-dt / .25));

      // Rasante: conta os segundos em voz alta, mas só depois que virou rasante de verdade.
      const ras = E.rasante || 0; let ganha = 0;
      if (ras > .5) {
        const antes = Math.floor(conta.rasante); conta.rasante += dt; const s = Math.floor(conta.rasante); ganha += .42 * ras * suave(9, 22, v);
        if (s > antes && s >= 2) diz('rasante', `rasante ${s} s`, limita(s / 10, .4, 1));
      } else if (ras < .3 && conta.rasante > 0) fechaRasante();
      // Mergulho que vira velocidade.
      if (V.y < -7) R.queda ??= { y: alto, fundo: alto }; if (R.queda) { R.queda.fundo = Math.min(R.queda.fundo, alto); ganha += .16; if (V.y > -2) { const q = R.queda.y - R.queda.fundo; if (q > 38 && R.manobra > 1.5) { esquenta(.35); diz('mergulho', `mergulho de ${Math.round(q)} m`, .7); } R.queda = null; } }
      if ((E.termica || 0) > .3) ganha += .08;

      // Passar perto. Entre prédios vale quando há parede dos dois lados.
      let esq = 1e9, dir = 1e9;
      for (const t of perto(torres, P.x, P.z)) {
        const topo = t.altura ?? t.topo ?? t.h ?? 40; if (topo < alto - 2) continue; const dx = t.x - P.x, dz = t.z - P.z, frente = dx * fx + dz * fz; if (Math.abs(frente) > 16 + (t.raio || 10)) continue;
        const lado = -dx * fz + dz * fx, d = Math.abs(lado) - (t.raio || 10); if (d < -6) continue; if (lado > 0) dir = Math.min(dir, d); else esq = Math.min(esq, d);
      }
      if (esq < 34 && dir < 34) { ganha += .3; if (R.torres > 6) { esquenta(.6); diz('torres', 'entre os prédios', .9); R.motivo = 'Entre os prédios'; R.brilho = Math.max(R.brilho, .8); R.torres = 0; } else R.torres = Math.min(R.torres, 1); }
      const pedra = rente(P, alto, h, fx, fz);
      if (pedra) { ganha += .24; if (R.pedra > 8 && conta.rasante < .5) { esquenta(.4); diz('pedra', 'rente à pedra', .7); R.pedra = 0; } else R.pedra = Math.min(R.pedra, 2); }

      procura(dt, P, V, alto, h, fx, fz, agua, pedra);

      const parado = ganha < .05 && R.manobra > 2.5; ganhos += (ganha - ganhos) * (1 - Math.exp(-dt / .2));
      calor = limita(calor + ganha * dt - (parado ? .16 + .1 * calor : .05) * dt, 0, 5); if (nivel() > conta.vibeMax) conta.vibeMax = nivel();
      momento(E, P, v, h, fx, fz, ras, pedra);
      anterior = { x: P.x, z: P.z, rumo };
    } else { calor = Math.max(0, calor - .5 * dt); anterior = { x: P.x, z: P.z, rumo: anterior?.rumo ?? 0 }; }
    if (!fila.length) return VAZIO; const f = fila; fila = []; return f;
  }
  const VAZIO = Object.freeze([]);

  // Rente: tem morro ou pedra logo ao lado, na mesma altura do piloto, ou o costão logo abaixo dos pés.
  function rente(P, alto, h, fx, fz) {
    const lx = -fz, lz = fx, d = M.malufRente; if (altura(P.x, P.z) > 1 && h > 26) return false;
    for (const s of [-1, 1]) for (const k of [.55, 1]) { const x = P.x + lx * s * d * k, z = P.z + lz * s * d * k; if (altura(x, z) > alto - 1.5 && altura(x, z) > 5) return true; }
    return !!terreno.mascara && h < 12 && altura(P.x, P.z) > .8 && terreno.mascara('rocha', P.x, P.z) > .4;
  }

  function procura(dt, P, V, alto, h, fx, fz, agua, pedra) {
    const R = relogios, frente = (p) => { const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz); return d < 12 || (dx * fx + dz * fz) / d > .35; };
    for (const id of ['golfinhos', 'tartaruga', 'raia', 'aviao']) {
      if (tem(id)) continue; const o = onde(id, P), v = o && o.d < M[id] && frente(o.p); R.visto[id] = v ? (R.visto[id] || 0) + dt : 0; if (R.visto[id] > .35) { achou(id); break; }
    }
    if (!tem('urubus')) {
      const o = onde('urubus', P), junto = o && dist2(o.p, P.x, P.z) < M.urubus && Math.abs((o.p.y || alto) - alto) < 70 && Math.abs(R.giro) > .14;
      R.girar = junto ? R.girar + dt : Math.max(0, R.girar - dt * .7); if (junto && R.girar > 1.6 && !R.disse) { R.disse = true; diz('urubus', 'girando com os urubus', .5); } if (R.girar >= M.girar) achou('urubus');
    }
    if (!tem('banana')) { const o = onde('banana', P); if (o && dist2(o.p, P.x, P.z) < M.bananaLado && alto - (o.p.y || 0) > 0 && alto - (o.p.y || 0) < M.bananaAlto) achou('banana'); }
    if (ilhota && !tem('ilhota')) {
      const d = dist2(ilhota, P.x, P.z);
      if (d < M.ilhota) { const a = Math.atan2(P.x - ilhota.x, P.z - ilhota.z); if (R.angIlha !== null) R.ilha += volta(a - R.angIlha); R.angIlha = a; if (Math.abs(R.ilha) > Math.PI && !R.meia) { R.meia = true; diz('ilhota', 'meia volta na ilhota', .5); } if (Math.abs(R.ilha) > TAU * .93) achou('ilhota'); }
      else if (d > M.ilhota * 1.5) { R.ilha = 0; R.angIlha = null; R.meia = false; } else R.angIlha = null;
    }
    if (maluf && !tem('maluf')) { const no = dist2(maluf, P.x, P.z) < M.malufZona && pedra; R.maluf = no ? R.maluf + dt : Math.max(0, R.maluf - dt); if (R.maluf > M.malufTempo) achou('maluf'); }
    {
      let em = false; if (coqueiros) { for (const p of perto(palmas, P.x, P.z)) if (dist2(p, P.x, P.z) < M.coqueiroLado) { em = true; break; } }
      else if (margem && h < 30) { const m = margem(P.x, P.z); em = m > 26 && m < 62 && altura(P.x, P.z) < 7; }
      em = em && h > 4 && h < M.coqueiroAlto; R.coco = em ? R.coco + dt : Math.max(0, R.coco - dt * .5);
      if (R.coco > M.coqueiralTempo) { if (!tem('coqueiral')) achou('coqueiral'); else if (R.copa > 14) diz('copa', 'por cima do coqueiral', .6); if (em) R.copa = 0; }
    }
    if (!tem('sol') && TT < M.solFim) { const reto = agua && alto < M.solAltura && fx * sx + fz * sz > Math.cos(M.solAngulo * Math.PI / 180); R.sol = reto ? R.sol + dt : Math.max(0, R.sol - dt * 2); if (R.sol > M.solTempo) achou('sol'); }
  }

  // ------------------------------------------------------------- melhores momentos
  // Só dá para fotografar o agora. Então a regra é: subiu o nível, fotografa; melhorou dentro da mesma cena, troca.
  // Das três fotos, uma fica guardada para o pôr do sol e uma para os fogos, quando o voo passou por eles.
  function momento(E, P, v, h, fx, fz, ras, pedra) {
    const R = relogios, incl = Math.abs(E.inclina || 0), contra = suave(.90, .995, fx * sx + fz * sz), topo = E.loop > .34 && E.loop < .66 ? 1 : 0, depois = TT - M.virada;
    if (R.momento < 1.4) return;
    if (TT > M.poenteDe && TT < M.poenteAte) {
      const q = .3 + .45 * contra * suave(M.poenteDe - 8, M.poente - 8, TT) * suave(M.poenteAte + 6, M.poente + 5, TT) + .12 * ras + .12 * suave(120, 20, h), tem = momentos.find((m) => m.cat === 'sol');
      if (tem ? q > tem.nota + .06 : contra > .35 || TT > M.poente + 3) { guarda(q, 'Pôr do sol', P, tem?.id, 'sol'); return; }
    }
    if (depois > 1.6 && depois < 76) {                       // sem saber quanto está explodindo, vale o roteiro: o começo, o meio e o final grande
      const f = fogo ?? (depois < 4 ? .6 : depois > 63 ? 1 : depois > 28 && depois < 34 ? .8 : .3), q = .4 + .5 * f + .08 * suave(.8, 1.3, incl) + .06 * ras, tem = momentos.find((m) => m.cat === 'fogos');
      if (tem ? q > tem.nota + .06 : true) { guarda(q, 'Virada', P, tem?.id, 'fogos'); return; }
    }
    const drones = contagem !== null && contagem <= 5.2 && contagem > .6 ? .42 : 0;
    const q = .12 + .5 * ras * suave(10, 24, v) + .42 * suave(.85, 1.35, incl) + .6 * topo + .22 * contra * suave(70, 14, h) * (TT < 100 ? 1 : 0) + (pedra ? .2 : 0) + .45 * R.brilho + .03 * calor + drones;
    let legenda = drones ? 'Contagem' : topo ? 'Loop' : R.brilho > .45 && R.ultimo ? R.ultimo : R.manobra < 1.2 || incl > 1 ? R.motivo || 'Wingover' : ras > .5 ? 'Rasante' : contra > .5 && h < 60 && TT < 100 ? 'Contra o sol' : pedra ? 'Rente ao morro' : 'Voo livre';
    if (!drones && incl > 1 && R.manobra > 1.2 && !topo) legenda = E.manobraAtual === 'espiral' ? 'Espiral' : 'Curva fechada';
    const livres = momentos.filter((m) => m.cat === 'voo'), vagas = 3 - (momentos.length - livres.length), ultimo = livres[livres.length - 1], mesma = ultimo && voando - ultimo.t < 6, cheio = livres.length >= vagas, pior = cheio ? Math.min(...livres.map((m) => m.nota)) + .05 : .4;
    if (mesma) { if (q > ultimo.nota + .07) guarda(q, legenda, P, ultimo.id, 'voo'); }
    else if (q > pior) guarda(q, legenda, P, null, 'voo');
    else if (R.decolagem > 2.6 && !R.abriu) { R.abriu = true; if (!cheio) guarda(.3, 'Decolagem', P, null, 'voo'); }          // a enseada se abrindo merece uma
    else if (!cheio && R.momento > 22) guarda(.24, legenda, P, null, 'voo');                          // voo calmo também leva três fotos
  }
  function guarda(nota, legenda, P, troca, cat) {
    const id = ++serial; let sai = troca || null; if (troca) momentos = momentos.filter((m) => m.id !== troca);
    momentos.push({ id, nota, legenda, cat, lugar: lugar(P.x, P.z), t: voando });
    if (momentos.length > 3) { const l = momentos.filter((m) => m.cat === 'voo' && m.id !== id); const x = l.reduce((a, m) => (m.nota < a.nota ? m : a), l[0]); if (x) { sai = x.id; momentos = momentos.filter((m) => m !== x); } }
    relogios.momento = 0; fila.push({ tipo: 'momento', id, troca: sai, nota, legenda });
  }

  // Nome do lugar na foto. Primeiro as áreas dos dados; sem elas, a distância até os pontos conhecidos.
  const rampa = ponto('decolagem'), peninsula = ponto('peninsula', 'ponta_sudeste'), NOME = { peninsula: 'Península', ponta_sudeste: 'Península', maluf: 'Canto do Maluf', canto_do_maluf: 'Canto do Maluf' };
  const areas = (Array.isArray(L.areas) ? L.areas : Object.entries(L.areas || {}).map(([k, v]) => ({ nome: NOME[k] || v.nome || k, ...v }))).filter((a) => a && a.nome);
  const dentro = (a, x, z) => { const q = a.pontos || a.poligono; if (!q) return Number.isFinite(a.x) && dist2(a, x, z) < (a.raio || 120); let n = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [x1, z1] = [q[i][0] ?? q[i].x, q[i][1] ?? q[i].z], [x2, z2] = [q[j][0] ?? q[j].x, q[j][1] ?? q[j].z]; if ((z1 > z) !== (z2 > z) && x < (x2 - x1) * (z - z1) / (z2 - z1) + x1) n = !n; } return n; };
  function lugar(x, z) {
    if (rampa && maluf && dist2(rampa, maluf.x, maluf.z) < 260 && dist2(rampa, x, z) < 45) return 'Rampa do Morro do Maluf, Guarujá';
    for (const a of areas) if (dentro(a, x, z)) return `${a.nome}, Guarujá`;
    if (maluf && dist2(maluf, x, z) < 170) return 'Canto do Maluf, Guarujá';
    if (peninsula && dist2(peninsula, x, z) < 230) return 'Península, Guarujá';
    if (pitangueiras && dist2(pitangueiras, x, z) < 260) return 'Pitangueiras, Guarujá';
    if (acqua && dist2(acqua, x, z) < 80) return 'Acqua Mundo, na orla da Enseada';
    return 'Praia da Enseada, Guarujá';
  }

  return {
    atualiza, evento, reinicia, lugar, alvo,
    get vibe() { return calor / 5; }, get nivel() { return nivel(); }, get achados() { return achados; }, get momentos() { return momentos; }, get tempo() { return voando; },
    // Onde está o pano visto daqui: distância e ângulo em relação à proa (positivo à direita).
    guia(E) { const d = dist2(alvo, E.pos.x, E.pos.z); return { distancia: d, angulo: volta(Math.atan2(alvo.x - E.pos.x, -(alvo.z - E.pos.z)) - Math.atan2(E.vel.x, -E.vel.z)) }; },
    resumo() {
      const manobras = conta.wingover + conta.loop + conta.espiral, r = Math.max(conta.rasanteMaior, conta.rasante), partes = [conta.wingover && um(conta.wingover, 'wingover', 'wingovers'), conta.loop && um(conta.loop, 'loop', 'loops'), conta.espiral && um(conta.espiral, 'volta de espiral', 'voltas de espiral')].filter(Boolean);
      return { tempo: voando, alturaMax: conta.alturaMax, rasanteMaior: r, manobras: { total: manobras, wingover: conta.wingover, loop: conta.loop, espiral: conta.espiral, texto: partes.join(', ') },
        achados: achados.map((a) => ({ ...a })), totalAchados: ACHADOS.length, momentos: [...momentos].sort((a, b) => ORDEM[b.cat] + b.nota - ORDEM[a.cat] - a.nota || a.t - b.t).map((m) => ({ ...m })), pouso: conta.pouso && { ...conta.pouso }, banhos: conta.banhos, vibeMax: conta.vibeMax, virada: { chegou: conta.virou, T: conta.T, hora: conta.hora ?? undefined } };
    },
  };
}
