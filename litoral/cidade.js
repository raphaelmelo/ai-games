// A cidade da Enseada: torres da orla, predios baixos, casas com telhado, muros, postes e carros.
// Quase tudo e geometria parada num material so; o shader abre as janelas (recuo, caixilho, vidro que reflete o ceu, comodo por dentro) e acende a noite.
import { planejaCidade } from './cenario_plano.js';
import { pedreiro, criaObra, ESTILOS } from './cenario_predios.js';
import { criaRua } from './cenario_rua.js';
import { criaCasario, casarioGLSL } from './cenario_casario.js';
import { respiro, aquece } from './cenario_lotes.js';
import { fatia } from './cenario_fatia.js';
import { criaOrla } from './cenario_orla.js';
import { criaVaras } from './cenario_varas.js';
import { criaMobilia } from './cenario_mobilia.js';
import { ergueFrente } from './cenario_frente.js';
import { criaMaluf } from './cenario_maluf.js';
import { criaSombraFina } from './cenario_sombra.js';

const v4 = a => `vec4(${a.map(v => v.toFixed(3)).join(',')})`;
export const fachadaGLSL = `
  const vec4 EA[${ESTILOS.length}]=vec4[${ESTILOS.length}](${ESTILOS.map(e => v4(e.slice(0, 4))).join(',')}); // vao, largura, altura, peitoril
  const vec2 EB[${ESTILOS.length}]=vec2[${ESTILOS.length}](${ESTILOS.map(e => `vec2(${e[4].toFixed(3)},${e[5].toFixed(1)})`).join(',')}); // recuo, jeito
  float faixa(float x, float a, float b, float w){ return clamp((x-a)/w+.5,0.,1.)-clamp((x-b)/w+.5,0.,1.); } // quanto do pixel cai em [a,b]
  vec4 dadoJ(vec2 c, float s){ return dado4(ivec2(c)+ivec2(int(s)*131,int(s)*57+977)); }
  // o que o vidro devolve: ceu, ou o mar e o chao que por sua vez devolvem o ceu
  vec3 espelho(vec3 q, float lod){ if(q.y>0.) return skyAt(q,lod); vec3 u=skyAt(normalize(vec3(q.x,max(-q.y,.02),q.z)),5.); float f=.05+.95*pow(1.+q.y,5.); return mix(uChao*.5+vec3(.006,.022,.026)*(uSunColor.g+.1),u,min(f*1.25,1.)); }
  vec3 corLampada(vec4 h){ return h.y<.52?vec3(1.,.56,.22):h.y<.80?vec3(1.,.76,.46):h.y<.91?vec3(.80,.92,1.):vec3(.28,.46,1.); }
  // acende quando a hora passa do sorteio; umas piscam antes de firmar. Janela com h alto nunca acende
  float acende(float h, float quem){ float a=uAcende-h/.58; if(a<=0.) return 0.; return a<.03&&quem>.6?step(.45,fract(sin(floor(uTime*13.)*7.1+quem*91.)*43.7)):1.; }`;

export async function criaCidade(ctx) {
  const { K, luz, terreno } = ctx, U = luz.uniforms, t0 = performance.now(), sopra = respiro(8), grupo = new K.Group(), plano = await planejaCidade(ctx); grupo.name = 'cidade'; if (!plano) return null;
  // ---- obra: setores ao longo da praia, para a camera descartar o que nao ve
  const P = [...plano.P], cx = plano.caixa, SET = 5, setor = p => Math.min(SET - 1, Math.max(0, (p.z - cx.z0) / (cx.z1 - cx.z0) * SET | 0)), obras = Array.from({ length: SET }, criaObra), M = pedreiro(K, ctx);
  const do_ = (c, f) => { const l = P.filter(p => p.classe === c).sort((a, b) => a.z - b.z); return (async () => { for (const [k, p] of l.entries()) { f(obras[setor(p)], p, k); await sopra(); } return l.length; })(); };
  const nT = await do_('torre', M.torre), nB = await do_('condominio', M.baixo), nH = await do_('hotel', M.hotel); await do_('galpao', M.galpao);
  // ---- mobiliario, fios e hastes: orla, frente da avenida, Maluf, rede eletrica e transito poem no mesmo registro
  const varas = criaVaras(ctx), mob = criaMobilia(ctx), parados = [], lampadas = M.lampadas, orla = await criaOrla(ctx, { mob, varas, lampadas, sopra }); await ergueFrente(ctx, { frente: plano.frente, M, obras, setor, lampadas, sopra });
  const maluf = await criaMaluf(ctx, { mob, varas, lampadas, parados, sopra }), rua = await criaRua(ctx, { plano, obras, setor, M, via: orla.via, orla: orla.plano, mob, varas, lampadas, parados, sopra });

  const mistura_ = luz.nivel > 0, frag = {
      pars: `varying vec4 vU,vCo; flat varying vec4 vM; flat varying vec3 vDet; flat varying float vTroca; ${fachadaGLSL} float aF,open_; vec3 vidro,brasa; float fv,bri;
      // o comodo atras do vidro: caixa com fundo, piso, teto e uma lampada. off: quanto o olhar anda por metro de fundo
      vec3 comodo(vec2 q, vec2 off, float bw, float H, vec4 h, vec4 g, vec3 dia, vec3 lamp){ float fu=3.2+h.x*2., tx=(off.x>0.?bw-q.x:q.x)/max(abs(off.x),1e-3), ty=(off.y>0.?H-.25-q.y:q.y)/max(abs(off.y),1e-3), t=min(min(tx,ty),fu); vec3 x=vec3(q+off*t,t);
        vec3 pa=h.z<.6?mix(vec3(.66,.60,.50),vec3(.74,.73,.70),h.y):h.z<.8?vec3(.34,.44,.46):vec3(.60,.40,.28), c=t==ty?(off.y>0.?vec3(.80):mix(vec3(.33,.21,.13),vec3(.50,.47,.42),step(.5,h.w))):pa;
        if(t==fu){ float a=abs(x.x-bw*(.3+.4*g.x)); c*=1.-.6*step(x.y,.75+.4*g.y)*step(a,.9+g.z); c=mix(c,vec3(.25,.18,.14)+g.xyz*.35,step(abs(x.y-1.65),.32)*step(abs(x.x-bw*g.w),.42)*.9); } // sofa e quadro
        else if(t==tx) c*=mix(.62,1.,step(x.y,2.05)); vec3 l=vec3(bw*.5,H-.45,fu*.45)-x; return c*(dia*exp(-t*.55)+lamp*(1./(.55+dot(l,l))*2.2+.16)); }
      void abre(vec3 r, vec3 n, inout vec3 c, inout float ao){ // a parede com tudo o que ha nela
        int es=int(vM.y+.5); vec4 A=EA[es]; vec2 B=EB[es]; vec2 p=vU.xy, pw=max(fwidth(p),vec2(2e-3)); float H=vU.w, L=vU.z, prof=vM.w/50., s=vM.z, grosso=max(pw.x,pw.y);
        // parede: escorrido de chuva sob a laje, encardido no pe
        float ch=texture(uRuido,vec2(p.x*.21+s*.37,p.y*.018)).r, gr=texture(uRuido,p*.37+s*.11).b; c*=mix(1.,.80+.34*ch,.65)*mix(1.,.90+.2*gr,smoothstep(.12,.02,grosso)); c*=mix(.78,1.,smoothstep(-.2,1.6,p.y+ch));
        if(A.y<=0.) return; float nb=max(1.,floor(L/A.x+.35)), bw=L/nb; vec2 ce=vec2(clamp(floor(p.x/bw),0.,nb-1.),floor(p.y/H)), f=p-ce*vec2(bw,H); vec4 h=dadoJ(ce,s), g=dadoJ(ce+vec2(413.,71.),s), an=dadoJ(vec2(7.,ce.y),s);
        vec3 px_=dFdx(vP), py_=dFdy(vP); vec2 ux=dFdx(p), uy=dFdy(p); vec3 T=cross(vec3(0.,1.,0.),n); T*=sign(dot(px_*uy.y-py_*ux.y,T))*sign(ux.x*uy.y-uy.x*ux.y); vec2 off=clamp(vec2(dot(r,T),r.y)/max(-dot(r,n),.06),-7.,7.);
        float w=min(A.y,bw-.2), x0=(bw-w)*.5, x1=x0+w, y0=A.w, y1=min(A.w+A.z,H-.27), jt=B.y; bool cob_=jt>4.5&&jt<5.5;
        float mo=faixa(f.x,x0,x1,pw.x)*faixa(f.y,y0,y1,pw.y); vec2 q=f+off*B.x; float mi=faixa(q.x,x0,x1,pw.x)*faixa(q.y,y0,y1,pw.y), longe=smoothstep(.35*bw,1.1*bw,pw.x)*step(bw,30.);
        fv=mo*mi; float bat=mo*(1.-mi); vec3 cp=c; c=mix(c,cp*.55,bat); ao*=1.-.35*bat;
        // peitoril e verga claros
        c=mix(c,min(cp*1.18,vec3(.9)),faixa(f.x,x0-.1,x1+.1,pw.x)*faixa(f.y,y0-.09,y0,pw.y)*step(.3,y0)*.8);
        vec3 cx=s<96.?vec3(.62,.62,.60):s<190.?vec3(.045,.045,.05):vec3(.20,.13,.085); // caixilho: aluminio, preto ou bronze
        float np=jt>9.5?(jt>10.5?1.:2.):jt<2.5?2.:jt<3.5?max(2.,floor(w/1.25+.5)):jt<4.5?1.:jt<7.5?max(1.,floor(w/1.9+.5)):3., pl=w/np, gx=mod(q.x-x0,pl), id=floor((q.x-x0)/pl); float vd=faixa(gx,.035,pl-.035,pw.x)*faixa(q.y,y0+.05,y1-.05,pw.y); if(jt>6.5&&jt<8.5) vd*=1.-faixa(q.y,y1-.52,y1-.46,pw.y);
        if(jt>8.5&&jt<9.5){ vec2 u=(q-vec2(x0,y0))/vec2(w,y1-y0), k=vec2(fract(u.x*2.),fract(u.y*3.)); float al=smoothstep(.10,.16,min(k.x,1.-k.x))*smoothstep(.06,.10,min(k.y,1.-k.y)); vec3 po=h.x<.55?vDet:vec3(.20,.10,.05); c=mix(c,po*mix(1.,.72+.36*al,smoothstep(.08,.02,grosso)),fv); c=mix(c,vec3(.75,.62,.32),faixa(q.x,x1-.14,x1-.09,pw.x)*faixa(q.y,y0+.95,y0+1.12,pw.y)*fv); fv=0.; return; } // porta de madeira
        if(jt>9.5&&jt<10.5){ float a1=faixa(f.x,x0-.64,x0-.03,pw.x), a2=faixa(f.x,x1+.03,x1+.64,pw.x), fo=(a1+a2)*faixa(f.y,y0-.03,y1+.03,pw.y), xx=a1>a2?f.x-(x0-.64):f.x-(x1+.03), mo2=faixa(xx,.06,.55,pw.x)*(1.-faixa(f.y,mix(y0,y1,.5)-.04,mix(y0,y1,.5)+.04,pw.y))*faixa(f.y,y0+.05,y1-.05,pw.y); vec3 fc=vDet*mix(1.,mix(1.05,.58+.42*smoothstep(-.4,.9,sin(f.y*105.)),mo2),smoothstep(.05,.012,pw.y)); c=mix(c,fc,fo); ao*=1.-.18*fo*mo2; cx=vec3(.70,.69,.65); } // folhas de madeira abertas dos dois lados
        if(jt>10.5){ float dv=x0+w*.56; vec3 po=h.x<.7?vDet:vCo.rgb*.55; float pt=faixa(q.x,x0,dv,pw.x)*faixa(q.y,y0,y1,pw.y); c=mix(c,po*(.86+.14*step(.5,fract(q.x*6.))),pt*mo); fv*=1.-pt; cx=vec3(.72,.71,.68); } // quarto de pousada: porta de cor e janela do lado
        float cx_=fv*(1.-vd); c=mix(c,cx,cx_); fv*=vd;
        if(jt>1.5&&jt<2.5){ float la=step(.5,h.x)>.5?step(id,.5):step(.5,id); la*=step(g.w,.8); float ri=mix(.72,.55+.45*sin(q.y*110.),smoothstep(.03,.008,pw.y)); c=mix(c,vDet*ri,fv*la); fv*=1.-la; } // veneziana de correr
        if(cob_){ vec2 b=fract(q/.32)-.5; float bu=mix(.5,smoothstep(.36,.30,max(abs(b.x),abs(b.y)))*smoothstep(-.02,.05,length(b)-.09),smoothstep(.2,.04,grosso)); c=mix(cp,cp*.16,fv*bu); fv=0.; ao*=mix(1.,.7,mo); return; } // cobogo
        if(jt>5.5&&jt<6.5){ float ab=step(h.x,.38); vec3 fch=mix(vec3(.30,.30,.31),vec3(.17,.11,.08),step(.5,g.x))*(.75+.25*smoothstep(.3,.5,abs(fract(q.y/.18)-.5))); c=mix(c,mix(fch,vec3(.018,.017,.016)+.05*vec3(.5,.45,.4)*smoothstep(.0,-1.2,off.y),ab),mo*mi); brasa+=mo*mi*ab*acende(h.y*.5,h.z)*vec3(1.,.86,.62)*.55*(.4+.6*smoothstep(0.,2.4,q.y)); fv=0.; return; } // garagem
        if(jt>6.5&&jt<7.5){ vec3 le=h.z<.25?vec3(.55,.12,.08):h.z<.5?vec3(.10,.30,.36):h.z<.75?vec3(.72,.62,.44):vec3(.16,.20,.18); c=mix(c,le,faixa(f.y,y1+.08,H-.08,pw.y)*faixa(f.x,.1,bw-.1,pw.x)); } // testeira da loja, sem letra
        if(fv<.004) return;
        // vidro: cada folha torta um tiquinho para um lado; e isso que faz uma faiscar e a vizinha nao
        vec4 k=dadoJ(ce*vec2(5.,1.)+vec2(id+31.,509.),s); float torto=jt>3.5&&jt<4.5?.010:.022; vec3 nj=normalize(n+(T*(k.x-.5)+vec3(0.,k.y-.5,0.))*torto*2.*(1.-longe*.6)); vec3 rf=reflect(r,nj); float co=max(-dot(r,nj),0.), F=(jt>3.5&&jt<4.5?.20:.085); F+=(1.-F)*pow(1.-co,5.);
        float s0=max(dot(rf,uSun),0.), sol=sunAt(vP+n*(prof+1.2)); vec3 ouro=uSunColor*sol*(pow(s0,2600.)*70.+pow(s0,260.)*5.+pow(s0,34.)*.42); if(uBrasa.x>0.){ float s1=max(dot(rf,uSolC),0.); ouro+=uBrasa*((pow(s1,900.)*9.+pow(s1,70.)*1.5)*smoothstep(3.,16.,vP.y)); } // poente: o vidro do alto ainda ve o sol quando a rua ja escureceu (dia.js)
        vec3 E=ambient(vP,n,open_)*(prof>0.?.55:.8); float d=max(dot(n,uSun),0.); vec3 dia=E*.55+uSunColor*sol*d*.30;
        float aceso=acende(h.w,h.x)*step(.10,an.x), loja=step(6.5,jt)*step(jt,8.5); if(loja>.5) aceso=acende(.04+h.w*.22,h.x); vec3 cl=corLampada(g); if(g.y>=.91&&loja<.5) cl*=.45+.75*fract(sin(floor(uTime*6.+h.x*40.)*12.9)*437.5)*(.5+.5*sin(uTime*2.3+h.y*30.)); if(loja>.5) cl=mix(vec3(1.,.80,.52),vec3(.95,.97,1.),step(.6,h.z)); vec3 lamp=cl*aceso*(1.7+1.7*h.z)*(1.+loja*.35);
        vec2 qi=vec2(q.x,q.y); vec3 den=comodo(qi,off,bw,H,h,g,dia*.42,lamp);
        // cortina: inteira e fina, ou recolhida nos cantos. De noite ela acende por igual
        if(loja<.5){ float tp=g.z, on=.84+.16*sin(q.x*mix(26.,44.,h.y)+sin(q.x*7.)*1.4), cobre=tp<.34?1.:tp<.62?1.-smoothstep(.16,.20,min(q.x-x0,x1-q.x)/w*(1.6-g.x)):0.; vec3 cc=mix(vec3(.82,.79,.72),mix(vec3(.62,.50,.38),vec3(.40,.46,.50),h.z),step(.72,g.x)); vec3 cz=cc*mix(1.,on,smoothstep(.12,.03,pw.x))*(dia*.85+lamp*.78); den=mix(den,cz,cobre*(tp<.34?.86:.97)); }
        if(jt>2.5&&jt<3.5&&h.y>.72&&aceso>0.){ float xp=bw*(.3+.4*g.w)+.08*sin(uTime*.4+h.x*20.), a=abs(q.x-xp), al=1.52+.2*g.x; float corpo=smoothstep(.02,-.02,a-(q.y<al-.42?.15+.03*sin(q.y*5.):.21*smoothstep(al-.14,al-.42,q.y)))*step(q.y,al-.15); corpo=max(corpo,smoothstep(.115,.095,length(vec2(q.x-xp,(q.y-al)*.85)))); den*=1.-.88*corpo*smoothstep(.25,.05,grosso); } // alguem na varanda
        vec3 med=dia*.10+mix(vec3(1.,.60,.27),vec3(1.,.80,.54),h.y)*uAcende*step(h.w,.62)*1.55; den=mix(den,med,longe*.85);
        vidro=den*(1.-F)*vec3(.86,.92,.90)+espelho(rf,2.)*F*(.45+.55*open_)+ouro*F*4.; }`,
      paint: `if(vTroca<1.){ float ru=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); if(ru>=vTroca) discard; } n=normalize(vN); c=vCo.rgb; ao=vCo.a; aF=1.; fv=0.; vidro=vec3(0.); brasa=vec3(0.); bri=0.; int mt=int(vM.x+.5); vec2 p=vU.xy; float px=max(fwidth(p.x),fwidth(p.y)); open_=ceuAberto(vP+n*.8);
        if(mt==0) abre(r,n,c,ao);
        else if(mt==1){ float ch=texture(uRuido,vec2(vP.x+vP.z,vP.y*.12)*.13).r; c*=.88+.20*ch; }
        else if(mt==2){ // telha de barro: fileiras, cada peca de um tom, limo e sol
          vec2 q=p/vec2(.23,.38), i=floor(q), f=fract(q); vec4 h=dado4(ivec2(i)+ivec2(int(vM.z)*17,5)); float per=smoothstep(.22,.05,px), m1=texture(uRuido,p*.045+vM.z*.13).r, m2=texture(uRuido,p*.21+vM.z*.37).r; c*=mix(1.,.72+.56*h.x,per)*(.70+.62*m1); c=mix(c,vec3(.055,.050,.042),smoothstep(.50,.78,m2)*.55); c=mix(c,c*vec3(1.25,1.05,.8),smoothstep(.55,.8,texture(uRuido,p*.11+3.).b)*.5);
          vec3 a=dFdx(vP), b=dFdy(vP); vec2 u1=dFdx(p), u2=dFdy(p); vec3 T=a*u2.y-b*u1.y; float lT=length(T); if(lT>0.) n=normalize(n+T/lT*sign(u1.x*u2.y-u2.x*u1.y)*sin(f.x*6.2832)*.55*per); c*=1.-.45*per*smoothstep(.80,1.,f.y); ao*=mix(1.,.72+.28*sin(f.x*3.1416),per); }
        else if(mt==3) bri=1.;
        else if(mt==4){ float ba=vM.y>1.5?faixa(mod(p.x,.12),.0,.022,px)+faixa(p.y,.06,.10,px):0.; aF=vM.y>1.5?mix(clamp(ba,0.,1.),.30,smoothstep(.02,.09,px)):.34; aF=max(aF,faixa(mod(p.x,1.3),0.,.03,px)*.9); bri=vM.y>1.5?0.:.9; }
        else if(mt==5){ float t=fract(p.x/.14), h=dado4(ivec2(floor(p.x/.14),floor(p.y/2.1+floor(p.x/.14)*.37))).x, per=smoothstep(.10,.03,px); c*=mix(1.,(.78+.4*h)*(1.-.6*smoothstep(.90,.98,t)),per); }
        else if(mt==6){ bri=.35; if(vM.y>.5){ vec2 g=abs(fract(p*vec2(3.,3.))-.5); c=mix(c,vec3(.5),smoothstep(.46,.49,max(g.x,g.y))*.35*smoothstep(.1,.03,px)); bri=1.; } }
        else if(mt==7){ float per=smoothstep(.12,.03,px); n=normalize(n+vec3(.0,sin(p.x*35.)*.25*per,0.)); c*=.74+.5*texture(uRuido,p*.07+vM.z*.1).r; bri=.12; }
        else if(mt==8) c*=.70+.6*texture(uRuido,vec2(p.x*.9,p.y*.05)+vM.z*.1).b;
        else if(mt==9){ float a=texture(uRuido,vP.xz*.21).r, b=texture(uRuido,vP.xz*1.3).b; c*=(.55+.75*a)*(.7+.6*b); }
        else if(mt==10){ vec2 q=p/.6; vec4 h=dado4(ivec2(floor(q))); float per=smoothstep(.3,.08,px); c*=(.86+.24*texture(uRuido,p*.08+vM.z*.3).r)*mix(1.,.92+.16*h.x,per); vec2 g=abs(fract(q)-.5); c*=1.-.25*per*smoothstep(.47,.495,max(g.x,g.y)); }
        else if(mt==11){ if(vM.y>.5) brasa=vec3(1.,.04,.02)*(6.*step(.55,fract(uTime*.45+vM.z*.013))+.12)*uNoite; else brasa=mix(vec3(.10),vec3(14.,8.2,3.2)*step(.16+.1*fract(vM.z*.137),uAcende),1.); c*=.4; }
        else if(mt==12){ if(vM.y>1.5) c=mix(c,vec3(.86,.83,.76),step(.5,fract(p.x/.9))); else if(vM.y>2.5) c=mix(c,vec3(.88,.84,.74),step(.55,fract(p.y*3.))*.8); else if(vM.y<.5) c=mix(c,vec3(.86,.83,.76),step(.5,fract(p.y*.5+.25))); }
        else if(mt==14){ float t=p.x/.115, i=floor(t), f=fract(t), h=dado4(ivec2(int(i)+int(vM.z)*7,3)).x, per=smoothstep(.07,.018,px); c*=mix(.80,(.72+.46*h)*(.78+.38*texture(uRuido,vec2(p.x*1.9+h*3.,p.y*.12)).b)*(1.-.80*smoothstep(.80,.90,f)*smoothstep(1.,.985,f)),per); ao*=1.-.35*per*smoothstep(.78,.90,f); } // ripa de madeira em pe
        else if(mt==13){ vec2 q=(p-vU.zw*.5)/min(vU.z,vU.w); vec2 bd=vU.zw*.5/min(vU.z,vU.w)-abs(q); float aa=max(fwidth(q.x),fwidth(q.y))+.004, sl=length(q-vec2(0.,.06)), an=atan(q.y-.06,q.x), ra=smoothstep(aa,-aa,abs(fract(an*2.2282)-.5)-.16)*smoothstep(aa,-aa,abs(sl-.31)-.055); c=mix(c,vec3(.92,.88,.78),smoothstep(aa,-aa,min(bd.x,bd.y)-.05)); c=mix(c,vec3(.95,.60,.12),max(smoothstep(aa,-aa,sl-.21),ra)*step(-.10,q.y)); for(int i=0;i<3;i++){ float y=-.17-.10*float(i)+.025*sin(q.x*22.+float(i)*2.); c=mix(c,i==1?vec3(.10,.36,.46):vec3(.93,.90,.82),smoothstep(aa,-aa,abs(q.y-y)-.026)*step(.07,min(bd.x,bd.y))); } brasa=c*1.5*acende(.06,.2); }`,
      light: `float prof=vM.w/50., d=dot(n,uSun); vec3 onde=n.y>.6?vP+vec3(uSolXZ.x*2.4,.45,uSolXZ.y*2.4):n.y<-.5?vP+vec3(uSolXZ.x*3.,0.,uSolXZ.y*3.):vP+n*(prof+1.2); float so=sunAt(onde);
        if(n.y>.6&&mt!=5) so=sunAt(vP+vec3(0.,.4,0.)); // telhado e terraco: nada em cima deles
        if(prof>0.&&d>.02){ float f=mod(vU.y,vU.w), sobe=prof*uSun.y/d; so*=smoothstep(.10,-.10,f-(vU.w-.26-sobe)); } // a laje de cima corta o sol
        if(prof>0.){ float f=mod(vU.y,vU.w); ao*=mix(.50,1.,smoothstep(.0,1.9,vU.w-.2-f))*mix(.82,1.,smoothstep(0.,.5,f)); }
        vec3 S=uSunColor*so, o=c*(S*max(d,0.)+ambient(vP,n,open_*(.35+.65*ao))*ao);
        if(mt==12) o+=c*S*max(-d,0.)*.45;
        if(mt==3){ vec2 q=vP.xz; vec2 w1=(texture(uRuido,q*.11+vec2(uTime*.021,-uTime*.013)).rb-.5)+(texture(uRuido,q*.27-vec2(uTime*.031,uTime*.017)).br-.5)*.7; vec3 nn=normalize(vec3(w1.x*.30,1.,w1.y*.30)); vec3 rv=refract(r,nn,.75); vec2 fu=q+rv.xz/max(-rv.y,.35)*1.25; vec2 az=abs(fract(fu/.62)-.5); float per=smoothstep(.35,.08,px), bo=min(min(p.x,vU.z-p.x),min(p.y,vU.w-p.y)); vec3 ba=mix(vec3(.10,.46,.54),vec3(.20,.62,.68),texture(uRuido,q*.05).r)*(1.-.22*per*smoothstep(.45,.49,max(az.x,az.y))); ba*=.75+.5*smoothstep(.62,.86,texture(uRuido,fu*.23+w1*.2+uTime*.02).a); ba=mix(ba,vec3(.42,.78,.80),smoothstep(.5,.05,bo)*.5);
          float F=.02+.98*pow(1.-max(-dot(r,nn),0.),5.); vec3 rf=reflect(r,nn); rf.y=abs(rf.y); o=ba*(S*max(uSun.y,.12)*1.25+ambient(vP,vec3(0.,1.,0.),open_)*.9)*(1.-F)+skyAt(rf,2.)*F*open_+S*pow(max(dot(rf,uSun),0.),700.)*18.*F; o+=vec3(.05,.42,.52)*uAcende*step(.35,fract(vM.z*.171))*(1.4+.6*w1.x); } // piscina, com refletor de noite
        else if(bri>0.){ vec3 rf=reflect(r,n); float F=.05+.95*pow(1.-max(-dot(r,n),0.),5.), s=max(dot(rf,uSun),0.); o=mix(o,espelho(rf,3.)*open_,bri*F)+S*(pow(s,420.)*22.+pow(s,30.)*.5)*bri*F; aF=max(aF,min(F*bri,1.)*step(3.5,vM.x)*step(vM.x,4.5)); }
        o=mix(o,vidro,fv)+brasa;`, alpha: 'aF' };
  const VARIA = 'varying vec4 vU,vCo; flat varying vec4 vM; flat varying vec3 vDet; flat varying float vTroca;';
  // parada: cidade inteira em geometria de mundo. Vertice com numero de casa (aQ) some quando o molde rico assume
  const parada = uni => luz.material({ alphaToCoverage: mistura_, uniforms: uni, fragment: frag, vertex: { pars: `attribute vec4 cor,aU,aV; attribute float aQ; ${VARIA} ${casarioGLSL}`, main: `vU=aU; vCo=vec4(cor.rgb*cor.rgb,cor.a); vM=aV; vDet=aV.z<128.?vec3(.52,.52,.49):vec3(.24,.14,.08); vTroca=1.;
    if(aQ>=0.){ vec4 a=dadosCasa(aQ,0); vDet=abreCor(dadosCasa(aQ,2).w); vTroca=smoothstep(uPerto.x*(1.-uPerto.y),uPerto.x*(1.-uPerto.y*.5),distance(uOlho,a.xyz+vec3(0.,3.,0.))); if(vTroca<=0.) w=vec4(uOlho,1.); }` } });
  const material = { parada, perto: uni => luz.material({ alphaToCoverage: mistura_, side: K.DoubleSide, uniforms: uni, fragment: frag, vertex: { pars: `attribute vec4 cor,aU,aV,aI; ${VARIA} ${casarioGLSL}`, main: `vec4 a=dadosCasa(aI.w,0), b=dadosCasa(aI.w,1), k=dadosCasa(aI.w,2), e=dadosCasa(aI.w,3); m=mat4(b.x,0.,b.y,0., 0.,k.x,0.,0., b.z,0.,b.w,0., a.xyz,1.); w=m*vec4(transformed,1.);
    vec3 t=aV.z<.5?vec3(1.):abreCor(aV.z<1.5?k.y:aV.z<2.5?k.z:aV.z<3.5?k.w:e.x); vU=aU; vCo=vec4(cor.rgb*cor.rgb*t,cor.a); vM=vec4(aV.x,aV.y,a.w,aV.w); vDet=abreCor(k.w); vTroca=1.-smoothstep(uPerto.x*(1.-uPerto.y*.5),uPerto.x,distance(uOlho,a.xyz+vec3(0.,3.,0.))); if(vTroca<=0.) w=vec4(uOlho,1.);` } }) };
  const cas = await criaCasario(ctx, { P, M, obras, setor, material, sopra }), obra = parada(cas.uni); for (const p of P) if (p.classe !== 'torre' && p.classe !== 'galpao') { M.lote(obras[setor(p)], p); await sopra(); }
  // a obra sai em quadras de 150 m; a sombra usa a geometria inteira, fora da cena
  let tri = 0; const quadras = []; for (const o of obras) { const g = o.fecha(); if (!g.n) continue; const b = new K.BufferGeometry(); b.setAttribute('position', new K.BufferAttribute(g.pos, 3)); b.setAttribute('normal', new K.BufferAttribute(g.nor, 4, true)); b.setAttribute('cor', new K.BufferAttribute(g.cor, 4, true)); b.setAttribute('aU', new K.BufferAttribute(g.aU, 4)); b.setAttribute('aV', new K.BufferAttribute(g.aV, 4)); b.setAttribute('aQ', new K.BufferAttribute(g.aQ, 1)); b.setAttribute('uv', new K.BufferAttribute(new Uint8Array(g.n * 2), 2)); b.setIndex(new K.BufferAttribute(g.ix, 1)); await sopra(); const f = fatia(K, b, obra, { lado: luz.nivel < 2 ? 300 : 210, corta: [[.17, 140], [.5, 330], [1.1, 760]] }); quadras.push(f); for (const m of f.malhas) grupo.add(m); const inteira = new K.Mesh(b, obra); inteira.name = 'cidade para a sombra'; inteira.matrixAutoUpdate = false; luz.superficie?.(inteira); tri += g.tri; await sopra(); }
  await mob.fecha(grupo, sopra); const fina = luz.nivel > 0 ? criaSombraFina(ctx, [...(orla.plano?.palmas ?? []).map(q => [q.p[0], q.p[1], (q.tipo ? 12 : 15) * (.86 + q.raio * .04), .17]), ...varas.hastes(luz.nivel < 2 ? 3 : 1)]) : null; if (fina) grupo.add(fina); const fios = varas.fecha(grupo); for (const m of maluf.malhas) grupo.add(m);
  for (const m of [...rua.malhas, ...cas.malhas]) grupo.add(m); for (const p of cas.todas ?? []) { const h = Math.abs(Math.sin(p.sem * 12.9898)) * 43758.5453 % 1, k = p.classe, em = (a, b) => plano.ponto(p, a, b); if (k === 'pousada') { const e = em(0, p.D / 2 + .8); M.lampadas.push([e[0], p.base + 2.6, e[1], [1.6, 1.02, .48], 13, .1 + h * .2]); } else if (k === 'comercio' || k === 'loja' || k === 'restaurante') { const e = em(0, p.D / 2 + 1.4); M.lampadas.push([e[0], p.base + 2.8, e[1], [1.5, 1.2, .85], 11, .05 + h * .25]); } else if (k === 'peninsula') { for (const [a, b, y, c, al, q] of [[p.W * .2, p.D / 2 - 3, 2.4, [1.5, .98, .5], 12, .08], [-p.W * .32, p.D / 2 - 4.5, 2.6, [1.4, .86, .40], 10, .14], [p.W * .45, -p.D * .2, 5.4, [1.2, .78, .38], 9, .2], [-p.W * .3, -p.D / 2 - 1.5, 2.6, [1.3, .86, .44], 11, .05]]) { const e = em(a, b); M.lampadas.push([e[0], p.base + y, e[1], c, al, q + h * .3]); } } else if (h < .5) { const e = em(p.W * .1, p.D / 2 + .5); M.lampadas.push([e[0], p.base + 2.35, e[1], [1.05, .72, .38], 7, .12 + h * 1.4]); } }
  for (const q of M.lampadas) luz.lampada?.(...q); await aquece(ctx, grupo, sopra);

  // ---- fisica: blocos em grade de 16 m; devolve o ponto de contato e a normal para fora
  const B = M.blocos, CEL = 16, gx0 = cx.x0 - 20, gz0 = cx.z0 - 20, gnx = Math.ceil((cx.x1 - gx0 + 20) / CEL), gnz = Math.ceil((cx.z1 - gz0 + 20) / CEL), grade = new Map(); let teto = 0;
  B.forEach((b, i) => { b.y1 += .2; teto = Math.max(teto, b.y1); const ex = Math.abs(b.A[0]) * b.ha + Math.abs(b.B[0]) * b.hb, ez = Math.abs(b.A[1]) * b.ha + Math.abs(b.B[1]) * b.hb; for (let j = Math.floor((b.z - ez - gz0) / CEL); j <= Math.floor((b.z + ez - gz0) / CEL); j++) for (let q = Math.floor((b.x - ex - gx0) / CEL); q <= Math.floor((b.x + ex - gx0) / CEL); q++) { const c = j * gnx + q; if (!grade.has(c)) grade.set(c, []); grade.get(c).push(i); } });
  const contato = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, fundo: 0 };
  function obstaculo(x, y, z, raio = 1) { // null quando nada toca
    if (y - raio > teto) return null; let melhor = null, fd = 0; const i0 = Math.floor((x - raio - gx0) / CEL), i1 = Math.floor((x + raio - gx0) / CEL), j0 = Math.floor((z - raio - gz0) / CEL), j1 = Math.floor((z + raio - gz0) / CEL);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i < 0 || j < 0 || i >= gnx || j >= gnz) continue; const l = grade.get(j * gnx + i); if (!l) continue; for (const q of l) { const b = B[q]; if (y - raio > b.y1 || y + raio < b.y0) continue; const dx = x - b.x, dz = z - b.z, a = dx * b.A[0] + dz * b.A[1], c = dx * b.B[0] + dz * b.B[1], pa = Math.max(-b.ha, Math.min(b.ha, a)), pc = Math.max(-b.hb, Math.min(b.hb, c)), py = Math.max(b.y0, Math.min(b.y1, y)), u = a - pa, w = c - pc, v = y - py, d2 = u * u + v * v + w * w; if (d2 > raio * raio) continue; let na, nb, ny, fu; if (d2 > 1e-8) { const d = Math.sqrt(d2); na = u / d; nb = w / d; ny = v / d; fu = raio - d; } else { const sa = b.ha - Math.abs(a), sb = b.hb - Math.abs(c), sy = b.y1 - y; na = nb = ny = 0; if (sy < sa && sy < sb) { ny = 1; fu = sy + raio; } else if (sa < sb) { na = Math.sign(a) || 1; fu = sa + raio; } else { nb = Math.sign(c) || 1; fu = sb + raio; } } if (fu > fd) { fd = fu; melhor = contato; contato.x = b.x + b.A[0] * pa + b.B[0] * pc; contato.z = b.z + b.A[1] * pa + b.B[1] * pc; contato.y = py; contato.nx = b.A[0] * na + b.B[0] * nb; contato.nz = b.A[1] * na + b.B[1] * nb; contato.ny = ny; contato.fundo = fu; } } }
    return melhor;
  }
  const numeros = { predios: P.length, torres: nT, condominios: nB, hoteis: nH, casario: cas.numeros, triangulos: Math.round(tri), blocos: B.length, lampadas: M.lampadas.length, lojas: plano.frente?.lojas, restaurantes: plano.frente?.restaurantes, quadras: quadras.reduce((a, q) => a + q.quadras, 0), varas: fios.total, orla: orla.numeros, maluf: maluf.numeros, mobilia: mob.numeros, ...rua.numeros, montagem: Math.round(performance.now() - t0) };
  const via = orla.via, bancos = (orla.plano?.bancos ?? []).map(q => ({ x: q.p[0], y: via.alt(q.s, q.lat) + .46, z: q.p[1], ang: via.ang(q.s) + q.giro })), perto_ = luz.nivel < 1 ? 2.2 : luz.nivel < 2 ? 1.7 : 1; // perto_: em maquina fraca a miudeza some antes
  return { grupo, numeros, obstaculo, plano, blocos: B, material, terracos: M.fios, bancos, bancosDeck: maluf.bancosDeck, via, atualiza(dt, c2, t) { const cam = (c2?.camera ?? c2) || ctx.camera; rua.atualiza(cam); cas.atualiza(cam); mob.atualiza(cam); fios.atualiza(cam, ctx.quadro?.altura ?? 720); maluf.atualiza(cam); fina?.userData.atualiza(cam); let s = 0; const al = perto_ / (ctx.qualidade?.alcance ?? 1); for (const q of quadras) s += q.atualiza(cam, al); numeros.quadro = { casasPerto: cas.numeros.perto, triPerto: cas.numeros.triPerto, obra: Math.round(s), mobilia: mob.numeros.quadro }; } };
}
