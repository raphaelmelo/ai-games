// O que a noite faz na água: o reflexo quebrado de tudo que brilha no céu e a ardentia, a água que acende azul onde é mexida.
// O motor inclui este trecho no shader do mar (e a parte sem textura nova no chão). Os uniformes nascem aqui, neutros: de dia custam uma comparação.
export function aguaUniformes(K, luz) {
  const U = luz.uniforms; if (U.uEspelho) return U;
  return Object.assign(U, { uEspelho: { value: luz.preto }, uEspelhoOn: { value: 0 }, uEspelhoM: { value: new K.Matrix4() }, uFesta: { value: new K.Vector4(0, 0, 0, 1) }, uRastroQ: { value: new K.Vector4(0, 0, 0, 0) } });
}
// brilhoFogo: a imagem da queima desenhada de cabeça para baixo é lida na direção em que a onda devolve o olhar. Onda que cabe no pixel desloca o reflexo; onda menor que o pixel (sig) borra para cima e para baixo. É esse borrão que faz a coluna.
export const reflexoGLSL = `
  #ifndef REFLEXO
  #define REFLEXO
  uniform sampler2D uEspelho; uniform float uEspelhoOn; uniform mat4 uEspelhoM; uniform vec4 uFesta;
  vec3 brilhoFogo(vec3 p, vec3 n, vec3 V, float sig){ if(uEspelhoOn<.5) return vec3(0.);
    float longe=clamp(length(uFesta.xz-p.xz),70.,1500.), ab=sqrt(sig+.0006)*1.35, j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5, W=0., lod=clamp(log2(ab*14.),0.,2.2); vec2 vx=normalize(V.xz+1e-5); vec3 s=vec3(0.);
    for(int i=0;i<7;i++){ float t=(float(i)+.5+j)/3.5-1.; vec3 m=normalize(n+vec3(vx.x,0.,vx.y)*(t*ab*1.5)), r=reflect(-V,m); r.y=abs(r.y)+.004; vec3 q=p+r*(longe/max(length(r.xz),.25)); vec4 c=uEspelhoM*vec4(q.x,-q.y,q.z,1.); if(c.w<=0.) continue;
      vec2 u=c.xy/c.w*.5+.5, b=smoothstep(vec2(-.01),vec2(.03),u)*smoothstep(vec2(1.01),vec2(.97),u); float g=exp(-t*t*1.7); s+=textureLod(uEspelho,u,lod).rgb*(g*b.x*b.y); W+=g; }
    return s/max(W,1e-3); }
  #endif
`;
// ardentia: rolo, renda e crista vêm da onda que quebra; lamb da lambida na areia; o rastro vem de quem passou. Cada alga acende sozinha: por isso o azul é feito de grão e de fio, nunca de tinta chapada.
export const ardentiaGLSL = `
  #ifndef ARDENTIA
  #define ARDENTIA
  uniform vec4 uRastroQ;
  // esteira: miolo aceso por onde passou o pé ou a ponta da asa e, atrás, as duas ondas que abrem em V. Cada toque se liga ao seguinte; um salto de lugar ou de hora corta a linha
  vec2 rastroEm(vec2 p){ if(uRastroQ.w<=0.||distance(p,uRastroQ.xy)>uRastroQ.z) return vec2(0.); float m=0., a=0.; for(int i=0;i<24;i++){ vec4 r=uRastro[i], s=uRastro[(i+1)%24]; if(r.w>3.||r.z<=0.) continue; vec2 e=s.xy-r.xy; float L=dot(e,e), lig=s.w<=3.&&s.z>0.&&L<200.&&abs(s.w-r.w)<.7?1.:0., t=lig*dot(p-r.xy,e)/max(L,1e-4), h=clamp(t,0.,1.), lado=mix(1.,smoothstep(.62,.50,abs(t-.5)),lig), d=distance(p,r.xy+e*h), id=mix(r.w,s.w,h), f=mix(r.z,s.z,h), v=f*exp(-id*.80)*smoothstep(3.,2.0,id), R=.26+.42*f+id*.30, q=d/R; m=max(m,v*exp(-q*q*2.2)); a=max(a,v*lado*exp(-pow((d-.30-id*1.05)/(.12+.13*id),2.))*.80); } return vec2(m,a); }
  vec3 azulVivo(float q){ return mix(vec3(.0030,.105,1.),vec3(.028,.625,1.),smoothstep(.10,.85,q))*q+vec3(.35,.75,.9)*pow(max(q-.78,0.),2.)*2.; } // #0a5cff na borda, #2fd0ff no miolo
  float algas(vec2 p, float pix){ float g=textureLod(uRuido,p*1.31+uTime*.021,0.).b, f=textureLod(uRuido,p*.43-uTime*.013,0.).a, z=smoothstep(.60,.86,g)*1.35, v=smoothstep(.10,.022,pix); return mix(.62,.30+z+.55*f,v); }
  vec3 ardentia(vec3 P, float rolo, float renda, float crista, float lamb, float D, float pix){ if(uArdentia<=.002) return vec3(0.); vec2 p=P.xz, ra=rastroEm(p); float fio=texture(uEspuma,p/7.7+vec2(uTime*.006,0.)).r, teia=smoothstep(.40,.88,fio);
    float perto=smoothstep(.62,.09,pix), frente=smoothstep(.45,.95,rolo), q=mix(frente*.62,rolo*(.60+.80*teia),perto)+(renda*renda*(.16+.80*teia)*.70+crista*crista*.24+lamb*(.25+.90*teia)*.90)*(.07+.93*perto); q*=smoothstep(170.,60.,D); q=q*algas(p,pix)+(ra.x*1.9+ra.y)*(.40+.85*algas(p*1.7,pix)); return azulVivo(min(q,1.6))*(uArdentia*mix(.40,1.05,perto)); } // de cima e so um fio na frente da onda; quem desce ate a agua e que ve a magica
  vec3 ardentiaAreia(vec2 p, float espuma, float lamina, float molhado, float pix){ if(uArdentia<=.002) return vec3(0.); vec2 ra=rastroEm(p); float teia=smoothstep(.36,.86,texture(uEspuma,p/5.1).r), q=espuma*espuma*(.30+.9*teia)*.95*algas(p,pix)+(ra.x*1.4+ra.y)*molhado*(.25+.95*algas(p*2.1,pix)); return azulVivo(min(q,1.6))*(uArdentia*.95); }
  #endif
`;
