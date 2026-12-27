// filma.mjs: a câmera de cinema do jogo. Anda o voo de verdade com passo fixo de 1/24 s, põe a lente onde o roteiro manda e grava cada quadro.
// Nada é gravação de tela: aqui não há placa de vídeo, então cada quadro leva o tempo que precisar e o filme sai sem um engasgo.
//
//   node ferramentas/filma.mjs roteiros/cartaz.mjs --pasta publico_cartaz --saida /tmp/filme [--planos heroi,rasante] [--formatos deitado,em_pe]
//        [--quadros 0,12,24 | --quadros 8x]      só estes quadros, ou oito espalhados pelo plano (prova)
//        [--t 480x270]                            tamanho de prova, no mesmo formato (a largura vale para o deitado; o em pé gira)
//        [--bloco 50]                             quadros por vez de navegador; entre um bloco e outro a trava fica livre para quem espera
//        [--refaz]                                filma de novo o que já existe (sem isto, só o que falta: dá para parar e continuar)
//        [--url "nivel=3"] [--trava /tmp/partiu_navegador.lock]
//
// Sai em <saida>/<plano>_<formato>/0007.png (a imagem), 0007_p.png (profundidade em 16 bits no R e G, máscara da asa e do piloto no B) e 0007.json (lente, sol, piloto).
// Quem revela (foco, borrão de movimento, cor, grão, dissolvência e vídeo) é ferramentas/revela.py.
//
// ROTEIRO: módulo com export default { qps, semente, formatos: { nome: [larg, alt] }, planos: { nome: PLANO } }. PLANO:
//   dura     segundos filmados            T, anda   relógio do dia no primeiro quadro e quanto ele anda por segundo (1 = tempo real, 0 = parado)
//   t        relógio do vento e das ondas antes     segundos de voo ensaiados sem filmar, para a física assentar
//   voo      'rampa', ou { x, y, z, proa, velocidade, comando: '({ acelera: .86 })' } (comando lê t, em segundos desde o ensaio, e e, o estado),
//            ou { trilho: [{ s, x, y, z, proa?, inclina?, arfa? }] }: a pessoa anda por uma curva desenhada, sem física
//   asa      { acesa: 0 a 1, freio: 0 a 1 }  luz de dentro do pano
//   camera   { base, chaves: [{ s, de: [x, y, z], para: [x, y, z], lente, rola }], mao, chao, mira }
//            base 'mundo' (metros do mapa), 'piloto' (direita, cima, atrás, girando com ele) ou um número (a mesma coisa, com o rumo parado naquele grau)
//            uma curva suave passa por todas as chaves; com duas, a velocidade é constante. chao: a lente nunca desce disto. mao: tremor de mão, 0 a 1
//   ev       luz a mais ou a menos, em pontos de diafragma. A exposição é medida num quadro só (olho, em segundos) e fica presa no plano inteiro
//   antesDe  código que roda na página antes do ensaio (P é window.partiu)     cada: código que roda a cada quadro, com s
//   e um objeto com o nome do formato (deitado: {...}) troca só o que muda naquela versão.
import { createRequire } from 'node:module'; import { execSync, spawnSync } from 'node:child_process'; import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'; import { dirname, resolve, extname, normalize, join } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const eu = fileURLToPath(import.meta.url), R = resolve(dirname(eu), '..'), A = process.argv.slice(2);
const op = (k, d) => { const i = A.indexOf(k); return i < 0 ? d : A[i + 1]; }, tem = (k) => A.includes(k);
const roteiro = (await import(pathToFileURL(resolve(dirname(eu), A[0])))).default, pasta = resolve(R, op('--pasta', 'publico')), saida = resolve(R, op('--saida', 'fotos/filme')), trava = op('--trava', '/tmp/partiu_navegador.lock'), qps = roteiro.qps ?? 24;
const planos = op('--planos', Object.keys(roteiro.planos).join(',')).split(','), formatos = op('--formatos', Object.keys(roteiro.formatos).join(',')).split(','), prova = op('--t')?.split('x').map(Number), url = op('--url', roteiro.url ?? 'nivel=2');
const junta = (a, b) => { const o = { ...a }; for (const [k, v] of Object.entries(b ?? {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? junta(a[k], v) : v; return o; };
const planoDe = (n, f) => { const p = roteiro.planos[n]; if (!p) throw new Error(`plano ${n} não existe`); const q = junta(p, p[f]); for (const k of Object.keys(roteiro.formatos)) delete q[k]; return q; };
const tamanhoDe = (f) => { const [w, h] = roteiro.formatos[f]; return prova ? (w >= h ? prova : [prova[1], prova[0]]) : [w, h]; };
const nome = (n) => String(n).padStart(4, '0'), dirDe = (p, f) => `${saida}/${p}_${f}`;

// ------------------------------------------------------------------ quem reparte o trabalho: um navegador por bloco, trava solta entre eles
if (!process.env.FILMA_BLOCO) {
  const falta = []; for (const p of planos) for (const f of formatos) {
    const total = Math.round(planoDe(p, f).dura * qps), pede = op('--quadros', 'todos'), qs = pede === 'todos' ? [...Array(total).keys()] : /x$/.test(pede) ? [...Array(parseInt(pede)).keys()].map((i, _, l) => Math.round(i * (total - 1) / Math.max(1, l.length - 1))) : pede.split(',').map(Number);
    for (const q of qs) if (tem('--refaz') || !existsSync(`${dirDe(p, f)}/${nome(q)}.png`)) falta.push([p, f, q]);
  }
  const n = +op('--bloco', 50); console.log(`${falta.length} quadros para filmar, ${Math.ceil(falta.length / n)} bloco(s)`); const t0 = Date.now(); let ruim = 0;
  for (let i = 0; i < falta.length; i += n) {
    const r = spawnSync('flock', ['-w', '5400', trava, process.execPath, eu, ...A], { stdio: 'inherit', env: { ...process.env, FILMA_BLOCO: JSON.stringify(falta.slice(i, i + n)) } }); if (r.status) { ruim++; if (ruim > 2) process.exit(r.status); i -= n; continue; }
    if (i + n < falta.length) await new Promise((k) => setTimeout(k, 2500));          // quem espera na trava entra agora
  }
  console.log(`pronto em ${((Date.now() - t0) / 60000).toFixed(1)} min`); process.exit(0);
}

// ------------------------------------------------------------------ dentro da página
function cena(op) {
  const P = window.partiu, K = P.K, ctx = P.partes, jogo = ctx.jogo, voo = jogo.voo, asa = jogo.asa, E = voo.estado, G = Math.PI / 180, U = P.luz.uniforms, quadro = P.quadro, lente = P.camera, gl = P.renderer.getContext(), dt = 1 / op.qps;
  const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, chaoEm = (x, z) => Math.max(0, P.terreno.altura(x, z));
  // Sorteio com semente: o mesmo respingo em todo bloco, para a emenda não aparecer.
  let sorte = 1; const semeia = (s) => { sorte = s >>> 0; }; Math.random = () => { sorte = (sorte + 0x6D2B79F5) >>> 0; let t = sorte; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // Exposição presa: o olho mede num quadro só. É assim que se filma, e é o que deixa cada bloco igual ao vizinho.
  const F = { ev: 0, preso: false }, desenhaQuadro = quadro.desenha, Q = quadro.uniforms; quadro.desenha = function (m, c, d, x) { const k = Q.uChave.value; Q.uChave.value = k + F.ev; desenhaQuadro.call(this, m, c, F.preso ? 0 : d, x); Q.uChave.value = k; };
  Object.defineProperty(quadro.cena, 'resolveDepthBuffer', { get: () => true, set() {} });
  asa.grupo.traverse((o) => o.layers.enable(7));
  const mascara = new K.WebGLRenderTarget(4, 4), prof = new K.WebGLRenderTarget(4, 4, { depthBuffer: false }), leva = ctx.passe({ d: { value: null }, m: { value: null }, nf: { value: new K.Vector2() } }, 'precision highp float; precision highp sampler2D; uniform sampler2D d,m; uniform vec2 nf; varying vec2 vUv; void main(){ float z=textureLod(d,vUv,0.).r*2.-1., q=2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x)), l=clamp(log2(1.+q)/17.,0.,.99999)*255., a=floor(l); gl_FragColor=vec4(a/255.,l-a,step(.02,textureLod(m,vUv,0.).a),1.); }');
  // Curva que passa por todas as chaves (Hermite com tangente das vizinhas): sem tranco na passagem. Com duas chaves vira reta.
  function curva(L, s, le) { const n = L.length; if (n === 1) return le(L[0]); let i = 0; while (i < n - 2 && s > L[i + 1].s) i++; const a = L[i], b = L[i + 1], h = b.s - a.s, u = (s - a.s) / h, A = le(a), B = le(b), tg = (k) => { const p = L[Math.max(0, k - 1)], q = L[Math.min(n - 1, k + 1)], x = le(p), y = le(q), d = q.s - p.s; return x.map((v, j) => (y[j] - v) / d * h); }, m0 = tg(i), m1 = tg(i + 1), u2 = u * u, u3 = u2 * u; if (u < 0) return A.map((v, j) => v + m0[j] * u); if (u > 1) return B.map((v, j) => v + m1[j] * (u - 1)); return A.map((v, j) => (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0[j] + (-2 * u3 + 3 * u2) * B[j] + (u3 - u2) * m1[j]); }
  const treme = (a, k) => Math.sin(a + k) * .5 + Math.sin(a * 2.17 + k * 2.3) * .3 + Math.sin(a * 4.31 + k * 1.7) * .2, vp = new K.Matrix4(), e = new K.Euler(0, 0, 0, 'YXZ'), v = new K.Vector3(); let M = null;
  function poeLente(s) {
    const C = M.camera, L = C.chaves, n3 = (k, d) => (c) => c[k] ?? d, de = curva(L, s, n3('de')), pa = curva(L, s, n3('para')), [fov] = curva(L, s, (c) => [c.lente ?? 50]), [rola] = curva(L, s, (c) => [c.rola ?? 0]);
    const rumo = C.base === 'mundo' ? null : typeof C.base === 'number' ? C.base * G : E.proa, c = Math.cos(rumo ?? 0), z = Math.sin(rumo ?? 0), w = (p) => (rumo === null ? v.set(p[0], p[1], p[2]) : v.set(E.pos.x + c * p[0] - z * p[2], E.pos.y + p[1], E.pos.z + z * p[0] + c * p[2])).clone(), onde = w(de), alvo = w(pa);
    if (C.solo) { onde.y = chaoEm(onde.x, onde.z) + de[1]; } if (C.chao !== undefined) onde.y = Math.max(onde.y, chaoEm(onde.x, onde.z) + C.chao);
    lente.position.copy(onde); lente.up.set(0, 1, 0); lente.lookAt(alvo); if (rola) lente.rotateZ(rola * G);
    const m = (C.mao ?? 0) * .0042, a = (s + 20) * 2.6; if (m) { lente.rotateX(m * treme(a, 1)); lente.rotateY(m * treme(a * .9, 5)); lente.rotateZ(m * .6 * treme(a * .7, 9)); }
    lente.fov = fov; lente.near = C.perto ?? .12; lente.updateProjectionMatrix(); lente.updateMatrixWorld(); lente.matrixWorldInverse.copy(lente.matrixWorld).invert(); vp.multiplyMatrices(lente.projectionMatrix, lente.matrixWorldInverse);
    M.vpAntes = M.vp; M.vp = vp.toArray(); M.pAntes = M.p; M.p = [E.pos.x, E.pos.y, E.pos.z]; const F2 = C.foco; M.foco = typeof F2 === 'number' ? F2 : onde.distanceTo(asa.pontos.peito);
  }
  function passo(d) {          // um pedaço de tempo do mundo, sem desenhar
    M.rel += d; P.st.t += d; U.uTime.value = P.st.t; if (M.anda && M.s >= -.0001) ctx.dia.anda(d * M.anda); voo.relogio(ctx.dia.T, ctx.virada); const V = M.voo;
    if (V.trilho) { const L = V.trilho, le = (c) => [c.x, c.y, c.z], p = curva(L, M.s, le), q = curva(L, M.s + .02, le), g = q.map((x, i) => (x - p[i]) / .02), r = curva(L, M.s, (c) => [c.inclina ?? 0, c.arfa ?? -2, c.proa ?? NaN]), sp = Math.hypot(...g), antes = E.proa; Object.assign(E, { proa: Number.isFinite(r[2]) ? r[2] * G : Math.atan2(g[0], -g[2]), inclina: r[0] * G, arfa: r[1] * G, gama: Math.asin(g[1] / Math.max(sp, .1)), v: sp, freioE: .05, freioD: .05, modo: 'voando', asaSobe: 1, g: 1 / Math.max(.4, Math.cos(r[0] * G)), turbulencia: V.turb ?? .1 }); E.giroV = d ? (E.proa - antes) / d : 0; E.pos.x = p[0]; E.pos.y = p[1]; E.pos.z = p[2]; E.vel.x = g[0]; E.vel.y = g[1]; E.vel.z = g[2]; E.altSolo = p[1] - chaoEm(p[0], p[2]); E.sobreAgua = P.terreno.margem(p[0], p[2]) < 0; E.rasante = suave(7, 1.5, E.altSolo); E.agua = E.sobreAgua && E.altSolo < (V.risca ?? 1.18); }
    else { voo.passo(d, M.comando(M.rel, E)); voo.eventos.length = 0; }
    asa.atualiza(d, E, { vista: 'fora', ...M.asa }); if (M.efeitos !== false && E.modo !== 'pronto') asa.efeitos(d, E, ctx, { manobra: false }); quadro.molha(-1);          // lente seca: gota na lente é do jogo, não do cinema
  }
  const MEIO = 3; const anda = (d) => { for (let i = 0; i < MEIO; i++) { M.s += d / MEIO; passo(d / MEIO); } };
  const api = window.__filma = {
    arma(plano) {
      M = { ...plano, s: 0, rel: 0, vp: null, p: null, comando: new Function('t', 'e', `return ${plano.voo?.comando ?? '({})'}`) }; M.voo = plano.voo === 'rampa' ? {} : plano.voo ?? {}; semeia(op.semente); F.preso = false; F.ev = plano.ev ?? 0; P.st.t = (plano.t ?? 40) - (plano.antes ?? 1);
      ctx.dia.poe(plano.T ?? 0); if (plano.voo === 'rampa' || M.voo.rampa) voo.reinicia({ ...voo.rampa, ...(M.voo.rampa ?? {}) }); else voo.reinicia({ modo: 'voando', ...(M.voo.trilho ? { x: M.voo.trilho[0].x, y: M.voo.trilho[0].y, z: M.voo.trilho[0].z } : M.voo), proa: (M.voo.proa ?? 0) * G }); asa.corta(); ctx.virada?.rastros?.limpa?.();
      if (plano.antesDe) new Function('P', 'K', 'ctx', 'M', plano.antesDe)(P, K, ctx, M);
      const n = Math.round((plano.antes ?? 1) * op.qps); M.s = -n * dt; for (let i = 0; i < n; i++) { anda(dt); if (i === n - 1) M.s = 0; } poeLente(0); F.preso = false; quadro.corte(); P.desenha(0); F.preso = true; M.n = 0; M.vp = null; poeLente(0); return api.conta();
    },
    vai(n) { while (M.n < n) { anda(dt); M.n++; M.s = M.n * dt; poeLente(M.s); if (M.cada) new Function('P', 's', 'M', M.cada)(P, M.s, M); } },
    async filma(n) {
      api.vai(n); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, t0 = performance.now(); P.desenha(dt, M.quadro ?? {}); const cor = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, cor); const ms = performance.now() - t0;
      if (prof.width !== w || prof.height !== h) { prof.setSize(w, h); mascara.setSize(w, h); } const era = lente.layers.mask; lente.layers.set(7); P.renderer.setRenderTarget(mascara); P.renderer.setClearColor(0, 0); P.renderer.clear(); P.renderer.render(P.cena, lente); lente.layers.mask = era;
      leva.u.d.value = quadro.cena.depthTexture; leva.u.m.value = mascara.texture; leva.u.nf.value.set(lente.near, lente.far); leva(prof); const pro = new Uint8Array(w * h * 4); P.renderer.readRenderTargetPixels(prof, 0, 0, w, h, pro); P.renderer.setRenderTarget(null);
      const manda = (q, b) => fetch(`/_filma/${q}`, { method: 'POST', body: b }); await manda('cor', cor); await manda('prof', pro); const S = v.copy(U.uSolC.value).multiplyScalar(1e4).add(lente.position).project(lente);
      return { w, h, ms: Math.round(ms), n, s: +M.s.toFixed(4), T: +ctx.dia.T.toFixed(3), hora: ctx.dia.texto(), fov: lente.fov, foco: M.foco, sol: [S.x * .5 + .5, .5 - S.y * .5, S.z < 1 ? 1 : 0], vp: M.vp, vpAntes: M.vpAntes, p: M.p, pAntes: M.pAntes, ...api.conta() };
    },
    conta() { const r = P.renderer.info.render; return { cam: lente.position.toArray().map((x) => +x.toFixed(2)), piloto: [E.pos.x, E.pos.y, E.pos.z].map((x) => +x.toFixed(2)), alto: +E.altSolo.toFixed(2), v: +E.v.toFixed(1), proa: +(E.proa / G).toFixed(1), modo: E.modo, chamadas: r.calls, tri: r.triangles }; },
  };
}

// ------------------------------------------------------------------ um bloco: abre, filma, fecha
const global_ = execSync('npm root -g').toString().trim(), exige = createRequire(import.meta.url), { chromium } = exige(global_ + '/playwright'), sharp = exige(global_ + '/sharp'), bloco = JSON.parse(process.env.FILMA_BLOCO); sharp.concurrency(1);
const tipo = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webm': 'video/webm', '.mp4': 'video/mp4' }; let veio = {};
const srv = createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.startsWith('/_filma/')) { const b = []; q.on('data', (c) => b.push(c)); q.on('end', () => { veio[p.slice(8)] = Buffer.concat(b); r.writeHead(204); r.end(); }); return; } if (p === '/') p = '/index.html'; try { const b = readFileSync(join(pasta, normalize(p))); r.writeHead(200, { 'content-type': tipo[extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((k) => srv.listen(0, '127.0.0.1', k)); const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let ruim = 0;
try {
  const [w0, h0] = tamanhoDe(bloco[0][1]), pg = await nav.newPage({ viewport: { width: w0, height: h0 }, deviceScaleFactor: 1 }); pg.setDefaultTimeout(900000);
  pg.on('console', (m) => { const t = m.text(); if (/GPU stall|GL Driver Message|404 \(Not Found\)|AudioContext/.test(t)) return; if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}] ${t.slice(0, 900)}`); }); pg.on('pageerror', (e) => console.log('[ERRO] ' + String(e.stack ?? e.message).slice(0, 900)));
  const t0 = Date.now(); await pg.goto(`http://127.0.0.1:${srv.address().port}/?foto=1&jogo=1&${url}`, { waitUntil: 'load', timeout: 180000 }); await pg.evaluate(() => window.partiu.pronto.then(() => 1)); await pg.evaluate(cena, { qps, semente: roteiro.semente ?? 7 }); console.log(`abriu em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  let armado = '', soma = 0, feitos = 0;
  for (const [p, f, n] of bloco) {
    const [w, h] = tamanhoDe(f), d = dirDe(p, f); if (armado !== `${p}_${f}`) { mkdirSync(d, { recursive: true }); const v = pg.viewportSize(); if (v.width !== w || v.height !== h) { await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(120); } await pg.evaluate(() => { dispatchEvent(new Event('resize')); }); const i = await pg.evaluate((x) => window.__filma.arma(x), planoDe(p, f)); armado = `${p}_${f}`; console.log(`${armado}: ${JSON.stringify(i)}`); }
    const t = Date.now(); veio = {}; const i = await pg.evaluate((x) => window.__filma.filma(x), n), raw = { raw: { width: i.w, height: i.h, channels: 4 } }; if (!veio.cor || !veio.prof) throw new Error('o quadro não chegou');
    await sharp(veio.cor, raw).flip().removeAlpha().png({ compressionLevel: 2 }).toFile(`${d}/${nome(n)}_.png`); await sharp(veio.prof, raw).flip().removeAlpha().png({ compressionLevel: 2 }).toFile(`${d}/${nome(n)}_p.png`); writeFileSync(`${d}/${nome(n)}.json`, JSON.stringify({ plano: p, formato: f, qps, ...i })); renameSync(`${d}/${nome(n)}_.png`, `${d}/${nome(n)}.png`);
    soma += Date.now() - t; feitos++; if (feitos % 10 === 1 || bloco.length < 20) console.log(`  ${armado} quadro ${n}, s ${i.s.toFixed(2)}, T ${i.T}, ${i.hora}, alto ${i.alto}, v ${i.v}, ${i.chamadas} chamadas, ${(i.tri / 1e6).toFixed(2)} M tri, desenho ${i.ms} ms, ${((Date.now() - t) / 1000).toFixed(1)} s`);
  }
  console.log(`${feitos} quadros, ${(soma / feitos / 1000).toFixed(2)} s cada`);
} catch (e) { ruim = 1; console.log('FALHOU', String(e?.stack ?? e).slice(0, 1800)); } finally { await nav.close().catch(() => {}); srv.close(); }
process.exit(ruim);
