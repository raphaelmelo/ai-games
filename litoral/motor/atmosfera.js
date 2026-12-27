// A atmosfera, calculada na CPU: transmitancia, espalhamento multiplo aproximado e a tabela do ceu em volta do sol.
// Modelo de Rayleigh, Mie e ozonio com os coeficientes usuais; o multiplo segue a ideia de S. Hillaire (2020). Distancias em km.
const RT = 6360, RA = 6460, RAY = [5.802e-3, 13.558e-3, 33.1e-3], OZ = [.65e-3, 1.881e-3, .085e-3];
export const TAB = { az: 64, el: 64 }; // azimute a partir do sol x elevacao; em cima o ar limpo, embaixo a poeira
const mistura = (a, b, t) => a + (b - a) * t, prende = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const elDe = v => v < .12 ? (v / .12 - 1) * 2 : ((v - .12) / .88) ** 1.7 * 90; // -2 a 0 graus, depois apertada perto do horizonte
export const elGLSL = 'el<0.?(el*.5+1.)*.12:.12+.88*pow(clamp(el*.0111111,0.,1.),.588235)';

export function criaAtmosfera({ poeira = 2.6, g = .76, chao = [.10, .13, .13] } = {}) {
  const MS = 3.996e-3 * poeira, MA = .44e-3 * poeira;
  const ar = h => [Math.exp(-h / 8), Math.exp(-h / 1.2), Math.max(0, 1 - Math.abs(h - 25) / 15)];
  const topo = (r, mu) => -r * mu + Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + RA * RA));
  const solo = (r, mu) => { const d = r * r * (mu * mu - 1) + RT * RT; return mu < 0 && d >= 0 ? -r * mu - Math.sqrt(d) : -1; };
  // transmitancia do ponto ate o espaco, por altura e angulo
  const TH = 48, TM = 192, T = new Float32Array(TH * TM * 3), hDe = i => (i / (TH - 1)) ** 2 * 100, muDe = j => { const x = j / (TM - 1) * 2 - 1; return Math.sign(x) * x * x; };
  for (let i = 0; i < TH; i++) for (let j = 0; j < TM; j++) {
    const r = RT + hDe(i), mu = muDe(j), k = (i * TM + j) * 3, L = topo(r, mu); if (solo(r, mu) > 0) continue;
    let a = 0, b = 0, c = 0; const n = 64; for (let s = 0; s < n; s++) { const u = (s + .5) / n, t = u * u * L, dt = 2 * u / n * L, [x, y, z] = ar(Math.sqrt(r * r + t * t + 2 * r * mu * t) - RT); a += x * dt; b += y * dt; c += z * dt; }
    for (let q = 0; q < 3; q++) T[k + q] = Math.exp(-(RAY[q] * a + (MS + MA) * b + OZ[q] * c));
  }
  const trans = (h, mu, o) => { const x = prende(Math.sqrt(h / 100)) * (TH - 1), y = (Math.sign(mu) * Math.sqrt(Math.abs(prende(mu, -1, 1))) * .5 + .5) * (TM - 1), i = Math.min(TH - 2, x | 0), j = Math.min(TM - 2, y | 0), f = x - i, w = y - j;
    for (let q = 0; q < 3; q++) o[q] = mistura(mistura(T[(i * TM + j) * 3 + q], T[(i * TM + j + 1) * 3 + q], w), mistura(T[((i + 1) * TM + j) * 3 + q], T[((i + 1) * TM + j + 1) * 3 + q], w), f); return o; };
  // luz que ja rebateu mais de uma vez, igual para todo lado
  const MH = 16, MM = 24, M = new Float32Array(MH * MM * 3), t0 = [0, 0, 0];
  for (let i = 0; i < MH; i++) for (let j = 0; j < MM; j++) {
    const h = (i / (MH - 1)) ** 2 * 60 + .02, r = RT + h, ms = j / (MM - 1) * 1.2 - .2, L = [0, 0, 0], F = [0, 0, 0], nd = 8;
    for (let a = 0; a < nd; a++) for (let b = 0; b < nd; b++) {
      const mu = 1 - 2 * (a + .5) / nd, ph = 2 * Math.PI * (b + .5) / nd, sn = Math.sqrt(1 - mu * mu), g0 = solo(r, mu), D = g0 > 0 ? g0 : topo(r, mu), th = [1, 1, 1], n = 20;
      for (let s = 0; s < n; s++) { const u = (s + .5) / n, t = u * u * D, dt = 2 * u / n * D, rr = Math.sqrt(r * r + t * t + 2 * r * mu * t), hh = rr - RT, [x, y, z] = ar(hh), px = sn * Math.cos(ph) * t, pz = r + mu * t, m2 = (px * Math.sqrt(1 - ms * ms) + pz * ms) / rr; const v = solo(rr, m2) > 0 ? (t0[0] = t0[1] = t0[2] = 0, t0) : trans(hh, m2, t0);
        for (let q = 0; q < 3; q++) { const e = RAY[q] * x + MS * y, k = e + MA * y + OZ[q] * z, st = Math.exp(-k * dt), w = th[q] * (1 - st) / Math.max(k, 1e-9); L[q] += w * e * v[q] / (4 * Math.PI); F[q] += w * e / (4 * Math.PI); th[q] *= st; } }
      if (g0 > 0 && ms > 0) { trans(.01, ms, t0); for (let q = 0; q < 3; q++) L[q] += th[q] * t0[q] * ms * chao[q] / Math.PI; }
    }
    const dw = 4 * Math.PI / (nd * nd); for (let q = 0; q < 3; q++) M[(i * MM + j) * 3 + q] = L[q] * dw / (4 * Math.PI) / (1 - F[q] * dw) ;
  }
  const mult = (h, ms, o) => { const x = prende(Math.sqrt(Math.max(0, h - .02) / 60)) * (MH - 1), y = prende((ms + .2) / 1.2) * (MM - 1), i = Math.min(MH - 2, x | 0), j = Math.min(MM - 2, y | 0), f = x - i, w = y - j;
    for (let q = 0; q < 3; q++) o[q] = mistura(mistura(M[(i * MM + j) * 3 + q], M[(i * MM + j + 1) * 3 + q], w), mistura(M[((i + 1) * MM + j) * 3 + q], M[((i + 1) * MM + j + 1) * 3 + q], w), f); return o; };
  const fR = c => .0596831 * (1 + c * c), fM = c => { const k = 1 + g * g - 2 * g * c; return .1193662 * (1 - g * g) * (1 + c * c) / ((2 + g * g) * k * Math.sqrt(k)); };

  // Tudo o que depende do sol. alt: altura do sol em graus. Devolve luz ja em "irradiancia dividida por pi" para o sol, e radiancia para o ceu.
  function paraSol(alt, forca = 20) {
    const sm = Math.sin(alt * Math.PI / 180), sc = Math.cos(alt * Math.PI / 180), h0 = .12, r0 = RT + h0, tab = new Float32Array(TAB.az * TAB.el * 2 * 4), a = [0, 0, 0], b = [0, 0, 0], sol = trans(h0, sm, [0, 0, 0]).map(v => v * forca / Math.PI);
    for (let j = 0; j < TAB.el; j++) { const el = Math.max(.12, elDe(j / (TAB.el - 1))) * Math.PI / 180, mu = Math.sin(el), sn = Math.cos(el), D = topo(r0, mu);
      for (let i = 0; i < TAB.az; i++) { const az = Math.PI * i / (TAB.az - 1), c = sn * Math.cos(az) * sc + mu * sm, th = [1, 1, 1], L = [0, 0, 0], P = [0, 0, 0], n = 40;
        for (let s = 0; s < n; s++) { const u = (s + .5) / n, t = u * u * D, dt = 2 * u / n * D, rr = Math.sqrt(r0 * r0 + t * t + 2 * r0 * mu * t), hh = rr - RT, [x, y, z] = ar(hh), m2 = (r0 * sm + t * c) / rr; const v = solo(rr, m2) > 0 ? (a[0] = a[1] = a[2] = 0, a) : trans(hh, m2, a); mult(hh, m2, b);
          for (let q = 0; q < 3; q++) { const k = (RAY[q] + 0) * x + (MS + MA) * y + OZ[q] * z, st = Math.exp(-k * dt), w = th[q] * (1 - st) / Math.max(k, 1e-9); L[q] += w * (RAY[q] * x * fR(c) * v[q] + (RAY[q] * x + MS * y) * b[q]); P[q] += w * MS * y * v[q]; th[q] *= st; } }
        const k = (j * TAB.az + i) * 4, k2 = k + TAB.az * TAB.el * 4; for (let q = 0; q < 3; q++) { tab[k + q] = L[q] * forca; tab[k2 + q] = P[q] * forca; } tab[k + 3] = tab[k2 + 3] = 1; } }
    // luz por direcao em harmonicos esfericos (irradiancia sobre pi), so a metade de cima; o chao entra a parte
    const sh = Array.from({ length: 9 }, () => [0, 0, 0]), NE = 24, NA = 48;
    for (let j = 0; j < NE; j++) { const y = (j + .5) / NE, el = Math.asin(y) * 180 / Math.PI, v = el < 0 ? 0 : .12 + .88 * (el / 90) ** .588235, sn = Math.sqrt(1 - y * y);
      for (let i = 0; i < NA; i++) { const az = 2 * Math.PI * (i + .5) / NA, f = Math.acos(Math.cos(az)) / Math.PI * (TAB.az - 1), I = Math.round(f), J = Math.round(v * (TAB.el - 1)), k = (J * TAB.az + I) * 4, k2 = k + TAB.az * TAB.el * 4, X = sn * Math.cos(az), Z = sn * Math.sin(az), pm = Math.min(fM(X * sc + y * sm), 1.2), dw = 2 * Math.PI / (NE * NA); // X aponta para o lado do sol
        const base = [.282095, .488603 * y, .488603 * Z, .488603 * X, 1.092548 * X * y, 1.092548 * y * Z, .315392 * (3 * Z * Z - 1), 1.092548 * X * Z, .546274 * (X * X - y * y)], A = [1, 2 / 3, 2 / 3, 2 / 3, .25, .25, .25, .25, .25];
        for (let q = 0; q < 3; q++) { const l = tab[k + q] + tab[k2 + q] * pm; for (let n = 0; n < 9; n++) sh[n][q] += l * base[n] * dw * A[n]; } } }
    // ar perto do chao: de onde vem a cor da nevoa
    trans(.05, sm, a); mult(.05, sm, b); const nev = { r: [0, 0, 0], m: [0, 0, 0], a: [0, 0, 0], ext: [0, 0, 0] };
    for (let q = 0; q < 3; q++) { const s = RAY[q] + MS, e = s + MA; nev.r[q] = RAY[q] * a[q] * .0596831 * forca / e; nev.m[q] = MS * a[q] * forca / e; nev.a[q] = s * b[q] * forca / e; nev.ext[q] = e / 1000; }
    return { sol, tab, sh, nev, g, alt };
  }
  return { paraSol, fM, trans };
}
