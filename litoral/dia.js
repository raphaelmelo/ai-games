// O relogio do voo. T sao segundos de voo; dele saem a hora, o sol de verdade daquele dia e tudo que muda com a luz (os numeros moram em dia_luzes.js).
// Uso: ctx.dia.hora (18.17 no comeco, 24 na virada), .T, .poe(T), .poeHora(h), .anda(dt), .para(sim). Quem anda o relogio e o jogo; atualiza() so aplica o que ele marca.
import { criaAtmosfera } from './motor/atmosfera.js';
import { criaPaleta } from './dia_paleta.js';
import { horaDe, Tde, altDe, rumoDe, horaDaAltura, vetorDe, luaEm, aparencia, TROCA } from './dia_luzes.js';
import { criaCeuDoDia } from './dia_ceu.js';
import { criaSombraDoDia } from './dia_sombra.js';
import { criaEstrelas } from './dia_estrelas.js';
import { criaLuzesDaCidade } from './dia_cidade.js';

const RAD = Math.PI / 180;
export async function criaDia(ctx) {
  const { K, luz, quadro } = ctx, U = luz.uniforms, paleta = criaPaleta(ctx.ceu.atm ?? criaAtmosfera()), ceu = await criaCeuDoDia(ctx, paleta), sol = new K.Vector3(), lua = new K.Vector3(), v = new K.Vector3(), direcao = (alt, rumo, alvo = new K.Vector3()) => alvo.set(...vetorDe(alt, rumo));
  const e = { alt: 0, rumo: 0, lua: 0, luaAlt: -9, anda: 0, solXZ: new K.Vector2(), luaXZ: new K.Vector2(0, 1), clarao: false, shClarao: new K.Vector3(), sol: [0, 0, 0], main: U.uSun.value };
  const partes = []; // o que mais muda com a hora: sombra, estrelas, cidade. Cada uma: { aplica(e, dia, tudo) }
  let parado = false, feito = null, visto = null, principal = '';
  const dia = {
    T: 0, hora: 18 + 10 / 60, alt: 8.84, rumo: 248.6, noite: 0, lua: 0, principal: 'sol', ceu, paleta, estado: e, partes, dirSol: sol, dirLua: lua,
    poe(T) { dia.T = T; aplica(true); return dia; }, poeHora(hora) { return dia.poe(Tde(hora)); }, poeSol(alt) { return dia.poeHora(horaDaAltura(alt)); },
    anda(dt) { if (!parado) dia.T += dt; return dia; }, para(sim = true) { parado = sim; return dia; }, get parado() { return parado; }, horaDe, Tde, texto() { const m = Math.floor((dia.hora % 24) * 60 + 1e-6); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; },
    altDe, rumoDe, vetor: direcao, luaEm(T, alvo) { const l = luaEm(T); return direcao(Math.max(l.alt, 2.5), l.rumo, alvo); }, // luaEm: para onde aponta a luz da lua naquele instante
    async pronto() { dia.sombra = criaSombraDoDia(ctx, dia); partes.unshift(dia.sombra); dia.estrelas = await criaEstrelas(ctx, dia); if (dia.estrelas) partes.push(dia.estrelas); dia.cidade = criaLuzesDaCidade(ctx, dia); partes.push(dia.cidade); luz.refazSombra = () => dia.sombra.refaz(); ctx.sombra.superficie(); aplica(true); }, // depois que todos registraram o que faz sombra
    atualiza() { if (visto !== null && Math.abs(dia.T - visto) > 1) quadro.corte(); visto = dia.T; /* o relogio saltou entre dois quadros desenhados: o olho recomeca nessa luz, em vez de vir da luz antiga */ if (dia.T !== feito) aplica(false); else for (const p of partes) p.quadro?.(e, dia); },
  };
  function aplica(tudo) { // tudo: refaz de uma vez (abertura, foto, salto no relogio); senao, em fatias
    if (feito !== null && Math.abs(dia.T - feito) > 3) tudo = true;
    e.anda = feito === null || tudo ? 0 : dia.T - feito; dia.hora = horaDe(dia.T); e.alt = dia.alt = altDe(dia.hora); e.rumo = dia.rumo = rumoDe(dia.hora); feito = dia.T;
    const a = e.alt, l = luaEm(dia.T), S = aparencia(a, l.alt); e.luaAlt = l.alt; dia.noite = U.uNoite.value = S.noite; U.uAcende.value = S.acende; U.uArdentia.value = S.ardentia; e.lua = dia.lua = U.uLua.value = S.lua;
    direcao(a, e.rumo, sol); e.solXZ.set(sol.x, sol.z).normalize(); U.uSolC.value.copy(sol); U.uSolXZ.value.copy(e.solXZ); direcao(l.alt, l.rumo, lua); e.luaXZ.set(lua.x, lua.z).normalize(); U.uLuaC.value.copy(lua);
    U.uClarao.value.fromArray(S.clarao); e.clarao = S.clarao[0] > 0; e.shClarao.copy(U.uClarao.value).multiplyScalar(.42);
    ceu.aplica(e, tudo);
    // a luz principal: sol ate a troca, lua dali em diante. Perto do horizonte o vetor para em meio grau: abaixo disso so sobra brilho, que ja caiu a zero
    const quem = a > TROCA ? 'sol' : 'lua'; if (quem === 'sol') { direcao(Math.max(a, .45), e.rumo, U.uSun.value); U.uSunColor.value.fromArray(e.sol); } else { dia.luaEm(dia.T, U.uSun.value); U.uSunColor.value.fromArray(S.luzLua); }
    dia.trocou = quem !== principal; principal = dia.principal = quem;
    const s = U.uSunColor.value, s0 = U.uSH.value[0], s1 = U.uSH.value[1], t = Math.min(1, Math.max(0, (a + 6) / 30)), yc = Math.max(.02, U.uSun.value.y) * t * t * (3 - 2 * t); /* sol baixo: so um pedaco do chao em volta esta aceso */ U.uChao.value.set((s.x * yc + s0.x * .282 + s1.x * .4886) * .15, (s.y * yc + s0.y * .282 + s1.y * .4886) * .165, (s.z * yc + s0.z * .282 + s1.z * .4886) * .13);
    // nuvens: quanto pesa cada uma das luzes calculadas
    const M = ceu.meu, p = S.pesos; M.uNuvQ.value.set(S.nuvMacia, p[0], S.terra); M.uNuvP.value.set(p[1], p[2], p[3], p[4]); M.uNuvLua.value.fromArray(S.nuvLua); M.uNuvCidade.value.fromArray(S.nuvCidade); M.uNuvAmb.value.fromArray(S.nuvAmb);
    // disco do sol, aureola e lua
    const A = ceu.astros; direcao(S.centro, e.rumo, v); A.uDisco.value.set(v.x, v.y, v.z, S.raio * RAD); A.uAchata.value = S.achata; A.uDiscoA.value.fromArray(S.discoA); A.uDiscoB.value.fromArray(S.discoB); A.uCoroa.value.fromArray(S.coroa); A.uAura.value.set(...S.aura, S.auraF); A.uLuaCor.value.fromArray(S.corLua);
    quadro.uniforms.uChave.value = S.chave; if (quadro.uniforms.uFilmeN) quadro.uniforms.uFilmeN.value = S.filme; if (quadro.raios) quadro.raios.forca = S.raios; quadro.veu = S.veu; if (quadro.uniforms.uRubro) quadro.uniforms.uRubro.value = S.rubro; U.uBrasa.value.fromArray(S.brasa);
    ceu.pintaFolha(tudo); for (const q of partes) q.aplica?.(e, dia, tudo);
  }
  direcao(-23.99, 0, ceu.astros.uLuaN.value); dia.poe(0); return dia; // o norte da Lua aponta para o polo norte celeste, que aqui fica debaixo do horizonte: por isso ela aparece de cabeca para baixo
}
