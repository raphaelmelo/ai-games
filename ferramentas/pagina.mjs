// Monta a pagina: junta litoral/pagina.html com o interface.css e o letreiro ja murcho, para a primeira pintura sair sem esperar o jogo.js.
// Uso em monta.mjs: await montaPagina(R, saida). Tambem sabe juntar a pasta inteira para publicar: await juntaTudo(R, saida).
import { build, transform } from 'esbuild'; import { readFileSync, writeFileSync, existsSync, lstatSync, unlinkSync, rmSync, mkdirSync, readdirSync, statSync, copyFileSync, realpathSync } from 'node:fs'; import { join, extname, relative } from 'node:path';

const solta = f => { try { if (lstatSync(f).isSymbolicLink()) unlinkSync(f); } catch { /* ainda nao existe */ } };

export async function montaPagina(R, saida) {
  const css = existsSync(`${R}/litoral/interface.css`) ? (await transform(readFileSync(`${R}/litoral/interface.css`, 'utf8'), { loader: 'css', minify: true, legalComments: 'none' })).code.trim() : '';
  let letreiro = ''; try { // o mesmo desenho que interface.js usa, com as celulas no ponto de partida de tela.carrega(0)
    const b = await build({ stdin: { contents: `export { letreiro } from '${R}/litoral/interface.js';`, resolveDir: R }, bundle: true, write: false, format: 'esm', logLevel: 'silent' });
    const m = await import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].text).toString('base64')), giro = [-9, 5, -3, 4, -5, 10]; let i = 0;
    letreiro = m.letreiro().replace(/transform-origin:(-?[\d.]+)px (-?[\d.]+)px/g, (t, x, y) => `${t};transform:translateY(${((249 - y) * .84 * .92).toFixed(1)}px) rotate(${giro[i++ % 6]}deg) scale(1,.1)`).replace(/<g class="r">/, '<g class="r" style="transform-origin:0 249px;transform:scaleY(.16)">');
  } catch (e) { console.log('  pagina: sem letreiro na primeira pintura,', e.message?.split('\n')[0]); }
  const h = readFileSync(`${R}/litoral/pagina.html`, 'utf8').replace(/<!--[\s\S]*?-->\n?/, '').replace('{{CSS}}', () => css).replace('{{LETREIRO}}', () => letreiro);
  solta(`${saida}/index.html`); writeFileSync(`${saida}/index.html`, h); return h.length;
}

const TIPOS = new Set(['.html', '.js', '.css', '.json', '.webp', '.png', '.jpg', '.svg', '.wasm', '.woff2', '.mp3', '.txt']), LIXO = /\.(map|bin|tmp)$|^\./;
const anda = (d, f) => { for (const n of readdirSync(d)) { const c = join(d, n), s = statSync(c); s.isDirectory() ? anda(c, f) : f(c, s); } };

// Pasta que vai para o ar: arquivos de verdade, sem atalho, so dos tipos aceitos. Avisa quando passa do limite ou quando o codigo cita outro endereco.
export function juntaTudo(R, saida) {
  for (const n of readdirSync(`${R}/publico`)) { const de = `${R}/publico/${n}`; if (!statSync(de).isDirectory() || LIXO.test(n)) continue; const para = `${saida}/${n}`; rmSync(para, { recursive: true, force: true }); // dados/ e o que mais as frentes deixarem em publico/
    anda(realpathSync(de), (c, s) => { const r = relative(realpathSync(de), c); if (!TIPOS.has(extname(c)) || LIXO.test(r)) { console.log(`  de fora: ${n}/${r}`); return; } const q = join(para, r); mkdirSync(join(q, '..'), { recursive: true }); copyFileSync(c, q); void s; }); }
  for (const n of readdirSync(`${R}/publico`)) if (/^capa.*\.(webp|jpg|png)$/.test(n)) copyFileSync(`${R}/publico/${n}`, `${saida}/${n}`);
  const lista = []; anda(saida, (c, s) => lista.push([relative(saida, c), s.size])); lista.sort((a, b) => b[1] - a[1]); const soma = lista.reduce((s, l) => s + l[1], 0), avisos = [];
  if (lista.length > 255) avisos.push(`${lista.length} arquivos, o limite e 255`); if (soma > 64e6) avisos.push(`${(soma / 1e6).toFixed(1)} MB, o limite e 64`); for (const [n, t] of lista) { if (t > 32e6) avisos.push(`${n} passa de 32 MB`); if (!TIPOS.has(extname(n))) avisos.push(`${n}: tipo que a hospedagem nao serve`); }
  for (const [n] of lista) if (/\.(js|html|css)$/.test(n)) for (const m of readFileSync(`${saida}/${n}`, 'utf8').matchAll(/(?:fetch|import|src|href|url|new Worker|importScripts)\s*[=(]\s*["'`](https?:)?\/\/[^"'`\s)]+/g)) avisos.push(`${n} pede arquivo a outro endereco: ${m[0].slice(0, 90)}`);
  return { lista, soma, avisos };
}
