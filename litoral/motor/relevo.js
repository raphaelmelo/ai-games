// O chao da Enseada: alturas, mascaras e consultas em JS; a malha em aneis; o material que veste areia, mata, pedra e cidade.
import { relevo as abreRelevo, imagem, existe } from './carrega.js';
import { criaMalha, malhaGLSL } from './malha.js';
import { ondasGLSL } from './ondas.js';

export async function carregaTerreno(K, renderer, luz, mundo, base = 'dados/') {
  const reduz = luz.nivel < 1, aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const [r, mA, mB, cor, corL, tipoL] = await Promise.all([abreRelevo(base + 'relevo.wasm', reduz), imagem(base + 'mascara_a.webp'), imagem(base + 'mascara_b.webp'), imagem(base + 'cor.webp'),
    imagem(base + 'cor_longe.webp').catch(() => null), imagem(base + 'tipo_longe.webp').catch(() => null)]);
  const A = r.altura, L = r.longe, M = r.margem, U = luz.uniforms, X0 = mundo.area.x0, Z0 = mundo.area.z0, LX = (mundo.area.nx - 1) * mundo.area.cel, LZ = (mundo.area.nz - 1) * mundo.area.cel, borda = Math.min(260, LX * .06), pm = 2 * mundo.area.cel, lx0 = L.x0, lz0 = L.z0, lado = L.nx * L.cel;
  const meia = o => { const t = new K.DataTexture(o.niveis[0].data, o.nx, o.nz, K.RedFormat, K.HalfFloatType); t.mipmaps = o.niveis; t.generateMipmaps = false; t.minFilter = o.niveis.length > 1 ? K.LinearMipmapLinearFilter : K.LinearFilter; t.magFilter = K.LinearFilter; t.needsUpdate = true; t.onUpdate = () => { o.niveis = null; }; return t; };
  const norm = o => { const t = new K.DataTexture(o.normal, o.nx, o.nz, K.RGFormat, K.UnsignedByteType); t.generateMipmaps = true; t.minFilter = K.LinearMipmapLinearFilter; t.magFilter = K.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; t.onUpdate = () => { o.normal = null; }; return t; };
  const cheio = v => Math.ceil(v / 512) * 512;
  const foto = (i, srgb) => { if (!i) return luz.preto; const w = cheio(i.width), h = cheio(i.height), tela = new OffscreenCanvas(w, h), g = tela.getContext('2d'); // completa ate multiplo de 512, repetindo a borda
    if (w > i.width) g.drawImage(i, i.width - 1, 0, 1, i.height, i.width, 0, w - i.width, i.height); if (h > i.height) { g.drawImage(i, 0, i.height - 1, i.width, 1, 0, i.height, i.width, h - i.height); g.drawImage(i, i.width - 1, i.height - 1, 1, 1, i.width, i.height, w - i.width, h - i.height); } g.drawImage(i, 0, 0);
    const t = new K.CanvasTexture(tela); t.wrapS = t.wrapT = K.ClampToEdgeWrapping; t.flipY = false; t.colorSpace = srgb ? K.SRGBColorSpace : K.NoColorSpace; t.generateMipmaps = true; t.minFilter = K.LinearMipmapLinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  // margem (r), distancia ate a linha de areia (g), distancia ao eixo da avenida da orla (b) e metros andados nela (a), numa textura so
  const costa = () => { const n = o => o?.niveis[0].data, a = n(M), b = n(r.praia), v = n(r.viad), w = n(r.vias), d = new Uint16Array(a.length * 4), longe = K.DataUtils.toHalfFloat(60); for (let i = 0, k = 0; i < a.length; i++) { d[k++] = a[i]; d[k++] = b ? b[i] : a[i] ^ 0x8000; d[k++] = v ? v[i] : longe; d[k++] = w ? w[i] : 0; } const t = new K.DataTexture(d, M.nx, M.nz, K.RGBAFormat, K.HalfFloatType); t.minFilter = t.magFilter = K.LinearFilter; t.needsUpdate = true; t.onUpdate = () => { M.niveis = r.praia = r.viad = r.vias = null; }; return t; };
  // terra distante: cor no rgb e, no alfa, o tipo (1 mata, .5 aberto, 0 cidade)
  const distante = () => { if (!corL || !tipoL) return null; const k = luz.nivel < 2 ? 2 : 1, w = corL.width / k, h = corL.height / k, g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); g.drawImage(tipoL, 0, 0, w, h); const q = g.getImageData(0, 0, w, h).data; g.drawImage(corL, 0, 0, w, h); const d = new Uint8Array(g.getImageData(0, 0, w, h).data.buffer); for (let i = 0; i < d.length; i += 4) d[i + 3] = Math.max(0, Math.min(255, 127.5 + (q[i + 1] - q[i + 2]) * .5));
    const t = new K.DataTexture(d, w, h, K.RGBAFormat, K.UnsignedByteType); t.colorSpace = K.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = K.LinearMipmapLinearFilter; t.magFilter = K.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; return t; };
  // copia das mascaras para as consultas em JS
  const le = i => { const c = new OffscreenCanvas(i.width, i.height).getContext('2d', { willReadFrequently: true }); c.drawImage(i, 0, 0); return { w: i.width, h: i.height, d: c.getImageData(0, 0, i.width, i.height).data }; };
  const pA = le(mA), pB = le(mB), canal = { areia: [pA, 0], mata: [pA, 1], rocha: [pA, 2], grama: [pB, 0], urbano: [pB, 1], rua: [pB, 2] };

  Object.assign(U, {
    uAltura: { value: meia(A) }, uNormal: { value: norm(A) }, uLonge: { value: meia(L) }, uNormalL: { value: norm(L) }, uMargem: { value: costa() },
    uMascA: { value: foto(mA) }, uMascB: { value: foto(mB) }, uCor: { value: foto(cor, true) }, uCorL: { value: distante() ?? luz.preto }, uTemLonge: { value: corL && tipoL ? 1 : 0 },
    uSup: { value: luz.preto }, uSupOn: { value: 0 }, uSupPasso: { value: 2 }, uCopaPerto: { value: 0 },
  });
  const f = (v, d = 1) => v.toFixed(d), VOLTA = 2 * (mundo.orla_passo ?? 64); // metros andados voltam a zero a cada duas passagens para a areia
  const glsl = `
  #ifndef TERRENO
  #define TERRENO
  uniform sampler2D uAltura,uNormal,uLonge,uNormalL,uMargem,uMascA,uMascB,uCor,uCorL; uniform float uTemLonge;
  float naArea(vec2 p){ vec2 a=min(p-vec2(${f(X0)},${f(Z0)}),vec2(${f(X0 + LX)},${f(Z0 + LZ)})-p); return smoothstep(8.,${f(borda)},min(a.x,a.y)); } // 1 na area detalhada
#ifdef SO_AREA
  float groundAt(vec2 p, float lod){ return textureLod(uAltura,((p-vec2(${f(X0)},${f(Z0)}))/${f(A.cel)}+.5)/vec2(${f(A.nx)},${f(A.nz)}),max(lod-${f(Math.log2(A.cel), 3)},0.)).r; }
#else
  float groundAt(vec2 p, float lod){ float k=naArea(p), h=0.; if(k>0.) h=textureLod(uAltura,((p-vec2(${f(X0)},${f(Z0)}))/${f(A.cel)}+.5)/vec2(${f(A.nx)},${f(A.nz)}),max(lod-${f(Math.log2(A.cel), 3)},0.)).r; if(k<1.) h=mix(textureLod(uLonge,((p-vec2(${f(lx0)},${f(lz0)}))/${f(L.cel)}+.5)/${f(L.nx)},max(lod-${f(Math.log2(L.cel), 3)},0.)).r,h,k); return h; } // lod: potencia de 2 da celula em metros
#endif
  float groundAt(vec2 p){ return groundAt(p,0.); }
  vec3 abreN(vec2 e){ e=e*2.-1.; e*=abs(e); return vec3(e.x,sqrt(max(1.-dot(e,e),.02)),e.y); }
#ifdef SO_AREA
  vec3 groundUp(vec2 p){ return abreN(texture(uNormal,((p-vec2(${f(X0)},${f(Z0)}))/${f(A.cel)}+.5)/vec2(${f(A.nx)},${f(A.nz)})).rg); }
#else
  vec3 groundUp(vec2 p){ float k=naArea(p); vec3 a=abreN(texture(uNormal,((p-vec2(${f(X0)},${f(Z0)}))/${f(A.cel)}+.5)/vec2(${f(A.nx)},${f(A.nz)})).rg), b=abreN(texture(uNormalL,((p-vec2(${f(lx0)},${f(lz0)}))/${f(L.cel)}+.5)/${f(L.nx)}).rg); return normalize(mix(b,a,k)); }
#endif
  float shoreAt(vec2 p){ return textureLod(uMargem,((p-vec2(${f(X0)},${f(Z0)}))/${f(M.cel)}+.5)/vec2(${f(M.nx)},${f(M.nz)}),0.).r; } // metros ate a agua, positivo em terra
  vec2 costaAt(vec2 p){ return textureLod(uMargem,((p-vec2(${f(X0)},${f(Z0)}))/${f(M.cel)}+.5)/vec2(${f(M.nx)},${f(M.nz)}),0.).rg; } // r igual a shoreAt; g metros ate a linha d'agua de areia, positivo no mar
  vec2 viaG=vec2(1.,0.); // para que lado fica o mar, no ultimo ponto perguntado a viaAt
  vec2 viaAt(vec2 p){ vec2 u=(p-vec2(${f(X0)},${f(Z0)}))/${f(M.cel)}, r=textureLod(uMargem,(u+.5)/vec2(${f(M.nx)},${f(M.nz)}),0.).ba; if(abs(r.x)>30.) return r; ivec2 i=ivec2(floor(u)); vec2 q=u-floor(u), a=texelFetch(uMargem,i,0).ba, b=texelFetch(uMargem,i+ivec2(1,0),0).ba, c=texelFetch(uMargem,i+ivec2(0,1),0).ba, d=texelFetch(uMargem,i+ivec2(1,1),0).ba; vec4 s=vec4(a.y,b.y,c.y,d.y); s+=${f(VOLTA)}*floor((s.x-s)/${f(VOLTA)}+.5);
    viaG=normalize(vec2(mix(b.x-a.x,d.x-c.x,q.y),mix(c.x-a.x,d.x-b.x,q.x))+1e-5); return vec2(mix(mix(a.x,b.x,q.x),mix(c.x,d.x,q.x),q.y),mix(mix(s.x,s.y,q.x),mix(s.z,s.w,q.x),q.y)); } // avenida da orla: metros ate o eixo (positivo para o mar) e metros andados, de -${f(VOLTA / 2, 0)} a ${f(VOLTA / 2, 0)}, repetindo. Conta feita a mao: a textura sozinha anda em degraus de 2 cm e a risca pintada tremeria
  vec2 mUV(vec2 p){ return ((p-vec2(${f(X0 + pm / 4, 2)},${f(Z0 + pm / 4, 2)}))/${f(pm)}+.5)/vec2(${f(cheio(pA.w))},${f(cheio(pA.h))}); }
  vec3 corSat(vec2 p){ return texture(uCor,(p-vec2(${f(X0)},${f(Z0)}))/vec2(${f(LX / cor.width * cheio(cor.width), 3)},${f(LZ / cor.height * cheio(cor.height), 3)})).rgb; }
  vec2 longeUV(vec2 p){ return (p-vec2(${f(lx0)},${f(lz0)}))/${f(lado)}; }
  vec4 maskAt(vec2 p){ return vec4(texture(uMascA,mUV(p)).rgb,texture(uMascB,mUV(p)).g); } // areia, mata, rocha, urbano
  vec2 maskB(vec2 p){ return texture(uMascB,mUV(p)).rb; } // grama, rua
  #endif
  `;
  luz.abertoGLSL = `uniform sampler2D uSup; uniform float uSupOn,uSupPasso; float ceuAberto(vec3 p){ if(uSupOn<.5) return 1.; vec2 u=(p.xz-uSombraQ.xy)*uSombraQ.zw; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) return 1.; float a=1.; for(int i=0;i<3;i++){ float r=float(i)*1.6+3.; a*=1.-.42*clamp((textureLod(uSup,u,r-log2(uSupPasso)).r-p.y)/(exp2(r)*1.6),0.,1.); } return a; }`;

  // consultas em JS
  const v = q => { const a = (q - 32768) / 250; return a * Math.abs(a); };
  const bil = (o, x, z, g) => { const X = Math.min(o.nx - 1.001, Math.max(0, (x - o.x0) / o.cel)), Z = Math.min(o.nz - 1.001, Math.max(0, (z - o.z0) / o.cel)), i = X | 0, j = Z | 0, a = X - i, b = Z - j, k = j * o.nx + i, q = o.q; return (g(q[k]) * (1 - a) + g(q[k + 1]) * a) * (1 - b) + (g(q[k + o.nx]) * (1 - a) + g(q[k + o.nx + 1]) * a) * b; };
  const dentro = (x, z) => { const a = Math.min(x - X0, z - Z0, X0 + LX - x, Z0 + LZ - z), t = Math.min(1, Math.max(0, (a - 8) / (borda - 8))); return t * t * (3 - 2 * t); };
  const altura = (x, z) => { const k = dentro(x, z); return k >= 1 ? bil(A, x, z, v) : k <= 0 ? bil(L, x, z, v) : bil(L, x, z, v) * (1 - k) + bil(A, x, z, v) * k; };
  const terreno = {
    glsl, dados: r, altura, area: { x0: X0, z0: Z0, x1: X0 + LX, z1: Z0 + LZ, lx: LX, lz: LZ, cel: A.cel }, mundo,
    normal(x, z, alvo = new K.Vector3()) { const e = 1.5; return alvo.set(altura(x - e, z) - altura(x + e, z), 2 * e, altura(x, z - e) - altura(x, z + e)).normalize(); },
    margem: (x, z) => bil(M, x, z, q => q * M.passo + M.base),
    mascara(nome, x, z) { const [p, c] = canal[nome], X = (x - X0 - pm / 4) / pm, Z = (z - Z0 - pm / 4) / pm; if (X < 0 || Z < 0 || X > p.w - 1.001 || Z > p.h - 1.001) return 0; const i = X | 0, j = Z | 0, a = X - i, b = Z - j, k = (j * p.w + i) * 4 + c, d = p.d, w = p.w * 4; return ((d[k] * (1 - a) + d[k + 4] * a) * (1 - b) + (d[k + w] * (1 - a) + d[k + w + 4] * a) * b) / 255; },
  };
  // menor e maior altura de um ladrilho, em piramide de quadras
  const pir = [A.quadras]; for (let q = pir[0]; q.nx > 1 || q.nz > 1;) { const X = q.nx + 1 >> 1, Z = q.nz + 1 >> 1, n = { nx: X, nz: Z, lado: q.lado * 2, mi: new Float32Array(X * Z).fill(1e9), ma: new Float32Array(X * Z).fill(-1e9) }; for (let j = 0; j < q.nz; j++) for (let i = 0; i < q.nx; i++) { const k = (j >> 1) * X + (i >> 1), p = j * q.nx + i; n.mi[k] = Math.min(n.mi[k], q.mi[p]); n.ma[k] = Math.max(n.ma[k], q.ma[p]); } pir.push(n); q = n; }
  const saida = [0, 0];
  terreno.faixa = (x, z, lado) => { // devolve [menor, maior]; fora da area, larga e segura
    if (x < X0 || z < Z0 || x + lado > X0 + LX || z + lado > Z0 + LZ) { saida[0] = -14; saida[1] = 1200; return saida; }
    let l = 0; while (l < pir.length - 1 && pir[l].lado < lado) l++; const q = pir[l], i0 = Math.floor((x - X0) / q.lado), i1 = Math.min(q.nx - 1, Math.floor((x + lado - X0) / q.lado)), j0 = Math.floor((z - Z0) / q.lado), j1 = Math.min(q.nz - 1, Math.floor((z + lado - Z0) / q.lado)); let a = 1e9, b = -1e9;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * q.nx + i; if (q.mi[k] < a) a = q.mi[k]; if (q.ma[k] > b) b = q.ma[k]; } saida[0] = a; saida[1] = b; return saida;
  };
  return terreno;
}
