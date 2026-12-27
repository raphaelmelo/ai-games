// comandos.js: teclado, polegar, mouse, controle de videogame e corpo viram um comando só.
//
//   const comandos = criaComandos(elemento);
//   const c = comandos.le(dt);            // { vira: -1 a 1, freia: 0 a 1, acelera: 0 a 1, manobra: bool }
//   comandos.em('foto', () => ...);       // camera, foto, som, pausa; e no menu: cima, baixo, confirma, volta
//   comandos.usou.curva                   // true depois que a pessoa experimentou (é o que apaga a dica)
//   comandos.corpo = leitorDeCorpo;       // qualquer coisa com .comando { vira, freia, acelera, manobra }, .presenca 0 a 1 e, se quiser, .passo(dt): le() puxa a leitura
//   comandos.ativo = false;               // menus: solta tudo e deixa as teclas para a página
//
// Regra de ouro: o primeiro quadro depois do toque já responde. A maciez vem depois da resposta, nunca antes.

const limita = (x, a, b) => (x < a ? a : x > b ? b : x);
const sinal = (x) => (x < 0 ? -1 : 1);

const SEGURA = {
  ArrowLeft: 'esq', KeyA: 'esq', ArrowRight: 'dir', KeyD: 'dir',
  ArrowDown: 'freia', KeyS: 'freia', ArrowUp: 'acelera', KeyW: 'acelera', Space: 'manobra', ' ': 'manobra',
};
// Estas seguem a letra impressa na tecla, para o desenho da dica bater em qualquer teclado.
const ACAO = { c: 'camera', p: 'foto', m: 'som', escape: 'pausa' };

// Tecla é tudo ou nada: ataca com meio curso no mesmo quadro e completa em poucos centésimos.
function tecla(v, alvo, dt, ataque, sobe, desce) {
  if (alvo !== 0) {
    if (v * alvo < ataque) v = ataque * alvo;
    v += (alvo - v) * (1 - Math.exp(-dt / sobe));
  } else v *= Math.exp(-dt / desce);
  return Math.abs(v) < .004 ? 0 : v;
}
// Eixo: parado, segura o tremor do dedo; em movimento, solta na hora.
function eixo(v, alvo, dt) {
  v += (alvo - v) * (1 - Math.exp(-dt * (1 + Math.abs(alvo - v) * 26) / .05));
  return Math.abs(v) < .004 && alvo === 0 ? 0 : v;
}
const curva = (x, morto, expo) => {
  const a = Math.abs(x); return a <= morto ? 0 : sinal(x) * Math.pow(limita((a - morto) / (1 - morto), 0, 1), expo);
};

export function criaComandos(alvo, { janela = globalThis.window ?? globalThis } = {}) {
  const ouvintes = {}, limpa = [];
  const liga = (onde, tipo, f, op) => { onde?.addEventListener?.(tipo, f, op); limpa.push(() => onde?.removeEventListener?.(tipo, f, op)); };
  const usou = { curva: false, freia: false, acelera: false, manobra: false, camera: false, foto: false, som: false, pausa: false };
  const gasto = { curva: 0, freia: 0, acelera: 0 };
  const saida = { vira: 0, freia: 0, acelera: 0, manobra: false };

  const grosso = !!janela.matchMedia?.('(pointer: coarse)')?.matches;
  let ativo = true, fonte = grosso ? 'toque' : 'teclado', pulso = 0, corpo = null, pesoCorpo = 1, quieto = 9;

  function avisa(nome) {
    if (nome in usou) usou[nome] = true;
    for (const f of ouvintes[nome] || []) f(fonte);
  }

  // ------------------------------------------------------------- teclado
  const baixo = new Set(), T = { vira: 0, freia: 0, acelera: 0 };
  let ultimoLado = 0;
  liga(janela, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target, digita = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));
    if (digita) return;
    const s = SEGURA[e.code] || SEGURA[e.key], a = ACAO[(e.key || '').toLowerCase()];
    if (s && ativo) {
      e.preventDefault?.(); if (e.repeat) return;
      baixo.add(e.code || e.key); fonte = 'teclado'; quieto = 0;
      if (s === 'esq') ultimoLado = -1; else if (s === 'dir') ultimoLado = 1;
      if (s === 'manobra') { pulso = .12; usou.manobra = true; }
    } else if (a && !e.repeat) { if (ativo) { fonte = 'teclado'; e.preventDefault?.(); } avisa(a); }
  });
  liga(janela, 'keyup', (e) => {
    const k = e.code || e.key; if (baixo.delete(k) && ativo) e.preventDefault?.();   // sem isto o espaço clica no botão em foco
  });
  const segura = (nome) => { for (const k of baixo) if (SEGURA[k] === nome) return true; return false; };

  // ------------------------------------------------------------- polegar e mouse
  // O centro nasce onde o dedo pousa e vai atrás dele: virar a mão para o outro lado responde na hora.
  const polegar = { ativo: false, id: -1, x0: 0, y0: 0, x: 0, y: 0, raio: 70, mouse: false };
  const D = { vira: 0, freia: 0, acelera: 0 };
  let segundo = -1, botao2 = false;
  const raio = (mouse) => {
    const w = alvo?.clientWidth || janela.innerWidth || 800, h = alvo?.clientHeight || janela.innerHeight || 600;
    return mouse ? 120 : limita(Math.min(w, h) * .17, 52, 92);
  };
  function manobraDedo() { pulso = .14; usou.manobra = true; quieto = 0; }
  if (alvo?.style) { alvo.style.touchAction = 'none'; alvo.style.webkitUserSelect = alvo.style.userSelect = 'none'; alvo.style.webkitTouchCallout = 'none'; }
  liga(alvo, 'pointerdown', (e) => {
    if (!ativo) return;
    const mouse = e.pointerType === 'mouse'; fonte = mouse ? 'mouse' : 'toque'; quieto = 0;
    if (mouse && e.button === 2) { botao2 = true; manobraDedo(); return; }
    if (mouse && e.button !== 0) return;
    if (polegar.ativo) { segundo = e.pointerId; manobraDedo(); return; }
    Object.assign(polegar, { ativo: true, id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, raio: raio(mouse), mouse });
    try { alvo.setPointerCapture?.(e.pointerId); } catch { /* ponteiro já solto */ }
  });
  liga(alvo, 'pointermove', (e) => {
    if (e.pointerId !== polegar.id || !polegar.ativo) return;
    polegar.x = e.clientX; polegar.y = e.clientY; quieto = 0;
    const dx = polegar.x - polegar.x0, dy = polegar.y - polegar.y0, d = Math.hypot(dx, dy), max = polegar.raio * 1.12;
    if (d > max) { polegar.x0 = polegar.x - dx / d * max; polegar.y0 = polegar.y - dy / d * max; }
  });
  const solta = (e) => {
    if (e.pointerType === 'mouse' && e.button === 2) botao2 = false;
    if (e.pointerId === segundo) segundo = -1;
    if (e.pointerId === polegar.id) { polegar.ativo = false; polegar.id = -1; }
  };
  liga(alvo, 'pointerup', solta); liga(alvo, 'pointercancel', solta); liga(alvo, 'lostpointercapture', solta);
  liga(alvo, 'contextmenu', (e) => e.preventDefault?.());
  liga(alvo, 'gesturestart', (e) => e.preventDefault?.());

  // ------------------------------------------------------------- controle de videogame
  const J = { vira: 0, freia: 0, acelera: 0, manobra: false }, antes = [];
  let menuY = 0;
  function leControle() {
    J.vira = J.freia = J.acelera = 0; J.manobra = false;
    let g = null; try { for (const p of janela.navigator?.getGamepads?.() || []) if (p && p.connected && p.axes.length >= 2) { g = p; break; } } catch { return; }
    if (!g) return;
    const b = (i) => g.buttons[i]?.value || (g.buttons[i]?.pressed ? 1 : 0);
    const bateu = (i) => { const agora = b(i) > .5, foi = agora && !antes[i]; antes[i] = agora; return foi; };
    const x = limita(curva(g.axes[0] || 0, .15, 1.4) + b(15) - b(14), -1, 1), y = limita(curva(g.axes[1] || 0, .22, 1.3) + b(13) - b(12), -1, 1);
    // Os gatilhos são os batoques: cada mão puxa um lado, as duas juntas freiam.
    const le = b(6), ld = b(7);
    J.vira = limita(x + (ld - le), -1, 1); J.freia = Math.max(y, 0, Math.min(le, ld)); J.acelera = Math.max(-y, 0); J.manobra = b(0) > .5;
    if (Math.abs(J.vira) > .05 || J.freia || J.acelera || J.manobra) { quieto = 0; if (ativo) fonte = 'controle'; }
    const a = bateu(0), volta = bateu(1), foto = bateu(2), cam = bateu(3), som = bateu(8), pausa = bateu(9);
    if (ativo) { if (a) { pulso = .12; usou.manobra = true; } if (foto) avisa('foto'); if (cam) avisa('camera'); }
    else {
      if (a) avisa('confirma'); if (volta) avisa('volta');
      const m = y > .5 ? 1 : y < -.5 ? -1 : 0; if (m && m !== menuY) avisa(m > 0 ? 'baixo' : 'cima'); menuY = m;
    }
    if (som) avisa('som'); if (pausa) avisa('pausa');
  }

  function soltaTudo() {
    baixo.clear(); polegar.ativo = false; polegar.id = segundo = -1; botao2 = false; pulso = 0; ultimoLado = 0;
    for (const o of [T, D]) o.vira = o.freia = o.acelera = 0;
  }
  liga(janela, 'blur', soltaTudo);
  liga(janela.document, 'visibilitychange', () => { if (janela.document.hidden) soltaTudo(); });

  // ------------------------------------------------------------- leitura
  function le(dt) {
    dt = limita(dt || 0, 0, .1); quieto += dt; pulso = Math.max(0, pulso - dt);
    leControle(); corpo?.passo?.(dt);
    const e = segura('esq'), d = segura('dir');
    T.vira = tecla(T.vira, ativo ? (e && d ? ultimoLado : d ? 1 : e ? -1 : 0) : 0, dt, .56, .085, .06);
    T.freia = tecla(T.freia, ativo && segura('freia') ? 1 : 0, dt, .46, .15, .09);
    T.acelera = tecla(T.acelera, ativo && segura('acelera') ? 1 : 0, dt, .5, .11, .09);

    let dx = 0, dy = 0;
    if (polegar.ativo && ativo) {
      dx = (polegar.x - polegar.x0) / polegar.raio; dy = (polegar.y - polegar.y0) / polegar.raio;
      dx = curva(dx, .07, 1.3);
      dy = curva(dy, .24 + .16 * Math.min(Math.abs(dx), 1), 1.15);     // o polegar anda em arco: isso não pode virar freio
    }
    D.vira = eixo(D.vira, dx, dt); D.freia = eixo(D.freia, Math.max(dy, 0), dt); D.acelera = eixo(D.acelera, Math.max(-dy, 0), dt);

    let vira = T.vira + D.vira + J.vira, freia = Math.max(T.freia, D.freia, J.freia), acelera = Math.max(T.acelera, D.acelera, J.acelera);
    let manobra = segura('manobra') || segundo >= 0 || botao2 || J.manobra || pulso > 0;
    // O corpo manda quando as mãos não estão em mais nada; encostar numa tecla passa na frente na hora.
    if (corpo) {
      const c = corpo.comando || corpo, p = corpo.presenca ?? 1, livre = quieto > 1.1 ? 1 : 0;
      pesoCorpo += (livre - pesoCorpo) * (livre ? 1 - Math.exp(-dt / .4) : 1);
      const k = p * pesoCorpo; vira += c.vira * k; freia = Math.max(freia, c.freia * k); acelera = Math.max(acelera, c.acelera * k); manobra ||= c.manobra && k > .5;
      if (livre && p > .5) fonte = 'corpo'; else if (p < .2 && fonte === 'corpo') fonte = grosso ? 'toque' : 'teclado';   // sem a pessoa na frente, a dica volta a falar de tecla ou de dedo
    }
    if (!ativo) { vira = freia = acelera = 0; manobra = false; }
    saida.vira = limita(vira, -1, 1); saida.freia = limita(freia, 0, 1); saida.acelera = limita(acelera, 0, 1); saida.manobra = !!manobra;

    if (ativo) {
      if (Math.abs(saida.vira) > .4 && (gasto.curva += dt) > .25) usou.curva = true;
      if (saida.freia > .4 && (gasto.freia += dt) > .2) usou.freia = true;
      if (saida.acelera > .4 && (gasto.acelera += dt) > .2) usou.acelera = true;
      if (saida.manobra) usou.manobra = true;
    }
    return saida;
  }

  return {
    le, usou, polegar, saida,
    get fonte() { return fonte; },
    get ativo() { return ativo; },
    set ativo(v) { if (v === ativo) return; ativo = !!v; soltaTudo(); },
    get corpo() { return corpo; },
    set corpo(c) { corpo = c; pesoCorpo = 1; if (c) quieto = 9; else if (fonte === 'corpo') fonte = grosso ? 'toque' : 'teclado'; },
    em(nome, f) { (ouvintes[nome] ||= []).push(f); return () => { ouvintes[nome] = ouvintes[nome].filter((g) => g !== f); }; },
    // Tremida curta na mão: areia, água, tranco. Some sozinha onde o aparelho não tem motor.
    treme(forca = .5, ms = 60) {
      if (fonte === 'toque') { try { janela.navigator?.vibrate?.(Math.round(ms * limita(forca, .2, 1))); } catch { /* sem motor */ } }
      if (fonte === 'controle') for (const p of janela.navigator?.getGamepads?.() || []) p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: forca * .7, weakMagnitude: forca })?.catch?.(() => {});
    },
    desliga() { soltaTudo(); for (const f of limpa) f(); limpa.length = 0; },
  };
}
