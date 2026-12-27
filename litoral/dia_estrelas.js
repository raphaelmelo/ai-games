// O ceu a olho nu de 01/01/2027, 0h, na Enseada: 8.877 astros de catalogo (ferramentas/hora_estrelas.py), cada um com a cor e o brilho dele.
// Um desenho so, na cena de luz somada. Para as outras horas o conjunto inteiro gira em torno do polo sul celeste: 15,04 graus por hora.
import { caixa } from './motor/carrega.js';
import { rampa } from './dia_paleta.js';

const RAD = Math.PI / 180;
// indice B-V para cor: azul de Rigel, branco de Sirio, amarelo, laranja de Betelgeuse. Um pouco mais viva que na natureza, porque na tela a estrela e um ponto so.
const TONS = [[-.3, .58, .74, 1], [0, .78, .88, 1], [.35, 1, .98, .94], [.7, 1, .91, .72], [1.1, 1, .78, .50], [1.5, 1, .62, .32], [2, 1, .48, .22]];
const tom = bv => { let i = 0; while (i < TONS.length - 2 && bv > TONS[i + 1][0]) i++; const a = TONS[i], b = TONS[i + 1], t = Math.min(1, Math.max(0, (bv - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map(q => a[q] + (b[q] - a[q]) * t); };

export async function criaEstrelas(ctx, dia) {
  const { K, luz, quadro, base, camera, renderer } = ctx, c = await caixa(base + 'estrelas.wasm').catch(() => null); if (!c) return null;
  const n = c.cab.n, D = new Int16Array(c.dados.slice(c.em, c.em + 6 * n)), M = new Uint8Array(c.dados, c.em + 6 * n, n), B = new Uint8Array(c.dados, c.em + 7 * n, n), quantas = luz.nivel < 2 ? Math.min(n, 5000) : n, pos = new Float32Array(quantas * 3), dado = new Float32Array(quantas * 4);
  for (let i = 0; i < quantas; i++) { pos[3 * i] = D[i] / 32767; pos[3 * i + 1] = D[n + i] / 32767; pos[3 * i + 2] = D[2 * n + i] / 32767; const t = tom(B[i] / 100 - .5); dado[4 * i] = t[0]; dado[4 * i + 1] = t[1]; dado[4 * i + 2] = t[2]; dado[4 * i + 3] = M[i] / 25 - 3; }
  const geo = new K.BufferGeometry(); geo.setAttribute('position', new K.BufferAttribute(pos, 3)); geo.setAttribute('aDado', new K.BufferAttribute(dado, 4));
  const u = { uGira: { value: new K.Matrix3() }, uLimite: { value: -2 }, uEsc: { value: 1 }, uNuvA: dia.ceu.meu.uNuvA };
  const mat = luz.materialSoma({ uniforms: u,
    vertexShader: `attribute vec4 aDado; uniform mat3 uGira; uniform float uLimite,uEsc; uniform sampler2D uNuvA; varying vec4 vC; varying vec2 vR;
    void main(){ vec3 d=uGira*position; float m=aDado.w, sai=smoothstep(uLimite+.9,uLimite-.5,m); gl_PointSize=0.; gl_Position=vec4(2.,2.,2.,1.); if(d.y<-.02||sai<=0.) return;
      float ar=1./(max(d.y,0.)+.05*exp(-9.*max(d.y,0.))), h=fract(sin(dot(position,vec3(12.9,78.2,37.7)))*43758.5), pisca=1.+clamp(.045*(ar-1.),0.,.55)*sin(uTime*(8.+7.*h)+h*40.)*sin(uTime*(4.7+4.*h)+h*17.); // perto do horizonte o ar treme e avermelha
      float nu=textureLod(uNuvA,panoUV(d),1.5).a, f=pow(10.,-.4*m), b=1.55*pow(f,.78)*pisca*sai*pow(1.-nu,2.5); vec3 k=exp(-uNevExt*(ar-1.)*2600.); vC=vec4(aDado.rgb*k*b,min(f,4.));
      float s=.62*max(uEsc,.85); vR=vec2(s*(1.+.10*pow(f,.4)),2.6+3.4*pow(f,.33)*uEsc); gl_PointSize=2.*vR.y+1.; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(d*6e4,1.); }`,
    fragmentShader: `varying vec4 vC; varying vec2 vR; void main(){ vec2 q=(gl_PointCoord-.5)*(2.*vR.y+1.); float r=dot(q,q); vec3 c=vC.rgb*(exp(-r/(2.*vR.x*vR.x))+.035*min(vC.a,2.)*exp(-sqrt(r)/(vR.y*.30))); gl_FragColor=vec4(c*uExp*naFrente(200.),0.); }` });
  const pontos = new K.Points(geo, mat); pontos.frustumCulled = false; pontos.name = 'estrelas'; pontos.visible = false; quadro.soma.add(pontos);
  const NF = Math.min(quantas, 1500), pF = new Float32Array(NF * 6), dF = new Float32Array(NF * 8), rF = new Float32Array(NF * 2); for (let i = 0; i < NF; i++) for (let k = 0; k < 2; k++) { pF.set(pos.subarray(3 * i, 3 * i + 3), 6 * i + 3 * k); dF.set(dado.subarray(4 * i, 4 * i + 4), 8 * i + 4 * k); rF[2 * i + k] = k; }
  const gF = new K.BufferGeometry(); gF.setAttribute('position', new K.BufferAttribute(pF, 3)); gF.setAttribute('aDado', new K.BufferAttribute(dF, 4)); gF.setAttribute('aRabo', new K.BufferAttribute(rF, 1));
  const uF = { uGira: u.uGira, uAntes: { value: new K.Matrix3() }, uLimite: u.uLimite, uFio: { value: 0 }, uNuvA: u.uNuvA }, fios = new K.LineSegments(gF, luz.materialSoma({ uniforms: uF,
    vertexShader: `attribute vec4 aDado; attribute float aRabo; uniform mat3 uGira,uAntes; uniform float uLimite,uFio; uniform sampler2D uNuvA; varying vec3 vC; void main(){ vec3 a=uGira*position, d=aRabo>.5?uAntes*position:a; float m=aDado.w, sai=smoothstep(uLimite+.6,uLimite-.6,m); gl_Position=vec4(2.,2.,2.,1.); vC=vec3(0.); if(a.y<.03||sai<=0.) return; float nu=textureLod(uNuvA,panoUV(d),1.5).a; vC=aDado.rgb*(uFio*sai*(1.-aRabo)*pow(1.-nu,2.5)*(.05+.55*pow(10.,-.27*m))); gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(d*6e4,1.); }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC*uExp*naFrente(200.),0.); }' })); fios.frustumCulled = false; fios.name = 'rastro das estrelas'; fios.visible = false; quadro.soma.add(fios);
  // polo sul celeste: 24 graus de altura, rumo 180. Girar no sentido positivo em torno dele e deixar o tempo passar (o leste sobe).
  const polo = new K.Vector3(); dia.vetor(23.99, 180, polo); const R = new K.Matrix4(), R3 = new K.Matrix3(), G = new K.Matrix3(), T = new K.Matrix3();
  const gz = new K.Vector3(), gx = new K.Vector3(), gy = new K.Vector3(); dia.vetor(-13.85, 66.31, gz); dia.vetor(-35.72, 166.51, gx); gx.addScaledVector(gz, -gx.dot(gz)).normalize(); gy.crossVectors(gz, gx); G.set(gx.x, gx.y, gx.z, gy.x, gy.y, gy.z, gz.x, gz.y, gz.z); // coordenadas galacticas: polo e centro de mundo/ceu_da_virada.json
  return {
    pontos, fios,
    aplica(e, d) { // nascem por brilho, como de verdade: primeiro as fortes, por ultimo a poeira
      const a = e.alt; u.uLimite.value = a > -3 ? -3 : -2.2 + 9.2 * rampa(-3, -13, a); pontos.visible = a < -3.4; dia.ceu.astros.uEstrelas.value = .021 * rampa(-9, -14, a);
      const corre = (d.hora - d.horaDe(d.T - .5)) * 15.041; fios.visible = pontos.visible && corre > .12; uF.uFio.value = rampa(.12, .9, corre); if (fios.visible) uF.uAntes.value.setFromMatrix4(R.makeRotationAxis(polo, ((d.hora - 24) * 15.041 - corre) * RAD));
      R.makeRotationAxis(polo, (d.hora - 24) * 15.041 * RAD); R3.setFromMatrix4(R); u.uGira.value.copy(R3); dia.ceu.astros.uGal.value.multiplyMatrices(G, T.copy(R3).transpose()); u.uEsc.value = renderer.domElement.height / 1080; void camera;
    },
  };
}
