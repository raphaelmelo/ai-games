// interface.js: a tela do Partiu Litoral. Abertura, relógio, instrumento, legenda, achados, contagem, pausa, corpo, cartão e foto.
//
//   const tela = criaInterface(document.body);                 // o css vem na página (id css-tela) ou de interface.css
//   tela.carrega(.4, 'Estendendo o pano');                     // 0 a 1
//   tela.abertura();  tela.voo();  tela.pausa();
//   tela.atualiza(dt, voo.estado, { T, hora, vibe, nivel, usou, fonte, asa, alvo, contagem, dentro, corpo });
//   for (const n of regras.atualiza(dt, estado)) tela.novidade(n);
//   tela.guarda(id, canvas, troca);                            // fotos automáticas pedidas pelas regras
//   tela.cartao(regras.resumo());
//   tela.foto({ retrato: () => canvas, paisagem: () => canvas, lugar });
//   tela.em('voar', f);   // voar, hora(T), continua, recomeca, som, camera, foto, pausa, fechaFoto, telaCheia, tentar
//                         // e, para o corpo.js: abriu, ligaCamera, desisteCorpo, teclado
//
// extra: T e hora vêm de ctx.dia; alvo é ponto na tela em pixels de CSS; corpo é o leitor de corpo.js.
// Onde cada coisa mora: a asa ocupa o alto e o meio da tela. Então a hora fica num pano no canto, os botões no outro, o instrumento embaixo à esquerda,
// e todo aviso (frase, dica, o que a pessoa acabou de fazer) é legenda embaixo, no meio, um de cada vez. Nunca dois juntos, nunca em cima da asa.

const limita = (x, a, b) => (x < a ? a : x > b ? b : x);
const suave = (a, b, x) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const cria = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const seguro = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const grosso = () => { try { return matchMedia('(pointer:coarse)').matches; } catch { return false; } };
const COR = { petroleo: '#0b3d47', areia: '#fff6e2', sol: '#ffc22e', laranja: '#f07a1e', coral: '#c23f25', mar: '#177f86', raso: '#46b8aa' };

// ------------------------------------------------------------------ o relógio do voo
// Segundos de voo para hora do dia, a mesma tabela do SURPRESA.md. Serve de reserva quando ctx.dia não vier.
const DIA = [[-70, 17 + 1 / 6], [0, 18 + 1 / 6], [30, 18.4], [60, 18 + 38 / 60], [80, 18 + 47 / 60], [98, 18 + 56 / 60], [106, 19 + 2 / 60], [130, 19 + 1 / 3], [150, 19.75], [165, 23 + 55 / 60], [175, 23 + 59 / 60 + 50 / 3600], [185, 24]];
const passa = (tab, de, para, x) => { let i = 1; while (i < tab.length - 1 && tab[i][de] < x) i++; const a = tab[i - 1], b = tab[i], t = (x - a[de]) / (b[de] - a[de]); return a[para] + (b[para] - a[para]) * Math.max(0, t); };
export const VIRADA = 185, POENTE = 92;
// Lugar do astro na corda do relógio: desce até o poente, no fundo, e sobe como lua até a virada.
const naCorda = (T) => limita(T < POENTE ? .5 * (T + 70) / (POENTE + 70) : .5 + .5 * (T - POENTE) / (VIRADA - POENTE), 0, 1);
export const horaDe = (T) => (T >= VIRADA ? 24 + (T - VIRADA) / 3600 : passa(DIA, 0, 1, T));
export const tempoDe = (hora) => (hora >= 24 ? VIRADA + (hora - 24) * 3600 : passa(DIA, 1, 0, hora));
export const relogio = (hora) => { const m = Math.floor(hora * 60 + 1e-6), h = Math.floor(m / 60) % 24; return `${h < 10 ? '0' : ''}${h}:${String(m % 60).padStart(2, '0')}`; };
const falta = (hora) => { const m = Math.max(1, Math.round((24 - hora) * 60)), h = Math.floor(m / 60); return h ? `${h}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`; };

// ------------------------------------------------------------------ desenhos
export function letreiro() {
  return `<svg class="pl-letreiro" viewBox="-534 -130 1068 488" aria-hidden="true"><g class="r">${LETRA.linhas.map((d, i) => `<path style="--i:${i}" d="${d}"/>`).join('')}</g>${LETRA.corpo.map((d, i) => `<g class="pl-cel" style="--i:${i};transform-origin:${LETRA.pes[i][0]}px ${LETRA.pes[i][1]}px"><path class="f" d="${LETRA.faixa[i]}"/><path class="k" d="${d}"/></g>`).join('')}<path class="t" d="${LETRA.litoral}"/></svg>`;
}
// Um pano com quatro cantos puxados. Estica para qualquer tamanho.
const PANO = 'M0 0C30 13 70 13 100 0C98.4 32 98.4 68 100 100C70 87 30 87 0 100C1.6 68 1.6 32 0 0Z';
const faixa = (texto, acao, classe = '', cordas = false) => `<button type="button" class="pl-faixa ${classe}" data-a="${acao}"><svg class="pl-tecido" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${PANO}"/><path class="p" d="${PANO}"/><path class="o" d="M0 0C30 13 70 13 100 0C99.4 12 99 20 98.9 27C70 36 30 36 1.1 27C1 20 .6 12 0 0Z"/><path class="c" d="M2.4 12C30 23 70 23 97.6 12C96.8 36 96.8 64 97.6 88C70 77 30 77 2.4 88C3.2 64 3.2 36 2.4 12Z"/></svg>${cordas ? '<i class="pl-corda"></i><i class="pl-corda"></i>' : ''}<span>${texto}</span></button>`;

const recorte = (() => {                                       // o picote do selo
  const W = 110, H = 126, R = 2.5, lado = (n, L, f) => { let d = ''; const p = L / n; for (let i = 0; i < n; i++) { const a = p * (i + .5) - R, b = a + 2 * R; d += `L${f(a)}A${R} ${R} 0 0 0 ${f(b)}`; } return d; }, n = (v) => +v.toFixed(2);
  return `M0 0${lado(14, W, (t) => `${n(t)} 0`)}L${W} 0${lado(16, H, (t) => `${W} ${n(t)}`)}L${W} ${H}${lado(14, W, (t) => `${n(W - t)} ${H}`)}L0 ${H}${lado(16, H, (t) => `0 ${n(H - t)}`)}Z`;
})();
export const selo = (id) => { const s = SELOS[id] || SELOS.sol; return `<svg viewBox="0 0 110 126" aria-hidden="true"><path d="${recorte}" fill="${COR.areia}"/><svg x="7" y="7" width="96" height="112" viewBox="0 0 96 112" style="overflow:hidden"><rect width="96" height="112" fill="${s[0]}"/>${s[1]}</svg></svg>`; };
let serie = 0;
function carimbo(linhas, cheio) {
  const id = `pl-roda${++serie}`, y0 = cheio ? 63 : 64 - (linhas.length - 1) * 9.5;
  return `<svg class="pl-carimbo${cheio ? ' pl-cheio' : ''}" viewBox="0 0 120 120" aria-hidden="true">${cheio ? `<path d="M60 -1C95 -2 122 26 121 60C122 95 94 122 60 121C25 122 -2 95 -1 60C-2 26 26 0 60 -1Z" fill="${COR.coral}"/>` : ''}<g fill="none" stroke="currentColor"><path d="M60 3C92 2 118 28 117 60C118 92 91 118 60 117C28 118 2 92 3 60C2 28 28 4 60 3Z" stroke-width="3.4"/><path d="M60 29C78 29 91 42 91 60C91 78 78 91 60 91C42 91 29 78 29 60C29 42 42 29 60 29Z" stroke-width="2"/></g><path id="${id}" d="M60 105A45 45 0 1 1 60.1 105" fill="none"/><text font-family="Partiu Pano" font-size="14.5" fill="currentColor" letter-spacing="1.3"><textPath href="#${id}" startOffset="50%" text-anchor="middle">Enseada Guarujá</textPath></text>${linhas.map((t, i) => `<text x="60" y="${y0 + i * 19}" font-family="Partiu Pano" font-size="${cheio ? (i ? 15 : 27) : i ? 17 : 18}" text-anchor="middle" fill="currentColor">${seguro(t)}</text>`).join('')}</svg>`;
}
const SETA = 'M23 7C26 12 30 17 34 20C31 20.5 29 20.5 27 20.3C26.6 24 26.6 28 27 31.5H19C19.4 28 19.4 24 19 20.3C17 20.5 15 20.5 12 20C16 17 20 12 23 7Z';
const tecla = (g) => {
  const seta = { cima: 0, dir: 90, baixo: 180, esq: 270 }[g], w = g === 'Espaço' ? 116 : g.length > 2 ? 62 : 46;
  return `<svg viewBox="0 0 ${w} 46" aria-hidden="true"><path d="M4 9C${w * .3} 6 ${w * .7} 6 ${w - 4} 9C${w - 3} 20 ${w - 3} 34 ${w - 4} 44C${w * .7} 42.5 ${w * .3} 42.5 4 44C3 34 3 20 4 9Z" fill="${COR.petroleo}"/><path d="M4 3C${w * .3} 5 ${w * .7} 5 ${w - 4} 3C${w - 5} 14 ${w - 5} 28 ${w - 4} 38C${w * .7} 36 ${w * .3} 36 4 38C5 28 5 14 4 3Z" fill="${COR.areia}"/>${seta !== undefined ? `<path d="${SETA}" fill="${COR.petroleo}" transform="rotate(${seta} 23 20.5)"/>` : `<text x="${w / 2}" y="27.5" text-anchor="middle" font-family="Partiu Pano" font-size="${g.length > 2 ? 17 : 21}" fill="${COR.petroleo}">${g}</text>`}</svg>`;
};
// A mão que ensina: indicador na tela, onda do toque e a seta de para onde ir.
const dedo = (para) => {
  const mao = (x, y, r = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k}) translate(-17 -5)" fill="${COR.areia}" stroke="${COR.petroleo}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M12 31V9C12 2 22 2 22 9V24C23 20 31 20 31 25C32 22 39 22 39 28C40 25 46 26 46 32V42C46 52 40 57 31 57C23 57 18 55 14 49L4 37C1 32 7 27 12 31Z"/><path d="M22 24V31M31 25V32M39 28V33" fill="none" stroke-width="2"/></g>`;
  const mexe = { lado: 'translateX(9px)', cima: 'translateY(-7px)', baixo: 'translateY(7px)', dois: 'scale(.94)' }[para], st = `<style>@keyframes pl-d-${para}{0%,100%{transform:none}50%{transform:${mexe}}}</style>`, onda = (x, y) => `<circle cx="${x}" cy="${y}" r="11" fill="none" stroke="${COR.sol}" stroke-width="3.2"/>`;
  const seta = (x, y, r) => `<path d="${SETA}" fill="${COR.sol}" stroke="${COR.petroleo}" stroke-width="2.2" stroke-linejoin="round" transform="translate(${x} ${y}) rotate(${r}) scale(.8) translate(-23 -20)"/>`;
  const setas = para === 'lado' ? seta(9, 15, 270) + seta(75, 15, 90) : para === 'cima' ? seta(72, 24, 0) : para === 'baixo' ? seta(72, 36, 180) : '';
  return `<svg viewBox="0 0 84 66" aria-hidden="true">${st}<g style="animation:pl-d-${para} 1.3s ease-in-out infinite;transform-origin:42px 30px">${para === 'dois' ? onda(25, 14) + onda(57, 12) + mao(25, 14, -8, .82) + mao(57, 12, 6, .82) : onda(38, 14) + mao(38, 14)}</g>${setas}</svg>`;
};
const botaoPad = (g) => `<svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="25" r="19" fill="${COR.petroleo}"/><circle cx="23" cy="21" r="18" fill="${COR.areia}"/>${{ A: 1, X: 1, Y: 1 }[g] ? `<text x="23" y="28.5" text-anchor="middle" font-family="Partiu Pano" font-size="21" fill="${COR.petroleo}">${g}</text>` : `<path d="${SETA}" fill="${COR.petroleo}" transform="rotate(${{ cima: 0, dir: 90, baixo: 180, esq: 270 }[g]} 23 21) translate(0 .5)"/>`}</svg>`;
// Gente de mãos no alto. e, d: quanto cada mão desceu; f: quanto o corpo foi para a frente.
const gente = (e = 0, d = 0, f = 0) => {
  const my = (k) => 14 + 34 * k, cx = 50, oy = 47 + f * 5, braco = (s, k) => { const x = cx + s * (17 + 6 * k), y = my(k); return `M${cx + s * 11} ${oy}Q${cx + s * (25 + 3 * k)} ${(oy + y) / 2 + 9 * k + 4} ${x} ${y}`; };
  const corpo = `<path d="${braco(-1, e)}${braco(1, d)}"/><path d="M${cx - 10} ${oy}C${cx - 9} ${oy + 14} ${cx - 8} ${oy + 22} ${cx - 8} 88M${cx + 10} ${oy}C${cx + 9} ${oy + 14} ${cx + 8} ${oy + 22} ${cx + 8} 88M${cx - 9} ${oy + 1}H${cx + 9}"/>`;
  return `<svg viewBox="0 0 100 94" aria-hidden="true"><path d="M${cx - 17 - 6 * e} ${my(e) - 4}L${cx - 30} -4M${cx + 17 + 6 * d} ${my(d) - 4}L${cx + 30} -4" stroke="${COR.areia}" stroke-width="1.6"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="${COR.petroleo}" stroke-width="16">${corpo}</g><g stroke="${COR.areia}" stroke-width="10.5">${corpo}</g></g><path d="M${cx - 8} ${oy + 2}h16l-1 38h-14z" fill="${COR.areia}"/><circle cx="${cx}" cy="${oy - 18 + f * 5}" r="${11.5 + f * 2}" fill="${COR.areia}" stroke="${COR.petroleo}" stroke-width="2.6"/><g fill="${COR.laranja}" stroke="${COR.petroleo}" stroke-width="2"><circle cx="${cx - 17 - 6 * e}" cy="${my(e)}" r="6"/><circle cx="${cx + 17 + 6 * d}" cy="${my(d)}" r="6"/></g></svg>`;
};
const biruta = `<svg viewBox="0 0 34 40" aria-hidden="true"><path d="M6 3V38" stroke="${COR.areia}" stroke-width="3" stroke-linecap="round"/><path d="M6 4C14 5 24 8 32 13L31 18C23 17 14 18 6 20Z" fill="${COR.laranja}"/><path d="M12.5 5.3L12 18.7L17.5 18V7ZM23 9L22.5 17.3L27 17.4L27.5 11Z" fill="${COR.areia}"/></svg>`;
// Cada ícone é riscado duas vezes, petróleo largo por fora e creme por dentro: lê no ouro, no rosa e na noite.
const ICONE = {
  telaCheia: '<path d="M5 12C4.6 9 4.6 7 5 5C7 4.6 9 4.6 12 5M20 5C23 4.6 25 4.6 27 5C27.4 7 27.4 9 27 12M27 20C27.4 23 27.4 25 27 27C25 27.4 23 27.4 20 27M12 27C9 27.4 7 27.4 5 27C4.6 25 4.6 23 5 20"/>',
  camera: '<path d="M3 16C9 6 23 6 29 16C23 26 9 26 3 16Z"/><circle class="q" cx="16" cy="16" r="3.4"/>',
  foto: '<path d="M3 9.5C6 9 8 9 10 9.5L12.5 5.5H19.5L22 9.5C24 9 26 9 29 9.5C28.5 15 28.5 20 29 26C20 25 12 25 3 26C3.5 20 3.5 15 3 9.5Z"/><circle cx="16" cy="17" r="4.2"/>',
  pausa: '<path d="M10 6.5C9.7 12 9.7 20 10 25.5M22 6.5C22.3 12 22.3 20 22 25.5"/>',
};
const icone = (n) => `<svg viewBox="0 0 32 32" aria-hidden="true" class="pl-ic-${n}"><g class="fora">${ICONE[n]}</g><g class="dentro">${ICONE[n]}</g></svg>`;
const astro = `<g class="s"><circle r="9.4" fill="${COR.sol}" stroke="${COR.coral}" stroke-width="2.4"/><path d="M0-15.5V-13M0 15.5V13M-15.5 0H-13M15.5 0H13M-11-11L-9.2-9.2M11 11L9.2 9.2M-11 11L-9.2 9.2M11-11L9.2-9.2" stroke="${COR.coral}" stroke-width="2.6" stroke-linecap="round"/></g><g class="l"><circle r="9.4" fill="${COR.areia}"/><path d="M3-8.9C9-5 9 5 3 8.9C6 3 6-3 3-8.9Z" fill="#b9c4c0"/><circle cx="-3" cy="-2" r="1.8" fill="#d5d6c8"/><circle cx="-1" cy="4" r="1.3" fill="#d5d6c8"/></g>`;

// ------------------------------------------------------------------ o instrumento
// Um variômetro de ponteiro, riscado à mão: zero às nove horas, sobe para cima e desce para baixo, como os de cabine. A faixa acesa entre o zero e o
// ponteiro diz de relance se o ar está ajudando: amarela subindo, verde-mar descendo. É um canvas: o cockpit pode usar o mesmo como textura (tela.painel).
export function criaPainel(tela) {
  const c = tela.getContext('2d'), TAU = Math.PI * 2; let face = null, T = 0, ag = 0, vg = 0, ultimo = '', velho = 0;
  const ang = (v) => Math.sign(v) * 1.95 * Math.log1p(Math.min(Math.abs(v), 11)) / Math.log(11);
  const roda = (g, r, amp, s, de = 0, ate = TAU) => { g.beginPath(); for (let i = 0; i <= 90; i++) { const a = de + (ate - de) * i / 90, q = r + amp * (Math.sin(a * 3 + s) + .6 * Math.sin(a * 5 + s * 2.3) + .35 * Math.sin(a * 11 + s)); g.lineTo(110 + q * Math.cos(a), 110 + q * Math.sin(a)); } };
  const flecha = (g, a, s, cor) => { g.save(); g.translate(110 + 79 * Math.cos(a), 110 + 79 * Math.sin(a)); g.scale(1.15, 1.15 * s); g.beginPath(); g.moveTo(0, -9); g.quadraticCurveTo(3.5, -2.5, 8, 2.5); g.quadraticCurveTo(4.5, 2.2, 2.4, 2); g.lineTo(2.7, 9); g.lineTo(-2.7, 9); g.lineTo(-2.4, 2); g.quadraticCurveTo(-4.5, 2.2, -8, 2.5); g.quadraticCurveTo(-3.5, -2.5, 0, -9); g.fillStyle = cor; g.fill(); g.restore(); };
  function desenhaFace() {
    face = document.createElement('canvas'); face.width = face.height = T; const g = face.getContext('2d'); g.scale(T / 220, T / 220); g.lineCap = g.lineJoin = 'round';
    g.save(); g.shadowColor = 'rgba(4,26,31,.6)'; g.shadowBlur = 9 * T / 220; g.shadowOffsetY = 3 * T / 220; roda(g, 102, .8, 1); g.fillStyle = 'rgba(11,61,71,.95)'; g.fill(); g.restore();
    g.strokeStyle = COR.areia; g.lineWidth = 2.6; roda(g, 97.5, .8, 2); g.stroke(); g.globalAlpha = .5; g.lineWidth = 1.3; roda(g, 94, 1, 4.4, 2.5, 5.6); g.stroke(); g.globalAlpha = 1;
    for (const v of [-10, -7, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 7, 10]) { const a = Math.PI + ang(v) + Math.sin(v * 7.3) * .012, grande = v % 5 === 0 || Math.abs(v) === 2, r0 = v === 0 ? 72 : grande ? 78 : 83.5, j = Math.sin(v * 3.1) * 1.2; g.lineWidth = v === 0 ? 5.6 : grande ? 3.7 : 2.2; g.beginPath(); g.moveTo(110 + (r0 + j) * Math.cos(a), 110 + (r0 + j) * Math.sin(a)); g.lineTo(110 + 90.5 * Math.cos(a + .008), 110 + 90.5 * Math.sin(a + .008)); g.stroke(); }
    g.fillStyle = COR.areia; g.font = '16.5px "Partiu Pano"'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const v of [-5, -2, 2, 5]) { const a = Math.PI + ang(v); g.fillText(Math.abs(v), 110 + 66.5 * Math.cos(a), 111 + 66.5 * Math.sin(a)); }
    flecha(g, -.55, 1, COR.sol); flecha(g, .55, -1, COR.raso); g.globalAlpha = .85; g.font = '900 14px "Partiu Texto"'; g.fillText('m/s', 187, 111); g.globalAlpha = 1;
  }
  function pinta(dt, { altura = 0, v = 0, vario = 0, vibe = 0 }, refaz) {
    const L = Math.round((tela.clientWidth || 148) * Math.min(globalThis.devicePixelRatio || 1, 2.5)); if (L && (L !== T || refaz)) { T = tela.width = tela.height = L; desenhaFace(); ultimo = ''; } if (!T) return;
    const h = Math.min(dt, .05), alvo = ang(vario); vg += ((alvo - ag) * 190 - vg * 19) * h; ag += vg * h; velho += dt;
    const n = `${Math.round(altura)}|${Math.round(v * 3.6)}|${ag.toFixed(2)}|${vibe.toFixed(2)}`; if (n === ultimo || velho < .03) return; ultimo = n; velho = 0;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, T, T); c.drawImage(face, 0, 0); c.scale(T / 220, T / 220); c.lineCap = 'round';
    if (vibe > .02) { c.strokeStyle = COR.laranja; c.lineWidth = 6.5; c.beginPath(); c.arc(110, 110, 97.5, Math.PI / 2 - Math.PI * vibe, Math.PI / 2 + Math.PI * vibe); c.stroke(); }
    if (Math.abs(ag) > .05) { c.lineCap = 'butt'; c.strokeStyle = ag > 0 ? COR.sol : COR.raso; c.lineWidth = 7.5; c.beginPath(); c.arc(110, 110, 87.5, Math.PI + Math.min(0, ag), Math.PI + Math.max(0, ag)); c.stroke(); c.lineCap = 'round'; }
    c.save(); c.translate(110, 110); c.rotate(Math.PI + ag); c.beginPath(); c.moveTo(46, -8); c.quadraticCurveTo(72, -4, 92, 0); c.quadraticCurveTo(72, 4, 46, 8); c.closePath(); c.fillStyle = COR.laranja; c.strokeStyle = COR.petroleo; c.lineWidth = 4.5; c.stroke(); c.fill(); c.restore();
    roda(c, 55, .7, 3); c.fillStyle = '#0f4753'; c.fill(); c.strokeStyle = COR.areia; c.lineWidth = 1.8; c.stroke();
    c.fillStyle = COR.areia; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; const A = String(Math.round(altura)), tam = A.length > 3 ? 32 : 42; c.font = `${tam}px "Partiu Pano"`; const w = c.measureText(A).width; c.font = '900 20px "Partiu Texto"'; const wm = c.measureText('m').width, x = 110 - (w + wm + 3) / 2; c.fillText('m', x + w + 3, 118); c.font = `${tam}px "Partiu Pano"`; c.fillText(A, x, 118);
    const V = String(Math.round(v * 3.6)); c.fillStyle = COR.sol; c.font = '21px "Partiu Pano"'; const a = c.measureText(V).width; c.font = '900 16px "Partiu Texto"'; const b = c.measureText('km/h').width, x1 = 110 - (a + b + 4) / 2; c.fillText('km/h', x1 + a + 4, 143); c.font = '21px "Partiu Pano"'; c.fillText(V, x1, 143);
  }
  return { pinta, tela };
}

// ------------------------------------------------------------------ a foto montada
const tamanho = (o) => [o.videoWidth || o.naturalWidth || o.width, o.videoHeight || o.naturalHeight || o.height];
/** Monta a foto de postar: a cena inteira, o letreiro pequeno no pé e o nome do lugar. origem: canvas, imagem ou bitmap. foco: { x, y } de 0 a 1, onde está a asa. */
export function montaFoto(origem, { formato = 'retrato', lugar = 'Praia da Enseada, Guarujá', foco } = {}) {
  foco ??= { x: .5, y: .45 };
  const pe = formato === 'retrato', W = pe ? 1080 : 1920, H = pe ? 1920 : 1080, o = document.createElement('canvas'); o.width = W; o.height = H; const c = o.getContext('2d'), [w, h] = tamanho(origem), e = Math.max(W / w, H / h), lw = W / e, lh = H / e;
  c.imageSmoothingQuality = 'high'; c.drawImage(origem, limita(foco.x * w - lw / 2, 0, w - lw), limita(foco.y * h - lh * .45, 0, h - lh), lw, lh, 0, 0, W, H);
  const alt = pe ? 620 : 400, g = c.createLinearGradient(0, H - alt, 0, H); g.addColorStop(0, 'rgba(6,32,38,0)'); g.addColorStop(.55, 'rgba(6,32,38,.36)'); g.addColorStop(1, 'rgba(6,32,38,.72)'); c.fillStyle = g; c.fillRect(0, H - alt, W, alt);
  // No story, o rodapé do aplicativo come os últimos 150 pontos: o pé da nossa foto fica acima disso.
  const m = pe ? 72 : 64, base = H - (pe ? 188 : 66), k = (pe ? 292 : 262) / 1068;
  c.save(); c.translate(m + 534 * k, base - 354 * k); c.scale(k, k); c.shadowColor = 'rgba(6,32,38,.55)'; c.shadowBlur = 14; c.strokeStyle = COR.areia; c.lineWidth = 6; for (const d of LETRA.linhas) c.stroke(new Path2D(d)); c.fillStyle = COR.sol; for (const d of LETRA.faixa) c.fill(new Path2D(d)); c.fillStyle = COR.areia; for (const d of LETRA.corpo) c.fill(new Path2D(d)); c.fill(new Path2D(LETRA.litoral)); c.restore();
  c.fillStyle = COR.areia; c.textAlign = 'right'; c.textBaseline = 'alphabetic'; c.shadowColor = 'rgba(6,32,38,.8)'; c.shadowBlur = 12; let t = pe ? 38 : 36; do { c.font = `900 ${t}px "Partiu Texto",Overlock,sans-serif`; } while (c.measureText(lugar).width > W - 2 * m - 330 && --t > 24); c.fillText(lugar, W - m, base); return o;
}
const emBlob = (cv) => new Promise((ok) => cv.toBlob(ok, 'image/jpeg', .93)), emTexto = (b) => new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = () => ok(null); l.readAsDataURL(b); });
const arquivo = (blob, nome) => { try { return new File([blob], nome, { type: blob.type || 'image/jpeg' }); } catch { return null; } }, podeMandar = (arq) => { try { return !!arq && !!navigator.canShare?.({ files: [arq] }); } catch { return false; } };
// Guardar no aparelho. Dentro do claude.ai só existe um caminho, o da própria página: ele é pedido cedo e ninguém espera por ele (pode levar um minuto para dizer não).
// Fora dali, folha de compartilhar no celular e download comum no computador.
// Devolve 'salvou', 'desistiu', 'espera' ou 'mostra' (não deu por aqui: abra a foto grande e ensine a guardar com a mão).
const caixinha = { d: null }; try { globalThis.claude?.use?.('downloads')?.then((d) => { caixinha.d = d; }, () => {}); } catch { /* segue sem */ }
async function salvaPadrao(blob, nome) {
  if (globalThis.claude?.use) { if (!caixinha.d) return 'mostra'; try { await caixinha.d.save({ filename: nome, data: blob }); return 'salvou'; } catch (e) { return e?.code === 'declined' ? 'desistiu' : e?.code === 'rate_limited' ? 'espera' : 'mostra'; } }
  const arq = arquivo(blob, nome); if (grosso() && podeMandar(arq)) { try { await navigator.share({ files: [arq] }); return 'salvou'; } catch (e) { return e?.name === 'AbortError' ? 'desistiu' : 'mostra'; } }
  const a = document.createElement('a'); if (!('download' in a)) return 'mostra'; a.href = URL.createObjectURL(blob); a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); return 'salvou';
}

// ------------------------------------------------------------------ dicas: uma por vez, só do que ainda não foi usado
const T2 = (a, b) => tecla(a) + (b ? tecla(b) : '');
const DICAS = {
  curva: { teclado: [T2('esq', 'dir'), 'Setas curvam a asa'], toque: [dedo('lado'), 'Arraste para o lado e curve'], controle: [botaoPad('esq') + botaoPad('dir'), 'Direcional curva a asa'], corpo: [gente(1, 0), 'Mão esquerda para baixo: vira à esquerda'] },
  acelera: { teclado: [T2('cima'), 'Mergulha e ganha velocidade'], toque: [dedo('cima'), 'Para cima, mergulha'], controle: [botaoPad('cima'), 'Para cima, mergulha'], corpo: [gente(0, 0, 1), 'Corpo para a frente: mergulha'] },
  freia: { teclado: [T2('baixo'), 'Freia e sobe'], toque: [dedo('baixo'), 'Para baixo, freia e sobe'], controle: [botaoPad('baixo'), 'Para baixo, freia e sobe'], corpo: [gente(1, 1), 'As duas mãos para baixo: freia e sobe'] },
  manobra: { teclado: [T2('Espaço'), 'Segure e faça a manobra'], toque: [dedo('dois'), 'Segure outro dedo: manobra'], controle: [botaoPad('A'), 'Segure e faça a manobra'], corpo: [gente(1, 1, .6), 'Jogue os braços para baixo: manobra'] },
  subir: { todos: ['', 'Na frente do morro e da orla o ar sobe'] },
  faisca: { teclado: [T2('Espaço'), 'Segure e desenhe com faísca no céu'], toque: [dedo('dois'), 'Segure dois dedos e desenhe com faísca no céu'], controle: [botaoPad('A'), 'Segure e desenhe com faísca no céu'], corpo: [gente(1, 1, .6), 'Braços para baixo: a faísca desenha no céu'] },
  pouso: { todos: [biruta, 'Para pousar, desça no pano da areia e freie'] },
};
const COMANDOS = {
  teclado: [[T2('esq', 'dir'), 'curvam'], [T2('cima'), 'mergulha e acelera'], [T2('baixo'), 'freia e sobe'], [T2('Espaço'), 'segurado, faz a manobra'], [T2('C'), 'troca a câmera'], [T2('P'), 'tira foto'], [T2('M'), 'liga e desliga o som']],
  toque: [[dedo('lado'), 'arraste e curve'], [dedo('cima'), 'para cima, mergulha'], [dedo('baixo'), 'para baixo, freia e sobe'], [dedo('dois'), 'outro dedo faz a manobra']],
  controle: [[botaoPad('esq') + botaoPad('dir'), 'curva'], [botaoPad('cima'), 'mergulha e acelera'], [botaoPad('baixo'), 'freia e sobe'], [botaoPad('A'), 'faz a manobra'], [botaoPad('Y'), 'troca a câmera'], [botaoPad('X'), 'tira foto']],
  corpo: [[gente(1, 0), 'mão esquerda para baixo: esquerda'], [gente(0, 1), 'mão direita para baixo: direita'], [gente(1, 1), 'as duas freiam'], [gente(0, 0, 1), 'corpo para a frente mergulha'], [gente(1, 1, .6), 'braços para baixo com força: manobra']],
};
const qual = (f) => (f === 'mouse' ? 'toque' : f in COMANDOS ? f : 'teclado');

export function criaInterface(raiz = document.body, { salva = salvaPadrao, sobre = [], pesoCorpo = 8 } = {}) {
  if (!document.getElementById('css-tela') && ![...document.querySelectorAll('link[rel=stylesheet]')].some((l) => /interface\.css/.test(l.href))) document.head.append(Object.assign(document.createElement('link'), { id: 'css-tela', rel: 'stylesheet', href: 'interface.css' }));
  const ouvintes = {}, avisa = (n, d) => { for (const f of ouvintes[n] || []) f(d); };
  const pl = cria('<div class="pl" lang="pt-BR"></div>'); raiz.append(pl);
  const poe = (html, dentro = pl) => { const e = cria(html); dentro.append(e); return e; };

  // telas fixas
  const carrega = poe(`<section class="pl-carrega" role="progressbar" aria-label="Carregando" aria-valuemin="0" aria-valuemax="100">${letreiro()}<p></p></section>`);
  const parada = (v, t, i) => `<label><input type="radio" name="pl-hora" value="${v}" ${i ? '' : 'checked'}><span>${t}</span></label>`;
  const abre = poe(`<main class="pl-abertura" hidden><div class="pl-marca"><h1 aria-label="Partiu Litoral">${letreiro()}</h1><p class="pl-lugar">Praia da Enseada, Guarujá</p></div>
    <div class="pl-partida">${faixa('Partiu voar', 'voar', '', true)}<fieldset class="pl-hora"><legend class="pl-so-voz">Hora da decolagem</legend><svg viewBox="0 0 360 46" aria-hidden="true"><path d="M-10 1Q180 67 370 1" fill="none" stroke="rgba(6,32,38,.5)" stroke-width="4.5"/><path d="M-10 1Q180 67 370 1" fill="none" stroke="${COR.areia}" stroke-width="2.2"/><g fill="${COR.areia}" stroke="rgba(6,32,38,.6)" stroke-width="1.5"><circle cx="60" cy="20.5" r="5"/><circle cx="180" cy="34" r="5"/><circle cx="300" cy="20.5" r="5"/></g><g class="pl-astro" transform="scale(1.1)">${astro}</g></svg>${parada(-70, 'Tarde clara', 1)}${parada(0, 'Hora dourada', 0)}${parada(160, 'Virada', 2)}</fieldset><button type="button" class="pl-quieto pl-do-corpo" data-a="corpo">${gente(.5, 0)}<span>Voar com o corpo</span></button></div></main>`);
  const cheia = !!(document.documentElement.requestFullscreen && document.fullscreenEnabled);
  const voo = poe(`<div class="pl-voo" hidden><i class="pl-veu pl-some"></i><canvas class="pl-painel" aria-hidden="true"></canvas>
    <div class="pl-relogio"><svg class="pl-tecido" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${PANO}"/><path class="p" d="${PANO}"/><path class="c" d="M2.4 12C30 23 70 23 97.6 12C96.8 36 96.8 64 97.6 88C70 77 30 77 2.4 88C3.2 64 3.2 36 2.4 12Z"/></svg><svg class="arco" viewBox="0 0 160 52" aria-hidden="true"><path class="b" d="M10 9Q80 59 150 9"/><path class="g" d="M10 9Q80 59 150 9" pathLength="1" stroke-dasharray="0 2"/><path class="m" d="M150-1C151 5 153 8 159 9C153 10 151 13 150 19C149 13 147 10 141 9C147 8 149 5 150-1Z"/><g class="pl-astro">${astro}</g></svg><b></b></div>
    <div class="pl-cantos">${cheia ? `<button type="button" data-a="telaCheia" aria-label="Tela cheia">${icone('telaCheia')}</button>` : ''}<button type="button" data-a="camera" aria-label="Trocar a câmera">${icone('camera')}</button><button type="button" data-a="foto" aria-label="Tirar foto">${icone('foto')}</button><button type="button" data-a="pausa" aria-label="Pausar">${icone('pausa')}</button></div>
    <div class="pl-legenda"><p class="pl-rumo pl-some"></p><div class="pl-dica pl-some" role="status"><span class="d"></span><span class="x"></span></div><p class="pl-vibe pl-some" aria-hidden="true"><span></span><i></i></p></div>
    <div class="pl-alvo" aria-hidden="true" hidden>${biruta}<span></span></div>
    <canvas class="pl-contorno" aria-hidden="true" hidden></canvas><p class="pl-feliz pl-some">Feliz 2027</p></div>`);
  const voz = poe('<p class="pl-so-voz" role="status" aria-live="polite"></p>');
  const $ = (s, e = pl) => e.querySelector(s), fala = (t) => { voz.textContent = t; };
  const painel = criaPainel($('.pl-painel')), dica = $('.pl-dica'), vibe = $('.pl-vibe'), rumo = $('.pl-rumo'), veu = $('.pl-veu'), feliz = $('.pl-feliz'), alvo = $('.pl-alvo'), contorno = $('.pl-contorno'), hora = $('.pl-relogio b'), gasto = $('.pl-relogio .g');
  const cels = [...carrega.querySelectorAll('.pl-cel')], fios = [...carrega.querySelectorAll('.r path')];
  for (const f of ['20px "Partiu Pano"', '900 20px "Partiu Texto"']) document.fonts?.load(f).then(() => painel.pinta(1, {}, true)).catch(() => {});

  // um só ouvinte para todos os botões
  pl.addEventListener('click', (e) => { const b = e.target.closest?.('[data-a]'); if (!b || b.disabled) return; const [a, d] = b.dataset.a.split(':'); (LOCAL[a] || ((v) => avisa(a, v)))(d, b); });
  let folha = null, quem = null, tela = 'nada', fonte = grosso() ? 'toque' : 'teclado', somLigado = true, luz = -1, semCorpo = false, vezes = 0;
  const some = (el) => el?.remove();
  const focaveis = (e) => [...e.querySelectorAll('button:not([disabled]),input,a[href]')].filter((b) => b.offsetParent !== null);
  // Folha: o que abre por cima da cena. O que estava embaixo sai de vista, fica só a praia atrás do véu.
  function abreFolha(html, nome, volta) {
    const e = cria(html); if (folha) folha.replaceWith(e); else pl.append(e); quem ||= document.activeElement; folha = e; folha.volta = volta; tela = nome; voo.inert = abre.inert = true; pl.classList.add('pl-coberta');
    const f = focaveis(folha); (folha.querySelector('[data-foco]') || f[0])?.focus({ preventScroll: true }); return folha;
  }
  function fechaFolha() { if (!folha) return; some(folha); folha = null; voo.inert = abre.inert = false; pl.classList.remove('pl-coberta'); quem?.isConnected && quem.focus?.({ preventScroll: true }); quem = null; }
  function anda(d) { const onde = folha || (abre.hidden ? null : abre); if (!onde) return; const f = focaveis(onde), i = f.indexOf(document.activeElement); f[(i + d + f.length) % f.length]?.focus(); }
  pl.addEventListener('keydown', (e) => {
    const radio = document.activeElement?.type === 'radio';
    if (folha && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); folha.volta?.(); return; }
    if ((folha || !abre.hidden) && !radio && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); anda(e.key === 'ArrowDown' ? 1 : -1); }
    if (folha && e.key === 'Tab') { const f = focaveis(folha), a = document.activeElement; if (e.shiftKey ? a === f[0] : a === f.at(-1)) { e.preventDefault(); (e.shiftKey ? f.at(-1) : f[0])?.focus(); } }
  });

  // ---------------------------------------------------------------- luz do dia: a tinta do letreiro muda quando escurece
  function clareia(T) { const n = T > 108 ? 1 : 0; if (n !== luz) { luz = n; pl.classList.toggle('pl-noite', !!n); } }
  const ast = (g, x, y, u) => { const l = suave(.5, .57, u); g.style.transform = `translate(${x}px,${y}px)`; g.querySelectorAll('.s').forEach((s) => { s.style.opacity = 1 - l; }); g.querySelector('.l').style.opacity = l; };
  const astroAbre = $('.pl-hora .pl-astro'), astroVoo = $('.pl-relogio .pl-astro'); astroVoo.style.transition = 'none';
  function poeHora(T) { const i = T >= 110 ? 2 : T >= -35 ? 1 : 0; ast(astroAbre, [60, 180, 300][i], [20.5, 34, 20.5][i], [.1, .4, .9][i]); clareia(T); abre.querySelectorAll('input')[i].checked = true; }
  $('.pl-hora').addEventListener('change', (e) => { const T = +e.target.value; poeHora(T); avisa('hora', T); });
  poeHora(0);

  // ---------------------------------------------------------------- a legenda: um lugar só, uma coisa de cada vez
  // Manda quem chegou com mais direito: a frase, depois o que a pessoa acabou de fazer, depois a dica. Quem perde a vez espera calado, com o relógio parado.
  let t = 0, tDica = 0, atual = null, vista = {}, folga = 0, baixo = 0, vibra = null, tLinha = 0, proxima = null, fila = [], cartaz = null, tCartaz = 0, contando = 0, antesT = 0, tFeliz = 0, fotos = new Map(), txtHora = '', inicioU = null, naVez = '', avisoCorpo = null, comCamera = false;
  function vez(q) { if (q === naVez) return; naVez = q; rumo.classList.toggle('pl-some', q !== 'linha'); vibe.classList.toggle('pl-some', q !== 'vibe'); dica.classList.toggle('pl-some', q !== 'dica'); veu.classList.toggle('pl-some', !q); }
  function zeraVoo() { t = tDica = folga = baixo = contando = antesT = tFeliz = tLinha = 0; atual = vibra = proxima = avisoCorpo = null; vista = {}; fila = []; inicioU = null; some(cartaz); cartaz = null; vez(''); feliz.classList.add('pl-some'); pl.classList.remove('pl-limpa'); some($('.pl-conta')); }
  function linha(texto, dura = 3.4, depois = null) { rumo.textContent = texto; tLinha = dura; proxima = depois; fala(texto); if (tela === 'voo') vez('linha'); }
  function apagaDica(usada) { if (!atual) return; vista[atual] = usada ? 9 : (vista[atual] || 0) + 1; atual = null; folga = usada ? .45 : 1.6; }
  function mostraDica(n, f) { const d = DICAS[n], [des, txt] = d.todos || d[qual(f)]; atual = n; tDica = 0; $('.d', dica).innerHTML = des; $('.d', dica).hidden = !des; $('.x', dica).textContent = txt; }
  function dicas(dt, E, x, T) {
    const u = x.usou || {}, dura = atual === 'pouso' || atual === 'faisca' ? 4.6 : 3.8;
    if (atual) { if (naVez === 'dica') tDica += dt; if (u[atual] && tDica > .25) apagaDica(true); else if (tDica > dura) apagaDica(false); return; }
    if (tLinha > 0 || vibra || (folga -= dt) > 0 || E.modo !== 'voando' || contando || cartaz || (T > 172 && T < 192)) return;
    baixo = E.pos.y < 38 && E.vario < .4 ? baixo + dt : 0; const pode = (n, max = 1) => !u[n] && (vista[n] || 0) < max, f = x.fonte || fonte;
    if (pode('curva', 2)) mostraDica('curva', f); else if (pode('acelera') && t > 2.5) mostraDica('acelera', f); else if (pode('freia') && t > 5) mostraDica('freia', f);
    else if (pode('manobra') && t > 9 && E.altSolo > 24) mostraDica('manobra', f);
    else if (!vista.faisca && T > 150 && T < 170 && E.altSolo > 14) mostraDica('faisca', f);
    else if (!vista.faisca && T > 192 && E.altSolo > 14) mostraDica('faisca', f);
    else if (!vista.subir && baixo > 4.5 && T < 165) mostraDica('subir', f);
    else if (!vista.pouso && t > 24 && (x.guia ? x.guia.distancia < 240 && E.pos.y < 70 : t > 80) && (T < 160 || T > 262)) mostraDica('pouso', f);
  }
  const unidade = (x) => seguro(x).replace(/(\d) (s|m|km\/h)$/, '$1<small>$2</small>');
  // O que acabou de acontecer. Com a frase na tela ele cala: aviso em cima de aviso ninguém lê.
  function diz(texto, nivel = 1, chave = texto, dura = 1.15) {
    if (tLinha > 0 || cartaz || (contando && contando < 11)) return; const novo = !vibra || vibra.chave !== chave; vibra = { chave, t: 0, dura }; $('span', vibe).innerHTML = unidade(texto); $('i', vibe).textContent = nivel > 1 ? `×${nivel}` : '';
    if (novo) { vibe.style.animation = 'none'; void vibe.offsetWidth; vibe.style.animation = ''; } if (tela === 'voo') vez('vibe');
  }
  function mostraAchado(n) {
    cartaz = poe(`<div class="pl-achado"><div class="pl-selo">${selo(n.id)}${carimbo([n.n, `de ${n.total}`], true)}</div><div class="pl-texto"><h2>${seguro(n.titulo)}</h2><p>${seguro(n.linha)}</p></div></div>`, voo); tCartaz = 0; vibra = null; fala(`Achado ${n.n} de ${n.total}: ${n.titulo}. ${n.linha}`); if (atual) { atual = null; folga = .8; }
  }
  function numero(n) { some($('.pl-conta')); const d = n === 10 ? [[NUM[1], -20], [NUM[0], 520]] : [[NUM[n], 0]], w = n === 10 ? 1080 : 548; poe(`<svg class="pl-conta" viewBox="-30 -30 ${w + 60} 760" aria-hidden="true"><g>${d.map(([p, x]) => `<g transform="translate(${x} 0)" style="animation:none"><path class="h" d="${p}"/><path d="${p}"/></g>`).join('')}</g></svg>`, voo); fala(String(n)); }

  function atualiza(dt, E, x = {}) {
    if (x.fonte) fonte = x.fonte; const T = x.T ?? (x.hora !== undefined ? tempoDe(x.hora) : t), h = x.hora ?? horaDe(T); clareia(T);
    if (tela !== 'voo' || !E) return; t += E.modo === 'voando' ? dt : 0;
    painel.pinta(dt, { altura: Math.max(0, E.pos.y), v: (E.kmh ?? E.v * 3.6) / 3.6, /* km/h crível: ver velocimetro em voo.js */ vario: E.modo === 'voando' ? E.vario : 0, vibe: x.vibe || 0 });
    // relógio: a corda, o sol que escorrega por ela e vira lua
    const u = naCorda(T), s = relogio(h); if (inicioU === null) inicioU = u; if (s !== txtHora) hora.textContent = txtHora = s; ast(astroVoo, 10 + 140 * u, 9 + 100 * u * (1 - u), u); gasto.setAttribute('stroke-dasharray', `0 ${inicioU} ${Math.max(0, u - inicioU)} 2`);
    pl.classList.toggle('pl-dentro', !!x.dentro); pl.classList.toggle('pl-limpa', T > 179.7 && T < 189.5);
    // legenda
    if (tLinha > 0 && (tLinha -= dt) <= 0 && proxima) { const [a, b] = proxima; proxima = null; linha(a, b); }
    if (vibra && naVez === 'vibe' && (vibra.t += dt) > vibra.dura) vibra = null; dicas(dt, E, x, T);
    const k = x.corpo; comCamera = k?.estado === 'voando'; const ac = comCamera ? AVISO_CORPO[k.aviso] || null : null; if (ac !== avisoCorpo) { avisoCorpo = ac; if (ac) linha(ac, 3.2); }
    vez(cartaz ? '' : tLinha > 0 ? 'linha' : vibra ? 'vibe' : atual ? 'dica' : '');
    if (cartaz) { tCartaz += dt; const q = fila.length ? 2.1 : 3; if (tCartaz > q && !cartaz.fim) { cartaz.fim = true; cartaz.classList.add('pl-vai'); } if (tCartaz > q + .45) { some(cartaz); cartaz = null; } } else if (fila.length && tLinha <= 0 && !(T > 174 && T < 190)) mostraAchado(fila.shift());
    if (x.alvo && x.alvo.x !== undefined) { alvo.hidden = false; alvo.style.transform = `translate3d(${(x.alvo.x - 17).toFixed(0)}px,${(x.alvo.y - 44).toFixed(0)}px,0)`; const m = `${Math.round(x.alvo.distancia / 5) * 5} m`; if (alvo.lastElementChild.textContent !== m) alvo.lastElementChild.textContent = m; } else alvo.hidden = true;
    // a contagem é nossa até o 6; do 5 em diante quem conta são os drones
    const c = x.contagem === undefined ? (T >= 175 && T < VIRADA ? VIRADA - T : null) : x.contagem, n = c === null ? 0 : Math.ceil(c - 1e-4);
    if (n !== contando) { contando = n; if (n >= 6 && n <= 10) numero(n); else some($('.pl-conta')); if (n && atual) apagaDica(false); if (n) vibra = null; }
    if (antesT < VIRADA && T >= VIRADA && antesT > 0) { tFeliz = 4.2; tLinha = 0; feliz.classList.remove('pl-some'); fala('Feliz 2027'); } antesT = T; if (tFeliz > 0 && (tFeliz -= dt) <= 0) feliz.classList.add('pl-some');
    contorno.hidden = !comCamera; if (!contorno.hidden) { const L = Math.round(contorno.clientWidth * Math.min(devicePixelRatio || 1, 2)); if (L && contorno.width !== L) contorno.width = contorno.height = L; const g = contorno.getContext('2d'); g.clearRect(0, 0, L, L); k.desenha?.(g, L, L); }
  }
  const AVISO_CORPO = { sem_pessoa: 'Cadê você? Volte para a frente da câmera', maos_fora: 'Afaste um pouco: as mãos saíram do quadro', pouca_luz: 'Está escuro. Acenda uma luz aí', muito_perto: 'Afaste um pouco da câmera' };
  function novidade(n) {
    if (n.tipo === 'vibe') { if (tela === 'voo') diz(n.texto, n.nivel, n.chave); } else if (n.tipo === 'achado') fila.push(n); else if (n.tipo === 'pouso') fala(`${n.titulo}, ${n.texto}. Nota ${String(n.nota).replace('.', ',')}.`);
  }

  // ---------------------------------------------------------------- telas
  const mostra = (el, sim) => { el.hidden = !sim; };
  function vaiPara(nome) { fechaFolha(); tela = nome; mostra(voo, nome === 'voo'); if (nome !== 'abertura') { if (!abre.hidden && nome === 'voo') { abre.classList.add('pl-saindo'); setTimeout(() => { if (tela !== 'abertura') abre.hidden = true; abre.classList.remove('pl-saindo'); }, 900); } else abre.hidden = true; } else { abre.classList.remove('pl-saindo'); abre.hidden = false; } }
  const comandosHtml = (f) => `<div class="pl-comandos">${COMANDOS[qual(f)].map(([d, x]) => `<span class="d">${d}</span><span>${x}</span>`).join('')}</div>`;
  const volta = () => { fechaFolha(); tela = 'voo'; avisa('continua'); };
  function pausa() {
    abreFolha(`<section class="pl-folha pl-pausa" role="dialog" aria-modal="true" aria-labelledby="pl-tp"><div><h2 id="pl-tp">Pausa</h2><nav class="pl-menu"><button type="button" data-a="continua">Voltar ao voo</button><button type="button" data-a="recomeca">Decolar de novo</button><button type="button" data-a="alternaSom">${somLigado ? 'Desligar o som' : 'Ligar o som'}</button>${comCamera ? '<button type="button" data-a="teclado">Voar sem a câmera</button>' : semCorpo ? '' : '<button type="button" data-a="corpo">Voar com o corpo</button>'}<button type="button" data-a="verSobre">Sobre</button></nav></div>${comandosHtml(comCamera ? 'corpo' : fonte)}</section>`, 'pausa', volta);
  }
  function telaSobre(depois) {
    abreFolha(`<section class="pl-folha pl-corpo pl-sobre" role="dialog" aria-modal="true" aria-labelledby="pl-ts">${letreiro()}<div><h2 id="pl-ts">Sobre</h2><div class="pl-texto-corrido"><p><strong>Mapa real da Enseada, condensado para caber num voo.</strong></p><p>O sol de dezembro se põe na Enseada às 18h53, e as estrelas da virada estão onde vão estar no dia 1º de janeiro de 2027, à meia-noite. A lua cheia fica por conta da poesia.</p>${sobre.map((s) => `<p>${seguro(s)}</p>`).join('')}<p>Feito com three.js (MIT) e MediaPipe (Apache 2.0). Texto na letra Overlock, de Dario Muhafara (OFL 1.1). Letreiro, selos, sons e música são nossos.</p></div><div class="pl-botoes">${faixa('Voltar', 'voltaFolha', 'pl-areia')}</div></div></section>`, 'sobre', depois || (() => { fechaFolha(); pausa(); }));
  }

  // ---------------------------------------------------------------- voar com o corpo. Quem decide os passos é o corpo.js; aqui é só o que se vê.
  let dePausa = false;
  const saiDoCorpo = () => { avisa('desisteCorpo'); fechaFolha(); if (dePausa) { tela = 'voo'; pausa(); } else tela = 'abertura'; };
  const ERRO_CORPO = { negada: ['A câmera não está disponível aqui', 'O voo é o mesmo com o teclado ou com os dedos.'], sem_camera: ['Nenhuma câmera por aqui', 'Este aparelho não mostrou câmera nenhuma. O voo é o mesmo com o teclado ou com os dedos.'], ocupada: ['A câmera está ocupada', 'Outro aplicativo pode estar usando a câmera. Feche e tente de novo, ou voe com o teclado ou com os dedos.'], falhou: ['O leitor não abriu', 'A leitura do corpo não funcionou neste aparelho. O voo é o mesmo com o teclado ou com os dedos.'] };
  function telaCorpo(passo = 'explica', d = {}) {
    if (passo === 'baixa' && d.passo === 'camera') { abreFolha(`<section class="pl-folha pl-corpo" role="dialog" aria-modal="true" aria-labelledby="pl-tc">${gente(.5, 0)}<div><h2 id="pl-tc">Autorize a câmera</h2><div class="pl-texto-corrido"><p role="status">O navegador vai perguntar. Se a página recarregar, é assim mesmo: você volta direto para cá.</p><p><strong>O vídeo nunca sai do aparelho.</strong></p></div><div class="pl-botoes"><button type="button" class="pl-quieto" data-a="desisteCorpo"><span>Voltar</span></button></div></div></section>`, 'camera', saiDoCorpo); return; }
    if (passo === 'baixa' || passo === 'calibra') {
      if (tela !== 'espelho') { abreFolha('<section class="pl-folha pl-calibra" role="dialog" aria-modal="true" aria-label="Preparando a câmera"><canvas width="640" height="640" aria-hidden="true"></canvas><p role="status"></p><small>O vídeo nunca sai do aparelho.</small><button type="button" class="pl-quieto" data-a="desisteCorpo"><span>Voltar</span></button></section>', 'espelho', saiDoCorpo); gira(folha); }
      const p = limita(d.fracao || 0, 0, 1), q = $('p', folha), msg = passo === 'baixa' ? `Fique de frente, com os ombros e as mãos aparecendo. Trazendo o leitor: ${Math.round(p * 100)}%` : AVISO_CORPO[d.aviso] || (p > .02 ? 'Isso. Segure mais um pouquinho' : 'Mãos no alto, como quem segura os batoques'); if (q.textContent !== msg) q.textContent = msg;
      folha.roda = { p, cor: passo === 'baixa' ? COR.areia : COR.sol, corpo: d.corpo }; return;
    }
    if (passo === 'erro') {
      const [a, b] = ERRO_CORPO[d.motivo] || ERRO_CORPO.falhou; if (d.dePausa !== undefined) dePausa = !!d.dePausa;
      abreFolha(`<section class="pl-folha pl-corpo" role="dialog" aria-modal="true" aria-labelledby="pl-tc">${gente(1, 1)}<div><h2 id="pl-tc">${a}</h2><div class="pl-texto-corrido"><p role="alert">${b}</p></div><div class="pl-botoes">${faixa(dePausa ? 'Voltar ao voo' : 'Partiu voar', dePausa ? 'continua' : 'voarSemCorpo')}${d.motivo === 'ocupada' ? '<button type="button" class="pl-quieto" data-a="ligaCamera"><span>Tentar de novo</span></button>' : ''}</div></div></section>`, 'corpoErro', () => { if (dePausa) volta(); else { fechaFolha(); tela = 'abertura'; } }); return;
    }
    dePausa = !!d.dePausa; const item = (g, x) => `<li>${g}<span>${x}</span></li>`;
    abreFolha(`<section class="pl-folha pl-corpo pl-explica" role="dialog" aria-modal="true" aria-labelledby="pl-tc"><h2 id="pl-tc">Voar com o corpo</h2><ul class="pl-gestos">${item(gente(0, 0), 'Mãos no alto, como quem segura os batoques')}${item(gente(1, 0), 'Baixou uma, vira para o lado dela')}${item(gente(1, 1), 'Baixou as duas, freia')}${item(gente(0, 0, 1), 'Corpo para a frente, mergulha')}</ul><div class="pl-texto-corrido"><p><strong>O vídeo nunca sai do aparelho.</strong> Na primeira vez baixa ${pesoCorpo} MB. Apoie o celular e fique a dois passos dele; no computador, vale sentado.</p></div><div class="pl-botoes">${faixa('Ligar a câmera', 'ligaCamera')}<button type="button" class="pl-quieto" data-a="desisteCorpo"><span>Voltar</span></button></div></section>`, 'corpo', saiDoCorpo); $('[data-a="ligaCamera"]', folha)?.focus({ preventScroll: true });
  }
  // O espelho: a pessoa se vê, com a figura encaixada em cima dela, e o anel enche em volta.
  function gira(f) {
    if (f !== folha || !f.isConnected) return; const c = $('canvas', f), g = c.getContext('2d'), r = f.roda || {}; g.clearRect(0, 0, 640, 640); g.save(); g.translate(26, 26); g.beginPath(); g.arc(294, 294, 294, 0, 7); g.fillStyle = '#0a333c'; g.fill(); if (!r.corpo?.espelho?.(g, 588, 588)) r.corpo?.desenha?.(g, 588, 588); g.restore();
    g.lineCap = 'round'; g.lineWidth = 13; g.strokeStyle = 'rgba(255,246,226,.32)'; g.beginPath(); g.arc(320, 320, 305, 0, 7); g.stroke(); if (r.p > 0) { g.strokeStyle = r.cor; g.lineWidth = 17; g.beginPath(); g.arc(320, 320, 305, -Math.PI / 2, -Math.PI / 2 + r.p * Math.PI * 2); g.stroke(); } requestAnimationFrame(() => gira(f));
  }

  // ---------------------------------------------------------------- cartão e foto
  const vivas = [], url = (b) => { const u = URL.createObjectURL(b); vivas.push(u); return u; };
  async function imagem(img, de) { if (!de) return; img.src = typeof de === 'string' ? de : de.toBlob ? url(await emBlob(de)) : de.src || ''; }
  const v1 = (n) => n.toFixed(1).replace('.', ',').replace(',0', ''), minuto = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function cartao(r, mapa) {
    const chegou = r.virada?.chegou, hF = r.virada?.hora ?? 21, fot = (r.momentos || []).map((x) => ({ ...x, img: mapa?.get?.(x.id) || fotos.get(x.id) })).filter((x) => x.img).slice(0, 3), p = r.pouso, m = r.manobras;
    const linhas = [[minuto(r.tempo), 'no ar'], [`${Math.round(r.alturaMax)} m`, 'altura máxima'], [`${v1(r.rasanteMaior)} s`, 'maior rasante'], [m.total, m.total === 1 ? 'manobra' : 'manobras', m.texto], p ? [v1(p.nota), 'no pouso', `${p.titulo}, ${p.texto}`] : null].filter(Boolean);
    abreFolha(`<section class="pl-folha pl-cartao" role="dialog" aria-modal="true" aria-labelledby="pl-tk"><div class="pl-postal"><div class="pl-fotos" data-n="${fot.length}">${fot.map((f, i) => `<button type="button" class="pl-retrato" data-a="abreRetrato:${i}" aria-label="Abrir a foto: ${seguro(f.legenda)}"><img alt=""><span>${seguro(f.legenda)}</span></button>`).join('')}</div><div class="pl-verso"><header><h2 id="pl-tk"><small>Cartão do voo</small>${chegou ? 'Virou o ano no ar' : `Faltavam ${falta(hF)} para a virada`}</h2>${carimbo([chegou ? '1 jan' : '31 dez', chegou ? '2027' : '2026', relogio(hF)])}</header><dl class="pl-linhas">${linhas.map(([a, b, c]) => `<div><dt>${seguro(b)}${c ? `<small>${seguro(c)}</small>` : ''}</dt><dd>${unidade(a)}</dd></div>`).join('')}</dl><div class="pl-juntou"><p>${r.achados.length ? `<b>${r.achados.length} de ${r.totalAchados}</b> achados da Enseada` : 'A Enseada esconde dez achados. Olhe para baixo.'}</p><div class="pl-album">${r.achados.map((a) => `<span class="pl-selo" title="${seguro(a.titulo)}">${selo(a.id)}<span class="pl-so-voz">${seguro(a.titulo)}</span></span>`).join('')}</div></div></div></div><div class="pl-botoes">${fot.length ? faixa('Salvar foto', 'abreRetrato:0', 'pl-laranja') : ''}${faixa('Voar de novo', 'recomeca')}</div></section>`, 'cartao', () => {});
    folha.querySelectorAll('.pl-retrato img').forEach((img, i) => imagem(img, fot[i].img)); $('[data-a="recomeca"]', folha).focus({ preventScroll: true });
    LOCAL.abreRetrato = (i) => { const f = fot[+i]; telaFoto({ retrato: f.img, paisagem: f.img, lugar: f.lugar, foco: f.foco, nome: f.legenda, volta: () => cartao(r, mapa) }); };
  }
  function telaFoto({ retrato, paisagem, lugar, foco, nome = 'voo', volta: depois }) {
    let forma = pl.clientHeight > pl.clientWidth ? 'retrato' : 'paisagem', blob = null, pedido = 0; const pega = (o) => (typeof o === 'function' ? o() : o), sai = depois || (() => { fechaFolha(); tela = 'voo'; avisa('fechaFoto'); });
    abreFolha(`<section class="pl-folha pl-foto" role="dialog" aria-modal="true" aria-labelledby="pl-tf"><div class="pl-previa"><img alt="Sua foto montada"></div><div class="pl-lado"><h2 id="pl-tf">Foto</h2><fieldset class="pl-formas"><legend class="pl-so-voz">Formato</legend><label><input type="radio" name="pl-forma" value="retrato"><i></i>Em pé</label><label><input type="radio" name="pl-forma" value="paisagem"><i></i>Deitada</label></fieldset>${faixa('Salvar foto', 'salvaFoto', 'pl-laranja')}<button type="button" class="pl-quieto" data-a="voltaFolha"><span>${depois ? 'Voltar ao cartão' : 'Voltar ao voo'}</span></button><p class="pl-nota" role="status"></p></div></section>`, 'foto', sai);
    const esta = folha, img = $('img', folha), nota = $('.pl-nota', folha), arqNome = () => `partiu-litoral-${nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${forma === 'retrato' ? 'em-pe' : 'deitada'}.jpg`; $('[data-a="salvaFoto"]', folha).focus({ preventScroll: true });
    async function refaz() { const v = ++pedido; await document.fonts?.load('900 38px "Partiu Texto"').catch(() => {}); const de = await pega(forma === 'retrato' ? retrato : paisagem || retrato); if (!de || v !== pedido) return; const b = await emBlob(montaFoto(de, { formato: forma, lugar, foco })); if (v !== pedido) return; blob = b; img.src = url(b); }
    esta.querySelectorAll('input').forEach((x) => { x.checked = x.value === forma; x.addEventListener('change', () => { forma = x.value; nota.textContent = ''; pronta = refaz(); }); }); let pronta = refaz();
    // Quando o aparelho não deixa baixar: a foto grande, sozinha na tela, com o gesto certo escrito embaixo.
    async function grande() {
      const dado = await emTexto(blob), arq = arquivo(blob, arqNome()), manda = podeMandar(arq); if (folha !== esta) return;
      const g = abreFolha(`<section class="pl-folha pl-grande" role="dialog" aria-modal="true" aria-label="Foto grande"><img alt="Sua foto montada"><p>${grosso() ? 'Segure o dedo na foto para salvar' : 'Clique na foto com o botão direito e escolha salvar'}</p><div class="pl-botoes">${manda ? faixa('Compartilhar', 'compartilha', 'pl-laranja') : ''}<button type="button" class="pl-quieto" data-a="voltaFolha"><span>Voltar</span></button></div></section>`, 'grande', () => telaFoto({ retrato, paisagem, lugar, foco, nome, volta: depois })); $('img', g).src = dado || url(blob);
      LOCAL.compartilha = () => navigator.share({ files: [arq] }).catch(() => {});
    }
    LOCAL.salvaFoto = async () => { if (!blob) await pronta; if (!blob) return; const q = await salva(blob, arqNome()); if (folha !== esta) return; if (q === 'mostra') { grande(); return; } nota.textContent = q === 'salvou' ? 'Foto guardada.' : q === 'espera' ? 'Espere um instante e toque de novo.' : ''; };
    return pronta;
  }
  function telaAviso(titulo, texto, acao) { fechaFolha(); some($('.pl-aviso')); abre.hidden = voo.hidden = true; carrega.classList.add('pl-some'); const a = poe(`<section class="pl-aviso" role="alertdialog" aria-labelledby="pl-ta">${letreiro()}<h2 id="pl-ta">${seguro(titulo)}</h2><p>${seguro(texto)}</p>${acao ? faixa(acao, 'tentar') : ''}</section>`); a.querySelectorAll('.pl-cel').forEach((c, i) => { c.style.transform = `translateY(${[70, 96, 118, 112, 88, 60][i]}px) rotate(${[-7, 4, -3, 5, -6, 8][i]}deg) scaleY(${[.3, .42, .22, .3, .4, .26][i]})`; }); a.querySelectorAll('.r path').forEach((c) => { c.style.transformOrigin = '0 249px'; c.style.transform = 'scaleY(.3)'; }); tela = 'aviso'; $('button', a)?.focus(); }

  const LOCAL = {
    continua: volta, recomeca() { fechaFolha(); avisa('recomeca'); }, alternaSom(_, b) { avisa('som'); if (b) b.textContent = somLigado ? 'Desligar o som' : 'Ligar o som'; },
    verSobre() { telaSobre(); }, voltaFolha() { folha?.volta?.(); },
    corpo() { telaCorpo('explica', { dePausa: tela === 'pausa' }); }, desisteCorpo: saiDoCorpo, ligaCamera() { avisa('ligaCamera', dePausa); }, voarSemCorpo() { fechaFolha(); tela = 'abertura'; avisa('voar'); },
    teclado() { fonte = grosso() ? 'toque' : 'teclado'; comCamera = false; avisa('teclado'); volta(); },
  };
  return {
    raiz: pl, painel: painel.tela, get tela() { return tela; }, get hora() { return +(abre.querySelector('input:checked')?.value || 0); },
    em(n, f) { (ouvintes[n] ||= []).push(f); return () => { ouvintes[n] = ouvintes[n].filter((g) => g !== f); }; }, avisa, poeHora,
    carrega(f = 0, texto) {
      f = limita(f, 0, 1); carrega.setAttribute('aria-valuenow', Math.round(f * 100)); if (texto) $('p', carrega).textContent = texto;
      cels.forEach((c, i) => { const q = suave(0, 1, limita(f * 1.55 - Math.abs(i - 2.5) * .21, 0, 1)), s = .16 + .84 * q; c.style.transform = `translateY(${(249 - LETRA.pes[i][1]) * (1 - s) * .92}px) rotate(${(1 - q) * [-9, 5, -3, 4, -5, 10][i]}deg) scale(1,${.1 + .9 * q})`; fios[i].style.transformOrigin = '0 249px'; fios[i].style.transform = `scaleY(${s})`; });
      if (f >= 1) setTimeout(() => { carrega.classList.add('pl-some'); setTimeout(() => some(carrega), 800); }, 420);
    },
    abertura(T) { if (T !== undefined) poeHora(T); vaiPara('abertura'); $('.pl-faixa', abre).focus({ preventScroll: true }); if (!vezes++) avisa('abriu'); },
    // Enquanto a câmera gira e ele corre: onde está, depois o que fazer. Do primeiro segundo no ar em diante a legenda é das dicas.
    voo({ rampa = 'Rampa do Morro do Maluf', objetivo = 'Fique no ar até a virada' } = {}) { if (tela !== 'voo') vaiPara('voo'); zeraVoo(); if (rampa) linha(rampa, 1.9, [objetivo, 2.9]); else linha(objetivo, 3); }, continua() { fechaFolha(); tela = 'voo'; voo.hidden = false; },
    linha, pausa, sobre: telaSobre, corpo: telaCorpo, cartao, foto: telaFoto, atualiza, novidade, diz, fechaFolha, anda,
    semCorpo(v = true) { semCorpo = !!v; pl.classList.toggle('pl-sem-corpo', semCorpo); },
    confirma() { document.activeElement?.click?.(); }, volta() { folha?.volta?.(); },
    guarda(id, canvas, troca) { if (troca) fotos.delete(troca); if (canvas) fotos.set(id, canvas); }, esqueceFotos() { fotos = new Map(); vivas.splice(0).forEach((u) => URL.revokeObjectURL(u)); },
    som(v) { somLigado = !!v; }, sai() { vaiPara('nada'); },
    erro({ titulo = 'O vento virou', texto = 'A Enseada não carregou inteira. Confira a internet e tente de novo.', acao = 'Tentar de novo' } = {}) { telaAviso(titulo, texto, acao); },
    naoConsegue({ texto = 'O jogo desenha a praia em 3D e este navegador não oferece o WebGL 2. Tente num celular mais novo ou atualize o navegador.' } = {}) { telaAviso('Esta máquina não consegue voar', texto, 'Tentar mesmo assim'); },
  };
}

// ------------------------------------------------------------------ desenhos guardados
// Letreiro: seis células da asa (corpo e bordo de ataque), linhas, LITORAL e o pé de cada célula. Saiu de vitrine_jogo/apoio/letreiro.py.
const LETRA = {
  corpo: [
    'M-406 166C-410 160 -415 153 -418 147C-422 140 -425 133 -428 127C-425 125 -422 123 -419 122C-415 121 -412 120 -409 118C-389 110 -373 100 -364 87C-355 74 -353 58 -359 40C-364 23 -376 11 -393 8C-410 5 -432 11 -455 26C-467 34 -478 44 -488 54C-498 64 -509 74 -515 81C-502 94 -489 110 -477 127C-465 145 -454 162 -445 179C-439 175 -434 173 -427 171C-421 169 -413 167 -406 166ZM-413 62C-410 69 -412 76 -417 83C-422 89 -431 95 -443 101C-446 96 -450 91 -453 85C-457 79 -459 73 -461 67C-450 59 -440 54 -431 53C-423 52 -416 55 -413 62Z',
    'M-279 140C-280 135 -280 130 -281 125C-281 119 -281 114 -281 109C-272 107 -263 105 -254 103C-245 102 -235 102 -226 102C-223 107 -221 112 -219 117C-218 122 -216 128 -215 133C-205 131 -195 129 -184 129C-173 128 -162 128 -151 129C-165 99 -177 68 -188 36C-200 4 -209 -27 -215 -58C-237 -52 -260 -47 -282 -41C-305 -36 -327 -31 -348 -26C-342 2 -339 33 -337 63C-335 93 -334 123 -335 149C-326 146 -317 144 -308 142C-298 141 -288 140 -279 140ZM-276 -9C-268 2 -260 15 -254 28C-248 41 -242 55 -239 68C-246 70 -253 71 -260 72C-267 73 -275 74 -281 75C-283 62 -283 48 -282 33C-282 19 -279 5 -276 -9Z',
    'M-84 126C-86 115 -87 103 -88 91C-88 80 -88 68 -86 57C-84 56 -81 56 -78 56C-75 56 -72 56 -69 56C-60 66 -51 78 -44 89C-36 101 -29 113 -24 125C-12 123 1 123 14 123C27 123 40 124 52 125C42 113 33 100 24 87C16 73 8 59 2 45C13 40 21 32 27 24C33 15 36 4 36 -9C36 -29 28 -45 13 -56C-3 -67 -26 -73 -58 -72C-75 -71 -94 -69 -113 -67C-132 -65 -151 -64 -169 -64C-161 -34 -155 -1 -152 31C-150 64 -149 97 -151 129C-140 127 -129 125 -118 125C-106 124 -95 125 -84 126ZM-33 -8C-32 1 -37 8 -47 13C-56 17 -71 19 -89 19C-90 11 -91 3 -92 -6C-92 -14 -92 -23 -91 -31C-72 -33 -58 -31 -48 -27C-38 -23 -33 -17 -33 -8Z',
    'M266 -49C233 -52 197 -56 161 -59C126 -63 90 -67 56 -72C59 -62 61 -51 62 -39C62 -28 62 -17 61 -7C70 -10 80 -12 90 -13C100 -15 110 -16 119 -16C122 7 122 31 120 56C119 80 115 104 111 127C122 126 134 125 145 126C157 127 168 128 179 130C178 108 179 84 182 60C184 36 189 13 195 -9C204 -7 214 -4 223 -1C232 2 241 6 249 10C250 0 252 -10 255 -20C258 -30 262 -40 266 -49Z',
    'M302 143C306 116 311 86 319 57C327 28 337 0 349 -26C337 -28 325 -32 312 -35C300 -39 287 -43 275 -47C275 -16 271 15 265 46C259 76 251 107 241 136C252 135 262 136 273 137C283 139 293 141 302 143Z',
    'M426 8C415 4 404 -1 393 -6C382 -11 371 -17 360 -22C359 -4 353 13 347 30C341 47 334 64 329 81C323 102 326 121 336 134C346 148 363 157 384 162C406 168 423 168 437 164C452 161 463 154 472 142C479 132 486 121 492 110C499 99 507 89 515 81C511 76 503 69 496 62C490 55 482 48 475 41C471 55 464 68 456 80C448 92 440 104 433 116C429 123 425 127 420 128C415 130 409 130 401 127C394 124 389 121 387 116C385 111 385 105 388 97C394 83 399 67 405 51C410 36 416 21 426 8Z',
  ],
  faixa: [
    'M-520 76C-521 75 -521 74 -522 74C-523 73 -523 72 -524 71C-525 70 -525 69 -526 68C-517 59 -509 36 -497 21C-484 5 -468 -9 -450 -22C-432 -35 -413 -47 -392 -57C-390 -53 -389 -50 -388 -46C-387 -42 -386 -39 -384 -35C-383 -31 -382 -28 -381 -24C-401 -15 -420 -6 -438 5C-456 16 -472 28 -486 40C-499 52 -511 66 -520 76Z',
    'M-375 -26C-377 -30 -378 -34 -379 -37C-380 -41 -381 -45 -383 -49C-384 -52 -385 -56 -386 -60C-367 -69 -347 -76 -327 -83C-306 -90 -285 -95 -264 -100C-243 -105 -222 -109 -201 -112C-200 -108 -200 -103 -199 -99C-199 -94 -198 -90 -198 -85C-197 -81 -197 -76 -196 -72C-217 -69 -238 -66 -258 -61C-278 -57 -298 -52 -318 -46C-338 -41 -357 -34 -375 -26Z',
    'M-190 -73C-191 -77 -191 -82 -192 -86C-192 -91 -193 -95 -193 -100C-193 -104 -194 -108 -194 -113C-169 -117 -143 -119 -118 -121C-92 -123 -67 -124 -42 -125C-17 -125 8 -125 33 -125C33 -120 33 -116 33 -111C33 -106 33 -102 33 -97C32 -93 32 -88 32 -84C8 -84 -16 -84 -41 -83C-66 -83 -91 -82 -116 -80C-140 -79 -165 -76 -190 -73Z',
    'M39 -83C39 -88 39 -93 39 -97C39 -102 39 -106 39 -111C39 -116 39 -120 39 -125C65 -124 92 -123 118 -121C145 -119 171 -116 198 -112C224 -109 250 -104 276 -97C276 -93 275 -89 274 -84C273 -80 273 -76 272 -72C271 -67 270 -63 270 -59C244 -65 219 -69 193 -72C168 -76 142 -79 116 -80C90 -82 64 -83 39 -83Z',
    'M276 -58C276 -62 277 -66 278 -70C279 -74 280 -79 280 -83C281 -87 282 -91 283 -96C292 -93 301 -91 310 -88C320 -85 329 -82 338 -79C347 -76 356 -73 364 -69C363 -65 362 -61 361 -58C360 -54 359 -50 358 -46C357 -42 356 -38 354 -34C346 -37 337 -40 329 -43C320 -46 311 -48 302 -51C294 -53 285 -55 276 -58Z',
    'M360 -32C361 -36 362 -40 363 -44C365 -48 366 -51 367 -55C368 -59 369 -63 370 -67C394 -57 417 -45 438 -31C459 -17 477 -1 492 16C507 33 515 57 526 68C525 69 525 70 524 71C523 72 523 73 522 74C521 74 521 75 520 76C510 65 497 49 481 36C465 22 446 9 426 -2C406 -13 383 -24 360 -32Z',
  ],
  linhas: [
    'M-444 178L-286 247M-409 165L-286 247',
    'M-332 147L-286 247M-282 139L-286 247M-212 131L-286 247M-155 127L-286 247',
    'M-147 127L-286 247M-88 125L-286 247M-18 124L242 247M48 124L242 247',
    'M115 126L242 247M175 129L242 247',
    'M245 135L242 247M299 142L242 247',
    'M347 150L242 247M420 169L242 247',
  ],
  litoral: 'M-300 247C-295 281 -295 318 -300 352C-277 349 -251 349 -228 352C-230 345 -231 337 -231 330C-245 332 -260 332 -273 330C-277 304 -277 274 -273 247C-282 248 -291 248 -300 247ZM-194 352C-198 318 -198 281 -194 247C-202 248 -212 248 -220 247C-216 281 -216 318 -220 352C-212 351 -202 351 -194 352ZM-97 247C-125 251 -157 251 -185 247C-183 254 -182 262 -183 269C-174 267 -163 267 -154 269C-151 295 -151 325 -154 352C-146 351 -136 351 -128 352C-132 325 -132 295 -128 269C-119 267 -109 267 -100 269C-100 262 -99 254 -97 247ZM-92 300C-92 332 -71 354 -39 354C-8 354 13 332 13 300C13 267 -8 245 -39 245C-71 245 -92 267 -92 300ZM-15 300C-15 312 -21 323 -39 337C-58 323 -63 312 -63 300C-63 287 -58 276 -39 262C-21 276 -15 287 -15 300ZM47 352C45 339 45 325 47 312C50 312 54 312 58 312C68 324 77 338 84 352C95 351 106 351 117 352C105 339 95 324 87 309C101 304 108 294 108 279C108 259 93 247 66 247C51 247 35 250 21 247C25 281 25 318 21 352C29 351 38 351 47 352ZM81 279C81 291 69 296 47 294C45 285 45 274 47 265C69 264 81 268 81 279ZM152 352C153 346 155 339 158 333C167 331 178 331 188 333C190 339 192 346 193 352C203 351 213 351 222 352C207 320 194 282 188 247C178 248 167 248 158 247C151 282 139 320 123 352C133 351 143 351 152 352ZM173 279C177 290 181 302 183 314C176 315 169 315 163 314C165 302 168 290 173 279ZM229 247C234 281 234 318 229 352C252 349 278 349 301 352C299 345 298 337 297 330C284 332 269 332 255 330C251 304 251 274 255 247C247 248 237 248 229 247Z',
  pes: [[-391, 161], [-248, 136], [-51, 125], [145, 128], [272, 139], [385, 160]],
};
// Algarismos da contagem, para virarem pontos de luz.
const NUM = {
  0: 'M0 350C0 561 115 714 274 714C433 714 548 561 548 350C548 139 433 -14 274 -14C115 -14 0 139 0 350ZM370 350C370 430 349 496 274 586C199 496 178 430 178 350C178 270 199 204 274 114C349 204 370 270 370 350Z',
  1: 'M208 214C230 370 230 544 208 700C265 692 329 692 386 700C355 476 355 224 386 0C346 6 302 6 262 0C199 51 122 98 48 130C65 173 77 224 82 270C120 246 165 226 208 214Z',
  6: 'M322 -12C120 -12 10 140 10 370C10 588 108 712 284 712C442 712 544 620 544 476C544 342 456 256 328 256C276 256 232 270 196 296C208 190 260 132 344 132C384 132 420 140 454 156C460 110 474 60 492 18C436 -2 380 -12 322 -12ZM366 478C366 536 336 576 280 588C220 576 186 538 186 480C186 420 216 378 280 370C338 378 366 418 366 478Z',
  7: 'M536 0C369 24 181 24 14 0C26 47 32 100 30 148C129 134 241 134 340 148C283 336 191 535 84 700C147 691 217 691 280 700C336 505 428 298 536 126C530 86 530 40 536 0Z',
  8: 'M32 174C32 244 68 298 136 328C52 360 4 418 4 504C4 632 108 712 274 712C440 712 544 632 544 504C544 418 496 360 412 328C480 298 516 244 516 174C516 60 426 -12 274 -12C122 -12 32 60 32 174ZM370 490C370 544 336 580 274 592C212 580 178 544 178 490C178 436 208 400 274 384C340 400 370 436 370 490ZM354 180C354 224 326 254 274 270C222 254 194 224 194 180C194 138 220 108 274 98C328 108 354 138 354 180Z',
  9: 'M230 712C432 712 542 560 542 330C542 112 444 -12 268 -12C110 -12 8 80 8 224C8 358 96 444 224 444C276 444 320 430 356 404C344 510 292 568 208 568C168 568 132 560 98 544C92 590 78 640 60 682C116 702 172 712 230 712ZM186 222C186 164 216 124 272 112C332 124 366 162 366 220C366 280 336 322 272 330C214 322 186 282 186 222Z',
};
// Os dez selos: [cor do fundo, desenho em 96 x 112]. Saiu de vitrine_jogo/apoio/selos.py.
const SELOS = {
  golfinhos: ['#ffc22e', '<circle cx="70" cy="26" r="15" fill="#fff6e2"/><path d="M0 62C14 56 26 66 42 61S72 55 96 62V112H0Z" fill="#177f86"/><g transform="translate(20 16) rotate(-14) scale(.62)"><path d="M2 47C9 24 33 7 58 12C69 14 77 20 82 27C88 29 95 31 97 35C92 38 86 38 81 37C76 42 70 43 65 42C61 49 55 54 48 56C50 51 51 46 50 41C36 38 21 42 13 51C12 57 7 62 0 65C3 58 2 54 0 51C-5 50 -9 51 -14 49C-9 45 -3 45 2 47ZM38 13C41 7 40 2 36 -3C46 -2 53 4 56 12Z" fill="#0b3d47"/><path d="M13 50C27 38 48 37 66 42C73 43 78 41 82 37C70 36 60 31 46 32C32 33 20 40 13 50Z" fill="#46b8aa"/><circle cx="76" cy="29" r="2" fill="#fff6e2"/></g><g transform="translate(26 50) rotate(6) scale(.7)"><path d="M2 47C9 24 33 7 58 12C69 14 77 20 82 27C88 29 95 31 97 35C92 38 86 38 81 37C76 42 70 43 65 42C61 49 55 54 48 56C50 51 51 46 50 41C36 38 21 42 13 51C12 57 7 62 0 65C3 58 2 54 0 51C-5 50 -9 51 -14 49C-9 45 -3 45 2 47ZM38 13C41 7 40 2 36 -3C46 -2 53 4 56 12Z" fill="#0b3d47"/><path d="M13 50C27 38 48 37 66 42C73 43 78 41 82 37C70 36 60 31 46 32C32 33 20 40 13 50Z" fill="#46b8aa"/><circle cx="76" cy="29" r="2" fill="#fff6e2"/></g><path d="M0 88C12 80 20 92 34 86S60 82 72 88S88 90 96 85V112H0Z" fill="#46b8aa"/><path d="M4 86q5-9 9-1q2-6 6 1zM74 87q4-8 8-1q3-6 6 1z" fill="#fff6e2"/>'],
  tartaruga: ['#177f86', '<path d="M0 0H96V20C80 30 70 16 54 24S24 36 0 24Z" fill="#0b3d47"/><path d="M0 24C24 36 38 32 54 24S80 30 96 20V27C80 37 70 23 54 31S24 43 0 31Z" fill="#fff6e2"/><g transform="translate(48 70) rotate(24)"><path d="M-17-19C-32-34-44-30-47-20C-38-18-30-10-20-6ZM17-19C32-34 44-30 47-20C38-18 30-10 20-6ZM-16 19C-24 24-28 32-26 38C-18 36-12 30-8 25ZM16 19C24 24 28 32 26 38C18 36 12 30 8 25Z" fill="#7c9b3c"/><path d="M-7-28C-9-42-5-47 0-47S9-42 7-28Z" fill="#7c9b3c"/><circle cx="-3.6" cy="-41" r="1.3" fill="#0b3d47"/><circle cx="3.6" cy="-41" r="1.3" fill="#0b3d47"/><path d="M0-32C18-32 27-14 24 6C22 20 10 32 0 35C-10 32-22 20-24 6C-27-14-18-32 0-32Z" fill="#0b3d47"/><path d="M0-27C14-27 21-12 19 5C17 17 8 26 0 29C-8 26-17 17-19 5C-21-12-14-27 0-27Z" fill="#f07a1e"/><path d="M0-15L9-8V5L0 12L-9 5V-8ZM0-27V-15M9-8L19-11M9 5L18 9M0 12V29M-9-8L-19-11M-9 5L-18 9" fill="none" stroke="#0b3d47" stroke-width="2.6"/><path d="M-13-17C-9-23-5-25 0-25" fill="none" stroke="#ffc22e" stroke-width="2.6" stroke-linecap="round"/></g>'],
  raia: ['#46b8aa', '<path d="M-4 18C16 8 26 26 46 16S78 6 100 18M-4 46C10 38 18 50 30 44M66 40C78 34 88 44 100 38M-4 92C16 84 24 98 44 92S80 82 100 94" fill="none" stroke="#fff6e2" stroke-width="3" opacity=".75"/><path d="M52 22C62 34 84 44 92 62C78 60 66 66 58 78C54 84 46 84 42 78C34 66 22 62 8 66C16 48 40 36 52 22Z" fill="#177f86" transform="translate(5 8)"/><path d="M50 16C60 28 84 40 94 60C78 57 66 62 57 74C53 80 47 80 43 74C34 62 22 59 4 64C14 44 40 30 50 16Z" fill="#0b3d47"/><path d="M50 24C56 33 70 42 80 50C68 50 58 56 50 66C42 56 32 52 20 54C30 44 44 33 50 24Z" fill="#177f86"/><path d="M50 74C51 90 58 98 70 106" fill="none" stroke="#0b3d47" stroke-width="3" stroke-linecap="round"/><g fill="#fff6e2"><circle cx="45" cy="31" r="2"/><circle cx="55" cy="31" r="2"/><circle cx="36" cy="49" r="2.4"/><circle cx="64" cy="48" r="2.4"/><circle cx="50" cy="45" r="2.4"/><circle cx="43" cy="57" r="1.8"/><circle cx="57" cy="57" r="1.8"/></g>'],
  urubus: ['#f07a1e', '<circle cx="48" cy="50" r="31" fill="#ffc22e"/><path d="M0 92C16 84 30 96 50 88S82 84 96 90V112H0Z" fill="#c23f25"/><path d="M22 84C42 92 74 86 74 74S30 68 30 58S66 54 66 46" fill="none" stroke="#fff6e2" stroke-width="2.6" stroke-dasharray="1 6" stroke-linecap="round"/><g fill="#0b3d47"><path d="M0 9L3 4L6 7L9 1L13 5C24-2 36-1 45 6L50 3L55 6C64-1 76-2 87 5L91 1L94 7L97 4L100 9C84 7 70 11 60 17L56 29L50 26L44 29L40 17C30 11 16 7 0 9Z" transform="translate(16 26) rotate(-9) scale(.72)"/><path d="M0 9L3 4L6 7L9 1L13 5C24-2 36-1 45 6L50 3L55 6C64-1 76-2 87 5L91 1L94 7L97 4L100 9C84 7 70 11 60 17L56 29L50 26L44 29L40 17C30 11 16 7 0 9Z" transform="translate(52 66) rotate(12) scale(.38)"/><path d="M0 9L3 4L6 7L9 1L13 5C24-2 36-1 45 6L50 3L55 6C64-1 76-2 87 5L91 1L94 7L97 4L100 9C84 7 70 11 60 17L56 29L50 26L44 29L40 17C30 11 16 7 0 9Z" transform="translate(8 74) rotate(-14) scale(.3)"/></g>'],
  banana: ['#177f86', '<path d="M0 0H96V30C76 38 60 24 40 32S14 40 0 34Z" fill="#46b8aa"/><g fill="#0b3d47"><path d="M20 52l3-16h9l3 16zM36 55l3-17h9l3 17zM53 55l3-17h9l3 17zM69 51l3-15h8l3 15z"/><circle cx="27" cy="31" r="5.6"/><circle cx="43.5" cy="33" r="5.6"/><circle cx="60" cy="33" r="5.6"/><circle cx="76" cy="30.5" r="5.2"/></g><path d="M22 44L15 30M32 44L37 31M49 58L42 47M66 58L59 47M71 44L66 32M81 43L89 31" stroke="#0b3d47" stroke-width="3.4" stroke-linecap="round"/><g fill="#c23f25"><path d="M22 40h11l2 12H20zM38 42h11l2 13H36zM55 42h11l2 13H53zM71 40h10l2 11H69z"/></g><path d="M4 44C10 62 30 68 50 68S86 60 93 42C97 47 96 56 90 64C82 76 64 80 48 80C28 80 8 74 2 58C1 52 1 47 4 44Z" fill="#ffc22e"/><path d="M2 58C8 74 28 80 48 80C64 80 82 76 90 64C80 71 64 74 48 74C30 74 12 70 2 58Z" fill="#f07a1e"/><path d="M93 42l3-6l-6 2z" fill="#0b3d47"/><path d="M0 84C10 74 18 88 30 82S50 90 62 83S84 88 96 78V112H0Z" fill="#0b3d47"/><path d="M0 84C10 74 18 88 30 82S50 90 62 83S84 88 96 78V84C84 94 74 83 62 89S42 96 30 88S10 80 0 90Z" fill="#fff6e2"/>'],
  aviao: ['#46b8aa', '<path d="M-4 30q5-12 16-8q7-13 20-5q12-3 13 8q8-2 9 5zM50 106q5-11 15-7q8-11 19-3q12-2 14 10z" fill="#fff6e2"/><path d="M56 54C48 56 50 64 42 65" fill="none" stroke="#0b3d47" stroke-width="1.6"/><path d="M46 56C38 66 30 62 20 72S8 84-4 84V104C10 104 16 96 26 88S42 86 52 74Z" fill="#c23f25"/><path d="M41 66l5 10M33 69l4 11M25 74l3 11M17 80l3 11M8 85l1 11M0 88v11" stroke="#fff6e2" stroke-width="4.4"/><g transform="translate(60 45) rotate(-14) scale(.9)"><path d="M34 0C26-7 8-8-4-5L-18-3L-23-13H-29L-27 0C-20 6 6 9 22 6C30 5 35 3 34 0Z" fill="#f07a1e"/><path d="M2-7C4-12 12-13 17-6Z" fill="#0b3d47"/><path d="M-6-1H18L14 5H-9Z" fill="#ffc22e"/><path d="M-6-14H21V-10H-6ZM1-10L4-1M15-10L12-1" fill="#ffc22e" stroke="#0b3d47" stroke-width="1.5"/><path d="M35-11V11" stroke="#0b3d47" stroke-width="2.6" stroke-linecap="round"/></g>'],
  ilhota: ['#ffc22e', '<circle cx="20" cy="22" r="10" fill="#fff6e2"/><path d="M0 52H96V112H0Z" fill="#177f86"/><path d="M0 52H96V60C80 64 66 58 48 62S16 66 0 60Z" fill="#46b8aa"/><ellipse cx="50" cy="74" rx="41" ry="17" fill="none" stroke="#fff6e2" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round"/><path d="M18 72C22 58 30 60 34 48C38 36 50 32 58 40C66 38 70 48 74 54C80 58 82 66 84 72C66 80 34 80 18 72Z" fill="#0b3d47"/><path d="M26 64C30 56 34 58 37 48C41 38 50 36 57 43C64 42 67 50 71 56C75 59 77 62 78 65C62 70 40 70 26 64Z" fill="#3d6a34"/><path d="M38 50C42 40 49 38 55 44C50 46 44 50 41 58C36 58 34 60 31 62C34 58 36 56 38 50Z" fill="#7c9b3c"/><path d="M12 74q5-6 10-1q8 5 18 5t22-1t20-5q6-4 8 1q-14 12-40 12T12 74Z" fill="#fff6e2"/><g transform="translate(76 92)"><path d="M-13-6C-8-15 8-15 13-6C6-9-6-9-13-6Z" fill="#c23f25"/><path d="M-11-7L0 6L11-7M-4-9L0 6L4-9" fill="none" stroke="#0b3d47" stroke-width="1.2"/><circle cx="0" cy="7" r="2.6" fill="#0b3d47"/></g>'],
  maluf: ['#f07a1e', '<path d="M0 0H96V34H0Z" fill="#ffc22e"/><circle cx="26" cy="34" r="13" fill="#fff6e2"/><path d="M0 58V44h7v-10h8v8h6v18zM74 60V30h8v-8h8v14h6v24z" fill="#c23f25"/><path d="M0 66H96V112H0Z" fill="#177f86"/><path d="M0 58H22L30 66H0ZM96 58H74L68 68H96Z" fill="#fff6e2"/><path d="M14 78C16 62 22 34 42 24C58 18 72 34 78 54C82 64 84 72 84 80C60 88 34 88 14 78Z" fill="#0b3d47"/><path d="M22 66C24 48 32 32 44 27C56 23 68 36 74 54C68 50 64 58 58 56S48 66 42 62S30 72 22 66Z" fill="#3d6a34"/><path d="M26 60C28 46 34 34 45 29C51 27 57 30 62 36C54 36 48 40 46 48C40 46 34 50 26 60Z" fill="#7c9b3c"/><path d="M34 74l8-8l6 10zM56 72l8-10l8 14z" fill="#177f86" opacity=".55"/><path d="M4 82q6-10 12-3q6-6 11 3q7-7 13 1q8-7 14 0q7-7 13 0q6-8 12-2q6-6 13 1q-6 12-44 12T4 82Z" fill="#fff6e2"/>'],
  coqueiral: ['#f07a1e', '<circle cx="66" cy="38" r="20" fill="#ffc22e"/><path d="M0 82C20 74 44 80 96 76V112H0Z" fill="#fff6e2"/><path d="M0 82C20 74 44 80 96 76V84C50 86 22 84 0 90Z" fill="#177f86"/><g fill="none" stroke="#0b3d47" stroke-linecap="round"><path d="M34 98C36 78 32 58 40 38" stroke-width="5"/><path d="M66 98C64 84 70 70 66 56" stroke-width="4"/><path d="M12 96C14 86 11 78 14 66" stroke-width="3.4"/></g><g><path d="M40 38C30 26 16 26 6 38C18 34 28 36 38 41ZM40 38C28 36 18 44 16 58C24 48 32 44 41 42ZM40 38C44 22 58 16 72 24C60 26 50 30 43 40ZM40 38C54 32 66 40 70 54C60 46 52 43 42 42ZM40 38C36 24 40 12 52 6C48 18 46 28 43 38ZM40 40C48 46 52 56 48 68C44 58 41 50 38 42Z" fill="#3d6a34"/><path d="M40 38C30 26 16 26 6 38C18 30 30 32 40 38ZM40 38C44 22 58 16 72 24C58 22 48 28 40 38ZM40 38C36 24 40 12 52 6C44 18 42 28 40 38Z" fill="#7c9b3c"/></g><g transform="translate(66 56) scale(.62) translate(-40 -38)"><path d="M40 38C30 26 16 26 6 38C18 34 28 36 38 41ZM40 38C28 36 18 44 16 58C24 48 32 44 41 42ZM40 38C44 22 58 16 72 24C60 26 50 30 43 40ZM40 38C54 32 66 40 70 54C60 46 52 43 42 42ZM40 38C36 24 40 12 52 6C48 18 46 28 43 38Z" fill="#3d6a34"/></g><g transform="translate(14 66) scale(.44) translate(-40 -38)"><path d="M40 38C30 26 16 26 6 38C18 34 28 36 38 41ZM40 38C28 36 18 44 16 58C24 48 32 44 41 42ZM40 38C44 22 58 16 72 24C60 26 50 30 43 40ZM40 38C54 32 66 40 70 54C60 46 52 43 42 42ZM40 38C36 24 40 12 52 6C48 18 46 28 43 38Z" fill="#3d6a34"/></g><g fill="#c23f25"><circle cx="38" cy="43" r="3"/><circle cx="43" cy="44" r="3"/></g>'],
  sol: ['#c23f25', '<path d="M0 0H96V34H0Z" fill="#f07a1e" opacity=".0"/><circle cx="48" cy="50" r="33" fill="#f07a1e"/><circle cx="48" cy="50" r="23" fill="#ffc22e"/><path d="M0 72V34h12v-8h10v18h6v28zM68 72V40h7V20h11v10h10v42z" fill="#0b3d47"/><path d="M4 42h3v4H4zM10 42h3v4h-3zM4 52h3v4H4zM10 52h3v4h-3zM16 34h3v4h-3zM16 46h3v4h-3zM78 28h3v4h-3zM78 38h3v4h-3zM84 38h3v4h-3zM78 50h3v4h-3zM84 50h3v4h-3zM90 50h3v4h-3z" fill="#ffc22e"/><path d="M0 72H96V112H0Z" fill="#177f86"/><path d="M34 76H62M29 83H58M38 90H68M33 97H55M42 104H60" stroke="#ffc22e" stroke-width="4" stroke-linecap="round"/><path d="M4 84H14M78 88H92M10 100H20M74 102H84" stroke="#46b8aa" stroke-width="3" stroke-linecap="round"/>'],
};

