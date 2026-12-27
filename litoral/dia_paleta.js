// A paleta do dia que vira noite. De tarde o ceu e o calculado pela atmosfera; do sol baixo em diante ele e pintado em camadas, porque o modelo fisico
// fica palido e apaga cedo demais para contar a historia. O resultado sai na MESMA tabela que ceu, mar, nevoa, luz ambiente e nuvem leem: tudo continua colado.
// JS puro, sem three: roda na abertura do jogo e tambem no node, para conferir a pintura sem navegador (ferramentas/hora_folha.py).
import { TAB, elDe } from './motor/atmosfera.js';

const prende = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mistura = (a, b, t) => a + (b - a) * t, mistura3 = (a, b, t) => a.map((v, q) => mistura(v, b[q], t));
export const rampa = (a, b, x) => { const t = prende((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- filme ao contrario: a paleta e escrita como se ve na tela, e daqui sai a luz de cena que o filme do quadro.js transforma naquela cor
const LUM = [.25, .65, .10], lum = c => c[0] * LUM[0] + c[1] * LUM[1] + c[2] * LUM[2], curva = x => { x = Math.pow(Math.max(x, 0), 1.18); return x / (x + .60); }, curvaInv = y => Math.pow(.60 * y / Math.max(1 - y, 1e-4), 1 / 1.18);
const filme = (c, ru = 0) => { const a = c.map(curva), l = lum(c), k = curva(l) / Math.max(l, 1e-4); let b = c.map(v => v * k); const s = rampa(.75, 1.25, Math.max(...b)) * (.6 - .6 * ru * rampa(.30, .10, c[1] / Math.max(c[0], 1e-4))); b = b.map(v => mistura(v, curva(l), s)); const o = a.map((v, i) => mistura(v, b[i], .42)), L = lum(o); return o.map(v => mistura(L, v, 1.10)); };
const deSRGB = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), hex = h => [1, 3, 5].map(i => deSRGB(parseInt(h.slice(i, i + 2), 16) / 255));
export const rubro = alt => rampa(6.5, 3.2, alt) * (1 - rampa(-4, -7, alt)); // quanto o filme guarda o vermelho puro em cada altura do sol
export const revela = (h, ru = 0) => { const alvo = hex(h).map(v => prende((v - .008) / .985, 1e-5, .97)); let c = alvo.map(curvaInv); for (let i = 0; i < 40; i++) { const f = filme(c, ru); c = c.map((v, q) => v * prende(alvo[q] / Math.max(f[q], 1e-5), .5, 2) ** .8); } return c; };

// ---- mistura de cor em OKLab: do laranja ao azul passa por rosa e lilas, nunca por cinza de lama
const M1 = [[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]], M2 = [[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]];
const M2i = [[1, .3963377774, .2158037573], [1, -.1055613458, -.0638541728], [1, -.0894841775, -1.2914855480]], M1i = [[4.0767416621, -3.3077115913, .2309699292], [-1.2684380046, 2.6097574011, -.3413193965], [-.0041960863, -.7034186147, 1.7076147010]];
const mul = (m, v) => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]), paraLab = c => mul(M2, mul(M1, c).map(Math.cbrt)), deLab = l => mul(M1i, mul(M2i, l).map(v => v * v * v)).map(v => Math.max(v, 0));

// ---- as camadas. Por altura do sol: tres colunas (lado do sol, de lado, lado oposto), cada uma com a cor na tela em cada elevacao de E. ganho: a exposicao em que a cor foi pensada.
const E = [0, 1.6, 4, 7.5, 13, 21, 34, 56, 90];
const PINTURA = [
  { alt: 8.8, ganho: .70, sol: '#ffd68c #ffdb9b #fbdba9 #efd4ae #d3c9b4 #a9b8bd #7fa4bf #5189b1 #35719a', lado: '#f3cb92 #ecca9c #d9c6a9 #b6bcb5 #8faebd #6f9bbb #5289b1 #3d7aa5 #35719a', fundo: '#a9adbd #a3aec2 #8fa8c4 #759abf #5a8ab4 #437aa5 #336c94 #306a90 #35719a' },
  { alt: 4.5, ganho: .92, sol: '#ffcf86 #ffd296 #fbd0a4 #eccbb0 #cdbcbc #a7b0c4 #7d9fc4 #5588b6 #42789f', lado: '#eec79a #ebc8a6 #ddc4b0 #c4bcbc #a4b1c4 #86a5c6 #6995be #4d82b0 #42789f', fundo: '#a9aebf #b7b2bd #bdb4be #b1b2c4 #98abc8 #7c9dc6 #618fbb #4a7fae #42789f' },
  { alt: 2.2, ganho: .92, sol: '#ff9634 #ffa64c #ffb970 #fcb084 #e89c98 #b98cac #7688b2 #45749f #2c658b', lado: '#f29a56 #f1a86c #eaa986 #d49d98 #b092aa #8389b2 #597eaa #396b97 #2c658b', fundo: '#868db0 #9a90ae #b498ac #b69db2 #9e97b8 #7a8ab6 #5478aa #386a97 #2c658b' },
  { alt: .8, ganho: .84, sol: '#ff6c1e #ff8534 #ffa256 #fd9c72 #ee868c #bc7aa4 #626fa6 #316390 #205778', lado: '#ea7842 #ee8c5a #ea9476 #d4868e #a878a2 #7272a8 #46689a #2a6089 #205778', fundo: '#6f799f #8379a2 #aa82a4 #b288aa #977fae #6a75ae #426b9e #2a6089 #205778' },
  { alt: -.5, ganho: 1.05, sol: '#ff561a #ff722e #ff9452 #fb8a70 #e6748c #ab699f #52609c #285a84 #1a4d6b', lado: '#dc6239 #e47855 #df8272 #cb7689 #9b689e #6461a2 #3a5b92 #22557b #1a4d6b', fundo: '#5a678f #6b6a92 #947097 #a1759b #8369a5 #5b61a2 #365a8e #225378 #1a4d6b' },
  { alt: -1.7, ganho: 1.75, sol: '#ff5c22 #fc7336 #f88e58 #f07d74 #d5668e #90599f #46568f #1f4e77 #154460', lado: '#bb5b56 #c96b69 #ce7880 #b66b96 #8360a0 #54599a #315385 #1d4b6e #154460', fundo: '#44567d #525b84 #77648c #8a6897 #73619f #4c5a97 #2f5282 #1c4a6c #154460' },
  { alt: -3.3, ganho: 2.15, sol: '#ff7a2c #fa8a46 #ea9468 #cc8a8c #9678a6 #5c6cac #33669e #1e5486 #15456a', lado: '#8c6884 #967492 #8f7aa0 #767ea8 #547ca8 #3b70a2 #286194 #1b4f7e #15456a', fundo: '#40658c #4a6f96 #587aa0 #587fa4 #4b7aa8 #386c9e #286090 #1b4f7e #15456a' },
  { alt: -5.6, ganho: 2.38, sol: '#ff8c34 #f0965a #b89690 #7a9ab2 #4c90b8 #3580b0 #266ba0 #1a5688 #13416a', lado: '#5a8cac #5693b4 #4e94b8 #4490b4 #377eac #2c70a0 #215f8e #184e7a #13416a', fundo: '#3c799c #4182a4 #4286aa #3d80a8 #33759e #296992 #1f5a86 #174b76 #13416a' },
  { alt: -7.8, ganho: 2.38, sol: '#ee7e30 #c67f56 #808493 #4e80a2 #3674a2 #286496 #1d5282 #14406a #0e3052', lado: '#3f7294 #3f779a #3b769c #346f98 #2a648e #22587e #1a4a6e #133b5c #0e3052', fundo: '#2e6286 #316a8e #326c92 #2d678e #275c84 #205074 #184466 #123758 #0e3052' },
  { alt: -9.4, ganho: 2.38, sol: '#a05a34 #7e5a48 #505c72 #366084 #29577e #1f4a72 #163b60 #0f2d4c #0a213a', lado: '#295474 #295878 #27577a #234f74 #1d466a #173c5e #113048 #0c263c #0a213a', fundo: '#214766 #234c6c #234e70 #1f496c #1a4062 #153652 #102c44 #0c253a #0a213a' },
  { alt: -11.4, ganho: 2.38, sol: '#3c2f2c #2e3440 #1f3a54 #183a5a #13304e #0e2640 #0a1c32 #071526 #050f1d', lado: '#173450 #173652 #153450 #122e48 #0e253d #0b1e33 #081728 #06111f #050f1d', fundo: '#132c46 #142e48 #142e48 #112943 #0d2138 #0a1b2f #071526 #05101d #050f1d' },
];
// A noite de lua, pelo angulo a partir da LUA. O brilho forte em volta dela vem do halo, a parte.
const LUAR = { ganho: 2.38, sol: '#1f416a #1d4068 #193a62 #143256 #0f2948 #0b2039 #071729 #050f1d #040b16', lado: '#132e4e #132e4e #112b49 #0e253f #0b1d33 #081626 #06101c #040c17 #040b16', fundo: '#0f2540 #0f2540 #0d223b #0b1d33 #091828 #07121e #050e18 #040b16 #040b16' };
// Clarao em volta do sol (vezes a fase da poeira), luz direta no chao, luz direta nas nuvens baixas e nos cirros. Unidade: a mesma do uSunColor da tarde.
const LUZES = [ // altura, clarao, chao, cumulo, cirro
  [8.8, [1.95, 1.16, .50], [4.40, 2.48, .94], [3.05, 1.80, .84], [3.6, 2.35, 1.30]],
  [4.5, [1.05, .58, .23], [4.4, 2.20, .70], [2.85, 1.36, .48], [3.2, 1.75, .80]],
  [2.2, [.62, .26, .075], [3.4, 1.42, .38], [2.45, .80, .21], [2.9, 1.14, .40]],
  [.8, [.34, .105, .022], [2.2, .74, .17], [2.25, .47, .115], [2.7, .74, .26]],
  [-.5, [.22, .058, .012], [.42, .11, .028], [2.05, .32, .115], [2.55, .52, .24]],
  [-1.7, [.13, .034, .009], [0, 0, 0], [1.45, .21, .135], [2.0, .38, .29]],
  [-3.4, [.06, .017, .006], [0, 0, 0], [.42, .062, .064], [.95, .19, .21]],
  [-5.6, [.030, .010, .005], [0, 0, 0], [.07, .014, .018], [.24, .06, .085]],
  [-7.8, [.012, .004, .002], [0, 0, 0], [0, 0, 0], [.03, .009, .014]],
  [-11, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]],
];
export const LUZ_DA_LUA = [.150, .232, .390]; // prata azulado; o sol da tarde vale 5,3 4,3 3,1

const labs = (p) => [p.sol, p.lado, p.fundo].map(t => t.split(' ').map(h => paraLab(revela(h, rubro(p.alt ?? -20)).map(v => v / p.ganho)))), CAM = PINTURA.map(labs);
const cubica = (a, b, c, d, t) => { const m0 = (c - a) / 2, m1 = (d - b) / 2, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c + (t3 - t2) * m1; };
export const acha = (v, x) => { let i = 0; const s = v[1] > v[0] ? 1 : -1; while (i < v.length - 2 && (x - v[i + 1]) * s > 0) i++; return [i, prende((x - v[i]) / (v[i + 1] - v[i]))]; };
const ja = (v, i) => v[Math.min(v.length - 1, Math.max(0, i))], alturas = PINTURA.map(p => p.alt), eixoE = E.map(e => Math.sqrt(e)); // a raiz estica o horizonte, onde mora a cor

// Preenche o ar (sem o clarao) com uma pintura: cam[coluna][camada] em OKLab
function pinta(cam, tab) {
  const l = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], m = [0, 0, 0];
  for (let j = 0; j < TAB.el; j++) {
    const [k, t] = acha(eixoE, Math.sqrt(Math.max(0, elDe(j / (TAB.el - 1))))); for (let c = 0; c < 3; c++) for (let q = 0; q < 3; q++) l[c][q] = cubica(ja(cam[c], k - 1)[q], ja(cam[c], k)[q], ja(cam[c], k + 1)[q], ja(cam[c], k + 2)[q], t);
    for (let i = 0; i < TAB.az; i++) { const x = (1 - Math.cos(Math.PI * i / (TAB.az - 1))) / 2, a = (1 - x) * (1 - x), b = 2 * x * (1 - x), d = x * x; for (let q = 0; q < 3; q++) m[q] = l[0][q] * a + l[1][q] * b + l[2][q] * d; const o = deLab(m), p = (j * TAB.az + i) * 4; tab[p] = o[0]; tab[p + 1] = o[1]; tab[p + 2] = o[2]; tab[p + 3] = 1; }
  }
}
const camEm = alt => { const [k, t] = acha(alturas, alt); return [0, 1, 2].map(c => E.map((_, e) => [0, 1, 2].map(q => cubica(ja(CAM, k - 1)[c][e][q], ja(CAM, k)[c][e][q], ja(CAM, k + 1)[c][e][q], ja(CAM, k + 2)[c][e][q], t)))); };
const luzEm = (alt, n) => { const [k, t] = acha(LUZES.map(l => l[0]), alt); return [0, 1, 2].map(q => Math.max(0, cubica(ja(LUZES, k - 1)[n][q], ja(LUZES, k)[n][q], ja(LUZES, k + 1)[n][q], ja(LUZES, k + 2)[n][q], t))); };

// A cor da luz que enche a sombra (face virada para cima, ceu aberto), por altura do sol. A forma vem do ceu que se ve; a cor e escolhida: com o sol baixo a faixa quente
// do horizonte fica quase toda atras de morro, predio e copa, e quem ilumina a sombra e o azul do alto. E isso que poe azul-violeta ao lado do ouro.
const SOMBRA = [[14, .222, .346, .600], [8.8, .218, .352, .650], [4.5, .218, .360, .700], [2.4, .185, .296, .575], [.8, .150, .230, .445], [-.6, .122, .180, .350], [-1.7, .098, .145, .284], [-3, .080, .134, .262], [-4.5, .064, .134, .268], [-6, .055, .132, .265], [-7.8, .045, .112, .230], [-9.4, .027, .070, .152], [-11.4, .010, .028, .066], [-17, 0, 0, 0]];
const enche = (alt, sh) => { if (alt >= 14) return sh; const [k, t] = acha(SOMBRA.map(f => f[0]), alt); for (let q = 0; q < 3; q++) { const m = mistura(SOMBRA[k][q + 1], SOMBRA[k + 1][q + 1], t) / Math.max(sh[0][q] * .282 + sh[1][q] * .4886, 1e-5); for (const c of sh) c[q] *= m; } return sh; };
// Luz ambiente por direcao, em harmonicos esfericos, somada da propria tabela (mesma conta de atmosfera.js): o que ilumina a areia e o ceu que se ve.
export function harmonicos(tab, alt, fM) {
  const sh = Array.from({ length: 9 }, () => [0, 0, 0]), NE = 24, NA = 48, sm = Math.sin(alt * Math.PI / 180), sc = Math.cos(alt * Math.PI / 180), A = [1, 2 / 3, 2 / 3, 2 / 3, .25, .25, .25, .25, .25];
  for (let j = 0; j < NE; j++) { const y = (j + .5) / NE, el = Math.asin(y) * 180 / Math.PI, v = .12 + .88 * (el / 90) ** .588235, sn = Math.sqrt(1 - y * y), J = Math.round(v * (TAB.el - 1));
    for (let i = 0; i < NA; i++) { const az = 2 * Math.PI * (i + .5) / NA, I = Math.round(Math.acos(Math.cos(az)) / Math.PI * (TAB.az - 1)), k = (J * TAB.az + I) * 4, k2 = k + TAB.az * TAB.el * 4, X = sn * Math.cos(az), Z = sn * Math.sin(az), pm = Math.min(fM(X * sc + y * sm), 1.2), dw = 2 * Math.PI / (NE * NA);
      const b = [.282095, .488603 * y, .488603 * Z, .488603 * X, 1.092548 * X * y, 1.092548 * y * Z, .315392 * (3 * Z * Z - 1), 1.092548 * X * Z, .546274 * (X * X - y * y)];
      for (let q = 0; q < 3; q++) { const l = (tab[k + q] + tab[k2 + q] * pm) * dw; for (let n = 0; n < 9; n++) sh[n][q] += l * b[n] * A[n]; } } }
  return sh;
}
const ceuBaixo = tab => { const s = [0, 0, 0], i0 = 36; for (let j = 8; j < 24; j++) for (let i = i0; i < TAB.az; i++) for (let q = 0; q < 3; q++) s[q] += tab[(j * TAB.az + i) * 4 + q] / (16 * (TAB.az - i0)); return s; }; // so o lado oposto ao sol: o ouro do lado de ca ja entra na nevoa pela fase da poeira

// As alturas que o jogo atravessa. Entre uma e outra a placa de video mistura: apertadas onde a cor corre.
export const ALTURAS = [22, 18, 14.5, 11.5, 9, 7, 5.5, 4.2, 3.2, 2.3, 1.5, .8, .1, -.6, -1.3, -2.1, -3, -4, -5, -6.2, -7.4, -8.6, -9.9, -11.4, -13.5, -17];
export function criaPaleta(atm) {
  const MEIO = TAB.az * TAB.el * 4, T = MEIO * 2, N = ALTURAS.length, tabs = new Float32Array(N * T), chaves = [], base = atm.paraSol(4.5); let ref = null, bRef, rR, rM;
  ALTURAS.forEach((alt, n) => {
    const f = alt > 4.6 ? atm.paraSol(alt) : base, w = rampa(13.5, 9.1, alt), some = rampa(-17, -11, alt), t = tabs.subarray(n * T, n * T + T); // w: quanto a pintura manda; some: o crepusculo que acaba
    if (!ref) { ref = f; rR = f.nev.r.map((v, q) => v / f.sol[q]); rM = f.nev.m.map((v, q) => v / f.sol[q]); }
    if (w <= 0) t.set(f.tab); else {
      pinta(camEm(alt), t); const P = luzEm(alt, 1);
      for (let j = 0; j < TAB.el; j++) { const cai = Math.exp(-Math.max(0, elDe(j / (TAB.el - 1))) / 15);
        for (let i = 0; i < TAB.az; i++) { const k = (j * TAB.az + i) * 4; for (let q = 0; q < 3; q++) { const a = f.tab[k + q], b = f.tab[k + MEIO + q], g = P[q] * cai; t[k + q] = (w >= 1 ? t[k + q] : Math.exp(mistura(Math.log(a + 1e-5), Math.log(t[k + q] + 1e-5), w))) * some; t[k + MEIO + q] = mistura(b, g, w) * some; } t[k + 3] = t[k + MEIO + 3] = 1; } }
    }
    const sol = mistura3(f.sol, luzEm(alt, 2), w), b = ceuBaixo(t); if (!n) bRef = b; // o ar perto do chao tem a cor do ceu baixo, na mesma proporcao da tarde
    chaves.push({ alt, sol, sh: enche(alt, harmonicos(t, alt, atm.fM)), nev: { r: w <= 0 ? f.nev.r : rR.map((v, q) => v * sol[q]), m: w <= 0 ? f.nev.m : rM.map((v, q) => v * sol[q]), a: f.nev.a.map((v, q) => mistura(v, ref.nev.a[q] * b[q] / bRef[q], w)) }, cumulo: mistura3(f.sol, luzEm(alt, 3), w), cirro: mistura3(f.sol, luzEm(alt, 4), w) });
  });
  const lua = new Float32Array(T); pinta(labs(LUAR), lua); for (let k = MEIO; k < T; k += 4) { lua[k] = .0095; lua[k + 1] = .0135; lua[k + 2] = .0195; lua[k + 3] = 1; } // a segunda metade e o clarao de prata em volta da lua
  return { tabs, chaves, g: ref.g, ext: ref.nev.ext, lua: { tab: lua, sh: harmonicos(lua, 32, atm.fM).map(c => c.map(v => v * 1.4)), nev: { r: rR.map((v, q) => v * LUZ_DA_LUA[q]), m: rM.map((v, q) => v * LUZ_DA_LUA[q] * .5), a: ceuBaixo(lua).map((v, q) => v * ref.nev.a[q] / bRef[q]) } } };
}
