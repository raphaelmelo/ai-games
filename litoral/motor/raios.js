// Raio de sol na maresia: o ar baixo acende contra o sol, e morro, torre e nuvem recortam essa luz. Marcha curta no mapa de altura de sombra, em meia resolucao, juntada na imagem respeitando a profundidade.
export function criaRaios(K, luz, passe, alvo) {
  if (luz.nivel < 2) return null; const A = alvo(), B = alvo(), N = luz.nivel > 2 ? 20 : 11; for (const t of [A, B]) t.texture.minFilter = t.texture.magFilter = K.NearestFilter;
  const U = { ...luz.uniforms, uInv: { value: new K.Matrix4() }, uFrente: { value: new K.Vector3() }, uMaresia: { value: 1 }, t: { value: null }, px: { value: new K.Vector2() } };
  const z = 'uniform sampler2D uFundo; uniform vec4 uFundoQ; varying vec2 vUv; float longe(vec2 v){ float d=textureLod(uFundo,v,0.).r; return uFundoQ.z*uFundoQ.w/(uFundoQ.w-d*(uFundoQ.w-uFundoQ.z)); }';
  const marcha = passe(U, `${luz.glsl} ${z} uniform mat4 uInv; uniform vec3 uFrente; uniform float uMaresia;
    void main(){ vec4 q=uInv*vec4(vUv*2.-1.,1.,1.); vec3 r=normalize(q.xyz/q.w-uOlho); float zv=longe(vUv), L=min(zv/max(dot(r,uFrente),.05),1700.), c=dot(r,uSun), k=1.+.78*.78-1.56*c, fase=.0979/(k*sqrt(k)), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s=0.;
      for(int i=0;i<${N};i++){ float u=(float(i)+j)/${N}.; vec3 p=uOlho+r*(L*u*u); s+=u*exp(-max(p.y,0.)/95.)*sunAt(p); } // passos mais juntos perto do olho
      gl_FragColor=vec4(uSunColor*(fase*s*(L*${(2 * 1.15e-4 / N).toExponential(4)})*uMaresia*uExp),min(zv,9000.)); }`);
  const alisa = passe(U, `precision highp float; precision highp sampler2D; uniform sampler2D t; uniform vec2 px; varying vec2 vUv; // tira o chuvisco do sorteio sem vazar de um plano para outro
    void main(){ vec4 c=textureLod(t,vUv,0.), s=vec4(c.rgb,1.); for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ if(x==0&&y==0) continue; vec4 a=textureLod(t,vUv+vec2(x,y)*px,0.); float w=exp(-float(x*x+y*y)*.28-abs(a.a-c.a)/(c.a*.05+1.)); s+=vec4(a.rgb,1.)*w; } gl_FragColor=vec4(s.rgb/s.a,c.a); }`);
  const junta = passe(U, `precision highp float; precision highp sampler2D; ${z} uniform sampler2D t; uniform vec2 px; // dos quatro vizinhos, vale o que esta na mesma distancia
    void main(){ float d=min(longe(vUv),9000.); vec2 q=vUv/px-.5, f=fract(q); ivec2 i=ivec2(floor(q)), m=ivec2(1./px+.5)-1; vec4 s=vec4(0.); for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1); vec4 a=texelFetch(t,clamp(i+o,ivec2(0),m),0); vec2 b=mix(1.-f,f,vec2(o)); float w=(b.x*b.y+.002)/(.02+abs(a.a-d)/d); s+=vec4(a.rgb,1.)*w; } gl_FragColor=vec4(s.rgb/s.a,0.); }`);
  return {
    uniforms: U, tamanho(w, h) { for (const t of [A, B]) t.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); },
    // so vale a conta quando a camera olha para o lado do sol; devolve se desenhou
    vale(cam) { if (!this.ligado) return false; cam.getWorldDirection(U.uFrente.value); return U.uFrente.value.dot(U.uSun.value) >= -.05 && U.uSun.value.y >= -.02 && U.uSunColor.value.x > .02; }, ligado: true,
    passa(cam, saida) {
      if (!this.vale(cam)) return false; const lado = U.uFrente.value.dot(U.uSun.value);
      U.uMaresia.value = Math.min(1, (lado + .05) / .25) * (this.forca ?? 1); /* forca: dia.js baixa com o sol no mar, senao o clarao lava o disco */ U.uInv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).invert(); U.px.value.set(1 / A.width, 1 / A.height); marcha(A); U.t.value = A.texture; alisa(B); U.t.value = B.texture; junta(saida); return true;
    },
  };
}
