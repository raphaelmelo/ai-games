// Ruidos: trecho GLSL sem repeticao (hash inteiro, igual em toda placa) e texturas que se repetem sem emenda.
export const ruidoGLSL = `
#ifndef RUIDO
#define RUIDO
uvec2 emb(ivec2 i){ uvec2 q=uvec2(i)*uvec2(1597334677u,3812015801u); uint h=(q.x^q.y)*1597334677u; h^=h>>15; h*=2246822519u; h^=h>>13; return uvec2(h,h*3266489917u); }
float dado1(ivec2 i){ return float(emb(i).x>>8)*5.9604645e-8; }
vec4 dado4(ivec2 i){ uvec2 h=emb(i); return vec4(float(h.x&65535u),float(h.x>>16),float(h.y&65535u),float(h.y>>16))*1.5259022e-5; }
float vale(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); uvec2 q=uvec2(ivec2(i))*uvec2(1597334677u,3812015801u); uvec4 h=uvec2(q.x,q.x+1597334677u).xyxy^uvec2(q.y,q.y+3812015801u).xxyy; h*=1597334677u; h^=h>>15; h*=2246822519u; h^=h>>13; vec4 v=vec4(h>>8)*5.9604645e-8; vec2 m=mix(v.xz,v.yw,f.x); return mix(m.x,m.y,f.y); } // os mesmos numeros de dado1 nas quatro quinas, com metade das contas
float fbm(vec2 p, int n){ float a=.5,s=0.,t=0.; for(int i=0;i<n;i++){ s+=a*vale(p); t+=a; a*=.5; p=mat2(.8,.6,-.6,.8)*p*2.03+17.3; } return s/t; }
#endif
`;

// Folha de 512 que se repete: r manchas largas (fbm), g sombra de nuvem vista de cima (um ladrilho de 2,3 km; mora aqui para nao gastar uma textura em cada material), b grao fino, a riscos (cristas)
export function folhaDeRuido(K, desenha) {
  const alvo = new K.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: K.LinearMipmapLinearFilter, magFilter: K.LinearFilter, wrapS: K.RepeatWrapping, wrapT: K.RepeatWrapping }), nuvem = mapaDeNuvem(K);
  desenha(alvo, `${ruidoGLSL} varying vec2 vUv; uniform sampler2D uN;
  float d1(ivec2 i, int n){ return dado1(ivec2(((i.x%n)+n)%n,((i.y%n)+n)%n)); }
  float vl(vec2 p, int n){ vec2 i=floor(p), f=p-i; ivec2 k=ivec2(i); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(d1(k,n),d1(k+ivec2(1,0),n),f.x),mix(d1(k+ivec2(0,1),n),d1(k+ivec2(1,1),n),f.x),f.y); }
  float fb(vec2 u, int n, int o){ float a=.5,s=0.,t=0.; for(int i=0;i<o;i++){ s+=a*vl(u*float(n)+float(i)*3.7*0.,n); t+=a; a*=.5; n*=2; } return s/t; }
  void main(){ vec2 u=vUv; float r=fb(u,5,6), g=fb(u,64,3), cr=0.,a=.55; int n=7; for(int i=0;i<5;i++){ float v=1.-abs(vl(u*float(n),n)*2.-1.); cr+=a*v*v; a*=.5; n*=2; }
    gl_FragColor=vec4(r,texture(uN,u).r,g,clamp(cr,0.,1.)); }`, { uN: { value: nuvem } });
  nuvem.dispose(); return alvo.texture;
}

// Espuma do mar numa folha de 512 que se repete. r: renda. O ultimo fio a sumir vale 1; cortar em 1-e deixa e% coberto: primeiro furos redondos de todos os tamanhos, depois uma teia ligada que afina ate sumir.
// g b: inclinacao dos tufos. a: altura dos tufos. A teia e um Voronoi com raio (cada furo empurra o vizinho); COBRE e a curva acumulada dela, medida fora daqui, para a cobertura sair certa.
const COBRE = [0, .0007, .0045, .0122, .0233, .0378, .0555, .0759, .0995, .1253, .1522, .1799, .2094, .2403, .2732, .3077, .3463, .3910, .4462, .5148, .6050, .7250, .8815, .9906, 1], F0 = -.0318, F1 = 1.0550;
export function folhaDeEspuma(K, desenha) {
  const op = { depthBuffer: false, wrapS: K.RepeatWrapping, wrapT: K.RepeatWrapping }, cru = new K.WebGLRenderTarget(512, 512, { ...op, type: K.HalfFloatType, minFilter: K.NearestFilter, magFilter: K.NearestFilter, generateMipmaps: false });
  const alvo = new K.WebGLRenderTarget(512, 512, { ...op, generateMipmaps: true, minFilter: K.LinearMipmapLinearFilter, magFilter: K.LinearFilter, anisotropy: 4 });
  desenha(cru, `${ruidoGLSL} varying vec2 vUv; const float C[${COBRE.length}]=float[${COBRE.length}](${COBRE.map(v => v.toFixed(4)).join(',')}); vec4 H(ivec2 i, int n, int s){ return dado4(ivec2(((i.x%n)+n)%n+s*131,((i.y%n)+n)%n+s*57)); }
  float vl(vec2 u, int n, int s){ vec2 p=u*float(n), i=floor(p), f=p-i; ivec2 k=ivec2(i); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(H(k,n,s).x,H(k+ivec2(1,0),n,s).x,f.x),mix(H(k+ivec2(0,1),n,s).x,H(k+ivec2(1,1),n,s).x,f.x),f.y); }
  float fb(vec2 u, int n, int o, int s){ float a=.5,S=0.,t=0.; for(int i=0;i<o;i++){ S+=a*vl(u,n,s+i); t+=a; a*=.5; n*=2; } return S/t*2.-1.; }
  float dome(vec2 u, int n, int s){ vec2 p=u*float(n), i=floor(p); float a=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 k=ivec2(i)+ivec2(x,y); vec4 h=H(k,n,s); a=min(a,length(vec2(k)+.1+.8*h.xy-p)); } return 1.-min(a*a*1.5,1.); }
  void furos(vec2 w, int n, int s, float r0, float r1, float q, inout vec3 m){ vec2 p=w*float(n), i=floor(p); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 k=ivec2(i)+ivec2(x,y); vec4 h=H(k,n,s); float r=r0+(r1-r0)*pow(h.z,q), d=length(vec2(k)+h.xy-p)/float(n)-r; if(d<m.x) m=vec3(d,m.x,r); else m.y=min(m.y,d); } } // m: distancia a beira do furo mais perto e do segundo, raio do primeiro
  void main(){ vec2 u=vUv, w=u+.045*vec2(fb(u,4,3,3),fb(u,4,3,9))+.013*vec2(fb(u,17,2,40),fb(u,17,2,47))+.004*vec2(fb(u,61,2,70),fb(u,61,2,77)), t=u+.018*vec2(fb(u,9,3,21),fb(u,9,3,27)); vec3 m=vec3(9.,9.,1.);
    furos(w,5,1,.030,.092,1.,m); furos(w,12,2,.012,.040,1.4,m); furos(w,27,3,.004,.014,1.5,m);
    float F=.62*clamp(1.+m.x/m.z,0.,1.)+.38*(1.-clamp((m.y-m.x)/.030,0.,1.))+.075*fb(u,6,3,60)+.03*fb(u,47,2,64), q=clamp((F-(${F0.toFixed(4)}))/${(F1 - F0).toFixed(4)},0.,1.)*${(COBRE.length - 1).toFixed(1)}; int k=min(int(q),${COBRE.length - 2});
    gl_FragColor=vec4(mix(C[k],C[k+1],q-float(k)),.52*dome(t,9,31)+.29*dome(t,21,32)+.19*dome(t,47,33),0.,1.); }`);
  desenha(alvo, `precision highp float; uniform sampler2D uA; varying vec2 vUv; float t(ivec2 q){ return texelFetch(uA,q&511,0).g; }
  void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 a=texelFetch(uA,q,0); gl_FragColor=vec4(a.r,.5+vec2(t(q+ivec2(1,0))-t(q-ivec2(1,0)),t(q+ivec2(0,1))-t(q-ivec2(0,1)))*(256./90.),a.g); }`, { uA: { value: cru.texture } });
  cru.dispose(); return alvo.texture;
}
export const tufoGLSL = 'vec2 tufo(vec4 e, float lado){ return (e.gb-.5)*(90./lado); }'; // inclinacao de verdade, para um ladrilho com lado em metros

// Sombra de nuvem no chao e no mar: poucas manchas largas (120 a 350 m) de borda macia, num ladrilho de 2,3 km que o vento carrega
function mapaDeNuvem(K) {
  const n = 256, L = 2300, a = new Uint8Array(n * n), bolas = []; let s = 7331; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const centros = [[.13, .21, 1.05], [.58, .10, .62], [.86, .47, .95], [.36, .62, .70], [.70, .83, 1.10], [.08, .86, .55]]; // posicoes a mao: longe umas das outras
  for (const [x, y, t] of centros) for (let k = 0; k < 6; k++) { const f = r() * 6.2832, d = Math.sqrt(r()) * 105 * t; bolas.push([x * L + Math.cos(f) * d * 1.5, y * L + Math.sin(f) * d, (48 + 62 * r()) * t]); }
  const g = (i, j, m) => { let h = Math.imul((i % m + m) % m, 374761393) ^ Math.imul((j % m + m) % m, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }, v = (x, y, m) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, w = y - j; f *= f * (3 - 2 * f); w *= w * (3 - 2 * w); return (g(i, j, m) * (1 - f) + g(i + 1, j, m) * f) * (1 - w) + (g(i, j + 1, m) * (1 - f) + g(i + 1, j + 1, m) * f) * w; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const wx = (v(i / 16, j / 16, 16) - .5) * 90, wy = (v(i / 16 + 7, j / 16, 16) - .5) * 90, x = i / n * L + wx, y = j / n * L + wy; let soma = 0; for (const b of bolas) { let dx = Math.abs(x - b[0]) % L, dy = Math.abs(y - b[1]) % L; dx = Math.min(dx, L - dx); dy = Math.min(dy, L - dy); soma += Math.exp(-(dx * dx + dy * dy) / (b[2] * b[2])); } const t = Math.min(1, Math.max(0, (soma + (v(i / 6, j / 6, 43) - .5) * .22 - .42) / .85)); a[j * n + i] = 255 * t * t * (3 - 2 * t); }
  const t = new K.DataTexture(a, n, n, K.RedFormat, K.UnsignedByteType); t.wrapS = t.wrapT = K.RepeatWrapping; t.minFilter = K.LinearMipmapLinearFilter; t.magFilter = K.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
