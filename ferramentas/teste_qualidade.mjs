// Prova do nivel automatico sem placa: cada linha e uma maquina de mentira (custo fixo + custo por ponto, tela com sincronia vertical, tremor, calor) e 90 s de voo.
// Confere que a escala acha o lugar depressa, que o quadro fica liso e que ela nao fica subindo e descendo. Uso: node ferramentas/teste_qualidade.mjs
import { criaQualidade } from '../litoral/motor/qualidade.js';
let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
const MAQ = [ // nome, nivel, fixo ms, por ponto ms (em escala 1), hz, js ms, o que mais
  ['dedicada 60 Hz', 2, 1, 4, 60, 2], ['dedicada em tela de 144', 2, 1, 4, 144, 2], ['integrada boa (Iris Xe)', 2, 3, 17, 60, 4], ['integrada boa, relogio da placa', 2, 3, 17, 60, 4, { relogio: 1 }], ['integrada comum (UHD), nivel 1', 1, 3, 26, 60, 4], ['no limite exato', 2, 2, 14.4, 60, 3], ['celular medio 60 Hz', 1, 3, 20, 60, 7], ['celular em tela de 120', 1, 3, 13, 120, 6],
  ['celular que esquenta', 1, 3, 12, 60, 6, { calor: 1.9 }], ['iPhone em economia (30 fixo)', 1, 2, 6, 30, 5], ['fraca demais', 1, 8, 90, 60, 9], ['js pesado', 2, 2, 5, 60, 19], ['engasgo solto a cada 4 s', 2, 1, 6, 60, 3, { engasgo: 1 }], ['cidade pesa, mar alivia', 2, 3, 15, 60, 4, { cena: 1 }] ];
let falhas = 0; console.log('maquina'.padEnd(36), 'escala final  mudancas (depois de 20 s)  acomoda em  quadros/s 20 a 90 s  aperto');
for (const [nome, nivel, fixo, ponto, hz, js, x = {}] of MAQ) {
  let mem = {}, t = 0, gpu = 0, muda = [], fps = [], alc = 1; const T = 1000 / hz, q = criaQualidade({ nivel, aplica: () => muda.push(t / 1000), memoria: () => mem, anota: o => { mem = { ...mem, ...o }; }, relogio: x.relogio ? { le: () => (r() < .25 ? gpu : 0) } : null });
  while (t < 90000) { const calor = x.calor ? 1 + (x.calor - 1) * Math.min(1, Math.max(0, (t - 25000) / 20000)) : 1, cena = x.cena ? (Math.sin(t / 7000) > 0 ? 1.35 : .8) : 1; alc = q.alcance; gpu = (fixo * (.6 + .4 * alc) + ponto * q.atual.escala ** 2 * cena) * calor * (.96 + .08 * r()); const J = js * alc * (.9 + .2 * r()); let dt = Math.max(gpu, J); if (x.engasgo && Math.floor(t / 4000) !== Math.floor((t + 20) / 4000)) dt += 70; dt = Math.ceil((dt - .35) / T) * T + (r() - .5) * .8; t += dt; q.passa(t, J); if (t > 20000) fps.push(dt); }
  const tarde = muda.filter(m => m > 20).length, media = 1000 / (fps.reduce((a, b) => a + b, 0) / fps.length), quer = hz === 30 ? 29 : /demais/.test(nome) ? 24 : 54, ok = media >= quer && tarde <= (x.calor || x.cena ? 9 : 5); if (!ok) falhas++;
  console.log(nome.padEnd(36), String(q.atual.escala).padEnd(13), String(muda.length).padStart(4), `(${tarde})`.padEnd(22), `${(muda.filter(m => m <= 20).at(-1) ?? 0).toFixed(1)} s`.padEnd(11), media.toFixed(1).padStart(6), ' '.repeat(12), q.aperto, ok ? '' : '  <<< FALHOU', mem.nivel < nivel ? '(proxima vez: nivel ' + mem.nivel + ')' : '');
}
console.log(falhas ? `${falhas} falha(s)` : 'todas acomodam'); process.exit(falhas ? 1 : 0);
