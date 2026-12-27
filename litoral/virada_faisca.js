// Desenhar com luz: a chuva de faísca dourada que sai do piloto e fica no ar de 6 a 8 s. A CPU só anota por onde ele passou, 32 vezes por segundo; cada faísca sai desse rastro por fórmula, no shader.
const ANOTA = 256, PASSO = 1 / 32; // 8 s de caminho
const VS = `
vec3 sobra(vec3 p){ vec3 v=p-uOlho; float a=v.y/1500., m=exp(-max(uOlho.y,0.)/1500.)*(abs(a)>1e-3?(1.-exp(-clamp(a,-9.,9.)))/a:1.); return exp(-uNevExt*(length(v)*m*uNevK))*uExp; } // quanto da luz atravessa a nevoa, ja na exposicao
uniform sampler2D uCam; uniform float uAgora,uPx; varying vec4 vQ,vC;
void main(){ gl_Position=vec4(2.,2.,2.,1.); vQ=vC=vec4(0.); int s=gl_InstanceID/POR, j=gl_InstanceID-s*POR; vec4 A=texelFetch(uCam,ivec2(0,s),0), V=texelFetch(uCam,ivec2(1,s),0); if(V.w<=0.) return; int s2=(s+${ANOTA - 1})%${ANOTA}; vec4 A2=texelFetch(uCam,ivec2(0,s2),0);
  vec4 h=dado4(ivec2(gl_InstanceID,int(mod(A.w*32.,65536.)))), g=dado4(ivec2(gl_InstanceID+9000,int(mod(A.w*32.,65536.)))); float f=(float(j)+h.x)/float(POR); bool segue=abs(A.w-A2.w-${PASSO})<.004; float nasc=A.w-(segue?f*${PASSO}:0.), t=uAgora-nasc; if(t<0.) return; vec3 C=segue?mix(A.xyz,A2.xyz,f):A.xyz;
  // duas famílias: a que fica quase parada e guarda o desenho, e a que escorre como cortina
  bool fica=h.y<.50; float vida=fica?5.8+2.4*h.z:2.0+4.0*h.z*h.z, sorte=exp2((dado4(ivec2(gl_InstanceID+18000,int(mod(A.w*32.,65536.)))).x-.62)*4.2); if(t>vida) return; vec3 d=normalize(g.xyz-.5); float k=fica?3.2:1.9, q=fica?.35+.5*g.w:2.2+3.4*g.w, forca=fica?1.6+2.4*h.w:2.5+7.*h.w; vec3 G=vec3(uVento.x*.30,-q,uVento.y*.30), v0=V.xyz*(fica?.10:.34)+d*forca; float e=exp(-k*t); vec3 X=C+(v0-G)*((1.-e)/k)+G*t, W=(v0-G)*e+G;
  X+=vec3(sin(t*2.1+g.x*9.),cos(t*1.7+g.y*9.),sin(t*1.9+g.z*9.))*.12*min(t,2.);
  float p=t/vida, pisca=.40+1.5*pow(fract(g.w*7.+t*(5.+6.*g.x)),4.), quente=exp(-t*2.2); vec3 c=mix(mix(vec3(1.,.30,.06),vec3(1.,.62,.20),smoothstep(.95,.30,p)),vec3(1.,.90,.68),quente*.8); float I=(4.2+26.*quente)*sorte*pisca*smoothstep(1.,.60,p)*(fica?1.:.8)*V.w;
  if(X.y<.05){ I*=exp((X.y-.05)*6.); X.y=.05; }
  #ifdef ESPELHO
    X.y=-X.y; W.y=-W.y;
  #endif
  vec3 r=X-uOlho; float L=length(r), px=L*uPx, raio=.055, m=max(raio,.74*px); r/=max(L,.01); vec3 a=W-r*dot(W,r); float lv=length(a); a=lv>.3?a/lv:normalize(cross(r,vec3(.02,1.,.01))); vec3 b=cross(r,a); float ex=lv*(fica?.018:.045); vec2 z=position.xy*vec2(ex+m*2.4,m*2.4);
  vQ=vec4(z,ex,m); vC=vec4(c*I*pow(raio/m,.80)/(1.+ex/m*.22),1.); X+=a*z.x+b*z.y;
  #ifndef ESPELHO
    vC.rgb*=sobra(X);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(X,1.); }`;
const FS = `varying vec4 vQ,vC; void main(){ vec2 q=vec2(max(abs(vQ.x)-vQ.z,0.),vQ.y)/vQ.w; float d=dot(q,q), m=exp(-d*2.)-.0004; if(m<=0.) discard; float b=max(vC.r,max(vC.g,vC.b)); gl_FragColor=vec4(mix(vC.rgb,vec3(1.,.95,.85)*b,.6*m*m*m)*m,0.);
  #ifndef ESPELHO
    gl_FragColor*=naFrente(.4);
  #endif
}`;
export function criaFaisca({ K, luz, nivel }) {
  const POR = nivel < 2 ? 12 : 32, dados = new Float32Array(ANOTA * 8), tab = new K.DataTexture(dados, 2, ANOTA, K.RGBAFormat, K.FloatType), U = { uCam: { value: tab }, uAgora: { value: 0 } }, uPx = { value: .001 }, uPxE = { value: .004 }; tab.needsUpdate = true;
  const geo = new K.InstancedBufferGeometry(); geo.setAttribute('position', new K.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 2, 1, 3]); geo.instanceCount = ANOTA * POR;
  const faz = (px, d) => { const m = new K.Mesh(geo, luz.materialSoma({ uniforms: { ...U, uPx: px }, defines: { POR, ...d }, vertexShader: VS, fragmentShader: FS })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 8; m.visible = false; m.name = 'faisca'; return m; }, malha = faz(uPx, {}), espelho = faz(uPxE, { ESPELHO: 1 });
  let i = 0, prox = -1, ultima = -99, ligada = false, era = null;
  return {
    malha, espelho, uPx, uPxE,
    // chamada a cada quadro. Entre dois quadros, o caminho é preenchido de 1/32 em 1/32 de segundo, para o traço não depender da taxa de quadros
    risca(on, p, v, agora, forca = 1) {
      if (on && p) { if (!ligada || !era || agora - era.t > .25 || agora < era.t) prox = agora; const a = era && ligada && agora - era.t <= .25 ? era : { x: p.x, y: p.y, z: p.z, t: agora };
        while (prox <= agora) { const w = agora > a.t ? (prox - a.t) / (agora - a.t) : 1, o = i * 8; dados[o] = a.x + (p.x - a.x) * w; dados[o + 1] = a.y + (p.y - a.y) * w; dados[o + 2] = a.z + (p.z - a.z) * w; dados[o + 3] = prox; dados[o + 4] = v?.x ?? 0; dados[o + 5] = v?.y ?? 0; dados[o + 6] = v?.z ?? 0; dados[o + 7] = forca; i = (i + 1) % ANOTA; prox += PASSO; ultima = agora; tab.needsUpdate = true; }
        era = { x: p.x, y: p.y, z: p.z, t: agora }; }
      ligada = !!on;
    },
    poe(agora) { U.uAgora.value = agora; const v = agora - ultima < 8.6 && agora >= ultima - .1; malha.visible = espelho.visible = v; return v; },
    limpa() { dados.fill(0); tab.needsUpdate = true; ultima = -99; era = null; ligada = false; },
  };
}
