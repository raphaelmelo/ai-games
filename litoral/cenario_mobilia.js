// Registro unico do mobiliario: cada molde entra magro e parado (sempre la, gravado em poucos lances) e rico por instancia (so perto da camera, por fora do magro).
// Orla, Maluf, rede eletrica e frente da cidade poem aqui; no fim sai tudo em poucas chamadas de desenho.
import { grava, geometria, materialMovel } from './cenario_pecas.js';
import { criaLotes, saidaDeLote } from './cenario_lotes.js';
import { fatia } from './cenario_fatia.js';
const TAU = Math.PI * 2, volta = a => ((a % TAU) + TAU) % TAU;

export function criaMobilia(ctx) {
  const { K, luz } = ctx, leve = luz.nivel < 2, moldes = new Map(), inst = [], grupoDe = [], fixos = [], numeros = { instancias: 0, triFixo: 0, quadro: null };
  const o = {
    numeros, moldes,
    // rico e magro: pecas fechadas. k1: que parte do alcance usa; meio: altura do centro
    molde(nome, rico, magro = null, { k1 = 1, meio = .5 } = {}) { moldes.set(nome, { i: moldes.size, nome, rico, magro, k1, meio }); return o; },
    // sem: sorteio de 0 a 1 da peca (cor, encardido, hora de acender). gordo: o magro fica um tico menor, para o rico sempre cobrir
    poe(nome, x, y, z, ang, sem = .5, { gordo = .97, ey = 1, longe = true, v = null } = {}) { const m = moldes.get(nome), q = v ?? Math.floor(sem * 511.99); inst.push(x, y, z, volta(ang) + q * 8); grupoDe.push(m.i); if (longe && m.magro) fixos.push({ g: m.magro, x, y, z, ang, ex: gordo, ez: gordo, ey, sem: q / 512 }); return q / 512; },
    fixo(q) { fixos.push(q); return o; },
    inst_: { inst, tipos: grupoDe }, fixos_: fixos,
    async fecha(grupo, sopra = async () => {}) {
      const matF = o.material = materialMovel(K, luz), matP = materialMovel(K, luz, { inst: true, lado: K.DoubleSide }); // tudo o que e parado vai num lance so de vertices, cortado em quadras com a miudeza no fim: de longe ela some
      if (fixos.length) { const g = grava(fixos); await sopra(); const f = fatia(K, geometria(K, g), matF, { lado: leve ? 330 : 240, corta: leve ? [[.12, 60], [.32, 170], [.7, 420]] : [[.12, 110], [.32, 300], [.7, 700]], nome: 'mobilia fixa' }); for (const m of f.malhas) grupo.add(m); numeros.triFixo = g.tri; o.quadras = f; await sopra(); }
      const L = [...moldes.values()]; numeros.instancias = grupoDe.length; numeros.moldes = Object.fromEntries(L.map(m => [m.nome, [m.rico.tri, m.magro?.tri ?? 0]])); if (!grupoDe.length) return o;
      const lotes = criaLotes(K, { inst: new Float32Array(inst), grupo: Uint8Array.from(grupoDe), grupos: L.length, lado: 30, sobe: 5, desce: 1 }), saidas = L.map(m => { const s = saidaDeLote(K, geometria(K, m.rico), matP, 48); s.malha.name = m.nome + ' perto'; s.meio = m.meio; s.k1 = m.k1; grupo.add(s.malha); return s; }), ate = leve ? 34 : 68, ult = new Float64Array(7).fill(1e9), dir = new K.Vector3(); o.saidas = saidas; await sopra();
      o.atualiza = cam => { const p = cam.position; cam.getWorldDirection(dir); if ((p.x - ult[0]) ** 2 + (p.y - ult[1]) ** 2 + (p.z - ult[2]) ** 2 < 1 && dir.x * ult[3] + dir.y * ult[4] + dir.z * ult[5] > .9998 && ult[6] === cam.fov) return; ult[0] = p.x; ult[1] = p.y; ult[2] = p.z; ult[3] = dir.x; ult[4] = dir.y; ult[5] = dir.z; ult[6] = cam.fov; const s = lotes.olha(cam, 4); lotes.peneira(cam, s, 0, ate, saidas, 2.5); o.quadras?.atualiza(cam); let t = 0, n = 0; for (const q of saidas) { q.fecha(); t += q.n * q.tri; n += q.n; } numeros.quadro = { perto: n, tri: t }; };
      return o;
    },
    atualiza() {},
  };
  return o;
}
