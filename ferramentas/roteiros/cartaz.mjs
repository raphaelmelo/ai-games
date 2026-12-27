// Roteiro do cartaz vivo da abertura: três planos em laço. Quem filma é ferramentas/filma.mjs; quem revela e monta é ferramentas/revela.py.
// proa 0 olha para o oeste (Maluf), 90 para a terra, 180 para o leste (Península), -90 para o mar. O sol da hora dourada está em -11 graus.
export default {
  qps: 24, semente: 2027, url: 'nivel=2',
  formatos: { deitado: [1280, 720], em_pe: [720, 1280] },
  planos: {
    // HERÓI: a rampa do Maluf contra o sol, lente rente ao capim, o pano aceso como vitral.
    heroi: {
      dura: 3.9, T: 14, t: 52, antes: 2, voo: 'rampa', ev: 0,
      camera: { base: 'piloto', chao: .35, mao: .35, chaves: [{ s: 0, de: [1.6, -.75, -6.4], para: [-.6, 1.9, 0], lente: 62 }, { s: 3.9, de: [1.35, -.7, -5.7], para: [-.55, 1.9, 0], lente: 62 }] },
      em_pe: { camera: { chaves: [{ s: 0, de: [.8, -.75, -8.2], para: [0, 3.2, 0], lente: 72 }, { s: 3.9, de: [.7, -.7, -7.4], para: [0, 3.2, 0], lente: 72 }] } },
    },
  },
};
