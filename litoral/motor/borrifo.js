// Nevoa d'agua, a terceira familia de espuma: o veu que o vento arranca da crista quando a onda quebra, e o jato de quem encosta o pe, a asa ou o casco na agua. Vai em quadro.soma.
import { ondasGLSL } from './ondas.js';

export function criaBorrifo(K, luz, terreno, quadro) {
  const grupo = new K.Group(), M = terreno.dados.margem, quad = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1], cantos = new Float32Array(quad.flatMap((v, i) => (i % 2 ? [v, 0] : [v])));
  let s = 20261225; const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cor = `varying vec2 vC; varying vec4 vJ; varying vec3 vP; // vJ: x opacidade, y sorteio, z gota ou veu, w idade
  void main(){ float d=length(vC); if(d>1.||vJ.x<.003) discard; vec3 r=normalize(vP-uOlho); float n=texture(uRuido,vC*.19+vJ.y*7.3+vJ.w*.05).r*.65+texture(uRuido,vC*.55-vJ.y*3.1).a*.35, f=pow(max(dot(r,uSun),0.),6.), a;
    a=vJ.z>.5?smoothstep(1.,.35,d):smoothstep(1.,.10,d+(n-.46)*1.7)*(.55+.9*n);
    float sol=sunAt(vP); vec3 c=uSunColor*sol*(.15+.62*f+.10*(1.-d))+ambient(vP,vec3(0.,1.,0.),1.)*.80; if(vJ.z>.5) c=c*1.25+uSunColor*sol*f*1.4;
    float x=(dot(r,-uSun)-.722)*19.; if(x>-.3&&x<1.3) c+=max(vec3(1.-pow((x-.10)*2.6,2.),.92-pow((x-.48)*2.8,2.),1.-pow((x-.86)*2.6,2.)),0.)*vec3(.95,.72,1.1)*(uSunColor.g*sol*.34); // arco-iris: 42 graus em volta da sombra de quem olha, so com o sol nas costas
    a*=vJ.x*naFrente(vJ.z>.5?.15:1.3); gl_FragColor=somaVeu(c,a,vP); }`;
  const placa = 'vec4 placa(vec3 p, vec2 t){ vP=p+vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*(vC.x*t.x)+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*(vC.y*t.y); return projectionMatrix*viewMatrix*vec4(vP,1.); }';
  const monta = (n, atrib, vertexShader) => { const g = new K.InstancedBufferGeometry(); g.setAttribute('position', new K.BufferAttribute(cantos, 3)); for (const [k, a] of Object.entries(atrib)) g.setAttribute(k, a); g.instanceCount = n; const m = new K.Mesh(g, luz.materialSoma({ vertexShader, fragmentShader: cor })); m.frustumCulled = false; return m; };

  // 1. Veu da crista: cada placa nasce na onda que esta quebrando naquele instante (a fase da onda e invertida no shader) e fica para tras com o vento.
  let crista = null; const linha = []; for (let j = 1; j < M.nz - 1; j++) for (let i = 1; i < M.nx - 1; i++) { const k = j * M.nx + i, v = q => M.q[q] * M.passo + M.base; if (v(k) > 0 && v(k) < 5 && (v(k - 1) <= 0 || v(k + 1) <= 0 || v(k - M.nx) <= 0 || v(k + M.nx) <= 0)) { const x = M.x0 + i * M.cel, z = M.z0 + j * M.cel, gx = v(k - 1) - v(k + 1), gz = v(k - M.nx) - v(k + M.nx), l = Math.hypot(gx, gz) || 1; if (terreno.mascara('areia', x - gx / l * 9, z - gz / l * 9) > .5) linha.push([x, z, gx / l, gz / l]); } }
  if (linha.length) {
    const n = [0, 90, 210, 320][luz.nivel], a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a.set(linha[Math.floor(sorte() * linha.length)], i * 4); b.set([sorte(), sorte(), sorte(), sorte()], i * 4); }
    if (n) { const m = crista = monta(n, { aLinha: new K.InstancedBufferAttribute(a, 4), aSorte: new K.InstancedBufferAttribute(b, 4) }, `${ondasGLSL} attribute vec4 aLinha,aSorte; varying vec2 vC; varying vec4 vJ; varying vec3 vP; ${placa}
      void main(){ vC=position.xy; float vida=2.4+1.8*aSorte.x, a=fract(uTime/vida+aSorte.y), tb=-a*vida/8.2; vec2 o=aLinha.xy+aLinha.zw*2.+vec2(-aLinha.w,aLinha.z)*(aSorte.w*8.-4.), p=o; float D=0., i=floor(ondaFase(o,0.)+tb-.12)+1.+floor(aSorte.z*3.99);
        for(int k=0;k<2;k++){ D=100.*(exp(max(i+.12-ondaFase(p,0.)-tb,0.)/6.25)-1.); p=o+aLinha.zw*D; }
        float f=ondaForca(p,i), Db=mix(8.,100.,f*f)*(.70+.60*vale(p/38.+i*5.3)), idade=Db-D, forte=smoothstep(-2.,3.,idade)*smoothstep(34.,5.,idade)*smoothstep(2.,12.,D)*(.25+.75*f);
        vJ=vec4(forte*.30*smoothstep(0.,.10,a)*pow(1.-a,1.4),aSorte.x,0.,a*vida); if(forte<.03){ gl_Position=vec4(2.,2.,2.,1.); return; }
        float t=a*vida, H=.7+.9*f; vec3 q=vec3(p.x,H+1.7*t*(1.-.18*t),p.y); q.xz+=aLinha.zw*(1.2*t)+uVento*(.16*t); gl_Position=placa(q,vec2(1.5,.85)*(.8+1.05*t)*(.75+.6*aSorte.w)); }`); m.name = 'borrifo da crista'; grupo.add(m); }
  }

  // 2. Jato: quem toca a agua chama jato(); a conta do voo da gota e toda no shader.
  const N = [48, 96, 192, 256][luz.nivel], A = new K.InstancedBufferAttribute(new Float32Array(N * 4).fill(-1e3), 4), B = new K.InstancedBufferAttribute(new Float32Array(N * 4), 4); A.setUsage(K.DynamicDrawUsage); B.setUsage(K.DynamicDrawUsage); let vez = 0, ultimo = -1e3;
  const jatos = monta(N, { aNasce: A, aVai: B }, `attribute vec4 aNasce,aVai; varying vec2 vC; varying vec4 vJ; varying vec3 vP; ${placa} // aNasce: posicao e instante; aVai: velocidade e forca (negativa: gota)
    void main(){ vC=position.xy; float t=uTime-aNasce.w, g=step(aVai.w,0.), F=abs(aVai.w), vida=mix(1.5,1.0,g)*(.6+.6*F); if(t<0.||t>vida||F<=0.){ gl_Position=vec4(2.,2.,2.,1.); vJ=vec4(0.); vP=vec3(0.); return; }
      float a=t/vida, k=mix(2.6,.8,g); vec3 q=aNasce.xyz+aVai.xyz*((1.-exp(-k*t))/k); q.y+=mix(.25*t,-4.9*t*t,g); q.xz+=uVento*(mix(.35,.04,g)*t); if(q.y<.02&&g>.5){ gl_Position=vec4(2.,2.,2.,1.); vJ=vec4(0.); vP=vec3(0.); return; }
      vJ=vec4(mix(.34,.85,g)*min(F,1.)*smoothstep(0.,.05,a)*pow(1.-a,mix(1.5,.6,g)),fract(aNasce.w*3.7+float(gl_InstanceID)*.37),g,t); gl_Position=placa(q,mix(vec2(.35+2.3*t),vec2(.030+.018*fract(float(gl_InstanceID)*.61)),g)); }`);
  jatos.name = 'jato'; jatos.visible = false; grupo.add(jatos); quadro.soma.add(grupo);
  const poe = (x, y, z, t, vx, vy, vz, f) => { A.setXYZW(vez, x, y, z, t); B.setXYZW(vez, vx, vy, vz, f); vez = (vez + 1) % N; };
  return {
    grupo,
    // Agua levantada em (x,y,z) com a velocidade de quem passou (m/s) e forca de 0 a 1. Chame a cada quadro enquanto encosta; solta um veu e tres gotas.
    jato(x, y, z, vx = 0, vz = 0, forca = 1, t = luz.uniforms.uTime.value) {
      const r = () => Math.random() - .5, f = Math.min(1, Math.max(.05, forca)); poe(x + r() * .4, y + .1, z + r() * .4, t, vx * .34 + r() * 2, 1.2 + 1.6 * f + r(), vz * .34 + r() * 2, f);
      for (let i = 0; i < 3; i++) poe(x + r() * .5, y + .05, z + r() * .5, t, vx * .5 + r() * 5, 2.4 + 3.6 * f * Math.random() + 1, vz * .5 + r() * 5, -f);
      A.needsUpdate = B.needsUpdate = true; ultimo = t; jatos.visible = true;
    },
    atualiza(t) { if (crista) { const o = luz.uniforms.uOlho.value; crista.visible = o.y < 120 && luz.uniforms.uNoite.value < .98; } /* de muito alto a nevoa da crista nao da um pixel */ if (jatos.visible && (t - ultimo > 2.2 || t < ultimo - 1)) jatos.visible = false; },
  };
}
