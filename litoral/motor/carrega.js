// Baixa e abre os dados. O que pesa (relevo de 12 milhoes de pontos) abre num Worker; se o Worker for proibido, abre aqui mesmo.

const miolo = u8 => { // pula o cabecalho wasm e o nome da secao; sobra o gzip
  let i = 9;
  const leb = () => { let r = 0, s = 0, c; do { c = u8[i++]; r |= (c & 127) << s; s += 7; } while (c & 128); return r >>> 0; };
  leb(); const n = leb(); return u8.subarray(i + n);
};
const infla = u8 => new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

export async function caixa(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const b = await infla(miolo(new Uint8Array(await r.arrayBuffer()))), n = new DataView(b).getUint32(0, true);
  return { cab: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), dados: b, em: 4 + n };
}

export const imagem = url => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error(url)); i.src = url; });
export const existe = url => fetch(url).then(r => (r.ok ? r : null), () => null);

// Roda inteira dentro do Worker: nao pode enxergar nada de fora.
function oficina() {
  const plano = (b, em, nx, nz) => { // desfaz o preditor de plano
    const n = nx * nz, lo = new Uint8Array(b, em, n), hi = new Uint8Array(b, em + n, n), q = new Uint16Array(n);
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0, soma = 0; i < nx; i++, k++) {
      const z = lo[k] | hi[k] << 8; soma += (z >>> 1) ^ -(z & 1); q[k] = soma + (j ? q[k - nx] : 0);
    }
    return q;
  };
  const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer), base = new Uint16Array(512), desl = new Uint8Array(512);
  for (let i = 0; i < 256; i++) { const e = i - 127; const [b, d] = e < -27 ? [0, 24] : e < -14 ? [0x400 >> (-e - 14), -e - 1] : e <= 15 ? [(e + 15) << 10, 13] : [0x7c00, 24]; base[i] = b; base[i | 256] = b | 0x8000; desl[i] = desl[i | 256] = d; }
  const meio = v => { f32[0] = v; const f = u32[0], e = f >>> 23 & 511; return base[e] + ((f & 0x7fffff) >> desl[e]); };
  const piramide = (a, nx, nz, niveis) => { // media 2x2 em cada nivel, para o relevo distante nao tremer
    const saida = []; let w = nx, h = nz;
    for (let l = 0; ; l++) {
      const m = new Uint16Array(w * h); for (let k = 0; k < m.length; k++) m[k] = meio(a[k]);
      saida.push({ data: m, width: w, height: h }); if ((w === 1 && h === 1) || l === niveis) return saida;
      const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), b = new Float32Array(W * H);
      for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) { const x = Math.min(w - 1, 2 * i + 1), y = Math.min(h - 1, 2 * j + 1), p = 2 * j * w + 2 * i; b[k] = (a[p] + a[2 * j * w + x] + a[y * w + 2 * i] + a[y * w + x]) / 4; }
      a = b; w = W; h = H;
    }
  };
  const normais = (a, nx, nz, cel) => { // raiz com sinal: guarda bem a inclinacao minima da areia
    const n = new Uint8Array(nx * nz * 2), tab = new Uint8Array(4097); for (let i = 0; i <= 4096; i++) { const v = i / 2048 - 1; tab[i] = Math.round((Math.sign(v) * Math.sqrt(Math.abs(v)) * .5 + .5) * 255); }
    const c2 = 2 * cel;
    for (let j = 0, k = 0; j < nz; j++) { const s = j ? nx : 0, d = j < nz - 1 ? nx : 0;
      for (let i = 0; i < nx; i++, k++) { const gx = (a[k - (i ? 1 : 0)] - a[k + (i < nx - 1 ? 1 : 0)]) / c2, gz = (a[k - s] - a[k + d]) / c2, q = 2048 / Math.sqrt(1 + gx * gx + gz * gz); n[2 * k] = tab[(gx * q + 2048.5) | 0]; n[2 * k + 1] = tab[(gz * q + 2048.5) | 0]; } }
    return n;
  };
  return ({ dados, em, cab }, reduz) => {
    const s = {}; let p = em;
    for (const c of cab.camadas) {
      let q = plano(dados, p, c.nx, c.nz), { nx, nz, cel } = c; p += nx * nz * 2;
      if (c.nome === 'altura' && reduz) { const X = nx + 1 >> 1, Z = nz + 1 >> 1, r = new Uint16Array(X * Z); for (let j = 0; j < Z; j++) for (let i = 0; i < X; i++) r[j * X + i] = q[2 * j * nx + 2 * i]; q = r; nx = X; nz = Z; cel *= 2; }
      if (c.nome === 'altura') { // completa ate multiplo de 512 celulas, repetindo a borda: assim cada nivel da piramide cai exatamente no lugar
        const X = Math.ceil(nx / 512) * 512, Z = Math.ceil(nz / 512) * 512, r = new Uint16Array(X * Z);
        for (let j = 0; j < Z; j++) { const l = Math.min(j, nz - 1) * nx; r.set(q.subarray(l, l + nx), j * X); r.fill(q[l + nx - 1], j * X + nx, (j + 1) * X); }
        q = r; nx = X; nz = Z;
      }
      const a = new Float32Array(nx * nz);
      if (c.passo) for (let k = 0; k < a.length; k++) a[k] = q[k] * c.passo + c.base; else for (let k = 0; k < a.length; k++) { const v = (q[k] - 32768) / cab.raiz; a[k] = v * Math.abs(v); }
      const o = s[c.nome] = { nx, nz, cel, x0: c.x0, z0: c.z0, passo: c.passo, base: c.base, q, niveis: piramide(a, nx, nz, c.passo ? 0 : 99) };
      if (!c.passo) o.normal = normais(a, nx, nz, cel);
      if (c.nome === 'altura') { // menor e maior altura por quadra de 32 celulas: descarta ladrilho escondido sem perguntar a placa
        const B = 32 / (reduz ? 2 : 1), X = Math.ceil(nx / B), Z = Math.ceil(nz / B), mi = new Float32Array(X * Z).fill(1e9), ma = new Float32Array(X * Z).fill(-1e9);
        for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { const b = (j / B | 0) * X + (i / B | 0); if (a[k] < mi[b]) mi[b] = a[k]; if (a[k] > ma[b]) ma[b] = a[k]; }
        o.quadras = { nx: X, nz: Z, lado: B * cel, mi, ma };
      }
    }
    return s;
  };
}

export async function relevo(url, reduz) {
  const c = await caixa(url);
  try {
    const w = new Worker(URL.createObjectURL(new Blob([`const f=(${oficina})();onmessage=e=>{const s=f(e.data[0],e.data[1]),t=[];for(const k in s){t.push(s[k].q.buffer);for(const n of s[k].niveis)t.push(n.data.buffer);if(s[k].normal)t.push(s[k].normal.buffer)}postMessage(s,t)}`], { type: 'text/javascript' })));
    return await new Promise((ok, erro) => { w.onmessage = e => { ok(e.data); w.terminate(); }; w.onerror = e => { e.preventDefault?.(); erro(new Error('worker')); }; w.postMessage([c, reduz]); });
  } catch (e) { return oficina()(c, reduz); }
}
