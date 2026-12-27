// corpo_leitor.js: a oficina que lê a pose. Script comum (não é módulo) para rodar num Worker ou, se o navegador não deixar, na própria página.
// ferramentas/corpo.mjs junta aqui na frente o carregador e a biblioteca do MediaPipe e grava tudo em publico/corpo/leitor.js.
// Recebe a caixa corpo.wasm (motor e modelo), nunca pede arquivo nenhum e nunca manda nada para fora: só devolve 33 pontos.
(function () {
  const raiz = self, naOficina = typeof importScripts === 'function', N = 5; let pose = null, ultimo = 0, mini = null, conta = 0, luz = null;

  // A caixa: cabeçalho wasm de 8 bytes, uma seção custom chamada 'partiu' e, dentro dela, gzip com [tamanho do cabeçalho][cabeçalho JSON][bytes].
  async function abreCaixa(buffer) {
    const u8 = new Uint8Array(buffer); let i = 9; const leb = () => { let r = 0, s = 0, c; do { c = u8[i++]; r |= (c & 127) << s; s += 7; } while (c & 128); return r >>> 0; }; leb(); const n = leb();
    const b = await new Response(new Blob([u8.subarray(i + n)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), t = new DataView(b).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, t))), em = 4 + t;
    return Object.fromEntries(cab.partes.map(([nome, de, quanto]) => [nome, new Uint8Array(b, em + de, quanto)]));
  }

  async function abre(buffer) {
    const { motor, modelo } = await abreCaixa(buffer), { PoseLandmarker } = raiz.PartiuVisao;
    raiz.Module = { wasmBinary: motor, print() {}, printErr() {} };                       // o motor entra por aqui: ninguém busca o .wasm na rede
    const opcoes = (delegate) => ({ baseOptions: { modelAssetBuffer: modelo.slice(0), delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5, outputSegmentationMasks: false });
    // CPU de propósito: a placa de vídeo é do jogo. O leitor leve cabe folgado num núcleo ao lado.
    pose = await PoseLandmarker.createFromOptions({ wasmLoaderPath: '', wasmBinaryPath: 'corpo.wasm' }, opcoes('CPU'));
    // Primeira leitura no vazio, para o motor esquentar antes de a pessoa aparecer.
    const c = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(64, 48) : Object.assign(document.createElement('canvas'), { width: 64, height: 48 }); c.getContext('2d').fillRect(0, 0, 64, 48); try { le(c, 1); } catch { /* esquenta na primeira de verdade */ }
  }

  function clarao(img) {                                                                   // luz média do quadro, de 0 a 255, duas vezes por segundo
    if (conta++ % 14) return luz; try { mini ??= typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(16, 12) : Object.assign(document.createElement('canvas'), { width: 16, height: 12 }); const g = mini.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 16, 12); const d = g.getImageData(0, 0, 16, 12).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; luz = s / 192; } catch { luz = null; } return luz;
  }

  function le(img, t) {
    const antes = performance.now(), agora = Math.max(ultimo + 1, Math.round(t)); ultimo = agora; const claro = clarao(img), r = pose.detectForVideo(img, agora), L = r.landmarks?.[0], M = r.worldLandmarks?.[0]; let p = null, m = null;
    if (L) { p = new Float32Array(33 * N); L.forEach((q, i) => p.set([q.x, q.y, q.z, q.visibility ?? 1, q.presence ?? 1], i * N)); if (M) { m = new Float32Array(99); M.forEach((q, i) => m.set([q.x, q.y, q.z], i * 3)); } }
    r.close?.(); return { p, m, ms: performance.now() - antes, luz: claro };
  }

  if (!naOficina) { raiz.PartiuLeitor = { abre, le }; return; }
  raiz.onmessage = async ({ data: d }) => {
    if (d.tipo === 'abre') { const t = performance.now(); try { await abre(d.caixa); raiz.postMessage({ tipo: 'pronto', ms: performance.now() - t }); } catch (e) { raiz.postMessage({ tipo: 'erro', texto: String(e?.message ?? e).slice(0, 300) }); } }
    else if (d.tipo === 'quadro') { let r = {}; try { r = le(d.img, d.t); } catch (e) { r = { erro: String(e?.message ?? e).slice(0, 200) }; } d.img.close?.(); raiz.postMessage({ tipo: 'pose', n: d.n, ...r }, [r.p?.buffer, r.m?.buffer].filter(Boolean)); }
  };
})();
