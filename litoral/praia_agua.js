// A superficie do mar em JS, pela mesma conta dos shaders (motor/ondas.js e a vaga de motor/mar.js): barco e prancha boiam na agua que se ve.
// So a altura e a inclinacao. Duas dezenas de barcos por quadro custam uns centesimos de milissegundo.
import * as MAR from './motor/mar.js';
import { ondasGLSL } from './motor/ondas.js';

const VAGAS = (MAR.VAGAS ?? [[.0785, .0118, .26, 0], [.112, -.034, .17, 1.9], [.0498, .021, .26, 4.1], [.158, .061, .10, 2.6]]).map(v => [...v, Math.sqrt(9.81 * Math.hypot(v[0], v[1]))]);
const u32 = x => x >>> 0, sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function dado1(x, y) { const a = Math.imul(x | 0, 1597334677), b = Math.imul(y | 0, 3812015801 | 0); let h = Math.imul(a ^ b, 1597334677); h ^= h >>> 15; h = Math.imul(h, 2246822519 | 0); h ^= h >>> 13; return (u32(h) >>> 8) * 5.9604645e-8; }
export function vale(x, y) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10); return (dado1(i, j) * (1 - f) + dado1(i + 1, j) * f) * (1 - g) + (dado1(i, j + 1) * (1 - f) + dado1(i + 1, j + 1) * f) * g; }
export const ondaFase = (x, z, D, t) => 6.25 * Math.log(1 + .01 * Math.max(D, 0)) + t / 8.2 + (vale(x / 240, z / 240) - .5) * 2.1 + (vale(x / 71 + 7, z / 71 + 7) - .5) * .75 + (vale(x / 19 + 3, z / 19 + 3) - .5) * .16;
export const ondaForca = (x, z, i) => Math.min(1, Math.max(0, sm(.36, .70, vale(x / 140 + i * 17.13, z / 140 + i * 9.71) * .58 + vale(x / 49 + i * 5.7, z / 49 + i * 3.1) * .42) * 1.05 + dado1(i, 77) * .30 - .17));
// altura da onda de praia (a mesma `onda().h`)
export function ondaAlt(x, z, D, t) {
  if (D < -1 || D > 330) return 0; const fz = ondaFase(x, z, D, t), i = Math.floor(fz), q = fz - i, f = ondaForca(x, z, i), Db = (8 + 92 * f * f) * (.70 + .60 * vale(x / 38 + i * 5.3, z / 38 + i * 5.3)), idade = Db - D, quebrou = sm(-2, 6, idade), em_pe = sm(-70, -2, idade), qc = .36 - .24 * em_pe;
  const H = (.18 + 1.02 * Math.exp(-(((D - 50) / 58) ** 2))) * (.26 + f) * sm(-1, 16, D) * (1 - sm(190, 330, D)) * (1 - .48 * sm(0, 60, idade) * quebrou), a = q / qc, b = (q - qc) / (1 - qc), P = q < qc ? a * a * (3 - 2 * a) : Math.pow(1 - b, 2.3); return H * (P - .28);
}
export function vagaAlt(x, z, D, t) { let s = 0; for (const v of VAGAS) s += v[2] * Math.sin(v[0] * x + v[1] * z - v[4] * t + v[3]); return s * sm(20, 210, D); }

export function criaAgua(terreno, orla) {
  // D: metros ate a terra mais perto; Ds: metros ate a areia da praia (as ondas so nascem dela)
  const alt = (x, z, t, D = -terreno.margem(x, z), Ds = null) => { const pr = Ds === null ? 1 - sm(25, 95, Math.max(0, orla.perto(x, z)[1] * -1 - D)) : 1 - sm(25, 95, Ds - D); return (pr > 0 ? ondaAlt(x, z, Ds ?? D, t) * pr : 0) + vagaAlt(x, z, D, t); };
  // poe em v: y e a inclinacao (dy/dx, dy/dz) medida no tamanho do barco
  return { alt, boia(v, x, z, t, m = 2) { const D = -terreno.margem(x, z), h = alt(x, z, t, D), a = alt(x + m, z, t, D), b = alt(x - m, z, t, D), c = alt(x, z + m, t, D), d = alt(x, z - m, t, D); v.y = (h * 2 + a + b + c + d) / 6; v.gx = (a - b) / (2 * m); v.gz = (c - d) / (2 * m); return v; } };
}

// A mesma agua para os shaders daqui (esteira, golfinho, sombra na agua)
const temOnda = /Onda\s+onda\(vec2 p, float D, bool pinta\)/.test(ondasGLSL);
export const aguaGLSL = `
  ${MAR.vagaGLSL ?? 'vec3 vaga(vec2 p, float D, float pel){ return vec3(0.); }'}
  float alturaMar(vec2 p){ vec2 c=costaAt(p); float D=-c.x, pr=smoothstep(95.,25.,c.y-D); return ${temOnda ? 'onda(p,c.y,false).h*pr' : '0.'}+vaga(p,D,1.).z; }
`;
