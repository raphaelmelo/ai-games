// camera.js: quem conta o voo. Três olhares: atrás (o principal), perto (de baixo, com o pano aceso por cima) e dentro.
//
//   const camera = criaCamera(K, camExistente);   // o segundo parâmetro é opcional
//   camera.asa = asa;                              // com ela a vista de dentro fica presa ao corpo de verdade
//   camera.atualiza(dt, voo.estado, terreno);      // terreno: { altura(x, z), obstaculo?(x, y, z, r) }
//   camera.relogio(ctx.dia.T, ctx.virada);         // abre e recua sozinha três segundos antes da meia-noite e volta no fim da queima
//   camera.troca(); camera.modo; camera.corte();   // atras, perto, dentro. corte: sem mola neste quadro (troca de cena, resgate)
//   camera.titulo({ sol, x });                     // abertura: de frente para o piloto, contra o sol. sol: vetor para ele; x: -1 a 1, onde ele fica na tela
//   camera.revela();                               // no toque em Partiu voar: gira por fora até as costas dele e mostra a praia. revela(q) guia na mão, q de 0 a 1
//   camera.virada({ x, y, z });                    // três segundos antes da meia-noite: abre e recua para caber a festa; camera.estouro(forca) no primeiro fogo
//
// Regra: gira rápido e para macio. O horizonte mora entre 30% e 48% do alto da tela e a asa inteira cabe quase sempre.

const GRAU = Math.PI / 180, VOLTA = Math.PI * 2;
const limita = (x, a, b) => (x < a ? a : x > b ? b : x);
const mistura = (a, b, t) => a + (b - a) * t;
const suave = (a, b, x) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const segue = (dt, tau) => 1 - Math.exp(-dt / tau);
const volta = (a) => { a = (a + Math.PI) % VOLTA; return (a < 0 ? a + VOLTA : a) - Math.PI; };

export const LENTE = {
  longe: 13.2, alto: 2.55, campo: 58, campoVeloz: 77,      // atrás, no cruzeiro
  rente: 7.6, altoRente: .18, horizonteRente: .60,         // colado na água: a câmera desce junto, o pé quase risca a lente e a asa enche o alto
  longeAlto: 17.5, altoAlto: 4.6,                          // lá em cima, para mostrar a enseada
  perto: { longe: 7.0, alto: -.55, campo: 79, campoVeloz: 88, arfa: 17.5 },   // colada nas costas e um pouco abaixo: a asa enche o alto da tela
  titulo: { longe: 13.2, sobe: .5, campo: 47, arfa: 9.5, dura: 2.8, lado: .36 }, // abertura contra o sol e o giro que revela a praia
  rola: .35, rolaMax: 30,                                  // quanto o horizonte inclina com a asa, e o teto em graus
  horizonte: .445, horizonteAlto: .36,                     // fração da tela, do alto para baixo
};

export function criaCamera(K, existente) {
  const cam = existente || new K.PerspectiveCamera(LENTE.campo, 16 / 9, .3, 60000), L = { ...LENTE }, modos = ['atras', 'perto', 'dentro'];
  let modo = 0, asa = null, novo = true, t = 0, misturaT = 1, ab = null, fe = null, antesT = 0;
  // Tudo o que tem mola fica aqui.
  const S = { az: 0, vaz: 0, el: .19, d: L.longe, r: 0, vr: 0, olha: 0, campo: L.campo, ar: 0, px: 0, py: 0, pz: 0, vm: 14, encurta: 1, hz: L.horizonte, azLoop: 0, cy: 0, soco: 0, gx: 0, gy: 0, dy: 0 };
  const q = new K.Quaternion(), qa = new K.Quaternion(), qb = new K.Quaternion(), e = new K.Euler(0, 0, 0, 'YXZ'), v = new K.Vector3(), antes = { p: new K.Vector3(), q: new K.Quaternion(), f: L.campo };

  const chao = (T, x, z) => { const h = T && T.altura ? T.altura(x, z) : 0; return h > 0 ? h : 0; };
  // Ruído macio e sem sorteio: três senos que nunca se encontram.
  const treme = (a, k) => Math.sin(a * 1.0 + k) * .5 + Math.sin(a * 2.17 + k * 2.3) * .3 + Math.sin(a * 4.31 + k * 1.7) * .2;

  function atras(dt, E, T) {
    const chaoM = E.modo !== 'voando', loop = E.loop > 0 ? Math.sin(Math.PI * limita(E.loop, 0, 1)) : 0, h = E.altSolo, ras = E.rasante, veloz = suave(14, 40, S.vm), cima = suave(45, 170, h), parado = E.modo === 'pronto' || E.modo === 'pousado';
    // ---- para onde a câmera se põe
    const alvoAz = E.proa + (parado ? .42 : 0) + loop * .50, w = parado ? 1.6 : E.loop > 0 ? 3 : mistura(5.2, 6.6, suave(.5, 1.6, Math.abs(E.giroV))), n = Math.max(1, Math.ceil(dt * 120)), hh = dt / n;
    for (let i = 0; i < n; i++) { const f = volta(alvoAz - S.az); S.vaz += (f * w * w - 1.72 * w * S.vaz + (E.loop > 0 || parado ? 0 : E.giroV * 1.35 * w)) * hh; S.az = volta(S.az + S.vaz * hh); const fr = limita(E.inclina * L.rola, -L.rolaMax * GRAU, L.rolaMax * GRAU) * (1 - loop); S.vr += ((fr - S.r) * 62 - 13.2 * S.vr) * hh; S.r += S.vr * hh; }
    // Mais longe e mais alto lá em cima, perto e baixo no rasante; quem acelera foge um pouco da câmera.
    let D = mistura(L.longe, L.longeAlto, cima), H = mistura(L.alto, L.altoAlto, cima); D = mistura(D, L.rente, ras); H = mistura(H, L.altoRente, ras); D -= 1.5 * veloz * (1 - cima * .5) * (1 - .7 * ras);
    const pt = modo === 1, LP = L.perto; if (pt) { D = LP.longe - .5 * veloz; H = mistura(LP.alto, .1, ras); }
    if (pt && E.modo !== 'agua') { if (chaoM) H = .35; } else if (E.modo === 'pronto') { D = 11.5; H = 2.7; } else if (E.modo === 'correndo') { D = mistura(10.2, 11.2, suave(0, 2, E.tempo)); H = 2.2; } else if (E.modo === 'pousado') { D = 11.5; H = 2.6; } else if (E.modo === 'agua') { D = 10.5; H = 3.4; }
    D += loop * 6 + limita((E.v - S.vm) * .32, -1.2, 2.4) * (pt ? .5 : 1 - .6 * ras); H += loop * 3;
    // Tela em pé: afasta e abre para a asa caber de ponta a ponta.
    const as = cam.aspect || 1.78, emPe = suave(1.25, .5, as); D = pt ? D * (1 + .20 * emPe) : Math.max(D * (1 + .16 * emPe), 14.2 * emPe);
    S.d += (D - S.d) * segue(dt, chaoM ? .5 : .42);
    const gam = E.loop > 0 ? 0 : limita(E.gama, -1, .9), mer = (gam < 0 ? -gam * .40 : -gam * .30) * (pt ? .6 : 1), el = Math.atan2(H, D) + mer; S.el += (el - S.el) * segue(dt, .26);
    // ---- alvo: o piloto, com um atraso curto que deixa a asa mexer na tela
    const seg = E.loop > 0 ? .30 : .055, ad = novo ? 0 : seg * .92, k1 = segue(dt, seg); S.px += (E.pos.x + E.vel.x * ad - S.px) * k1; S.py += (E.pos.y + E.vel.y * ad - S.py) * k1; S.pz += (E.pos.z + E.vel.z * ad - S.pz) * k1;
    const ca = Math.cos(S.el) * S.d * S.encurta, sa = Math.sin(S.el) * S.d * S.encurta, sx = Math.sin(S.az), cz = -Math.cos(S.az); let x = S.px - sx * ca, y = S.py + sa, z = S.pz - cz * ca;
    // ---- nunca dentro do prédio, do chão ou da água
    let livre = 1; if (T && T.obstaculo) { for (let i = 2; i <= 9; i++) { const f = i / 9; if (T.obstaculo(mistura(E.pos.x, x, f), mistura(E.pos.y + 1.2, y, f), mistura(E.pos.z, z, f), .55)) { livre = Math.max(.28, (i - 1.3) / 9); break; } } }
    S.encurta += (Math.min(1, livre * S.encurta + (livre >= 1 ? 1 - S.encurta : 0)) - S.encurta) * segue(dt, livre < 1 ? .05 : .9);
    let piso = -1e9; for (const f of [.4, .7, 1]) { const c = chao(T, mistura(E.pos.x, x, f), mistura(E.pos.z, z, f)) + (f === 1 ? 1.15 : .8); piso = Math.max(piso, f === 1 ? c : E.pos.y + (c - E.pos.y) / f); }
    const sobe = Math.max(0, piso - y); S.dy += (sobe - S.dy) * segue(dt, sobe > S.dy ? .04 : .5); y = Math.max(y + S.dy, chao(T, x, z) + (E.sobreAgua ? 1.25 : .75));
    // ---- para onde ela olha
    // Em pé a tela é estreita: em vez de olhar para dentro da curva, a mira vai para o meio entre o piloto e o velame inclinado, e a asa não escapa pelo lado.
    const paraDentro = limita(E.giroV * .20, -.24, .24) * (1 - .75 * emPe), paraAsa = pt ? 0 : emPe * Math.atan(7.2 * Math.sin(limita(E.inclina, -1.3, 1.3)) * .32 / S.d);
    S.olha += ((paraDentro + paraAsa) * (1 - loop) - S.olha) * segue(dt, .16);
    S.hz += (mistura(mistura(L.horizonte, L.horizonteAlto, cima), L.horizonteRente, ras) - S.hz) * segue(dt, .5);
    // Campo: abre com a velocidade; no aparelho em pé abre o que for preciso para a asa.
    const precisa = 2 * Math.atan(5.65 / (S.d - .4) / as) / GRAU, campo = pt ? mistura(LP.campo, LP.campoVeloz, veloz) + 5 * emPe : Math.min(Math.max(mistura(L.campo, L.campoVeloz, veloz) + 7 * ras + 5 * loop, Math.min(precisa, 84)), 86); S.campo += (campo - S.campo) * segue(dt, .30);
    const meio = Math.tan(S.campo * GRAU / 2), ar0 = pt ? LP.arfa * GRAU * (1 - .35 * ras) : -Math.atan((1 - 2 * S.hz) * meio); let ar = ar0 + (E.loop > 0 ? 0 : gam * (gam < 0 ? .48 : .34)); if (sobe > 0 || S.dy > .05) ar -= Math.atan(S.dy / S.d) * .42;
    if (E.loop > 0) { const dx = E.pos.x - x, dz = E.pos.z - z; ar = mistura(ar, Math.atan2(E.pos.y + 1.5 - y, Math.hypot(dx, dz)) * .8, loop); }
    S.ar += (ar - S.ar) * segue(dt, .19);
    const am = (.0011 + .0040 * E.turbulencia + .0030 * ras * veloz + .020 * E.chacoalho * E.chacoalho) * (parado ? .3 : 1), f0 = t * mistura(5, 15, Math.max(veloz, E.chacoalho));
    e.set(S.ar + am * treme(f0, 1), -(S.az + S.olha) + am * treme(f0, 5), -S.r + am * .8 * treme(f0 * .8, 9)); q.setFromEuler(e); v.set(x, y, z);
    return S.campo;
  }

  function dentro(dt, E) {
    // Um palmo atrás dos olhos: é o que põe mãos, tirantes e pés no quadro sem lente de olho de peixe.
    if (asa) { qa.copy(asa.grupo.quaternion); v.set(0, .425, .215).applyQuaternion(qa).add(asa.grupo.position); } else { e.set(E.arfa, -E.proa, -E.inclina); qa.setFromEuler(e); v.set(0, .425, .215).applyQuaternion(qa); v.x += E.pos.x; v.y += E.pos.y; v.z += E.pos.z; }
    S.gx += (limita(E.giroV * .24, -.34, .34) - S.gx) * segue(dt, .18); S.gy += (limita(-.13 + E.gama * .10 - .05 * E.rasante, -.4, .2) - S.gy) * segue(dt, .25);
    const am = .0012 + .006 * E.turbulencia + .003 * E.rasante * suave(14, 38, E.v) + .03 * E.chacoalho * E.chacoalho, f0 = t * mistura(6, 17, E.chacoalho);
    e.set(S.gy + am * treme(f0, 2), -S.gx + am * treme(f0, 6), am * treme(f0, 8)); qb.setFromEuler(e); q.copy(qa).multiply(qb);
    // O corpo sente a curva inteira; o olho desconta um quarto dela.
    e.setFromQuaternion(q, 'YXZ'); if (!(E.loop > 0)) e.z *= .76; q.setFromEuler(e);
    const as = cam.aspect || 1.78; S.campo += (mistura(80, 92, suave(14, 40, S.vm)) + 8 * suave(1.2, .5, as) - S.campo) * segue(dt, .3); return S.campo;
  }

  // ------------------------------------------------------------------ abertura
  // A pose do título é uma esfera em volta do piloto: azimute do sol, altura escolhida para o sol passar por cima do morro.
  function armaTitulo(E, T) {
    const s = ab.sol, azS = Math.atan2(s.x, -s.z), alt = Math.asin(limita(s.y / Math.hypot(s.x, s.y, s.z), -1, 1)), L0 = L.titulo; let az = azS + 3 * GRAU, sobe = L0.sobe, melhor = -1e9;
    // Procura de onde o sol aparece livre, o mais perto possível de ficar atrás do piloto e sem subir a câmera à toa.
    for (let g = 0; g <= 40; g += 4) for (const m of g ? [1, -1] : [1]) for (let h = L0.sobe; h <= 3.6; h += .75) {
      const a = azS + (3 + g * m) * GRAU, px = E.pos.x - Math.sin(a) * L0.longe, pz = E.pos.z + Math.cos(a) * L0.longe, py = E.pos.y + h; let pior = -9;
      for (let d = 16; d < 1400; d *= 1.16) { const c = chao(T, px + Math.sin(azS) * d, pz - Math.cos(azS) * d); pior = Math.max(pior, Math.atan2(c + (d > 34 ? 6 : .5) - py, d)); }
      const livre = suave(-1.5 * GRAU, 1.5 * GRAU, alt - pior), solo = chao(T, px, pz) + 1.2 > py ? 1 : 0, nota = livre * 60 - g - (h - L0.sobe) * 3 - solo * 40; if (nota > melhor) { melhor = nota; az = a; sobe = h; ab.solLivre = livre; }
    }
    // Lado do giro: por onde o chão é mais baixo. É o lado do mar, onde nada atravessa a câmera.
    let lado = ab.lado; if (!lado) for (const q of [1, -1]) { let c = 0; for (const f of [.25, .5, .75]) { const a = az + q * Math.abs(volta2(E.proa - az, q)) * f; c = Math.max(c, chao(T, E.pos.x - Math.sin(a) * 12, E.pos.z + Math.cos(a) * 12)); } if (!lado || c < ab.chao - .5) { lado = q; ab.chao = c; } }
    ab.az = az; ab.sobe = sobe; ab.lado = lado; ab.pronta = true;
  }
  const volta2 = (a, lado) => { a %= VOLTA; if (lado > 0 && a < 0) a += VOLTA; if (lado < 0 && a > 0) a -= VOLTA; return a; };
  function abertura(dt, E, T) {
    if (!ab.pronta) armaTitulo(E, T);
    if (ab.auto && ab.q < 1) ab.q = Math.min(1, ab.q + dt / L.titulo.dura);
    const L0 = L.titulo, as = cam.aspect || 1.78, emPe = suave(1.25, .5, as), q0 = limita(ab.q, 0, 1), k = q0 * q0 * (3 - 2 * q0), a = 1 - Math.pow(1 - k, 1.35), resp = (1 - k) * Math.sin(ab.t * .21) * .045; ab.t += dt;
    // Pose de chegada: a câmera de trás, já rodando com as molas dela, para o fim do giro não ter emenda.
    const campoC = atras(dt, E, T), cx = v.x, cy = v.y, cz = v.z; e.setFromQuaternion(q, 'YXZ'); const oy = -e.y, ox = e.x, or = e.z, dx = E.pos.x - cx, dz = E.pos.z - cz, azC = Math.atan2(dx, -dz), dC = Math.hypot(dx, dz), hC = cy - E.pos.y;
    const giro = volta2(azC - ab.az, ab.lado), az = ab.az + giro * a + resp, d = mistura(L0.longe * (1 + .42 * emPe), dC, a) + Math.sin(Math.PI * a) * .8, h = mistura(ab.sobe + .25 * Math.sin(ab.t * .17), hC, a) + Math.sin(Math.PI * a) * 1.1;
    let x = E.pos.x - Math.sin(az) * d, z = E.pos.z + Math.cos(az) * d, y = Math.max(E.pos.y + h, chao(T, x, z) + 1.3);
    const desvio = -ab.x * L0.lado * (1 - emPe) * (1 - a), olhoY = az + desvio + volta(oy - azC) * a, campo = mistura(L0.campo + 20 * emPe, campoC, a) + Math.sin(Math.PI * a) * 7, arfa = mistura(L0.arfa * GRAU - Math.atan((y - E.pos.y - L0.sobe) / d) * .8, ox, a);
    v.set(x, y, z); e.set(arfa, -olhoY, or * a); q.setFromEuler(e); if (ab.q >= 1) { ab = null; }
    return campo;
  }

  // ------------------------------------------------------------------ virada
  // Sem tirar o controle: abre o campo e recua; quem está de costas para a festa ganha uma virada de cabeça só na câmera.
  function festa(dt, E, campo) {
    const alvo = fe.liga ? 1 : 0; fe.k += (alvo - fe.k) * segue(dt, fe.liga ? .85 : 1.6); fe.tranco *= Math.exp(-dt / .55); fe.vt += dt; if (!fe.liga && fe.k < .004) { fe = null; return campo; }
    const k = fe.k, dx = fe.x - E.pos.x, dz = fe.z - E.pos.z; e.setFromQuaternion(q, 'YXZ'); const olha = -e.y, falta = volta(Math.atan2(dx, -dz) - olha), longe = Math.abs(falta);
    // livra: na tela deitada a festa para a um terço do quadro, senão a asa tapa o número que os drones desenham.
    // Auge: da contagem dos drones até uns segundos depois da meia-noite a festa manda no olhar, esteja a pessoa voando para onde for; depois volta a ser só um convite.
    const g = E.modo === 'pousado' ? 1 : fe.auge ?? 0, livra = .34 * g * suave(.7, 1.4, cam.aspect || 1.78), resta = Math.sign(falta) * Math.max(0, longe - livra), vira = limita(resta * suave(mistura(.35, .15, g), mistura(.9, .5, g), longe) * mistura(.55, .92, g), -mistura(1.05, 2.2, g), mistura(1.05, 2.2, g)) * k; fe.v += (vira - fe.v) * segue(dt, mistura(.9, .6, g));
    const recua = 6.5 * k, fx = Math.sin(olha + fe.v), fz = -Math.cos(olha + fe.v), sx = Math.sin(olha), sz = -Math.cos(olha), d = S.d + recua;
    // Gira em volta do piloto, para ele e a asa continuarem no quadro enquanto a cabeça vira.
    if (modo === 0) { v.x += (sx - fx) * S.d * .92 - fx * recua * .92; v.z += (sz - fz) * S.d * .92 - fz * recua * .92; v.y += recua * .16; void d; }
    // a queima abre a 140 e 250 m de altura: o olhar sobe para ela caber
    const tr = fe.tranco * Math.exp(-fe.vt * 1.1), sob = Math.sin(fe.vt * 13) * tr; const ergue = limita(Math.atan2(fe.y + 45 - E.pos.y, Math.hypot(dx, dz)) * mistura(.42, .66, g), 0, mistura(.21, .42, g)) * suave(1.7, .5, Math.abs(volta(falta - fe.v))); e.x += (.035 + ergue) * k + sob * .016; e.y -= fe.v; e.z += Math.sin(fe.vt * 9.3 + 1) * tr * .012; q.setFromEuler(e); v.y += sob * .22;
    return campo + 13 * k + tr * 3.5;
  }

  function atualiza(dt, E, T) {
    dt = limita(dt, 0, .1); t += dt;
    if (novo) { S.az = E.proa + (E.modo === 'pronto' ? .42 : 0); S.vaz = S.vr = 0; S.r = E.inclina * L.rola; S.px = E.pos.x; S.py = E.pos.y; S.pz = E.pos.z; S.vm = E.v; S.encurta = 1; S.dy = 0; S.olha = 0; S.gx = 0; S.gy = -.13; }
    S.vm += (E.v - S.vm) * segue(dt, .45);
    const passos = novo ? 90 : 1; let campo = L.campo; for (let i = 0; i < passos; i++) { const d = novo ? 1 / 30 : dt; campo = ab ? abertura(novo ? 0 : d, E, T) : modo === 2 ? dentro(d, E) : atras(d, E, T); if (novo) { S.vaz *= .5; } }
    if (fe) campo = festa(novo ? 0 : dt, E, campo);
    if (asa && modo < 2 && !ab) { const c = asa.pontos.velame, d = v.distanceTo(c); if (d < 4.8 && d > .01) v.sub(c).multiplyScalar(4.8 / d).add(c); }   // na puxada o velame vem para trás: a lente sai da frente
    // Troca de câmera: um deslize curto em vez de um corte seco.
    if (misturaT < 1 && !novo) { misturaT = Math.min(1, misturaT + dt / .42); const k = misturaT * misturaT * (3 - 2 * misturaT); cam.position.lerpVectors(antes.p, v, k); cam.quaternion.slerpQuaternions(antes.q, q, k); campo = mistura(antes.f, campo, k); antes.p.x += E.vel.x * dt; antes.p.y += E.vel.y * dt; antes.p.z += E.vel.z * dt; }
    else { cam.position.copy(v); cam.quaternion.copy(q); }
    const perto = modo === 2 ? .05 : .35; if (Math.abs(cam.fov - campo) > .004 || cam.near !== perto) { cam.fov = campo; cam.near = perto; } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); novo = false;
    return cam;
  }

  const api = {
    cam, atualiza, lente: L,
    get modo() { return modos[modo]; }, set modo(m) { const i = modos.indexOf(m); if (i >= 0 && i !== modo) poe(i); },
    get asa() { return asa; }, set asa(a) { asa = a; },
    troca() { poe((modo + 1) % modos.length); return modos[modo]; },
    corte() { novo = true; misturaT = 1; },
    titulo({ sol = { x: 0, y: .15, z: -1 }, x = .55, lado = 0 } = {}) { ab = { sol: { x: sol.x, y: sol.y, z: sol.z }, x, lado, q: 0, auto: false, pronta: false, chao: 1e9, t: 0 }; modo = 0; novo = true; misturaT = 1; },
    revela(q) { if (!ab) return 1; if (q === undefined) ab.auto = true; else ab.q = limita(q, 0, 1); return ab.q; },
    get abrindo() { return ab ? ab.q : 1; },
    virada(alvo) { if (alvo) fe = Object.assign(fe || { k: 0, v: 0, tranco: 0, vt: 9 }, { x: alvo.x, y: alvo.y, z: alvo.z, liga: true }); else if (fe) fe.liga = false; },
    // Segue o relógio do dia: abre três segundos antes da meia-noite, sacode no primeiro fogo, volta ao normal no fim da queima.
    relogio(T, virada) { const c = virada?.alvo ?? virada?.centro; if (!c) return; if (T > 179.4 && T < 262) { api.virada(c); fe.auge = suave(198, 193, T); if (antesT < 185 && T >= 185) api.estouro(1); } else if (fe?.liga) api.virada(null); antesT = T; },
    estouro(forca = 1) { if (fe) { fe.tranco = Math.min(1.4, fe.tranco + forca); fe.vt = 0; } },
  };
  function poe(i) { antes.p.copy(cam.position); antes.q.copy(cam.quaternion); antes.f = cam.fov; misturaT = 0; modo = i; if (i < 2) S.d = i ? L.perto.longe : L.longe; }
  return api;
}
