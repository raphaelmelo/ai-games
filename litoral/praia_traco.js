// Gente de longe. A mais de uns 200 m uma pessoa tem de 3 a 8 pontos de tela: corpo de 60 triangulos com esqueleto em cada vertice e desperdicio, e a praia tem milhares.
// Aqui cada uma vira tres placas viradas para a camera (pernas, tronco, cabeca), penduradas nas juntas do MESMO esqueleto: deitado continua deitado, correndo continua correndo. 6 triangulos por pessoa.
import { texGLSL } from './praia_lotes.js';
import { pessoaGLSL } from './praia_gente.js';

export function malhaTraco(K) {
  const P = [], I = []; for (let p = 0; p < 3; p++) { for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) P.push(x, y, p); const a = p * 4; I.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  const g = new K.BufferGeometry(); g.setAttribute('position', new K.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); return g;
}
export function materialTraco(K, luz, terreno, tab, U, R) {
  return luz.material({
    uniforms: { GEN: tab.uniforme, ...R.uniforms, ...U, ...(terreno.uniforms ?? {}) },
    vertex: {
      pars: `#define RIGIDO
      ${texGLSL} ${tab.glsl} ${pessoaGLSL(terreno, R)} uniform vec4 uCabeca[${R.C.tipos.length}]; uniform float uPx; attribute float aId; varying vec3 vCo; varying float vSo;`,
      main: `
      int i=int(aId+.5), parte=int(position.z+.5); Gente g=pessoa(i); vec4 g3=GEN_(i,3), g5=GEN_(i,5), g6=GEN_(i,6), h=uCabeca[g.tipo], q; vec3 a,b,t; vec2 l; int tr=int(g6.x+.5), fl=int(g6.y+.5);
      if(parte==0){ osso(g,12,q,t); osso(g,15,q,b); a=(t+b)*.5-vec3(0.,.06,0.); osso(g,0,q,b); l=vec2(.080,.135); }
      else if(parte==1){ osso(g,0,q,a); osso(g,3,q,b); l=vec2(.140,.170); }
      else { osso(g,3,q,t); b=giraQ(q,vec3(0.,.12,0.)); t+=giraQ(q,h.xyz*.85); a=t-b; b=t+b; l=vec2(.095); }
      mat4 M=mundoDe(g); a=(M*vec4(a,1.)).xyz; b=(M*vec4(b,1.)).xyz; vec3 v=normalize(uOlho-(a+b)*.5), s=cross(b-a,v), sobe; float cs=length(s); s=cs>1e-3?s/cs:normalize(cross(vec3(1.,.01,.02),v)); sobe=cross(v,s);
      float y=position.y, larg=max(mix(l.x,l.y,y)*g.esc*h.w,uPx*distance(uOlho,a)*.42); w=vec4(mix(a,b,y)+s*(position.x*larg)+sobe*((y*2.-1.)*larg*.7),1.); if(g.vivo<.02) w=vec4(uOlho,1.); // sobe: visto do alto, quem esta em pe ainda tem corpo
      m=mat4(1.); objectNormal=normalize(v*.55+s*(position.x*.75)+vec3(0.,.25,0.));
      vec3 pe=abreCor(g3.x), A=abreCor(g3.y), B=abreCor(g3.z), ca=abreCor(g3.w); if((fl&128)>0){ vec3 br=vec3(.80,.79,.76); A=mix(A,br,uDia.y); B=mix(B,br,uDia.y*.9); }
      vec3 baixo=tr==4||tr==5?B:A, cima=tr==0||tr==3?pe:tr==1||tr==6||tr==8?mix(pe,A,.30):A; vCo=parte==0?mix(pe,baixo,y*.8):parte==1?mix(mix(baixo,cima,.5),cima,y):mix(pe,(fl&16)>0?B:ca,.55);
      vec3 cx=g5.xyz-w.xyz; vSo=0.; if(g5.w>0.&&(fl&32)==0){ float k=dot(cx,uSun); vSo=smoothstep(g5.w,g5.w*.86,length(cx-uSun*k))*step(0.,k); }`,
    },
    fragment: { pars: 'varying vec3 vCo; varying float vSo;', paint: 'c=vCo;',
      light: `e*=1.-.88*vSo; float l=dot(n,uSun), fr=1.-max(-dot(n,r),0.), ct=max(dot(r,uSun),0.); vec3 o=c*(e*max((l+.20)/1.20,0.)+ambient(vP,n,open.y*(1.-.35*vSo))*.85); o+=mix(c,vec3(1.),.10)*e*fr*fr*ct*ct*.5;` },
  });
}
