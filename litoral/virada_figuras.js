// As figuras dos drones, desenhadas aqui traço por traço (nenhuma fonte do sistema). Conta pura: sem three, sem DOM, sem sorteio.
// Cada figura e uma lista de N pontos [x, y, profundidade, cor] em metros, com o centro em 0,0. x cresce para a direita de quem olha e a profundidade cresce para longe.
// O espaçamento perfeito vem daqui: o traço vira contornos paralelos, um dentro do outro, e cada contorno e repartido em passos iguais. O passo ao longo da linha e o mesmo entre uma linha e outra.
const G = Math.PI / 180;

// ---- traços: linha de centro de cada algarismo, altura 1, y para cima
const linha = (...p) => p, arco = (cx, cy, rx, ry, a, b, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * G; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
const bezier = (p, q, r, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * p[0] + 2 * u * t * q[0] + t * t * r[0], u * u * p[1] + 2 * u * t * q[1] + t * t * r[1]]; });
const ALGARISMO = {
  0: [[...arco(0, 0, .245, .40, 90, -270, 60)]],
  1: [linha([-.175, .235], [.03, .40], [.03, -.40]), linha([-.19, -.40], [.25, -.40])],
  2: [[...arco(-.005, .165, .245, .235, 168, -32, 30), ...bezier([.203, .04], [.10, -.12], [-.245, -.40]).slice(1), [.27, -.40]]],
  3: [[...arco(-.02, .205, .225, .195, 148, -90, 26), ...arco(-.02, -.195, .255, .205, 90, -150, 30).slice(1)]],
  4: [linha([.10, -.40], [.10, .40], [-.285, -.155], [.285, -.155])],
  5: [[[.235, .40], [-.19, .40], [-.222, .035], ...arco(-.02, -.14, .262, .262, 138, -142, 34)]],
  7: [[[-.255, .40], [.265, .40], ...bezier([.265, .40], [.02, .06], [-.075, -.40]).slice(1)]],
};

// ---- contornos de um campo de distância (quadrados que marcham), costurados em laços fechados
function campo(f, x0, y0, x1, y1, c) { const nx = Math.ceil((x1 - x0) / c) + 1, ny = Math.ceil((y1 - y0) / c) + 1, v = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = f(x0 + i * c, y0 + j * c); return { v, nx, ny, x0, y0, c }; }
function lacos({ v, nx, ny, x0, y0, c }, L) {
  const liga = new Map(), pt = new Map(), H = (i, j) => { const k = 2 * (j * nx + i); if (!pt.has(k)) { const a = v[j * nx + i], b = v[j * nx + i + 1]; pt.set(k, [x0 + (i + (L - a) / (b - a)) * c, y0 + j * c]); } return k; }, V = (i, j) => { const k = 2 * (j * nx + i) + 1; if (!pt.has(k)) { const a = v[j * nx + i], b = v[(j + 1) * nx + i]; pt.set(k, [x0 + i * c, y0 + (j + (L - a) / (b - a)) * c]); } return k; };
  const une = (a, b) => { (liga.get(a) ?? liga.set(a, []).get(a)).push(b); (liga.get(b) ?? liga.set(b, []).get(b)).push(a); };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = v[j * nx + i] < L, b = v[j * nx + i + 1] < L, d = v[(j + 1) * nx + i] < L, e = v[(j + 1) * nx + i + 1] < L; if (a === b && b === d && d === e) continue;
    const p = []; if (a !== b) p.push(H(i, j)); if (b !== e) p.push(V(i + 1, j)); if (d !== e) p.push(H(i, j + 1)); if (a !== d) p.push(V(i, j)); if (p.length === 2) une(p[0], p[1]); else if (a) { une(p[0], p[1]); une(p[2], p[3]); } else { une(p[0], p[3]); une(p[1], p[2]); }
  }
  const saida = []; while (liga.size) { const ini = liga.keys().next().value, l = [pt.get(ini)]; let de = ini, ir = liga.get(ini)[0]; liga.delete(ini); while (ir !== undefined && ir !== ini) { l.push(pt.get(ir)); const vz = liga.get(ir); if (!vz) break; liga.delete(ir); const pr = vz[0] === de ? vz[1] : vz[0]; de = ir; ir = pr; } if (l.length > 6) saida.push(l); }
  return saida;
}
const volta = l => { let s = 0; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s; };
// n pontos em passos iguais num laço fechado, a começar do ponto mais alto; fase anda meio passo na segunda camada
function reparte(l, n, fase) {
  let k = 0; for (let i = 1; i < l.length; i++) if (l[i][1] - l[i][0] * .01 > l[k][1] - l[k][0] * .01) k = i; const p = [...l.slice(k), ...l.slice(0, k + 1)], L = volta(l), o = []; let i = 0, s = 0, d = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
  for (let q = 0; q < n; q++) { const a = (q + fase) / n * L; while (s + d < a && i < p.length - 2) { s += d; i++; d = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); } const t = d > 0 ? Math.min(1, (a - s) / d) : 0; o.push([p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t]); }
  return o;
}
function divide(laços, n, fase) { // reparte n pontos entre os laços, na proporção do comprimento, sem sobrar nem faltar
  const c = laços.map(volta), T = c.reduce((a, b) => a + b, 0), q = c.map(v => Math.max(3, Math.floor(v / T * n))); let falta = n - q.reduce((a, b) => a + b, 0); const ordem = c.map((v, i) => [v / T * n - Math.floor(v / T * n), i]).sort((a, b) => b[0] - a[0]); for (let i = 0; falta > 0; i++, falta--) q[ordem[i % ordem.length][1]]++; for (let i = 0; falta < 0; i++) { const k = ordem[ordem.length - 1 - i % ordem.length][1]; if (q[k] > 3) { q[k]--; falta++; } }
  return laços.flatMap((l, i) => reparte(l, q[i], fase));
}

// Um letreiro: traços de um ou mais algarismos. filas: linhas de drones de cada lado do centro do traço. O passo sai da conta para gastar exatamente n pontos.
function letreiro(txt, H, n, filas, vao = .77) {
  const seg = [], dx = [...txt].map((_, i) => (i - (txt.length - 1) / 2) * vao * H); let total = 0; const lim = [1e9, 1e9, -1e9, -1e9];
  [...txt].forEach((ch, q) => { let andou = 0; const comp = ALGARISMO[ch].reduce((s, t) => s + t.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - t[i][0], p[1] - t[i][1]), 0), 0); for (const t of ALGARISMO[ch]) for (let i = 0; i < t.length - 1; i++) { const a = [t[i][0] * H + dx[q], t[i][1] * H], b = [t[i + 1][0] * H + dx[q], t[i + 1][1] * H], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue; seg.push([...a, b[0] - a[0], b[1] - a[1], L * L, q + andou / (comp * H), L / (comp * H)]); andou += L; total += L; for (const p of [a, b]) { lim[0] = Math.min(lim[0], p[0]); lim[1] = Math.min(lim[1], p[1]); lim[2] = Math.max(lim[2], p[0]); lim[3] = Math.max(lim[3], p[1]); } } });
  let param = 0; const dist = (x, y) => { let m = 1e9; for (const s of seg) { const t = Math.min(1, Math.max(0, ((x - s[0]) * s[2] + (y - s[1]) * s[3]) / s[4])), X = x - s[0] - s[2] * t, Y = y - s[1] - s[3] * t, d = X * X + Y * Y; if (d < m) { m = d; param = s[5] + s[6] * t; } } return Math.sqrt(m); };
  const m = H * .24, C = campo(dist, lim[0] - m, lim[1] - m, lim[2] + m, lim[3] + m, H / 130), todos = s => Array.from({ length: filas }, (_, j) => lacos(C, (j + .5) * s)).flat();
  let a = .3 * total * 2 * filas / n, b = 1.8 * total * 2 * filas / n; for (let i = 0; i < 16; i++) { const s = (a + b) / 2; if (todos(s).reduce((q, l) => q + volta(l), 0) > n * s) a = s; else b = s; } const s = (a + b) / 2;
  return { passo: s, laços: todos(s), miolo: q => dist(q[0][0], q[0][1]) < s, cor: (x, y) => { dist(x, y); return Math.min(.999, param / txt.length); } };
}
// Duas camadas de profundidade, a de trás com meio passo de diferença: de frente o traço enche, de lado o algarismo tem corpo
function algarismo(txt, H, N, filas, fundo) { const n = N >> 1, l = letreiro(txt, H, n, filas); return [0, 1].flatMap(c => divide(l.laços, c ? N - n : n, c ? .5 : 0).map(p => [p[0], p[1], (c ? .5 : -.5) * fundo, l.cor(p[0], p[1])])); }

// Uma camada só de pontos, com relevo: a fiada de fora fica na frente e a de dentro atrás. Para o letreiro comprido, que se vê de lado nas pontas
function relevo(txt, H, N, filas, fundo) {
  const l = letreiro(txt, H, N, filas); if (filas === 1) return divide(l.laços, N, 0).map(p => [p[0], p[1], 0, l.cor(p[0], p[1])]); // bando pequeno: traço fino e cheio, em vez de largo e ralo
  const fora = l.laços.filter(q => !l.miolo(q)), dentro = l.laços.filter(l.miolo), c = q => q.reduce((a, v) => a + volta(v), 0), n = Math.round(N * c(fora) / (c(fora) + c(dentro)));
  return [[fora, n, -.5], [dentro, N - n, .5]].flatMap(([q, m, z]) => divide(q, m, 0).map(p => [p[0], p[1], z * fundo, l.cor(p[0], p[1])]));
}

// ---- figuras soltas
// Contornos de um polígono fechado, um dentro do outro até o miolo, gastando exatamente n pontos em cada uma das duas camadas
function recheia(poli, N, c, menor, maior) {
  const m = poli.length, dist = (x, y) => { let q = 1e9, d = false; for (let i = 0, j = m - 1; i < m; j = i++) { const [ax, ay] = poli[j], [bx, by] = poli[i], ux = bx - ax, uy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))); q = Math.min(q, (x - ax - ux * t) ** 2 + (y - ay - uy * t) ** 2); if (ay > y !== by > y && x < ux * (y - ay) / uy + ax) d = !d; } return d ? -Math.sqrt(q) : Math.sqrt(q); };
  const X = poli.map(p => p[0]), Y = poli.map(p => p[1]), C = campo(dist, Math.min(...X) - 2 * c, Math.min(...Y) - 2 * c, Math.max(...X) + 2 * c, Math.max(...Y) + 2 * c, c), n = N >> 1, todos = s => { const o = []; for (let j = 0; j < 14; j++) { const l = lacos(C, -j * s - .01); if (!l.length) break; o.push(...l); } return o; };
  let a = menor, b = maior; for (let i = 0; i < 14; i++) { const s = (a + b) / 2; if (todos(s).reduce((q, l) => q + volta(l), 0) > n * s) a = s; else b = s; } const L = todos((a + b) / 2);
  return { dist, camadas: [divide(L, n, 0), divide(L, N - n, .5)] };
}
function coracao(H, N) { // inflado como balão: a borda no meio, a barriga para os dois lados
  const poli = Array.from({ length: 180 }, (_, i) => { const t = i / 180 * 2 * Math.PI, s = Math.sin(t); return [16 * s * s * s / 29 * H, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.4) / 29 * H]; }), r = recheia(poli, N, H / 120, H * .02, H * .2);
  return r.camadas.flatMap((l, c) => l.map(p => { const d = Math.min(1, -r.dist(p[0], p[1]) / (H * .27)), z = Math.sqrt(Math.max(0, 1 - (1 - d) * (1 - d))) * H * .15 + 1; return [p[0], p[1], c ? z : -z, Math.min(.999, Math.max(0, d))]; }));
}
function esfera(R, N) { return Array.from({ length: N }, (_, i) => { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [R * r * Math.cos(a), R * y, R * r * Math.sin(a), (y + 1) / 2 * .999]; }); }
function tapete(N, passo) { const c = Math.ceil(Math.sqrt(N * 1.6)); return Array.from({ length: N }, (_, i) => [(i % c - (c - 1) / 2) * passo, 0, ((i / c | 0) - N / c / 2) * passo, (i % c) / c]); }
// O parapente: asa em arco com as células pintadas, linhas que descem em leque e o piloto de braços para o alto. O inteiro da cor é a região: 0 e 1 gomos da asa, 2 linha, 3 piloto.
function parapente(N) {
  const E = 66, F = 30, semi = 64 * G, sup = (a, t) => { const x = E * Math.sin(a) / Math.sin(semi), y = F * (Math.cos(a) - Math.cos(semi)) / (1 - Math.cos(semi)) + 22; return [x + t * Math.sin(a) * .8, y + t * Math.cos(a)]; }, grosso = s => 2.2 + 6.6 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.4)), .75);
  const nl = 11, linhas = Math.round(N * .24), corpo = Math.round(N * .10), M = 90, poli = [...Array.from({ length: M + 1 }, (_, i) => { const s = i / M * 2 - 1; return sup(s * semi, grosso(s)); }), ...Array.from({ length: M + 1 }, (_, i) => { const s = 1 - i / M * 2; return sup(s * semi, -grosso(s) * .85); })], r = recheia(poli, N - linhas - corpo, .8, 1.2, 9), o = [];
  r.camadas.forEach((l, c) => l.forEach(([x, y]) => { const a = Math.asin(Math.max(-1, Math.min(1, x / E * Math.sin(semi)))), s = Math.max(-1, Math.min(1, a / semi)), g = Math.min(12, Math.floor((s + 1) * 6.5)), q = sup(a, 0), alto = (y - q[1]) / grosso(s); o.push([x, y, (c ? 9 : -9) * (1 - .5 * s * s) - alto * 5, g % 2 + Math.min(.98, Math.abs(s))]); }));
  const anda = (p, n, z, cor) => { const c = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), T = c.reduce((a, b) => a + b, 0); for (let k = 0; k < n; k++) { let a = (k + .5) / n * T, i = 0; while (i < c.length - 1 && a > c[i]) a -= c[i++]; const t = a / c[i]; o.push([p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t, z, cor]); } };
  // linhas: o mesmo passo em todas, por isso as compridas levam mais drones
  const L = Array.from({ length: nl }, (_, l) => { const s = (l / (nl - 1) * 2 - 1) * .86, p = sup(s * semi, -grosso(s) * .85 - 3), f = [s * 9, -30]; return [p, f, Math.hypot(p[0] - f[0], p[1] - f[1])]; }), T = L.reduce((a, l) => a + l[2], 0); let falta = linhas; L.forEach((l, i) => { const n = i === nl - 1 ? falta : Math.round(linhas * l[2] / T); falta -= n; anda([l[0], l[1]], n, i % 2 ? 2 : -2, 2.2); });
  const P = [[Array.from({ length: 25 }, (_, i) => [4 * Math.cos(i * 15 * G), -33 + 4 * Math.sin(i * 15 * G)]), 3.9], [[[-9, -30], [-6.2, -38], [-4.6, -48], [-7, -58], [-5.6, -66]], 3.3], [[[9, -30], [6.2, -38], [4.6, -48], [7, -58], [5.6, -66]], 3.3], [[[-3.4, -39.5], [3.4, -39.5]], 3.5], [[[-3, -44.5], [3, -44.5]], 3.5]], c = P.map(([p]) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0)), S = c.reduce((a, b) => a + b, 0); falta = corpo; P.forEach(([p, cor], i) => { const n = i === P.length - 1 ? falta : Math.round(corpo * c[i] / S); falta -= n; anda(p, n, 0, cor); });
  return o;
}

// Quem vai para onde: trocas aos pares até ninguém ganhar por trocar. O caminho mais curto no total é o que não cruza, e o bando parece cardume em vez de formigueiro.
function casa(de, para, semente) {
  const n = de.length, p = para.slice(); let s = semente; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, d = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 * .3;
  const ord = (a, q) => a.map((v, i) => [v[0] * q[0] + v[1] * q[1], i]).sort((x, y) => x[0] - y[0]).map(v => v[1]), q = [.83, .56], A = ord(de, q), B = ord(p, q), o = new Array(n); A.forEach((a, i) => { o[a] = p[B[i]]; });
  for (let k = 0; k < n * 170; k++) { const i = r() * n | 0, j = r() * n | 0; if (d(de[i], o[j]) + d(de[j], o[i]) < d(de[i], o[i]) + d(de[j], o[j])) { const t = o[i]; o[i] = o[j]; o[j] = t; } }
  return o;
}

export const ORDEM = ['tapete', 'bola', '5', '4', '3', '2', '1', 'estouro', '2027', 'parapente', 'coracao', '2027b', 'parapenteb', 'tapeteb'];
export function criaFiguras(N = 700) {
  const q = N < 500 ? 2 : 3, f = { tapete: tapete(N, 1.7), bola: esfera(43, N), 5: algarismo('5', 96, N, q, 9), 4: algarismo('4', 96, N, q, 9), 3: algarismo('3', 96, N, q, 9), 2: algarismo('2', 96, N, q, 9), 1: algarismo('1', 96, N, q + 1, 9), estouro: esfera(92, N), 2027: relevo('2027', 92, N, q - 1, 7), parapente: parapente(N), coracao: coracao(96, N) };
  f['2027b'] = f[2027]; f.parapenteb = f.parapente; f.tapeteb = f.tapete; const saida = {}; let antes = null; ORDEM.forEach((k, i) => { saida[k] = antes ? casa(antes, f[k], 97 + i * 31) : f[k]; antes = saida[k]; });
  return saida;
}
