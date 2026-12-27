// Areia seca de verdade: monte e buraco de muito pe, trilha de pegadas, ondinha de vento, rastro de rodo e de trator, mancha umida e grao.
// O relevo miudo entra como inclinacao e como sombra curta: com o sol a 9 graus, cada buraco de 3 cm faz 20 cm de sombra, e e isso que faz areia parecer areia.
export const areiaGLSL = `
  // altura do pisado, em metros. Manchas de fbm sem celula: nada de rejunte
  float pisado(vec2 p){ return (texture(uRuido,mat2(.81,.587,-.587,.81)*p/11.3).r-.5)*.150+(texture(uRuido,mat2(.47,-.883,.883,.47)*p/3.7+.31).r-.5)*.046; }
  // uma trilha a cada D metros, na direcao d: pe esquerdo, pe direito, borda levantada. Devolve inclinacao (xy) e quanto do chao e trilha (z)
  vec3 pegadas(vec2 p, vec2 d, float D, float k, float fino){ vec2 e=vec2(-d.y,d.x); float u=dot(p,d), v=dot(p,e)+(vale(vec2(u/11.,k*7.1))-.5)*3.4+(vale(vec2(u/3.1,k*3.7))-.5)*.5, j=floor(v/D); vec4 h=dado4(ivec2(int(j),int(k)*19+7)); if(h.x>.72) return vec3(0.);
    float cv=v-(j+.28+.44*h.y)*D, tr=exp(-cv*cv/.05); if(fino<=0.||abs(cv)>.4) return vec3(0.,0.,tr); float st=.33+.09*h.z, a=u/st+h.w*9., i=floor(a), lado=mod(i,2.)*2.-1.; vec2 g=dado4(ivec2(int(i),int(j)*7+int(k)*131)).xy-.5; float du=(a-i-.5)*st-g.x*.05, dv=cv-lado*(.075+.03*h.y)-g.y*.03;
    vec2 q=vec2(du/.122,dv/(.036+.013*smoothstep(-.1,.1,du))); float r=dot(q,q); if(r>6.) return vec3(0.,0.,tr); float dh=(.012+.012*h.z)*(2.*r*exp(-r*r)-.34*(r-1.9)*exp(-(r-1.9)*(r-1.9)*.9)); vec2 gr=clamp(dh*2.*vec2(du/.0164,dv/.0024),-.55,.55); return vec3((gr.x*d+gr.y*e)*fino,tr); }
  // s metros acima da agua, gs para a terra, umido 0 a 1 na beira. Escreve cor, inclinacao e sombra propria
  void areiaSeca(vec2 p, float s, float lat, vec2 px, vec2 py, float pix, float umido, vec4 A, vec4 B_, vec4 C, inout vec3 v, out vec2 inc, out float som){
    vec2 S=normalize(uSun.xz+1e-5); float tan_=max(uSun.y,.02)/max(length(uSun.xz),.05), seco=1.-umido, corre=smoothstep(.62,.36,A.r*.55+B_.a*.45); inc=vec2(0.); som=1.;
    // rodo: quadro alisado perto dos guarda-sois, com riscos paralelos
    float liso=0.; if(pix<.16&&s>12.&&s<62.){ vec2 q=p/6.4, i=floor(q); vec4 h=dado4(ivec2(i)+ivec2(611,83)); if(h.x<.34){ float an=1.45+(h.y-.5)*1.1; vec2 d=vec2(cos(an),sin(an)), o=(q-i-.5)*6.4-(h.zw-.5)*1.6, r=vec2(dot(o,d),dot(o,vec2(-d.y,d.x))); r.y+=.10*sin(r.x*1.3+h.x*40.); float dentro=smoothstep(.25,-.05,max(abs(r.x)-2.1,abs(r.y)-1.7)+(C.r-.5)*.5); liso=dentro*seco;
      float wr=abs(dot(vec2(-d.y,d.x),px))+abs(dot(vec2(-d.y,d.x),py)), sulco=smoothstep(.032,.010,wr), faixa=fract(r.y/.62)-.5; inc+=vec2(-d.y,d.x)*liso*(cos(r.y*112.)*.17*sulco+faixa*exp(-faixa*faixa*60.)*1.5*smoothstep(.12,.04,pix)); } }
    // monte e buraco, com a sombra que cada um faz
    float forca=mix(1.,.42,corre)*(1.-.72*liso)*(1.-.82*umido), perto=smoothstep(.62,.10,pix); if(perto*forca>.01){ float e=max(.035,pix*.8), h0=pisado(p), h1=pisado(p+S*e), h2=pisado(p+vec2(-S.y,S.x)*e); vec2 g=vec2(h1-h0,h2-h0)/e*forca; inc+=(S*g.x+vec2(-S.y,S.x)*g.y)*mix(.7,1.,perto);
      if(NIVEL>0&&pix<.22&&tan_<.6){ float o1=pisado(p+S*.15)-h0-.15*tan_/forca, o2=pisado(p+S*.42)-h0-.42*tan_/forca; som=1.-.62*smoothstep(-.004,.016,max(o1,o2))*smoothstep(.22,.09,pix); } }
    // ondinha de vento onde pouca gente pisou
    float ond=corre*(1.-liso)*seco*smoothstep(7.,15.,s); if(ond>.01){ const vec2 V=vec2(.34,.94); float wr=abs(dot(V,px))+abs(dot(V,py)), k=smoothstep(.055,.018,wr); if(k>0.){ float fa=dot(p,V)*62.+(B_.r-.5)*21.+(A.r-.5)*46.+(C.r-.5)*2.6, x=sin(fa+.45*sin(fa)); inc+=V*(x*.155*k*ond*(.55+.9*C.r)); } }
    // pegadas: quem vai para a agua, quem cruza, quem anda ao longo
    float fino=smoothstep(.115,.028,pix), vis=smoothstep(.55,.10,pix)*smoothstep(2.,6.,s); if(vis>0.){ vec3 t=pegadas(p,vec2(.985,.17),3.3,1.,fino), q=pegadas(p,vec2(.16,.987),4.1,2.,fino); inc+=(t.xy+q.xy)*(1.-liso*.7); float tr=max(t.z,q.z); if(NIVEL>1&&pix<.12){ vec3 o=pegadas(p,vec2(.72,-.69),3.8,3.,fino), z=pegadas(p,vec2(.60,.80),5.2,4.,fino); inc+=o.xy+z.xy; tr=max(tr,max(o.z,z.z)); } v*=1.-.10*tr*vis*(1.-liso); }
    // trator da limpeza: dois trilhos compridos ao longo da praia, que o povo ja comecou a apagar
    float tl=lat-ORLA_MAR-9.5-(A.r-.5)*9., tz=abs(abs(tl)-.86), wt=max(pix,.02), tri=clamp((.17-tz)/wt+.5,0.,1.)*min(1.,.34/wt)*smoothstep(.30,.55,B_.r+C.b*.25-.1)*seco*step(ORLA_MAR,lat)*step(lat,58.); v*=1.-.13*tri;
    // cor: grao, concha, fiapo escuro, mancha umida e areia mais clara no topo do monte
    float g1=smoothstep(.014,.004,pix); if(g1>0.){ float gr=texture(uRuido,p/.83).b, gq=texture(uRuido,mat2(.6,.8,-.8,.6)*p/.29).b; v*=1.+((gr-.5)*.34+(gq-.5)*.40)*g1; float pi=dado1(ivec2(floor(p*95.))); v=mix(v,vec3(.72,.69,.62),step(.9965,pi)*g1*.8); v*=1.-.55*step(pi,.0035)*g1; }
    float ma=smoothstep(.55,.72,A.r*.50+B_.a*.32+.18*C.r)*smoothstep(70.,18.,s); v*=mix(vec3(1.),vec3(.78,.765,.75),ma*.8); v*=1.+.10*(B_.r-.5)+.12*(C.b-.5)*smoothstep(.5,.1,pix);
  }`;
