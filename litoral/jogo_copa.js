// jogo_copa.js: o que a asa e a câmera podem tocar além do chão. Junta a copa da mata, o relevo e os prédios numa pergunta só.
// A física pergunta obstaculo(x, y, z, r); aqui a resposta inclui o morro para o velame (7 m acima do piloto, 12 m de ponta a ponta), que sem isso entrava na encosta em curva fechada.
const CEL = 4, SOLIDA = /^(redonda|miuda|guarda|emergente|embauba|amendoeira|manaca)/;     // coqueiro, palmeira e moita balançam e deixam passar

/** Altura do topo das copas numa grade de 4 m, já amaciada. Devolve copa(x, z): 0 onde não há árvore. */
export function gradeDeCopas(ctx) {
  const P = ctx.mata?.plantio, S = ctx.mata?.oficina?.especies, a = ctx.terreno.area; if (!P?.inst || !S?.length) return () => 0;
  const nx = Math.ceil(a.lx / CEL) + 1, nz = Math.ceil(a.lz / CEL) + 1, g = new Float32Array(nx * nz), solida = S.map((e) => SOLIDA.test(e.nome) && e.copa);
  for (let i = 0; i < P.n; i++) {
    const e = P.grupo ? P.grupo[i] : Math.floor(P.inst[i * 4 + 3] / 131072), c = solida[e]; if (!c) continue;
    const x = P.inst[i * 4], z = P.inst[i * 4 + 2], raio = 1.5 + (Math.round(P.inst[i * 4 + 3]) % 64) * .12, s = raio / (c[1] || raio), topo = P.inst[i * 4 + 1] + (c[0] + c[2] * .72) * (s * .65 + .35), q = raio * .82 + CEL * .35;
    for (let j = Math.max(0, Math.ceil((z - q - a.z0) / CEL)); j <= Math.min(nz - 1, Math.floor((z + q - a.z0) / CEL)); j++) for (let k = Math.max(0, Math.ceil((x - q - a.x0) / CEL)); k <= Math.min(nx - 1, Math.floor((x + q - a.x0) / CEL)); k++) if (g[j * nx + k] < topo) g[j * nx + k] = topo;
  }
  return (x, z) => {
    const X = (x - a.x0) / CEL, Z = (z - a.z0) / CEL; if (X < 0 || Z < 0 || X >= nx - 1 || Z >= nz - 1) return 0; const i = X | 0, j = Z | 0, u = X - i, w = Z - j, k = j * nx + i;
    const A = g[k], B = g[k + 1], C = g[k + nx], D = g[k + nx + 1]; if (!A && !B && !C && !D) return 0;
    const h = ctx.terreno.altura(x, z); return ((A || h) * (1 - u) + (B || h) * u) * (1 - w) + ((C || h) * (1 - u) + (D || h) * u) * w;           // na borda da mata a copa desce até o chão
  };
}

/** obstaculo(x, y, z, r) para o voo: prédio primeiro; depois a copa, para todo mundo; e o morro nu, só para o velame (o corpo tem conta própria em voo.js). */
export function obstaculos(ctx, copa) {
  const predio = ctx.cidade?.obstaculo ?? null, alt = ctx.terreno.altura, CENTRO = 1.9, o = { nx: 0, ny: 1, nz: 0, fundo: 0, prof: 0, tipo: 'morro' }, CORPO = .85;
  return (x, y, z, r) => {
    const p = predio?.(x, y, z, r); if (p) { p.prof = p.fundo; p.tipo ??= 'predio'; return p; }
    const chao = alt(x, z); if (y - r > chao + 34) return null; const mato = copa(x, z), topo = r === CORPO ? (mato > chao + 2.2 ? mato : -9) : Math.max(chao, mato), afunda = topo - (y - r * .5); if (afunda <= 0) return null;
    // Ponta raspando empurra de leve e não custa velocidade; o meio do velame só conta quando entrou de verdade, porque ali a resposta do voo é uma pancada.
    if (r === CENTRO && afunda < 1.6) return null;
    const e = 3, dx = (alt(x - e, z) - alt(x + e, z)) / (2 * e), dz = (alt(x, z - e) - alt(x, z + e)) / (2 * e), m = Math.sqrt(dx * dx + 1 + dz * dz); o.nx = dx / m; o.ny = 1 / m; o.nz = dz / m; o.fundo = o.prof = afunda / m; o.tipo = topo > chao + 1 ? 'copa' : 'morro'; return o;
  };
}
