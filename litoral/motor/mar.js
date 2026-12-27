// O mar da Enseada: ondulacao de fora, vagas miudas calculadas em dois ladrilhos animados, ondas que quebram na praia, espuma e luz atravessando a agua.
import { criaMalha, malhaGLSL } from './malha.js';
import { ondasGLSL } from './ondas.js';
import { orlaGLSL } from '../dia_cidade.js';
import { aguaUniformes, reflexoGLSL, ardentiaGLSL } from '../virada_agua.js'; // reflexo dos fogos e agua que acende (VIRADA)

const L1 = 311, L2 = 37.7, L3 = 10.7; // ladrilhos largos, com muitas ondas parecidas: elas batem entre si e formam grupos, em vez de trelica. O terceiro e o segundo encolhido e girado.
function espectro(L, n, i0, i1, abertura, semente, rumo, alvo, cai = -1.55) { // ondas com numero inteiro de voltas no ladrilho: emenda perfeita
  let s = semente; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, k = [], f = []; let soma = 0;
  for (let q = 0; q < n; q++) { const t = (q + r()) / n, m = i0 * (i1 / i0) ** t, a = rumo + (r() + r() + r() - 1.5) / 1.5 * abertura, i = Math.round(Math.cos(a) * m), j = Math.round(Math.sin(a) * m); if (!i && !j) { q--; continue; } const kx = 2 * Math.PI * i / L, kz = 2 * Math.PI * j / L, kk = Math.hypot(kx, kz), amp = kk ** cai * (.55 + .9 * r()); soma += (kk * amp) ** 2 / 2; k.push([kx, kz, amp, r() * 6.2832]); f.push(Math.sqrt(9.81 * kk)); }
  const e = Math.sqrt(alvo / soma); k.forEach(v => { v[2] *= e; }); return { k, f, L };
}
// A ondulacao de fora: vem do largo (lado -x), comprida e baixa. Exportada porque barco, golfinho e esteira boiam na mesma agua (mar_vida.js). Cada linha: kx, kz, altura, fase.
export const VAGAS = [[.0785, .0118, .26, 0], [.112, -.034, .17, 1.9], [.0498, .021, .26, 4.1], [.158, .061, .10, 2.6]];
export const vagaGLSL = `
  // pel: tamanho do pixel na agua; onda menor que ele some antes de tremer
  vec3 vaga(vec2 p, float D, float pel){ vec3 s=vec3(0.); const vec4 K[4]=vec4[4](${VAGAS.map(v => `vec4(${v.map(q => q.toFixed(4)).join(',')})`).join(',')}); for(int i=0;i<4;i++){ float kk=length(K[i].xy), x=dot(K[i].xy,p)-sqrt(9.81*kk)*uTime+K[i].w; s+=vec3(K[i].xy*cos(x),sin(x))*(K[i].z*smoothstep(3.2,1.1,pel*kk)); } return s*smoothstep(20.,210.,D); }`;
export function criaMar(K, renderer, luz, terreno, passe, { cel, niveis }) {
  const T = 256, T2 = luz.nivel > 1 ? 512 : 256, op = { type: K.HalfFloatType, format: K.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: K.LinearMipmapLinearFilter, magFilter: K.LinearFilter, wrapS: K.RepeatWrapping, wrapT: K.RepeatWrapping, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) };
  const e1 = espectro(L1, 64, 6, 44, 1.25, 4711, .15, .0098), e2 = espectro(L2, 60, 5.5, luz.nivel > 1 ? 60 : 34, 1.9, 977, .35, .0180, -1.18), G3 = 1.25;
  const ladrilho = (e, T) => { const alvo = new K.WebGLRenderTarget(T, T, op), n = e.k.length, u = { uK: { value: e.k.map(v => new K.Vector4(...v)) }, uF: { value: Float32Array.from(e.f) }, uTime: luz.uniforms.uTime };
    const f = passe(u, `precision highp float; uniform vec4 uK[${n}]; uniform float uF[${n}],uTime; varying vec2 vUv; // crista fina, cava larga: exp(sen) e o empurrao de uma onda na seguinte
      void main(){ vec2 p=vUv*${e.L.toFixed(1)}, g=vec2(0.); float h=0., do_=0.; for(int i=0;i<${n};i++){ vec4 k=uK[i]; float x=dot(k.xy,p)-uF[i]*uTime+k.w, w=exp(sin(x)-1.), d=w*cos(x); float a=k.z*1.9; h+=a*(w-.4658); vec2 s=k.xy*(a*d); g+=s; do_+=a*dot(k.xy,k.xy)*max(w*(sin(x)-cos(x)*cos(x)),0.); p-=normalize(k.xy)*(a*d*1.35); } gl_FragColor=vec4(g,h,do_); }`);
    return { alvo, roda: () => f(alvo) }; };
  const o1 = ladrilho(e1, T), o2 = ladrilho(e2, T2);
  // quanta inclinacao se perde quando a onda fica menor que o pixel: vira rugosidade, e o brilho abre em vez de cintilar
  const perdida = (() => { const v = []; for (let i = 0; i < 10; i++) { const lim = .04 * 2 ** i; let s = 0; for (const [e, z, g] of [[e1, 1, 1], [e2, 1, 1], [e2, L3 / L2, G3]]) for (const k of e.k) { const kk = Math.hypot(k[0], k[1]); if (2 * Math.PI / kk * z < lim * 2.2) s += (kk * k[2] * g) ** 2 / 2; } v.push(s); } return v; })();
  aguaUniformes(K, luz); const U = { ...luz.uniforms, uO1: { value: o1.alvo.texture }, uO2: { value: o2.alvo.texture }, uPerd: { value: Float32Array.from(perdida) }, uPix: { value: .001 } };
  // Luz do sol que ENTRA na agua, vista de cima e borrada em dezenas de metros: la dentro ela se espalha antes de voltar, e a onda embaralha o resto. E por isso que sombra de morro no mar nao tem linha.
  const SM = 256, opS = { format: K.RedFormat, type: K.UnsignedByteType, depthBuffer: false, minFilter: K.LinearFilter, magFilter: K.LinearFilter }, sA = new K.WebGLRenderTarget(SM, SM, opS), sB = new K.WebGLRenderTarget(SM, SM, opS), area = terreno.area, F3 = v => v.toFixed(3); U.uSolMar = { value: sB.texture };
  const colhe = passe(U, `${luz.glsl} varying vec2 vUv; void main(){ float s=0.,g; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=sombraEm(vUv+vec2(x,y)*${(1 / 3 / SM).toExponential(4)},.8,0.,g); gl_FragColor=vec4(s/9.,0.,0.,1.); }`);
  const borra = passe({ t: { value: null }, d: { value: new K.Vector2() } }, `precision highp float; uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ float s=0.,w=0.; for(int i=-5;i<=5;i++){ float k=exp(-float(i*i)*.086); s+=textureLod(t,vUv+d*float(i),0.).r*k; w+=k; } gl_FragColor=vec4(s/w,0.,0.,1.); }`); // desvio de 2,4 celulas: 23 m
  const solAntes = new K.Vector3(), solMar = { vez: 0, anda() { const s = luz.uniforms.uSun.value, dif = 1 - s.dot(solAntes), n = solMar.vez++; if (n > 3 && !(dif > 4e-6 || (dif > 1e-12 && n % 5 === 0) || n % 240 === 0)) return; solAntes.copy(s); const era = renderer.getRenderTarget(); colhe(sB); borra.u.t.value = sB.texture; borra.u.d.value.set(1 / SM, 0); borra(sA); borra.u.t.value = sA.texture; borra.u.d.value.set(0, 1 / SM); borra(sB); renderer.setRenderTarget(era); } };
  const q = luz.nivel, comum = `${luz.glsl} ${terreno.glsl} ${ondasGLSL} ${orlaGLSL} uniform sampler2D uO1,uO2;
${vagaGLSL}
  // o mesmo ladrilho lido duas vezes, girado e em outra escala: a soma nunca repete a olho nu
  const mat2 RO=mat2(.788,.616,-.616,.788); vec4 juntaO(vec4 a, vec4 b){ return vec4(a.rg*.74+(b.rg*RO)*.74,a.b*.74+b.b*(.74*.7),a.a*.74+b.a*.74); }
  float grupo(vec2 p){ return clamp(textureLod(uRuido,p/640.+vec2(uTime*.0009,0.),1.).r*2.4-.25,.35,1.5); } /* onda anda em grupos: um trecho cresce enquanto outro descansa */`;
  const vert = `${comum} ${malhaGLSL} varying vec3 vP; varying float vH;
  void main(){ float nv; vec2 p=ladrilho(nv); float cel=exp2(nv)*${cel.toFixed(3)}, na=naArea(p), h=0.; vec2 cs=mix(vec2(-600.,600.),costaAt(p),na); float D=-cs.x, pr=smoothstep(95.,25.,cs.y-D), perto=smoothstep(12.,5.,cel);
    if(perto>0.){ h=(onda(p,cs.y,false).h*pr+vaga(p,D,cel).z+juntaO(textureLod(uO1,p/${L1.toFixed(1)},max(log2(cel*${(T / L1).toFixed(3)}),0.)),textureLod(uO1,RO*p/${(L1 * .7).toFixed(1)},max(log2(cel*${(T / L1 / .7).toFixed(3)}),0.))).b*grupo(p)*smoothstep(-2.,60.,D)*.9)*perto; }
    vH=h; vP=vec3(p.x,h,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
  const frag = `${comum} ${reflexoGLSL} ${ardentiaGLSL} uniform float uPerd[10],uPix; uniform sampler2D uSolMar; varying vec3 vP; varying float vH;
  float lum(vec3 c){ return dot(c,vec3(.25,.65,.1)); }
  float lost(float f){ float x=clamp(log2(max(f,.04)/.04),0.,8.99); int i=int(x); return mix(uPerd[i],uPerd[min(i+1,9)],x-float(i)); }
  float solMar(vec2 p){ vec2 u=(p-uSombraQ.xy)*uSombraQ.zw, b=min(u,1.-u); return uSombraQ.z==0.?1.:mix(1.,textureLod(uSolMar,u,0.).r,smoothstep(0.,.02,min(b.x,b.y))); }
  float chaoMar(vec2 p){ return textureLod(uAltura,((p-vec2(${F3(area.x0)},${F3(area.z0)}))/${F3(area.cel)}+.5)/vec2(textureSize(uAltura,0)),0.).r; } // so dentro da area
  void main(){
    vec2 p=vP.xz; vec3 V=uOlho-vP; float dist=length(V); V/=dist; float pix=dist*uPix, pel=pix/max(V.y,.03), pf=max(pix,pel*.25); // pix: pixel de frente; pel: deitado na agua; pf: o que o filtro da textura enxerga
    float na=naArea(p); vec2 cs=mix(vec2(-600.,600.),costaAt(p),na); if(cs.x>16.) discard; /* fundo de grota abaixo do nivel do mar nao e mar */ float s=cs.x, D=-s; vec2 gs=vec2(1.,0.), gp=vec2(-1.,0.);
    if(na>0.&&D<340.){ vec2 dx=costaAt(p+vec2(4.,0.))-costaAt(p-vec2(4.,0.)), dz=costaAt(p+vec2(0.,4.))-costaAt(p-vec2(0.,4.)); gs=vec2(dx.x,dz.x); gp=-vec2(dx.y,dz.y); gs/=max(length(gs),1e-3); gp/=max(length(gp),1e-3); }
    // onda de praia so onde a margem mais perto e areia; na pedra manda o vaivem
    float prai=smoothstep(95.,25.,cs.y-D); Onda W=onda(p,cs.y,prai>0.); W.h*=prai; W.d*=prai; W.v*=prai; W.rolo*=prai; W.renda*=prai; W.pe*=prai; vec3 vg=vaga(p,D,pel); const mat2 M=mat2(.6,.8,-.8,.6);
    vec4 a=${q > 0 ? `juntaO(texture(uO1,p/${L1.toFixed(1)}),texture(uO1,RO*p/${(L1 * .7).toFixed(1)}))` : `texture(uO1,p/${L1.toFixed(1)})*1.05`}*grupo(p), b=texture(uO2,p/${L2.toFixed(1)},-.3), c=${q > 0 ? `texture(uO2,M*p/${L3.toFixed(1)}+vec2(uTime*.02,.3),-.3)` : 'vec4(0.)'};
    // vento em manchas: folhas lisas e folhas arrepiadas, o que o olho le de longe como tamanho de mar. Nas cavas a agua alisa: sao as ilhas escuras do brilho.
    float raia=textureLod(uRuido,p/900.+uTime*.0006,1.).r, lufa=mix(.85,1.75,smoothstep(.36,.66,raia*.6+textureLod(uRuido,p.yx/270.,1.).r*.4)), calmo=mix(.38,1.,smoothstep(4.,110.,D));
    float ilha=smoothstep(-1.05,.55,a.b*2.6+vg.z*1.1+(textureLod(uRuido,p/47.,1.).r-.5)*2.4), mi=lufa*calmo*mix(.22,1.16,ilha);
    vec2 g=vg.xy+a.rg*mix(.5,1.,calmo)+b.rg*mi+(c.rg*M)*(${G3.toFixed(2)}*mi)-gp*W.d; float sig=.0010+.0012*mi+lost(pel*.55)*mi*mi; vec2 vz=normalize(V.xz+1e-4)*(.13*pow(1.-V.y,2.)); vec3 n=normalize(vec3(vz.x-g.x,1.,vz.y-g.y)); // vz: de raspao, as faces que aparecem sao as viradas para o olho
    // de raspao so se ve a face virada para o olho: a que esta de costas e trocada pela irma, senao o horizonte vira zebra de ceu
    float nv=dot(n,V); if(nv<0.){ n=normalize(n-2.*nv*V); nv=-nv; } float cv=sqrt(nv*nv+sig*.45), prof=max(vH-(na>0.?mix(-12.,chaoMar(p),na):-12.),0.)+.02;
    // sol: na espuma e no brilho a borda da sombra ja vem macia; no corpo d'agua a sombra tira so um quarto da luz, porque o ceu inteiro e a luz espalhada la dentro continuam chegando
    float sm=solMar(p), nu=cloudSun(vP), as_=asaSol(vP), sol=sm*nu*as_; vec3 E=uSunColor*sol, Ec=uSunColor*((.66+.34*sm)*mix(.60,1.,smoothstep(.3,1.,nu))*mix(.55,1.,as_)), cima=vec3(0.,1.,0.), up=ambient(vP,cima,1.)+luzRua(vP,cima)+luzAsa(vP,cima)*.08+luzFogo(vP,cima)*.20; // fogo aceso nao clareia o corpo da agua como dia: a cor dele volta no reflexo e na espuma
    // espuma: rolo da quebra, renda que cada onda larga, renda na pedra, espuma velha perto da areia; carneirinho so la fora, raro
    float f_=0.,e_=0.,m_=0.,x_=0.; if(D<18.) lambida(p,p-gs*s,s,f_,e_,m_,x_); float bei=smoothstep(18.,8.,D), pd=0., es=0., rolo=0.;
    if(D<340.){ float ar=mix(1.,textureLod(uMascA,mUV(p-gs*(s-7.)),0.).r,na); pd=(1.-smoothstep(.25,.6,ar))*na; float mancha=.50+.95*vale(p/vec2(4.6,7.1)); es=max(W.renda*mancha*(1.-pd*.6)*mix(1.,.35,bei),e_*mix(1.,mancha,.6)*bei*(1.-pd)); // mancha: a espuma se junta em ilhas e abre clareiras
      if(D<70.) es=max(es,(1.-pd)*prai*.44*smoothstep(58.,4.,D)*smoothstep(.36,.82,vale(p/31.+vec2(0.,uTime*.02))*.65+vale(p/9.)*.35));
      if(pd>0.&&D<40.){ float bate=.5+.5*sin(uTime*.85+vale(p/21.)*11.), rv=vale(p/12.+uTime*.05); es=max(es,pd*(smoothstep(13.*(.4+1.0*rv),0.,D)*(.60+.45*bate)+.46*smoothstep(38.,4.,D)*rv)); }
      rolo=W.rolo*(1.-pd)*smoothstep(-.5,4.,D); }
    if(D>150.) es=max(es,smoothstep(.62,1.15,a.b+vg.z*.45)*.46*smoothstep(150.,330.,D)*smoothstep(.60,.72,raia*.5+vale(p/70.+vec2(-uTime*.05,3.))*.5));
    float k=renda(p,clamp(max(es,rolo*1.15),0.,1.),pf); k=max(k,smoothstep(.55,.95,rolo));
    float bolha=clamp(W.renda*W.renda*.9+W.rolo+.25*e_*bei,0.,1.)*smoothstep(110.,40.,D); // ar misturado: a agua em volta da espuma fica leitosa
    // corpo: esmeralda no raso, turquesa limpo na baia, petroleo so la fora; por baixo, o fundo de areia que aparece no raso
    float largo=smoothstep(260.,950.,D), turvo=smoothstep(70.,3.,D); vec2 Sx=normalize(uSun.xz); float favor=max(dot(V.xz,Sx),0.); /* sol nas costas: a luz entra e volta acesa */ vec3 Rf=mix(vec3(.0030,.092,.132),vec3(.0015,.037,.066),largo); Rf=mix(Rf,vec3(.024,.196,.180),smoothstep(105.,8.,D)*.85); Rf*=(.82+.36*raia)*(1.+.75*favor); Rf=mix(Rf,vec3(.10,.29,.275),bolha*.36);
    vec3 K_=mix(vec3(.75,.290,.255),vec3(.95,.44,.42),turvo), rq=refract(-V,n,.75); float cam=(prof+1.1*smoothstep(8.,34.,D))*(1./max(-rq.y,.35)+1./.80); vec3 T=exp(-K_*cam), areia=vec3(.285,.225,.150);
    if(D<150.){ vec2 fu=p+rq.xz*prof*.8; areia*=.80+.34*textureLod(uRuido,fu/23.,max(log2(pf*22.),0.)).r; ${q > 1 ? `float cau=smoothstep(.16,.03,pix)*exp(-prof*.6)*smoothstep(.05,.4,prof); if(cau>0.){ float ca=1.-abs(textureLod(uRuido,fu/5.3+vec2(uTime*.031,uTime*.023),0.).r-textureLod(uRuido,fu/4.4-vec2(uTime*.027,-uTime*.025),0.).r)*3.4; ca=max(ca,0.); ca*=ca*ca; areia*=mix(1.,.80+.75*ca*sm,cau); }` : ''} }
    vec3 Ew=Ec*(uSun.y*.62+.145)+mix(up,vec3(lum(up)),.6)*.95, /* com sol baixo a luz ainda entra pela face das ondas */ o=(Rf*(1.-T)+areia*T)*Ew;
    // crista contra o sol: a luz entra por tras e acende verde
    vec2 vx=-normalize(V.xz+1e-4); float contra=max(dot(vx,Sx),0.)*smoothstep(.90,.45,V.y), face=clamp(-dot(g,vx)*2.4+.10,0.,1.); o+=E*vec3(.010,.27,.235)*((contra*contra*.9+.05)*(W.v*1.6*(.35+.65*face)+face*clamp((W.h+vg.z+a.b)*.6,0.,1.)*.38));
    // espelho do ceu: o reflexo que cairia abaixo do horizonte encontra outra onda, nao o clarao do horizonte
    float F=(.02+.98*pow(max(1.-cv,0.),5.*exp(-2.4*sqrt(sig)))/(1.+20.*pow(sig,.75)))*cv*1.08/(cv+.05+.13*exp(-sig*170.)); /* de perto a faceta de raspao se esconde atras da vizinha: sem isso o reflexo sai em lascas */ vec3 r=reflect(-V,n); float cai=smoothstep(-.10,.16,r.y); r.y=sqrt(r.y*r.y+.016+sig*.45); r=normalize(r); r.y=max(r.y,.003); vec3 ceu=ceuLimpo(r); ceu=mix(ceu,comNuvem(ceu,r,clamp(3.6+log2(1.+sig*70.),3.,6.)),mix(.92,.50,smoothstep(.02,.12,uSun.y))); /* nuvem clara espelhada em cada faceta vira lasca branca: de dia ela pesa metade; no poente a cor dela e que pinta o mar */ if(uOrlaQ.w>0.&&na>.5){ vec3 ro=reflect(-V,n); ro.y=abs(ro.y); ceu+=orla(vP,ro,sig); } /* luzes da orla em coluna (dia_cidade.js), so de noite */ ceu=mix(ceu,uAsaCor,reflexoAsa(vP,n,V,sig)); /* a asa espelhada na agua (asa.js) */ o=mix(o,mix(o*.8,ceu,mix(.25,1.,cai)),F);
    // brilho do sol em papel amassado. O rastro abre para os lados mais do que a conta seca daria, como o olho lembra dele. No miolo a faceta e creme; na beira, onde ela e fraca, sobra o ouro.
    vec3 h=normalize(uSun+V); vec2 z=-h.xz/max(h.y,.05), za=Sx*dot(z,Sx); z=za+(z-za)*mix(.44,.86,smoothstep(.05,.38,V.y))-g; float pr_=exp(-dot(z,z)/sig)/(3.14159*sig), Fh=.02+.98*pow(1.-max(dot(h,V),0.),5.); vec3 bs=E*(Fh*pr_/(4.*max(cv,.10)*pow(max(h.y,.2),4.))*1.5); bs*=mix(1.,.36,smoothstep(.006,.034,sig)); float bl=lum(bs); vec3 mz=bs/max(bl,1e-5); mz=mix(mz*mz/max(lum(mz*mz),1e-3),mix(mz,vec3(1.),.22),smoothstep(.10,1.9,bl)); o+=mz*(bl/(1.+bl/mix(4.2,.60,uLua))); // de noite o olho esta aberto: o rastro da lua para na prata (HORA)
    // por cima de tudo, a espuma acesa
    o*=1.-.34*W.pe*(1.-k)*(1.-bei)*smoothstep(.45,.08,pix); if(k>.004) o=mix(o,corEspuma(vP,g*.5-gp*(W.da*.7),clamp(rolo*1.2,0.,1.)*.9+.1*k,sol,1.,pix),k*mix(.86,.98,rolo));
    float al=max(smoothstep(.015,.30,prof-.02+.14*k),smoothstep(9.,16.,D)); if(al<.004) discard;
    o+=brilhoAsa(vP,n,V)*(1.-k)+brilhoFogo(vP,n,V,sig)*(F*(1.-k))+ardentia(vP,rolo,W.renda,W.v,e_*bei,D,pix); // noite: fogos e drones espelhados, e a espuma que acende
    gl_FragColor=vec4(finish(o,vP),al); }`;
  const material = new K.ShaderMaterial({ uniforms: U, vertexShader: vert, fragmentShader: frag, transparent: true });
  const a = terreno.area, lim = (x, z, t) => { const q = terreno.faixa(x, z, t); if (q[0] > 1.6) return null; q[0] = -2.5; q[1] = 2.5; return Math.max(Math.abs(x), Math.abs(z)) > terreno.mundo.longe.marRaio ? null : q; };
  const m = criaMalha(K, material, { cel, niveis, ox: a.x0, oz: a.z0, lim, plano: Math.ceil(Math.log2(16 / cel)) }).ordem(2); m.malha.name = 'mar'; // com celula de 16 m para cima nao ha onda na malha: vai o ladrilho liso
  return { malha: m.malha, atualiza(cam, altPx) { U.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / altPx; o1.roda(); o2.roda(); solMar.anda(); return m.atualiza(cam); } };
}
