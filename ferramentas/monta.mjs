// Junta litoral/ em publico/jogo.js. Modulo de cenario que ainda nao existe e ignorado sem quebrar.
// Uso: node ferramentas/monta.mjs [--claro] [--saida pasta] [--so mata,cidade] [--sem praia] [--inteira]
// --inteira (ligada sozinha em --saida publico_final): copia tudo de verdade, sem atalho, e confere o que a hospedagem aceita.
import { build } from 'esbuild'; import { existsSync, statSync, mkdirSync, symlinkSync } from 'node:fs'; import { dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url'; import { montaPagina, juntaTudo } from './pagina.mjs';
const R = resolve(dirname(fileURLToPath(import.meta.url)), '..'), a = process.argv.slice(2), op = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
const so = op('--so')?.split(','), sem = op('--sem')?.split(',') ?? [];
// nome do modulo -> [arquivo, funcao que cria]. Contrato: cria(ctx) devolve { grupo?, atualiza?(dt, ctx, t) }
const PARTES = { mata: ['mata.js', 'criaMata'], cidade: ['cidade.js', 'criaCidade'], praia: ['praia.js', 'criaPraia'], virada: ['virada.js', 'criaVirada'], jogo: ['jogo.js', 'criaJogo'] };
const compila = async f => { try { await build({ entryPoints: [`${R}/litoral/${f}`], bundle: true, write: false, format: 'esm', logLevel: 'silent', external: ['three'] }); return true; } catch (e) { console.log(`  ${f} ainda nao compila, ficou de fora: ${e.errors?.[0]?.text ?? e.message}`); return false; } };
const usa = []; for (const [n, v] of Object.entries(PARTES)) if (existsSync(`${R}/litoral/${v[0]}`) && (!so || so.includes(n)) && !sem.includes(n) && await compila(v[0])) usa.push([n, v]);
const fonte = usa.map(([n, [f, c]]) => `import * as ${n} from '${R}/litoral/${f}';`).join('\n') + `\nexport const partes={${usa.map(([n, [, c]]) => `${n}:c=>(${n}.${c}??${n}.default)(c)`).join(',')}};\nexport const abre=${usa.some(u => u[0] === 'jogo') ? 'jogo.abreTela' : 'null'}, falhou=${usa.some(u => u[0] === 'jogo') ? 'jogo.falhou' : 'null'};`;
const saida = resolve(R, op('--saida') ?? 'publico'); mkdirSync(saida, { recursive: true });
const inteira = a.includes('--inteira') || /(^|\/)publico_final$/.test(saida);
if (saida !== `${R}/publico` && !inteira) for (const f of ['dados', 'corpo', 'fontes'].filter(f => existsSync(`${R}/publico/${f}`))) if (!existsSync(`${saida}/${f}`)) symlinkSync(`${R}/publico/${f}`, `${saida}/${f}`); // pasta de teste propria, com os mesmos dados
const r = await build({ entryPoints: [`${R}/litoral/principal.js`], outfile: `${saida}/jogo.js`, bundle: true, format: 'esm', target: 'es2022', minify: !a.includes('--claro'), sourcemap: false, legalComments: 'none', logLevel: 'warning', metafile: true, alias: { three: `${R}/ferramentas/node_modules/three/build/three.module.js` },
  plugins: [{ name: 'cenario', setup(b) { b.onResolve({ filter: /^cenario$/ }, () => ({ path: 'cenario', namespace: 'cenario' })); b.onLoad({ filter: /.*/, namespace: 'cenario' }, () => ({ contents: fonte, resolveDir: R })); } }] });
console.log(`jogo.js ${(statSync(`${saida}/jogo.js`).size / 1024).toFixed(0)} KB, modulos: ${usa.map(u => u[0]).join(', ') || 'nenhum'}`);
await montaPagina(R, saida);
if (inteira) { const { lista, soma, avisos } = juntaTudo(R, saida); for (const [n, t] of lista) console.log(`  ${(t / 1024).toFixed(1).padStart(9)} KB  ${n}`); console.log(`${lista.length} arquivos, ${(soma / 1e6).toFixed(2)} MB`); for (const v of avisos) console.log('  ATENCAO:', v); if (avisos.length) process.exitCode = 1; }
