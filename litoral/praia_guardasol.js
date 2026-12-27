// Guarda-sol de praia: oito gomos esticados entre varetas, franja, haste em dois pedacos. O pano deixa passar luz.
import { texGLSL } from './praia_lotes.js';

const GOMOS = 8, FUNDO = .40, PASSO = Math.PI * 2 / GOMOS; // medidas para raio 1
// Ponto do pano. g gomo, v de lado a lado do gomo (0 a 1), t do topo (0) a beira (1)
function pano(g, v, t, o) {
  const r = Math.sin(t * 1.3) / Math.sin(1.3), y = FUNDO * (1 - Math.pow(r, 1.75)), a = g * PASSO, b = a + PASSO, m = 4 * v * (1 - v), k = r * (1 - .055 * m * t * t * t);
  o[0] = (Math.cos(a) * (1 - v) + Math.cos(b) * v) * k; o[2] = (Math.sin(a) * (1 - v) + Math.sin(b) * v) * k; o[1] = y - .028 * m * Math.sin(Math.PI * Math.min(1, t * 1.02)); return o;
}
export function malhaGuardaSol(K, nivel) {
  const P = [], N = [], G = [], I = [], a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
  const poe = (x, y, z, nx, ny, nz, g, u, t, parte) => { P.push(x, y, z); N.push(nx, ny, nz); G.push(g, u, t, parte); return P.length / 3 - 1; };
  const normal = (g, v, t) => { const e = .02, v0 = Math.max(0, v - e), v1 = Math.min(1, v + e), t0 = Math.max(.02, t - e), t1 = Math.min(1, t + e); pano(g, v1, Math.max(t, .05), a); pano(g, v0, Math.max(t, .05), b); const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2]; pano(g, v, t1, a); pano(g, v, t0, b); const wx = a[0] - b[0], wy = a[1] - b[1], wz = a[2] - b[2]; let x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; if (y < 0) { x = -x; y = -y; z = -z; } const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const NR = [6, 3, 2][nivel], NA = [4, 2, 1][nivel];
  for (let g = 0; g < GOMOS; g++) {
    const base = []; for (let j = 1; j <= NR; j++) { const t = j / NR; for (let i = 0; i <= NA; i++) { const v = i / NA; pano(g, v, t, c); const n = nivel === 2 ? normal(g, .5, Math.max(.3, t - .2)) : normal(g, v, t); base.push(poe(c[0], c[1], c[2], ...n, g, v * 2 - 1, t, 2)); } }
    pano(g, .5, 0, c); const topo = poe(0, FUNDO, 0, ...normal(g, .5, .08), g, 0, 0, 2);
    const q = (j, i) => base[(j - 1) * (NA + 1) + i];
    for (let i = 0; i < NA; i++) { I.push(topo, q(1, i + 1), q(1, i)); for (let j = 1; j < NR; j++) I.push(q(j, i), q(j, i + 1), q(j + 1, i), q(j, i + 1), q(j + 1, i + 1), q(j + 1, i)); }
    if (nivel < 2) { // franja
      const F = nivel ? 1 : 2, A = nivel ? 2 : 6, f = []; for (let j = 0; j <= F; j++) for (let i = 0; i <= A; i++) { const v = i / A, q = j / F; pano(g, v, 1, c); const l = Math.hypot(c[0], c[2]), rx = c[0] / l, rz = c[2] / l, h = (.105 + .055 * Math.abs(Math.sin(v * Math.PI * 2))) * q; f.push(poe(c[0] + rx * h * .16, c[1] - h, c[2] + rz * h * .16, rx * .97, .22, rz * .97, g, v * 2 - 1, 1 + q, 3)); }
      const w = (j, i) => f[j * (A + 1) + i]; for (let j = 0; j < F; j++) for (let i = 0; i < A; i++) I.push(w(j, i), w(j, i + 1), w(j + 1, i), w(j, i + 1), w(j + 1, i + 1), w(j + 1, i)); }
    if (!nivel) { // vareta por dentro
      const s = 5, f = []; for (let j = 0; j <= s; j++) for (let k = 0; k < 2; k++) { const t = .04 + .96 * j / s; pano(g, 0, t, c); const l = Math.hypot(c[0], c[2]) || 1, x = -c[2] / l, z = c[0] / l; f.push(poe(c[0] + x * (k ? .008 : -.008), c[1] - .014, c[2] + z * (k ? .008 : -.008), 0, -1, 0, g, 0, t, 4)); }
      for (let j = 0; j < s; j++) I.push(f[j * 2], f[j * 2 + 1], f[j * 2 + 2], f[j * 2 + 1], f[j * 2 + 3], f[j * 2 + 2]); }
  }
  // haste: parte 0 finca na areia e sobe a prumo, parte 1 acompanha a inclinacao do pano
  const L = [8, 4, 3][nivel]; for (let p = 0; p < 2; p++) { const f = []; for (let j = 0; j < 2; j++) for (let i = 0; i <= L; i++) { const w = i / L * Math.PI * 2; f.push(poe(Math.cos(w), j, Math.sin(w), Math.cos(w), 0, Math.sin(w), 0, 0, j, p)); } for (let i = 0; i < L; i++) I.push(f[i], f[i + L + 1], f[i + 1], f[i + 1], f[i + L + 1], f[i + L + 2]); }
  if (!nivel) { const f = [], n = 8; for (let j = 0; j < 3; j++) for (let i = 0; i <= n; i++) { const w = i / n * Math.PI * 2, r = [.045, .028, .004][j]; f.push(poe(Math.cos(w) * r, FUNDO + [-.012, .03, .075][j], Math.sin(w) * r, Math.cos(w) * .8, .6, Math.sin(w) * .8, 0, 0, 0, 5)); } for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i; I.push(f[k], f[k + n + 1], f[k + 1], f[k + 1], f[k + n + 1], f[k + n + 2]); } }
  const geo = new K.BufferGeometry(); geo.setAttribute('position', new K.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new K.BufferAttribute(new Float32Array(N), 3)); geo.setAttribute('aG', new K.BufferAttribute(new Float32Array(G), 4)); geo.setIndex(new K.BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); return geo;
}

// Onde esta o pano de cada guarda-sol. Usado pela malha, pela sombra e por quem senta embaixo.
export const guardaSolGLSL = `
  uniform vec4 uAsa,uAsaV,uDia; // onde passa o parapente e com que forca mexe no ar; para onde vai; relogio do voo
  float gsFecha, gsVivo; // texel 3: quando o barraqueiro fecha e quando recolhe
  // vento: quanto o ar esta mexendo aqui. Fica um tempo depois que a asa passou, porque a cauda do segmento vem atras dela.
  float rajada(vec2 p, float raio){ vec2 a=uAsa.xz, b=a-uAsaV.xz*2.2, d=b-a; float t=clamp(dot(p-a,d)/max(dot(d,d),1e-3),0.,1.); float l=length(p-a-d*t)/raio; return uAsa.w*exp(-l*l)*(1.-.45*t); }
  void guardaSol(int i, out vec3 pe, out float haste, out vec3 eixo, out float R, out float giro, out float ar){
    vec4 a=SOL_(i,0), b=SOL_(i,1), d=SOL_(i,3); gsFecha=clamp((uDia.x-d.x)/2.4,0.,1.); gsFecha*=gsFecha*(3.-2.*gsFecha); gsVivo=clamp((d.y-uDia.x)*1.6,0.,1.); pe=a.xyz; R=a.w*gsVivo; haste=b.w*gsVivo; giro=b.z; ar=rajada(pe.xz,17.);
    float s=semente(float(i),1.)*6.28; vec2 v=vec2(sin(uTime*1.3+s)+.6*sin(uTime*2.9+s*2.),cos(uTime*1.1+s*1.7))*.008+vec2(sin(uTime*7.3+s),cos(uTime*6.1+s*2.))*.13*ar; vec2 e=b.xy*(1.-.85*gsFecha)+v+normalize(uAsaV.xz+vec2(1e-4))*.22*ar; float l=dot(e,e); if(l>.8) e*=sqrt(.8/l); eixo=vec3(e.x,sqrt(1.-dot(e,e)),e.y); }
`;

export function materialGuardaSol(K, luz, tab, U, nivel) {
  return luz.material({
    side: K.DoubleSide, uniforms: { SOL: tab.uniforme, ...U },
    vertex: {
      pars: `${texGLSL} ${tab.glsl} ${guardaSolGLSL} attribute float aId; attribute vec4 aG; varying vec4 vG; flat out vec3 fA,fB; flat out vec2 fK; uniform float uPx;`,
      main: `
      int i=int(aId+.5); vec3 pe,eixo; float haste,R,giro,ar; guardaSol(i,pe,haste,eixo,R,giro,ar); vec4 cor=SOL_(i,2);
      vec3 X=normalize(vec3(eixo.y,-eixo.x,0.)), Z=cross(X,eixo); float cg=cos(giro), sg=sin(giro); vec3 X2=X*cg+Z*sg; Z=Z*cg-X*sg; X=X2;
      vec3 joelho=pe+vec3(0.,haste*.62,0.), centro=joelho+eixo*(haste*.38); float parte=aG.w; vec3 q,nn;
      float dist=length(cameraPosition-centro), fio=max(.0145,uPx*dist*.42);
      if(parte<.5){ q=pe+vec3(position.x*fio,-.12+position.y*(haste*.62+.12),position.z*fio); nn=vec3(normal.x,0.,normal.z); }
      else if(parte<1.5){ q=joelho+X*position.x*fio+Z*position.z*fio+eixo*position.y*(haste*.38+FUNDO*R*.96); nn=X*normal.x+Z*normal.z; }
      else { vec3 p=position*R; if(gsFecha>0.){ float rp=length(p.xz); vec3 q2=vec3(p.xz*(.11+.05*cos(aG.x*3.1416)),0.).xzy; q2.y=FUNDO*R-rp*(.93+.10*fract(aG.x*.37))-max(aG.z-1.,0.)*.02; p=mix(p,q2,gsFecha)+vec3(p.x,0.,p.z)*.35*sin(3.1416*gsFecha)*(1.-gsFecha); } float t=aG.z, f=semente(float(i),3.)*6.28, bate=parte>2.5&&parte<3.5?(aG.z-1.)*(1.-gsFecha):0.;
        p.xz*=1.+.03*ar*sin(uTime*11.+f+aG.x)*t; p.y+=ar*.05*sin(uTime*9.+f+aG.x*2.4)*t*t+.006*sin(uTime*2.3+f+aG.x*1.9)*t*t;
        vec3 rd=normalize(vec3(position.x,0.,position.z)+vec3(1e-4,0.,0.)); p+=rd*bate*R*(.018*sin(uTime*(4.+semente(float(i),5.)*3.)+aG.x*2.1+aG.y*2.+f)*(1.+5.*ar)+.09*ar);
        q=centro+X*p.x+eixo*p.y+Z*p.z; nn=X*normal.x+eixo*normal.y+Z*normal.z; }
      m=mat4(1.); w=vec4(q,1.); objectNormal=nn; vG=aG; fA=abreCor(cor.x); fB=abreCor(cor.y); fK=vec2(cor.z,cor.w);`.replaceAll('FUNDO', FUNDO.toFixed(3)),
    },
    fragment: {
      pars: `varying vec4 vG; flat in vec3 fA,fB; flat in vec2 fK; float transl;`,
      paint: `
      float parte=vG.w, g=floor(vG.x+.5), t=vG.z, u=vG.y, par=mod(g,2.); vec3 A=fA,B=fB; int pad=int(fK.x+.5); transl=0.;
      if(parte<1.5||parte>4.5){ c=vec3(.62,.63,.64); }
      else if(parte>3.5){ c=vec3(.30,.31,.32); }
      else { float aa=fwidth(t)*.7+.002, au=fwidth(u)*.7+.002; c=A;
        if(pad==1) c=par<.5?A:B;
        else if(pad==2) c=mix(A,B,smoothstep(.62-aa,.62+aa,t));
        else if(pad==3){ float k=mod(g+floor(fK.y*8.),4.); c=k<.5?A:k<1.5?vec3(.86,.62,.05):k<2.5?B:vec3(.82,.83,.80); }
        else if(pad==4){ float k=abs(fract(t*4.+.25)-.5); c=mix(A,B,smoothstep(.25-aa*4.,.25+aa*4.,k)); }
        else if(pad==5){ float k=abs(fract(u*2.5+.25)-.5); c=mix(A,B,smoothstep(.25-au*2.5,.25+au*2.5,k)); }
        else if(pad==6){ c=mix(A,B,smoothstep(.80-aa,.80+aa,t)*(1.-smoothstep(.93-aa,.93+aa,t))); }
        else if(pad==7){ vec2 q=vec2(vG.x*3.1+u*1.6,t*7.)+fK.y*19.; float f=smoothstep(.50,.56,vale(q*1.7))-.0, h=smoothstep(.60,.64,vale(q*2.3+31.)); c=mix(A,B,f); c=mix(c,vec3(.85,.80,.66),h*.85); }
        if(parte>2.5) c=pad==0||pad==6?mix(c,c*.86+B*.14,.5):c; // franja
        float costura=smoothstep(1.-.022-au*1.5,1.-.006,abs(u)); if(parte<2.5) c*=1.-.28*costura;
        float bainha=max(smoothstep(.035,.0,abs(t-1.)),smoothstep(.10,.0,abs(t-2.))); c*=1.-.16*bainha;
        c*=.93+.14*vale(vec2(vG.x*5.+u*3.,t*9.)+fK.y*40.); // sol e uso desbotam o pano
        transl=(.62-.10*bainha-.25*costura)*mix(1.,.7,step(2.5,parte)); ao=gl_FrontFacing?1.:mix(.62,.95,t*t*.6+.0); }`,
      light: `
      float l=dot(n,uSun), fora=gl_FrontFacing?1.:0.; if(vG.w<1.5||vG.w>3.5) fora=1.;
      vec3 claro=sqrt(max(c,vec3(0.))); // a luz que atravessa o pano sai mais saturada que a que bate e volta
      vec3 o=c*(e*max(l,0.)*mix(.34,1.,fora)+ambient(vP,n,open.y*mix(.75,1.,fora))*ao);
      o+=transl*c*mix(vec3(1.),claro,.45)*e*max(-l,0.)*mix(1.06,.42,fora)*(1.+.9*pow(max(dot(r,uSun),0.),6.));
      float fr=1.-max(-dot(n,r),0.); fr*=fr*fr; o+=(c*.6+.03)*e*fr*pow(max(dot(r,uSun),0.),3.)*.30*step(1.5,vG.w);
      if(vG.w<1.5){ vec3 q=reflect(r,n); o+=.10*skyAt(vec3(q.x,abs(q.y)+.02,q.z))+e*pow(max(dot(q,uSun),0.),40.)*.8; }`,
    },
  });
}
