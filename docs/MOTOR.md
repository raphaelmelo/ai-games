# Motor do Partiu Litoral: contrato e desenho

## Decisão
O motor é código NOSSO, limpo, em módulos ES, sobre o three.js do npm (0.180.0, licença MIT). Ele segue a receita técnica que faz o Snowbody parecer cinema, reescrita para mar e voo. Não se copia trecho do código do Snowbody (não tem licença declarada): lê-se para entender a técnica e escreve-se do zero. Fonte de estudo: /home/claude/snowbody-codigo/legivel e os shaders em /tmp/claude-0/s/182227891979/scratchpad/aberto.

O que a receita ensina:
1. Toda superfície passa pelo MESMO céu, MESMA névoa e MESMA exposição. É isso que cola a cena.
2. Cena em HDR codificada em 10 bits com MSAA (e = raiz(c/(1+c))), brilho em 4 descidas e 3 subidas, olho que se adapta devagar, curva de filme que preserva o matiz do sol, vinheta leve e grão mínimo para matar faixas.
3. Névoa colorida pelo próprio céu na direção em que se olha (o horizonte e a montanha distante se fundem sem emenda), mais azulada nas sombras a média distância.
4. Luz do céu por direção (alto, horizonte, lado do sol, chão), nunca um ambiente chapado.
5. Relevo em anéis concêntricos em volta da câmera com passagem suave entre níveis, normal por pixel lida de mapa com mipmap.
6. Nível de qualidade que sobe e desce sozinho conforme a máquina.

## Módulos (pasta /home/claude/partiu-litoral/litoral/)
| Arquivo | Papel | Dono |
|---|---|---|
| principal.js | arranque, laço, estados, modo foto | motor, depois jogo |
| motor/carrega.js | baixa e abre os dados, em Worker quando pesar | motor |
| motor/ceu.js | atmosfera calculada, domo, sol, cúmulos e cirros, sombra de nuvem | motor |
| motor/luz.js | uniformes comuns, trecho GLSL comum, fábrica `luz.material` | motor |
| motor/relevo.js | alturas, máscaras, consultas em JS, malha em anéis, material do chão | motor |
| motor/mar.js | mar aberto, ondas na praia, espuma, areia molhada | motor |
| motor/quadro.js | alvo HDR, brilho, exposição, filme, lente | motor |
| voo.js, asa.js, camera.js | voo, parapente, câmera | voo |
| mata.js, cidade.js | copas dos morros, coqueiros e árvores de rua, prédios e ruas | cenário |
| praia.js | guarda-sóis, gente, barracas, barcos, aves | praia |
| interface.js, som.js | tela, toque, som | jogo |

`K` é o próprio módulo three passado por parâmetro. Os módulos de conteúdo nunca importam three nem mexem em render target.

### luz (o que os módulos de conteúdo usam)
- `luz.material(opcoes)`: exatamente a fábrica descrita no ESPEC, com os nomes GLSL de lá (`uSun`, `uSunColor`, `uTime`, `skyAt(d)`, `ambient(p,n,aberto)`, `vP`, `vN`, `vC`, `vE`, `w`, `m`, `n`, `r`, `c`, `ao`, `e`, `open`, `o`).
- `sunAt(vec3 p)`: 0 a 1, sol que chega ao ponto: relevo, prédio, copa e nuvem.
- `finish(vec3 c, vec3 p)`: névoa, exposição e codificação. Todo material próprio termina com ele.
- `luz.nivel` 0 a 3; `luz.uniforms`; `luz.glsl` (trecho comum para ShaderMaterial escrito à mão).

### terreno (consultas em JS, baratas)
`terreno.altura(x,z)`, `terreno.normal(x,z,alvo)`, `terreno.margem(x,z)` (metros até a água, positivo em terra), `terreno.mascara(nome,x,z)` de 0 a 1 com nome em areia, mata, rocha, grama, urbano, rua. `terreno.glsl` traz as mesmas consultas para shader: `groundAt(xz)`, `groundUp(xz)`, `shoreAt(xz)`, `maskAt(xz)`.

## Sombra do sol: mapa de altura de sombra
Um mapa só resolve sombra de morro, prédio e copa em qualquer objeto da cena: S(x,z) = altura acima da qual o sol chega naquele ponto. Um ponto p está no sol quando p.y > S(p.xz), com penumbra que cresce com a distância de quem faz a sombra. Calculado na GPU a partir do modelo de superfície (relevo + prédios + copas) por duplicação: S0 = superfície; S(k+1)(p) = max(S(k)(p), S(k)(p + d*2^k) - 2^k*|d|*tan(altura do sol)), com d apontando para o sol; umas 9 passadas. Barato o bastante para refazer quando o sol anda.
Cidade e mata fornecem as alturas delas: `luz.superficie(desenha)` registra uma função que desenha caixas ou discos no mapa de superfície visto de cima.
A asa tem sombra própria, projetada na água e no chão.

## Dados e formatos no ar
- Imagens em .webp. Vetores binários em caixas .wasm (arquivo wasm válido só com uma seção `custom` contendo gzip), porque a hospedagem só serve tipos conhecidos em link público.
- Primeiro voo com até 12 MB baixados; total até 25 MB. Relevo de 2 m pode ir ao ar em 4 m mais detalhe procedural, desde que a praia e os costões não percam forma.

## Modo foto (obrigatório, é como todo mundo confere o próprio trabalho)
`?foto=1&x=&y=&z=&proa=&arfa=&fov=&t=&nivel=` abre a cena parada e determinística, sem interface. `window.partiu.pronto` é uma promessa; `await window.partiu.foto({x,y,z,proa,arfa,fov,t})` reposiciona e redesenha sem recarregar. proa em graus, 0 = -z, positivo gira para +x. Script pronto em `ferramentas/foto.mjs`, que serve `publico/`, tira a lista de fotos pedida e imprime erros do console.

## Montagem
`node ferramentas/monta.mjs` junta tudo com esbuild em `publico/jogo.js` e copia dados e página. Módulo que ainda não existe é ignorado sem quebrar.
