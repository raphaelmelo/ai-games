// Aneis de ladrilhos em volta da camera: um desenho so, com os ladrilhos visiveis como instancias. Cada nivel tem o dobro da celula do anterior,
// e a passagem de um para o outro e continua: perto da borda os vertices escorregam para a grade mais larga antes que ela assuma.
const LADO = 32, METADE = 4; // celulas por ladrilho; ladrilhos do centro ate a borda do anel
export const malhaGLSL = `
  attribute vec4 aLad; // canto x, canto z, celula, nivel
  vec2 ladrilho(out float nivelLiso){ vec2 g=position.xz, p=aLad.xy+g*aLad.z; float T=aLad.z*${LADO}.; vec2 a=abs(p-uOlho.xz); float m=clamp((max(a.x,a.y)-2.15*T)/(.75*T),0.,1.); p-=fract(g*.5)*2.*aLad.z*m; nivelLiso=aLad.w+m; return p; }`;

// Ladrilho inteiro: 2.048 triangulos.
function cheio() {
  const n = LADO + 1, pos = new Float32Array(n * n * 3), idx = new Uint16Array(LADO * LADO * 6);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++) { pos[k++] = i; pos[k++] = 0; pos[k++] = j; }
  for (let j = 0, k = 0; j < LADO; j++) for (let i = 0; i < LADO; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if ((i + j) & 1) idx.set([a, c, b, b, c, d], k); else idx.set([a, c, d, a, d, b], k); k += 6; }
  return { pos, idx };
}
// Ladrilho liso, para onde nao ha relevo: a borda guarda todos os vertices (a costura com o vizinho continua fechada) e o miolo e quase vazio. 192 triangulos.
function liso() {
  const pos = [], idx = [], aneis = [[0, 32], [4, 6], [10, 2]].map(([r, q]) => { const l = LADO - 2 * r, p = l / q, v = [], poe = (x, z) => { v.push(pos.length / 3); pos.push(x, 0, z); }; for (let i = 0; i < q; i++) poe(r + i * p, r); for (let i = 0; i < q; i++) poe(r + l, r + i * p); for (let i = 0; i < q; i++) poe(r + l - i * p, r + l); for (let i = 0; i < q; i++) poe(r, r + l - i * p); return { v, q }; });
  // fecha o vao entre um anel e o de dentro como um ziper, lado por lado; y para cima pede sentido anti-horario visto do alto
  for (let k = 0; k + 1 < aneis.length; k++) { const A = aneis[k], B = aneis[k + 1]; for (let s = 0; s < 4; s++) { let i = 0, j = 0; const a = t => A.v[(s * A.q + t) % A.v.length], b = t => B.v[(s * B.q + t) % B.v.length]; while (i < A.q || j < B.q) if (j >= B.q || (i < A.q && (i + .5) / A.q <= (j + .5) / B.q)) { idx.push(a(i), b(j), a(i + 1)); i++; } else { idx.push(a(i), b(j), b(j + 1)); j++; } } }
  const c = pos.length / 3; pos.push(LADO / 2, 0, LADO / 2); const M = aneis.at(-1).v; for (let i = 0; i < M.length; i++) idx.push(M[i], c, M[(i + 1) % M.length]);
  return { pos: new Float32Array(pos), idx: new Uint16Array(idx) };
}

export function criaMalha(K, material, { cel, niveis, ox, oz, lim, plano = 99 }) {
  // lim(x0,z0,lado) devolve [menor, maior] altura do ladrilho, ou null para nao desenhar. plano: do nivel dado em diante vai o ladrilho liso
  const MAX = 640, faz = ({ pos, idx }, max) => { const geo = new K.InstancedBufferGeometry(), lad = new K.InstancedBufferAttribute(new Float32Array(max * 4), 4); lad.setUsage(K.DynamicDrawUsage); geo.setAttribute('position', new K.BufferAttribute(pos, 3)); geo.setIndex(new K.BufferAttribute(idx, 1)); geo.setAttribute('aLad', lad); geo.instanceCount = 0; const malha = new K.Mesh(geo, material); malha.frustumCulled = false; malha.matrixAutoUpdate = false; return { malha, geo, lad, n: 0 }; };
  const perto = faz(cheio(), MAX), longe = plano < niveis ? faz(liso(), MAX) : null, malha = perto.malha; if (longe) { longe.malha.name = 'mar longe'; malha.add(longe.malha); }
  const fr = new K.Frustum(), pv = new K.Matrix4(), cx = new Float64Array(niveis), cz = new Float64Array(niveis);
  const visivel = (x, z, L, a, b) => { for (const p of fr.planes) { const m = p.normal; if (m.x * (m.x > 0 ? x + L : x) + m.y * (m.y > 0 ? b : a) + m.z * (m.z > 0 ? z + L : z) + p.constant < 0) return false; } return true; };
  const fecha = o => { o.geo.instanceCount = o.n; o.malha.visible = o === perto || o.n > 0; if (!o.n) return; o.lad.clearUpdateRanges(); o.lad.addUpdateRange(0, o.n * 4); o.lad.needsUpdate = true; };
  return {
    malha, longe: longe?.malha ?? null,
    ordem(r) { malha.renderOrder = r; if (longe) longe.malha.renderOrder = r; return this; },
    atualiza(cam, chao = 0) {
      fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const { x, y, z } = cam.position; perto.n = 0; if (longe) longe.n = 0;
      const ini = Math.max(0, Math.min(niveis - 2, Math.floor(Math.log2(Math.max(1, (y - chao) / (150 * cel))))));
      for (let l = ini; l < niveis; l++) { const T = LADO * cel * 2 ** l; cx[l] = Math.round((x - ox) / (2 * T)) * 2; cz[l] = Math.round((z - oz) / (2 * T)) * 2; }
      for (let l = ini; l < niveis; l++) {
        const T = LADO * cel * 2 ** l, f = l > ini, bx = f ? cx[l - 1] / 2 - METADE / 2 : 0, bz = f ? cz[l - 1] / 2 - METADE / 2 : 0, s = l >= plano ? longe : perto, a = s.lad.array;
        for (let j = -METADE; j < METADE; j++) for (let i = -METADE; i < METADE; i++) {
          const I = cx[l] + i, J = cz[l] + j; if (f && I >= bx && I < bx + METADE && J >= bz && J < bz + METADE) continue;
          const X = ox + I * T, Z = oz + J * T, q = lim(X, Z, T); if (!q || !visivel(X, Z, T, q[0], q[1]) || s.n === MAX) continue;
          const o = s.n++ * 4; a[o] = X; a[o + 1] = Z; a[o + 2] = cel * 2 ** l; a[o + 3] = l;
        }
      }
      fecha(perto); if (longe) fecha(longe); return perto.n + (longe?.n ?? 0);
    },
  };
}
