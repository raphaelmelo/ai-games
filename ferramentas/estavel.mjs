// estavel.mjs: monta a versao que pode ir ao ar mesmo com alguem no meio de uma edicao. Copia o codigo para ../partiu-estavel e, familia por familia, confere se compila e se nasce em Node (ensaio.mjs);
// a familia que nao passa volta para a copia mais nova em que passava (/home/claude/partiu-copias). No fim monta a pasta pedida a partir dessa arvore.
// Uso: node ferramentas/estavel.mjs [--saida publico_final] [--claro] [--trava praia=26_0117]   (--trava obriga uma familia a usar uma copia)
import { execFileSync, spawnSync } from 'node:child_process'; import { existsSync, readdirSync, rmSync, mkdirSync, copyFileSync, symlinkSync, writeFileSync, cpSync } from 'node:fs'; import { dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const R = resolve(dirname(fileURLToPath(import.meta.url)), '..'), E = resolve(R, '../partiu-estavel'), C = resolve(R, '../partiu-copias'), A = process.argv.slice(2), op = (k, d) => { const i = A.indexOf(k); return i < 0 ? d : A[i + 1]; }, saida = resolve(R, op('--saida', 'publico_final')), trava = Object.fromEntries((op('--trava', '') || '').split(',').filter(Boolean).map((x) => x.split('=')));
const FAM = { cenario: /^(mata|cidade|cenario_)/, praia: /^(praia|mar_vida)/, virada: /^virada/, dia: /^dia/, voo: /^(voo|asa|camera)/, tela: /^(interface|comandos|regras|som|corpo)/, jogo: /^(jogo|principal|pagina)/, motor: /^motor$/ }, de = (n) => Object.keys(FAM).find((f) => FAM[f].test(n));
const copias = existsSync(C) ? readdirSync(C).filter((d) => existsSync(`${C}/${d}/litoral`)).sort().reverse() : [];
const poe = (origem, fam) => { for (const n of readdirSync(`${E}/litoral`)) if (de(n) === fam) rmSync(`${E}/litoral/${n}`, { recursive: true }); for (const n of readdirSync(origem)) if (de(n) === fam) cpSync(`${origem}/${n}`, `${E}/litoral/${n}`, { recursive: true }); };
rmSync(E, { recursive: true, force: true }); for (const d of ['litoral', 'ferramentas', 'publico', 'mundo']) mkdirSync(`${E}/${d}`, { recursive: true }); symlinkSync(`${R}/mundo/saida`, `${E}/mundo/saida`); symlinkSync(`${R}/ferramentas/node_modules`, `${E}/ferramentas/node_modules`);
for (const n of readdirSync(`${R}/ferramentas`)) if (/\.(mjs|json)$/.test(n)) copyFileSync(`${R}/ferramentas/${n}`, `${E}/ferramentas/${n}`);
for (const n of readdirSync(`${R}/publico`)) if (!/^(index\.html|jogo\.js)$/.test(n)) symlinkSync(`${R}/publico/${n}`, `${E}/publico/${n}`);
for (const f of Object.keys(FAM)) poe(trava[f] ? `${C}/${trava[f]}/litoral` : `${R}/litoral`, f); const usou = Object.fromEntries(Object.keys(FAM).map((f) => [f, trava[f] ?? 'agora']));
// prova: monta e joga a partida inteira em Node. Devolve quem nao compilou ou nao nasceu
const prova = () => {
  const m = spawnSync('node', [`${E}/ferramentas/monta.mjs`, '--saida', `${E}/prova`, '--claro'], { encoding: 'utf8' }), e = spawnSync('node', [`${E}/ferramentas/ensaio.mjs`], { encoding: 'utf8', timeout: 240000 }), t = [m.stdout, m.stderr, e.stdout, e.stderr].join('\n'), ruim = new Set();
  for (const [, a] of t.matchAll(/(\w+)\.js ainda nao compila/g)) ruim.add(de(`${a}.js`)); for (const [, a] of t.matchAll(/modulo (\w+) nao nasceu em Node/g)) ruim.add(de(`${a}.js`)); if (m.status) ruim.add('motor'); if (!/cartao:/.test(t) && !ruim.size) ruim.add('jogo'); return { ruim: [...ruim].filter(Boolean), t };
};
let p = prova(); for (const f of p.ruim) {
  console.log(`${f}: a versao de agora nao passa. ${(p.t.match(/.*(ainda nao compila|nao nasceu em Node).*/) ?? [''])[0].trim().slice(0, 260)}`);
  for (const c of copias) { poe(`${C}/${c}/litoral`, f); const q = prova(); if (!q.ruim.includes(f)) { usou[f] = c; p = q; break; } }
}
console.log('versoes:', JSON.stringify(usou), p.ruim.length ? `AINDA RUIM: ${p.ruim}` : 'tudo nasce'); console.log(p.t.split('\n').filter((l) => /criacao em|nada atravessou|ATENCAO|passo:/.test(l)).join('\n')); writeFileSync(`${E}/versoes.json`, JSON.stringify(usou));
if (p.ruim.length) process.exit(1);
console.log(execFileSync('node', [`${E}/ferramentas/monta.mjs`, '--saida', saida, ...(/publico_final$/.test(saida) ? [] : ['--inteira']), ...(A.includes('--claro') ? ['--claro'] : [])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
