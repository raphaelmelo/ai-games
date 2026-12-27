// O casario: centenas de casas a partir de poucos moldes. Perto, o molde rico instanciado; longe, a versao magra em geometria parada.
// Os dados de cada casa (lugar, giro, tamanho, cores, sorteio) moram numa textura que os dois lados leem.
import { sorteio, CASARIO } from './cenario_plano.js';
import { criaObra, tinta } from './cenario_predios.js';
import { moldes } from './cenario_modelos.js';
import { criaLotes, saidaDeLote } from './cenario_lotes.js';

const PAREDE = { // tinta de praia, desbotada de sol
  casa: [0xf2ebdc, 0xf4efe6, 0xe8d5b0, 0xe9bf8e, 0xd9e0d6, 0xe7a886, 0xf0d797, 0xbfd2d6, 0xefe2c8, 0xdcb79a, 0xf3f0ea, 0xc7d3bd, 0xe5c9a8, 0xd98f73], sobrado: [0xf6f2ea, 0xf4efe4, 0xf1e6d0, 0xf5f1ea, 0xe9d6b8, 0xdfe3df, 0xeccfae, 0xe6b596],
  pousada: [0xf3ead8, 0xf0c987, 0xe99b76, 0xf4efe6, 0x9fc4c8, 0xe8b45c, 0xd7ddc8], comercio: [0xf1ece2, 0xdfd6c6, 0xe8c79a, 0xcfd6d4], peninsula: [0xf2ecdf, 0xe9dcc4, 0xf5f1e8, 0xdccdb4, 0xe6c9a4],
  loja: [0xf2efe8, 0xe9e6de, 0xdcd8ce, 0xf4f1ea], restaurante: [0xf3e9d6, 0xe9b98a, 0xf0c987, 0xf4efe6] };
const FOLHA = [0x2f6fa8, 0x3c84b8, 0x2f6fa8, 0x1f5c7c, 0x3e8f86, 0x4d7f58, 0x8a5a3a, 0x6e4630, 0xe9e4d8, 0xc9562f, 0xd99a2b], SEGUNDA = [0xe9b45a, 0xd8764f, 0x4f93a8, 0xeadfc8, 0x7fa58a, 0xc65f4a, 0xf0e8d8, 0x8fb7c4, 0xd9a07a, 0x35667c], BARRO = [0xa9583a, 0xb4643f, 0x9a4f36, 0x8a4a38, 0xbd7148, 0x7f4b3b, 0xa86545, 0xc07a4e];
const junta = c => c[0] * 65536 + c[1] * 256 + c[2];

export const casarioGLSL = `
  uniform sampler2D uCasa; uniform vec2 uPerto; // raio em que o molde rico assume, largura da troca
  vec4 dadosCasa(float id, int k){ int i=int(id+.5); return texelFetch(uCasa,ivec2((i&127)*4+k,i>>7),0); }
  vec3 abreCor(float v){ float r=floor(v/65536.), g=floor((v-r*65536.)/256.), b=v-r*65536.-g*256.; vec3 c=vec3(r,g,b)/255.; return c*c; }`;

export async function criaCasario(ctx, { P, M, obras, setor, material, sopra }) {
  const { K, luz } = ctx, leve = luz.nivel < 2, todas = P.filter(p => CASARIO.has(p.classe)), Tm = moldes(M), uni = { uCasa: { value: null }, uPerto: { value: new K.Vector2(leve ? 70 : 190, .14) } }; if (!todas.length) return { malhas: [], atualiza() {}, numeros: {}, uni };
  // ---- escolhe o molde pelo formato do lote e pinta
  const N = todas.length, LN = Math.ceil(N / 128), tex = new Float32Array(512 * LN * 4), inst = new Float32Array(N * 4), grupo = new Uint8Array(N), tons = [];
  todas.forEach((p, i) => { const r = sorteio(p.sem + 3), ops = Tm.map((t, k) => [t, k]).filter(([t]) => t.tipo === p.classe), nota = ([t]) => Math.abs(Math.log(p.W / t.W)) + Math.abs(Math.log(p.D / t.D)) + r() * .55, [t, k] = ops.map(o => [o, nota(o)]).sort((a, b) => a[1] - b[1])[0][0], dado = l => l[r() * l.length | 0], sx = p.W / t.W * (r() < .5 ? -1 : 1), sz = p.D / t.D, sy = Math.min(1.12, Math.max(.9, p.alt / t.alt)); p.molde = k; p.casa = i;
    const azul = t.nome === 'janela azul' || r() < .4, c = { 1: tinta(dado(PAREDE[p.classe]), .9 + r() * .1), 2: tinta(dado(BARRO), .8 + r() * .4), 3: tinta(azul ? FOLHA[r() * 4 | 0] : dado(FOLHA)), 4: tinta(dado(SEGUNDA)) }, y = p.y + .15, o = ((i & 127) * 4 + (i >> 7) * 512) * 4; tons.push(c); p.cores = c;
    // coluna x do molde aponta para -A, coluna z para B: assim o giro nao espelha; sx negativo espelha de proposito
    tex.set([p.x, y, p.z, p.sorte ?? 1 + (p.i * 53) % 254, -p.A[0] * sx, -p.A[1] * sx, p.B[0] * sz, p.B[1] * sz, sy, junta(c[1]), junta(c[2]), junta(c[3]), junta(c[4]), p.alt, 0, 0], o); inst.set([p.x, y, p.z, i], i * 4); grupo[i] = k; p.escala = [sx, sy, sz]; p.base = y;
    M.blocos.push({ x: p.x, z: p.z, A: p.A, B: p.B, ha: p.W / 2, hb: p.D / 2, y0: p.y0 - 1, y1: y + t.alt * sy * .92 }); });
  uni.uCasa.value = new K.DataTexture(tex, 512, LN, K.RGBAFormat, K.FloatType); uni.uCasa.value.needsUpdate = true;
  // ---- moldes: rico para perto, magro para longe
  const usa = new Set(grupo), magros = [], saidas = []; let triPerto = 0; const malhas = [], raiz = { x: 0, z: 0, A: [-1, 0], B: [0, 1] };
  const ergue = (t, k, rico) => { const O = criaObra(); O.molde = true; M.detalhe(rico); t.faz(O, M.canteiro(O, raiz), sorteio(k * 97 + 11)); M.detalhe(!leve); return O.fecha(); };
  for (let k = 0; k < Tm.length; k++) { if (!usa.has(k)) { magros.push(null); saidas.push(null); continue; } const g = ergue(Tm[k], k, !leve), b = new K.BufferGeometry(); magros.push(ergue(Tm[k], k, false)); b.setAttribute('position', new K.BufferAttribute(g.pos, 3)); b.setAttribute('normal', new K.BufferAttribute(g.nor, 4, true)); b.setAttribute('cor', new K.BufferAttribute(g.cor, 4, true)); b.setAttribute('aU', new K.BufferAttribute(g.aU, 4)); b.setAttribute('aV', new K.BufferAttribute(g.aV, 4)); b.setAttribute('uv', new K.BufferAttribute(new Uint8Array(g.n * 2), 2)); b.setIndex(new K.BufferAttribute(g.ix, 1)); const s = saidaDeLote(K, b, material.perto(uni), 48); s.meio = Tm[k].alt * .5; s.malha.name = 'casa ' + Tm[k].nome; saidas.push(s); malhas.push(s.malha); triPerto = Math.max(triPerto, g.tri); Tm[k].tri = [g.tri, magros[k].tri]; await sopra(); }
  // ---- versao magra gravada no setor, com o numero da casa em cada vertice
  for (const p of todas) { const g = magros[p.molde], O = obras[setor(p)], [sx, sy, sz] = p.escala, c = tons[p.casa], X = -p.A[0] * sx, Z = -p.A[1] * sx, U = p.B[0] * sz, W = p.B[1] * sz, vira = sx < 0, sg = Math.sign(sx), base = []; O.id = p.casa;
    for (let i = 0; i < g.n; i++) { const a = i * 3, b = i * 4, x = g.pos[a], y = g.pos[a + 1], z = g.pos[a + 2], nx = g.nor[b] / 127, ny = g.nor[b + 1] / 127, nz = g.nor[b + 2] / 127, q = g.aV[b + 2], t = c[q], f = [0, 1, 2].map(j => (t ? g.cor[b + j] * t[j] / 255 : g.cor[b + j]) | 0); O.mat = g.aV[b]; O.est = g.aV[b + 1]; O.prof = g.aV[b + 3] / 50; O.sem = p.sorte ?? 1 + (p.i * 53) % 254; O.cor = f; O.ao = g.cor[b + 3]; O.L = g.aU[b + 2]; O.H = g.aU[b + 3]; base.push(O.v([p.x + X * x + U * z, p.base + sy * y, p.z + Z * x + W * z], [-p.A[0] * nx * sg + p.B[0] * nz, ny, -p.A[1] * nx * sg + p.B[1] * nz], g.aU[b], g.aU[b + 1])); }
    for (let i = 0; i < g.ix.length; i += 3) vira ? O.t(base[g.ix[i]], base[g.ix[i + 2]], base[g.ix[i + 1]]) : O.t(base[g.ix[i]], base[g.ix[i + 1]], base[g.ix[i + 2]]); O.id = -1; await sopra(); }
  const lotes = criaLotes(K, { inst, grupo, grupos: Tm.length, lado: 60, sobe: 12, desce: 10 }), numeros = { casas: N, moldes: usa.size, tri: Object.fromEntries(Tm.filter(t => t.tri).map(t => [t.nome, t.tri])), perto: 0, triPerto: 0 }, ult = new Float64Array(7).fill(1e9), dir = new K.Vector3();
  return { malhas, numeros, uni, todas, Tm, atualiza(cam) { const p = cam.position; cam.getWorldDirection(dir); if ((p.x - ult[0]) ** 2 + (p.y - ult[1]) ** 2 + (p.z - ult[2]) ** 2 < 4 && dir.x * ult[3] + dir.y * ult[4] + dir.z * ult[5] > .9998 && ult[6] === cam.fov) return; ult[0] = p.x; ult[1] = p.y; ult[2] = p.z; ult[3] = dir.x; ult[4] = dir.y; ult[5] = dir.z; ult[6] = cam.fov; const s = lotes.olha(cam, 14); lotes.peneira(cam, s, 0, uni.uPerto.value.x + 3, saidas, 16); let n = 0, t = 0; for (const o of saidas) if (o) { o.fecha(); n += o.n; t += o.n * o.tri; } numeros.perto = n; numeros.triPerto = t; } };
}
