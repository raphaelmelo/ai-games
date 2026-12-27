// Fotografa o jogo. Uso:
//   node ferramentas/foto.mjs [--saida fotos/teste] [--t 1280x720] [--url "nivel=2"] [--pasta publico] cena1 cena2 ...
// cena = nome de uma cena de ferramentas/cenas.json, ou "nome:x=..,y=..,z=..,proa=..,arfa=..,fov=..,t=.." (solo=2 poe a camera 2 m acima do chao)
// Um navegador por vez na maquina: o proprio script espera a vez em /tmp/partiu_navegador.lock.
import { createRequire } from 'node:module'; import { execSync, spawnSync } from 'node:child_process'; import { createServer } from 'node:http'; import { readFileSync, existsSync, mkdirSync } from 'node:fs'; import { dirname, resolve, extname, normalize, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const eu = fileURLToPath(import.meta.url), R = resolve(dirname(eu), '..'), A = process.argv.slice(2);
if (!process.env.PARTIU_VEZ) { const r = spawnSync('flock', ['-w', '900', '/tmp/partiu_navegador.lock', process.execPath, eu, ...A], { stdio: 'inherit', env: { ...process.env, PARTIU_VEZ: '1' } }); process.exit(r.status ?? 1); }
const op = (k, d) => { const i = A.indexOf(k); return i < 0 ? d : A.splice(i, 2)[1]; }, saida = resolve(R, op('--saida', 'fotos/teste')), [w, h] = op('--t', '1280x720').split('x').map(Number), url = op('--url', ''), pasta = resolve(R, op('--pasta', 'publico'));
const cenas = existsSync(`${R}/ferramentas/cenas.json`) ? JSON.parse(readFileSync(`${R}/ferramentas/cenas.json`)) : {}, lista = A.length ? A : Object.keys(cenas);
const { chromium } = createRequire(import.meta.url)(execSync('npm root -g').toString().trim() + '/playwright');
const tipo = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp' };
const srv = createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; try { const b = readFileSync(join(pasta, normalize(p))); r.writeHead(200, { 'content-type': tipo[extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await nav.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); let erros = 0;
pg.on('console', m => { const t = m.text(); if (/GPU stall|GL Driver Message|404 \(Not Found\)/.test(t)) return; if (m.type() === 'error' || m.type() === 'warning') erros++; console.log(`[${m.type()}] ${t.slice(0, 2600)}`); }); pg.on('pageerror', e => { erros++; console.log('[ERRO] ' + e.message.slice(0, 800)); });
const t0 = Date.now(); await pg.goto(`http://127.0.0.1:${srv.address().port}/?foto=1&${url}`, { waitUntil: 'load', timeout: 120000 });
const ok = await Promise.race([pg.evaluate(() => window.partiu.pronto.then(() => 'pronto', e => 'FALHOU ' + (e?.stack ?? e))), new Promise(r => setTimeout(r, 420000, 'DEMOROU'))]); console.log(ok, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
mkdirSync(saida, { recursive: true });
if (ok === 'pronto') for (const s of lista) { let [nome, resto] = s.split(':'), c = cenas[nome]; if (resto) c = { ...c, ...Object.fromEntries(resto.split(',').map(p => { const [k, v] = p.split('='); return [k, +v]; })) }; if (!c) { console.log('cena desconhecida', nome); continue; } const t = Date.now(), i = await pg.evaluate(c => window.partiu.foto(c), c); await pg.screenshot({ path: `${saida}/${nome}.png`, timeout: 180000 }); console.log(nome, JSON.stringify(i), ((Date.now() - t) / 1000).toFixed(1) + ' s'); }
console.log(erros ? `${erros} erro(s) no console` : 'console limpo'); await nav.close(); srv.close(); process.exit(ok === 'pronto' ? 0 : 1);
