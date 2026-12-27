// Nada pela primeira vez no meio do voo. O navegador so compila um programa, sobe uma malha ou uma textura quando ela e desenhada pela primeira vez, e isso trava o quadro por dezenas ou centenas de milissegundos.
// Aqui tudo isso acontece na carga, atras da tela de abertura: primeiro os programas (a placa compila em paralelo), depois um desenho minusculo de cada coisa, em fatias curtas, e por fim um ensaio das vistas do voo, de dia e na virada.
export async function aquece({ K, renderer, cena, camera, quadro, desenha, vistas = [], noite = null, avisa = () => {}, fatia = 12 }) {
  const t0 = performance.now(), num = { objetos: 0, programas: 0, maiorFatia: 0, etapas: {} }, gl = renderer.getContext(), CAMADA = 30; let marca = t0; const etapa = n => { const a = performance.now(); num.etapas[n] = Math.round(a - marca); marca = a; };
  const vez = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }), pares = quadro.pares(cena), lista = [];
  for (const [c, alvo] of pares) c.traverse(o => { if ((o.isMesh || o.isPoints || o.isLine) && o.material && o.geometry) lista.push([o, c, alvo]); }); num.objetos = lista.length;
  let a = performance.now(); const respira = async () => { const d = performance.now() - a; if (d < fatia) return; num.maiorFatia = Math.max(num.maiorFatia, Math.round(d)); await vez(); a = performance.now(); };
  // 1. programas. O alvo entra na chave do programa, por isso cada um compila com o seu
  const junto = gl.getExtension('KHR_parallel_shader_compile'), prontos = [], vistos = new Set(); /* sem a extensao, compileAsync escreveria um aviso no console de quem joga */ for (const [o, c, alvo] of lista) { const m = o.material, k = m.uuid + alvo.texture.uuid + (o.isInstancedMesh ? 1 : 0); if (vistos.has(k)) continue; vistos.add(k); const era = renderer.getRenderTarget(); renderer.setRenderTarget(alvo); if (junto) prontos.push(renderer.compileAsync(o, camera, c).catch(() => {})); else renderer.compile(o, camera, c); renderer.setRenderTarget(era); await respira(); }
  avisa(.3); await Promise.race([Promise.all(prontos), new Promise(r => setTimeout(r, 15000))]); num.programas = renderer.info.programs.length; etapa('programas'); avisa(.55);
  // 2. um desenho de cada coisa, num canto de 4 x 4 pontos: sobe vertices, indices e texturas, e fecha o par programa e malha na placa
  const cam = camera.clone(); cam.layers.set(CAMADA); cam.updateMatrixWorld(); a = performance.now();
  for (const [o, c, alvo] of lista) {
    const g = o.geometry, volta = [], pai = []; for (let p = o; p && p !== c; p = p.parent) if (!p.visible) { p.visible = true; pai.push(p); } const guarda = (x, k, v) => { volta.push([x, k, x[k]]); x[k] = v; };
    guarda(o, 'frustumCulled', false); if (g.isInstancedBufferGeometry) guarda(g, 'instanceCount', 1); if (o.isInstancedMesh) guarda(o, 'count', Math.max(1, Math.min(1, o.count))); guarda(g.drawRange, 'count', 3); const camadas = o.layers.mask; o.layers.set(CAMADA);
    alvo.viewport.set(0, 0, 4, 4); renderer.setRenderTarget(alvo); try { renderer.render(c, cam); } catch (e) { console.error('aquece', o.name, e); } alvo.viewport.set(0, 0, alvo.width, alvo.height);
    o.layers.mask = camadas; for (const [x, k, v] of volta.reverse()) x[k] = v; for (const p of pai) p.visible = false; await respira();
  }
  renderer.setRenderTarget(null); gl.flush(); etapa('malhas'); avisa(.75);
  // 3. ensaio: o quadro inteiro, com todos os modulos, em tamanho de selo. Aquece o JS, faz crescer as listas de instancia e passa por cada passada do filme
  const p0 = camera.position.clone(), q0 = camera.quaternion.clone(), f0 = camera.fov, poe = v => { camera.position.set(v.x, v.y, v.z); camera.rotation.set((v.arfa ?? 0) * Math.PI / 180, -(v.proa ?? 0) * Math.PI / 180, 0, 'YXZ'); if (v.fov) { camera.fov = v.fov; camera.updateProjectionMatrix(); } };
  quadro.selo(true); for (const v of vistas) { poe(v); desenha(); await respira(); } if (noite) { noite.vai(); for (const v of vistas.slice(0, 2)) { poe(v); desenha(); await vez(); } noite.volta(); a = performance.now(); } quadro.selo(false);
  camera.position.copy(p0); camera.quaternion.copy(q0); camera.fov = f0; camera.updateProjectionMatrix(); quadro.corte(); etapa('ensaio'); avisa(1); num.ms = Math.round(performance.now() - t0); void K; return num;
}
