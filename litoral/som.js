// som.js: tudo o que se ouve no Partiu Litoral, feito na hora com Web Audio. Nenhum arquivo de som.
//
//   const som = criaSom({ lugares });        // lugares é opcional: diz onde a praia começa e acaba, para cada trecho soar do seu jeito
//   botao.onclick = () => som.inicia();      // no primeiro toque ou tecla, nunca antes
//   som.atualiza(dt, voo.estado, extra);     // extra = { T, margem: metros até a água (positivo em terra), mata: 0 a 1, dentro: bool, estado }
//   som.evento('wingover', dados);           // os do voo, mais: achado, foto, botao, abre, pouso, vibe
//   som.evento('fogo', { distancia, atraso, tamanho, qual, lado });  som.evento('subida', { distancia });
//   som.mudo(true); som.musica(false); som.pausa(true); som.recomeca();
//
// Como é montado: mundo (vento, mar, praia, bicho) passa por um filtro que abre na decolagem; variômetro, efeitos, fogos e música
// entram depois dele. No fim, um limitador e um teto macio: nada estoura, nada tem componente contínua.
// O relógio T do voo rege a música: quente no ouro, aberta no pôr do sol, funda na hora azul, presa na contagem, solta à meia-noite.

const limita = (x, a, b) => (x < a ? a : x > b ? b : x);
const suave = (a, b, x) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const TAU = Math.PI * 2;

// Harmonia própria em ré maior, seis e nove, com a quarta menor de saudade no pôr do sol. Cinco vozes por acorde, do bordão à prima.
const ACORDES = {
  D9: [50, 57, 61, 64, 66], Bm11: [47, 54, 57, 62, 64], G7M: [43, 50, 54, 59, 62], A7s: [45, 52, 55, 62, 66],
  Fm7: [42, 52, 57, 61, 64], Bm9: [47, 54, 57, 61, 62], Em9: [40, 47, 55, 62, 66], A13: [45, 55, 59, 62, 66],
  Gl: [43, 54, 59, 61, 66], AG: [43, 52, 57, 61, 64], Gm6: [43, 50, 58, 64, 67], D69: [38, 57, 59, 64, 66],
};
const PARTES = {
  a: ['D9', 'Bm11', 'G7M', 'A7s', 'D9', 'Fm7', 'G7M', 'A13'],
  b: ['Em9', 'A7s', 'Fm7', 'Bm9', 'Em9', 'A13', 'D69', 'D9'],
  c: ['Gl', 'AG', 'Fm7', 'Bm9', 'Em9', 'Gm6', 'D69', 'D9'],
  azul: ['Bm9', 'Gl', 'Em9', 'Fm7', 'Bm9', 'G7M', 'Em9', 'A7s'],
  festa: ['D9', 'A13', 'Bm11', 'G7M', 'D69', 'A7s', 'Gl', 'A13'],
};
// A voz que canta por cima, um assobio macio: [tempo, nota, duração] em dezesseis avos, um compasso por acorde. Só no pôr do sol e na virada.
const CANTO = {
  c: [[[0, 78, 7], [8, 76, 3], [12, 74, 4]], [[0, 76, 9], [10, 73, 6]], [[2, 73, 4], [6, 76, 4], [10, 78, 6]], [[0, 74, 12]], [[0, 78, 4], [4, 79, 4], [8, 78, 4], [12, 74, 4]], [[0, 76, 8], [8, 74, 4], [12, 70, 4]], [[0, 69, 4], [4, 71, 4], [8, 74, 8]], []],
  festa: [[[0, 74, 3], [3, 76, 3], [6, 78, 6], [12, 81, 4]], [[0, 79, 4], [4, 78, 4], [8, 76, 8]], [[0, 74, 3], [3, 76, 3], [6, 78, 4], [10, 76, 6]], [[0, 74, 6], [6, 71, 4], [10, 69, 6]], [[0, 74, 3], [3, 76, 3], [6, 78, 6], [12, 83, 4]], [[0, 81, 6], [6, 79, 4], [10, 76, 6]], [[0, 78, 6], [6, 79, 4], [10, 83, 6]], [[0, 81, 12]]],
};
// Dedilhados em 16 tempos: [tempo, vozes...]. O polegar segura o bordão, os dedos respondem fora do tempo.
const DEDOS = [
  [[0, 0], [3, 2], [4, 3], [6, 4], [8, 1], [10, 3], [11, 2], [14, 4]],
  [[0, 0], [2, 2], [5, 3], [6, 4], [8, 1], [11, 4], [12, 3], [14, 2]],
  [[0, 0], [3, 2, 3, 4], [6, 2, 3, 4], [8, 1], [10, 2, 3, 4], [13, 2, 3, 4]],
  [[0, 0], [6, 4], [8, 1], [11, 3], [14, 2]],
  [[0, 0], [7, 2], [12, 4]],
  [[0, 0, 1, 2], [3, 2, 3, 4], [6, 1, 3, 4], [8, 0, 2, 3], [11, 2, 3, 4], [14, 2, 3, 4]],
];
const PRIMA = [69, 71, 73, 74, 76, 78, 81];     // de onde saem as notas soltas por cima

export function criaSom({ contexto = null, semente = 11, sol = [-.1956, -.9686], lugares = null } = {}) {
  // A praia vai do Maluf (0) até a Península (1), medida no eixo z. Sem mapa, tudo soa como o meio dela.
  const LG = lugares?.lugares || lugares || {}, za = LG.maluf?.z, zb = (LG.peninsula || LG.ponta_sudeste)?.z, comp = Number.isFinite(za) && Number.isFinite(zb) ? zb - za : 0, trecho = (z) => (comp ? (z - za) / comp : .5), zDe = (f) => za + comp * f;
  let C = contexto, N = null, pronto = null, calado = false, comMusica = true, parado = false;
  let s0 = semente >>> 0 || 1;
  const sorte = () => { s0 = (s0 + 0x6D2B79F5) >>> 0; let t = s0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const entre = (a, b) => a + (b - a) * sorte();

  // ------------------------------------------------------------- matéria-prima
  const TX = 44100, novo = (c, n, taxa) => (typeof AudioBuffer === 'function' ? new AudioBuffer({ numberOfChannels: c, length: n, sampleRate: taxa }) : C.createBuffer(c, n, taxa));
  const buffer = (canais, taxa) => { const b = novo(canais.length, canais[0].length, taxa); canais.forEach((d, i) => b.getChannelData(i).set(d)); return b; };
  // Ruído que emenda sem costura: o fim já vem misturado com o começo.
  function ruido(seg, tipo) {
    const R = TX, n = Math.floor(seg * R), f = Math.floor(.25 * R), d = new Float32Array(n + f); let a = 0, b = 0, c = 0, e = 0, m = 0, soma = 0;
    for (let i = 0; i < d.length; i++) {
      const w = sorte() * 2 - 1;
      if (tipo === 'rosa') { a = .99765 * a + w * .099046; b = .963 * b + w * .2965164; c = .57 * c + w * 1.0526913; d[i] = (a + b + c + w * .1848) * .16; }
      else { m = (m + .02 * w) / 1.02; d[i] = m * 3; }
    }
    const o = new Float32Array(n); for (let i = 0; i < n; i++) { if (i < f) { const k = i / f; o[i] = d[i] * Math.sqrt(k) + d[n + i] * Math.sqrt(1 - k); } else o[i] = d[i]; soma += o[i]; }
    for (let i = 0; i < n; i++) o[i] -= soma / n; return o;
  }
  // Filtro de duas voltas, para esculpir estalo e tapa em JS.
  function passa(d, f, q, R, tipo = 'bp') {
    const w = TAU * f / R, al = Math.sin(w) / (2 * q), cw = Math.cos(w), a0 = 1 + al, a1 = -2 * cw / a0, a2 = (1 - al) / a0;
    const [b0, b1, b2] = tipo === 'bp' ? [al / a0, 0, -al / a0] : tipo === 'lp' ? [(1 - cw) / 2 / a0, (1 - cw) / a0, (1 - cw) / 2 / a0] : [(1 + cw) / 2 / a0, -(1 + cw) / a0, (1 + cw) / 2 / a0];
    const o = new Float32Array(d.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; o[i] = y; } return o;
  }
  const normaliza = (d, pico = 1) => { let m = 1e-9; for (const x of d) if (Math.abs(x) > m) m = Math.abs(x); for (let i = 0; i < d.length; i++) d[i] *= pico / m; return d; };
  function estalo(corpo, seco) {               // o pano bate: um estalo curto e um eco dele mesmo
    const R = TX, n = Math.floor(.13 * R), d = new Float32Array(n), t2 = entre(.018, .034);
    for (let i = 0; i < n; i++) { const t = i / R, e = Math.exp(-t / .0065) + (t > t2 ? .5 * Math.exp(-(t - t2) / .012) : 0); d[i] = (sorte() * 2 - 1) * e; }
    const g = passa(d, corpo, 1.1, R), a = passa(d, seco, .8, R); for (let i = 0; i < n; i++) d[i] = (g[i] * 1.6 + a[i]) * Math.min(1, i / 40) * Math.min(1, (n - i) / 400); return buffer([normaliza(d, .9)], R);
  }
  function tapas(seg) {                         // vento e água batendo no peito durante o rasante, em laço
    const R = TX, n = Math.floor(seg * R), L = new Float32Array(n), D = new Float32Array(n), g = [], q = Math.round(seg * 8.5);
    for (let k = 0; k < q; k++) g.push([(k + entre(-.28, .28)) / q * n, entre(.35, 1), entre(-.6, .6)]);
    const chi = passa(passa(ruido(seg, 'rosa'), 5200, .7, R), 6400, .6, R), mei = passa(ruido(seg, 'rosa'), 900, .9, R);
    for (const [ini, f, p] of g) for (let j = 0, m = Math.floor(.3 * R); j < m; j++) { const i = (Math.floor(ini) + j + n) % n, t = j / R, at = Math.min(1, j / 90); const v = f * at * (Math.sin(TAU * (62 * t - 60 * t * t)) * .55 * Math.exp(-t / .035) + mei[i] * 5 * Math.exp(-t / .03) + chi[i] * 3.4 * Math.exp(-t / .085)); L[i] += v * (1 - p * .5); D[i] += v * (1 + p * .5); }
    normaliza(L, .8); normaliza(D, .8); return buffer([L, D], R);
  }
  // Corda de náilon: o puxão percorre a corda, perde brilho a cada volta e soa na caixa.
  const cordas = new Map();
  function corda(m) {
    if (cordas.has(m)) return cordas.get(m);
    const R = 32000, f = hz(m), dur = m < 50 ? 2.9 : m < 62 ? 2.3 : 1.7, n = Math.floor(dur * R), per = R / f, brilho = .5, L = Math.floor(per - brilho - .1), fr = per - brilho - L, ap = (1 - fr) / (1 + fr), perda = Math.pow(.001, 1 / (f * dur * (m < 50 ? 1.5 : 1.25)));
    const linha = new Float32Array(L), pos = Math.max(1, Math.floor(L * .19)), o = new Float32Array(n); let lp = 0;
    for (let i = 0; i < L; i++) { lp += .34 * ((sorte() * 2 - 1) - lp); linha[i] = lp; }
    const seco = Float32Array.from(linha); let md = 0; for (let i = 0; i < L; i++) { linha[i] = seco[i] - .82 * seco[(i - pos + L) % L]; md += linha[i]; } for (let i = 0; i < L; i++) linha[i] -= md / L;
    let k = 0, ant = 0, ax = 0, ay = 0; for (let i = 0; i < n; i++) { const x = linha[k], y = (x * (1 - brilho) + ant * brilho) * perda; ant = x; const z = ap * y + ax - ap * ay; ax = y; ay = z; linha[k] = z; o[i] = x; if (++k === L) k = 0; }
    const c1 = passa(o, 104, 3, R), c2 = passa(o, 212, 3.2, R), c3 = passa(o, 430, 2, R); for (let i = 0; i < n; i++) o[i] = (o[i] + c1[i] * 1.5 + c2[i] * 1.1 + c3[i] * .5) * Math.min(1, i / 26) * Math.min(1, (n - i) / 2600);
    const b = buffer([normaliza(o, .8)], R); cordas.set(m, b); return b;
  }
  function sala(seg) {
    const R = C.sampleRate, n = Math.floor(seg * R), ch = [0, 1].map(() => { const d = new Float32Array(n); let lp = 0; for (let i = 0; i < n; i++) { const t = i / R, e = Math.exp(-t / (seg * .22)) * Math.min(1, i / 500), k = .5 - .36 * (i / n); lp += k * ((sorte() * 2 - 1) - lp); d[i] = lp * e; } return d; });
    let e = 0; for (const d of ch) for (const x of d) e += x * x; const g = 1 / Math.sqrt(e / 2); for (const d of ch) for (let i = 0; i < n; i++) d[i] *= g; return buffer(ch, R);
  }
  // Murmúrio de praia: dezesseis pessoas conversando ao longe, sem palavra nenhuma. Renderizado fora do laço do jogo.
  async function gente() {
    const T = 8, R = 24000, Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; if (!Off) return null; const o = new Off(2, T * R, R);
    for (let v = 0; v < 16; v++) {
      const f0 = v < 6 ? entre(105, 145) : v < 12 ? entre(185, 245) : entre(290, 390), os = o.createOscillator(), a = o.createBiquadFilter(), b = o.createBiquadFilter(), g = o.createGain(), lp = o.createBiquadFilter(), p = o.createStereoPanner(), dist = entre(.25, 1);
      os.type = 'sawtooth'; os.frequency.value = f0; a.type = b.type = 'bandpass'; a.Q.value = 5; b.Q.value = 7; lp.type = 'lowpass'; lp.frequency.value = 900 + 2600 * dist; g.gain.value = 0; p.pan.value = entre(-.9, .9);
      os.connect(a).connect(g); os.connect(b).connect(g); g.connect(lp).connect(p).connect(o.destination);
      for (let t = entre(0, 1.6); t < T;) {
        const fim = t + entre(.7, 2.2), pausa = entre(.35, 2.4), canta = entre(.92, 1.12);
        for (let q = t; q < fim; q += entre(.15, .25)) for (const d of q > T - .4 ? [0, -T] : [0]) { const u = Math.max(0, q + d), h = .05 * dist * entre(.5, 1); g.gain.setTargetAtTime(h, u, .025); g.gain.setTargetAtTime(0, u + entre(.07, .13), .035); if (d === 0) { os.frequency.setTargetAtTime(f0 * canta * entre(.9, 1.16), u, .05); a.frequency.setTargetAtTime([310, 420, 560, 700][sorte() * 4 | 0], u, .02); b.frequency.setTargetAtTime([850, 1250, 1750, 2150][sorte() * 4 | 0], u, .02); } }
        t = fim + pausa;
      }
      os.start();
    }
    try { return await o.startRendering(); } catch { return null; }
  }

  // A turma lá embaixo: gente gritando 'eee!' de alegria quando a asa passa. Cada voz entra atrasada, sobe e desce do seu jeito.
  function turma(seg, vozes, sobe) {
    const R = TX / 2, n = Math.floor(seg * R), L = new Float32Array(n), D = new Float32Array(n);
    for (let v = 0; v < vozes; v++) {
      const f0 = v % 3 === 0 ? entre(330, 470) : v % 3 === 1 ? entre(230, 320) : entre(150, 205), ini = entre(.02, .38), dur = entre(.55, .95) * (seg - ini - .12), pan = entre(-.8, .8), forca = entre(.45, 1), i0 = Math.floor(ini * R), m = Math.floor(dur * R), b = new Float32Array(m), sop = entre(.06, .16); let fase = sorte(), lp = 0;
      for (let i = 0; i < m; i++) { const u = i / m, f = f0 * (1 + sobe * Math.sin(Math.PI * Math.min(1, u * 1.5)) - .16 * u + .012 * Math.sin(TAU * 5.4 * i / R + v)); fase = (fase + f / R) % 1; lp += .55 * ((fase * 2 - 1) - lp); b[i] = (lp + (sorte() * 2 - 1) * sop) * Math.sin(Math.PI * Math.pow(u, .55)); }
      const f1 = passa(b, entre(360, 470), 5, R), f2 = passa(b, entre(2050, 2500), 7, R), f3 = passa(b, entre(2900, 3300), 7, R); for (let i = 0; i < m && i0 + i < n; i++) { const x = (f1[i] * 1.5 + f2[i] * 1.1 + f3[i] * .5) * forca; L[i0 + i] += x * (1 - Math.max(0, pan)); D[i0 + i] += x * (1 + Math.min(0, pan)); }
    }
    for (const d of [L, D]) for (let i = 0; i < 250; i++) { d[i] *= i / 250; d[n - 1 - i] *= i / 250; } normaliza(L, .8); normaliza(D, .8); return buffer([L, D], R);
  }
  // Noite no morro: grilos em três alturas e dois sapos que se respondem. Laço longo, sem emenda à vista.
  function bichos(seg) {
    const R = TX / 2, n = Math.floor(seg * R), L = new Float32Array(n), D = new Float32Array(n), soma = (i, x, p) => { const k = ((i % n) + n) % n; L[k] += x * (1 - Math.max(0, p)); D[k] += x * (1 + Math.min(0, p)); };
    for (const [f, p, a, passo] of [[4350, -.6, .5, .62], [4820, .55, .4, .81], [3980, .1, .3, 1.13]]) for (let t = entre(0, .4); t < seg - .3; t += passo * entre(.92, 1.08)) for (let q = 0; q < 3; q++) { const i0 = Math.floor((t + q * .052) * R), m = Math.floor(.036 * R); for (let i = 0; i < m; i++) soma(i0 + i, Math.sin(TAU * f * i / R) * Math.sin(Math.PI * i / m) ** 2 * a, p); }
    for (const [f, p, a, t0] of [[310, -.35, .8, .7], [420, .5, .6, 1.5]]) for (let t = t0; t < seg - 1; t += entre(2.1, 3.4)) { const i0 = Math.floor(t * R), dur = entre(.24, .36), m = Math.floor(dur * R); for (let i = 0; i < m; i++) { const u = i / m, tr = Math.max(0, Math.sin(TAU * 27 * i / R)) ** 2; soma(i0 + i, (Math.sin(TAU * f * (1 + .12 * u) * i / R) + .5 * Math.sin(TAU * f * 2.02 * i / R)) * tr * Math.sin(Math.PI * u) * a, p); } }
    normaliza(L, .7); normaliza(D, .7); return buffer([L, D], R);
  }
  // Caixa de som ao longe: só o grave e a batida atravessam a areia. Levada nossa, dois compassos em laço.
  function caixaDeSom() {
    const R = TX, p = 60 / 97 / 4, n = Math.floor(32 * p * R), d = new Float32Array(n), poe = (q, dur, f) => { const i0 = Math.floor(q * p * R), m = Math.floor(dur * R); for (let i = 0; i < m; i++) d[(i0 + i) % n] += f(i / R, i / m); };
    for (const b of [0, 16]) { for (const q of [0, 6, 8, 14]) poe(b + q, .22, (t, u) => Math.sin(TAU * (52 * t + 26 * (1 - Math.exp(-t * 30)) / 30 * 2)) * Math.exp(-t * 13) * (1 - u) * 1.1); for (const q of [4, 11, 12]) poe(b + q, .12, (t, u) => (sorte() * 2 - 1) * Math.exp(-t * 34) * (1 - u) * .7); }
    [[0, 45], [3, 45], [6, 52], [10, 50], [14, 48], [16, 43], [19, 43], [22, 50], [26, 47], [30, 48]].forEach(([q, m]) => poe(q, .30, (t, u) => Math.sin(TAU * hz(m) * t) * Math.min(1, t * 160) * Math.exp(-t * 4) * (1 - u) * .8)); const o = passa(d, 420, .7, R, 'lp'), h = passa(o, 45, .7, R, 'hp'); return buffer([normaliza(h, .8)], R);
  }
  // Estalinho dos fogos: chuva de faísca seca, que rareia até sumir.
  function estalinho(seg) {
    const R = TX, n = Math.floor(seg * R), L = new Float32Array(n), D = new Float32Array(n); for (let k = 0; k < 190; k++) { const u = Math.pow(sorte(), 1.5), i0 = Math.floor(u * (n - 900)), p = entre(-.8, .8), a = entre(.2, 1) * (1 - u * .8), f = entre(2300, 6200), m = Math.floor(entre(.0025, .008) * R); for (let i = 0; i < m; i++) { const x = Math.sin(TAU * f * i / R + k) * Math.exp(-5 * i / m) * Math.min(1, i / 12) * a; L[i0 + i] += x * (1 - Math.max(0, p)); D[i0 + i] += x * (1 + Math.min(0, p)); } } normaliza(L, .8); normaliza(D, .8); return buffer([L, D], R);
  }

  // Matéria-prima. É conta pesada e o primeiro clique é o "Partiu voar", bem na hora em que a praia aparece. Então ela é feita aos pedaços,
  // enquanto a pessoa olha o título (AudioBuffer não precisa de clique para existir), e o clique só liga os fios.
  const M = {}, RECEITA = [['rosa', () => buffer([ruido(5.3, 'rosa'), ruido(5.3, 'rosa')], TX)], ['marrom', () => buffer([ruido(6.1, 'marrom'), ruido(6.1, 'marrom')], TX)], ['estalos', () => [estalo(190, 1500), estalo(240, 2100), estalo(160, 1150), estalo(300, 2700)]], ['tapas', () => tapas(2.3)],
    ['turma', () => [turma(1.6, 6, .22)]], ['turma2', () => { M.turma.push(turma(1.4, 5, .3)); }], ['festa', () => turma(3, 9, .16)], ['bichos', () => bichos(11.7)], ['caixa', () => caixaDeSom()], ['faisca', () => estalinho(1.7)], ['gente', () => gente()]];
  const NOTAS = () => [...new Set([...Object.values(ACORDES).flat(), 38, 62, 66, 69, 74, 78, 81, ...PRIMA])]; let feitos = 0, notas = null;
  const fazUm = () => { const q = RECEITA[feitos++]; if (q) M[q[0]] = q[1](); }, falta = () => feitos < RECEITA.length;
  // Uma coisa por vez, com folga entre elas; depois das texturas, uma corda do violão de cada vez.
  function adianta() { if (falta()) fazUm(); else { notas ??= NOTAS(); if (!notas.length) return; corda(notas.shift()); } setTimeout(adianta, 28); }
  if (!contexto && typeof AudioBuffer === 'function' && (globalThis.AudioContext || globalThis.webkitAudioContext)) setTimeout(adianta, 500);

  // ------------------------------------------------------------- montagem
  function monta() {
    while (falta()) fazUm();
    const g = (v = 0, para) => { const n = C.createGain(); n.gain.value = v; if (para) n.connect(para); return n; };
    const f = (tipo, freq, q, para) => { const n = C.createBiquadFilter(); n.type = tipo; n.frequency.value = freq; n.Q.value = q; if (para) n.connect(para); return n; };
    const pan = (para) => { const n = C.createStereoPanner(); n.connect(para); return n; };
    const laco = (b, taxa = 1) => { const s = C.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = taxa; s.start(0, sorte() * b.duration); return s; };
    const teto = C.createWaveShaper(), c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < .7 ? a : .7 + .22 * Math.tanh((a - .7) / .22)); } teto.curve = c; teto.connect(C.destination);
    const lim = C.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 7; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .16; lim.connect(teto);
    const folga = g(.7, lim), seco = f('highpass', 28, .7, folga), tudo = g(calado ? 0 : 1, seco), abre = f('lowpass', 2400, .3, tudo), mundo = g(1, abre), perto = g(1, tudo), musica = g(0, tudo);
    const sal = C.createConvolver(); sal.normalize = false; sal.buffer = sala(1.5); const eco = g(.32); eco.connect(sal); const ecoVol = g(1, tudo); sal.connect(ecoVol);
    const rosa = laco(M.rosa), marrom = laco(M.marrom);
    // vento
    const vPan = pan(mundo), v0 = g(0, vPan), v1 = g(0, vPan), v2 = g(0, vPan), b0 = f('lowpass', 170, .5, v0), b1 = f('bandpass', 500, .55, v1), b2 = f('highpass', 2600, .5, v2); marrom.connect(b0); rosa.connect(b1); rosa.connect(b2);
    // linhas: três assobios finos, cada um de uma grossura de linha
    const lin = g(0, vPan), linhas = [2.3, 1.55, 1.12].map((mm, i) => { const q = f('bandpass', 1500, 42 + i * 10, null), h = g([1, .7, .42][i], lin); rosa.connect(q); q.connect(h); return { q, mm }; });
    // bordo de fuga tremendo
    const treme = g(0, vPan), am = g(.5, treme), tb = f('bandpass', 340, 1.1, am), lfo = C.createOscillator(), lg = g(.5, am.gain); lfo.frequency.value = 21; lfo.connect(lg); lfo.start(); rosa.connect(tb);
    // mar: três ondas que não combinam, cada uma no seu lado; chiado de espuma; tapa do rasante
    const ondas = [[-.55, 6.7], [.1, 8.9], [.6, 11.3]].map(([p, per], i) => { const s = pan(mundo); s.pan.value = p; const fundo = g(0, s), esp = g(0, s), q = f('bandpass', 170 + i * 45, .5, fundo), e = f('bandpass', 3300 + i * 700, .55, esp); marrom.connect(q); rosa.connect(q); rosa.connect(e); return { fundo, esp, s, per, fase: sorte() }; });
    const tapa = g(0, mundo), tapaF = laco(M.tapas); tapaF.connect(tapa);
    // variômetro: caixinha pequena, som redondo
    const vario = g(0, null), vf = f('lowpass', 2300, .6, perto), osc = C.createOscillator(); osc.type = 'square'; osc.frequency.value = 600; osc.connect(vario); vario.connect(vf); osc.start();
    const vVol = g(.5, null); vf.disconnect(); vf.connect(vVol); vVol.connect(perto);
    // tapete quente: quatro vozes, duas cordas cada
    const tap = g(0, musica), tapF = f('lowpass', 500, .4, tap); tap.connect(eco); const esqd = [pan(tapF), pan(tapF)]; esqd[0].pan.value = -.45; esqd[1].pan.value = .45;
    const vozes = [50, 57, 61, 66].map((m) => [0, 1].map((i) => { const o = C.createOscillator(), h = g(i ? .05 : .1, esqd[i]); o.type = i ? 'sawtooth' : 'triangle'; o.frequency.value = hz(m); o.detune.value = i ? 7 : -5; o.connect(h); o.start(); return o; }));
    const vio = g(.62, musica), vioF = f('lowpass', 3600, .3, vio); vioF.connect(eco);
    const praia = g(0, mundo);
    // jet-ski: motor de dois tempos com água batendo, sempre ligado e quase sempre calado. Caixa de som e bichos em laço, cada um no seu lugar.
    const jPan = pan(mundo), jet = g(0, jPan), jF = f('lowpass', 900, .8, jet), jo = C.createOscillator(), jo2 = C.createOscillator(), jm = g(.6, jF), jg = g(.4, jm.gain); jo.type = 'sawtooth'; jo2.type = 'square'; jo.frequency.value = 96; jo2.frequency.value = 24; jo.connect(jm); jo2.connect(jg); const jr = f('bandpass', 1500, .7, jF), jrg = g(.5, jr); rosa.connect(jrg); jo.start(); jo2.start();
    const cPan = pan(mundo), caixa = g(0, cPan); laco(M.caixa).connect(caixa); const bicho = g(0, mundo); laco(M.bichos).connect(bicho);
    const fogos = g(1, tudo), fogosF = f('lowpass', 7000, .3, fogos); fogos.connect(eco);
    // o assobio que canta a melodia: um só, com tremor de mão
    const voz = g(0, musica), vozF = f('lowpass', 2600, .5, voz), vo = C.createOscillator(), vo2 = C.createOscillator(), v2g = g(.16, vozF), vib = C.createOscillator(), vibG = g(0, vo.detune); voz.connect(eco); vo.type = 'sine'; vo2.type = 'triangle'; vo.frequency.value = vo2.frequency.value = 440; vib.frequency.value = 5.2; vib.connect(vibG); vibG.connect(vo2.detune); vibG.gain.value = 11; vo.connect(vozF); vo2.connect(v2g); vo.start(); vo2.start(); vib.start();
    const baixoN = g(.9, musica), ritmo = g(.8, musica);
    N = { tudo, abre, mundo, perto, musica, eco, vPan, v0, v1, v2, b1, b2, lin, linhas, treme, lfo, ondas, tapa, tapaF, osc, vario, vVol, tap, tapF, vozes, vioF, praia, jet, jPan, jo, jo2, caixa, cPan, bicho, fogos, fogosF, voz, vo, vo2, baixoN, ritmo, rosa, turma: M.turma, festa: M.festa, faisca: M.faisca, estalos: M.estalos, g, f, pan };
    pronto = Promise.resolve(M.gente).then((b) => { if (b && N) { const s = laco(b); s.connect(praia); N.gente = s; } });
  }

  // ------------------------------------------------------------- toques avulsos
  const agora = () => C.currentTime;
  function toca(b, { quando = agora(), vol = 1, taxa = 1, lado = 0, para = N.perto, ini = 0, dura } = {}) {
    const s = C.createBufferSource(), g = C.createGain(), p = C.createStereoPanner(); s.buffer = b; s.playbackRate.value = taxa; g.gain.value = vol; p.pan.value = limita(lado, -1, 1); s.connect(g).connect(p).connect(para); s.start(quando, ini, dura); return g;
  }
  // Sopro: ruído que passa por um filtro andando. Serve para passagem, mergulho, espuma e pano caindo.
  function sopro({ de = 400, ate = 1600, dura = .7, vol = .2, q = .8, lado0 = 0, lado1 = 0, sobe = .3, tipo = 'bandpass', quando = agora(), para = N.perto }) {
    const s = C.createBufferSource(), g = C.createGain(), p = C.createStereoPanner(), b = C.createBiquadFilter(); s.buffer = N.rosa.buffer; s.loop = true; b.type = tipo; b.Q.value = q;
    b.frequency.setValueAtTime(de, quando); b.frequency.exponentialRampToValueAtTime(ate, quando + dura); p.pan.setValueAtTime(lado0, quando); p.pan.linearRampToValueAtTime(lado1, quando + dura);
    g.gain.setValueAtTime(0, quando); g.gain.linearRampToValueAtTime(vol, quando + dura * sobe); g.gain.setTargetAtTime(0, quando + dura * sobe, dura * (1 - sobe) / 3.2); s.connect(b).connect(g).connect(p).connect(para); s.start(quando, sorte() * 5); s.stop(quando + dura * 1.7);
  }
  function tom({ de = 90, ate = 45, dura = .4, vol = .4, tipo = 'sine', quando = agora(), para = N.perto, ataque = .008 }) {
    const o = C.createOscillator(), g = C.createGain(); o.type = tipo; o.frequency.setValueAtTime(de, quando); o.frequency.exponentialRampToValueAtTime(ate, quando + dura); g.gain.setValueAtTime(0, quando); g.gain.linearRampToValueAtTime(vol, quando + ataque); g.gain.setTargetAtTime(0, quando + ataque, dura / 3.6); o.connect(g).connect(para); o.start(quando); o.stop(quando + dura * 1.8);
  }
  const bate = (q = 1, vol = .3, lado = 0, quando = agora(), para = N.mundo) => { for (let i = 0; i < q; i++) toca(N.estalos[sorte() * 4 | 0], { quando: quando + i * entre(.028, .052), vol: vol * entre(.5, 1), taxa: entre(.75, 1.25), lado: lado + entre(-.3, .3), para }); };
  const violao = (m, vol, quando, lado = -.08) => { const g = toca(corda(m), { quando, vol, lado, para: N.vioF, taxa: 1 + entre(-.0008, .0008) }); return g; };

  function evento(nome, d = {}) {
    if (!N || calado) return; const t = agora(), lado = (d.lado || 0) * .7;
    switch (nome) {
      case 'decolou': tom({ de: 118, ate: 38, dura: .9, vol: .5 }); sopro({ de: 240, ate: 1900, dura: 1.5, vol: .3, sobe: .22 }); bate(3, .35); est.abriu = t; est.musicaEm = t + 3.2; break;
      case 'rasante': sopro({ de: 1500, ate: 420, dura: .9, vol: .2 }); break;
      case 'wingover': sopro({ de: 380, ate: 1250, dura: 1.15, vol: .26, lado0: -lado || .5, lado1: lado || -.5 }); bate(2, .22, lado); break;
      case 'loop': sopro({ de: 300, ate: 1500, dura: 1.3, vol: .3, sobe: .5 }); tom({ de: 70, ate: 120, dura: .8, vol: .18, ataque: .25 }); bate(3, .3); break;
      case 'espiral': sopro({ de: 700, ate: 1000, dura: .9, vol: .16, lado0: lado, lado1: -lado }); break;
      case 'toqueAgua': { const q = .35 + .65 * (d.forca ?? .5); sopro({ de: 5200, ate: 2400, dura: .5, vol: .22 * q, sobe: .06, q: .5 }); sopro({ de: 700, ate: 330, dura: .16, vol: .3 * q, sobe: .08 }); break; }
      case 'toqueAreia': sopro({ de: 1900, ate: 1100, dura: .32, vol: .2, sobe: .08, q: .7 }); tom({ de: 85, ate: 50, dura: .14, vol: .2 }); break;
      case 'quique': tom({ de: 110, ate: 44, dura: .28, vol: .3 + .3 * (d.forca ?? .5) }); bate(5, .5); break;
      case 'agua': sopro({ de: 6200, ate: 520, dura: 1.3, vol: .5, sobe: .03, q: .4 }); tom({ de: 82, ate: 34, dura: .5, vol: .45 }); for (let i = 0; i < 11; i++) { const q = t + .25 + i * entre(.05, .12); tom({ de: entre(260, 520), ate: entre(620, 1100), dura: .07, vol: .035, quando: q }); } bate(3, .3, 0, t + .1); break;
      case 'pousou': { const m = 1 - (d.nota ?? .6); for (let i = 0; i < 3; i++) { sopro({ de: 1300, ate: 700, dura: .2, vol: .15 + .1 * m, sobe: .1, quando: t + i * .27 }); tom({ de: 92, ate: 46, dura: .15, vol: .2 + .2 * m, quando: t + i * .27 }); } sopro({ de: 1700, ate: 260, dura: 1.7, vol: .14, sobe: .3, quando: t + .6 }); bate(6, .22, 0, t + .7); break; }
      case 'pouso': if (d.noAlvo) [[0, 62], [.09, 66], [.18, 69], [.3, 74], [.46, 78]].forEach(([q, m]) => toca(corda(m), { quando: t + .35 + q, vol: .3, para: N.vioF })); break;
      // Carimbo: a madeira bate na mesa, e o violão responde dentro do acorde que está tocando.
      case 'achado': { tom({ de: 190, ate: 74, dura: .1, vol: .5 }); sopro({ de: 1500, ate: 600, dura: .07, vol: .3, sobe: .05 }); const a = est.acorde || ACORDES.D9; [a[2] + 12, a[3] + 12, a[4] + 12].forEach((m, i) => toca(corda(m), { quando: t + .12 + i * .085, vol: .3 - i * .03, lado: .2 * i - .2, para: comMusica ? N.vioF : N.perto })); break; }
      case 'foto': for (const [q, v] of [[0, .4], [.075, .26]]) { sopro({ de: 3600, ate: 2300, dura: .035, vol: v, sobe: .1, quando: t + q, q: .6 }); tom({ de: 420, ate: 180, dura: .03, vol: v * .4, quando: t + q }); } break;
      case 'botao': tom({ de: 240, ate: 130, dura: .07, vol: .16 }); toca(N.estalos[1], { vol: .1, taxa: 1.5 }); break;
      case 'abre': sopro({ de: 500, ate: 1300, dura: .35, vol: .08 }); bate(1, .1, 0, t, N.perto); break;
      case 'conta': toca(corda(74), { vol: .05 }); break;
      // Fogos sem estampido, como os da cidade: o baque é macio e grave, o chiado abre junto e o estalinho vem depois. Tudo chega atrasado pela distância.
      case 'fogo': {
        const dist = d.distancia ?? 300, v = limita((d.tamanho ?? 60) / 75, .3, 1.5) / (1 + Math.pow(dist / 210, 1.3)), q = t + limita(d.atraso ?? dist / 343, 0, 3), l = limita((d.lado || 0) * .8, -.8, .8); est.fogos = est.fogos.filter((x) => x > t); if (v < .03 || est.fogos.length > (v > .4 ? 13 : 7)) break; est.fogos.push(q + 1.3);
        tom({ de: 76, ate: 37, dura: .55, vol: .46 * v, quando: q, para: N.fogosF, ataque: .024 }); sopro({ de: 820, ate: 210, dura: .55, vol: .2 * v, sobe: .09, q: .45, quando: q, lado0: l, lado1: l, para: N.fogosF });
        sopro({ de: 5600, ate: 2500, dura: 1.35, vol: .1 * v, sobe: .14, q: .4, quando: q + .06, lado0: l, lado1: l * .6, para: N.fogosF }); if (/cris|palm|chor|casc|pisca|estal|fina|cora/i.test(d.qual || '') || sorte() < .4) toca(N.faisca, { quando: q + entre(.32, .6), vol: .19 * v, taxa: entre(.85, 1.2), lado: l, para: N.fogosF }); break;
      }
      case 'subida': { const v = .06 / (1 + (d.distancia ?? 300) / 140), q = t + limita((d.distancia ?? 300) / 343, 0, 2.5); if (v < .008 || est.sobe > t - .22) break; est.sobe = t; sopro({ de: 900, ate: 2600, dura: 1.15, vol: v, sobe: .5, q: 7, quando: q, para: N.fogosF }); break; }
      case 'virada': toca(N.festa, { quando: t + .25, vol: .5, para: N.perto }); for (const [q, v] of [[2.6, .34], [5.4, .28], [9.5, .22]]) toca(N.festa, { quando: t + q, vol: v, taxa: entre(.92, 1.06), lado: entre(-.4, .4), para: N.perto }); break;
      case 'vibe': if (d.chave === 'torres' || d.chave === 'pedra') sopro({ de: 900, ate: 300, dura: .55, vol: .26, lado0: -.8, lado1: .8 }); break;
    }
  }

  // ------------------------------------------------------------- laço
  const est = { v: 0, vario: 0, bip: 0, afunda: 0, pano: 0, abriu: -1, musicaEm: 1e9, passo: 0, proximo: 0, parte: 'b', fila: [], acorde: null, dedo: 0, cordaDe: [], apito: 14, crianca: 6, bola: 3, acum: 1, t: 0, sol: 0, passada: 0, quente: 0, T: 0, mata: 0, turma: 2, vende: 5, fogos: [], sobe: -9, cena: null, parteDe: null, compasso: 0, conta: 0, festa: 0, funda: 0 };
  const vai = (p, v, tau) => p.setTargetAtTime(v, agora(), tau);

  function atualiza(dt, E, extra = {}) {
    est.T = extra.T ?? est.T; if (!N || !E || calado || parado) return; est.t += dt; est.acum += dt; est.ouvinte = E.pos;
    const ar = E.modo === 'voando', v = E.v || 0; est.vario += ((E.vario || 0) - est.vario) * (1 - Math.exp(-dt / .22));
    bipa(E, ar); if (comMusica) toque(E, ar); panos(dt, E, ar, v);
    if (est.acum < .036) return; const pas = est.acum; est.acum = 0;            // os botões da mesa giram 27 vezes por segundo, chega

    const ras = E.rasante || 0, tb = E.turbulencia ?? Math.min(1, Math.abs((E.g || 1) - 1) * .4), y = Math.max(0, E.pos.y), h = Math.max(0, E.altSolo ?? y), m = extra.margem ?? (E.sobreAgua ? -40 : 60), t = est.t;
    const raj = .5 + .28 * Math.sin(t * .83 + 1.7 * Math.sin(t * .31)) + .22 * Math.sin(t * 2.3 + 2 * Math.sin(t * .71)), va = Math.max(v, 3.2 + 2.2 * raj), k = va / 25;
    const dentro = extra.dentro ? .78 : 1;
    vai(N.v0.gain, .62 * Math.pow(k, 1.7) * (.7 + .5 * raj + tb * .6) + ras * .16, .07); vai(N.v1.gain, .50 * Math.pow(k, 1.5) * (.8 + .3 * raj) * dentro, .06); vai(N.v2.gain, .34 * Math.pow(k, 2.5) * (.8 + .3 * raj) * dentro, .06);
    vai(N.b1.frequency, 240 + 30 * va + 90 * raj, .08); vai(N.b2.frequency, 2100 + 50 * va, .1);
    vai(N.vPan.pan, limita(Math.sin(E.inclina || 0) * .62, -.7, .7), .09);
    vai(N.lin.gain, ar ? 1.5 * Math.pow(limita((va - 8) / 24, 0, 1), 1.6) * (.6 + .4 * raj) * (1 - ras * .4) : 0, .12); for (const l of N.linhas) vai(l.q.frequency, limita(200 * va / l.mm * (1 + .012 * Math.sin(t * 6.1 + l.mm * 3)), 300, 7000), .07);
    const fr = Math.min(1, (E.freioE || 0) * .5 + (E.freioD || 0) * .5), arruma = E.modo === 'correndo' ? .5 : E.modo === 'pronto' ? .12 + .1 * raj : 0; vai(N.treme.gain, ar ? .05 + .42 * tb + .16 * fr * k : arruma, .08); vai(N.lfo.frequency, 13 + va * .55 + tb * 9, .1);

    // Onde a gente está na praia e a que horas. No Maluf a onda bate mais forte; perto da Península a água dorme.
    const T = est.T, noite = suave(112, 150, T), virou = suave(168, 184, T) * suave(300, 262, T), z = E.pos.z, fr_ = limita(trecho(z), -.2, 1.2), marF = comp ? 1.22 - .62 * suave(.08, .92, fr_) : 1, vh0 = Math.hypot(E.vel?.x || 0, E.vel?.z || 0) || 1, fx = (E.vel?.x || 0) / vh0, fz = (E.vel?.z || -1) / vh0;
    const dali = (dx, dz) => { const d = Math.hypot(dx, dz, y); return [d, limita((-dx * fz + dz * fx) / Math.max(d, 8), -.9, .9)]; };          // distância e lado de uma fonte, vista de quem voa
    // Mar: a distância é até a arrebentação, não até a água de baixo.
    const D = Math.hypot(Math.max(0, Math.abs(m + 12) - 14), y), longe = marF / Math.pow(1 + D / 60, 1.15), junto = marF / Math.pow(1 + D / 20, 1.8), fundo = (E.sobreAgua ? suave(50, 3, h) * .16 : 0);
    for (const o of N.ondas) { const f = (t / o.per + o.fase) % 1, quebra = f < .22 ? suave(0, .22, f) : Math.exp(-(f - .22) * 4.4), esp = f < .26 ? suave(.1, .26, f) * .7 : Math.exp(-(f - .26) * 2.7); vai(o.fundo.gain, (1.25 * quebra + .22) * longe + fundo, .12); vai(o.esp.gain, (.36 * esp + .03) * junto + fundo * .22, .12); }
    vai(N.tapa.gain, ras * (E.sobreAgua ? .5 : .3) * suave(8, 20, v) + (E.agua ? .16 : 0), .09); vai(N.tapaF.playbackRate, limita(.55 + v / 34, .5, 1.6), .15);
    // Gente: só embaixo e perto da areia. De noite a criançada vai dormir e a festa chega.
    const areia = suave(60, 10, h) * suave(-95, -5, m) * suave(150, 40, m); vai(N.praia.gain, areia * (.95 - .3 * noite + .55 * virou) * (1 - ras * .35), .3); if (areia > .12) vida(pas, areia, noite, fr_);
    // Caixa de som num quiosque: três na praia, soa o mais perto. Jet-ski na água calma da Península, até o sol se pôr.
    if (comp) {
      let melhor = [1e9, 0]; for (const k of [.24, .5, .77]) { const q = dali(46 - m, zDe(k) - z); if (q[0] < melhor[0]) melhor = q; } vai(N.caixa.gain, (.30 + .22 * noite) / (1 + Math.pow(melhor[0] / 26, 1.9)) * suave(75, 40, h), .25); vai(N.cPan.pan, melhor[1], .2);
      const acel = .5 + .5 * Math.sin(t * .47 + 2 * Math.sin(t * .19)), j = dali(-78 - m + 26 * Math.sin(t * .21), zDe(.88) + 70 * Math.sin(t * .13) - z); vai(N.jet.gain, (1 - noite) * (.10 + .16 * acel) / (1 + Math.pow(j[0] / 48, 1.8)), .2); vai(N.jPan.pan, j[1], .2); vai(N.jo.frequency, 74 + 66 * acel, .25); vai(N.jo2.frequency, 19 + 15 * acel, .25);
    }
    // Grilo e sapo: de noite, com mata perto dos pés.
    est.mata += (Math.max((extra.mata || 0) * suave(85, 14, h), !ar && y > 30 ? .8 : 0) - est.mata) * (1 - Math.exp(-pas / .9)); vai(N.bicho.gain, .34 * noite * est.mata, .4);
    // Passou baixo em cima da turma: 'eee!'
    est.turma -= pas; if (ar && est.turma < 0 && m > -9 && m < 78 && h < 15 && v > 8) { est.turma = entre(6.5, 11); toca(N.turma[sorte() * 2 | 0], { quando: agora() + .1, vol: .42 * suave(17, 5, h), taxa: entre(.94, 1.09), lado: entre(-.7, .7), para: N.mundo }); }
    // O som abre quando o pé sai do chão e fecha de leve quando a água chega perto.
    const aberto = ar ? (ras > .3 ? 9500 : 18500) : E.modo === 'correndo' ? 1100 : E.modo === 'agua' ? 1300 : 5200; vai(N.abre.frequency, aberto, ar ? .28 : .35);
    // Música: respira com a altura, some um pouco no rasante e segue o relógio do dia.
    const sh = Math.hypot(sol[0], sol.at(-1)), contra = T < 100 ? .55 * suave(.8, .99, (fx * sol[0] + fz * sol.at(-1)) / sh) : 0, so = extra.sol0 ?? Math.max(contra, suave(58, 84, T) * suave(114, 101, T)); est.sol += (so - est.sol) * (1 - Math.exp(-pas / 2.5));
    est.festa += ((T >= 185 ? suave(272, 258, T) : 0) - est.festa) * (1 - Math.exp(-pas / .25)); est.funda += (suave(103, 126, T) * (T < 185 ? 1 : 0) - est.funda) * (1 - Math.exp(-pas / 1.2)); const preso = est.cena === 'segura' ? suave(175, 185, T) : 0;
    const alto = suave(6, 130, y), liga = comMusica && est.passo > 0 ? 1 : 0; est.quente += ((liga && (est.passo > 60 || T > 172) ? 1 : 0) - est.quente) * (1 - Math.exp(-pas / (T > 172 ? 1.2 : 4)));
    const prende = T > 184.5 && T < 185;                       // meio segundo sem ar antes da meia-noite: é o silêncio que faz a explosão
    vai(N.musica.gain, prende ? 0 : liga * (ar ? .8 - .3 * ras : E.modo === 'pousado' ? .85 : .5) * (1 + .45 * est.festa) * (est.cena === 'segura' ? .62 : 1), prende || (T >= 185 && T < 186) ? .04 : .5); vai(N.tap.gain, est.quente * (.4 + .5 * alto + .35 * est.sol + .25 * est.funda + .12 * preso + .35 * est.festa) * (1 - .55 * ras), .7);
    vai(N.tapF.frequency, (330 + 620 * alto) * (1 - .45 * est.funda) + 1500 * est.sol + 1700 * preso * preso + 1100 * est.festa, preso ? .3 : .8); vai(N.vioF.frequency, 2600 + 1500 * alto + 1800 * est.sol + 1400 * est.festa - 900 * est.funda, .5);
  }

  // Variômetro: sobe de tom e de pressa com a subida; afundando muito, um grave comprido.
  function bipa(E, ar) {
    const t = agora(), v = est.vario; if (t < est.bip - .02) return; if (!ar) { est.bip = t; return; }
    const G = N.vario.gain, F = N.osc.frequency, calmo = 1 - .5 * (E.rasante || 0);
    if (v > .3) { const c = limita(v, .3, 9), per = .62 * Math.exp(-c * .24) + .085, q = Math.max(t, est.bip) + .012, f = 470 * Math.pow(2, Math.min(c, 7) * .21), lig = per * .46; F.setValueAtTime(f, q); F.linearRampToValueAtTime(f * 1.03, q + lig); G.setValueAtTime(0, q); G.linearRampToValueAtTime(.17 * calmo, q + .007); G.setValueAtTime(.17 * calmo, q + lig - .012); G.linearRampToValueAtTime(0, q + lig); est.bip = q + per; }
    else if (v < -4.2 && t > est.afunda) { const q = t + .02, f = limita(275 + (v + 4.2) * 9, 165, 275); F.setValueAtTime(f, q); F.linearRampToValueAtTime(f * .84, q + .75); G.setValueAtTime(0, q); G.linearRampToValueAtTime(.10 * calmo, q + .05); G.setValueAtTime(.10 * calmo, q + .62); G.linearRampToValueAtTime(0, q + .78); est.bip = q + .8; est.afunda = q + 2.1; }
  }
  // O pano estala mais no ar mexido; na corrida, os passos.
  function panos(dt, E, ar, v) {
    const tb = E.turbulencia ?? 0, taxa = ar ? .12 + 7 * tb * tb + 10 * (E.chacoalho || 0) : E.modo === 'correndo' ? 7 : E.modo === 'pronto' ? .35 : 0; est.pano -= dt * taxa; if (est.pano < 0) { est.pano = -Math.log(1 - sorte() * .98); bate(1 + (sorte() * 2.4 | 0), (ar ? .1 + .34 * tb : .2) * (E.modo === 'pronto' ? .35 : 1), entre(-.5, .5)); }
    if (E.modo === 'correndo' || (E.modo === 'pousado' && v > 1)) { est.passada += v * dt; if (est.passada > 1.25) { est.passada = 0; tom({ de: 96, ate: 48, dura: .13, vol: .24, para: N.mundo }); sopro({ de: 1500, ate: 800, dura: .11, vol: .16, sobe: .1, para: N.mundo }); } }
  }
  // Coisas de praia que não podem se repetir em laço: frescobol, criança, apito.
  function vida(dt, a, noite = 0, onde = .5) {
    const t = agora() + .05, dia = 1 - noite, quadra = comp ? Math.exp(-(((onde - .46) / .2) ** 2)) : 1; est.bola -= dt * dia * (.5 + quadra); est.crianca -= dt * dia; est.apito -= dt * dia * (.35 + 1.1 * quadra); est.vende -= dt * dia;
    if (est.bola < 0) { const n = 4 + (sorte() * 7 | 0), l = entre(-.8, .8), p = entre(.5, .62); est.bola = n * p + entre(3, 8); for (let i = 0; i < n; i++) { const q = t + i * p + entre(-.03, .03), f = i % 2 ? 620 : 540; tom({ de: f, ate: f * .72, dura: .05, vol: .055 * a, quando: q, tipo: 'triangle', para: N.praia, ataque: .002 }); toca(N.estalos[2], { quando: q, vol: .035 * a, taxa: 1.9, lado: l, para: N.praia }); } }
    if (est.crianca < 0) { est.crianca = entre(5, 13); const n = 1 + (sorte() * 3 | 0), b = entre(430, 640), o = C.createOscillator(), g = N.g(0), f1 = N.f('bandpass', 950, 3), f2 = N.f('bandpass', 2700, 5), p = N.pan(N.praia); p.pan.value = entre(-.9, .9); o.type = 'sawtooth'; o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(p); g.connect(N.eco); let q = t; o.frequency.setValueAtTime(b, q); for (let i = 0; i < n; i++) { const d = entre(.14, .34); o.frequency.linearRampToValueAtTime(b * entre(1.15, 1.5), q + d * .4); o.frequency.linearRampToValueAtTime(b * entre(.85, 1), q + d); g.gain.setTargetAtTime(.028 * a, q, .02); g.gain.setTargetAtTime(0, q + d * .7, .05); q += d + entre(.06, .2); } o.start(t); o.stop(q + .4); }
    // Vendedor: um pregão cantado sem palavra nenhuma, duas ou três notas que escorregam, indo embora.
    if (est.vende < 0) { est.vende = entre(11, 21); const b = entre(150, 205), o = C.createOscillator(), g = N.g(0), f1 = N.f('bandpass', 480, 4), f2 = N.f('bandpass', 1050, 6), p = N.pan(N.praia), l = entre(-.8, .8); o.type = 'sawtooth'; p.pan.setValueAtTime(l, t); p.pan.linearRampToValueAtTime(-l * .3, t + 2.6); o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(p); g.connect(N.eco); let q = t; o.frequency.setValueAtTime(b, q); for (const [k, d, v1, v2] of [[1.5, .34, 480, 1000], [1.33, .62, 640, 1180], [1, .85, 400, 820]]) { o.frequency.setTargetAtTime(b * k, q, .05); f1.frequency.setTargetAtTime(v1, q, .06); f2.frequency.setTargetAtTime(v2, q, .06); g.gain.setTargetAtTime(.075 * a, q, .05); g.gain.setTargetAtTime(.02 * a, q + d * .82, .05); q += d; } g.gain.setTargetAtTime(0, q, .1); o.start(t); o.stop(q + .8); }
    if (est.apito < 0) { est.apito = entre(16, 34); const o = C.createOscillator(), g = N.g(0), l = C.createOscillator(), lg = N.g(150), p = N.pan(N.praia); p.pan.value = entre(-.8, .8); o.frequency.value = 2780; l.frequency.value = 31; l.connect(lg); lg.connect(o.frequency); o.connect(g); g.connect(p); g.connect(N.eco); [[0, .16], [.27, .42]].forEach(([q, d]) => { g.gain.setTargetAtTime(.014 * a, t + q, .012); g.gain.setTargetAtTime(0, t + q + d, .03); }); o.start(t); l.start(t); o.stop(t + 1.2); l.stop(t + 1.2); }
  }
  // A banda. Agenda um pouquinho à frente, sempre dentro do compasso, e a cena vem do relógio do dia.
  const PASSO = 60 / 81 / 4, cenaDe = (T) => (T < 64 ? 'ouro' : T < 107 ? 'poente' : T < 174.6 ? 'azul' : T < 185 ? 'segura' : T < 262 ? 'festa' : 'calma');
  const acordeNo = (a, quando, tau = .22, grave = false) => [a[0] + (grave ? (a[0] >= 45 ? -12 : 0) : a[0] < 45 ? 12 : 0), a[1], a[2], a[4]].forEach((m, i) => N.vozes[i].forEach((o) => o.frequency.setTargetAtTime(hz(m), quando, tau)));
  function canta(m, quando, dura, vol) { const G = N.voz.gain; N.vo.frequency.setTargetAtTime(hz(m), quando, .018); N.vo2.frequency.setTargetAtTime(hz(m), quando, .018); G.setTargetAtTime(vol, quando, .05); G.setTargetAtTime(0, quando + dura * .86, .09); }
  function corta(quando) { for (const c of est.cordaDe) c?.gain.setTargetAtTime(0, quando, .22); est.cordaDe = []; }
  // Contagem: o acorde fica preso sem resolver, o ar vai abrindo e um coração bate de segundo em segundo.
  function segura(t) { corta(t); est.acorde = ACORDES.A7s; acordeNo([45, 52, 55, 62, 66], t, .3); sopro({ de: 260, ate: 3400, dura: Math.max(.5, 184.6 - est.T), vol: .06, sobe: .96, q: .9, quando: t, para: N.musica }); est.conta = 99; }
  // Meia-noite: resolve em ré, todo mundo junto.
  function solta(t) { est.fila = [...PARTES.festa]; est.parteDe = 'festa'; est.compasso = 0; est.passo = Math.max(64, Math.ceil(est.passo / 16) * 16); est.proximo = t + .02; const a = ACORDES.D9; for (const [i, m] of [38, 50, 57, 62, 66, 69, 74, 78].entries()) toca(corda(m), { quando: t + .02 + i * .013, vol: .5, lado: (i - 3.5) * .12, para: N.vioF }); est.acorde = a; tom({ de: 96, ate: 40, dura: .8, vol: .5, quando: t + .02, para: N.ritmo, ataque: .006 }); sopro({ de: 7600, ate: 3600, dura: 1.9, vol: .12, sobe: .02, q: .3, quando: t + .02, para: N.ritmo }); }
  function toque(E, ar) {
    const t = agora(), c = cenaDe(est.T); if (est.passo === 0) { if (t < est.musicaEm || !ar) return; est.proximo = t + .06; }
    if (c !== est.cena) { const era = est.cena; est.cena = c; if (c === 'segura') segura(t); else if (c === 'festa' && (era === 'segura' || est.T < 187)) solta(t); }
    if (c === 'segura') { est.passo ||= 1; const n = Math.ceil(185 - est.T - 1e-3); if (n !== est.conta && n > 0) { est.conta = n; const f = 1 + (10 - Math.min(n, 10)) * .06; tom({ de: 74 * f, ate: 42, dura: .22, vol: .34, quando: t + .01, para: N.ritmo }); tom({ de: 66 * f, ate: 40, dura: .2, vol: .2, quando: t + .22, para: N.ritmo }); toca(corda(n > 5 ? 74 : 81), { quando: t + .01, vol: .2, para: N.vioF }); } est.proximo = t + .05; return; }
    if (est.proximo < t - .4) est.proximo = t + .05;
    while (est.proximo < t + .16) {
      const q = est.passo % 16, P = est.proximo;
      if (q === 0) {
        if (!est.fila.length || est.parteDe !== c) { est.parte = c === 'festa' || c === 'azul' ? c : c === 'poente' ? (est.parteDe === c && est.parte === 'c' ? 'b' : 'c') : est.parte === 'a' ? 'b' : 'a'; est.parteDe = c; est.fila = [...PARTES[est.parte]]; est.compasso = 0; }
        est.acorde = ACORDES[est.fila.shift()]; const r = E.rasante || 0; est.dedo = c === 'festa' ? 5 : r > .5 ? 3 : c === 'azul' ? (sorte() < .6 ? 4 : 3) : est.passo < 32 ? 3 : c === 'poente' ? (sorte() < .6 ? 2 : 0) : sorte() * 2 | 0;
        acordeNo(est.acorde, P, .22, c === 'azul'); est.solta = c !== 'festa' && sorte() < .25 + .35 * est.sol ? [2, 6, 10, 14].filter(() => sorte() < .45) : [];
        for (const [st, m, len] of CANTO[est.parte]?.[est.compasso] || []) canta(m, P + st * PASSO, len * PASSO, c === 'festa' ? .15 : .115); est.compasso++;
      }
      for (const [onde, ...vz] of DEDOS[est.dedo]) if (onde === q) vz.forEach((i, j) => {
        const quando = P + entre(0, .012) + j * .011, forte = (i === 0 ? .74 : i === 1 ? .56 : .5) * (q === 0 ? 1.1 : q % 4 === 0 ? 1 : .86) * entre(.82, 1.08) * (c === 'festa' ? .72 : 1), ant = est.cordaDe[i];
        if (ant) ant.gain.setTargetAtTime(0, quando, .025); est.cordaDe[i] = violao(est.acorde[i], forte, quando, (i - 2) * .09);
      });
      if (est.solta?.includes(q)) { const perto = PRIMA.filter((m) => est.acorde.some((x) => (m - x) % 12 === 0 || (m - x) % 12 === 2)); violao(perto[sorte() * perto.length | 0] || 74, entre(.3, .42), P + .004, .22); }
      if (c === 'festa') {                                       // pé, palma, chocalho e baixo: festa de praia, não de boate
        const raiz = est.acorde[0] > 45 ? est.acorde[0] - 12 : est.acorde[0]; if (q === 0 || q === 8 || q === 14) tom({ de: 92, ate: 42, dura: .24, vol: q === 14 ? .22 : .34, quando: P, para: N.ritmo, ataque: .005 }); if (q === 4 || q === 12) toca(N.estalos[1], { quando: P, vol: .26, taxa: 1.35, para: N.ritmo }); if (q % 2 === 0) sopro({ de: 7200, ate: 6200, dura: .055, vol: q % 4 === 2 ? .06 : .035, sobe: .2, q: .5, quando: P, para: N.ritmo }); for (const [o, m] of [[0, 0], [6, 0], [8, 7], [11, 12], [14, 7]]) if (o === q) tom({ de: hz(raiz + m), ate: hz(raiz + m) * .995, dura: .3, vol: .34, quando: P, para: N.baixoN, tipo: 'triangle', ataque: .012 });
      } else if (c === 'poente' && q % 8 === 0) tom({ de: hz(est.acorde[0] > 45 ? est.acorde[0] - 12 : est.acorde[0]), ate: hz(est.acorde[0] > 45 ? est.acorde[0] - 12 : est.acorde[0]) * .997, dura: .9, vol: q ? .13 : .2, quando: P, para: N.baixoN, ataque: .03 });
      est.passo++; est.proximo += PASSO;
    }
  }

  const acorda = () => { if (C?.state !== 'running' && C?.resume && !calado && !parado) C.resume().catch(() => {}); };
  return {
    get contexto() { return C; }, get mudo_() { return calado; }, get comMusica() { return comMusica; }, get nos() { return N; },
    // Chamar dentro do toque ou da tecla. Pode chamar de novo: só acorda.
    async inicia() {
      if (!N) {
        if (!C) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return false; C = new A({ latencyHint: 'interactive' }); }
        monta(); const d = globalThis.document; d?.addEventListener?.('visibilitychange', () => { if (d.hidden) C.suspend?.(); else acorda(); });
        for (const e of ['pointerup', 'keydown', 'touchend']) d?.addEventListener?.(e, acorda, { passive: true });
        if (!contexto && !notas) setTimeout(adianta, 60);
      }
      acorda(); if (contexto) await pronto; return true;
    },
    atualiza, evento, get esperando() { return !!C && C.state === 'suspended' && !calado && !parado; },
    // O mesmo fogo, para quem só tem a posição: a distância e o atraso saem daqui.
    fogo(p, R, qual, de = est.ouvinte) { const x = p.x - (de?.x || 0), y = p.y - (de?.y || 0), z = p.z - (de?.z || 0); evento('fogo', { distancia: Math.hypot(x, y, z), tamanho: R, qual }); }, sobe(p, seg, de = est.ouvinte) { evento('subida', { distancia: Math.hypot(p.x - (de?.x || 0), p.y - (de?.y || 0), p.z - (de?.z || 0)) }); void seg; },
    mudo(m = !calado) { calado = !!m; if (N) { N.tudo.gain.cancelScheduledValues(agora()); N.tudo.gain.setTargetAtTime(calado ? 0 : 1, agora(), .05); if (calado) { if (!contexto) setTimeout(() => { if (calado) C.suspend?.(); }, 350); } else acorda(); } return calado; },
    musica(m = !comMusica) { comMusica = !!m; if (N && !comMusica) N.musica.gain.setTargetAtTime(0, agora(), .25); if (comMusica && est.passo) est.proximo = 0; return comMusica; },
    pausa(p) { parado = !!p; if (!N) return; N.tudo.gain.setTargetAtTime(calado ? 0 : p ? .16 : 1, agora(), .12); if (!p) acorda(); },
    recomeca() { if (N) { corta(agora()); N.voz.gain.cancelScheduledValues(agora()); N.voz.gain.setTargetAtTime(0, agora(), .1); } est.passo = 0; est.musicaEm = 1e9; est.quente = est.festa = est.funda = est.sol = 0; est.cena = est.parteDe = null; est.parte = 'b'; est.fila = []; est.fogos = []; est.turma = 2; if (N) N.musica.gain.setTargetAtTime(0, agora(), .6); },
  };
}
