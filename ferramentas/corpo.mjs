// Monta publico/corpo/: o leitor de pose inteiro, servido da nossa pasta. Reexecutável.
// Uso: node ferramentas/corpo.mjs [--de pasta_com_o_pacote_e_o_modelo]
//   A pasta precisa ter: package/ (npm pack @mediapipe/tasks-vision@0.10.21, aberto) e pose_landmarker_lite.task
//   (https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task). Sem --de, baixa os dois.
// A versão 0.10.21 é de propósito: o motor dela tem 9,6 MB contra 14,8 da 1.4.0, com a mesma leitura de pose.
import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync } from 'node:fs'; import { gzipSync } from 'node:zlib'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { dirname, resolve, join } from 'node:path'; import { fileURLToPath } from 'node:url'; import { tmpdir } from 'node:os'; import { transform } from 'esbuild';
const R = resolve(dirname(fileURLToPath(import.meta.url)), '..'), A = process.argv.slice(2), i = A.indexOf('--de'), P = `${R}/publico/corpo`, VERSAO = '0.10.21', MODELO = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const SELO = { 'package/wasm/vision_wasm_internal.wasm': null, 'pose_landmarker_lite.task': '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a' };
let de = i < 0 ? null : resolve(A[i + 1]); if (!de) { de = mkdtempSync(join(tmpdir(), 'partiu_corpo_')); execFileSync('npm', ['pack', `@mediapipe/tasks-vision@${VERSAO}`, '--silent'], { cwd: de }); execFileSync('tar', ['xzf', `mediapipe-tasks-vision-${VERSAO}.tgz`], { cwd: de }); execFileSync('curl', ['-sSf', '-o', 'pose_landmarker_lite.task', MODELO], { cwd: de }); }
const le = (n) => { const b = readFileSync(join(de, n)), h = createHash('sha256').update(b).digest('hex'); if (SELO[n] && SELO[n] !== h) throw new Error(`${n} não é o arquivo esperado: ${h}`); return b; };
if (JSON.parse(le('package/package.json')).version !== VERSAO) throw new Error('versão do pacote diferente de ' + VERSAO);
mkdirSync(P, { recursive: true });

// A caixa: um .wasm válido com uma seção custom só, gzip por dentro. É o que a hospedagem serve em link público (ver ferramentas/dados.py).
const leb = (n) => { const b = []; for (;;) { const c = n & 127; n >>>= 7; b.push(c | (n ? 128 : 0)); if (!n) return Buffer.from(b); } };
function caixa(nome, partes) {
  let em = 0; const cab = { partes: partes.map(([n, b]) => { const q = [n, em, b.length]; em += b.length; return q; }) }; let j = Buffer.from(JSON.stringify(cab)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length + 4) % 4) % 4, 32)]); const t = Buffer.alloc(4); t.writeUInt32LE(j.length);
  const z = gzipSync(Buffer.concat([t, j, ...partes.map((p) => p[1])]), { level: 9 }), s = Buffer.concat([leb(6), Buffer.from('partiu'), z]), b = Buffer.concat([Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, 0]), leb(s.length), s]); if (!WebAssembly.validate(b)) throw new Error('a caixa não é um wasm válido'); writeFileSync(`${P}/${nome}`, b); return b.length;
}
const n1 = caixa('corpo.wasm', [['motor', le('package/wasm/vision_wasm_internal.wasm')], ['modelo', le('pose_landmarker_lite.task')]]);

// leitor.js: carregador do motor, biblioteca e a nossa oficina num arquivo só. O nosso trecho é enxugado; o do Google fica como veio.
const nosso = (await transform(readFileSync(`${R}/litoral/corpo_leitor.js`, 'utf8'), { minify: true, target: 'es2020', legalComments: 'none' })).code, limpa = (t) => t.replace(/\n?\/\/# sourceMappingURL=.*$/m, '').trim();
const aviso = `/*! Leitor de pose do Partiu Litoral. Contém o MediaPipe Tasks Vision ${VERSAO}, Copyright The MediaPipe Authors (Google), licença Apache 2.0, texto em LICENCA.txt.\n    Modificado: o carregador, a biblioteca e o nosso código foram juntados neste arquivo; o motor e o modelo pose_landmarker_lite foram compactados em corpo.wasm. */\n`;
const js = `${aviso}${limpa(le('package/wasm/vision_wasm_internal.js').toString())}\n;(function(exports){${limpa(le('package/vision_bundle.cjs').toString())}\n})(self.PartiuVisao={});\n${nosso}`; writeFileSync(`${P}/leitor.js`, js);
writeFileSync(`${P}/LEIA.txt`, `Pasta corpo: leitura de pose do jogo Partiu Litoral.\n\nleitor.js e corpo.wasm trazem o MediaPipe Tasks Vision ${VERSAO} (https://www.npmjs.com/package/@mediapipe/tasks-vision) e o modelo\npose_landmarker_lite, float16, versão 1 (${MODELO}),\nambos de The MediaPipe Authors, Google, sob a licença Apache 2.0. O texto da licença está em LICENCA.txt.\n\nO que mudamos: juntamos o carregador, a biblioteca e o nosso código em leitor.js, e guardamos o motor e o modelo, compactados e sem outra alteração, em corpo.wasm.\n\nO vídeo da câmera é lido no próprio aparelho. Nada desta pasta envia imagem, pose ou qualquer dado para fora.\n`);
if (!existsSync(`${P}/LICENCA.txt`)) console.log('  falta LICENCA.txt (texto da Apache 2.0)');
console.log(`corpo.wasm ${(n1 / 1e6).toFixed(2)} MB, leitor.js ${(Buffer.byteLength(js) / 1024).toFixed(0)} KB (${(gzipSync(js, { level: 9 }).length / 1024).toFixed(0)} KB comprimido)`);
