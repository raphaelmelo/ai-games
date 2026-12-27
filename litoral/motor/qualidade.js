// Quem manda e a maquina. Tres decisoes, da mais lenta para a mais rapida:
// 1. nivel (0 a 3): muda textura, shader e quantidade de coisa; so vale no arranque. Sai do nome da placa mais uma prova de uns milissegundos, e fica lembrado.
// 2. escala: o tamanho em que a cena e desenhada (a tela e o texto continuam em resolucao cheia). Desce em menos de dois segundos quando engasga e sobe devagar quando sobra.
// 3. aperto: com a escala ja no piso e ainda lento, desliga raio de sol e encurta o alcance do detalhe; na proxima abertura comeca um nivel abaixo.
const CHAVE = 'partiu.qualidade.2', AREA = .85, DEGRAUS = 9, escalaDe = d => Math.round(AREA ** (d / 2) * 1000) / 1000; // cada degrau tira 15% dos pontos: 1, .92, .85, .78, .72, .67, .61, .57, .52
const lembra = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) ?? {}; } catch { return {}; } }, guarda = o => { try { localStorage.setItem(CHAVE, JSON.stringify({ ...lembra(), ...o })); } catch { /* sem memoria no navegador: comeca do padrao toda vez */ } };

// Prova: quanto tempo a placa leva para fazer 0,63 bilhao de contas (512 x 512 pontos, uns 2.400 passos cada). Placa integrada comum fica perto de 2 a 3 ms; dedicada, abaixo de 0,5; celular simples, de 4 a 12.
export function prova(gl) {
  const fecha = []; try {
    const faz = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float; ' + s); gl.compileShader(o); fecha.push(() => gl.deleteShader(o)); return o; }, p = gl.createProgram(); fecha.push(() => gl.deleteProgram(p));
    gl.attachShader(p, faz(gl.VERTEX_SHADER, 'void main(){ gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.); }')); gl.attachShader(p, faz(gl.FRAGMENT_SHADER, 'out vec4 o; void main(){ vec3 v=gl_FragCoord.xyx*.01; for(int i=0;i<80;i++) v=fract(v*1.37+v.yzx*.71+sin(v.zxy*3.1)); o=vec4(v,1.); }')); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const t = gl.createTexture(), f = gl.createFramebuffer(), va = gl.createVertexArray(), px = new Uint8Array(4); fecha.push(() => { gl.deleteTexture(t); gl.deleteFramebuffer(f); gl.deleteVertexArray(va); }); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 512, 512); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindVertexArray(va); gl.useProgram(p); gl.viewport(0, 0, 512, 512); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
    const roda = n => { const a = performance.now(); for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - a) / n; };
    let m = roda(1); if (m > 60) return m; for (let i = 0; i < 3; i++) m = Math.min(m, roda(4)); return m; // a primeira volta acorda a placa
  } catch { return null; } finally { for (const f of fecha) f(); }
}
export function nivelInicial(gl, { pedido = null, toque = false, foto = false, renderer = null } = {}) {
  if (pedido !== null) return pedido; if (foto) return 2; const m = lembra(); if (m.nivel >= 0 && m.nivel <= 3) return m.nivel;
  const e = gl.getExtension('WEBGL_debug_renderer_info'), placa = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); if (/swiftshader|llvmpipe|software|basic render/i.test(placa)) return 0;
  const fraca = /mali|adreno|powervr|videocore|intel.*(hd|uhd) graphics|gma|radeon.*(r[2-7]|vega [36]) graphics/i.test(placa), ms = prova(gl); renderer?.resetState(); const n = ms === null ? (toque || fraca ? 1 : 2) : ms > 14 ? 0 : toque || ms > 1.5 ? 1 : 2; guarda({ placa, ms: ms === null ? null : +ms.toFixed(2) }); return n; // celular nunca passa do 1: esquenta e baixa o relogio no meio do voo
}

export function criaQualidade({ nivel, aplica, foto = false, relogio = null, memoria = lembra, anota = guarda }) { // aplica({escala, amostras}) refaz os alvos
  const amostras = [0, 2, 4, 4][nivel], PISO = [8, 8, 7, 5][nivel], m = memoria();
  let d = foto ? 0 : Math.min(PISO, Math.max(0, m.nivel === nivel && m.degrau >= 0 ? m.degrau : nivel < 2 ? 1 : 1)), aperto = 0, alvo = 1000 / 60, t = 0, antes = 0, mudo = 0, espera = 5, teto = 0, tetoAte = 0, prazo = 30, liso = 0, ruim = 0, preso = 0, placaMs = null, jsMs = 0, media = alvo, subiu = null, travaDe = null, mudancas = 0; const v = [];
  const poe = (n, por) => { n = Math.min(PISO, Math.max(0, n)); if (n === d) return false; d = n; mudo = 4; v.length = 0; liso = ruim = 0; mudancas++; eu.motivo = por; aplica(eu.atual); anota({ nivel, degrau: d }); return true; };
  // o degrau que nao coube fica proibido por um tempo, que dobra a cada vez que ele falha de novo: e isso que impede o sobe e desce
  const naoCoube = x => { teto = x + 1; tetoAte = t + prazo; prazo = Math.min(150, prazo * 2); };
  function janela(T) { // uma decisao a cada 0,6 s, com a media sem os dois piores quadros: um engasgo solto nao rebaixa ninguem
    const o = v.slice().sort((a, b) => a - b), n = o.length, p = k => o[Math.min(n - 1, Math.floor(n * k))], corta = Math.min(2, n >> 3); media = o.slice(0, n - corta).reduce((a, b) => a + b, 0) / (n - corta); const razao = media / alvo, firme = p(.85) - p(.15) < 1.8; v.length = 0;
    const cpu = jsMs > .55 * alvo; // o gargalo e o JS: baixar resolucao nao adianta
    if (razao > 1.10) { ruim += T; liso = 0; } else { ruim = 0; liso = razao < 1.045 ? liso + T : 0; }
    if (subiu && t > subiu.ate) subiu = null; // a subida se firmou
    if (ruim >= 1.1 || (razao > 1.5 && ruim > 0)) {
      if (subiu) { subiu = null; naoCoube(d); poe(d + 1, 'nao aguentou a subida'); return; }
      if (cpu && aperto < 2) { aperto++; ruim = 0; mudo = 4; eu.motivo = 'js pesado'; return; }
      if (d < PISO) { if (firme && travaDe === null && Math.abs(media - 33.3) < 1.3) travaDe = d; const k = placaMs ? placaMs / (alvo * .84) : razao * 1.03; if (t > 8) naoCoube(d); poe(d + Math.min(4, Math.max(1, Math.ceil(Math.log(k) / Math.log(1 / AREA)))), 'lento'); return; }
      if (firme && travaDe !== null && Math.abs(media - 33.3) < 1.3 && !(placaMs > 20)) { alvo = 1000 / 30; const volta = travaDe; travaDe = null; preso = 0; teto = 0; tetoAte = 0; prazo = 30; poe(volta, 'tela travada em 30'); return; } // economia de bateria: o navegador so da 30 por segundo, e baixar nao muda nada. Fica em 30 com imagem boa
      preso += ruim; ruim = 0; if (preso > 3 && aperto < 2) { aperto++; preso = 0; mudo = 4; eu.motivo = 'no piso e lento'; } else if (preso > 8 && nivel > 0) { anota({ nivel: nivel - 1, degrau: 2 }); preso = -1e9; }
    } else if (liso > espera && d > 0 && (d > teto || t > tetoAte)) { if (placaMs && placaMs / AREA > alvo * .90) { liso = 0; return; } /* o relogio da placa diz que nao cabe */ if (poe(d - 1, 'sobra')) subiu = { ate: t + 4 }; }
    else if (liso > espera * 3 && d === 0 && aperto > 0 && jsMs < .3 * alvo) { aperto--; liso = 0; }
  }
  const eu = {
    get atual() { return { escala: escalaDe(d), amostras }; }, get degrau() { return d; }, get aperto() { return aperto; }, get alcance() { return [1, .78, .60][aperto]; }, get ms() { return media; }, get placa() { return placaMs; }, get alvo() { return alvo; }, get mudancas() { return mudancas; }, motivo: '', nivel,
    passa(agora, js = 0) { // uma vez por quadro
      const dt = agora - antes; antes = agora; if (foto || dt <= 0) return; if (dt > 250) { v.length = 0; mudo = 3; return; } // aba escondida, carga ou pausa nao contam
      t += dt / 1000; jsMs += (js - jsMs) * .05; const g = relogio?.le(); if (g > 0) placaMs = placaMs === null ? g : placaMs + (g - placaMs) * .2; if (mudo > 0) { mudo--; return; } v.push(dt); let s = 0; for (const q of v) s += q; if (s >= 600 && v.length >= 8) janela(s / 1000);
    },
    // Com a cena pronta e a tela de abertura ainda na frente: desenha tres quadros, espera a placa e ja comeca no tamanho certo.
    largada(desenha, gl) { if (foto) return; const px = new Uint8Array(4); let ms = 1e9; for (let i = 0; i < 3; i++) { const a = performance.now(), js = desenha() ?? 0; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const d_ = performance.now() - a - js * .5; if (i || d_ > 150) ms = Math.min(ms, d_); if (d_ > 150) break; } eu.partida = +ms.toFixed(1); const k = ms / (alvo * .72); let n = d; if (k > 1) n = d + Math.ceil(Math.log(k) / Math.log(1 / AREA)); else if (k < .6) n = d - Math.floor(Math.log(1 / k) / Math.log(1 / AREA) * .6); poe(n, 'largada'); mudancas = 0; },
  };
  return eu;
}
// Relogio da propria placa, quando o navegador deixa (Chrome e Edge no computador). Uma medida a cada poucos quadros; nunca espera por ela.
export function relogioDaPlaca(gl) {
  const x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!x) return null; let q = null, aberto = false, n = 0;
  return { comeca() { if (q || ++n % 4) return; q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); aberto = true; }, termina() { if (aberto) { gl.endQuery(x.TIME_ELAPSED_EXT); aberto = false; } }, le() { if (!q || aberto || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return 0; const ms = gl.getParameter(x.GPU_DISJOINT_EXT) ? 0 : gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); q = null; return ms; } };
}
