// voo.js: a física do parapente. Sem three, sem DOM, sem sorteio: os mesmos comandos dão sempre o mesmo voo.
// Quadro do mundo: x para a terra, y para cima, frente em -z. proa 0 olha para -z e cresce virando para +x.
// O modelo é de energia: a asa pede uma velocidade, o nariz baixa ou sobe para achar essa velocidade,
// e a carga da curva sai da inclinação. É assim que mergulho vira subida sem ninguém programar a subida.

export const GRAV = 9.81;
const GRAU = Math.PI / 180, VOLTA = Math.PI * 2;

// A praia tem 1 km no lugar de 5, então o voo anda mais depressa que um parapente de verdade. O instrumento mostra a velocidade que a asa teria:
// 24 km/h no freio, 38 no planeio, 57 acelerada, até uns 95 no fundo do mergulho ou da espiral.
const ESCALA = [[0, 0], [8.2, 24], [14.2, 38], [24.5, 57], [42, 91], [47, 95]];
export const velocimetro = (v) => { let i = 1; while (i < ESCALA.length - 1 && ESCALA[i][0] < v) i++; const [a, b] = ESCALA[i - 1], [c, d] = ESCALA[i]; return Math.min(95, Math.max(0, b + (d - b) * (v - a) / (c - a))); };

// Tudo o que muda a sensação mora aqui. Velocidades em m/s, ângulos em graus, tempos em segundos.
// Lugar nenhum mora aqui: relevo, térmicas, vento e área entram por parâmetro.
//
//   const voo = vooNoMapa({ terreno, lugares, obstaculo });   // rampa, térmicas, vento e área tirados dos dados do mapa
//   voo.reinicia(voo.rampa);                                  // de pé na rampa, asa aberta
//   voo.relogio(ctx.dia.T, ctx.virada);                       // o ar muda com a noite e com os fogos
//   voo.passo(dt, comandos.le(dt)); voo.estado; voo.eventos;  // qualquer dt; eventos é uma fila para esvaziar a cada quadro
export const AJUSTE = {
  cruzeiro: 14.2, acelerado: 24.5, mergulho: 42, lento: 8.2,
  planeio: 8.0,                     // metros para a frente por metro perdido, no cruzeiro: da rampa à areia dá um passeio de uns 80 s
  giro: 50, giroRapido: 36,         // graus por segundo com o comando todo, no cruzeiro e no mergulho
  rolaMax: 300,                     // graus por segundo; acima disso a asa chicoteia
  pega: .034, rola: .058,           // atraso do comando e da asa ao entrar na curva
  solta: .075, nivela: .20,         // os mesmos ao soltar: mais macio
  espera: .55, enrola: 1.8,         // lado e manobra seguros juntos: quanto até começar a espiral, quanto leva para fechar
  inclinaMax: 76, giroEspiral: 112, inclinaWing: 114,
  balanco: 4.3, embala: .52, desenho: 56, // pêndulo do wingover: segundos por ida e volta, força de cada troca de lado, graus de sobe e desce
  nariz: 3.2,                       // graus de nariz por m/s que falta ou sobra
  colchao: 6.5, peMolhado: 1.18, peSeco: 2.0,
  peito: 1.30,                      // altura do peito de quem está em pé
};

const limita = (x, a, b) => (x < a ? a : x > b ? b : x);
const mistura = (a, b, t) => a + (b - a) * t;
const suave = (a, b, x) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const segue = (dt, tau) => 1 - Math.exp(-dt / tau);
const num = (x, d = 0) => (Number.isFinite(x) ? x : d);
const volta = (a) => { a = (a + Math.PI) % VOLTA; return (a < 0 ? a + VOLTA : a) - Math.PI; };
const sinal = (x) => (x < 0 ? -1 : 1);

/*
  altura(x, z)            relevo em metros; no mar pode vir negativo ou zero
  margem(x, z)            distância com sinal até a linha d'água, positiva em terra (opcional)
  obstaculo(x, y, z, r)   null se livre; senão { nx, ny, nz, fundo, tipo? } com a normal para fora (ou null no lugar da função). Pode reaproveitar o objeto
  fileira(x, z)           altura média dos prédios logo atrás daquele ponto (opcional; sem ela sai da margem)
  vento                   { x, z, deriva } em m/s, para onde sopra; deriva é quanto dele arrasta a asa. Sem nada: sudeste
  termicas                [{ x, z, raio, forca, topo }]; voo.clima e voo.anoitece(noite, extras) mudam a força durante o voo
  area                    { x, z, raio, borda, teto }: a volta começa a raio metros do centro e manda de vez em raio + borda
  orla                    { fora, dentro, altura, forca, noite }: faixa de subida na frente das casas, medida da linha d'água; de dia ela só alonga o
                          planeio (quem não sabe de nada pousa na areia), de noite a brisa firma e segura quem anda por cima da praia
*/
export function criaVoo({ altura, margem = null, obstaculo = null, fileira = null, vento, termicas, area, orla, ajuste } = {}) {
  const A = { ...AJUSTE, ...ajuste };
  const W = { x: 4.6, z: -3.2, deriva: .25, ...vento };
  const U = Math.hypot(W.x, W.z), ux = U > .01 ? W.x / U : 1, uz = U > .01 ? W.z / U : 0;
  const R = { x: 0, z: 0, raio: 1100, borda: 260, teto: 420, ...area };
  const O = { fora: 85, dentro: 80, altura: 17, forca: .7, noite: 2.75, ...orla };
  const T = (termicas || []).map((t) => ({ raio: 80, forca: 4.5, topo: R.teto - 90, ...t }));

  // O tempo muda no meio do voo. termica e encosta multiplicam o que sobe; extras são colunas passageiras (o ar quente em cima das balsas).
  const clima = { termica: 1, encosta: 1, orla: 0, extras: [] };
  // Atalho: noite de 0 a 1 enfraquece a térmica e firma a brisa na encosta e na fileira de prédios.
  function anoitece(noite = 0, extras = clima.extras) { clima.termica = 1 - .82 * limita(num(noite), 0, 1); clima.encosta = 1 + .16 * limita(num(noite), 0, 1); clima.orla = limita(num(noite), 0, 1); clima.extras = extras || []; }

  const eventos = [];
  const E = {
    pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 },
    proa: 0, inclina: 0, arfa: 0, giroV: 0, v: 0, vario: 0, kmh: 0,   // kmh: o que o instrumento mostra (ver velocimetro)
    freioE: 0, freioD: 0, acel: 0, altSolo: 0, sobreAgua: false,
    modo: 'pronto', energia: 0, g: 1, rasante: 0, termica: 0, manobraAtual: null, combo: 0,
    // Daqui para baixo é o que a asa, a câmera e os efeitos pedem além do combinado.
    gama: 0,            // ângulo da trajetória no ar, para cima positivo; passa de meia volta no loop
    mergulho: 0,        // 0 a 1, quanto o nariz foi mandado para baixo além do acelerado
    enrola: 0,          // 0 a 1, quanto a espiral já fechou
    ar: 0,              // m/s do ar que sobe ali
    turbulencia: 0,     // 0 a 1
    chacoalho: 0,       // 0 a 1, pancada recente
    asaSobe: 0,         // 0 a asa no chão atrás do piloto, 1 a asa em cima da cabeça
    rampa: 0,           // inclinação do chão na direção da proa, rad
    voltando: 0,        // 0 a 1, quanto o vento da borda está mandando na proa
    tempo: 0,           // segundos no modo atual
    corrida: 0,         // metros corridos no chão, para a passada
    loop: 0,            // 0 a 1 dentro do loop
    agua: false,        // os pés estão riscando a água agora
    // Ponto da superfície logo abaixo dos pés e a velocidade ali: é de onde sai a névoa d'água.
    pe: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, v: 0, altura: 0, agua: false, toca: 0 },
  };
  const P = E.pos, V = E.vel, PE = E.pe;

  // O que só a física precisa lembrar.
  let v = 0, ga = 0, psi = 0, fi0 = 0, fi = 0, fiD = 0, s1 = 0, ngS = 0, carga = 1;
  let q = 0, qd = 0, ritmo = 0, vivo = 0, ladoRitmo = 0, tRitmo = 9, picoFi = 0, fiAntes = 0, ladoPico = 0, tPico = 9, wings = 0;
  let k = 0, kd = 0;                       // cutucada: a asa mexida pelo ar, de lado
  let tCheio = 0, ladoCheio = 0, tAcel = 0, tFreio = 0, giroEsp = 0;
  let emLoop = false, gaLoop = 0, tManobra = 0, travaManobra = false, tApos = 9;
  let ix = 0, iy = 0, iz = 0;              // empurrão da pancada, some em meio segundo
  let desvioT = 0, desvioP = 0, tQuique = 9, tToque = 9, tRas = 0, emRas = false, tTermica = 9, emTermica = false;
  let tCombo = 9, lufada = 0, forcaLufada = 3.6, agora = 0, passos = 0, soltaFreio = 1, protege = 0;
  let morro = 0, morroAlvo = 0, turbAlvo = 0, frente1 = 0, frente2 = 0, risco = 0, riscoAlvo = 0, saida = 1;
  let inicio = null, asaPronta = 1;

  function avisa(tipo, dados) {
    if (eventos.length > 63) eventos.shift();
    eventos.push({ tipo, t: agora, ...dados });
  }
  const soma = () => { E.combo = tCombo < 5 ? E.combo + 1 : 1; tCombo = 0; return E.combo; };

  const ehAgua = (x, z, h) => h < .05 || (margem !== null && h < .7 && margem(x, z) < 0);
  const chaoEm = (x, z) => { const h = num(altura(x, z)); return h > 0 ? h : 0; };

  // ------------------------------------------------------------------ o ar
  // Largura cheia no miolo, borda de uns 40 m, anel que desce em volta: entrar e sair se sente.
  function centroTermica(t, y) { const d = Math.min(y, 400) * .10; return { x: t.x + ux * d, z: t.z + uz * d }; }
  function coluna(t, x, y, z) {
    const topo = t.topo ?? R.teto - 90, forca = t.forca ?? 4, d0 = Math.min(y, 400) * .10, dx = x - t.x - ux * d0, dz = z - t.z - uz * d0, r = Math.sqrt(dx * dx + dz * dz) / (t.raio || 80);
    if (r > 1.6) return 0;
    const alto = suave(topo + 40, topo - 90, y);
    return forca * alto * (1 - suave(.5, 1.02, r)) - forca * .2 * alto * suave(.9, 1.15, r) * suave(1.6, 1.2, r);
  }
  function sobeTermica(x, y, z) {
    let w = 0; if (clima.termica > 0) { for (let i = 0; i < T.length; i++) w += coluna(T[i], x, y, z); w *= clima.termica; }
    for (let i = 0; i < clima.extras.length; i++) w += coluna(clima.extras[i], x, y, z);
    return w;
  }
  // O vento do mar bate no que está de pé e só tem um caminho: para cima. Começa a subir antes de chegar.
  function sobeEncosta(x, y, z) {
    const h0 = chaoEm(x, z), ha = chaoEm(x - ux * 70, z - uz * 70);
    const h1 = chaoEm(x + ux * 45, z + uz * 45), h2 = chaoEm(x + ux * 110, z + uz * 110), h3 = chaoEm(x + ux * 200, z + uz * 200);
    const s = Math.max((h1 - ha) / 115, (h2 - h0) / 110 * .95, (h3 - h1) / 155 * .8);
    const topo = Math.max(h0, h1, h2, h3), alto = Math.max(topo - Math.min(h0, ha), 12);
    let w = 0, tb = 0;
    if (s > 0) {
      const f = suave(topo + alto * .95 + 90, topo + alto * .3 + 15, y) * mistura(.55, 1, suave(4, 45, y - h0));
      w = 4.9 * (1 - Math.exp(-U * s * .36)) * f;
    }
    if (ha > h0 + 12) {                    // atrás do morro o ar cai e embola, sem castigo
      const f = suave(ha + 40, ha - 20, y);
      w -= Math.min(1.1, (ha - h0) * .016) * f * (U / 5.5); tb = .55 * f * suave(12, 60, ha - h0);
    }
    // A fileira de torres da orla também é uma parede, com a faixa de subida em cima da areia e da rebentação.
    let m = 0, alt = 0, faixa = 0;
    if (fileira) { alt = num(fileira(x, z)); faixa = alt > 0 ? 1 : 0; }
    else if (margem && topo < 14) {
      m = num(margem(x, z)); alt = O.altura; faixa = suave(-O.fora, -O.fora * .15, m) * suave(O.dentro, O.dentro * .45, m);
      if (faixa > 0) faixa *= suave(40, 70, num(margem(x + ux * 110, z + uz * 110)));   // tem de haver cidade atrás
    }
    if (faixa > 0) w = Math.max(w, mistura(O.forca, O.noite, clima.orla) / clima.encosta * (U / 5.5) * faixa * suave(3, 14, y) * suave(alt * 3.4 + 12, alt * 1.6 + 6, y));
    return [w > 0 ? w * clima.encosta : w, tb];
  }
  // No ritmo do wingover quem rola é o pêndulo; a curva comum fica com uma fatia. A troca não dá tranco: a soma é a mesma.
  const BASE = .36;
  function passaPendulo(vel) { const t = fi0 * (1 - BASE); q += t; fi0 -= t; qd += vel * (1 - BASE); }
  function arEm(x, y, z) { return sobeTermica(x, y, z) + sobeEncosta(x, y, z)[0]; }

  // Quanto a asa perde por metro voado. Cresce devagar com a velocidade: mergulhar tem de devolver quase tudo.
  function arrasto(vel, n) {
    const r = vel / A.cruzeiro, base = 1 / A.planeio;
    return base * (.56 * Math.pow(r, 1.05) + .44 * n * n / (r * r));
  }

  // ------------------------------------------------------------------ pancada
  const fundo = (o) => num(o.fundo ?? o.prof, .3);
  function quica(nx, ny, nz, prof, tipo) {
    const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
    P.x += nx * prof; P.y += ny * prof; P.z += nz * prof;
    const vn = V.x * nx + V.y * ny + V.z * nz;
    if (vn > -.05) return;
    const forca = Math.min(1, -vn / 16);
    if (tQuique > .3) {
      ix += nx * (-vn * .55 + 2.5); iz += nz * (-vn * .55 + 2.5); iy += Math.max(ny, .3) * (-vn * .35 + 3);
      v = Math.max(v * (1 - .38 * forca - .06), 9.5);
      // A asa escapa pela tangente, já apontada um pouco para fora: ninguém fica preso na parede.
      let tx = V.x - nx * vn, tz = V.z - nz * vn; const tm = Math.hypot(tx, tz), nm = Math.hypot(nx, nz);
      if (tm > .5) { tx /= tm; tz /= tm; } else { tx = nz; tz = -nx; }
      if (nm > .15) { tx += nx / nm * .75; tz += nz / nm * .75; }
      desvioP = Math.atan2(tx, -tz); desvioT = .6;
      ga = Math.max(ga, 4 * GRAU);
      E.chacoalho = Math.max(E.chacoalho, .35 + .65 * forca); tQuique = 0; emLoop = false;
      avisa('quique', { forca, contra: tipo || 'chao', x: P.x, y: P.y, z: P.z });
    } else { ix += nx * 1.2; iz += nz * 1.2; iy += .4; }
  }

  // ------------------------------------------------------------------ no chão
  function mudaModo(m) { E.modo = m; E.tempo = 0; }
  function passoChao(dt, c) {
    const chao = chaoEm(P.x, P.z);
    const fx = Math.sin(psi), fz = -Math.cos(psi);
    E.rampa = Math.atan2(chaoEm(P.x + fx * 4, P.z + fz * 4) - chaoEm(P.x - fx * 3, P.z - fz * 3), 7);
    psi += c.vira * (E.modo === 'pronto' ? 42 : 55) * GRAU * dt;
    s1 += (c.vira - s1) * segue(dt, .1);
    if (E.modo === 'pronto') {
      v = 0; E.asaSobe += (asaPronta - E.asaSobe) * segue(dt, .5);
      if (c.acelera > .15 || c.manobra) { mudaModo('correndo'); travaManobra = true; }
    } else if (E.modo === 'correndo') {
      const t = E.tempo;
      E.asaSobe = Math.max(E.asaSobe, suave(.12, 1.25, t));
      // A asa enche e segura o piloto por um instante; depois ela mesma puxa.
      const alvo = t < .75 ? 5.4 : t < 1.1 ? 4.7 : 10.2;
      v += (alvo - v) * segue(dt, t < .75 ? .36 : t < 1.1 ? .16 : .55);
      if (t > 1.85 && v > 8) { decola(); return; }
    } else {                                 // pousado: ainda corre o que sobrou da velocidade
      v = Math.max(0, v - (4.2 + v * .55) * dt);
      if (E.tempo > 1.4) E.asaSobe += (0 - E.asaSobe) * segue(dt, .8);
      if (E.tempo > .7 && v < 1.5 && (c.acelera > .15 || (c.manobra && !travaManobra))) { mudaModo('correndo'); travaManobra = true; }
    }
    P.x += fx * v * dt; P.z += fz * v * dt;
    E.corrida += v * dt;
    if (obstaculo && v > .1) {               // muro, casa, carro: quem corre desvia e escorrega pelo lado, nunca atravessa nem trava
      const o = obstaculo(P.x, chaoEm(P.x, P.z) + 1.1, P.z, .55), m = o && o !== true ? Math.hypot(num(o.nx), num(o.nz)) : 0;
      if (m > .1) { const nx = o.nx / m, nz = o.nz / m; P.x += nx * Math.min(fundo(o), .6); P.z += nz * Math.min(fundo(o), .6); if (fx * nx + fz * nz < 0) { let tx = fx - nx * (fx * nx + fz * nz) + nx * .35, tz = fz - nz * (fx * nx + fz * nz) + nz * .35; if (Math.hypot(tx, tz) < .4) { tx = nz + nx * .35; tz = -nx + nz * .35; } psi += limita(volta(Math.atan2(tx, -tz) - psi), -1, 1) * 9 * dt; v *= Math.exp(-dt * .8); } }
    }
    const novo = chaoEm(P.x, P.z);
    V.x = fx * v; V.z = fz * v; V.y = (novo - chao) / dt;
    if (Math.abs(V.y) > 12) V.y = 12 * sinal(V.y);
    P.y = novo + A.peito;
    fi0 += (s1 * 8 * GRAU - fi0) * segue(dt, .12); fi = fi0; ga = 0; carga = 1; k = kd = q = qd = 0;
    E.sobreAgua = ehAgua(P.x, P.z, num(altura(P.x, P.z)));
    if (E.sobreAgua && E.modo !== 'pronto') { if (E.modo === 'correndo' && v > 4) decola(); else caiNaAgua(); return; }   // correu até a beira: a asa tira antes de molhar
    E.altSolo = A.peito;
    E.freioE = segueFreio(E.freioE, E.modo === 'pousado' ? .8 * suave(1.2, .2, E.tempo) : .12, dt);
    E.freioD = segueFreio(E.freioD, E.modo === 'pousado' ? .8 * suave(1.2, .2, E.tempo) : .12, dt);
  }
  const segueFreio = (a, b, dt) => a + (b - a) * segue(dt, b > a ? .075 : .13);
  function decola() {
    mudaModo('voando'); E.asaSobe = 1;
    v = Math.max(v, 10.5); ga = Math.max(-6 * GRAU, E.rampa * .35) + 5 * GRAU; ngS = .25; tAcel = 0; s1 = 0;
    // Em chão plano a brisa leva a pessoa de volta ao voo de verdade, acima das casas: decolar da areia nunca é um pulinho.
    const fx = Math.sin(psi), fz = -Math.cos(psi), plano = chaoEm(P.x + fx * 60, P.z + fz * 60) > chaoEm(P.x, P.z) - 9;
    lufada = plano ? 9 : 1.6; forcaLufada = plano ? 6.4 : 3.6; if (plano) ga = Math.max(ga, 16 * GRAU);
    protege = 1.2;
    avisa('decolou', { x: P.x, y: P.y, z: P.z });
  }

  // ------------------------------------------------------------------ na água
  function caiNaAgua() {
    mudaModo('agua'); emLoop = false; E.manobraAtual = null; E.combo = 0; tRas = 0; emRas = false;
    E.chacoalho = Math.min(1, E.chacoalho + .5);
    avisa('agua', { x: P.x, y: 0, z: P.z, vx: V.x, vy: V.y, vz: V.z, forca: Math.min(1, v / 22 + Math.abs(V.y) / 12) });
  }
  function passoAgua(dt) {
    v *= Math.exp(-dt / .45);
    const fx = Math.sin(psi), fz = -Math.cos(psi);
    P.x += (fx * v + W.x * .1) * dt; P.z += (fz * v + W.z * .1) * dt;
    const alvo = .28 + .06 * Math.sin(E.tempo * 2.4); const y0 = P.y;
    V.y += ((alvo - P.y) * 46 - V.y * 8.5) * dt; P.y += V.y * dt;
    V.x = fx * v; V.z = fz * v; if (!Number.isFinite(P.y)) P.y = y0;
    fi0 += (0 - fi0) * segue(dt, .3); fi = fi0; ga += (0 - ga) * segue(dt, .3); carga = 1; q = qd = k = kd = 0; s1 = 0;
    E.asaSobe += (.35 - E.asaSobe) * segue(dt, .7);
    E.altSolo = P.y; E.sobreAgua = true;
    E.freioE = segueFreio(E.freioE, .3, dt); E.freioD = segueFreio(E.freioD, .3, dt);
  }
  // O vento enche a asa e tira a pessoa da água (ou de onde ela estiver). O jogo chama quando a cena pedir.
  function resgata() {
    mudaModo('voando'); E.asaSobe = Math.max(E.asaSobe, .5);
    v = 13; ga = 38 * GRAU; ngS = 0; s1 = 0; fi0 = fi = 0; lufada = 7; forcaLufada = 5.4; protege = 2.5; ix = iz = 0; iy = 4; tAcel = 0;
    P.y = Math.max(P.y, chaoEm(P.x, P.z) + 1.6);
    avisa('resgate', { x: P.x, y: P.y, z: P.z });
  }

  // ------------------------------------------------------------------ no ar
  function passoAr(dt, c) {
    const seno = Math.sin(psi), cose = Math.cos(psi), fx = seno, fz = -cose;
    const bruto = num(altura(P.x, P.z)), agua = ehAgua(P.x, P.z, bruto), chao = agua ? Math.max(0, Math.min(bruto, 0)) : Math.max(bruto, 0);
    let h = P.y - chao;
    if (E.asaSobe < 1) E.asaSobe = Math.min(1, E.asaSobe + dt * 1.6);

    // O ar que passa na asa. O relevo muda devagar: basta perguntar 30 vezes por segundo.
    if (passos % 4 === 0) {
      const [w, tb] = sobeEncosta(P.x, P.y, P.z); morroAlvo = w; turbAlvo = tb;
      const d1 = Math.max(v, 10) * .55, d2 = Math.max(v, 10) * 1.3, cg = Math.max(.35, Math.cos(ga));
      frente1 = chaoEm(P.x + fx * d1 * cg, P.z + fz * d1 * cg); frente2 = chaoEm(P.x + fx * d2 * cg, P.z + fz * d2 * cg);
      // Encosta subindo na frente: a asa escorrega sozinha para o lado mais baixo, como quem voa de verdade rente ao morro.
      const d3 = Math.max(v, 11) * 2.1, p1 = psi - .75, p2 = psi + .75, e3 = chaoEm(P.x + fx * d3, P.z + fz * d3), he = chaoEm(P.x + Math.sin(p1) * d3, P.z - Math.cos(p1) * d3), hd = chaoEm(P.x + Math.sin(p2) * d3, P.z - Math.cos(p2) * d3), pior = Math.max(frente2, e3);
      riscoAlvo = suave(5, 16, pior - chao) * suave(11, -3, P.y + V.y * 1.2 - pior); if (risco < .1) saida = he < hd ? -1 : 1;
    }
    risco += (riscoAlvo - risco) * segue(dt, riscoAlvo > risco ? .12 : .35);
    morro += (morroAlvo - morro) * segue(dt, .25);
    const tC = sobeTermica(P.x, P.y, P.z), rx = cose, rz = seno;
    const tE = sobeTermica(P.x - rx * 7, P.y, P.z - rz * 7), tD = sobeTermica(P.x + rx * 7, P.y, P.z + rz * 7);
    const ceu = suave(R.teto, R.teto - 110, P.y);
    if (lufada > 0) lufada = Math.max(0, lufada - dt);
    const rajada = lufada > 0 ? forcaLufada * Math.min(1, lufada * .6) * suave(58, 30, h) : 0;
    const ar = (tC + morro > 0 ? (tC + morro) * ceu : tC + morro) + rajada;
    E.ar += (ar - E.ar) * segue(dt, .12);
    const forte = tC > 0 ? tC / 5 : 0;
    E.termica += (limita(forte, 0, 1) - E.termica) * segue(dt, .15);
    const borda = Math.min(1, Math.abs(tD - tE) / 1.3 + Math.abs(tC - E.ar + morro) * .05);
    const tb = limita(Math.max(turbAlvo, borda * .75) + E.termica * .18 + suave(9.5, 8, v) * .4 + rajada * .08, 0, 1);
    E.turbulencia += (tb - E.turbulencia) * segue(dt, .2);
    if (E.termica > .3 && !emTermica) { emTermica = true; if (tTermica > 3) avisa('termicaEntrou', { forca: tC, x: P.x, y: P.y, z: P.z }); tTermica = 0; }
    else if (E.termica < .08) emTermica = false;

    // A borda da área: o vento vai tomando a proa, cada vez mais, sem parede.
    const cx = R.x - P.x, cz = R.z - P.z, fora = (Math.sqrt(cx * cx + cz * cz) - R.raio) / R.borda;
    let vira = c.vira, manda = 0;
    if (fora > 0) {
      const falta = volta(Math.atan2(cx, -cz) - psi);
      // Quem já está voltando fica livre; quem insiste em sair perde o comando aos poucos.
      manda = suave(0, .8, fora) * suave(25 * GRAU, 75 * GRAU, Math.abs(falta));
      vira = mistura(vira, limita(falta * 1.5, -.9, .9), manda);
    }
    if (risco > .02 && c.freia < .5) vira = mistura(vira, saida * .95, risco * .9);
    E.voltando += (manda - E.voltando) * segue(dt, .3);
    if (desvioT > 0) {                       // depois da pancada a asa sai de perto sozinha
      desvioT -= dt; const falta = volta(desvioP - psi);
      vira = limita(falta * 2.2, -1, 1); psi += limita(falta, -1, 1) * 4.2 * dt * suave(0, .25, desvioT);
    }

    // Comandos
    const manobra = c.manobra && !travaManobra;
    tManobra = manobra ? tManobra + dt : 0; if (!c.manobra) travaManobra = false;
    // Até 0,85 de curso é acelerar e manter; dali para cima, segurando, vira mergulho.
    const ac = Math.min(1, c.acelera / .85); tAcel = c.acelera > .9 ? tAcel + dt : Math.max(0, tAcel - dt * 5);
    E.acel += (ac - E.acel) * segue(dt, ac > E.acel ? .09 : .16);
    const mAlvo = c.acelera > .9 ? suave(.5, 1.35, tAcel) : 0;
    E.mergulho += (mAlvo - E.mergulho) * segue(dt, mAlvo > E.mergulho ? .18 : .13);
    // Freio segurado é vontade de descer: a asa larga a sustentação e afunda, macia, onde quer que esteja.
    const fr = c.freia, puxa = .62; tFreio = fr > .7 ? tFreio + dt : Math.max(0, tFreio - dt * 4); const afunda = suave(.8, 2.2, tFreio);
    E.freioE = segueFreio(E.freioE, limita(fr + Math.max(-vira, 0) * puxa - Math.max(vira, 0) * fr * .35, 0, 1), dt);
    E.freioD = segueFreio(E.freioD, limita(fr + Math.max(vira, 0) * puxa - Math.max(-vira, 0) * fr * .35, 0, 1), dt);
    const freio = Math.min(E.freioE, E.freioD) * .4 + fr * .6;

    // Rolagem: pega rápido, solta macio.
    const pedido = sinal(vira) * Math.pow(Math.abs(vira), 1.25);
    const crescendo = Math.abs(pedido) > Math.abs(s1) || pedido * s1 < 0;
    s1 += (pedido - s1) * segue(dt, crescendo ? A.pega : A.solta);
    const cheio = Math.abs(vira) > .8 && desvioT <= 0;
    if (cheio && sinal(vira) === ladoCheio) tCheio += dt; else { tCheio = cheio ? dt : Math.max(0, tCheio - dt * 6); if (cheio) ladoCheio = sinal(vira); }
    // Lado sozinho é curva firme, para rodar na térmica com o dedo parado na tecla. Lado e manobra juntos fecham a espiral.
    const podeEnrolar = manobra && tManobra > A.espera && tCheio > A.espera && h > 26 && fr < .5 && manda < .3; if (podeEnrolar) vivo = Math.min(vivo, .5);
    E.enrola = limita(E.enrola + dt * (podeEnrolar ? 1 / A.enrola : -1.9), 0, 1);
    const en = E.enrola * E.enrola * (3 - 2 * E.enrola), rit = ritmo;
    const wc = mistura(A.giro, A.giroRapido, suave(15, 40, v)) * GRAU;
    const fiBase = Math.atan(wc * Math.max(v, 9.5) / GRAV);
    const fiAlvo = s1 * mistura(fiBase, Math.max(fiBase, A.inclinaMax * GRAU), en) * mistura(1, BASE, rit);
    const abre = Math.abs(fiAlvo) > Math.abs(fi0) || fiAlvo * fi0 < 0;
    const era = fi0, passoMax = A.rolaMax * GRAU * dt;
    fi0 += limita((fiAlvo - fi0) * segue(dt, abre ? mistura(A.rola, .34, rit) : mistura(A.nivela, .34, rit)), -passoMax, passoMax);

    // Pêndulo: quem troca de lado no ritmo vai cada vez mais alto. Fora do ritmo ele não aparece.
    tRitmo += dt; tPico += dt;
    if (Math.abs(vira) > .45 && sinal(vira) !== ladoRitmo) {
      if (ladoRitmo !== 0 && tRitmo > .45 && tRitmo < 3.6 && Math.abs(fi) > 24 * GRAU && h > 16) {
        if (rit < .5) passaPendulo((fi0 - era) / dt);
        ritmo = 1; vivo = 3.1;
      }
      ladoRitmo = sinal(vira); tRitmo = 0;
    }
    if (tRitmo > 3.6) ladoRitmo = 0;
    if (manobra && tManobra < dt * 1.5 && Math.abs(vira) > .3 && h > 18) {   // um toque de manobra na curva já joga a asa
      if (rit < .5) passaPendulo((fi0 - era) / dt);
      ritmo = 1; vivo = 2.6; qd += sinal(vira) * 1.45;
    }
    vivo = Math.max(0, vivo - dt * (Math.abs(vira) > .3 ? 1 : 1.6)); ritmo = Math.min(1, vivo / .9);
    const w0 = VOLTA / A.balanco;
    qd += (-w0 * w0 * q - 2 * mistura(.8, .09, rit) * w0 * qd + A.embala * s1 * rit * (c.manobra ? 1.5 : 1)) * dt; q += qd * dt;

    // Cutucada do ar: a asa do lado do ar que sobe levanta, e o piloto sente para que lado virar.
    kd += (-38 * k - 4.6 * kd - (tD - tE) * 2.1 + Math.sin(agora * 7.1 + 1.3 * Math.sin(agora * 2.7)) * E.turbulencia * 2.6) * dt; k += kd * dt;
    const lim = mistura(54, A.inclinaWing, suave(10, 38, h)) * GRAU, fiEra = fi;
    let f = fi0 + q + k; if (Math.abs(f) > lim) f = lim * sinal(f);
    if (emLoop) fi -= fi * segue(dt, .1); else fi += limita(f - fi, -passoMax * 1.4, passoMax * 1.4);
    fiD += ((fi - fiEra) / dt - fiD) * segue(dt, .04);

    // Loop: com manobra segurada a asa mergulha até ter velocidade e então fecha o círculo por dentro.
    let querVel = false; tApos += dt;
    if (manobra && Math.abs(vira) < .3 && !emLoop && tApos > .5 && rit < .3) {
      if (v > 23 && h > 13 && ga > -36 * GRAU && Math.abs(fi) < 32 * GRAU) { emLoop = true; gaLoop = 0; fi0 *= .3; q = qd = 0; }
      else if (tManobra > .1 && (h > 34 || v > 21.5)) querVel = true;
    }
    if (emLoop && !c.manobra && gaLoop < 60 * GRAU) emLoop = false;

    // Velocidade pedida e, dela, o nariz.
    let vA = A.cruzeiro + (A.acelerado - A.cruzeiro) * E.acel + (A.mergulho - A.acelerado) * E.mergulho;
    vA = mistura(vA, A.lento, freio);
    if (querVel) vA = Math.max(vA, 33);
    let gaA = -Math.asin(limita(arrasto(Math.max(vA, 9), 1), 0, .5)) - A.nariz * GRAU * (vA - v);
    const abatida = 13 * suave(A.cruzeiro - 1, A.cruzeiro - 4.5, v) * (1 - freio);   // soltou o freio, a asa avança
    const gMin = -(11 + abatida + 19 * E.acel + 24 * E.mergulho + (querVel ? 34 : 0)) * GRAU, gMax = (40 + 20 * freio) * GRAU;
    gaA = limita(gaA, Math.max(gMin, -56 * GRAU), gMax); if (afunda > 0) gaA = mistura(gaA, Math.min(gaA, -21 * GRAU), afunda * suave(15, 11, v));

    // Colchão: perto da água ou da areia o arrasto some e o ar segura.
    const ras = suave(A.colchao, 2.6, h) * suave(7.6, 10.6, v) * suave(1.2, .5, Math.abs(fi));
    E.rasante += (ras - E.rasante) * segue(dt, .1);
    const arred = suave(8, 4, h) * suave(.2, .65, fr) * suave(24, 17, v);   // arredondar com o freio; veloz demais, o mesmo comando sobe
    if (arred > 0) {
      const desce = -Math.asin(limita((.62 + 1.25 * suave(1.5, 3.6, h)) / Math.max(v, 7), 0, .3));
      const alvo = v > 10.2 ? Math.min(gaA, 1.2 * GRAU) : desce;
      gaA = mistura(gaA, mistura(desce, alvo, suave(9.2, 11, v)), arred);
    }
    // Acelerando rente à água a velocidade de sobra fica guardada: só vira subida quando a pessoa solta.
    const cola = ras * (agua ? 1 : suave(.05, .5, E.acel));       // na areia o colchão só leva quem acelera; quem tira a mão pousa sozinho
    if (E.acel > .3 && !emLoop) gaA = Math.min(gaA, mistura(gaA, -2.2 * GRAU * suave(1.1, 2.4, h), cola * suave(.3, .8, E.acel)));
    // O nariz pedido nunca passa do que ainda dá para arredondar até o colchão.
    const piso = mistura(.6, mistura(A.peSeco, A.peMolhado + (agua ? 0 : .12), Math.max(E.acel, freio * .9)), agua ? suave(8.2, 11, v) : suave(9.4, 12.6, v));
    const sobe = Math.max((frente1 - chao) / (Math.max(v, 10) * .55), (frente2 - chao) / (Math.max(v, 10) * 1.3), -.6);
    const gaChao = Math.atan(sobe), rel = ga - gaChao;
    const cabe = Math.acos(limita(1 - GRAV * 1.15 * Math.max(h - piso, 0) / (v * v), -1, 1));
    const gaPiso = Math.min(gaChao - cabe + limita((piso - h) * 9, 0, 10) * GRAU, 40 * GRAU);
    if (arred < .5 || h < .9) gaA = Math.max(gaA, gaPiso);

    // Carga e curva
    const cg = Math.cos(ga), vv = Math.max(v, 7), nMax = Math.min(4.7, (v / 7) * (v / 7));
    let gaD, giro, n;
    if (emLoop) {
      const alivia = (1 - cg) * .5;                              // 0 embaixo, 1 de cabeça para baixo
      ngS += (mistura(3.9, 2.35, alivia * alivia) - ngS) * segue(dt, .13);
      n = Math.min(ngS, Math.max(nMax, 2.2)); gaD = GRAV * (n - cg) / vv; giro = 0;
    } else {
      // Curva comum: a carga lateral é na hora, a de subir e descer tem um peso macio.
      const ng = limita((gaA - ga) * 2.35 * Math.max(v, 9) / GRAV, -1.15, 2.7);
      ngS += (ng - ngS) * segue(dt, .075);
      n = limita((cg + ngS) / Math.max(Math.cos(fi), .24), -.35, nMax);
      gaD = GRAV * (n * Math.cos(fi) - cg) / vv;
      giro = GRAV * Math.max(n, 0) * Math.sin(fi) / (vv * Math.max(Math.abs(cg), .42));
      if (rit > 0) {
        // Wingover: o nariz anda preso à fase do pêndulo. Cruza o meio embaixo e rápido, sobe para o lado, deita leve lá em
        // cima e escorrega de volta. Em uma balançada sobe tanto quanto desce, então não há fuga nem para cima nem para baixo.
        const a = fi, b = fiD / w0, m = a * a + b * b + 1e-4, s2 = 2 * a * b / m, c2 = (b * b - a * a) / m;
        const tam = A.desenho * GRAU * suave(38 * GRAU, 96 * GRAU, Math.sqrt(m)) * suave(12, 36, h);
        const alvo = tam * (s2 * .8 + c2 * .6) - 4 * GRAU;
        const nw = limita((v / 12.6) * (v / 12.6), .5, 3);
        gaD = mistura(gaD, (alvo - ga) * 4.2, rit);
        giro = mistura(giro, GRAV * nw * Math.sin(fi) / (vv * Math.max(cg, .6)), rit);
      }
      if (en > 0) {
        // Espiral: a taxa de giro só cresce e o nariz desce junto; é uma rosca que vai fechando.
        const m = Math.min(1, en * 3), w = mistura(wc, A.giroEspiral * GRAU, en) * Math.min(1, Math.abs(fi) / (58 * GRAU));
        gaD = mistura(gaD, (-(7 + 31 * en * suave(35, 29, v)) * GRAU - ga) * 1.9, m);
        giro = mistura(giro, sinal(fi) * w, m);
      }
      // Quem vai para o chão recebe exatamente a curva que tangencia o colchão. Nem antes, nem depois.
      if (rel < 0) {
        const nPiso = cg + v * v * (1 - Math.cos(rel)) / (GRAV * Math.max(h - piso, .12)), seg = suave(1.12, 1.7, nPiso);
        if (seg > 0) gaD = Math.max(gaD, mistura(gaD, GRAV * (Math.min(nPiso, 5.4) - cg) / vv, seg));
      }
      const lat = giro * v * cg / GRAV, ver = cg + gaD * v / GRAV;
      n = Math.sqrt(lat * lat + ver * ver) * (ver < 0 && Math.abs(lat) < .3 ? -1 : 1);
    }
    n = limita(n, -1, 5.5); carga += (n - carga) * segue(dt, .035);

    // Energia
    const nD = 1 + (Math.min(Math.max(Math.abs(n), .3), 4) - 1) * (1 - .8 * en) * (1 - .7 * rit);
    let D = arrasto(v, nD);
    if (v > A.cruzeiro + 1 && ga > 0 && !emLoop) D *= mistura(1, .4, suave(1, 5, v - A.cruzeiro));   // subir com velocidade devolve quase tudo
    if (emLoop) D *= .4;
    D *= mistura(1, .7, E.mergulho) * mistura(1, .42, cola);
    D += freio * freio * (.045 + .30 * arred) + E.turbulencia * .004;
    let acelera = -GRAV * Math.sin(ga) - GRAV * D;
    // Surfar o colchão rende: pouco para quem só passa, bastante para quem acelera em cima da água.
    acelera += cola * (1 - freio) * (4.7 / A.planeio * suave(A.cruzeiro + 1.5, A.cruzeiro - 1.5, v) + .9 * suave(A.cruzeiro - 1.5, 10.2, v) + E.acel * 1.9 * suave(28.5, 24, v));   // sem mexer em nada ele segura o cruzeiro rente à água
    // No mergulho o bordo de ataque fecha e a asa escorrega: ganha velocidade mais depressa que a gravidade sozinha.
    acelera += E.mergulho * 2.6 * suave(A.mergulho, A.mergulho - 9, v) * suave(-15 * GRAU, -35 * GRAU, ga);
    if (querVel) acelera += 5;
    if (rit > 0) acelera += rit * 2.7 * suave(18.5, 14.5, v);     // quem balança bombeia energia, como em balanço de parque
    v = limita(v + acelera * dt, 7.2, 47);
    if (emLoop) v = Math.max(v, 10);

    ga += gaD * dt; psi = volta(psi + giro * dt); E.giroV = giro;
    if (emLoop) {
      gaLoop += gaD * dt; E.loop = limita(gaLoop / VOLTA, 0, 1);
      if (gaLoop > VOLTA * .985) {
        emLoop = false; ga -= VOLTA; gaLoop = 0; E.loop = 0; ngS = .6; tApos = 0; travaManobra = false; tManobra = 0;
        avisa('loop', { combo: soma(), v });
      }
    } else { E.loop = 0; if (ga > Math.PI) ga -= VOLTA; ga = limita(ga, -64 * GRAU, 72 * GRAU); }

    // Anda
    const some = segue(dt, .42); ix -= ix * some; iy -= iy * some; iz -= iz * some;
    const vh = v * Math.cos(ga);
    const dv = W.deriva * suave(1.5, 12, h);
    V.x = fx * vh + W.x * dv + ix; V.z = fz * vh + W.z * dv + iz;
    let sobeAr = E.ar; if (sobeAr > 0) sobeAr *= 1 - .85 * afunda; if (sobeAr < 0) sobeAr *= suave(3, 25, h);   // perto do chão nada empurra para baixo
    V.y = v * Math.sin(ga) + sobeAr + iy;
    P.x += V.x * dt; P.y += V.y * dt; P.z += V.z * dt;
    if (protege > 0) protege -= dt;

    // Chão, água, obstáculos
    encosta(dt, c);
    if (E.modo !== 'voando') return;

    // Manobras contadas
    const af = Math.abs(fi), solto = rit;
    if (Math.abs(fiAntes) > af && Math.abs(fiAntes) >= picoFi && picoFi > 71 * GRAU && (solto > .12 || ritmo > 0) && en < .4) {
      const lado = sinal(fiAntes);
      if (lado !== ladoPico || tPico > 2.6) {
        wings = tPico < 4.2 && lado !== ladoPico ? wings + 1 : 1;
        avisa('wingover', { lado, angulo: picoFi / GRAU, seguidos: wings, combo: soma() });
        ladoPico = lado; tPico = 0;
      }
    }
    picoFi = fi * fiAntes < 0 || af < 30 * GRAU ? 0 : Math.max(picoFi, af); fiAntes = fi;
    if (en > .35) { giroEsp += Math.abs(giro) * dt; if (giroEsp > VOLTA) { giroEsp -= VOLTA; avisa('espiral', { lado: sinal(fi), combo: soma(), v }); } }
    else if (en < .05) giroEsp = 0;
    if (E.rasante > .55) {
      tRas += dt;
      if (tRas > .3 && !emRas) { emRas = true; avisa('rasante', { agua, x: PE.x, y: PE.y, z: PE.z, v }); }
    } else if (E.rasante < .3) { if (emRas) { if (tRas > 2) soma(); avisa('rasanteFim', { duracao: tRas }); } emRas = false; tRas = 0; }
    E.manobraAtual = emLoop ? 'loop' : en > .35 ? 'espiral' : solto > .3 && af > 55 * GRAU ? 'wingover' : emRas ? 'rasante' : null;
  }

  function normalDoChao(x, z) {
    const e = 2.5, a = chaoEm(x - e, z) - chaoEm(x + e, z), b = chaoEm(x, z - e) - chaoEm(x, z + e), m = Math.hypot(a, 2 * e, b);
    return [a / m, 2 * e / m, b / m];
  }

  function encosta(dt, c) {
    const bruto = num(altura(P.x, P.z)), agua = ehAgua(P.x, P.z, bruto), chao = agua ? 0 : Math.max(bruto, 0);
    let h = P.y - chao; E.agua = false; tToque += dt;
    const fx = Math.sin(psi), fz = -Math.cos(psi);
    if (h < 1.34 && agua && v > 10.5 && !emLoop) {
      // Pés na água: risca, molha e solta. Perde quase nada.
      E.agua = true; v -= v * .035 * dt;
      if (tToque > .32) { tToque = 0; avisa('toqueAgua', { x: PE.x, y: 0, z: PE.z, vx: V.x, vy: V.y, vz: V.z, v, forca: limita(v / 30 + Math.max(0, -V.y) * .15, 0, 1) }); }
    }
    if (h < .98) {
      if (agua) {
        if (V.y > -9 && (v > 10.5 || (v > 8.4 && c.freia < .3))) { P.y = .98; if (ga < 0) ga = 0; if (V.y < 0) V.y = 0; iy = Math.max(iy, 0); h = .98; }
        else { caiNaAgua(); return; }
      } else {
        const [nx, ny, nz] = normalDoChao(P.x, P.z), vn = V.x * nx + V.y * ny + V.z * nz;
        // Pousa quem quer (freio) ou quem chegou de mansinho no plano. Encosta de mato sem freio devolve a asa para o ar.
        const manso = ny > .82 && vn > -3.6 && v < 18.5;
        if (manso && (c.freia > .15 || (v < 12.6 && ny > .975)) && protege <= 0) {
          const nota = limita(1 - .55 * suave(.5, 3.4, -vn) - .45 * suave(8, 17, v), 0, 1);
          avisa('pousou', { nota, vn: -vn, v, x: P.x, y: chao, z: P.z });
          mudaModo('pousado'); P.y = chao + A.peito * .9; E.manobraAtual = null; tRas = 0; emRas = false; ix = iy = iz = 0; travaManobra = true;
          return;
        }
        if (ny > .93 && vn > -7) {                // passou raspando na areia: os pés correm e a asa segue
          P.y = chao + .98; if (tToque > .32) { tToque = 0; avisa('toqueAreia', { x: PE.x, y: chao, z: PE.z, vx: V.x, vy: V.y, vz: V.z, v, forca: limita(v / 30, 0, 1) }); }
          const g0 = Math.asin(limita(-(nx * fx + nz * fz) / Math.max(ny, .3) * .7, -.5, .6)); if (ga < g0) ga = g0; iy = Math.max(iy, 0);
        } else quica(nx, ny, nz, .98 - h, 'morro');
      }
    }
    if (obstaculo) {
      const seno = Math.sin(fi), up = Math.cos(fi), rx = Math.cos(psi), rz = Math.sin(psi);
      const o = obstaculo(P.x, P.y - .1, P.z, .85);
      if (o) bate(o, 1);
      // A asa inteira também conta, com folga: raspar a ponta só empurra.
      const ax = P.x + rx * seno * 6.8, ay = P.y + up * 6.8, az = P.z + rz * seno * 6.8;
      const o2 = obstaculo(ax, ay, az, 1.9); if (o2) bate(o2, .8);
      for (const s of [-4.4, 4.4]) { const a = obstaculo(ax + rx * up * s, ay - seno * s - .9, az + rz * up * s, .7); if (a) raspa(a, dt); }
    }
    if (!agua || chaoEm(P.x + Math.cos(psi) * 9, P.z + Math.sin(psi) * 9) > 0 || chaoEm(P.x - Math.cos(psi) * 9, P.z - Math.sin(psi) * 9) > 0) panoNoMorro(dt);
    h = P.y - chaoEm(P.x, P.z);
    if (h < .5) { P.y += .5 - h; h = .5; }     // última garantia: ninguém atravessa o chão
  }
  // O velame voa 7 m acima do piloto e 6 m para cada lado: na curva rente à encosta é ele que chega primeiro. O morro empurra a asa inteira para fora,
  // na medida do que falta de folga, e a curva para dentro da encosta perde força. Sem pancada: é o ar espremido entre o pano e o mato.
  function panoNoMorro(dt) {
    const seno = Math.sin(fi), up = Math.cos(fi), rx = Math.cos(psi), rz = Math.sin(psi), ax = P.x + rx * seno * 6.9, ay = P.y + up * 6.9, az = P.z + rz * seno * 6.9; let pior = 0, qx = 0, qz = 0;
    for (const s of [-5.2, 0, 5.2]) { const x = ax + rx * up * s, z = az + rz * up * s, y = ay - seno * s - Math.abs(s) * .30, falta = chaoEm(x, z) + 1.5 - y; if (falta > pior) { pior = falta; qx = x; qz = z; } }
    if (pior <= 0) return;
    const [nx, ny, nz] = normalDoChao(qx, qz), m = Math.max(Math.hypot(nx, nz), .05), k = limita(pior / 1.5, 0, 2.5), sai = Math.min(pior, 1.2);
    ix += nx / m * 26 * k * dt; iz += nz / m * 26 * k * dt; iy += (8 + 12 * ny) * k * dt; P.x += nx * sai * .10; P.z += nz * sai * .10; P.y += ny * sai * .12;
    const paraDentro = -(rx * nx + rz * nz) / m; if (fi * paraDentro > 0) { fi0 *= 1 - Math.min(1, 5 * k * Math.abs(paraDentro) * dt); q *= 1 - Math.min(1, 5 * k * Math.abs(paraDentro) * dt); }
    E.chacoalho = Math.max(E.chacoalho, .12 * Math.min(k, 1.5)); E.turbulencia = Math.max(E.turbulencia, .4);
  }
  function bate(o, peso) {
    if (o === true) quica(-V.x, Math.max(1, -V.y), -V.z, .4 * peso, 'obstaculo');
    else quica(num(o.nx), num(o.ny, 1), num(o.nz), Math.min(fundo(o), 3), o.tipo || 'obstaculo');
  }
  function raspa(o, dt) {
    if (o === true) return;
    ix += num(o.nx) * 14 * dt; iy += (Math.max(num(o.ny), 0) + .15) * 14 * dt; iz += num(o.nz) * 14 * dt;
    P.x += num(o.nx) * Math.min(fundo(o), .5) * .5; P.z += num(o.nz) * Math.min(fundo(o), .5) * .5;
    E.chacoalho = Math.max(E.chacoalho, .22); E.turbulencia = Math.max(E.turbulencia, .5);
  }

  // ------------------------------------------------------------------ saída
  function publica(dt) {
    E.proa = psi; E.inclina = fi; E.v = v; E.vario = V.y; E.gama = ga; E.kmh = velocimetro(v);
    // A asa voa com o bordo de ataque um pouco acima da trajetória; freada mais, acelerada menos.
    const at = E.modo === 'voando' ? ga + (4.5 + 7 * Math.min(E.freioE, E.freioD) - 5 * E.acel) * GRAU : E.rampa * .5;
    E.arfa = emLoop ? at : volta(at);
    E.g += ((E.modo === 'voando' ? carga : 1) - E.g) * segue(dt, .03);
    E.chacoalho *= Math.exp(-dt / .38);
    if (E.modo !== 'voando') {
      E.giroV = 0; E.rasante *= 1 - segue(dt, .15); E.acel *= 1 - segue(dt, .2); E.mergulho = E.enrola = E.loop = 0;
      E.termica *= 1 - segue(dt, .3); E.turbulencia += (.12 - E.turbulencia) * segue(dt, .4); E.voltando = 0; E.agua = false;
    } else {
      const bruto = num(altura(P.x, P.z)); E.sobreAgua = ehAgua(P.x, P.z, bruto); E.altSolo = P.y - (E.sobreAgua ? 0 : Math.max(bruto, 0));
    }
    E.energia = P.y + v * v / (2 * GRAV);
    // Os pés de quem está sentado ficam à frente do peito.
    const fx = Math.sin(psi), fz = -Math.cos(psi), a = E.modo === 'voando' ? .62 : 0;
    PE.x = P.x + fx * a; PE.z = P.z + fz * a;
    const hb = num(altura(PE.x, PE.z)); PE.agua = ehAgua(PE.x, PE.z, hb); PE.y = PE.agua ? 0 : Math.max(hb, 0);
    PE.vx = V.x; PE.vy = V.y; PE.vz = V.z; PE.v = Math.hypot(V.x, V.z); PE.altura = Math.max(0, P.y - PE.y - 1.05);
    PE.toca += ((E.agua ? 1 : 0) - PE.toca) * segue(dt, .06);
  }

  function umPasso(dt, c) {
    agora += dt; passos++; E.tempo += dt; tCombo += dt; tQuique += dt; tTermica += dt;
    if (tCombo > 5) E.combo = 0;
    if (E.modo === 'voando') passoAr(dt, c); else if (E.modo === 'agua') passoAgua(dt); else passoChao(dt, c);
    publica(dt);
  }
  const C = { vira: 0, freia: 0, acelera: 0, manobra: false };
  function passo(dt, comando = C) {
    dt = limita(num(dt), 0, .25); if (dt === 0) return E;
    const c = C; c.vira = limita(num(comando.vira), -1, 1); c.freia = limita(num(comando.freia), 0, 1);
    c.acelera = limita(num(comando.acelera), 0, 1); c.manobra = !!comando.manobra;
    // O combinado é 1/120. Se vier maior, reparte: a sensação não pode depender da máquina.
    const n = Math.max(1, Math.ceil(dt * 120 - .001)); for (let i = 0; i < n; i++) umPasso(dt / n, c);
    return E;
  }

  function reinicia({ x = R.x, z = R.z, y, proa = 0, modo = 'pronto', velocidade, asa = 1 } = {}) {
    inicio = { x, z, y, proa, modo, velocidade, asa }; asaPronta = asa;
    P.x = x; P.z = z; psi = volta(proa); eventos.length = 0; agora = 0; passos = 0;
    v = ga = fi0 = fi = fiD = s1 = ngS = q = qd = ritmo = vivo = ladoRitmo = picoFi = fiAntes = ladoPico = wings = k = kd = 0; carga = 1;
    tRitmo = tPico = tQuique = tToque = tTermica = tCombo = tApos = 9; tCheio = ladoCheio = tAcel = tFreio = giroEsp = gaLoop = tManobra = 0;
    emLoop = travaManobra = emRas = emTermica = false; ix = iy = iz = desvioT = desvioP = tRas = lufada = protege = 0;
    morro = morroAlvo = turbAlvo = frente1 = frente2 = risco = riscoAlvo = 0; saida = 1;
    Object.assign(E, { proa: psi, inclina: 0, arfa: 0, giroV: 0, freioE: 0, freioD: 0, acel: 0, g: 1, rasante: 0, termica: 0, manobraAtual: null, combo: 0,
      gama: 0, mergulho: 0, enrola: 0, ar: 0, turbulencia: 0, chacoalho: 0, rampa: 0, voltando: 0, corrida: 0, loop: 0, agua: false });
    PE.toca = 0; mudaModo(modo);
    if (modo === 'voando') { v = num(velocidade, A.cruzeiro); P.y = Math.max(num(y, chaoEm(x, z) + 60), chaoEm(x, z) + 2.2); ga = -Math.asin(arrasto(v, 1)); E.asaSobe = 1; }
    else { P.y = chaoEm(x, z) + A.peito; E.asaSobe = modo === 'pousado' ? 1 : asaPronta; }
    V.x = Math.sin(psi) * v * Math.cos(ga); V.z = -Math.cos(psi) * v * Math.cos(ga); V.y = v * Math.sin(ga);
    publica(1 / 120);
    return E;
  }
  reinicia();

  // O ar segue o relógio do dia: a térmica morre com o sol, a brisa firma na encosta e na orla, e os fogos aquecem o ar em cima das balsas.
  let brasas = null;
  function relogio(T, virada = null) {
    const festa = suave(185, 190, T) * suave(282, 262, T), B = virada?.balsas;
    if (B && !brasas) brasas = B.map((b) => ({ x: b.x, z: b.z, raio: 85, forca: 0, topo: 250 }));
    if (brasas) for (const b of brasas) b.forca = 5.2 * festa;
    anoitece(suave(74, 138, T), festa > 0 && brasas ? brasas : NADA);
  }
  const NADA = [];

  return {
    estado: E, eventos, passo, reinicia, resgata, clima, anoitece, relogio,
    // Para quem desenha pássaro, folha ou nuvem mostrando onde o ar sobe.
    arEm, termicas: T, centroTermica, vento: W, area: R, ajuste: A,
    get inicio() { return inicio; },
  };
}

// O voo já dentro do mapa: tudo o que é lugar sai dos dados. O jogo e os testes usam esta mesma porta.
export function vooNoMapa({ terreno, lugares = {}, obstaculo = null, ajuste } = {}) {
  const a = terreno.area, D = lugares.decolagem ?? { x: 0, z: 0, proa: 0 }, voo = criaVoo({
    altura: terreno.altura, margem: terreno.margem, obstaculo, ajuste, termicas: lugares.termicas, vento: lugares.vento,
    area: a && { x: (a.x0 + a.x1) / 2, z: (a.z0 + a.z1) / 2, raio: Math.min(a.lx, a.lz) / 2 - 200 },
  });
  voo.rampa = { x: D.x, z: D.z, proa: (D.proa ?? 0) * GRAU, modo: 'pronto' }; voo.alvo = lugares.alvo_pouso ?? null;
  return voo;
}
