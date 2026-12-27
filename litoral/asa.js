// asa.js: o parapente que o jogador vê o tempo todo. Velame, linhas, tirantes, piloto e o que se vê de dentro.
// Tudo nasce de conta na carga da página: nenhuma textura baixada, nenhuma malha pronta.
// Origem no peito do piloto, frente = -z, cima = +y. K traz as classes do three; luz.material é a fábrica do motor.

const GRAU = Math.PI / 180, VOLTA = Math.PI * 2;
const limita = (x, a, b) => (x < a ? a : x > b ? b : x);
const mistura = (a, b, t) => a + (b - a) * t;
const suave = (a, b, x) => { const t = limita((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const segue = (dt, tau) => 1 - Math.exp(-dt / tau);
const sorteio = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const FRENTE_E_VERSO = 2, LINEAR = 1006, LINEAR_MIP = 1008, RGBA = 1023, BYTE = 1009, PRENDE = 1001;

// ================================================================== a forma do velame
const CELULAS = 40, MEIA = 6.15, ARCO = 77 * GRAU, CORDA = 2.95, ALTO = 7.15;
const PONTO_A = .11, PONTO_B = .33, PONTO_C = .60, DOBRADICA = .58;
// O arco vem de uma inclinação que cresce devagar no meio e depressa na ponta: chato em cima, fechado nos estabilizadores.
const arco = (() => {
  const N = 600, X = new Float64Array(N + 1), Y = new Float64Array(N + 1), tau = (s) => ARCO * (.40 * s + .60 * s * s * s);
  for (let i = 1; i <= N; i++) { const t = tau((i - .5) / N), d = MEIA / N; X[i] = X[i - 1] + Math.cos(t) * d; Y[i] = Y[i - 1] - Math.sin(t) * d; }
  return (s) => { const a = Math.min(Math.abs(s), 1) * N, i = Math.min(N - 1, a | 0), f = a - i, g = s < 0 ? -1 : 1; return [g * mistura(X[i], X[i + 1], f), mistura(Y[i], Y[i + 1], f), g * tau(Math.min(Math.abs(s), 1))]; };
})();
const vao = (t) => t * (1 + .16 * (1 - t * t));                         // células mais estreitas para a ponta
const larguraCel = (t) => 2 * MEIA / CELULAS * (1 + .16 * (1 - 3 * t * t));
const corda = (s) => CORDA * Math.pow(Math.max(1 - Math.pow(Math.abs(s) * .984, 2.3), 0), .52);
const recuo = (s) => .50 * Math.pow(Math.abs(s), 2.5);                  // a linha de um quarto da corda vai para trás na ponta
const meiaEsp = (v) => 5 * (.2969 * Math.sqrt(v) - .1260 * v - .3516 * v * v + .2843 * v * v * v - .1036 * v * v * v * v);
const camber = (v) => (v < .3 ? .036 / .09 * (.6 * v - v * v) : .036 / .49 * (.4 + .6 * v - v * v));
const espessura = (s) => mistura(.178, .115, Math.abs(s) ** 1.6);
const perfil = (v, lado, e) => (lado ? camber(v) * .72 - meiaEsp(v) * e * .70 : camber(v) + meiaEsp(v) * e * 1.02);

// Um ponto da pele. i: célula, uc: 0 a 1 dentro dela, v: fração da corda, lado: 0 extradorso, 1 intradorso, infl: quanto a célula encheu.
function pele(i, uc, v, lado, infl = 1) {
  const t = -1 + 2 * (i + uc) / CELULAS, s = vao(t), [x, y, tau] = arco(s), c = corda(s), e = espessura(s), h = 1e-3;
  const v0 = Math.max(v - h, 0), v1 = Math.min(v + h, 1);
  let dz = (v1 - v0) * c, dy = (perfil(v1, lado, e) - perfil(v0, lado, e)) * c; const m = Math.hypot(dz, dy) || 1;
  let nz = -dy / m, ny = dz / m; if (lado) { nz = -nz; ny = -ny; }
  if (v < 1e-4) { nz = -1; ny = 0; }
  // A barriga entre as nervuras: some no bordo de fuga, onde as duas peles se costuram.
  const env = Math.pow(Math.min(1, 3.4 * (1 - v)), .75) * (lado ? .105 : .150 + .03 * suave(.3, 0, v));
  const b = larguraCel(t) * env * 4 * uc * (1 - uc) * infl;
  const yy = perfil(v, lado, e) * c + ny * b, zz = recuo(s) + (v - .25) * c + nz * b;
  return [x + Math.sin(tau) * yy, ALTO + y + Math.cos(tau) * yy, zz];
}
const noMeio = (t, v) => { const s = vao(t), [x, y] = arco(s); return [x, ALTO + y, recuo(s) + (v - .25) * corda(s)]; };

// ================================================================== o desenho: casco de tartaruga
// Assado como campo de distância (R) com o tom de cada placa (G): a borda fica nítida de perto e não cintila de longe.
function desenhaCasco(K, leve) {
  const W = leve ? 256 : 512, H = leve ? 64 : 128, dado = new Uint8Array(W * H * 4), r = sorteio(4021);
  // Carapaça do centro. Coordenadas em metros de pano: x da linha do meio para a ponta, z do bordo de ataque para trás.
  const meio = [[0, .30], [0, .86], [0, 1.44], [0, 2.00], [0, 2.50]].map((p) => [p[0], p[1], .55 + r() * .3]);
  const lado = [[.70, .50], [.82, 1.12], [.80, 1.74], [.58, 2.30]].map((p) => [p[0] + (r() - .5) * .06, p[1] + (r() - .5) * .08, .25 + r() * .45]);
  const placas = [...meio, ...lado, ...lado.map((p) => [-p[0], p[1], p[2]])], CX = 1.42, CZ = 1.42, RZ = 1.36;
  const ponta = []; for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) ponta.push([3.35 + j * .56 + (r() - .5) * .30, -.15 + i * .58 + (j % 2) * .29 + (r() - .5) * .30, .1 + r() * .9, r()]);
  const borda = (px, pz, S, k) => { // distância até a divisa mais próxima entre a placa k e as vizinhas
    let d = 9; const a = S[k]; for (let j = 0; j < S.length; j++) if (j !== k) { const b = S[j], dx = b[0] - a[0], dz = b[1] - a[1], m = Math.hypot(dx, dz); if (m > 1.9) continue; d = Math.min(d, ((a[0] + b[0]) / 2 - px) * dx / m + ((a[1] + b[1]) / 2 - pz) * dz / m); } return d; };
  const perto = (px, pz, S) => { let k = 0, m = 1e9; for (let j = 0; j < S.length; j++) { const d = (px - S[j][0]) ** 2 + (pz - S[j][1]) ** 2; if (d < m) { m = d; k = j; } } return k; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = (x + .5) / W, v = (y + .5) / H, px = s * MEIA, pz = recuo(s) + v * corda(s) + (CORDA - corda(s)) * .25;
    let d = -1, tom = .5, anel = 0;
    const ex = px / CX, ez = (pz - CZ) / (RZ * (1 + .05 * Math.cos(3 * Math.atan2(px, pz - CZ)))), re = Math.hypot(ex, ez), an = Math.atan2(ex, ez);
    if (re < 1.12) {
      const ate = (1 - re) * Math.min(CX, RZ);
      if (re < .80) { const k = perto(px, pz, placas); d = Math.min(borda(px, pz, placas, k), (.80 - re) * RZ) - .026; tom = placas[k][2]; }
      else { const n = 9, q = an / Math.PI * n, f = q - Math.floor(q); d = Math.min(Math.min(f, 1 - f) * Math.PI / n * re * RZ, (re - .80) * RZ, ate) - .024; tom = .15 + .6 * ((Math.floor(q) * 7 % 5) / 5); }
      anel = 1;
    }
    if (px > 3.0) {
      const k = perto(px, pz, ponta), p = ponta[k];
      // Para dentro as placas vão encolhendo e se soltando, como areia que escorre.
      const enc = .022 + .34 * suave(5.35, 3.5, p[0] + (p[3] - .5) * .55), dp = borda(px, pz, ponta, k) - enc; if (dp > d) { d = dp; tom = p[2] * .8; }
    }
    const o = (y * W + x) * 4; dado[o] = limita(Math.round(127.5 + d * 127.5 / .30), 0, 255); dado[o + 1] = limita(tom * 255, 0, 255); dado[o + 2] = anel * 255; dado[o + 3] = 255;
  }
  const tx = new K.DataTexture(dado, W, H, RGBA, BYTE); tx.magFilter = LINEAR; tx.minFilter = LINEAR_MIP; tx.generateMipmaps = true; tx.wrapS = tx.wrapT = PRENDE; tx.anisotropy = 8; tx.needsUpdate = true;
  return tx;
}

// ================================================================== o tecido
const PANO_VERT = {
  pars: `attribute vec4 aVela; attribute vec3 aMeio; varying vec4 vVela; varying vec3 vFio;
    uniform vec4 uOnda; uniform vec4 uCheio; // uOnda: tempo, tremor geral, tremor do bordo de fuga, vento; uCheio: quanto encheu, amassado, tremor de cada ponta
    float vlOnda(vec2 p, float t){ return sin(p.x*1.7+p.y*5.1-t*6.1)*.5+sin(p.x*3.9-p.y*8.7-t*9.7+1.3)*.32+sin(p.x*.83+p.y*13.1-t*14.3+4.1)*.22; }`,
  main: `{
    float cel=fract(uv.x), arq=4.*cel*(1.-cel), t=uOnda.x, bf=smoothstep(.62,1.,uv.y), lx=uv.x*.05-1., pt=smoothstep(.55,1.,abs(lx))*(lx<0.?uCheio.z:uCheio.w), vira=gloss>.5&&gloss<1.5?-1.:1.;
    // Só a pele entre as nervuras ondula; a nervura segura. No bordo de fuga as duas peles são uma só e tremem juntas.
    float solta=1.-smoothstep(.80,.97,uv.y), a=(.0045+.030*uOnda.y+.055*pt)*arq*solta*(.35+.65*uv.y), junto=(.010*uOnda.z+.045*uOnda.y+.075*pt)*bf*bf*vira, o0=vlOnda(uv,t);
    float h=o0*(a+junto)+bf*bf*vira*uOnda.z*.012*sin(uv.x*2.7-t*41.)*sin(uv.x*.61+t*7.);
    vec2 e=vec2(.18,.03); float hx=(vlOnda(uv+vec2(e.x,0.),t)-vlOnda(uv-vec2(e.x,0.),t))*(a+junto), hy=(vlOnda(uv+vec2(0.,e.y),t)-vlOnda(uv-vec2(0.,e.y),t))*(a+junto);
    // Vazio: as peles se encostam e o pano amarrota.
    float vaz=1.-uCheio.x, am=vaz*uCheio.y; w.xyz-=mat3(m)*aMeio*vaz; vec3 N=mat3(m)*objectNormal;
    h+=vira*am*(sin(uv.x*2.3+uv.y*9.+sin(uv.x*.7)*3.)*.10+sin(uv.x*5.1-uv.y*17.)*.045); hy+=vira*am*cos(uv.x*2.3+uv.y*9.+sin(uv.x*.7)*3.)*.055; hx+=vira*am*cos(uv.x*5.1-uv.y*17.)*.05;
    w.xyz+=N*h; vec3 T=aVela.xyz, C=cross(objectNormal,T); objectNormal=normalize(objectNormal-T*hx*8.-C*hy*6.);
    vVela=vec4(aVela.w*uCheio.x,t,bf,am); vFio=mat3(m)*T; }`,
};
const PANO_FRAG = {
  pars: `varying vec4 vVela; varying vec3 vFio; uniform sampler2D uPlacas; uniform vec2 uLanterna; // quanto acendeu, relógio próprio
    float vlH(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    vec3 vlG(vec2 p){ vec2 i=floor(p),f=p-i,u=f*f*(3.-2.*f),d=6.*f*(1.-f); float a=vlH(i),b=vlH(i+vec2(1.,0.)),c=vlH(i+vec2(0.,1.)),e=vlH(i+vec2(1.,1.)); return vec3(mix(mix(a,b,u.x),mix(c,e,u.x),u.y),d*(vec2(b-a,c-a)+(a-b-c+e)*u.yx)); }
    float vlLinha(float d, float w, float px){ return smoothstep(w+px,max(w-px,-.0001),d)*min(1.,w*1.6/max(px,1e-5)+.25); }
    // A cor de fábrica do pano num ponto (célula, corda). px: metros por pixel, para o traço engrossar em vez de cintilar.
    vec3 vlCor(vec2 u, float baixo, float px){
      float t=u.x*.05-1., s=t*(1.+.16*(1.-t*t)), i=floor(u.x), tc=abs((i+.5)*.05-1.), v=u.y; vec4 p=textureGrad(uPlacas,vec2(abs(s),v),vec2(px*.16,0.),vec2(0.,px*.34));
      // Ombré de gomo em gomo: laranja vivo no meio, amarelo na ponta. Cada gomo é um corte de pano.
      float g=clamp(tc*1.20-.10+.06*(vlH(vec2(i,3.))-.5)-.16*(v-.5)*(1.-tc),0.,1.);
      vec3 a=vec3(1.,.190,.004), b=vec3(1.,.240,.006), d=vec3(1.,.345,.010), f=vec3(1.,.540,.030);
      vec3 c=g<.34?mix(a,b,g/.34):g<.68?mix(b,d,(g-.34)/.34):mix(d,f,(g-.68)/.32);
      c=mix(c,vec3(1.,.74,.36),vlLinha(abs(v-.088),.007,px*.34)*(1.-baixo)*.8);
      c=mix(c,vec3(1.,.15,.012),smoothstep(.060,.050,v)*(1.-baixo)*.75);
      c=mix(c,vec3(1.,.74,.26),smoothstep(.958-px*.2,.966+px*.2,v)*.8);
      float di=(p.r-.5)*.60, w=max(px*.75,.004), pl=smoothstep(-w,w,di);
      if(pl>0.){ // placa: petróleo com miolo mais claro e anéis de crescimento, como casco de verdade
        float an=.5+.5*cos(min(di,.30)*78.), miolo=smoothstep(.02,.24,di); vec3 q=mix(vec3(.007,.100,.145),vec3(.020,.285,.345),p.g*.50+miolo*.42);
        q=mix(q,q*vec3(1.8,1.5,1.25)+vec3(.02,.03,.02),an*.34*smoothstep(.03,.006,px)*smoothstep(.02,.05,di)); q=mix(q,vec3(.055,.42,.43),smoothstep(.034,.010,di)*.6); c=mix(c,q,pl); }
      return c; }`,
  paint: `
    float vlU=vE.x, vlV=vE.y, vlL=vE.z, vlT=vlU*.05-1., vlLarg=.3075*(1.+.16*(1.-3.*vlT*vlT)), vlCel=fract(vlU), vlRib=min(vlCel,1.-vlCel)*vlLarg, vlS=vlT*(1.+.16*(1.-vlT*vlT));
    float vlC=2.95*pow(max(1.-pow(abs(vlS)*.984,2.3),0.),.52), vlDi=length(vP-cameraPosition), vlPx=vlDi*.0011/max(abs(dot(n,r)),.12); bool vlDentro=!gl_FrontFacing||(vlL>1.5&&vlL<2.5);
    vec3 vlFio=vFio-n*dot(vFio,n); vlFio/=max(length(vlFio),1e-4); vec3 vlAtr=cross(vlFio,n);
    { // Pregas que nascem na costura da nervura e somem no meio do gomo, mais um amassado largo de pano esticado.
      float perto=smoothstep(26.,7.,vlDi), y=vlV*vlC, ju=exp(-vlRib/.075); vec3 a=vlG(vec2(floor(vlU+.5)*3.7+vlRib*3.5,y*7.)), b=vlG(vec2(vlU*1.9+11.,y*1.7)), d=vlG(vec2(vlU*.8+y*1.1,y*3.1-vlU*.35));
      float dy=(a.z*.17*ju+d.z*.050)*perto+b.z*.030, dx=(b.y*.045+d.y*.03)*perto; n=normalize(n+vlFio*dx+vlAtr*dy); }
    if(vlL<1.5||vlL>2.5) c=vlCor(vec2(vlU,vlV),vlL>.5?1.:0.,vlPx); else c=vec3(.80,.76,.70);`,
  light: `
    vec3 o=vec3(0.); {
      float ls=dot(n,uSun), olha=max(dot(r,uSun),0.), corpo=vVela.x, cos1=max(-dot(n,r),0.); vec3 sol=uSunColor*sunPast;
      // A nervura costurada: um traço mais escuro, mais forte de duas em duas, onde a linha puxa.
      float carga=mod(floor(vlU+.5),2.), traco=vlLinha(vlRib,.0085+.0025*carga,vlPx*.55), halo=exp(-vlRib/(.020+.15*corpo));
      if(!vlDentro){
        // Quem olha contra a luz vê a outra pele através desta, fora de registro conforme o ângulo e borrada pela espessura.
        float anda=clamp(dot(r,vlFio)/max(cos1,.35)*corpo/vlLarg*.30,-.8,.8), some=clamp(dot(uSun,vlFio)/max(abs(ls),.25)*corpo/vlLarg,-1.6,1.6);
        vec3 outra=vlCor(vec2(clamp(vlU+anda,0.,39.99),clamp(vlV,0.,1.)),vlL>.5?0.:1.,vlPx+corpo*.10);
        // Sombra da nervura projetada pelo sol na pele: um lado do gomo escurece macio, e troca de lado quando a asa vira.
        float ds=some>0.?1.-vlCel:vlCel, comp=abs(some), sombraN=1.-.42*smoothstep(comp+.10,comp-.12,ds)*smoothstep(.0,.14,comp);
        // Diagonais internas: da nervura que carrega linha saem abas para as vizinhas, nas filas A, B e C.
        float dc=abs(mod(vlU,2.)-1.), vv=vlV, aba=(smoothstep(.11,.03,abs(vv-.13))+smoothstep(.13,.04,abs(vv-.34))+smoothstep(.12,.04,abs(vv-.61)))*(1.-dc)*.20;
        // De frente para o sol: o náilon devolve pouco mais da metade (o resto atravessa), por isso o laranja não estoura. Pano macio, com um pouco de luz que entra e volta mais cheia de cor.
        vec3 dir=.56*c*(e*max((ls+.10)/1.10,0.)+ambient(vP,n,open.y)*ao)+c*c*sol*max(ls,0.)*.12;
        // Contra o sol: duas peles de náilon tingido. O olho na direção do sol vê muito mais, e aí o pano acende.
        float tras=smoothstep(.10,-.20,ls), chega=mix(abs(ls),1.,.36); vec3 filtro=pow(max(c*outra,1e-5),vec3(.60));
        float lobo=.20+.34*pow(olha,3.)+.40*pow(olha,22.), claro=sombraN*(1.-halo*(.40+.18*carga))*(1.-aba)*(1.-traco*(.66+.20*carga));
        float raso=smoothstep(.70,1.,vlV), boca=smoothstep(.20,.03,vlV); vec3 atr=sol*filtro*chega*lobo*claro*(.95+.55*raso*raso+.35*boca);
        atr+=ambient(vP,-n,open.y)*filtro*.55*(1.-halo*.4)*(1.-aba)*(1.-traco*.6);
        o=dir+atr*tras*(vlL>2.5?1.2:1.); o*=1.-traco*.34*(1.-tras);
        // Borda incandescente: na costura de trás e no lábio da frente há um pano só entre o olho e o sol.
        float fio=max(smoothstep(.965-vlPx*.25,.985,vlV),smoothstep(.030+vlPx*.2,.012,vlV)*step(.5,vlL)); o+=sol*mix(sqrt(c),vec3(1.,.72,.34),.55)*fio*tras*(.10+1.25*pow(olha,6.))*(1.-traco*.7);
        // De noite a asa é uma lanterna de papel: a chama mora no meio do pano, atrás do casco, e um cordão de luz corre pela boca dos gomos.
        // Perto da chama o pano vai a amarelo; nas pontas e na costura de trás ele quase apaga. É essa queda, com a nervura em silhueta, que diz que a luz está dentro.
        if(uLanterna.x>0.){ float g=floor(vlU), sx=vlS*6.15, cz=(vlV-.34)*vlC, chama=exp(-sx*sx/14.)*exp(-cz*cz/1.7), cordao=exp(-pow((vlV-.15)*vlC,2.)/.30)*(.30+.70*exp(-abs(sx)/3.4)), res=.90+.07*sin(uLanterna.y*1.7+sx*.5)+.03*sin(uLanterna.y*4.3+g*2.4), fibra=.80+.40*vlG(vec2(vlU*3.1,vlV*vlC*5.3)).x;
          float L=(3.6*chama*res+.80*cordao*(.94+.06*sin(uLanterna.y*2.1+g*5.7))+.055+.07*raso)*mix(1.,fibra,.6); vec3 pn=pow(max(c,1e-4),vec3(.86)), cor=pn*vec3(1.08,.60,.25); cor=mix(cor,cor*.55+vec3(1.,.58,.17)*dot(pn,vec3(.55,.30,.15)),smoothstep(.7,2.8,L)*.62);
          o+=uLanterna.x*L*cor*(1.-traco*.93)*(1.-halo*(.46+.18*carga))*(1.-aba*1.9)*(vlL>2.5?.30:1.)*(.55+.45*cos1); }
        // Náilon: brilho largo contra a luz e um véu do céu nas rasantes.
        float fz=pow(1.-cos1,4.); vec3 R=reflect(r,n); vec3 cu=mix(vec3(.10,.25,.29),skyAt(vec3(R.x,max(R.y,.02),R.z)),smoothstep(-.12,.10,R.y)); float br=pow(max(dot(R,uSun),0.),22.);
        o+=cu*(.012+.15*fz)+e*br*(.06+.5*fz)*(c*.5+.5);
      } else {
        // Dentro da célula, visto pela boca: escuro no fundo, aceso onde o sol fura a pele.
        float fundo2=exp(-vlV*7.); vec3 pano=vlL>1.5?vec3(.62,.58,.52):c; float fura=max(-ls,0.);
        o=pano*uLanterna.x*vec3(1.,.60,.24)*(fundo2*4.2+.25)*(.35+.65*exp(-abs(vlS)*1.8))+pano*(ambient(vP,n,open.y)*(.02+.30*fundo2)+sol*(vlL>1.5?.07*vec3(1.,.42,.12)*(.2+fundo2):c*(fura*.40+.16*smoothstep(.12,.0,vlV)))+e*max(ls,0.)*fundo2*fundo2*.45);
      }
    }`,
};

function criaVelame(K, luz, leve) {
  const SUB = leve ? 2 : 4, cima = leve ? [1, .86, .66, .44, .25, .11, .035, 0] : [1, .94, .86, .76, .65, .53, .41, .30, .205, .13, .075, .036, .012, 0], baixo = leve ? [.07, .22, .5, .78, 1] : [.066, .11, .19, .30, .42, .55, .68, .80, .91, 1];
  const POS = [], NOR = [], UV = [], LADO = [], VELA = [], MEIO = [], COL = [], IDX = [], S_ = [];
  const soma = (p, n, u, v, lado, tg, esp, meio) => { POS.push(...p); NOR.push(...n); UV.push(u, v); LADO.push(lado); VELA.push(...tg, esp); MEIO.push(...meio); COL.push(1, 1, 1); return POS.length / 3 - 1; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = (a) => { const m = Math.hypot(...a) || 1; return a.map((x) => x / m); };
  const ponto3 = (a, b, c) => { // vira a face para onde a normal manda
    const n = cruz(sub(POS.slice(b * 3, b * 3 + 3), POS.slice(a * 3, a * 3 + 3)), sub(POS.slice(c * 3, c * 3 + 3), POS.slice(a * 3, a * 3 + 3))); let d = 0; for (const i of [a, b, c]) d += n[0] * NOR[i * 3] + n[1] * NOR[i * 3 + 1] + n[2] * NOR[i * 3 + 2]; if (d < 0) IDX.push(a, c, b); else IDX.push(a, b, c); };
  const vert = (i, uc, v, lado) => {
    const p = pele(i, uc, v, lado), h = .004, u0 = Math.max(uc - .02, 0), u1 = Math.min(uc + .02, 1), v0 = Math.max(v - h, 0), v1 = Math.min(v + h, 1);
    const tu = sub(pele(i, u1, v, lado), pele(i, u0, v, lado)), tv = v < 1e-4 ? sub(pele(i, uc, .004, 0), pele(i, uc, .004, 1)) : sub(pele(i, uc, v1, lado), pele(i, uc, v0, lado));
    let n = uni(cruz(tv, tu)); const s = vao(-1 + 2 * (i + uc) / CELULAS), [, , tau] = arco(s), fora = [Math.sin(tau) * (lado ? -1 : 1), Math.cos(tau) * (lado ? -1 : 1), 0];
    if (v < 1e-4 ? n[2] > 0 : n[0] * fora[0] + n[1] * fora[1] < 0) n = n.map((x) => -x);
    const c = corda(s), e = espessura(s), esp = (perfil(v, 0, e) - perfil(v, 1, e)) * c, m = noMeio(-1 + 2 * (i + uc) / CELULAS, v), med = [m[0] + Math.sin(tau) * camber(v) * c, m[1] + Math.cos(tau) * camber(v) * c, m[2]];
    S_.push(-1 + 2 * (i + uc) / CELULAS);
    return soma(p, n, i + limita(uc, .002, .998), v, lado, uni(tu), esp, sub(p, med).map((x) => x * .86));
  };
  for (let i = 0; i < CELULAS; i++) for (const lado of [0, 1]) {
    const linha = lado ? baixo : [...cima, -.016], g = [];
    for (const v of linha) { const f = []; for (let j = 0; j <= SUB; j++) f.push(v < 0 ? vert(i, j / SUB, -v, 1) : vert(i, j / SUB, v, lado)); g.push(f); }
    // O lábio de cima da boca pertence ao pano do extradorso, embora fique do lado de baixo.
    if (!lado) for (const k of g.at(-1)) LADO[k] = 0;
    for (let a = 0; a + 1 < g.length; a++) for (let j = 0; j < SUB; j++) { const [p, q, r, s] = [g[a][j], g[a][j + 1], g[a + 1][j], g[a + 1][j + 1]]; if ((i + .5 < CELULAS / 2)) { ponto3(p, q, r); ponto3(q, s, r); } else { ponto3(p, q, s); ponto3(p, s, r); } }
  }
  // Nervuras: só o pedaço que a boca deixa ver.
  if (!leve) for (let i = 0; i <= CELULAS; i++) for (const lado of [-1, 1]) {
    const vs = [.002, .05, .13, .26, .45], ci = Math.min(i, CELULAS - 1), uc = i === CELULAS ? 1 : 0, s = vao(-1 + 2 * i / CELULAS), [, , tau] = arco(s), n = [Math.cos(tau) * lado, -Math.sin(tau) * lado, 0], g = [];
    for (const v of vs) { const a = pele(ci, uc, v, 0), b = pele(ci, uc, v, 1), par = []; for (const p of [a, b]) { S_.push(-1 + 2 * i / CELULAS); par.push(soma([p[0] + n[0] * .003, p[1] + n[1] * .003, p[2]], n, limita(i, .01, 39.99), v, 2, [Math.sin(tau), Math.cos(tau), 0], .01, [0, 0, 0])); } g.push(par); }
    for (let a = 0; a + 1 < g.length; a++) { ponto3(g[a][0], g[a][1], g[a + 1][0]); ponto3(g[a][1], g[a + 1][1], g[a + 1][0]); }
  }
  // Fecho da ponta e estabilizador: uma pele só, esticada para baixo.
  for (const lado of [-1, 1]) {
    const i = lado < 0 ? 0 : CELULAS - 1, uc = lado < 0 ? 0 : 1, s = lado, [, , tau] = arco(s), T = [Math.cos(tau) * lado, -Math.sin(tau) * lado, 0], D = [Math.cos(tau) * lado * .25 - 0, -1, .10], vs = leve ? [0, .3, .65, 1] : [0, .06, .15, .28, .44, .62, .81, 1], u = lado < 0 ? .02 : 39.98;
    const dn = uni([D[0], D[1], 0]), nF = uni([Math.abs(dn[1]) * lado, Math.abs(dn[0]), 0]);
    for (const verso of [1, -1]) { const g = [], n = nF.map((x) => x * verso); for (const v of vs) { const a = pele(i, uc, v, 0), b = pele(i, uc, v, 1), cai = .36 * Math.pow(Math.sin(Math.PI * Math.pow(limita(v * .93 + .035, 0, 1), .72)), .8), f = [];
        for (const [k, p] of [[0, a], [.5, b], [.75, [b[0] + D[0] * cai * .5, b[1] + D[1] * cai * .5, b[2] + D[2] * cai * .5]], [1, [b[0] + D[0] * cai, b[1] + D[1] * cai, b[2] + D[2] * cai]]]) { S_.push(lado); f.push(soma([p[0] + n[0] * .002, p[1] + n[1] * .002, p[2] + n[2] * .002], n, u, v, 3, [0, -1, 0], .02, [0, 0, 0])); } g.push(f); }
      for (let a = 0; a + 1 < g.length; a++) for (let k = 0; k < 3; k++) { ponto3(g[a][k], g[a][k + 1], g[a + 1][k]); ponto3(g[a][k + 1], g[a + 1][k + 1], g[a + 1][k]); } }
  }

  // Ossos: estações ao longo da envergadura, cada uma com o corpo do perfil e a aba que o freio puxa.
  const EST = 21, nv = POS.length / 3, SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4), ossos = [], inv = [], rep = [];
  for (let j = 0; j < EST; j++) { const t = -1 + 2 * j / (EST - 1), c = noMeio(t, .25), h = noMeio(t, DOBRADICA), corpo = new K.Bone(), aba = new K.Bone(); corpo.position.set(...c); aba.position.set(h[0] - c[0], h[1] - c[1], h[2] - c[2]); corpo.add(aba); ossos.push(corpo, aba);
    inv.push(new K.Matrix4().makeTranslation(-c[0], -c[1], -c[2]), new K.Matrix4().makeTranslation(-h[0], -h[1], -h[2])); rep.push({ t, c, h, tau: arco(vao(t))[2] }); }
  const pesos = (t, v) => { const a = (t + 1) / 2 * (EST - 1), j = Math.min(EST - 2, Math.max(0, Math.floor(a))), f = limita(a - j, 0, 1), d = suave(DOBRADICA - .04, .98, v); return [[j * 2, (1 - f) * (1 - d)], [j * 2 + 2, f * (1 - d)], [j * 2 + 1, (1 - f) * d], [j * 2 + 3, f * d]]; };
  for (let k = 0; k < nv; k++) pesos(S_[k], UV[k * 2 + 1]).forEach(([o, w], q) => { SI[k * 4 + q] = o; SW[k * 4 + q] = w; });

  const geo = new K.BufferGeometry(), at = (n, a, k) => geo.setAttribute(n, new K.BufferAttribute(a instanceof Array ? new Float32Array(a) : a, k));
  at('position', POS, 3); at('normal', NOR, 3); at('uv', UV, 2); at('gloss', LADO, 1); at('color', COL, 3); at('aVela', VELA, 4); at('aMeio', MEIO, 3); at('skinIndex', SI, 4); at('skinWeight', SW, 4); geo.setIndex(new K.BufferAttribute(nv > 65535 ? new Uint32Array(IDX) : new Uint16Array(IDX), 1));
  const onda = { value: new K.Vector4(0, .05, .1, 0) }, cheio = { value: new K.Vector4(1, 0, 0, 0) }, lant = { value: new K.Vector2() };
  const mat = luz.material({ side: FRENTE_E_VERSO, glossAttribute: true, cloth: 1, uniforms: { uPlacas: { value: desenhaCasco(K, leve) }, uOnda: onda, uCheio: cheio, uLanterna: lant, uAsaLuz: { value: new K.Vector4() } }, vertex: PANO_VERT, fragment: PANO_FRAG });
  const malha = new K.SkinnedMesh(geo, mat); malha.frustumCulled = false; malha.name = 'velame';
  for (let j = 0; j < EST; j++) malha.add(ossos[j * 2]);
  malha.updateMatrixWorld(true); malha.bind(new K.Skeleton(ossos, inv), new K.Matrix4());

  // Onde as linhas prendem, em coordenadas de repouso, e a mesma conta de ossos feita aqui para elas acompanharem o pano.
  const presas = []; const prende = (rib, v) => { const i = Math.min(rib, CELULAS - 1), p = pele(i, rib === CELULAS ? 1 : 0, v, 1); presas.push({ p, w: pesos(-1 + 2 * rib / CELULAS, v).filter((x) => x[1] > .002), s: [0, 0, 0] }); return presas.length - 1; };
  return { malha, ossos, rep, EST, onda, cheio, lant, presas, prende, tri: IDX.length / 3 };
}

// ================================================================== as linhas
// Cada segmento é uma fita virada para o olho. De longe ela nunca fica mais fina que um pixel: em vez disso vai ficando transparente.
const FIO_VERT = {
  pars: `attribute vec4 aFio; uniform vec2 uTela; varying vec4 vFioT; varying float vFioH; varying vec3 vFioV; varying float vFioY;`,
  main: `{ float k=position.x; vec3 A=m[3].xyz, D=m[0].xyz, B=mat3(modelMatrix)*aFio.xyz, P=A+D*k+B*(4.*k*(1.-k)); vec3 tg=normalize(D+B*(4.-8.*k)+1e-6), V=cameraPosition-P; float di=max(length(V),.01); V/=di;
    vec3 L=cross(tg,V); L/=max(length(L),1e-4); float raio=aFio.w*mix(.45,1.,smoothstep(1.,6.,di)), meio=di/(projectionMatrix[1][1]*uTela.y), lar=max(raio,meio*1.15);
    w.xyz=P+L*position.y*lar; vFioT=vec4(tg,raio/lar); vFioV=L; vFioY=position.y; vFioH=length(P-modelMatrix[3].xyz); }`,
};
const FIO_FRAG = {
  pars: 'varying vec4 vFioT; varying vec3 vFioV; varying float vFioY,vFioH; uniform vec2 uLanterna;',
  light: `vec3 o; { vec3 T=normalize(vFioT.xyz), L=normalize(vFioV), N=normalize(cross(L,T)); if(dot(N,r)>0.) N=-N; N=normalize(N*sqrt(max(1.-vFioY*vFioY,0.05))+L*vFioY);
    float fino=1.-smoothstep(.5,.95,vFioT.w), lin=sqrt(max(1.-pow(dot(T,uSun),2.),0.)), d=mix(max(dot(N,uSun),0.),lin*.42,fino), olha=max(dot(r,uSun),0.); vec3 h=normalize(uSun-r); float br=pow(sqrt(max(1.-pow(dot(T,h),2.),0.)),46.);
    vec3 k=mix(c,c*c*.55+.004,smoothstep(.2,.9,olha)); o=k*(e*d*mix(1.,.35,olha)+ambient(vP,N,open.y)*.75)+e*br*.10*(1.-.8*olha); o+=uLanterna.x*sqrt(c)*vec3(1.,.55,.24)*(.05+.42*smoothstep(1.5,7.5,vFioH)); }`,
  alpha: 'clamp(vFioT.w*1.25,0.,1.)',
};
const LANTERNA = .62, LUZ_EMBAIXO = 1.5;                                // força do pano aceso e da luz que chega embaixo, na unidade do sol
const TIR_ALTO = .50, MOSQ_X = .205, TIR_X = .245;                      // comprimento do tirante, meia distância entre mosquetões e entre topos
function criaLinhas(K, luz, leve, vel) {
  const NOS = [], SEG = [];                                             // nó: { tipo, pos, ... }; segmento: [de, para, raio, cor, freio]
  const no = (o) => { NOS.push({ pos: [0, 0, 0], ...o }); return NOS.length - 1; };
  const seg = (a, b, raio, cor, fr = 0) => SEG.push([a, b, raio, cor, fr]);
  const corA = [.72, .085, .02], corB = [.78, .42, .03], corC = [.035, .20, .22], corF = [.90, .30, .03], corE = [.55, .52, .46];
  const mao = [0, 0], polia = [0, 0], topo = [[], []];
  for (const q of [0, 1]) {
    const lado = q ? 1 : -1, rib = (o) => 20 + lado * o; mao[q] = no({ tipo: 'fixo' }); polia[q] = no({ tipo: 'tir', q, h: .455, z: .050, x: .012 });
    [['A', PONTO_A, corA, -.045, 0], ['B', PONTO_B, corB, 0, 0], ['C', PONTO_C, corC, .045, 0]].forEach(([, v, cor, z], f) => {
      const base = no({ tipo: 'tir', q, h: TIR_ALTO, z, x: 0 }); topo[q][f] = base;
      const ofs = leve ? [[2, 5], [9, 12], [15, 18]].map((a) => [a]) : [[[1, 2], [4, 5]], [[7, 8], [10, 11]], [[13, 14], [16, 17]]];
      ofs.forEach((grupo) => { const folhas = grupo.flat().map((o) => vel.prende(rib(o), v)), n1 = no({ tipo: 'meio', de: base, f: .60, folhas }); seg(base, n1, .0024, cor);
        grupo.forEach((par) => { const fo = par.map((o) => vel.prende(rib(o), v)); if (leve) { fo.forEach((k) => seg(n1, no({ tipo: 'presa', k }), .0017, cor)); return; } const n2 = no({ tipo: 'meio', de: n1, f: .52, folhas: fo }); seg(n1, n2, .0018, cor); fo.forEach((k) => seg(n2, no({ tipo: 'presa', k }), .0015, cor)); }); });
    });
    { const fo = [vel.prende(rib(19), .14), vel.prende(rib(20), .30), vel.prende(rib(20), .62)], n = no({ tipo: 'meio', de: topo[q][1], f: .72, folhas: fo }); seg(topo[q][1], n, .0018, corE); fo.forEach((k) => seg(n, no({ tipo: 'presa', k }), .0014, corE)); }
    { // freio: da mão, pela polia no tirante, abrindo em leque até o bordo de fuga
      const gr = leve ? [[3, 7], [11, 16]] : [[[2, 4], [6, 8]], [[10, 12], [14, 16]]], todos = gr.flat(2).map((o) => vel.prende(rib(o), .975)), n0 = no({ tipo: 'meio', de: polia[q], f: .46, folhas: todos, fr: q + 1 });
      seg(mao[q], polia[q], .0024, corF); seg(polia[q], n0, .0022, corF, q + 1);
      gr.forEach((g) => { const fo = g.flat().map((o) => vel.prende(rib(o), .975)), n1 = no({ tipo: 'meio', de: n0, f: .48, folhas: fo, fr: q + 1 }); seg(n0, n1, .0018, corF, q + 1);
        (leve ? [g] : g).forEach((par) => { const f2 = par.map((o) => vel.prende(rib(o), .975)); if (leve) { f2.forEach((k) => seg(n1, no({ tipo: 'presa', k }), .0014, corF, q + 1)); return; } const n2 = no({ tipo: 'meio', de: n1, f: .45, folhas: f2, fr: q + 1 }); seg(n1, n2, .0015, corF, q + 1); f2.forEach((k) => seg(n2, no({ tipo: 'presa', k }), .0014, corF, q + 1)); }); }); }
  }
  const DIV = leve ? 2 : 4, pos = [], idx = []; for (let i = 0; i <= DIV; i++) { pos.push(i / DIV, -1, 0, i / DIV, 1, 0); if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const geo = new K.BufferGeometry(); geo.setAttribute('position', new K.BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('normal', new K.BufferAttribute(new Float32Array(pos.map((_, i) => (i % 3 === 2 ? 1 : 0))), 3)); geo.setAttribute('uv', new K.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); geo.setAttribute('color', new K.BufferAttribute(new Float32Array(pos.length).fill(1), 3)); geo.setIndex(idx);
  const fio = new K.InstancedBufferAttribute(new Float32Array(SEG.length * 4), 4); fio.setUsage(35048); geo.setAttribute('aFio', fio);
  const tela = { value: new K.Vector2(1280, 720) }, mat = luz.material({ side: FRENTE_E_VERSO, uniforms: { uTela: tela, uLanterna: vel.lant, uAsaLuz: { value: new K.Vector4() } }, vertex: FIO_VERT, fragment: FIO_FRAG }); mat.transparent = true; mat.depthWrite = false;
  const malha = new K.InstancedMesh(geo, mat, SEG.length); malha.frustumCulled = false; malha.name = 'linhas'; malha.renderOrder = 6; malha.instanceMatrix.setUsage(35048);
  const cor = new Float32Array(SEG.length * 3); SEG.forEach((g, i) => cor.set(g[3], i * 3)); malha.instanceColor = new K.InstancedBufferAttribute(cor, 3);
  malha.onBeforeRender = (rd) => { const a = rd.getRenderTarget(); let h; if (a) h = a.height; else h = rd.domElement.height; if (h !== tela.value.y) { tela.value.y = h; mat.uniformsNeedUpdate = true; } };
  const M = malha.instanceMatrix.array, F = fio.array;
  // pv: matriz do velame no quadro do piloto; q9: rotação; fr: [freio esquerdo, direito]; maos: [[x,y,z],[x,y,z]]; ven: para onde o vento leva a barriga da linha solta
  function atualiza(pm, maos, fr, bambo, mosq) {
    const pr = vel.presas;
    for (let i = 0; i < NOS.length; i++) {
      const n = NOS[i], o = n.pos;
      if (n.tipo === 'presa') { const a = pr[n.k].s; o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; }
      else if (n.tipo === 'tir') { const c = mosq[n.q], x = (n.q ? 1 : -1) * ((TIR_X - MOSQ_X) * n.h / TIR_ALTO + n.x), y = n.h, z = n.z * n.h / TIR_ALTO; o[0] = pm[0] * x + pm[4] * y + pm[8] * z + c[0]; o[1] = pm[1] * x + pm[5] * y + pm[9] * z + c[1]; o[2] = pm[2] * x + pm[6] * y + pm[10] * z + c[2]; }
      else if (n.tipo === 'meio') { const b = NOS[n.de].pos, fs = n.folhas; let x = 0, y = 0, z = 0; for (let j = 0; j < fs.length; j++) { const a = pr[fs[j]].s; x += a[0]; y += a[1]; z += a[2]; } const k = 1 / fs.length, f = n.f; o[0] = b[0] + (x * k - b[0]) * f; o[1] = b[1] + (y * k - b[1]) * f; o[2] = b[2] + (z * k - b[2]) * f; if (n.fr) { const s = (1 - fr[n.fr - 1]) * bambo; o[2] += s * .16; o[1] -= s * .03; } }
    }
    for (const q of [0, 1]) { const o = NOS[mao[q]].pos, a = maos[q]; o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; }
    for (let i = 0; i < SEG.length; i++) {
      const g = SEG[i], a = NOS[g[0]].pos, b = NOS[g[1]].pos, k = i * 16, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], c = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, raio = g[2];
      M[k] = dx; M[k + 1] = dy; M[k + 2] = dz; const px = -dy / c * raio, py = dx / c * raio; M[k + 4] = px; M[k + 5] = py; M[k + 6] = 0; M[k + 8] = 0; M[k + 9] = 0; M[k + 10] = raio; M[k + 12] = a[0]; M[k + 13] = a[1]; M[k + 14] = a[2]; M[k + 15] = 1;
      const s = g[4] ? (1 - fr[g[4] - 1]) * bambo * c * .055 : c * .004; F[i * 4] = 0; F[i * 4 + 1] = -s * .12; F[i * 4 + 2] = s; F[i * 4 + 3] = raio;
    }
    malha.instanceMatrix.needsUpdate = true; fio.needsUpdate = true;
  }
  return { malha, atualiza, tri: SEG.length * DIV * 2, polia: (q) => NOS[polia[q]].pos, tela };
}

// ================================================================== o piloto
// Membros e roupa: seções anatômicas ao longo do osso. Mão, tênis, cabeça, capacete e selete: superfície implícita, que junta as formas sem emenda.
const V3 = {
  soma: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cruz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], ponto: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  uni: (a) => { const m = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / m, a[1] / m, a[2] / m]; }, mix: (a, b, t) => [mistura(a[0], b[0], t), mistura(a[1], b[1], t), mistura(a[2], b[2], t)], mag: (a) => Math.hypot(a[0], a[1], a[2]),
};
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const cone = (px, py, pz, a, b, ra, rb) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], x = px - a[0], y = py - a[1], z = pz - a[2], h = limita((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz), 0, 1), dx = x - bx * h, dy = y - by * h, dz = z - bz * h; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * h); };
const ovo = (x, y, z, a, b, c) => { const k0 = Math.sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2), k1 = Math.sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (c * c)) ** 2); return k0 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
const caixa = (x, y, z, a, b, c, r) => { const qx = Math.abs(x) - a + r, qy = Math.abs(y) - b + r, qz = Math.abs(z) - c + r, ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0); return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r; };

// Quadro de repouso: sentado, tronco reclinado 20 graus, coxas para a frente, mãos perto dos batoques.
const RECL = 20 * GRAU, U_ = [0, Math.cos(RECL), Math.sin(RECL)], F_ = [0, Math.sin(RECL), -Math.cos(RECL)];
const noTronco = (t, x = 0, f = 0) => [x + 0, U_[1] * t + F_[1] * f, U_[2] * t + F_[2] * f];
const L_BRACO = .285, L_ANTE = .255, L_COXA = .43, L_CANELA = .41;
const OMBRO = noTronco(.128, .178), QUADRIL = V3.soma(noTronco(-.40), [.095, -.012, 0]), CARAB = [MOSQ_X, -.115, -.105];
const JOELHO = V3.soma(QUADRIL, V3.uni([.06, .165, -.984]), L_COXA), TORNO = V3.soma(JOELHO, V3.uni([.0, -.83, -.56]), L_CANELA), PE_DIR = V3.uni([.06, -.12, -.99]);
const espelha = (p, q) => (q ? p : [-p[0], p[1], p[2]]);
// Dois ossos, um alvo: devolve cotovelo ou joelho.
function dobra(S, W, l1, l2, polo) {
  let d = V3.sub(W, S), m = V3.mag(d); const mm = limita(m, Math.abs(l1 - l2) + .03, l1 + l2 - .004); d = V3.uni(d); const c = limita((l1 * l1 + mm * mm - l2 * l2) / (2 * l1 * mm), -1, 1), sn = Math.sqrt(1 - c * c), k = V3.ponto(polo, d), p = V3.uni([polo[0] - d[0] * k, polo[1] - d[1] * k, polo[2] - d[2] * k]);
  return { E: [S[0] + d[0] * l1 * c + p[0] * l1 * sn, S[1] + d[1] * l1 * c + p[1] * l1 * sn, S[2] + d[2] * l1 * c + p[2] * l1 * sn], W: V3.soma(S, d, mm), p };
}
const MAO_REP = [.285, .175, -.165], PUNHO = .072;                      // centro da pegada em repouso, distância do punho até ela
const poloBraco = (h) => V3.uni([.72, mistura(-.25, -.80, suave(-.25, .15, h)), mistura(.72, .06, suave(-.28, .05, h))]);
function braco(alvo) { // alvo: centro da pegada, lado direito
  const po = poloBraco(alvo[1]); let W = V3.soma(alvo, [-.01, -PUNHO, .01]), r = dobra(OMBRO, W, L_BRACO, L_ANTE, po);
  for (let i = 0; i < 2; i++) { const f = V3.uni(V3.sub(r.W, r.E)), dir = V3.uni(V3.soma(f, [0, 1, 0], .22)); W = V3.soma(alvo, dir, -PUNHO); r = dobra(OMBRO, W, L_BRACO, L_ANTE, po); }
  const f = V3.uni(V3.sub(r.W, r.E)); return { S: OMBRO, E: r.E, W: r.W, p: r.p, mao: V3.uni(V3.soma(f, [0, 1, 0], .22)) };
}
const B0 = braco(MAO_REP);
const quadro = (d, p) => { const X = V3.uni(d), k = V3.ponto(p, X), Y = V3.uni([p[0] - X[0] * k, p[1] - X[1] * k, p[2] - X[2] * k]); return [X, Y, V3.cruz(X, Y)]; };

// Ossos: 0 quadril, 1 tronco, 2 cabeça, 3-5 braço esquerdo, 6-8 direito, 9-11 perna esquerda, 12-14 direita, 15-16 tirantes, 17-18 batoques, 19 assento
const N_OSSO = 20, EIXO_ASSENTO = [0, -.475, .045];
const JUNTA = (() => { const j = [[0, -.36, -.12], [0, -.12, -.04], noTronco(.215)]; for (const q of [0, 1]) j.push(espelha(OMBRO, q), espelha(B0.E, q), espelha(B0.W, q)); for (const q of [0, 1]) j.push(espelha(QUADRIL, q), espelha(JOELHO, q), espelha(TORNO, q)); for (const q of [0, 1]) j.push(espelha(CARAB, q)); for (const q of [0, 1]) j.push(espelha(MAO_REP, q)); j.push(EIXO_ASSENTO); return j; })();

// Oclusão: um boneco grosso feito de cápsulas basta para saber onde a luz do céu não chega.
const vultos = (() => { const c = [[noTronco(-.36), noTronco(.05), .100, .105], [noTronco(.36), [0, .32, .04], .085, .085]]; for (const q of [0, 1]) c.push([espelha(QUADRIL, q), espelha(JOELHO, q), .075, .05], [espelha(JOELHO, q), espelha(TORNO, q), .045, .035], [espelha(OMBRO, q), espelha(B0.E, q), .044, .034], [espelha(B0.E, q), espelha(B0.W, q), .034, .024]); return c; })();
const vulto = (x, y, z) => { let d = caixa(x, y * U_[1] + (z - .165) * U_[2] + .14, -y * U_[2] + (z - .165) * U_[1], .165, .27, .055, .05); d = Math.min(d, caixa(x, y + .475, z + .04, .17, .045, .20, .04)); for (const c of vultos) d = Math.min(d, cone(x, y, z, c[0], c[1], c[2], c[3])); return d; };
const oclui = (p, n) => { let o = 0, w = 1; for (let i = 1; i <= 5; i++) { const h = .022 * i * (1 + .25 * i); o += Math.max(0, h - Math.max(vulto(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h), 0)) * w / h; w *= .72; } return limita(1 - o * .42, .12, 1); };

// Junta tudo numa malha só: uma chamada de desenho para o corpo inteiro.
function novaMalha() {
  const P = [], N = [], C = [], G = [], T = [], I = [], W = [], UV = [], X = [];
  return { P, X,
    v(p, n, cor, gl, tipo, pesos, u = 0, v = 0) { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); C.push(cor[0], cor[1], cor[2]); G.push(gl); T.push(tipo, oclui(p, n), 0, 0); UV.push(u, v); for (let k = 0; k < 4; k++) { const w = pesos[k]; I.push(w ? w[0] : 0); W.push(w ? w[1] : 0); } return P.length / 3 - 1; },
    face(a, b, c) { const g = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = g(a), n = V3.cruz(V3.sub(g(b), A), V3.sub(g(c), A)); let d = 0; for (const i of [a, b, c]) d += n[0] * N[i * 3] + n[1] * N[i * 3 + 1] + n[2] * N[i * 3 + 2]; if (d < 0) X.push(a, c, b); else X.push(a, b, c); },
    // Anéis: [{ c, a, b, r(ang) -> [x, y], w, cor?, u? }]
    tubo(aneis, n, cor, gl, tipo, { dentro = false, tampa0 = false, tampa1 = false, liso = false } = {}) {
      const L = aneis.length, pt = aneis.map((A) => { const l = []; for (let k = 0; k <= n; k++) { const g = k / n * VOLTA, [x, y] = A.r(g); l.push([A.c[0] + A.a[0] * x + A.b[0] * y, A.c[1] + A.a[1] * x + A.b[1] * y, A.c[2] + A.a[2] * x + A.b[2] * y]); } return l; }), id = [];
      for (let i = 0; i < L; i++) { const A = aneis[i], l = []; for (let k = 0; k <= n; k++) { const kk = k % n, du = V3.sub(pt[i][(kk + 1) % n], pt[i][(kk + n - 1) % n]), dv = V3.sub(pt[Math.min(i + 1, L - 1)][k], pt[Math.max(i - 1, 0)][k]); let m = V3.uni(V3.cruz(du, dv)); const fora = V3.sub(pt[i][k], A.c); if ((V3.ponto(m, fora) < 0) !== (A.dentro ?? dentro)) m = [-m[0], -m[1], -m[2]]; l.push(this.v(pt[i][k], m, A.cor || cor, A.gl ?? gl, A.tipo ?? tipo, A.w, liso ? 0 : k / n, A.u ?? i / (L - 1))); } id.push(l); }
      for (let i = 0; i + 1 < L; i++) for (let k = 0; k < n; k++) { const a = id[i][k], b = id[i][k + 1], c = id[i + 1][k], d = id[i + 1][k + 1]; this.face(a, b, c); this.face(b, d, c); }
      for (const [liga, i, s] of [[tampa0, 0, 0], [tampa1, L - 1, 1]]) if (liga) { const A = aneis[i], B = aneis[s ? i - 1 : 1], m = V3.uni(V3.sub(A.c, B.c)), c = this.v(A.c, m, A.cor || cor, gl, A.tipo ?? tipo, A.w, .5, s); for (let k = 0; k < n; k++) this.face(id[i][k], id[i][k + 1], c); }
      return id;
    },
    // Chapa curva com espessura: f(u, v) devolve o ponto; u e v de 0 a 1
    placa(f, nu, nv, esp, cor, gl, tipo, w, uv = (u, v) => [u, v]) {
      const lado = [1, -1].map((s) => { const g = []; for (let i = 0; i <= nu; i++) { const l = []; for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, h = .01, p = f(u, v), du = V3.sub(f(Math.min(u + h, 1), v), f(Math.max(u - h, 0), v)), dv = V3.sub(f(u, Math.min(v + h, 1)), f(u, Math.max(v - h, 0))), n = V3.uni(V3.cruz(du, dv)), m = [n[0] * s, n[1] * s, n[2] * s]; l.push(this.v(V3.soma(p, m, esp), m, cor, gl, tipo, w, ...uv(u, v))); } g.push(l); }
        for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { this.face(g[i][j], g[i + 1][j], g[i][j + 1]); this.face(g[i + 1][j], g[i + 1][j + 1], g[i][j + 1]); } return g; });
      const beira = []; for (let i = 0; i < nu; i++) beira.push([i, 0]); for (let j = 0; j < nv; j++) beira.push([nu, j]); for (let i = nu; i > 0; i--) beira.push([i, nv]); for (let j = nv; j > 0; j--) beira.push([0, j]);
      const q = (k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]], c = f(.5, .5), b = beira.map(([i, j]) => { const a = q(lado[0][i][j]), d = q(lado[1][i][j]), n = V3.uni(V3.sub(a, c)); return [this.v(a, n, cor, gl, tipo, w, ...uv(i / nu, j / nv)), this.v(d, n, cor, gl, tipo, w, ...uv(i / nu, j / nv))]; });
      for (let i = 0; i < b.length; i++) { const [x, y] = b[i], [z, t] = b[(i + 1) % b.length]; this.face(x, y, z); this.face(y, t, z); } },
    // Fita de pano (cinto, tirante): pontos com a normal de cima, largura e meia espessura
    fita(pts, larg, esp, cor, gl, tipo, w, u1 = 0) {
      const id = []; let s = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i].p, n = V3.uni(pts[i].n), t = V3.uni(V3.sub(pts[Math.min(i + 1, pts.length - 1)].p, pts[Math.max(i - 1, 0)].p)), l = V3.uni(V3.cruz(n, t)), h = (pts[i].l ?? larg) / 2; if (i) s += V3.mag(V3.sub(p, pts[i - 1].p));
        const pe = pts[i].w || w, a = V3.soma(V3.soma(p, l, -h), n, esp), b = V3.soma(V3.soma(p, l, h), n, esp), c = V3.soma(V3.soma(p, l, h), n, -esp), d = V3.soma(V3.soma(p, l, -h), n, -esp), q = [-n[0], -n[1], -n[2]], k = [-l[0], -l[1], -l[2]];
        id.push([this.v(a, n, cor, gl, tipo, pe, -1, s + u1), this.v(b, n, cor, gl, tipo, pe, 1, s + u1), this.v(b, l, cor, gl, tipo, pe, 1, s), this.v(c, l, cor, gl, tipo, pe, 1, s), this.v(c, q, cor, gl, tipo, pe, 1, s), this.v(d, q, cor, gl, tipo, pe, -1, s), this.v(d, k, cor, gl, tipo, pe, -1, s), this.v(a, k, cor, gl, tipo, pe, -1, s)]); }
      for (let i = 0; i + 1 < id.length; i++) for (const [x, y] of [[0, 1], [2, 3], [4, 5], [6, 7]]) { this.face(id[i][x], id[i][y], id[i + 1][x]); this.face(id[i][y], id[i + 1][y], id[i + 1][x]); } },
    // Superfície implícita por rede: um vértice por cubo que o contorno cruza, puxado para cima do contorno.
    rede(f, a, b, h, pinta, leva) {
      a = a.map((v) => v - 1.6 * h); b = b.map((v) => v + 1.6 * h);
      const nx = Math.ceil((b[0] - a[0]) / h) + 1, ny = Math.ceil((b[1] - a[1]) / h) + 1, nz = Math.ceil((b[2] - a[2]) / h) + 1, D = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1); let o = 0;
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[o++] = f(a[0] + i * h, a[1] + j * h, a[2] + k * h);
      const sx = 1, sy = nx, sz = nx * ny, canto = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy], ar = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
      const grad = (x, y, z, e) => V3.uni([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
      for (let k = 0; k + 1 < nz; k++) for (let j = 0; j + 1 < ny; j++) for (let i = 0; i + 1 < nx; i++) {
        const q = i + j * sy + k * sz; let m = 0; for (let c = 0; c < 8; c++) if (D[q + canto[c]] < 0) m++; if (m === 0 || m === 8) continue;
        let x = 0, y = 0, z = 0, n = 0; for (const [u, v] of ar) { const du = D[q + canto[u]], dv = D[q + canto[v]]; if (du < 0 === dv < 0) continue; const t = du / (du - dv); x += (u & 1) + ((v & 1) - (u & 1)) * t; y += (u >> 1 & 1) + ((v >> 1 & 1) - (u >> 1 & 1)) * t; z += (u >> 2 & 1) + ((v >> 2 & 1) - (u >> 2 & 1)) * t; n++; }
        let p = [a[0] + (i + x / n) * h, a[1] + (j + y / n) * h, a[2] + (k + z / n) * h]; for (let r = 0; r < 2; r++) { const g = grad(p[0], p[1], p[2], h * .3), d = limita(f(p[0], p[1], p[2]), -h * .6, h * .6); p = V3.soma(p, g, -d); }
        let g = grad(p[0], p[1], p[2], h * .35); const t = pinta(p, g); if (leva) { [p, g] = leva(p, g); } id[q] = this.v(p, g, t.cor, t.gl ?? .1, t.tipo ?? 1, t.w, t.u ?? 0, t.v ?? 0);
      }
      const quad = (p, q, r, s) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; this.face(p, q, r); this.face(p, r, s); };
      for (let k = 1; k + 1 < nz; k++) for (let j = 1; j + 1 < ny; j++) for (let i = 1; i + 1 < nx; i++) { const q = i + j * sy + k * sz, d = D[q] < 0; if (d !== D[q + sx] < 0) quad(id[q], id[q - sy], id[q - sy - sz], id[q - sz]); if (d !== D[q + sy] < 0) quad(id[q], id[q - sx], id[q - sx - sz], id[q - sz]); if (d !== D[q + sz] < 0) quad(id[q], id[q - sx], id[q - sx - sy], id[q - sy]); }
    },
    geo(K) { const g = new K.BufferGeometry(), at = (n, a, k, t = Float32Array) => g.setAttribute(n, new K.BufferAttribute(new t(a), k)); at('position', P, 3); at('normal', N, 3); at('color', C, 3); at('gloss', G, 1); at('aPil', T, 4); at('uv', UV, 2); at('skinIndex', I, 4, Uint16Array); at('skinWeight', W, 4); g.setIndex(new K.BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(X) : new Uint16Array(X), 1)); return g; },
    get tris() { return X.length / 3; },
  };
}
const tinta = (h) => [h >> 16 & 255, h >> 8 & 255, h & 255].map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const COR = { pele: tinta(0xa86c48), camisa: tinta(0xf2e8d4), punho: tinta(0x12686c), bermuda: tinta(0xe5522f), selete: tinta(0x143c45), lateral: tinta(0x1f7276), viva: tinta(0xff8420), fita: tinta(0x232b2e), capacete: tinta(0xf6efe0), forro: tinta(0x15191b), lente: tinta(0x120a06), cabelo: tinta(0x1c120c), luva: tinta(0x11373d), tenis: tinta(0xf3efe6), sola: tinta(0xfbf8f0), meia: tinta(0xf7f4ee), metal: tinta(0xc4c9cc), tirA: tinta(0xe0421c), tirB: tinta(0x2a3336), tirC: tinta(0x12686c) };
const PELE = 0, PANO = 1, SELETE = 3, FITA = 4, CASCO = 5, VIDRO = 6, SOLA = 7, TENIS = 8, CABELO = 9, LUVA = 10, METAL = 11, PAINEL = 13, BERMUDA = 14;
const curva = (tab, t) => { let i = 0; while (i < tab.length - 2 && t > tab[i + 1][0]) i++; const a = tab[i], b = tab[i + 1], f = limita((t - a[0]) / (b[0] - a[0]), 0, 1), g = f * f * (3 - 2 * f); return a.slice(1).map((v, k) => mistura(v, b[k + 1], g)); };
const LARG = [[-.50, .150, .100], [-.40, .166, .116], [-.30, .158, .110], [-.20, .150, .106], [-.10, .158, .112], [0, .168, .118], [.06, .170, .114], [.11, .160, .104], [.15, .128, .090], [.18, .092, .074], [.21, .066, .062]];

function monta(fino, leve) {
  const fin = fino && !leve, lev = leve && !fino;                      // no celular a cabine usa o detalhe do corpo inteiro, menos nas mãos
  const M = novaMalha(), nB = fin ? 20 : lev ? 7 : 10;
  const pTronco = (t) => { const k = suave(-.36, -.10, t); return [[0, 1 - k], [1, k]]; };
  const local = (x, y, z) => [x, y * U_[1] + z * U_[2], y * F_[1] + z * F_[2]];             // x, ao longo da coluna, para a frente do peito
  // ---- camiseta: tronco e mangas numa forma só, com a costura do ombro macia
  let camisa = null;
  {
    const mg = [0, 1].map((q) => { const d = V3.uni(V3.sub(espelha(B0.E, q), espelha(OMBRO, q))); return { a: V3.soma(espelha(noTronco(.118, .125), q), d, -.01), b: V3.soma(espelha(OMBRO, q), d, .150), d, q }; });
    const f = (x, y, z) => { const [, t, fr] = local(x, y, z), [a, b] = curva(LARG, limita(t, -.5, .21)), bb = fr < 0 ? b * .94 : b, e = Math.pow(Math.pow(Math.abs(x) / a, 2.35) + Math.pow(Math.abs(fr) / bb, 2.35), 1 / 2.35); let d = (e - 1) * Math.min(a, bb) * .93; d = smax(d, t - .196, .02); d = smax(d, -.33 - t, .02);
      for (const m of mg) { let c = cone(x, y, z, m.a, m.b, .070, .0595); c = smax(c, (x - m.b[0]) * m.d[0] + (y - m.b[1]) * m.d[1] + (z - m.b[2]) * m.d[2], .008); d = smin(d, c, .055); } return d; }; camisa = f;
    if (!fino) M.rede(f, [-.36, -.34, -.24], [.36, .20, .13], lev ? .042 : .0265, (p) => {
      const [x, t] = local(...p), m = mg[x > 0 ? 1 : 0], s = V3.ponto(V3.sub(p, m.a), m.d), manga = suave(.035, .095, s) * (Math.abs(x) > .13 ? 1 : 0), q = x > 0 ? 6 : 3; const w = pTronco(t); return { cor: COR.camisa, gl: .04, tipo: PANO, w: manga > 0 ? [[w[0][0], w[0][1] * (1 - manga)], [w[1][0], w[1][1] * (1 - manga)], [q, manga]] : w, u: Math.abs(x) > .12 && cone(...p, m.a, m.b, .070, .0595) < .022 ? s : 0, v: t }; });
    else for (const m of mg) { // de dentro só se vê a boca da manga
      const X = m.d, [, Y, Z] = quadro(X, espelha(B0.p, m.q)), an = []; const w = (s) => { const k = suave(-.02, .07, s); return [[1, 1 - k], [m.q ? 6 : 3, k]]; };
      for (const [s, r, cor, dn] of [[-.03, .075], [.03, .069], [.08, .064], [.115, .063], [.134, .0632], [.135, .0634, COR.punho], [.150, .0640, COR.punho], [.1515, .0615, COR.punho, 1], [.147, .0585, COR.punho, 1], [.10, .058, COR.punho, 1]]) an.push({ dentro: !!dn, c: V3.soma(espelha(OMBRO, m.q), X, s), a: Y, b: Z, r: (g) => [Math.cos(g) * r * (1 + .03 * Math.sin(g * 3 + s * 60)), Math.sin(g) * r * (1 + .025 * Math.cos(g * 2 + s * 40))], w: w(s), cor: cor || COR.camisa });
      M.tubo(an, fin ? 22 : 12, COR.camisa, .04, PANO, { liso: true }); }
  }
  // ---- braços
  for (const q of [0, 1]) {
    const S = espelha(B0.S, q), E = espelha(B0.E, q), W = espelha(B0.W, q), po = espelha(B0.p, q), d1 = V3.uni(V3.sub(E, S)), d2 = V3.uni(V3.sub(W, E)), [, Y1, Z1] = quadro(d1, po), [, Y2, Z2] = quadro(d2, po), mao = espelha(B0.mao, q), lat = V3.uni(V3.sub([q ? 1 : -1, 0, 0], V3.soma([0, 0, 0], mao, (q ? 1 : -1) * mao[0]))), ob = q ? 6 : 3;
    // largura de lado, largura na direção do cotovelo, saliência do lado de fora, saliência do lado de dentro
    const R = [[.07, .046, .048, 0, .002], [.13, .047, .047, 0, .007], [.18, .045, .044, 0, .006], [.235, .0385, .0385, 0, .001], [.285, .0350, .0335, .0060, 0], [.325, .0395, .0350, .001, .001], [.365, .0415, .0360, 0, .003], [.42, .0385, .0330, 0, .003], [.475, .0320, .0265, 0, .001], [.52, .0290, .0215, 0, 0], [.545, .0288, .0205, 0, 0]];
    const lista = fin ? [.07, .10, .13, .16, .19, .215, .235, .255, .27, .285, .30, .315, .335, .36, .385, .41, .44, .47, .50, .525, .545] : lev ? [.10, .19, .27, .30, .36, .46, .545] : [.09, .15, .20, .245, .275, .30, .335, .375, .43, .49, .545], an = [];
    for (const s of lista) { const [ra, rb, fo, de] = curva(R, s), k = suave(-.055, .055, s - L_BRACO), c = s < L_BRACO - .05 ? V3.soma(S, d1, s) : s > L_BRACO + .05 ? V3.soma(E, d2, s - L_BRACO) : (() => { const t = (s - L_BRACO + .05) / .1, A = V3.soma(E, d1, -.05), C = V3.soma(E, d2, .05); return V3.mix(V3.mix(A, V3.soma(E, po, -.004), t), V3.mix(V3.soma(E, po, -.004), C, t), t); })();
      const T = V3.uni(V3.mix(d1, d2, k)); let y = V3.mix(Y1, Y2, k), z = V3.mix(Z1, Z2, k); const g = suave(L_BRACO + .06, L_BRACO + L_ANTE - .02, s); z = V3.mix(z, V3.ponto(z, lat) < 0 ? [-lat[0], -lat[1], -lat[2]] : lat, g); z = V3.uni(V3.sub(z, V3.soma([0, 0, 0], T, V3.ponto(z, T)))); const yy = V3.cruz(z, T); y = V3.ponto(yy, y) < 0 ? [-yy[0], -yy[1], -yy[2]] : yy;
      an.push({ c, a: z, b: y, r: (h) => { const co = Math.cos(h), se = Math.sin(h), e = Math.pow(Math.abs(co) ** 2.15 + Math.abs(se) ** 2.15, -1 / 2.15); return [co * e * ra, se * e * rb + (se > 0 ? fo * se * se * se * se : -de * se * se)]; }, w: [[ob, 1 - k], [ob + 1, k]], u: s }); }
    M.tubo(an, nB, COR.pele, .16, PELE);
  }
  // ---- mãos fechadas no batoque, luva sem ponta de dedo
  for (const q of [0, 1]) {
    const Y = espelha(B0.mao, q), W = espelha(B0.W, q), X = V3.uni(V3.sub([q ? 1 : -1, 0, 0], V3.soma([0, 0, 0], Y, (q ? 1 : -1) * Y[0]))), Zc = V3.cruz(q ? X : [-X[0], -X[1], -X[2]], Y), Z = Zc[2] < 0 ? [-Zc[0], -Zc[1], -Zc[2]] : Zc, ob = q ? 8 : 5;
    // No quadro da mão: x para o mindinho, y do punho para os nós, z para as costas da mão. A barra do batoque passa em (y .072, z -.026).
    const D = [[-.031, .080, .0098], [-.0105, .085, .0102], [.0100, .082, .0098], [.0295, .074, .0088]].map(([x, y, r]) => { const a = [x, y, .003], b = [x * 1.02, y + .010, -.036], c = [x * 1.0, y - .017, -.0465], d = [x * .98, y - .031, -.030]; return { a, b, c, d, r }; });
    const T = [[-.024, .016, -.004], [-.043, .040, -.022], [-.038, .063, -.044], [-.017, .071, -.0585]];
    const palma = (x, y, z) => { let d = caixa(x + .001 + (y - .05) * .02, y - .045, z - .001, mistura(.030, .0405, suave(.0, .07, y)), .044, .0135, .0125); d = smin(d, cone(x, y, z, [0, -.02, 0], [0, .012, 0], .0225, .023), .02); d = smin(d, cone(x, y, z, T[0], T[1], .0175, .0135), .016); d = smin(d, ovo(x - .024, y - .032, z + .010, .016, .030, .013), .012); return d; };
    const dedo = (x, y, z) => { let d = 9; for (const g of D) { let e = cone(x, y, z, g.a, g.b, g.r * 1.06, g.r * 1.0); e = smin(e, cone(x, y, z, g.b, g.c, g.r * 1.02, g.r * .93), .004); e = smin(e, cone(x, y, z, g.c, g.d, g.r * .93, g.r * .84), .004); d = d > 8 ? e : smin(d, e, .0032); } return d; };
    const polegar = (x, y, z) => smin(cone(x, y, z, T[1], T[2], .0128, .0112), cone(x, y, z, T[2], T[3], .0112, .0098), .005);
    const f = (x, y, z) => { let d = smin(palma(x, y, z), dedo(x, y, z), .010); d = smin(d, polegar(x, y, z), .006); return Math.max(d, -y - .012); };
    const h = fin ? .0058 : fino ? .0086 : lev ? .0195 : .0115;
    M.rede(f, [-.066, -.03, -.078], [.056, .108, .036], h, (p) => {
      // Distância até onde a luva acaba: meio do dedo. O sinal vai no uv e o corte sai nítido no pixel.
      const [x, y, z] = p, dd = dedo(x, y, z), dp = polegar(x, y, z), pa = palma(x, y, z); let corte = -.02; if (dd < pa - .001 && dd < dp) corte = -z - .024; else if (dp < pa && dp < dd) corte = y - .054; if (y < .004) corte = -y - .001;
      return { cor: COR.luva, gl: .10, tipo: LUVA, w: [[ob, 1]], u: corte * 40, v: y * 10 + x }; },
      (p, n) => { const s = q ? 1 : -1, v = (a) => [X[0] * a[0] + Y[0] * a[1] + Z[0] * a[2], X[1] * a[0] + Y[1] * a[1] + Z[1] * a[2], X[2] * a[0] + Y[2] * a[1] + Z[2] * a[2]]; void s; return [V3.soma(W, v(p)), v(n)]; });
    // batoque: barra na mão e as duas pernas de fita que sobem até a linha
    const C = espelha(MAO_REP, q), wb = [[17 + q, 1]], barra = []; for (const [t, r] of [[-1, .006], [-.96, .0105], [-.5, .0112], [.5, .0112], [.96, .0105], [1, .006]]) barra.push({ c: V3.soma(C, [t * .058, 0, 0]), a: [0, 1, 0], b: [0, 0, 1], r: (g) => [Math.cos(g) * r, Math.sin(g) * r], w: wb }); if (!lev) M.tubo(barra, fin ? 12 : 6, COR.viva, .3, FITA, { tampa0: true, tampa1: true });
    for (const t of [-1, 1]) M.fita([0, .3, .7, 1].map((k) => ({ p: V3.soma(C, [t * mistura(.052, .004, k ** .8), k * .115, 0]), n: [0, 0, 1] })), .0095, .0011, COR.viva, .1, FITA, wb);
  }
  // ---- bermuda
  for (const q of [0, 1]) {
    const H = espelha(QUADRIL, q), J = espelha(JOELHO, q), X = V3.uni(V3.sub(J, H)), up = V3.uni(V3.sub([0, 1, 0], V3.soma([0, 0, 0], X, X[1]))), la = V3.cruz(X, up), oc = q ? 12 : 9, an = [];
    const B = [[-.05, .104, .100, 0], [.05, .101, .097, 0], [.13, .096, .092, 0], [.21, .091, .087, .003], [.28, .089, .084, .007], [.335, .091, .085, .010], [.350, .0915, .0855, .011]];
    for (const s of fin ? [-.02, .03, .08, .12, .16, .20, .235, .27, .30, .325, .343, .350] : lev ? [-.03, .12, .27, .35] : [-.05, .05, .13, .20, .27, .32, .35]) { const [ra, rb, cai] = curva(B, s), k = suave(-.02, .13, s), am = suave(.0, .34, s); an.push({ c: V3.soma(V3.soma(H, X, s), up, -cai), a: la, b: up, r: (g) => { const co = Math.cos(g), se = Math.sin(g), dobr = 1 + am * (.022 * Math.sin(g * 5 + s * 21 + q) + .016 * Math.sin(g * 3 - s * 33)); return [co * ra * dobr, se * (se < 0 ? rb * (1 + .10 * am) : rb) * dobr]; }, w: [[0, 1 - k], [oc, k]], u: s }); }
    const f = an.at(-1); an.push({ ...f, dentro: true, r: (g) => f.r(g).map((v) => v * .970), c: V3.soma(f.c, X, .001) }, { ...f, dentro: true, r: (g) => f.r(g).map((v) => v * .950), c: V3.soma(f.c, X, -.05) });
    M.tubo(an, fin ? 26 : lev ? 8 : 14, COR.bermuda, .06, BERMUDA);
  }
  // ---- pernas, meia e tênis
  for (const q of [0, 1]) {
    const H = espelha(QUADRIL, q), J = espelha(JOELHO, q), A = espelha(TORNO, q), d1 = V3.uni(V3.sub(J, H)), d2 = V3.uni(V3.sub(A, J)), po = V3.uni(V3.sub(J, V3.mix(H, A, .5))), [, Y1, Z1] = quadro(d1, po), [, Y2, Z2] = quadro(d2, po), oc = q ? 12 : 9;
    // largura, frente e trás, joelho ou canela para a frente, barriga da perna para trás
    const R = [[.24, .072, .070, 0, 0], [.33, .061, .058, 0, 0], [.385, .056, .053, .002, 0], [.43, .0535, .049, .008, .000], [.47, .0490, .045, .004, .002], [.53, .0525, .044, .001, .013], [.58, .0525, .043, .001, .016], [.65, .0445, .038, .001, .009], [.72, .0350, .033, .001, .002], [.79, .0305, .0315, 0, 0], [.84, .0315, .0350, 0, 0]];
    const lista = fin ? [.27, .31, .345, .37, .39, .41, .43, .45, .47, .50, .53, .56, .59, .63, .67, .71, .745] : lev ? [.28, .40, .47, .57, .70, .80] : [.28, .34, .385, .415, .445, .48, .53, .58, .64, .70, .745], an = [];
    const anel = (s, mais = 0, cor) => { const [ra, rb, fr, tr] = curva(R, s), k = suave(-.075, .075, s - L_COXA), c = s < L_COXA - .06 ? V3.soma(H, d1, s) : s > L_COXA + .06 ? V3.soma(J, d2, s - L_COXA) : (() => { const t = (s - L_COXA + .06) / .12, a = V3.soma(J, d1, -.06), b = V3.soma(J, d2, .06), m = V3.soma(J, po, -.006); return V3.mix(V3.mix(a, m, t), V3.mix(m, b, t), t); })(); return { c, a: V3.uni(V3.mix(Z1, Z2, k)), b: V3.uni(V3.mix(Y1, Y2, k)), r: (g) => { const co = Math.cos(g), se = Math.sin(g); return [co * (ra + mais), se * (rb + mais) + (se > 0 ? fr * se ** 3 : -tr * se * se)]; }, w: [[oc, 1 - k], [oc + 1, k]], u: s, cor }; };
    for (const s of lista) an.push(anel(s)); M.tubo(an, fin ? 20 : lev ? 7 : 11, COR.pele, .16, PELE);
    if (!lev) M.tubo([anel(.752, .0005), anel(.75, .0035), anel(.768, .0042), anel(.79, .0040), anel(.83, .004)], fin ? 20 : 11, COR.meia, .02, PANO, { liso: true });
    const Zp = espelha(PE_DIR, q), Yp = V3.uni(V3.sub([0, 1, 0], V3.soma([0, 0, 0], Zp, Zp[1]))), Xp = V3.cruz(Yp, Zp), larg = (z) => mistura(mistura(.0345, .0480, suave(-.03, .12, z)), .036, suave(.13, .20, z)) + (z > .02 && z < .15 ? 0 : 0);
    const fs = (x, y, z) => { const by = y - .012 * suave(.10, .20, z) - .004 * suave(-.02, -.06, z), b = (z - .072) / .134, ml = larg(z) * Math.sqrt(Math.max(1 - Math.pow(Math.abs(b), 5), 0)); let d = Math.max(Math.abs(by + .0705) - .0140, Math.abs(x) - ml - .001, Math.abs(z - .072) - .134); d = d > 0 ? d : d; let u = ovo(x, y + .034, z + .028, .0365, .046, .041); u = smin(u, ovo(x, y + .034, z - .045, .0395, .038, .085), .03); u = smin(u, ovo(x, y + .050, z - .118, .0425, .0285, .070), .03); u = smin(u, cone(x, y, z, [0, -.03, -.010], [0, .016, -.014], .037, .0385), .025); u = Math.max(u, y - .018, -y - .066);
      if (fin) for (let i = 0; i < 4; i++) { const zz = .030 + i * .019, yy = .004 - i * .0095; u = Math.min(u, cone(x, y, z, [-.022, yy - .004, zz], [.022, yy - .004, zz + .007], .0032, .0032)); } return smin(d, u, .006); };
    M.rede(fs, [-.06, -.095, -.085], [.06, .035, .22], fin ? .0108 : lev ? .027 : .0145, (p) => { const [, y, z] = p, by = y - .012 * suave(.10, .20, z); return { cor: COR.tenis, gl: .08, tipo: TENIS, w: [[oc + 2, 1]], u: z, v: by }; },
      (p, n) => { const v = (a) => [Xp[0] * a[0] + Yp[0] * a[1] + Zp[0] * a[2], Xp[1] * a[0] + Yp[1] * a[1] + Zp[1] * a[2], Xp[2] * a[0] + Yp[2] * a[1] + Zp[2] * a[2]]; return [V3.soma(A, v(p)), v(n)]; });
  }
  // ---- cabeça, óculos, capacete aberto com pala
  if (!fino) {
    const HC = [0, .345, .032], wc = [[2, 1]], h = lev ? .030 : .0165;
    const pes = []; for (const [t, r, k] of [[.165, .064, 0], [.20, .057, .15], [.24, .053, .55], [.29, .053, 1]]) pes.push({ c: V3.soma(noTronco(t), [0, 0, -Math.max(0, t - .2) * .25]), a: [1, 0, 0], b: [0, 0, 1], r: (g) => [Math.cos(g) * r * 1.02, Math.sin(g) * r], w: [[1, 1 - k], [2, k]] }); M.tubo(pes, lev ? 7 : 12, COR.pele, .14, PELE);
    const rosto = (x, y, z) => { let d = ovo(x, y - .004, z - .002, .0745, .098, .094); d = smin(d, ovo(x, y + .058, z + .036, .0520, .054, .056), .035); d = smin(d, ovo(x, y + .101, z + .070, .0230, .0175, .0200), .022); d = smin(d, cone(x, y, z, [0, .004, -.093], [0, -.030, -.108], .0085, .0125), .010); d = smin(d, ovo(x, y + .063, z + .089, .021, .0095, .0095), .008); d = smin(d, ovo(Math.abs(x) - .040, y + .022, z + .066, .022, .014, .018), .035); d = smax(d, -cone(x, y, z, [-.019, -.0625, -.1005], [.019, -.0625, -.1005], .0016, .0016), .004); return d; };
    M.rede((x, y, z) => Math.max(rosto(x, y, z), z - .02, y - .03), [-.09, -.13, -.13], [.09, .05, .04], lev ? .024 : .0118, (p) => ({ cor: p[1] < -.045 && p[2] < -.02 && p[1] > -.12 ? COR.pele.map((v, i) => v * [.80, .76, .76][i]) : COR.pele, gl: .16, tipo: PELE, w: wc }), (p, n) => [V3.soma(p, HC), n]);
    const casco = (x, y, z) => { let d = ovo(x, y - .024, z - .010, .1055, .1150, .1270); d = smax(d, -(y + .066 - .030 * suave(.02, .11, z)), .012); d = smax(d, -caixa(x, y + .078, z + .135, .22, .118, .118, .03), .012); return d; };
    M.rede(casco, [-.112, -.075, -.125], [.112, .145, .142], h, (p) => ({ cor: COR.capacete, gl: .62, tipo: CASCO, w: wc, u: p[0], v: p[1] }), (p, n) => [V3.soma(p, HC), n]);
    M.placa((u, v) => { const x = (u * 2 - 1) * .086, k = Math.sqrt(Math.max(.867 - (x / .1055) ** 2, .02)), l = .062 * (1 - .32 * (u * 2 - 1) ** 2); return V3.soma(HC, [x * (1 + .06 * v), .066 - .020 * v * v - .010 * v - x * x * .9, .018 - .127 * k - l * v]); }, lev ? 5 : 10, lev ? 1 : 3, .0024, COR.capacete, .5, CASCO, wc, (u) => [(u * 2 - 1) * .086, .0]);
    M.placa((u, v) => { const a = (u * 2 - 1) * 1.12, b = v * 2 - 1, k = Math.abs(u * 2 - 1), al = .0225 * (1 - .42 * k ** 3), nariz = b < 0 ? -b * .0095 * suave(.26, .02, k) : 0; return V3.soma(HC, [.0775 * Math.sin(a), .010 + b * al + nariz - .006 * k * k, -.022 - .0835 * Math.cos(a) - .005 * (1 - b * b)]); }, lev ? 7 : 16, lev ? 1 : 4, .0016, COR.lente, 1, VIDRO, wc);
    if (!lev) M.rede((x, y, z) => smax(smin(ovo(x, y + .050, z - .060, .062, .046, .046), ovo(x, y + .082, z - .058, .040, .026, .026), .02), z < -.0 ? -z + .02 : -1, .01), [-.08, -.13, .0], [.08, .01, .13], .0165, () => ({ cor: COR.cabelo, gl: .22, tipo: CABELO, w: wc }), (p, n) => [V3.soma(p, HC), n]);
  }
  // ---- selete: encosto com airbag, assento e laterais, moldados em volta do corpo
  if (!fino) {
    const f = (x, y, z) => { const [, t, fr] = local(x, y, z), ax = Math.abs(x), af = 1 + .20 * suave(-.10, .16, t); let d = caixa(x * af, t + .115, fr + .178, .172, .262, .066, .058); d = smin(d, ovo(x, t + .335, fr + .185, .190, .150, .128), .09); d = smin(d, caixa(x, y + .507, z + .085, .186, .050, .205, .045), .07); d = smin(d, caixa(ax - .176, y + .365, z + .040, .017, .120, .125, .016), .035);
      for (const q of [0, 1]) d = smax(d, -cone(x, y, z, espelha(QUADRIL, q), espelha(JOELHO, q), .101, .092), .015); const [a, b] = curva(LARG, limita(t, -.5, .21)); d = smax(d, -(Math.hypot(x / a, fr / b) - 1) * Math.min(a, b) - .001, .015); return d; };
    M.rede(f, [-.24, -.62, -.34], [.24, .20, .40], lev ? .056 : .0335, (p) => { const [x, t, fr] = local(...p), lado = Math.abs(x) > .158 && fr > -.12; return { cor: lado ? COR.lateral : COR.selete, gl: .07, tipo: SELETE, w: ((as, w) => (as > .001 ? [[w[0][0], w[0][1] * (1 - as)], [w[1][0], w[1][1] * (1 - as)], [19, as]] : w))(suave(.05, -.09, p[2]) * suave(-.30, -.43, p[1]), pTronco(t + .06)), u: x, v: t }; });
  }
  // ---- cintos, mosquetões e tirantes
  const assenta = (p, folga = .0045) => { const h = .004; let n = [0, 0, -1]; for (let i = 0; i < 3; i++) { n = V3.uni([camisa(p[0] + h, p[1], p[2]) - camisa(p[0] - h, p[1], p[2]), camisa(p[0], p[1] + h, p[2]) - camisa(p[0], p[1] - h, p[2]), camisa(p[0], p[1], p[2] + h) - camisa(p[0], p[1], p[2] - h)]); p = V3.soma(p, n, folga - camisa(p[0], p[1], p[2])); } return { p, n }; };
  for (const q of [0, 1]) {
    const e = (p) => espelha(p, q), sx = q ? 1 : -1, c = e(CARAB), wt = [[1, 1]], w0 = [[0, .5], [1, .5]];
    if (!lev) {
      const pt = [[.02, .088, -.110], [.10, .088, -.108], [.150, .090, -.070], [.170, .092, -.030], [.172, .094, .012], [.150, .096, .055], [.105, .098, .095], [.05, .104, .118], [0, .112, .120], [-.05, .128, .112], [-.090, .148, .098], [-.120, .172, .082]].map(([t, x, f]) => { const a = assenta(noTronco(t, x, f)); return { p: e(a.p), n: e(a.n) }; }); pt.push({ p: e([.200, -.122, -.112]), n: e(V3.uni([.5, .1, -.8])) });
      M.fita(pt, .042, .0022, COR.fita, .05, FITA, wt);
      M.fita([[-.40, .186, -.02], [-.30, .190, -.055], [-.20, .198, -.085], [-.135, .203, -.100]].map(([y, x, z]) => ({ p: e([x, y, z]), n: e([1, 0, -.1]) })), .038, .0022, COR.fita, .05, FITA, w0);
    }
    M.fita([{ p: [.203, -.116, -.108], n: V3.uni([.6, .05, -.7]) }, ...[[.150, -.108, -.125], [.105, -.100, -.15], [.055, -.095, -.16], [0, -.093, -.16]].map((p) => assenta(p, .0055))].map((a) => ({ p: e(a.p), n: e(a.n) })), .030, .0022, COR.fita, .05, FITA, wt);
    // mosquetão: um tubo que dá a volta
    const nn = fin ? 18 : lev ? 6 : 12, an = []; for (let i = 0; i <= nn; i++) { const g = i / nn * VOLTA, y = Math.sin(g) * .046, z = Math.cos(g) * (.021 + .004 * Math.sin(g)), d = V3.uni([0, Math.cos(g) * .046, -Math.sin(g) * .021]), nr = V3.cruz([1, 0, 0], d); an.push({ c: [c[0], c[1] + y + .012, c[2] + z], a: [1, 0, 0], b: nr, r: (h) => [Math.cos(h) * .0058, Math.sin(h) * .0066], w: [[1, .5], [15 + q, .5]] }); } M.tubo(an, fin ? 8 : lev ? 4 : 5, COR.metal, .75, METAL);
    // tirantes A, B e C, abrindo em leque até as linhas; costura em zigue-zague no pano
    [[-.045, COR.tirA, .0135], [0, COR.tirB, .0135], [.045, COR.tirC, .0165]].forEach(([z, cor, l]) => { const pts = []; for (const k of fin ? [0, .06, .12, .3, .5, .7, .85, .93, 1] : [0, .12, .5, 1]) pts.push({ p: [c[0] + sx * (TIR_X - MOSQ_X) * k + sx * Math.abs(z) * .0, c[1] + .045 + (TIR_ALTO - .045) * k, c[2] + z * suave(0, .55, k) * (.35 + .65 * k)], n: [sx, 0, 0], l: k > .9 ? l * .75 : l * 1.15 }); M.fita(pts, l, .0013, cor, .05, FITA, [[15 + q, 1]], .5);
      if (fin) { const t = pts.at(-1).p, a2 = []; for (let i = 0; i <= 10; i++) { const g = i / 10 * VOLTA; a2.push({ c: [t[0], t[1] + .012 + Math.sin(g) * .013, t[2] + Math.cos(g) * .0075], a: [1, 0, 0], b: V3.cruz([1, 0, 0], V3.uni([0, Math.cos(g) * .013, -Math.sin(g) * .0075])), r: (h) => [Math.cos(h) * .0022, Math.sin(h) * .0022], w: [[15 + q, 1]] }); } M.tubo(a2, 6, COR.metal, .8, METAL); } });
  }
  return M;
}

// ------------------------------------------------------------------ pele, pano, casco e metal do piloto num material só
const PIL_VERT = { pars: 'attribute vec4 aPil; varying vec4 vPil; varying vec3 vRep;', main: 'vPil=aPil; vRep=position;' };
const PIL_FRAG = {
  pars: `varying vec4 vPil; varying vec3 vRep;
    float plH(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
    vec4 plN(vec3 p){ vec3 i=floor(p),f=p-i,u=f*f*(3.-2.*f),d=6.*f*(1.-f); float a=plH(i),b=plH(i+vec3(1.,0.,0.)),c=plH(i+vec3(0.,1.,0.)),e=plH(i+vec3(1.,1.,0.)),g=plH(i+vec3(0.,0.,1.)),h=plH(i+vec3(1.,0.,1.)),j=plH(i+vec3(0.,1.,1.)),k=plH(i+vec3(1.,1.,1.));
      float k1=b-a,k2=c-a,k3=g-a,k4=a-b-c+e,k5=a-c-g+j,k6=a-b-g+h,k7=-a+b+c-e+g-h-j+k; return vec4(d*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y),a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z); }
    float plFaixa(float d, float w){ float p=max(fwidth(d),1e-5); return smoothstep(w+p,w-p,abs(d)); }
    float plFolha(vec2 u){ vec2 i=floor(u); float h=plH(vec3(i,3.)), a=h*6.283; vec2 f=(fract(u)-.5+vec2(plH(vec3(i,5.))-.5,plH(vec3(i,8.))-.5)*.34)*mat2(cos(a),sin(a),-sin(a),cos(a)); float y=f.y/.40, w=.13*(1.-y*y)*(1.-.35*y), d=abs(f.x)-w; float p=fwidth(u.y)*1.2; float corpo=smoothstep(p,-p,max(d,abs(y)-1.)); return corpo*(1.-.75*smoothstep(p+.012,.0,abs(f.x)))*(1.-.45*smoothstep(p+.02,0.,abs(fract((abs(f.x)*1.4-f.y)*9.)-.5)-.38)); }`,
  paint: `
    float plT=vPil.x, plD=length(vP-cameraPosition), plP=smoothstep(12.,3.,plD), plG=vE.z; ao=vPil.y;
    if((plT>.5&&plT<1.5)||plT>13.5){ vec4 a=plN(vRep*vec3(13.,9.,13.)), b=plN(vRep*31.+7.); n=normalize(n-(a.xyz*.17+b.xyz*.055*plP)); ao*=.82+.30*a.w; }
    if(plT>13.5){ float f=plFolha(vec2(vE.x*7.,vE.y*15.)+3.3); c=mix(c,vec3(1.,.72,.36),f*.88); c=mix(c,vec3(1.,.80,.50),plFaixa(vE.y-.338,.0022)*.7); }
    else if(plT>.5&&plT<1.5){ float k=max(fwidth(vE.x),.0004); c=mix(c,vec3(.0065,.138,.150),smoothstep(.1405-k,.1405+k,vE.x)*step(vE.x,.2)); c=mix(c,vec3(1.,.24,.014),plFaixa(vE.x-.1395,.0016)*step(vE.x,.2)); }
    else if(plT<.5){ vec4 a=plN(vRep*46.); c*=.93+.14*a.w; n=normalize(n-a.xyz*.030*plP); }
    else if(plT>2.5&&plT<3.5){ // selete: gomos costurados, vivo laranja e o casco bordado nas costas
      vec4 a=plN(vRep*vec3(9.,7.,9.)); n=normalize(n-a.xyz*.14); float x=vE.x, t=vE.y, costas=smoothstep(-.02,.06,vRep.z*.94+vRep.y*.34-.12); float cos1=max(plFaixa(abs(x)-.112-.03*t,.0030),plFaixa(t+.245+x*x*1.3,.0030))*costas; c=mix(c,vec3(1.,.23,.014),cos1);
      vec2 h=vec2(x,(t+.055))/.034; float he=max(abs(h.x)*.866+abs(h.y)*.5,abs(h.y)), raio=length(vec2(x/.078,(t+.055)/.088)); vec2 s=vec2(1.732,2.)*.62, q=h, g1=mod(q+s*.5,s)-s*.5, g2=mod(q,s)-s*.5; vec2 g=dot(g1,g1)<dot(g2,g2)?g1:g2; float bo=max(abs(g.x)*1.0+abs(g.y)*.577,abs(g.y)*1.1547)-.50; float em=smoothstep(1.02,.98,raio)*costas; c=mix(c,mix(vec3(1.,.27,.018),vec3(.030,.30,.29),smoothstep(-.05,-.10,bo)),em); c=mix(c,vec3(1.,.27,.018),smoothstep(.07,.03,abs(raio-1.))*costas);
      float zi=plFaixa(t-.115+x*x*1.2,.0024)*costas*step(abs(x),.12); c=mix(c,vec3(.02),zi); }
    else if(plT>3.5&&plT<4.5){ float k=smoothstep(3.2,1.2,plD); c*=1.-.35*k*smoothstep(.16,.10,abs(abs(vE.x)-.68))*step(.35,fract(vE.y*160.)); n=normalize(n+vec3(0.,sin(vE.y*2400.)*.10*k,0.)); }
    else if(plT>4.5&&plT<5.5){ c=mix(c,vec3(1.,.25,.012),plFaixa(vE.x,.0150)); c=mix(c,vec3(.012,.115,.125),plFaixa(abs(vE.x)-.0215,.0026)); float fu=max(abs(abs(vE.x)-.052)-.0055,abs(vRep.z-.055)-.026); c=mix(c,vec3(.012),smoothstep(.002,-.001,fu)*step(.10,vE.y)); float fo=smoothstep(.955,.945,length((vRep-vec3(0.,.369,.042))/vec3(.1055,.115,.127)))*step(vRep.y,.402)*step(-.092,vRep.z-.032); c=mix(c,vec3(.010,.012,.013),fo); plG*=1.-fo; }
    else if(plT>7.5&&plT<8.5){ float z=vE.x, y=vE.y, k=max(fwidth(y),.0004), so=smoothstep(-.0560+k,-.0560-k,y); c=mix(c,vec3(.0075,.155,.165),smoothstep(-.040,-.044,z)*step(-.050,y)); c=mix(c,vec3(1.,.24,.014),plFaixa(y+.0545,.0018)); c=mix(c,vec3(.0075,.155,.165),smoothstep(.004,.007,y)); c=mix(c,vec3(.93,.90,.84),so); c*=1.-.45*so*plFaixa(y+.0665,.0016); float la=step(.022,z)*step(z,.098)*smoothstep(-.012,-.006,y+(z-.030)*.50); c=mix(c,vec3(1.,.25,.016),la*step(.42,fract((z-.030)/.019))); }
    else if(plT>9.5&&plT<10.5){ float d=vE.x, k=max(fwidth(d),.01), pe=smoothstep(-k,k,d); vec4 a=plN(vRep*70.); c=mix(c*(.85+.3*a.w),vec3(1.,.24,.014),(1.-pe)*smoothstep(-.42-k,-.42+k,d)*.9); c=mix(c,vec3(.365,.150,.070)*(.92+.16*a.w),pe); plG=mix(.10,.20,pe); plT=mix(plT,0.,step(.5,pe)); n=normalize(n-a.xyz*.05*plP); }`,
  light: `
    vec3 o; { float ls=dot(n,uSun), olha=max(dot(r,uSun),0.), fr=1.-max(-dot(n,r),0.), pele=step(plT,.5), pano=step(.5,plT)*step(plT,4.5)+step(13.5,plT), w=.16+.20*pele; vec3 sol=e;
      float d1=max((ls+w)/(1.+w),0.); vec3 d=mix(vec3(d1),vec3(pow(d1+1e-4,.80),pow(d1+1e-4,1.10),pow(d1+1e-4,1.28)),pele*.85);
      o=c*(sol*d*mix(1.,ao,.45)+ambient(vP,n,open.y)*ao);
      // Contra o sol a silhueta acende: pele fica vermelha na beira, pano fino deixa passar.
      float b=pow(fr,3.2)*pow(olha,2.); o+=sol*b*mix(sqrt(c)*.55+.10,sqrt(c)*vec3(1.05,.46,.24),pele)*(.35+.65*ao)*(1.7+.6*pano); o+=c*c*sol*max(-ls,0.)*pano*.20*ao;
      if(plG>.01){ vec3 R=reflect(r,n); float z=max(dot(R,uSun),0.), fz=.04+.96*pow(fr,5.), me=step(10.5,plT)*step(plT,11.5), vi=step(5.5,plT)*step(plT,6.5); vec3 ceu=skyAt(vec3(R.x,abs(R.y)+.02,R.z)); ceu=mix(ceu,ambient(vP,vec3(0.,-1.,0.),1.)*1.2,smoothstep(.02,-.15,R.y)); vec3 F=mix(vec3(fz),mix(c,vec3(1.),fz),me); F=mix(F,vec3(.62,.24,.06)*(.55+.45*fz)+fz*.4,vi);
        float du=mix(1.,smoothstep(.0,.7,plG),1.-me); o=mix(o,o*(1.-vi*.9),1.)+ceu*F*mix(.35*plG,1.,max(me,vi))*mix(1.,ao,.6)*du; o+=sol*pow(z,mix(18.,420.,plG*plG))*mix(.05,5.,plG*plG)*(F+.04)*step(0.,ls+.1); }
    }`,
};

function criaPiloto(K, luz, leve) {
  const mat = luz.material({ vertexColors: true, glossAttribute: true, cloth: .5, vertex: PIL_VERT, fragment: PIL_FRAG });
  const ossos = []; for (let i = 0; i < N_OSSO; i++) { const b = new K.Bone(); b.matrixAutoUpdate = false; ossos.push(b); }
  const esq = new K.Skeleton(ossos, ossos.map(() => new K.Matrix4())), malhas = [false, true].map((fino) => { const M = monta(fino, leve), h = new K.SkinnedMesh(M.geo(K), mat); h.frustumCulled = false; h.name = fino ? 'cabine' : 'piloto'; h.userData.tri = M.tris; return h; });
  const raiz = new K.Group(); raiz.add(...ossos, malhas[0]); for (const h of malhas) h.bind(esq, new K.Matrix4());
  // Matriz do osso: leva a junta de repouso para a junta de agora, com a rotação dada por três eixos.
  const poe = (i, de, para, R) => { const e = ossos[i].matrix.elements; for (let k = 0; k < 9; k++) e[k + (k / 3 | 0)] = R[k]; e[3] = e[7] = e[11] = 0; e[15] = 1; e[12] = para[0] - (R[0] * de[0] + R[3] * de[1] + R[6] * de[2]); e[13] = para[1] - (R[1] * de[0] + R[4] * de[1] + R[7] * de[2]); e[14] = para[2] - (R[2] * de[0] + R[5] * de[1] + R[8] * de[2]); };
  const rot = (A, B) => { const R = new Array(9); for (let c = 0; c < 3; c++) for (let l = 0; l < 3; l++) R[c * 3 + l] = A[0][l] * B[0][c] + A[1][l] * B[1][c] + A[2][l] * B[2][c]; return R; };
  const euler = (x, y, z) => { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); return [c * e + d * f * b, a * f, c * f * b - d * e, d * e * b - c * f, a * e, d * f + c * e * b, a * d, -b, a * c]; }; // YXZ, coluna a coluna
  const vezes = (R, p) => [R[0] * p[0] + R[3] * p[1] + R[6] * p[2], R[1] * p[0] + R[4] * p[1] + R[7] * p[2], R[2] * p[0] + R[5] * p[1] + R[8] * p[2]];
  const REP = [0, 1].map((q) => { const S = espelha(B0.S, q), E = espelha(B0.E, q), W = espelha(B0.W, q), p = espelha(B0.p, q), m = espelha(B0.mao, q), H = espelha(QUADRIL, q), J = espelha(JOELHO, q), T = espelha(TORNO, q), pj = V3.uni(V3.sub(J, V3.mix(H, T, .5))); return { b: quadro(V3.sub(E, S), p), a: quadro(V3.sub(W, E), p), m: quadro(m, [q ? 1 : -1, 0, 0]), c: quadro(V3.sub(J, H), pj), n: quadro(V3.sub(T, J), pj), p: quadro(espelha(PE_DIR, q), [0, 1, 0]) }; });
  const saida = { maos: [[0, 0, 0], [0, 0, 0]], fios: [[0, 0, 0], [0, 0, 0]], mosq: [[0, 0, 0], [0, 0, 0]], pes: [[0, 0, 0], [0, 0, 0]], olho: [0, 0, 0] };
  // P: { pe (0 sentado, 1 em pé), incl, gira, tomba, cab: [x, y, z], mao: [freioE, freioD], perna: [[coxa, joelho, abre, pe], [...]], tir: rotação dos tirantes, polia(q) }
  function posa(P) {
    const Rt = euler(P.incl, P.gira, P.tomba), Rq = euler(P.incl * .92, P.gira * .4, P.tomba * 1.15);
    poe(0, [0, 0, 0], [0, 0, 0], Rq); poe(1, [0, 0, 0], [0, 0, 0], Rt);
    { const c = Math.cos(-P.pe * 76 * GRAU), q = Math.sin(-P.pe * 76 * GRAU), R = Rq, As = [R[0], R[1], R[2], R[3] * c + R[6] * q, R[4] * c + R[7] * q, R[5] * c + R[8] * q, R[6] * c - R[3] * q, R[7] * c - R[4] * q, R[8] * c - R[5] * q]; poe(19, EIXO_ASSENTO, vezes(Rq, EIXO_ASSENTO), As); }
    const pes = noTronco(.215), pc = vezes(Rt, pes), Rc = euler(...P.cab); poe(2, pes, pc, Rc); const ol = vezes(Rc, V3.sub([0, .352, -.062], pes)); saida.olho = V3.soma(pc, ol);
    for (const q of [0, 1]) {
      const sx = q ? 1 : -1, r = REP[q], ib = q ? 6 : 3, ip = q ? 12 : 9, S = vezes(Rt, espelha(OMBRO, q)), alvo = P.mao[q], po0 = poloBraco(alvo[1]), po = [po0[0] * sx, po0[1], po0[2]];
      let m = V3.uni([0, 1, 0]), W = V3.soma(alvo, [0, -PUNHO, 0]), d = dobra(S, W, L_BRACO, L_ANTE, po);
      for (let i = 0; i < 2; i++) { m = V3.uni(V3.soma(V3.uni(V3.sub(d.W, d.E)), [0, 1, 0], .22)); W = V3.soma(alvo, m, -PUNHO); d = dobra(S, W, L_BRACO, L_ANTE, po); }
      poe(ib, espelha(B0.S, q), S, rot(quadro(V3.sub(d.E, S), d.p), r.b)); poe(ib + 1, espelha(B0.E, q), d.E, rot(quadro(V3.sub(d.W, d.E), d.p), r.a)); poe(ib + 2, espelha(B0.W, q), d.W, rot(quadro(m, [sx, 0, 0]), r.m));
      const g = V3.soma(d.W, m, PUNHO); saida.maos[q] = g; saida.mosq[q] = vezes(Rt, espelha(CARAB, q));
      const pl = P.polia(q), up = V3.uni(V3.sub(pl, g)), X = V3.uni(V3.sub([1, 0, 0], V3.soma([0, 0, 0], up, up[0]))), Z = V3.cruz(X, up); poe(17 + q, espelha(MAO_REP, q), g, [X[0], X[1], X[2], up[0], up[1], up[2], Z[0], Z[1], Z[2]]); saida.fios[q] = V3.soma(g, up, .115);
      poe(15 + q, espelha(CARAB, q), saida.mosq[q], P.tir);
      const [ct, cj, ab, cp] = P.perna[q], H = vezes(Rq, espelha(QUADRIL, q)), dir = (a, l) => V3.uni([sx * l, -Math.cos(a), -Math.sin(a)]), dc = dir(ct, ab), dn = dir(ct - cj, ab * .25), J = V3.soma(H, dc, L_COXA), T = V3.soma(J, dn, L_CANELA), pj = [0, Math.sin(ct - cj * .5), -Math.cos(ct - cj * .5)], fp = V3.uni([sx * .08, -Math.sin(cp), -Math.cos(cp)]);
      poe(ip, espelha(QUADRIL, q), H, rot(quadro(dc, pj), r.c)); poe(ip + 1, espelha(JOELHO, q), J, rot(quadro(dn, pj), r.n)); poe(ip + 2, espelha(TORNO, q), T, rot(quadro(fp, [0, 1, 0]), r.p)); saida.pes[q] = V3.soma(V3.soma(T, fp, .10), [0, -1, 0], .08);
    }
    return saida;
  }
  return { raiz, corpo: malhas[0], cabine: malhas[1], posa, mat, tri: [malhas[0].userData.tri, malhas[1].userData.tri] };
}

export function criaAsa(K, luz) {
  const leve = (luz.nivel ?? 2) < 2, grupo = new K.Group(), cockpit = new K.Group(), pivo = new K.Group(); grupo.name = 'asa'; cockpit.name = 'cockpit'; cockpit.visible = false;
  const vel = criaVelame(K, luz, leve), lin = criaLinhas(K, luz, leve, vel), pil = criaPiloto(K, luz, leve); pivo.position.set(0, CARAB[1], CARAB[2]); pivo.add(vel.malha); cockpit.add(pil.cabine); grupo.add(pivo, lin.malha, pil.raiz, cockpit); grupo.rotation.order = 'YXZ';
  const m4 = new K.Matrix4(), q1 = new K.Quaternion(), q2 = new K.Quaternion(), eu = new K.Euler(0, 0, 0, 'YXZ'), U = luz.uniforms || {};

  function posaVelame(D) {
    for (let j = 0; j < vel.EST; j++) {
      const r = vel.rep[j], t = r.t, a = Math.abs(t), la = t < 0 ? 0 : 1, corpo = vel.ossos[j * 2], aba = vel.ossos[j * 2 + 1], f = mistura(D.fr[la], D.fr[1 - la], .5 * suave(.12, 0, a));
      const puxa = f * (suave(.0, .30, a) * suave(1.06, .80, a) + .35 * suave(.3, 0, a)), pt = suave(.55, 1, a), dob = pt * (D.ponta[la] + D.arco * .10), s = t < 0 ? -1 : 1;
      // torção: o lado de dentro da curva segura, o de fora avança; a ponta respira e, na pancada, dobra e volta
      corpo.position.set(r.c[0] - s * dob * .55, r.c[1] - Math.abs(dob) * .25 - D.arco * a * a * .20, r.c[2] + D.varre * a * a + pt * Math.abs(D.ponta[la]) * .25);
      corpo.rotation.set(D.torce * t * (.35 + .65 * a) + f * .035, 0, -s * dob * .62, 'ZXY'); aba.rotation.set(-puxa * 40 * GRAU + D.bf * pt, 0, 0); corpo.updateMatrix(); aba.updateMatrix();
    }
    pivo.updateMatrix(); const P = pivo.matrix.elements, A = m4;
    for (const pr of vel.presas) { let x = 0, y = 0, z = 0; for (const [o, w] of pr.w) { const j = o >> 1, r = vel.rep[j]; let e; if (o & 1) { A.multiplyMatrices(vel.ossos[o - 1].matrix, vel.ossos[o].matrix); e = A.elements; } else e = vel.ossos[o].matrix.elements; const b = o & 1 ? r.h : r.c, dx = pr.p[0] - b[0], dy = pr.p[1] - b[1], dz = pr.p[2] - b[2]; x += w * (e[0] * dx + e[4] * dy + e[8] * dz + e[12]); y += w * (e[1] * dx + e[5] * dy + e[9] * dz + e[13]); z += w * (e[2] * dx + e[6] * dy + e[10] * dz + e[14]); }
      pr.s[0] = P[0] * x + P[4] * y + P[8] * z + P[12]; pr.s[1] = P[1] * x + P[5] * y + P[9] * z + P[13]; pr.s[2] = P[2] * x + P[6] * y + P[10] * z + P[14]; }
  }

  // Pêndulo: o velame vai aonde a física manda; o piloto vem atrás, passa um pouco e assenta.
  const S = { t: 0, r: 0, vr: 0, p: 0, vp: 0, pU: 0, pA: 0, novo: true, fr: [0, 0], pe: 0, est: .4, olhaY: 0, olhaX: 0, fase: 0, ponta: [0, 0], bate: [0, 0], arco: 0, torce: 0, giroA: 0, varre: 0 };
  const D = { fr: S.fr, ponta: S.ponta, arco: 0, torce: 0, varre: 0, bf: 0 };
  const vet = () => new K.Vector3(), pontos = { peito: vet(), olho: vet(), velame: vet(), pontaE: vet(), pontaD: vet(), peE: vet(), peD: vet(), maoE: vet(), maoD: vet() };
  const voltaA = (a) => { a = (a + Math.PI) % VOLTA; return (a < 0 ? a + VOLTA : a) - Math.PI; };
  const poseP = { pe: 0, incl: 0, gira: 0, tomba: 0, cab: [0, 0, 0], mao: [[0, 0, 0], [0, 0, 0]], perna: [[0, 0, 0, 0], [0, 0, 0, 0]], tir: null, polia: null };
  function corta() { S.novo = true; }

  function atualiza(dt, E, extra = {}) {
    dt = Math.min(Math.max(dt, 0), .1); S.t += dt; const ar = E.modo === 'voando', chao = !ar && E.modo !== 'agua', sobe = E.asaSobe ?? 1, tb = E.turbulencia ?? .1, ch = E.chacoalho ?? 0, t = S.t;
    // ---- quadro do velame
    if (S.novo) { S.pA = S.pU = E.arfa; S.p = E.arfa; S.r = E.inclina; S.vr = S.vp = 0; S.rA = E.inclina; S.fr[0] = E.freioE; S.fr[1] = E.freioD; S.pe = chao ? 1 : 0; }
    S.pU += voltaA(E.arfa - S.pA); S.pA = E.arfa; const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) { const w = 5.6, z = .42; S.vr += ((E.inclina - S.r) * w * w - 2 * z * w * S.vr) * h; S.r += S.vr * h; S.vp += ((S.pU - S.p) * w * w * .8 - 2 * .5 * w * S.vp) * h; S.p += S.vp * h; }
    if (S.p - S.pU > Math.PI * 1.5) { S.p -= VOLTA; } else if (S.p - S.pU < -Math.PI * 1.5) S.p += VOLTA;
    const at = limita((S.r - E.inclina) * .55, -.42, .42), ap = limita((S.p - S.pU) * .5, -.40, .40), solta = 1 - sobe, atras = solta * (80 * GRAU + limita(E.rampa ?? 0, -.9, .5));
    const bal = (.010 + .05 * tb) * Math.sin(t * 1.9) + .03 * ch * Math.sin(t * 23), pilR = E.inclina + at + bal * .5, vP = E.v ?? 14, pilP = chao ? 0 : (ar ? E.arfa + ap + .02 : E.arfa * .3);
    grupo.position.set(E.pos.x, E.pos.y, E.pos.z); grupo.rotation.set(pilP, -E.proa, -pilR); q1.setFromEuler(grupo.rotation);
    // asa avança no mergulho e na velocidade, recua no freio e na puxada
    const av = ar ? -.012 * limita(vP - 14, -4, 22) * .5 + .07 * Math.min(E.freioE, E.freioD) : 0; eu.set(E.arfa * (chao ? .5 : 1) + av + atras + .012 * Math.sin(t * .83) * (1 + tb * 2), -E.proa, -(E.inclina + bal + (chao ? .03 * Math.sin(t * .7) : 0)), 'YXZ'); q2.setFromEuler(eu); pivo.quaternion.copy(q1).invert().multiply(q2);
    // ---- velame vivo
    const taxa = dt > 0 ? voltaA(E.inclina - (S.rA ?? E.inclina)) / dt : 0; S.rA = E.inclina; S.torce += (limita(taxa * .045 + (E.freioD - E.freioE) * .05, -.16, .16) - S.torce) * segue(dt, .07);
    for (const q of [0, 1]) { const f = q ? E.freioD : E.freioE; S.fr[q] += (f - S.fr[q]) * segue(dt, .035); const s = q ? 1.7 : 0; const alvo = (.05 + .16 * tb) * Math.sin(t * (2.1 + q * .23) + s) + tb * .10 * Math.sin(t * 5.3 + s * 2) + ch * ch * (.9 + .5 * Math.sin(t * 17 + s)); S.ponta[q] += (alvo - S.ponta[q]) * segue(dt, .05); }
    S.arco += (limita((E.g ?? 1) - 1, -1, 3) * .34 - S.arco) * segue(dt, .16); D.arco = S.arco + .05 * Math.sin(t * 1.3); D.torce = S.torce; D.varre = .10 * (E.acel ?? 0) + .06 * (E.mergulho ?? 0); D.bf = .035 * tb * Math.sin(t * 13);
    posaVelame(D);
    vel.onda.value.set(t, tb, limita((vP - 10) / 26, .05, 1) + ch * .8, vP); const infl = mistura(.42, 1, suave(.05, .75, sobe)); vel.cheio.value.set(infl, 1, tb * .7 + Math.abs(S.fr[0]) * .15 + ch, tb * .7 + Math.abs(S.fr[1]) * .15 + ch);
    // ---- piloto
    S.pe += ((chao ? 1 : 0) - S.pe) * segue(dt, chao ? .16 : .34); const pe = S.pe, corre = E.modo === 'correndo' || (E.modo === 'pousado' && vP > .6) || (ar && pe > .25), passo = corre ? limita(vP / 4.4, .5, 2.1) : 0; S.fase += dt * passo * VOLTA * .92;
    const ras = E.rasante ?? 0, alvoE = ar ? limita(.30 + .75 * ras + .25 * (E.acel ?? 0) - .55 * Math.min(E.freioE, E.freioD) * (E.altSolo > 12 ? 1 : -.4), 0, 1.05) : 0; S.est += (alvoE - S.est) * segue(dt, .22);
    const giro = E.giroV ?? 0; S.olhaY += (limita(giro * .62 + (E.freioD - E.freioE) * .25, -.85, .85) - S.olhaY) * segue(dt, .14); S.olhaX += (limita((E.gama ?? 0) * .35, -.35, .3) - S.olhaX) * segue(dt, .2);
    const forca = corre ? Math.min(1, vP / 5) : 0; poseP.pe = pe; poseP.incl = -pe * (30 * GRAU + forca * 9 * GRAU) + (1 - pe) * (ras * .10 - .05 * Math.min(E.freioE, E.freioD)); poseP.gira = -S.olhaY * .12 + forca * pe * .10 * Math.sin(S.fase); poseP.tomba = (1 - pe) * limita(-(E.freioD - E.freioE) * .11 - giro * .03, -.15, .15);
    // A cabeça procura o horizonte e olha para dentro da curva antes do corpo.
    poseP.cab[0] = limita(-pilP * .55, -.6, .6) + S.olhaX - pe * .02 + .02 * Math.sin(t * .9); poseP.cab[1] = -S.olhaY; poseP.cab[2] = limita(pilR * .42, -.6, .6);
    for (const q of [0, 1]) { const b = S.fr[q], sx = q ? 1 : -1, m = poseP.mao[q], tr = Math.sin(t * 7 + q * 2) * .004 * (1 + tb * 4); m[0] = sx * (.268 + .045 * Math.sin(Math.PI * Math.min(b, 1)) - .035 * b); m[1] = .205 - .565 * Math.pow(b, .92) + tr; m[2] = -.158 + .035 * b - pe * .05;
      const e = S.est, fa = S.fase + (q ? Math.PI : 0), co = Math.sin(fa), sw = Math.max(0, Math.sin(fa + 1.15)), l = poseP.perna[q], sent = [mistura(99.5, 90, e), mistura(66, 17, e), .06 + .05 * (1 - e), mistura(8, -22, e)], parado = [3, 4, .10, 0], corr = [16 + 40 * co * forca + 4, 14 + 78 * sw * forca, .05, 12 + 26 * Math.sin(fa - .6) * forca];
      const ch2 = corre ? corr : parado, ba = (1 - pe) * (2.2 * Math.sin(t * 1.4 + q * 1.9) + tb * 7 * Math.sin(t * 3.7 + q)); l[0] = (mistura(sent[0], ch2[0], pe) + ba) * GRAU; l[1] = (mistura(sent[1], ch2[1], pe) + ba * .8) * GRAU; l[2] = mistura(sent[2], ch2[2], pe) + (1 - pe) * sx * giro * .02; l[3] = mistura(sent[3], ch2[3], pe) * GRAU; }
    const e = pivo.matrix.elements; poseP.tir = [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]]; poseP.polia = lin.polia; if (S.novo) { lin.atualiza(e, pil.posa({ ...poseP, polia: () => [0, .5, -.1] }).fios, S.fr, 0, [espelha(CARAB, 0), espelha(CARAB, 1)]); }
    const sa = pil.posa(poseP); lin.atualiza(e, sa.fios, S.fr, ar ? 1 : .7, sa.mosq); S.novo = false;
    if (extra.vista) { const d = extra.vista === 'dentro'; cockpit.visible = d; pil.corpo.visible = !d; }
    // ---- pontos de mundo para rastro, respingo, som e câmera
    grupo.updateMatrixWorld(true); const w = (v, p, m) => v.set(p[0], p[1], p[2]).applyMatrix4(m || grupo.matrixWorld); w(pontos.peito, [0, 0, 0]); w(pontos.olho, sa.olho); w(pontos.peE, sa.pes[0]); w(pontos.peD, sa.pes[1]); w(pontos.maoE, sa.maos[0]); w(pontos.maoD, sa.maos[1]); w(pontos.velame, [0, ALTO - .7, .3], pivo.matrixWorld);
    pontos.pontaE.setFromMatrixPosition(vel.ossos[0].matrixWorld); pontos.pontaD.setFromMatrixPosition(vel.ossos[(vel.EST - 1) * 2].matrixWorld);
    // Lanterna: sobe com a noite do motor (ou com extra.noite) e joga luz quente na água, na areia e em quem está embaixo.
    const noite = extra.acesa ?? suave(.12, .85, extra.noite ?? U.uNoite?.value ?? 0), respira = 1 + .05 * Math.sin(t * 1.1) + .10 * ch; S.acesa = (S.acesa ?? noite) + (noite - (S.acesa ?? noite)) * segue(dt, .5); vel.lant.value.set(S.acesa * respira * LANTERNA, t);
    if (U.uAsaLuz) U.uAsaLuz.value.set(pontos.velame.x, pontos.velame.y - .6, pontos.velame.z, S.acesa * respira * LUZ_EMBAIXO * suave(.3, .9, sobe));
    if (U.uAsaCor) { const s = U.uSunColor.value, a = S.acesa * respira * LANTERNA; U.uAsaCor.value.set(s.x * .20 + .05 + a * 2.2, s.y * .055 + .02 + a * .78, s.z * .006 + .006 + a * .14); } // o que a água vê do pano
    if (U.uAsaM) { m4.makeTranslation(0, ALTO - .8, .35).premultiply(pivo.matrixWorld); U.uAsaM.value.copy(m4).invert(); if (U.uAsaOn) U.uAsaOn.value = suave(.4, .9, sobe); }
  }
  // O que o voo deixa no mundo: respingo quando o pé risca a água, véu no rasante, ardentia e faísca à noite, gota na lente.
  const F = { jato: 0, rastro: 0, pe: 0, molhou: false }, faiscaDe = new K.Vector3();
  function efeitos(dt, E, ctx, { manobra = false } = {}) {
    const noite = U.uNoite?.value ?? 0, ar = E.modo === 'voando', v = E.v ?? 0, V = E.vel, b = ctx.borrifo, w = ctx.virada;
    F.jato -= dt; F.rastro -= dt;
    if (ar && E.sobreAgua && v > 9 && E.altSolo < 3.4) {
      const risca = E.agua, p = (F.pe ^= 1) ? pontos.peD : pontos.peE, forca = risca ? limita(.18 + v / 62, .25, .62) : .16 * suave(3.4, 1.6, E.altSolo) * suave(14, 28, v);
      // O jato tem fôlego de 192 partículas: 22 por segundo é o que ele aguenta sem apagar o próprio rastro.
      if (forca > .03 && F.jato <= 0) { F.jato = risca ? .06 : .10; b?.jato(p.x, risca ? .02 : .10, p.z, V.x, V.z, forca); }
      if (risca && F.rastro <= 0) { F.rastro = limita(1.25 / v, .045, .13); w?.rastro?.((pontos.peE.x + pontos.peD.x) / 2, (pontos.peE.z + pontos.peD.z) / 2, limita(.24 + v / 95, .3, .55)); }   // um toque a cada 1,25 m: os círculos se emendam num rastro só
      if (risca) ctx.quadro?.molha?.(dt * .55);
    }
    if (E.modo === 'agua' && !F.molhou) { ctx.quadro?.molha?.(1); for (let i = 0; i < 10; i++) b?.jato(E.pos.x + (i % 3 - 1) * .5, .05, E.pos.z + (i % 4 - 1.5) * .4, V.x * .5, V.z * .5, 1); w?.rastro?.(E.pos.x, E.pos.z, 1); }
    F.molhou = E.modo === 'agua';
    faiscaDe.addVectors(pontos.peE, pontos.peD).multiplyScalar(.5); w?.faisca?.(ar && manobra && noite > .3, faiscaDe, V, .5 * suave(.3, .75, noite));   // sai dos pés: o corpo continua à vista
  }
  return { grupo, cockpit, atualiza, efeitos, corta, pontos, malhas: { velame: vel.malha, linhas: lin.malha, piloto: pil.corpo, cabine: pil.cabine }, tri: { velame: vel.tri, linhas: lin.tri, piloto: pil.tri[0], cabine: pil.tri[1] } };
}
