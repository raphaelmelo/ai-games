// O bando de drones: 700 luzes que voam de uma figura para a outra como cardume. Tudo sai do relógio, no shader: as figuras moram numa textura e cada drone sabe de onde vem e para onde vai.
import { criaFiguras, ORDEM } from './virada_figuras.js';

// O roteiro do bando, em segundos contados da meia-noite. t: quando começa a mudar. d: quanto leva. Os números chegam prontos no segundo certo: a mudança acontece na sobra do segundo anterior.
// cor: três cores (duas que correm pela forma e a do brilho que passa). modo: 0 corre pelo traço, 1 pinta por região (parapente), 2 onda que sai do miolo (coração), 3 globo
export const BANDO = [
  { t: -33, d: .01, f: 'tapete', modo: 3, cor: ['#2f7dff', '#19e6ff', '#eafcff'] },
  { t: -29.5, d: 10, f: 'bola', modo: 3, cor: ['#1c5cff', '#12e6e0', '#ffffff'] },
  { t: -5.95, d: .95, f: '5', modo: 0, cor: ['#12ffd8', '#1f9cff', '#ffffff'] },
  { t: -4.44, d: .44, f: '4', modo: 0, cor: ['#4dff9a', '#12d9ff', '#ffffff'] },
  { t: -3.44, d: .44, f: '3', modo: 0, cor: ['#ffd23a', '#9dff3c', '#ffffff'] },
  { t: -2.44, d: .44, f: '2', modo: 0, cor: ['#ff9a1f', '#ffd84a', '#ffffff'] },
  { t: -1.44, d: .44, f: '1', modo: 0, cor: ['#ff3d5e', '#ff9a2e', '#ffffff'] },
  { t: .0, d: 1.5, f: 'estouro', modo: 3, cor: ['#ffb02e', '#ffe2a0', '#ffffff'] },
  { t: 1.9, d: 2.0, f: '2027', modo: 0, cor: ['#ffc22e', '#ff5a3c', '#ffffff'] },
  { t: 20.4, d: 3.4, f: 'parapente', modo: 1, cor: ['#ff6a14', '#ffc22e', '#2ff0e0'] },
  { t: 45.2, d: 3.2, f: 'coracao', modo: 2, cor: ['#ff2f6e', '#ff7a5c', '#fff0ea'] },
  { t: 61.2, d: 2.6, f: '2027b', modo: 0, cor: ['#19ffe0', '#3a8bff', '#ffffff'] },
  { t: 84, d: 5, f: 'parapenteb', modo: 1, cor: ['#ff6a14', '#ffc22e', '#2ff0e0'] },
  { t: 126, d: 12, f: 'tapeteb', modo: 3, cor: ['#2f7dff', '#19e6ff', '#eafcff'] },
];
const FIM = 142;

const VS = `
vec3 sobra(vec3 p){ vec3 v=p-uOlho; float a=v.y/1500., m=exp(-max(uOlho.y,0.)/1500.)*(abs(a)>1e-3?(1.-exp(-clamp(a,-9.,9.)))/a:1.); return exp(-uNevExt*(length(v)*m*uNevK))*uExp; } // quanto da luz atravessa a nevoa, ja na exposicao
uniform sampler2D uFig; uniform mat4 uFA,uFB; uniform vec4 uTr,uModo,uPassa; uniform vec3 uCA[3],uCB[3]; uniform float uT,uPx; varying vec3 vQ; varying vec4 vC; varying float vK;
vec3 pinta(vec4 a, float modo, vec3 c[3]){ float r=floor(a.w), f=a.w-r;
  if(modo<.5){ float o=.5+.5*sin(6.2832*(f*1.6-uT*.55)), b=pow(.5+.5*cos(6.2832*(f-uT*.62)),14.); return mix(mix(c[0],c[1],o),c[2],b*.80); }
  if(modo<1.5){ if(r>2.5) return c[2]; if(r>1.5) return vec3(.30,.40,.52)*(.35+.65*pow(.5+.5*cos(6.2832*(a.y*.012+uT*.8)),6.)); float b=pow(.5+.5*cos(6.2832*(a.x*.0065-uT*.35)),10.); return mix(r<.5?c[0]:c[1],vec3(1.,.95,.85),b*.65); }
  if(modo<2.5){ float b=pow(.5+.5*cos(6.2832*(f*.9+uT*1.)),5.); return mix(mix(c[0],c[1],f*f),c[2],b*.6); }
  float az=atan(a.z,a.x)*.15915; return mix(c[0],c[1],.5+.5*sin(6.2832*(f*1.5+az*2.-uT*.30)))+c[2]*pow(.5+.5*cos(6.2832*(f+uT*.45)),16.)*.55; }
// o plano e levemente curvo, com o centro da curva em quem olha: assim a ponta do letreiro tambem fica de frente e o passo dos pontos nao embola
vec3 dobra(vec3 p){ if(uModo.w<=0.) return p; p+=vec3(.5*sin(p.y*.030+uT*.61),1.1*sin(p.x*.022-uT*.72)+.5*sin(uT*.9),2.5*sin(p.x*.026+p.y*.017+uT*.83)); // bandeira no vento: 2 a 3 m, sem estragar o passo
  float R=1./uModo.w, a=p.x*uModo.w; return vec3((R+p.z)*sin(a),p.y,(R+p.z)*cos(a)-R); }
void main(){ int i=gl_InstanceID; vec4 a=texelFetch(uFig,ivec2(i,int(uTr.y)),0), b=texelFetch(uFig,ivec2(i,int(uTr.z)),0), h=dado4(ivec2(i,3));
  // cada drone sai na sua vez: quem está na frente da onda parte antes, e um sorteio pequeno tira a cara de máquina
  float vez=clamp(.5+a.x*.0055+a.y*.0035,0.,1.)*.72+h.x*.28, at=.34, e=clamp((uTr.x-vez*at)/(1.-at),0.,1.); e=e*e*e*(e*(e*6.-15.)+10.); float s=sin(3.14159*e);
  vec3 A=(uFA*vec4(dobra(a.xyz),1.)).xyz, B=(uFB*vec4(dobra(b.xyz),1.)).xyz, X=mix(A,B,e); float L=distance(A,B);
  // caminho curvo: vizinhos recebem quase o mesmo desvio, por isso o bando dobra junto, como cardume
  float f1=sin(A.y*.047+A.x*.013+uTr.y*2.1), f2=cos(A.z*.031-A.y*.022+uTr.y*1.3); X+=vec3(f1,f2*.8+.25,cos(f1*2.2+f2*1.7))*(s*min(L*.24+2.,34.)); X+=(h.yzw-.5)*(s*min(L*.10,7.));
  X+=vec3(sin(uT*1.3+h.y*6.),cos(uT*1.1+h.z*6.),sin(uT*.9+h.w*6.))*.10;
  // a asa passa: eles abrem uma bolha em volta dela e fecham atrás
  vec3 d=X-uPassa.xyz; float q=length(d); X+=d/max(q,.2)*uPassa.w*exp(-q*q/(uPassa.w*uPassa.w*1.6));
  vec3 cor=mix(pinta(a,uModo.x,uCA),pinta(b,uModo.y,uCB),smoothstep(.3,.7,e)); float I=uModo.z*mix(1.,.42,s)*(1.-.22*step(.0,mix(a.z,b.z,e))*(1.-s));
  #ifdef ESPELHO
    X.y=-X.y;
  #endif
  vec3 r=X-uOlho; float D=length(r), px=D*uPx, raio=.34, m=max(raio,1.18*px); I*=mix(.40,1.,smoothstep(1.8,6.5,3.2/px)); vec3 dir=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec2 k=position.xy*3.4;
  vK=(.30+.24*uTr.w)*smoothstep(3.4,1.5,m/px)*(1.-.8*s)*min(uModo.z*.06,1.); vQ=vec3(k,m/px); vC=vec4(cor*I*pow(raio/m,1.12),max(cor.r,max(cor.g,cor.b))*I*pow(raio/m,1.12));
  #ifndef ESPELHO
    vec3 kn=sobra(X); vC*=vec4(kn,kn.g);
  #endif
  X+=(dir*k.x+up*k.y)*m; gl_Position=projectionMatrix*viewMatrix*vec4(X,1.); if(uModo.z<=.001) gl_Position=vec4(2.,2.,2.,1.); }`;
const FS = `varying vec3 vQ; varying vec4 vC; varying float vK; // vK: o respiro escuro atras de cada luz, que separa a figura do fogo e da nuvem
void main(){ float d=dot(vQ.xy,vQ.xy); if(d>11.4) discard; float m=exp(-d*1.9), h=.035*exp(-d*.42)-.0003; vec3 o=mix(vC.rgb,vec3(1.,.98,.95)*vC.a,.80*m*m*m)*m+vC.rgb*max(h,0.);
  // de pertinho aparece o drone: quatro hélices e o corpo, escuros contra a própria luz
  if(vQ.z>9.){ vec2 q=abs(vQ.xy)-vec2(1.05,.55); float c=min(length(q*vec2(1.,2.2))-.34,length(vQ.xy*vec2(.8,1.7))-.42); c=min(c,abs(abs(vQ.x)*.52-abs(vQ.y))-.05+step(1.05,abs(vQ.x))); float l=smoothstep(9.,22.,vQ.z); o+=vC.rgb*l*.020*smoothstep(.06,-.02,c); }
  gl_FragColor=vec4(o,0.);
  #ifndef ESPELHO
    gl_FragColor.a=vK*exp(-d*.30)*smoothstep(11.4,7.,d); gl_FragColor*=naFrente(1.);
  #endif
}`;

export function criaDrones({ K, luz, centro, pouso, nivel }) {
  const N = nivel < 2 ? 350 : 700, fig = criaFiguras(N), linha = {}, dados = new Float32Array(N * ORDEM.length * 4); ORDEM.forEach((k, j) => { linha[k] = j; fig[k].forEach((p, i) => dados.set(p, (j * N + i) * 4)); });
  const tex = new K.DataTexture(dados, N, ORDEM.length, K.RGBAFormat, K.FloatType); tex.needsUpdate = true;
  const cores = BANDO.map(b => b.cor.map(c => { const q = new K.Color(c); return new K.Vector3(q.r, q.g, q.b); })), I0 = nivel < 2 ? 40 : 30;
  const U = { uFig: { value: tex }, uFA: { value: new K.Matrix4() }, uFB: { value: new K.Matrix4() }, uTr: { value: new K.Vector4() }, uModo: { value: new K.Vector4() }, uPassa: { value: new K.Vector4(0, -9e3, 0, 15) }, uCA: { value: cores[0] }, uCB: { value: cores[0] }, uT: { value: 0 } }, uPx = { value: .001 }, uPxE = { value: .004 };
  const geo = new K.InstancedBufferGeometry(); geo.setAttribute('position', new K.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 2, 1, 3]); geo.instanceCount = N;
  const faz = (px, defines) => { const m = new K.Mesh(geo, luz.materialSoma({ uniforms: { ...U, uPx: px }, defines, vertexShader: VS, fragmentShader: FS })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 7; m.name = 'drones'; return m; };
  const malha = faz(uPx, {}), espelho = faz(uPxE, { ESPELHO: 1 }), r = new K.Vector3(), c = new K.Vector3(), up = new K.Vector3(), f = new K.Vector3(), q = new K.Vector3(); let giro = null;
  // onde e como a figura está no instante T: de frente para quem voa, com a graça de cada uma
  function lugar(nome, T, m) {
    if (nome.startsWith('tapete')) { m.makeTranslation(pouso.x, pouso.y, pouso.z); return; }
    let a = giro, rola = 0, e = 1, y = centro.y, x = 0; const seg = T - Math.floor(T);
    if (nome === 'bola') { a = T * .22; const falta = -T; e = 1 + (T > -10.2 ? .075 * Math.exp(-seg * 5) : .02 * Math.sin(T * 1.6)); y += falta > 10 ? 0 : 0; }
    else if (nome === 'estouro') { a = T * .1; e = .55 + .55 * Math.min(1, Math.max(0, T) / 1.6); }
    else if (nome.startsWith('parapente')) { rola = Math.sin(T * .55) * .17; x = Math.sin(T * .55 - .9) * 16; y += 4 + Math.sin(T * .41) * 5; a += Math.sin(T * .27) * .22; }
    else if (nome === 'coracao') { e = 1 + .085 * (Math.exp(-seg * 7) + .55 * Math.exp(-Math.abs(seg - .28) * 16)); a += Math.sin(T * .5) * .35; }
    else if (nome.length === 1) e = 1 + .05 * Math.exp(-seg * 8);
    f.set(-Math.sin(a), 0, -Math.cos(a)); up.set(0, 1, 0); r.crossVectors(f, up); if (rola) { const co = Math.cos(rola), si = Math.sin(rola); q.copy(r); r.multiplyScalar(co).addScaledVector(up, si); up.multiplyScalar(co).addScaledVector(q, -si); }
    c.set(centro.x, y, centro.z).addScaledVector(r, x); m.makeBasis(r.multiplyScalar(e), up.multiplyScalar(e), f.multiplyScalar(e)); m.setPosition(c);
  }
  return {
    malha, espelho, uPx, uPxE, uniforms: U, n: N,
    poe(T, dt, olho, passa, solto, fogo = 0) { // fogo: 0 a 1, quanto explode em volta; o bando acende mais para não sumir na claridade
      const vivo = T > BANDO[0].t && T < FIM; malha.visible = espelho.visible = vivo; if (!vivo) return false;
      // o plano da figura gira devagar para continuar de frente para quem voa; ao mudar de figura, gira mais solto
      const dx = olho.x - centro.x, dz = olho.z - centro.z, alvo = Math.atan2(dx, dz), perto = Math.hypot(dx, dz) < 60; if (giro === null || solto) giro = alvo; else if (!perto) { let d = alvo - giro; d -= Math.round(d / 6.28318) * 6.28318; const lim = .30 * dt; giro += Math.max(-lim, Math.min(lim, d * (1 - Math.exp(-dt * 1.6)))); }
      let k = BANDO.length - 1; while (k > 0 && T < BANDO[k].t) k--; const de = BANDO[Math.max(0, k - 1)], pa = BANDO[k], p = Math.min(1, (T - pa.t) / pa.d);
      lugar(de.f, T, U.uFA.value); lugar(pa.f, T, U.uFB.value); U.uTr.value.set(p, linha[de.f], linha[pa.f], fogo); U.uCA.value = cores[Math.max(0, k - 1)]; U.uCB.value = cores[k]; U.uT.value = T;
      const seg = T - Math.floor(T), tique = T > -10.02 && T < .5 ? .75 * Math.exp(-seg * 6) : 0, sobe = Math.min(1, Math.max(0, (T - BANDO[0].t) / 3)) * Math.min(1, Math.max(0, (FIM - T) / 5)); U.uModo.value.set(de.modo, pa.modo, I0 * sobe * (1 + tique + .55 * fogo), 1 / Math.min(900, Math.max(190, Math.hypot(dx, dz)))); U.uPassa.value.set(passa.x, passa.y, passa.z, 15); return true;
    },
  };
}
