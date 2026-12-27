// O domo: ceu calculado, disco do sol e o panorama de nuvens.
import { criaAtmosfera } from './atmosfera.js';
import { existe } from './carrega.js';

export function criaCeu(K, luz) {
  const atm = criaAtmosfera(), U = luz.uniforms;
  const m = new K.ShaderMaterial({ side: K.BackSide, depthWrite: false, depthTest: true, uniforms: { ...U },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `${luz.glsl} varying vec3 vD; void main(){ vec3 d=normalize(vD); float s=dot(d,uSun), g=max(1.-s,0.); vec3 o=ceuLimpo(vec3(d.x,max(d.y,-.004),d.z)); vec4 t=uPanoOn>.5&&d.y>-.012?texture(uPano,panoUV(d)):vec4(0.);
      o+=uSunColor*(smoothstep(.999972,.999988,s)*220.+.0042/(g+.0004)*smoothstep(.05,0.,g))*(1.-t.a*.97); o=comNuvem(o,d,0.);
      gl_FragColor=vec4(encode(o*uExp)+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/1023.,1.); }` });
  const domo = new K.Mesh(new K.BoxGeometry(2, 2, 2), m); domo.frustumCulled = false; domo.renderOrder = 5; domo.name = 'ceu';
  return {
    malha: domo, atm,
    sol(dir) { const d = dir.clone().normalize(), alt = Math.asin(d.y) * 180 / Math.PI; luz.sol(atm.paraSol(alt), d); },
    async nuvens(url) { const r = await existe(url); if (!r) return false; const i = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new K.Texture(i); t.wrapS = K.RepeatWrapping; t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = true; t.minFilter = K.LinearMipmapLinearFilter; t.needsUpdate = true; U.uPano.value = t; U.uPanoOn.value = 1; return true; },
    vento(x, z) { U.uVento.value.set(x, z); },
  };
}
