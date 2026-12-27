// A orla pintada no chao: calcada, pista de duas faixas, separador, ciclovia, passeio, jardim de mosaico e calcadao, cada faixa no lugar que mundo.orla manda.
// Toda risca e uma integral na largura do pixel, medida na direcao certa (atravessada ou ao longo da avenida): nitida de perto, media exata de longe, sem serrilha.
const SEGMENTOS = { // letra de estencil, em caixa de 0 a 1: cada quatro numeros sao um traco
  D: [0, 0, 0, 1, 0, 1, .58, 1, .58, 1, 1, .80, 1, .80, 1, .20, 1, .20, .58, 0, .58, 0, 0, 0],
  E: [0, 0, 0, 1, 0, 1, 1, 1, 0, .52, .80, .52, 0, 0, 1, 0],
  V: [0, 1, .5, 0, .5, 0, 1, 1],
  A: [0, 0, .5, 1, .5, 1, 1, 0, .20, .36, .80, .36],
  G: [1, .80, .62, 1, .62, 1, .38, 1, .38, 1, 0, .80, 0, .80, 0, .20, 0, .20, .38, 0, .38, 0, .62, 0, .62, 0, 1, .20, 1, .20, 1, .46, 1, .46, .56, .46],
  R: [0, 0, 0, 1, 0, 1, .66, 1, .66, 1, 1, .84, 1, .84, 1, .64, 1, .64, .66, .48, .66, .48, 0, .48, .48, .48, 1, 0],
};
const n2 = v => (Math.abs(v) < 5e-7 ? 0 : v).toFixed(3);

export function orlaGLSL(mundo) {
  const F = Object.fromEntries((mundo.orla ?? [['calcada', -10.5, -7.9], ['pista', -7.9, -.7], ['separador', -.7, -.35], ['ciclovia', -.35, 2.45], ['passeio', 2.45, 4.65], ['jardim', 4.65, 8.15], ['calcadao', 8.15, 13.4]]).map(([n, a, b]) => [n, [a, b]]));
  const { calcada: C, pista: P, separador: S, ciclovia: B, passeio: W, jardim: J, calcadao: K } = F, meio = (P[0] + P[1]) / 2, mc = (B[0] + B[1]) / 2, passo = mundo.orla_passo ?? 70, pt = mundo.orla_pontas ?? [[0, 0, 0, 0], [0, 0, 0, 0]];
  const palavra = 'DEVAGAR', tr = [], ini = [0]; for (const l of palavra) { const q = SEGMENTOS[l]; for (let i = 0; i < q.length; i += 4) tr.push(q.slice(i, i + 4)); ini.push(tr.length); }
  const LL = .285, VAO = .085, ALT = 1.75, LARG = palavra.length * (LL + VAO) - VAO; // letra, espaco entre letras, altura ao longo da pista
  const temPonta = pt[0][2] || pt[0][3], d0 = `dot(p-vec2(${n2(pt[0][0])},${n2(pt[0][1])}),vec2(${n2(pt[0][2])},${n2(pt[0][3])}))`, d1 = `dot(vec2(${n2(pt[1][0])},${n2(pt[1][1])})-p,vec2(${n2(pt[1][2])},${n2(pt[1][3])}))`;
  // lugar: serve ao vertice e ao pixel. orlaVao: 1 no trecho com calcadao, a pelo menos a metros do comeco e b do fim
  const lugar = `const float ORLA_MAR=${n2(K[1])}, ORLA_FIM=${n2(C[0])}; float orlaVao(vec2 p, float a, float b){ return ${temPonta ? `smoothstep(a-1.,a+1.,${d0})*smoothstep(b-1.,b+1.,${d1})` : '1.'}; }`;
  const pinta = `
  float cobre(float x, float a, float b, float w){ return clamp((clamp(x+w*.5,a,b)-clamp(x-w*.5,a,b))/w,0.,1.); } // quanto do pixel cai entre a e b
  float traco(float s, float P, float L, float w){ vec2 t=vec2(s+w*.5,s-w*.5), q=floor(t/P)*L+min(mod(t,P),vec2(L)); return clamp((q.x-q.y)/w,0.,1.); } // tracejado: L aceso a cada P
  float junta(float s, float P, float e, float w){ return traco(s+e*.5,P,e,w); } // risca fina de largura e a cada P
  const vec4 TR[${tr.length}]=vec4[${tr.length}](${tr.map(t => `vec4(${t.map(v => v.toFixed(2)).join(',')})`).join(',')}); const int TI[${ini.length}]=int[${ini.length}](${ini.join(',')});
  // q: metros a partir do pe da palavra, x para a direita de quem dirige, y para a frente
  float devagar(vec2 q, vec2 w){ q.x+=${n2(LARG / 2)}; if(q.x<-.1||q.y<-.1||q.x>${n2(LARG + .1)}||q.y>${n2(ALT + .1)}) return 0.; int k=clamp(int(q.x/${n2(LL + VAO)}),0,${palavra.length - 1}); vec2 u=vec2(q.x-float(k)*${n2(LL + VAO)},q.y); float d=9.;
    for(int i=TI[k];i<TI[k+1];i++){ vec4 s=TR[i]*vec4(${n2(LL)},${n2(ALT)},${n2(LL)},${n2(ALT)}); s.xz=mix(vec2(.03),vec2(${n2(LL - .03)}),s.xz/${n2(LL)}); vec2 a=(u-s.xy)*vec2(1.,.38), b=(s.zw-s.xy)*vec2(1.,.38); d=min(d,length(a-b*clamp(dot(a,b)/dot(b,b),0.,1.))); }
    float e=max(max(w.x,w.y*.38),.006); return clamp((.037-d)/e+.5,0.,1.)*min(1.,.075/e); }
  // via: (metros ate o eixo, metros andados). Devolve quanto do pixel e orla; escreve cor, brilho e o miudo da normal
  float orla(vec2 p, vec2 via, vec2 px, vec2 py, vec4 A, vec4 B_, vec4 C, vec3 areia, inout vec3 c, inout float gl, inout vec2 inc){
    float x=via.x, s=via.y; vec2 T=vec2(-viaG.y,viaG.x), w=max(vec2(abs(dot(viaG,px))+abs(dot(viaG,py)),abs(dot(T,px))+abs(dot(T,py))),vec2(.004)); float em=cobre(x,ORLA_FIM,ORLA_MAR,w.x)*${temPonta ? `clamp(${d0}/w.y+.5,0.,1.)*clamp(${d1}/w.y+.5,0.,1.)` : '1.'}; if(em<=0.) return 0.;
    float pix=max(w.x,w.y), perto=smoothstep(.045,.012,pix), medio=smoothstep(.5,.12,pix), grao=(C.b-.5)*perto; vec3 branco=vec3(.56,.545,.50), amarelo=vec3(.50,.27,.035), v=vec3(.40,.375,.33);
    float gasta=.42+.58*smoothstep(.34,.60,C.r*.55+B_.b*.45), suja=smoothstep(.42,.78,B_.a*.55+A.r*.45), faixa=0.; vec2 rel=vec2(0.);
    if(x<${n2(P[0] + .6)}){ // ---- calcada da cidade: placa de concreto, guia gasta. Na boca de cada rua ela se abre
      float ru=maskB(p+viaG*(${n2(C[0] - 1.2)}-x)).y, kb=clamp((x-(${n2(C[0])}))/${n2(P[0] - C[0])},0.,1.); faixa=smoothstep(.90-.34*kb,.99-.34*kb,ru); float placa=dado1(ivec2(floor(vec2(x/1.3,s/1.6)))+ivec2(40,900));
      v=vec3(.335,.318,.285)*(.80+.26*placa*medio+.13*(1.-medio)+.22*C.b)*(1.-.30*suja); v*=1.-.55*max(junta(s,1.6,.022,w.y),junta(x-(${n2(C[0])}),1.3,.018,w.x));
      v=mix(v,vec3(.47,.445,.39)*(.72+.40*gasta)*(1.-.6*junta(s,.9,.03,w.y)),cobre(x,${n2(P[0] - .17)},${n2(P[0])},w.x)); v=mix(v,vec3(.105,.10,.092),faixa); }
    float pi=cobre(x,${n2(P[0])},${n2(P[1])},w.x);
    if(pi>0.){ // ---- pista: asfalto cinza de sol e maresia, remendo, trilho de pneu, sarjeta
      float r1=dado1(ivec2(floor(vec2((x+.4*B_.r)/2.6,s/7.3)))+77), trilho=cobre(abs(abs(x-(${n2(meio)}))-1.72),.52,1.02,.30); vec3 asf=vec3(.098,.095,.092)*(.90+.14*A.r+.10*B_.b+.10*C.b)*(1.-.20*step(.84,r1)*medio)*(1.-.15*trilho*medio)*(1.+.55*grao); asf*=1.-.25*smoothstep(.70,.82,B_.a)*medio; // rachadura selada
      float oleo=cobre(abs(x-(${n2(meio)})),1.60,1.84,.25)*smoothstep(.45,.7,B_.r)*medio; asf*=1.-.22*oleo; float sar=max(cobre(x,${n2(P[0])},${n2(P[0] + .42)},w.x)*(1.-faixa),cobre(x,${n2(P[1] - .34)},${n2(P[1])},w.x)); asf=mix(asf,mix(vec3(.185,.176,.160)*(.7+.5*C.b),areia*.62,.55*smoothstep(.45,.75,B_.r)),sar*.9); asf*=1.-.62*cobre(x,${n2(P[0])},${n2(P[0] + .07)},w.x)*(1.-faixa);
      float zs=abs(abs(s)-${n2(passo / 2)}), livre=1.-cobre(zs,-9.,2.35,w.y), l=x-(${n2(meio)}); // travessia: zebra, faixa de retencao e DEVAGAR para quem vem
      float am=cobre(abs(l),.075,.195,w.x)*livre, br=max(cobre(x,${n2(P[0] + .56)},${n2(P[0] + .68)},w.x)*(1.-faixa),cobre(x,${n2(P[1] - .58)},${n2(P[1] - .46)},w.x))*livre; br=max(br,cobre(zs,-9.,1.6,w.y)*traco(l+.21,.84,.42,w.x)*cobre(abs(l),-9.,${n2((P[1] - P[0]) / 2 - .5)},w.x));
      float d=s-(s>0.?1.:-1.)*${n2(passo / 2)}; vec2 q=l>0.?vec2(l-1.72,d+15.5):vec2(-l-1.72,15.5-d); br=max(br,cobre(q.y,12.4,12.8,w.y)*cobre(q.x,-1.45,1.28,w.x)); br=max(br,devagar(q,w));
      asf=mix(asf,amarelo,am*(.55+.45*gasta)); asf=mix(asf,branco,br*(.50+.50*gasta)); v=mix(v,asf,pi); }
    v=mix(v,mix(vec3(.30,.285,.255)*(.62+.5*C.b),areia*.6,.35*B_.r),cobre(x,${n2(S[0])},${n2(S[1])},w.x));
    float ci=cobre(x,${n2(B[0])},${n2(B[1])},w.x);
    if(ci>0.){ // ---- ciclovia: vermelho que o sol comeu, amarelo no meio, branco nas bordas
      float lixa=smoothstep(.46,.80,B_.a*.45+C.r*.30+A.r*.25); vec3 ver=mix(vec3(.335,.128,.092),vec3(.345,.232,.192),lixa*.85)*(.84+.20*A.r+.20*C.b)*(1.+.35*grao); ver*=1.-.30*junta(s,5.,.03,w.y)-.10*suja; float l=x-(${n2(mc)}), zs=abs(abs(s)-${n2(passo / 2)}), livre=1.-cobre(zs,-9.,1.9,w.y);
      ver=mix(ver,branco,(.45+.5*gasta)*max(cobre(x,${n2(B[1] - .17)},${n2(B[1] - .05)},w.x),cobre(x,${n2(B[0] + .05)},${n2(B[0] + .13)},w.x)*.8)); ver=mix(ver,amarelo,(.55+.45*gasta)*livre*cobre(abs(l),-9.,.055,w.x)*traco(s,1.6,.75,w.y)); ver=mix(ver,branco,(.4+.45*gasta)*cobre(zs,-9.,1.6,w.y)*traco(l+.2,.8,.4,w.x)*cobre(abs(l),-9.,1.15,w.x)); v=mix(v,ver,ci); }
    float pa=cobre(x,${n2(W[0])},${n2(W[1])},w.x);
    if(pa>0.){ // ---- passeio: concreto claro e o piso tatil, com ressalto de verdade perto
      float placa=dado1(ivec2(floor(vec2((x-${n2(W[0])})/1.1,s/2.2)))+ivec2(7,310)); vec3 k=vec3(.435,.410,.360)*(.85+.17*placa*medio+.085*(1.-medio)+.14*C.b)*(1.-.22*suja); k*=1.-.45*max(junta(s,2.2,.02,w.y),junta(x-${n2(W[0])},1.1,.016,w.x)); float ta=cobre(x,${n2(W[1] - .78)},${n2(W[1] - .38)},w.x), fr=x-${n2(W[1] - .78)}; k=mix(k,vec3(.36,.285,.150)*(.72+.35*gasta)*(1.-.5*junta(s,.4,.012,w.y))*(1.-.34*traco(fr,.1,.05,w.x)),ta*.85); rel.x+=ta*perto*(fract(fr/.1)<.5?1.:-1.)*smoothstep(.0,.2,abs(fract(fr/.1)-.5))*.10; v=mix(v,k,pa); }
    float ja=cobre(x,${n2(J[0])},${n2(J[1])},w.x);
    if(ja>0.){ // ---- mosaico portugues: ondas pretas e brancas ao longo do passeio, moldura de pedrinha clara
      float on=x-${n2(J[0])}+.31*sin(s*2.0944)+.05*sin(s*5.1+1.); vec2 wo=vec2(w.x+w.y*.66,0.); float bn=traco(on,.78,.34,wo.x); bn=max(bn,max(cobre(x,${n2(J[0])},${n2(J[0] + .30)},w.x),cobre(x,${n2(J[1] - .30)},${n2(J[1])},w.x)));
      vec2 g=vec2(x,s)/.062, i=floor(g); float fi=mod(i.y,2.)*.5; i.x=floor(g.x+fi); vec2 f=abs(fract(vec2(g.x+fi,g.y))-.5); float h=dado1(ivec2(i)+ivec2(501,77)), rej=smoothstep(.36,.49,max(f.x,f.y))*perto; vec3 k=mix(vec3(.060,.059,.062)*(.7+.7*h),vec3(.545,.525,.470)*(.76+.34*h),bn); k=mix(k,vec3(.20,.185,.155),rej*.8); k=mix(k,areia*.8,.10+.22*smoothstep(.45,.75,B_.r)); rel+=(vec2(h,fract(h*7.3))-.5)*.10*perto; v=mix(v,k,ja); }
    float cd=cobre(x,${n2(K[0])},${n2(K[1])},w.x);
    if(cd>0.){ // ---- calcadao: piso avermelhado, tijolinho perto, painel de longe, e o arremate de concreto onde o guarda-corpo se prende
      vec2 g=vec2((x-${n2(K[0])})/.11,s/.22); float li=floor(g.x); g.y+=.5*mod(li,2.); float h=dado1(ivec2(li,floor(g.y))+ivec2(33,210)), rej=max(junta(x-${n2(K[0])},.11,.008,w.x),junta(s+.11*mod(li,2.),.22,.008,w.y)); vec3 k=mix(vec3(.330,.188,.142),vec3(.345,.232,.188),smoothstep(.35,.75,A.a*.5+B_.r*.5))*(.86+.20*h*medio+.10*(1.-medio)+.16*A.r)*(1.-.18*suja); k*=1.-.42*rej*smoothstep(.10,.03,pix)-.28*max(junta(s,3.52,.03,w.y),junta(x-${n2(K[0])},1.76,.024,w.x));
      k=mix(k,vec3(.44,.41,.355)*(.78+.3*C.b),max(cobre(x,${n2(K[0])},${n2(K[0] + .16)},w.x),cobre(x,${n2(K[1] - .30)},${n2(K[1])},w.x))); v=mix(v,k,cd); }
    // areia que o vento sobe: lingua comprida atravessando o piso, cheia junto da borda, e um fio nas juntas
    float beira=ORLA_MAR-x, lin=texture(uRuido,vec2(s/5.7,x/23.)).r*.6+B_.r*.25+C.b*.15, sopra=smoothstep(.70-.46*exp(-max(beira,0.)/1.5)-.10*exp(-max(beira,0.)/5.),.80-.36*exp(-max(beira,0.)/1.5),lin); v=mix(v,areia,sopra*.92*(1.-.75*pi)*step(${n2(P[1])},x)); v=mix(v,areia*.9,.07+.05*C.b);
    gl=mix(gl,.05+.03*pi,em); inc=mix(inc,rel.x*viaG+rel.y*T,em); c=mix(c,v,em); return em; }`;
  return { lugar, pinta };
}
