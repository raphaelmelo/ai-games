// O que cada hora do voo tem: relogio, sol, lua e a aparencia de tudo que acende. So numero, sem three: o jogo (dia.js) e a previa sem navegador (ferramentas/hora_ceu.mjs) leem daqui.
import { revela, rampa, acha, rubro, LUZ_DA_LUA } from './dia_paleta.js';

const h = (a, b, c = 0) => a + b / 60 + c / 3600, RAD = Math.PI / 180;
// T -> hora. O por do sol passa devagar de proposito; entre 150 e 165 s o ceu dispara ate perto da meia-noite; de 175 em diante cada segundo vale um segundo.
const RELOGIO = [[-70, h(17, 10)], [0, h(18, 10)], [30, h(18, 24)], [60, h(18, 38)], [80, h(18, 47)], [98, h(18, 56)], [106, h(19, 2)], [130, h(19, 20)], [150, h(19, 45)], [165, h(23, 55)], [175, h(23, 59, 50)], [185, 24]];
// Sol em 31/12/2026, lat -23,99, lon -46,22, UTC-3, de 5 em 5 minutos a partir das 17h (pyephem; altura ja com refracao, que some aos poucos abaixo do horizonte)
const SOL_ALT = [23.93, 22.83, 21.74, 20.65, 19.56, 18.47, 17.39, 16.31, 15.23, 14.15, 13.08, 12.02, 10.95, 9.89, 8.84, 7.79, 6.75, 5.71, 4.69, 3.67, 2.68, 1.71, .78, -.13, -1.36, -2.51, -3.61, -4.68, -5.71, -6.74, -7.75, -8.74, -9.73, -10.71, -11.69, -12.66, -13.61, -14.57, -15.51, -16.45, -17.37, -18.29, -19.20, -20.11, -21];
const SOL_RUMO = [254.2, 253.9, 253.5, 253.1, 252.7, 252.3, 251.9, 251.5, 251.1, 250.7, 250.3, 249.9, 249.5, 249, 248.6, 248.1, 247.7, 247.2, 246.8, 246.3, 245.8, 245.3, 244.8, 244.3, 243.8, 243.2, 242.7, 242.2, 241.6, 241, 240.5, 239.9, 239.3, 238.7, 238, 237.4, 236.7, 236.1, 235.4, 234.7, 234, 233.3, 232.5, 231.8, 231];

// cubica que nunca passa do ponto (Fritsch e Carlson): o relogio nao volta e a luz nao pisca
export function curvaPorPontos(p, fim) {
  const n = p.length, x = p.map(v => v[0]), y = p.map(v => v[1]), d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  m[0] = d[0]; m[n - 1] = fim ?? d[n - 2]; for (let i = 1; i < n - 1; i++) { const a = x[i] - x[i - 1], b = x[i + 1] - x[i], w1 = 2 * b + a, w2 = b + 2 * a; m[i] = d[i - 1] * d[i] <= 0 ? 0 : (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  return v => { if (v <= x[0]) return y[0] + (v - x[0]) * m[0] * (fim === undefined ? 0 : 1); if (v >= x[n - 1]) return y[n - 1] + (v - x[n - 1]) * (fim ?? 0); let i = 0; while (v > x[i + 1]) i++; const b = x[i + 1] - x[i], t = (v - x[i]) / b, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * b * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * b * m[i + 1]; };
}
export const horaDe = curvaPorPontos(RELOGIO, 1 / 3600);
export const Tde = hora => { let a = -140, b = 185 + 3600 * 6; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (horaDe(m) < hora) a = m; else b = m; } return (a + b) / 2; };
const naTabela = (v, hora) => { const x = Math.min(v.length - 1.001, Math.max(0, (hora - 17) * 12)), i = x | 0, t = x - i, g = k => v[Math.min(v.length - 1, Math.max(0, k))], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
export const altDe = hora => (hora > 20.6 ? -21 : naTabela(SOL_ALT, hora)), rumoDe = hora => naTabela(SOL_RUMO, Math.min(hora, 20.6));
export const horaDaAltura = alt => { let a = 17, b = 20.6; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (naTabela(SOL_ALT, m) > alt) a = m; else b = m; } return (a + b) / 2; };
export const vetorDe = (alt, rumo) => [Math.cos(alt * RAD) * Math.cos((rumo - 350) * RAD), Math.sin(alt * RAD), -Math.cos(alt * RAD) * Math.cos((rumo - 260) * RAD)]; // -z e o rumo 260, +x e o 350

// A lua (licenca poetica, docs/SURPRESA.md) nasce do mar entre a Peninsula e o morro do canto leste enquanto o ceu ainda esta lilas, e sobe com o ceu disparado. Da rampa do Maluf o rastro dela cai dentro da baia.
const LUA_ALT = curvaPorPontos([[-200, -9], [96, -6], [110, -1], [120, 3.2], [130, 6.4], [150, 11.5], [165, 19.5], [185, 20], [900, 26]], 0), LUA_RUMO = curvaPorPontos([[-200, 94], [100, 93.4], [120, 92], [130, 90.8], [150, 88.4], [165, 83.4], [185, 83], [900, 78]].map(v => [v[0], v[1]]), 0);
export const luaEm = T => ({ alt: LUA_ALT(T), rumo: LUA_RUMO(T) });

export const TROCA = -3; // com o sol aqui a luz direta e zero ha um tempo: e quando a lua assume
const linha = p => curvaPorPontos(p.slice().sort((a, b) => a[0] - b[0])), cor3 = p => { const c = [1, 2, 3].map(q => linha(p.map(v => [v[0], v[q]]))); return x => c.map(f => Math.max(0, f(x))); };
const tela = (hex, ganho, vezes = 1) => revela(hex, 1).map(v => v / ganho * vezes), pinta = (alt, hex, ganho, vezes) => [alt, ...tela(hex, ganho, vezes)]; // cor escrita como se ve na tela, na exposicao daquela hora

// O sol cresce, achata e avermelha ao chegar na agua. RAIO em graus; CENTRO e onde o meio do disco aparece (perto do mar ele desce mais depressa que a conta: some inteiro em 20 segundos de voo)
const RAIO = linha([[22, .40], [12, .62], [8.8, .80], [5, 1.35], [2.5, 2.2], [1.2, 2.6], [-2, 2.65]]), ACHATA = linha([[9, 1], [4, .95], [1.8, .87], [.6, .82], [-2, .80]]), CENTRO = linha([[22, 22], [8.8, 8.8], [4.5, 4.85], [2.6, 3.25], [1.5, 2.3], [.6, .70], [-.35, -2.0], [-2, -4.8]]);
const DISCO_A = cor3([[22, 1170, 950, 677], [8.8, 760, 520, 250], [6, 220, 120, 45], [4.6, 46, 24, 8], pinta(3.4, '#ffdf8c', .92, 1.6), pinta(2.4, '#ffbe58', .92, 1.15), [1.3, 4.0, .30, .01], [.3, 3.6, .17, 0], [-1, 2.9, .08, 0]]);
const DISCO_B = cor3([[22, 1170, 950, 677], [8.8, 760, 500, 220], [6, 205, 95, 26], [4.6, 36, 13, 2.4], pinta(3.4, '#ffac46', .92, 1.4), pinta(2.4, '#ff8430', .92, 1.1), [1.3, 3.4, .06, 0], [.3, 3.0, .02, 0], [-1, 2.4, 0, 0]]);
const COROA = cor3([[22, 5.32, 4.31, 3.08], [12, 4.4, 3.0, 1.65], [8.8, 3.5, 2.05, .88], [6, 2.2, 1.10, .38], [4, .95, .40, .11], [2.5, .22, .085, .02], [1.6, 0, 0, 0], [-2, 0, 0, 0]]); // clarao que se soma: so com o sol alto
// Aureola pintada em volta do disco baixo: e ela, mais clara que o sol, que faz o vermelho dele aparecer
const AURA = cor3([pinta(5, '#fff0c4', .92), pinta(3.4, '#ffe4a2', .92), pinta(2.2, '#ffd27c', .92), pinta(.8, '#ffc16b', .86), pinta(-.5, '#ffa650', 1.05), pinta(-1.7, '#ff8f44', 1.75), pinta(-3.4, '#f8762e', 2.15), pinta(-6, '#f07428', 2.38)]), AURA_F = linha([[6, 0], [4.4, .45], [3, .80], [1, .92], [-.4, .80], [-1.7, .46], [-3.4, .16], [-5.5, 0]]);
const CHAVE = linha([[22, -1.05], [8.8, -1.05], [5, -1.26], [2.5, -1.72], [.8, -1.98], [-.8, -1.92], [-2, -1.60], [-3.5, -1.32], [-5.6, -1.14], [-9, -1.02], [-13, -.90]]); // exposicao de cada hora: a media da imagem desce em degrau suave, do ouro (.45) ao poente (.30), a hora azul (.24) e a noite (.16)
const RAIOS = linha([[22, 1], [8.8, 1], [6, .85], [4, .50], [2, .22], [.8, .10], [-2, .10]]); // quanto da maresia acesa se ve (motor/raios.js): com o sol baixo ela lavava o disco
const NUVEM_AMB = cor3([[22, 1, 1, 1], [8.8, .86, .86, .86], [3, .88, .73, .88], [.5, .90, .58, .88], [-1.7, .78, .47, .80], [-3.4, .54, .40, .60], [-5.6, .36, .34, .42], [-8, .30, .31, .37], [-13, .20, .22, .26]]); // luz do ceu na nuvem: puxa para o roxo no por do sol
const BRASA = linha([[7, 0], [4.5, .30], [2.2, .85], [.8, 1.15], [-.5, .95], [-1.8, .35], [-3.2, 0]]); // o quanto o vidro virado para o poente devolve o sol, mesmo com a rua ja na sombra
const PESO = [22, 8.8, 4, 1.7, -.3]; // que luz calculada manda em cada altura: tarde, dourada, sol a 4, sol a 1, fogo por baixo

// Tudo que depende so da altura do sol (graus) e da altura da lua.
export function aparencia(a, luaAlt = 17) {
  const c = rampa(0, -8, a), lua = rampa(-7.6, -13, a), sobe = rampa(-1.2, 8, luaAlt), d = Math.max(a, -2), p = [0, 0, 0, 0, 0], [k, f] = acha(PESO, Math.min(22, Math.max(-.3, a))); p[k] = 1 - f; p[k + 1] = f;
  const baixa = 1 - rampa(-1, 13, luaAlt), tom = [1, 1 - .26 * baixa, 1 - .58 * baixa], L = rampa(-1.4, -7, a) * rampa(-2.2, .6, luaAlt); // perto do horizonte a lua e ambar
  return {
    noite: rampa(2, -9, a), acende: Math.min(1, Math.max(0, (1 - a) / 9)), ardentia: rampa(-4, -11, a), clarao: [.052 * c, .027 * c, .0125 * c],
    lua: lua * (.35 + .65 * sobe), luzLua: LUZ_DA_LUA.map((v, q) => v * lua * sobe * tom[q]), corLua: [1.02, 1.03, 1].map((v, q) => v * L * tom[q] * (.55 + .45 * rampa(-2, -9, a))),
    centro: CENTRO(d), raio: RAIO(d), achata: ACHATA(d), discoA: DISCO_A(Math.max(a, -1)), discoB: DISCO_B(Math.max(a, -1)), coroa: COROA(d), aura: AURA(Math.min(5, Math.max(a, -6))), auraF: AURA_F(Math.max(a, -5.5)),
    pesos: p, nuvLua: LUZ_DA_LUA.map((v, q) => v * .95 * lua * sobe * tom[q]), nuvCidade: [.0115 * c, .0070 * c, .0050 * c], nuvAmb: NUVEM_AMB(Math.max(a, -13)), nuvMacia: 1.5 * rampa(-7.5, -13, a),
    brasa: [3.0, 1.02, .17].map(v => v * BRASA(Math.min(7, Math.max(a, -3.2)))), rubro: rubro(a), terra: rampa(.6, -3, a), veu: .38 + .62 * rampa(1.5, 7, a), chave: CHAVE(Math.max(a, -13)), filme: rampa(-8.6, -13, a), raios: RAIOS(d),
  };
}
