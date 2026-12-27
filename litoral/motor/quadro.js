// Do alvo HDR ate a tela: brilho, olho que se adapta, filme e lente.
import { criaRaios } from './raios.js';
export function criaPasse(K, renderer) {
  const geo = new K.BufferGeometry(); geo.setAttribute('position', new K.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cena = new K.Scene(), cam = new K.Camera(), malha = new K.Mesh(geo); malha.frustumCulled = false; cena.add(malha); cena.matrixWorldAutoUpdate = false;
  return { passe(uniforms, fragmentShader) { const m = new K.ShaderMaterial({ uniforms, fragmentShader, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }' });
    const f = alvo => { malha.material = m; renderer.setRenderTarget(alvo); renderer.render(cena, cam); }; f.u = uniforms; f.material = m; return f; } };
}
const COD = 'precision highp float; precision highp sampler2D; vec3 encode(vec3 c){ c=clamp(c,0.,300.); return sqrt(c/(1.+c)); } vec3 decode(vec3 e){ e*=e; return e/max(1.-e,.0033); } varying vec2 vUv;';

export function criaQuadro(K, renderer, luz, passe) {
  const flut = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'), am = [0, 2, 4, 4][luz.nivel];
  const cena = new K.WebGLRenderTarget(4, 4, { samples: am, type: 'UNSIGNED_INT_2_10_10_10_REV', internalFormat: 'RGB10_A2', format: K.RGBAFormat, minFilter: K.LinearFilter, magFilter: K.LinearFilter, depthTexture: new K.DepthTexture(4, 4, K.UnsignedIntType) });
  const alvo = () => new K.WebGLRenderTarget(4, 4, { type: flut ? K.HalfFloatType : K.UnsignedByteType, depthBuffer: false }), leve = () => (renderer.extensions.has('EXT_color_buffer_float') ? new K.WebGLRenderTarget(4, 4, { type: K.UnsignedInt101111Type, format: K.RGBFormat, internalFormat: 'R11F_G11F_B10F', depthBuffer: false }) : alvo()), des = [0, 1, 2, 3, 4].map(leve), sob = [0, 1, 2, 3].map(leve), olho = [alvo(), alvo()]; // leve: brilho em 32 bits por ponto, metade da banda de memoria olho.forEach(o => o.setSize(1, 1));
  // Luz que se soma (fogo, faisca, lampada, drone) e veu (nevoa d'agua, fumaca) vao num alvo HDR a parte: somar cor ja codificada em raiz(c/(1+c)) nao e somar luz.
  // Alfa pre-multiplicado: rgb e a luz que entra, a e o quanto tapa o que esta atras. O material sai de luz.materialSoma e testa a profundidade no proprio shader.
  const soma = alvo(), mundoSoma = new K.Scene(), antes = [], raios = criaRaios(K, luz, passe, alvo); renderer.setClearColor(0, 0);
  const LE = 'uniform sampler2D t,uSoma; uniform float uTemSoma; vec3 le(vec2 v){ vec3 c=decode(textureLod(t,v,0.).rgb); if(uTemSoma>.5){ vec4 s=textureLod(uSoma,v,0.); c=c*(1.-s.a)+s.rgb; } return c; }';
  const u = v => ({ value: v }), lum = 'float lum(vec3 c){ return dot(c,vec3(.25,.65,.10)); }';
  const comSoma = { uSoma: u(soma.texture), uTemSoma: u(0) }, claro = passe({ t: u(null), ...comSoma, px: u(new K.Vector2()) }, `${COD} ${lum} ${LE} uniform vec2 px; void main(){ vec3 s=vec3(0.); float w=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 c=le(vUv+vec2(x,y)*1.33*px); float k=1./(1.+lum(c)*.25); s+=c*k; w+=k; } gl_FragColor=vec4(s/w,1.); }`);
  const desce = passe({ t: u(null), px: u(new K.Vector2()) }, `${COD} uniform sampler2D t; uniform vec2 px; vec3 a(float x,float y){ return textureLod(t,vUv+vec2(x,y)*px,0.).rgb; } void main(){ gl_FragColor=vec4(a(0.,0.)*.2+(a(1.2,1.2)+a(-1.2,1.2)+a(1.2,-1.2)+a(-1.2,-1.2))*.15+(a(2.2,0.)+a(-2.2,0.)+a(0.,2.2)+a(0.,-2.2))*.05,1.); }`);
  const sobe = passe({ t: u(null), eu: u(null), px: u(new K.Vector2()) }, `${COD} uniform sampler2D t,eu; uniform vec2 px; vec3 a(float x,float y){ return textureLod(t,vUv+vec2(x,y)*px,0.).rgb; } void main(){ vec3 s=(a(1.,1.)+a(-1.,1.)+a(1.,-1.)+a(-1.,-1.))*.0833+(a(1.6,0.)+a(-1.6,0.)+a(0.,1.6)+a(0.,-1.6))*.125+a(0.,0.)*.1667; gl_FragColor=vec4(mix(textureLod(eu,vUv,0.).rgb,s,.58),1.); }`);
  const mede = passe({ t: u(null), era: u(null), k: u(1) }, `${COD} ${lum} uniform sampler2D t,era; uniform float k; void main(){ float s=0.,w=0.; for(int y=0;y<12;y++) for(int x=0;x<12;x++){ vec2 q=(vec2(x,y)+.5)/12.; float g=.35+smoothstep(.75,.15,length((q-vec2(.5,.42))*vec2(1.,1.2))); s+=log2(max(lum(textureLod(t,q,0.).rgb),.004))*g; w+=g; } float n=s/w; gl_FragColor=vec4(mix(textureLod(era,vec2(.5),0.).r,n,k),0.,0.,1.); }`);
  const fim = passe({ t: u(cena.texture), ...comSoma, g: u(null), olho: u(null), px: u(new K.Vector2()), uChave: u(-1.05), uGrao: u(0), uSolT: u(new K.Vector3(-1, -1, 0)), uAsp: u(1.7), uSujo: u(1), uGota: u(0), uTempo: u(0), uRuido: luz.uniforms.uRuido, uFuga: u(0), uCentro: u(new K.Vector2(.5, .5)), uNit: u(0), uFilmeN: u(0), uRubro: u(0) }, `${COD} ${lum} ${LE} uniform sampler2D g,olho,uRuido; uniform vec2 px,uCentro; uniform vec3 uSolT; uniform float uChave,uGrao,uAsp,uSujo,uGota,uTempo,uFuga,uNit,uFilmeN,uRubro; // uRubro (dia.js): no poente o vermelho puro fica vermelho em vez de salmao

    float d1(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float curva(float x){ x=pow(x,1.18); return x/(x+.60); }
    vec3 filme(vec3 c){ // cada canal na curva da a cor de filme; so o brilho na curva guarda o matiz. Meio a meio, o sol fica creme e nao limao
      vec3 a=vec3(curva(c.r),curva(c.g),curva(c.b)); float l=lum(c), k=curva(l)/max(l,1e-4); vec3 b=c*k; b=mix(b,vec3(curva(l)),smoothstep(.75,1.25,max(b.r,max(b.g,b.b)))*(.6-.6*uRubro*smoothstep(.30,.10,c.g/max(c.r,1e-4)))); vec3 o=mix(a,b,.42); return mix(vec3(lum(o)),o,1.10); }
    void main(){ vec2 v=vUv; float ref=0.;
      if(uGota>.003){ vec2 q=v*vec2(uAsp,1.)*7.; for(int k=0;k<2;k++){ q=q*1.7+3.1; vec2 i=floor(q), f=fract(q)-.5; float h=d1(i+float(k)*7.), z=d1(i+3.3); vec2 c=(vec2(d1(i+1.7),d1(i+9.2))-.5)*.6; float R=.10+.22*z*z, L=length((f-c)*vec2(1.,.86)); if(h<uGota*.55&&L<R){ v-=(f-c)*(1.-L/R)*.05*smoothstep(R,R*.7,L); ref=max(ref,smoothstep(R,R*.8,L)); } } }
      vec3 c;
      if(uFuga>.001){ vec2 d=(v-uCentro); float a=smoothstep(.10,.75,length(d*vec2(uAsp,1.)*.8)); d*=uFuga*a; c=vec3(0.); float j=d1(gl_FragCoord.xy+uGrao)-.5; for(int i=0;i<7;i++) c+=le(v-d*(float(i)+j)/7.); c/=7.; }
      else { c=decode(textureLod(t,v,0.).rgb); if(uNit>0.){ vec3 a=decode(textureLod(t,v+vec2(px.x,0.),0.).rgb)+decode(textureLod(t,v-vec2(px.x,0.),0.).rgb)+decode(textureLod(t,v+vec2(0.,px.y),0.).rgb)+decode(textureLod(t,v-vec2(0.,px.y),0.).rgb); c=clamp(c+(c-a*.25)*uNit,c*.6,c*1.6+.02); } if(uTemSoma>.5){ vec4 s=textureLod(uSoma,v,0.); c=c*(1.-s.a)+s.rgb; } } // nitidez so no mundo; a luz somada entra depois, sem inchar
      vec3 b=textureLod(g,vUv,0.).rgb; c=mix(c,b,.10+.06*ref);
      // contra o sol: veu de lente e poeira que so aparece no clarao
      if(uSolT.z>0.){ vec2 d=(vUv-uSolT.xy)*vec2(uAsp,1.); float L=length(d), po=smoothstep(.58,.80,textureLod(uRuido,vUv*vec2(uAsp,1.)*.9,1.).r)*.5+smoothstep(.62,.9,textureLod(uRuido,vUv*vec2(uAsp,1.)*2.3+.4,1.5).b)*.3; c+=b*uSolT.z*(exp(-L*2.6)*.10+uSujo*po*exp(-L*2.2)*.16); }
      c*=exp2(uChave-clamp(textureLod(olho,vec2(.5),0.).r,-3.2,1.6)*.72); vec2 q=vUv-.5; c*=1.-dot(q,q)*.15;
      if(uFilmeN>0.){ float l=lum(c), frio=1.-clamp((c.r/max(c.b,1e-4)-1.05)*1.1,0.,1.); c=mix(c,l*mix(vec3(.34,.84,1.95),vec3(.80,.97,1.22),smoothstep(.03,.42,l)),(1.-smoothstep(.25,1.1,l))*frio*.80*uFilmeN); } // olho no escuro (dia.js): o que so tem luar perde o verde e vira azul fundo na sombra e prata no claro; lampada, janela e fogo guardam a cor
      c=filme(c); { float pi=mix(.008,.0022,uFilmeN); c=c*(.993-pi)+pi; } /* de noite o preto desce ao fundo */ c=mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c+(d1(gl_FragCoord.xy+uGrao*17.)-.5)*(1./255.+.010*(1.-lum(c))),1.); }`);
  let vez = 0, novo = true, W = 4, H = 4, gota = 0; const solT = fim.u.uSolT.value, v = new K.Vector3();
  const px = (f, t) => { f.u.t.value = t.texture; f.u.px.value.set(1 / t.width, 1 / t.height); };
  return {
    cena, uniforms: fim.u, soma: mundoSoma, antes, raios, // soma: cena do que brilha ou enevoa; antes: funcoes (camera) chamadas antes de desenhar o mundo
    get altura() { return H; },
    tamanho(w, h, escala = 1, amostras = am) { w = Math.max(4, Math.round(w * escala)); h = Math.max(4, Math.round(h * escala)); const n = Math.min(am, amostras); if (cena.samples !== n) { cena.samples = n; cena.dispose(); } fim.u.uNit.value = escala < 1 ? .35 : 0; W = w; H = h; cena.setSize(w, h); soma.setSize(w, h); raios?.tamanho(w, h); des.forEach((d, i) => d.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1))); sob.forEach((d, i) => d.setSize(Math.max(1, w >> i + 1), Math.max(1, h >> i + 1))); fim.u.uAsp.value = w / h; }, // o olho guarda a exposicao: mudar de escala no meio do voo nao pisca
    pares: mundo => [[mundo, cena], [mundoSoma, soma]], // cada cena com o alvo em que e desenhada (aquece.js)
    selo(sim) { if (sim) { this.antesDoSelo = [W, H, fim.u.uNit.value, cena.samples]; this.tamanho(48, 27); } else if (this.antesDoSelo) { const [w, h, n, a] = this.antesDoSelo; this.tamanho(w, h, 1, a || am); fim.u.uNit.value = n; } },
    molha(q = 1) { gota = Math.min(1, gota + q); }, corte() { novo = true; },
    desenha(mundo, cam, dt = 0, { fuga = 0, sol = 1 } = {}) {
      for (const f of antes) f(cam); const brilha = mundoSoma.children.some(o => o.visible && (o.children.length === 0 || o.children.some(c => c.visible))); cena.resolveDepthBuffer = brilha || (raios?.vale(cam) ?? false); /* copiar a profundidade de 4 amostras custa uma passada: so quando alguem vai ler */ renderer.setRenderTarget(cena); renderer.clear(); renderer.render(mundo, cam);
      luz.uniforms.uFundo.value = cena.depthTexture; luz.uniforms.uFundoQ.value.set(1 / soma.width, 1 / soma.height, cam.near, cam.far);
      const raia = raios?.passa(cam, soma) ?? false; comSoma.uTemSoma.value = brilha || raia ? 1 : 0; if (brilha) { renderer.setRenderTarget(soma); if (!raia) renderer.clear(true, false, false); renderer.render(mundoSoma, cam); }
      px(claro, cena); claro(des[0]); for (let i = 1; i < 5; i++) { px(desce, des[i - 1]); desce(des[i]); }
      for (let i = 3; i >= 0; i--) { px(sobe, i === 3 ? des[4] : sob[i + 1]); sobe.u.eu.value = des[i].texture; sobe(sob[i]); }
      mede.u.t.value = des[4].texture; mede.u.era.value = olho[vez].texture; mede.u.k.value = novo ? 1 : 1 - Math.exp(-dt * .8); mede(olho[1 - vez]); vez = 1 - vez; novo = false;
      gota = Math.max(0, gota - dt * .35); const s = luz.uniforms.uSun.value; v.copy(s).multiplyScalar(1e4).add(cam.position).project(cam); const frente = v.z < 1 && s.dot(cam.getWorldDirection(new K.Vector3())) > 0; solT.set(v.x * .5 + .5, v.y * .5 + .5, frente ? (this.veu ?? 1) * sol * Math.max(0, 1 - Math.max(0, Math.max(Math.abs(v.x), Math.abs(v.y)) - .8) * 1.6) : 0);
      const U = fim.u; U.g.value = sob[0].texture; U.olho.value = olho[vez].texture; U.px.value.set(1 / W, 1 / H); U.uGota.value = gota; U.uFuga.value = fuga; U.uGrao.value = (U.uGrao.value + 1) % 61; fim(null);
    },
  };
}
