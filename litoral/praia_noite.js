// A noite da virada na areia. Quando o ceu dispara (T entre 118 e 165) o povo de branco desce do calcadao e enche a beira d'agua. Um em cada tres traz o celular aceso.
// A luz de cada celular nasce na mao de verdade: o ponto le o mesmo esqueleto que desenha a pessoa, entao pula e balanca junto com ela.
import { PANOS as P } from './praia_plano.js';
import { CABELO } from './praia_gente.js';
import { pessoaGLSL } from './praia_gente.js';
import { texGLSL } from './praia_lotes.js';

const BRANCO = [0xf4f1ea, 0xf7f5f0, 0xefe9dc, 0xf4f1ea, 0xf0ede6], TOQUE = [0xf4f1ea, 0xf4f1ea, 0xf0ede2, 0xe9d9a8, 0xcfd6dc, 0xd9c08a, 0xb9dbe6, 0xf3cf5a], TIPO_LUZ = { celular: 0, estrelinha: 1, vela: 2, brasa: 3 };

export async function povoaNoite(orla, terreno, base, of, { respira = async () => { }, fator = 1, alvo = null } = {}) {
  const { r, L, um, entre, pesado, alt, corpo, poe, traz, prende, giroMar } = of, { alto, seco } = base, a = [0, 0, 0], luzes = [], chao = new Map(), CH = 1.0;
  // de noite a areia ja nao tem cadeira nem guarda-sol: ocupacao propria
  const chave = (i, j) => i * 73856093 ^ j * 19349663, livre = (x, z, d) => { const i0 = Math.floor(x / CH), j0 = Math.floor(z / CH); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of chao.get(chave(i0 + i, j0 + j)) ?? []) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < d * d) return false; return true; }, ocupa = (x, z) => { const k = chave(Math.floor(x / CH), Math.floor(z / CH)); (chao.get(k) ?? chao.set(k, []).get(k)).push([x, z]); };
  const cheio = s => .34 + .66 * Math.exp(-(((s - L * .52) / (L * .30)) ** 2)) * (.8 + .2 * Math.sin(s * .05)), pode = (x, z) => terreno.mascara('areia', x, z) > .3 || terreno.margem(x, z) < 3;
  const festa = (o, i) => { // roupa da virada: branco, com um toque de prata, ouro ou azul claro
    if (o.hm) o.traje = 'camiseta'; else o.traje = o.idade === 'crianca' ? 'vestido' : pesado([['vestido', 6], ['canga', 2.2], ['faixa', .6]]); if (o.tipo === 'crianca' || o.tipo === 'pequena') o.traje = o.hm ? 'bermuda' : 'vestido';
    o.c1 = um(BRANCO); o.c2 = r() < .72 ? um(BRANCO) : um(TOQUE); if (o.tipo !== 'crianca' && o.tipo !== 'pequena' && o.hm) o.c2 = r() < .6 ? um(BRANCO) : um([0xe6dcc6, 0xd8cbb0, 0xf0ede2]); if (o.flags & 16) { o.flags &= ~16; o.cab = o.hm ? CABELO.curto : um([CABELO.comprido, CABELO.rabo]); if (r() < .06) { o.flags |= 16; o.cab = CABELO.palha; o.c2 = 0xf4f1ea; } } o.flags &= ~4; void i; return o; };
  const CONV = ['conversa', 'conversaE', 'relaxado', 'relaxadoE', 'cintura', 'bebe', 'bebeE', 'danca', 'danca', 'cruzado'];
  function gente1(x, z, ang, clipe, op = {}) {
    if (!livre(x, z, op.junto ? .30 : .50) || !pode(x, z)) return null; if (alvo && (x - alvo.x) ** 2 + (z - alvo.z) ** 2 < (alvo.raio + 3.5) ** 2) return null; ocupa(x, z);
    const g = poe(festa(op.o ?? corpo(op.q)), x, z, ang, clipe, 'pe', { r: 1.3, seco: op.molha ? false : undefined, mov: op.mov }), [sx, sz] = of.saida(x, z), d = Math.hypot(sx - x, sz - z), T1 = op.T ?? entre(134, 173); g.guarda = [0, 0, 0, 0]; g.noite = true;
    const v = Math.max(entre(1.2, 2.15), d / (T1 - entre(92, 102))); of.chegaDe(g, T1 - d / v, [sx, sz], v); // cada um no seu passo: sem isso a multidao vem em onda, como soldado
    const cel = op.cel ?? r() < .34; g.reacao = cel ? 'filma' : um(['comemora', 'comemora', 'comemora', 'acenaDois', 'acenaDois', 'abraca']); if (cel) { if (r() < .55) g.clipe = 'luzinha'; const alto_ = g.clipe === 'luzinha'; prende(g, 'celular', alto_ ? 9 : 6, [-.02, -.08, .02], 0, .6, 0, { quando: alto_ ? 0 : 2 }); luzes.push([g.i, alto_ ? 9 : 6, TIPO_LUZ.celular, alto_ ? 0 : 1]); } else if (clipe.startsWith('bebe')) prende(g, r() < .4 ? 'garrafa' : 'lata', clipe === 'bebeE' ? 6 : 9, [0, -.07, .03], 0, 1.3, 0, { c1: P.amarelo }); else if (r() < .035) { luzes.push([g.i, 9, TIPO_LUZ.estrelinha, 0]); g.clipe = 'luzinha'; }
    return g; }

  // ---- 1. a franja: pe na espuma, de frente para o mar. E ela que desenha a praia de branco vista de cima
  const N = Math.round(3300 * fator); let n = 0; for (let i = 0; i < 34000 && n < N * .62; i++) { if (!(i & 63)) await respira(); const s = entre(10, L - 10); if (r() > cheio(s)) continue; const d = -3 + Math.pow(r(), 1.35) * 19, mar = giroMar(s); orla.ponto(s, d, a); const x = a[0], z = a[1], ang = mar + entre(-.5, .5) + (r() < .16 ? 3.14 : 0), q = r();
    if (q < .30) { const lx = Math.cos(ang) * .20, lz = -Math.sin(ang) * .20, T = entre(134, 173), g1 = gente1(x - lx, z - lz, ang, 'abraca', { q: 'm', T, junto: 1, cel: false }); if (g1) { const g2 = gente1(x + lx, z + lz, ang, 'relaxado', { q: 'f', T, junto: 1 }); g1.reacao = 'abraca'; n += g2 ? 2 : 1; if (g2) g2.fase = g1.fase; } }
    else if (gente1(x, z, ang, d < .5 ? um(['relaxado', 'aguaBraco', 'cintura', 'danca']) : um(CONV), { q: r() < .10 ? um(['menino', 'menina', 'jovem']) : undefined })) n++; }
  // ---- 2. as rodas: familia e amigo em circulo, isopor no meio, do molhado ate o seco
  for (let i = 0; i < 6000 && n < N; i++) { await respira(); const s = entre(12, L - 12); if (r() > cheio(s) + .1) continue; const d = 9 + Math.pow(r(), 1.3) * Math.max(8, alto(s) - 14), k = 3 + r() * 6 | 0, R = .62 + k * .15; orla.ponto(s, d, a); const [x, z] = a; if (!livre(x, z, R + .3)) continue; const w0 = r() * 6, T = entre(130, 170); let m = 0;
    for (let j = 0; j < k; j++) { const w = w0 + j / k * 6.28 + entre(-.2, .2); if (gente1(x + Math.cos(w) * R, z + Math.sin(w) * R, Math.atan2(-Math.cos(w), -Math.sin(w)) + entre(-.3, .3), um(CONV), { T: T + entre(0, 3), q: r() < .16 ? um(['menino', 'menina', 'jovem']) : undefined })) m++; } n += m; if (m > 2 && r() < .7) { const k = traz(r() < .7 ? 'termica' : 'isopor', x + entre(-.3, .3), z + entre(-.3, .3), r() * 6, { c1: um([P.azul, P.vermelho, P.branco]), de: T }); k.extra = [0, 0, 0, 0]; if (r() < .35) traz('som', x + entre(-.4, .4), z + entre(-.4, .4), r() * 6, { de: T, esc: 1.5 }).extra = [0, 0, 0, 0]; } }
  // ---- 3. tenda branca com varal de luz, perto do calcadao
  for (let i = 0, m = 0; i < 90 && m < 15 * fator; i++) { const s = L * (.08 + .84 * r()), d = alto(s) - entre(4, 12); orla.ponto(s, d, a); const [x, z] = a; if (!livre(x, z, 2.6) || terreno.mascara('areia', x, z) < .5) continue; for (let k = 0; k < 9; k++) ocupa(x + (k % 3 - 1) * 1.3, z + (k / 3 | 0) * 1.3 - 1.3); const T = entre(122, 146); traz('tenda', x, z, giroMar(s), { de: T }).extra = [0, 0, 0, 0]; m++; }
  // ---- 4. vela na areia, em roda de cova, e barquinho com flor na agua rasa
  for (let i = 0, m = 0; i < 700 && m < 90 * fator; i++) { const s = entre(16, L - 16), d = entre(5, 15); if (r() > cheio(s)) continue; orla.ponto(s, d, a); const [x, z] = a; if (!livre(x, z, .8)) continue; ocupa(x, z); const T = entre(150, 176); traz('vela', x, z, r() * 6, { chao: 1, de: T }); for (const [vx, vz, h] of [[0, 0, .13], [.09, .05, .11], [-.08, .06, .12], [.02, -.10, .10]]) luzes.push([-1, 0, TIPO_LUZ.vela, T, x + vx, alt(x, z) + h, z + vz]); m++; }
  for (let i = 0; i < 40 * fator; i++) { const s = entre(L * .12, L * .88), T = entre(150, 182); orla.ponto(s, -entre(3.5, 24), a); const o = corpo('bebe'); o.esc = 1; const g = poe(o, a[0], a[1], r() * 6, 'boia', 'nada', { mov: [2, 9, 0, 0], seco: false }); g.oculto = true; of.chegaDe(g, T, [a[0], a[1]], 1); prende(g, 'oferenda', -1, [0, -.02, 0], 0, 0, 0, { esc: 1.3 }); luzes.push([g.i, 0, TIPO_LUZ.vela, 0]); }
  of.hora = null; void seco; return { luzes };
}

// Pontos de luz: um desenho so. aL: pessoa (ou -1), osso, tipo, quando (0 sempre a noite, 1 so quando filma); aP: posicao de quem nao e pessoa
export function criaLuzinhas(K, luz, terreno, tab, U, R, lista) {
  const n = lista.length, g = new K.BufferGeometry(), aL = new Float32Array(n * 4), aP = new Float32Array(n * 3); lista.forEach((l, i) => { aL.set(l.slice(0, 4), i * 4); aP.set(l.length > 4 ? l.slice(4, 7) : [0, 0, 0], i * 3); });
  g.setAttribute('position', new K.BufferAttribute(aP, 3)); g.setAttribute('aL', new K.BufferAttribute(aL, 4));
  const m = luz.materialSoma({ uniforms: { GEN: tab.uniforme, ...R.uniforms, ...U, ...(terreno.uniforms ?? {}), uAltPx: { value: 720 } },
    vertexShader: `#define RIGIDO
      ${texGLSL} ${tab.glsl} ${pessoaGLSL(terreno, R)} attribute vec4 aL; uniform float uAltPx; varying vec3 vC,vP; varying vec2 vR;
      void main(){ gl_PointSize=0.; gl_Position=vec4(2.,2.,2.,1.); vC=vec3(0.); vP=vec3(0.); vR=vec2(1.); float q=aL.z, h=fract(aL.x*.6180339+position.x*7.3), b=0., tam=.030; vec3 p=position;
        if(aL.x<-.5) b=clamp((uDia.x-aL.w)*.8,0.,1.);
        else { if(q<2.5&&uNoite<=0.) return; int i=int(aL.x+.5); Gente g=pessoa(i); if(g.vivo<.5) return;
          if(q>3.5){ float vi=2.6+aL.w, a=fract(uTime/vi+aL.y*.13+aL.w), t_=a*vi; p=(mundoDe(g)*vec4(.05*sin(aL.y*7.),1.22,1.02,1.)).xyz+vec3(uVento.x*.16*t_,.62*t_*(1.-.10*t_),uVento.y*.16*t_)+vec3(sin(t_*2.+aL.y),0.,cos(t_*1.7+aL.y))*.07*t_; vec4 v=viewMatrix*vec4(p,1.); if(-v.z>140.) return; float px=uAltPx*.5*projectionMatrix[1][1]/max(-v.z,.5), r=(.10+.30*t_)*px; vC=vec3(.20*smoothstep(0.,.15,a)*(1.-a)*(1.-a),aL.w,t_); vP=p; vR=vec2(-1.,min(r,120.)); gl_PointSize=2.*vR.y+1.; gl_Position=projectionMatrix*v; return; } // vapor do milho
          vec4 o; vec3 t; osso(g,int(aL.y+.5),o,t); p=(mundoDe(g)*vec4(t+giraQ(o,vec3(0.,q<.5?-.16:-.30,.03)),1.)).xyz; b=(q>2.5?1.:smoothstep(.25,.8,uNoite))*(aL.w>.5?smoothstep(.3,.8,g.kr):1.); }
        if(b<=0.) return; vec3 c=vec3(.86,.93,1.)*7.5; // celular: branco frio
        if(q>.5&&q<1.5){ b*=clamp((uDia.x-166.)*.3,0.,1.)*clamp((330.-uDia.x)*.3,0.,1.); c=vec3(1.,.70,.30)*(13.+9.*sin(uTime*37.+h*60.)*sin(uTime*23.+h*20.)); tam=.055; }
        else if(q>1.5&&q<2.5){ c=vec3(1.,.55,.16)*(2.9+1.1*sin(uTime*9.+h*90.)*sin(uTime*5.3+h*40.)); tam=.026; }
        else if(q>2.5){ c=vec3(1.,.30,.05)*(.9+.4*sin(uTime*6.+h*50.))*(.5+2.2*uNoite); tam=.05; }
        vec4 v=viewMatrix*vec4(p,1.); v.z+=min(.25,-v.z*.2); float px=uAltPx*.5*projectionMatrix[1][1]/max(-v.z,.5), r=tam*px, k=max(r,.72); vC=c*(b*pow(min(r/k,1.),1.10)); vP=p; vR=vec2(k,clamp(px*(q>.5&&q<1.5?.55:.34),2.5,60.)); gl_PointSize=2.*vR.y+1.; gl_Position=projectionMatrix*v; }`,
    fragmentShader: 'varying vec3 vC,vP; varying vec2 vR; void main(){ vec2 q=(gl_PointCoord-.5)*(2.*vR.y+1.); float d=length(q); if(vR.x<0.){ d/=vR.y; float n=texture(uRuido,gl_PointCoord*.24+vC.y*5.+vC.z*.05).r, a=vC.x*smoothstep(1.,.05,d+(n-.5)*1.3), f=pow(max(dot(normalize(vP-uOlho),uSun),0.),5.); gl_FragColor=somaVeu(uSunColor*sunAt(vP)*(.16+.6*f)+ambient(vP,vec3(0.,1.,0.),1.)*.8+luzExtra(vP,vec3(0.,1.,0.))*.6,a,vP)*naFrente(.25); return; } vec3 c=vC*(exp(-d*d/(vR.x*vR.x*1.1))+.030*exp(-d/(vR.y*.24))*smoothstep(1.,.6,d/vR.y)); gl_FragColor=somaLuz(c,vP)*naFrente(.35); }' });
  const p = new K.Points(g, m); p.frustumCulled = false; p.name = 'luzinhas'; p.visible = false; return p;
}
