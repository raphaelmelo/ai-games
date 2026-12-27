// jogo_alvo.js: o pano de pouso na areia, a biruta e as lanternas de papel em volta, que acendem quando escurece.
// O pano é uma canga redonda com o sol no meio; quem desenha é o shader, para a borda sair limpa de qualquer altura.
const TAU = Math.PI * 2;

export function criaAlvo(ctx, alvo) {
  const { K, luz, terreno } = ctx, grupo = new K.Group(), R = alvo.raio || 6, alt = (x, z) => terreno.altura(x, z), cor = (h) => new K.Color(h), W = luz.uniforms.uVento?.value, vx = 4.6, vz = -3.2, vm = Math.hypot(vx, vz); grupo.name = 'alvo'; void W;

  // ---- o pano: anéis que acompanham a areia, dois dedos acima dela, com a barra um pouco enterrada
  { const AN = 14, N = 72, p = [], n = [], uv = [], ix = [], v = new K.Vector3(); for (let i = 0; i <= AN; i++) { const r = R * Math.pow(i / AN, .85); for (let j = 0; j <= N; j++) { const a = j / N * TAU, x = alvo.x + Math.cos(a) * r, z = alvo.z + Math.sin(a) * r, q = i / AN; p.push(x, alt(x, z) + (i === AN ? -.03 : .045 + .018 * Math.sin(a * 5 + r * 1.7) * q), z); terreno.normal(x, z, v); n.push(v.x, v.y, v.z); uv.push(Math.cos(a) * r / R * .5 + .5, Math.sin(a) * r / R * .5 + .5); } }
    for (let i = 0; i < AN; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new K.BufferGeometry(); g.setAttribute('position', new K.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new K.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new K.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new K.Mesh(g, luz.material({ side: K.DoubleSide, cloth: .35, fragment: { pars: 'float faz(float d, float f){ return smoothstep(f,-f,d); }', paint: `
      vec2 q=vE.xy*2.-1.; float L=length(q), f=fwidth(L)*.75+1e-4, a=atan(q.y,q.x), seg=a*${(16 / TAU).toFixed(5)}, tr=abs(fract(seg)-.5)*2., fa=fwidth(seg)*.9+1e-4; if(fa>.6) fa=.6;
      vec3 areia=vec3(1.,.90,.74), solC=vec3(1.,.50,.03), coral=vec3(.54,.050,.022), laranja=vec3(.86,.19,.013), petro=vec3(.006,.050,.066);
      float par=step(.5,fract(seg*.5+.25)), lado=mix(par,.5,smoothstep(.25,.6,fa)); c=mix(coral,laranja,lado);                 // gomos na beira
      c=mix(c,petro,faz(abs(L-.955)-.018,f)); c=mix(c,areia,faz(L-.70,f)); c=mix(c,petro,faz(abs(L-.70)-.012,f));
      float raio=.36+.13*(1.-tr*tr); c=mix(c,laranja,faz(L-raio,f*2.)*(1.-smoothstep(.4,1.,fa)*.5)); c=mix(c,areia,faz(L-.335,f)); c=mix(c,solC,faz(L-.30,f));   // o sol
      float ru=texture(uRuido,q*1.7).r, fi=texture(uRuido,q*vec2(9.,7.)).b; c*=.80+.30*ru+.10*fi; c=mix(c,vec3(.52,.42,.30),smoothstep(.62,.80,texture(uRuido,q*.9+.3).r)*.38*smoothstep(.45,1.,L));        // areia jogada por cima
      vec2 g1=vec2(texture(uRuido,q*2.3+.11).r-.5,texture(uRuido,q*2.3+.57).r-.5); n=normalize(n+vec3(g1.x,0.,g1.y)*.55); ao=.86+.14*smoothstep(1.,.9,L);` } })); m.name = 'pano'; grupo.add(m); }

  // ---- biruta: mastro de bambu e a manga de vento, fora do caminho de quem chega (a sota-vento)
  const px = alvo.x - vz / vm * (R + 2.4), pz = alvo.z + vx / vm * (R + 2.4), py = alt(px, pz), H = 5.4;
  { const p = [], n = [], c = [], uv = [], ix = [], anel = (x, y, z, r, k, h, u) => { for (let j = 0; j <= 10; j++) { const a = j / 10 * TAU, b = k ? [0, Math.cos(a), Math.sin(a)] : [Math.cos(a), 0, Math.sin(a)]; p.push(x + b[0] * r, y + b[1] * r, z + b[2] * r); n.push(...b); c.push(h.r, h.g, h.b); uv.push(u, k); } }, liga = (i0, quantos) => { for (let i = 0; i < quantos; i++) for (let j = 0; j < 10; j++) { const a = i0 + i * 11 + j, b = a + 11; ix.push(a, b, a + 1, a + 1, b, b + 1); } }, bambu = cor('#c9b06a'), no = cor('#7d6a38'), lar = cor('#f07a1e'), cre = cor('#fff6e2'); let i0 = 0;
    for (let i = 0; i <= 9; i++) { const t = i / 9; anel(0, t * H, 0, .045 - .014 * t, 0, i % 2 ? bambu : no, 0); } liga(i0, 9); i0 = p.length / 3;
    const GO = 5, por = 3; for (let g = 0; g < GO; g++) { const h = g % 2 ? cre : lar; for (let i = 0; i <= por; i++) { const u = (g + i / por) / GO; anel(.10 + u * 2.3, H - .25, 0, .33 - .19 * u, 1, h, u + 1e-3); } liga(i0, por); i0 = p.length / 3; }
    const geo = new K.BufferGeometry(); for (const [k, v, q] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['uv', uv, 2]]) geo.setAttribute(k, new K.Float32BufferAttribute(v, q)); geo.setIndex(ix);
    // vE.y diz se é manga (1) ou mastro (0); vE.x anda ao longo dela. O vento enche a boca, a ponta cai e chicoteia.
    const m = new K.Mesh(geo, luz.material({ vertexColors: true, side: K.DoubleSide, cloth: .8, vertex: { main: `if(uv.y>.5){ float u=uv.x, s=uTime*2.1, raj=.75+.25*sin(uTime*.37+1.), ang=.20*sin(s*.43)*u+.13*sin(s*1.9-u*5.)*u, cai=(.30+.22*(1.-raj))*u*u*1.9; vec3 q=transformed-vec3(0.,${(H - .25).toFixed(3)},0.); float cu=cos(ang), su=sin(ang); q=vec3(q.x*cu-q.z*su,q.y-cai+.05*sin(s*3.1-u*7.)*u,q.x*su+q.z*cu); vec2 d=vec2(${(vx / vm).toFixed(4)},${(vz / vm).toFixed(4)}); w=m*vec4(q.x*d.x-q.z*d.y,q.y+${(H - .25).toFixed(3)},q.x*d.y+q.z*d.x,1.); objectNormal=vec3(objectNormal.x*d.x-objectNormal.z*d.y,objectNormal.y,objectNormal.x*d.y+objectNormal.z*d.x); }` } }));
    m.position.set(px, py, pz); m.frustumCulled = false; m.name = 'biruta'; grupo.add(m); }

  // ---- lanternas de papel com vela, em roda. O ponto de luz e a poça na areia quem faz é a noite (luz.lampada)
  { const N = 12, caixa = new K.BoxGeometry(.26, .34, .26, 1, 2, 1); { const q = caixa.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < -.1) { q.setX(i, q.getX(i) * .82); q.setZ(i, q.getZ(i) * .82); } }
    const m = new K.InstancedMesh(caixa, luz.material({ color: '#fff0d2', cloth: 1, fragment: { after: 'o+=vec3(1.9,.86,.26)*uAcende*(.55+.45*smoothstep(.75,.15,vE.y))*(.88+.12*sin(uTime*7.3+vP.x*9.)*sin(uTime*4.1+vP.z*7.));' } }), N), M = new K.Matrix4();
    for (let i = 0; i < N; i++) { const a = (i + .5) / N * TAU, x = alvo.x + Math.cos(a) * (R + .75), z = alvo.z + Math.sin(a) * (R + .75), y = alt(x, z); m.setMatrixAt(i, M.makeRotationY(a * 3.7).setPosition(x, y + .15, z)); luz.lampada?.(x, y + .22, z, [1.25, .62, .22], 3.6, .10 + .02 * i); } m.name = 'lanternas'; m.computeBoundingSphere?.(); grupo.add(m); }
  return { grupo };
}
