# Partiu Litoral, MVP Enseada

> **Leia docs/ENSEADA.md antes de tudo: é a correção do dono sobre o lugar (rampa no Maluf, casas na Península, orla com calçadão, pista, casas e pousadas, sem mato, praia viva) e vale mais que este texto onde houver conflito.**

## O pedido do dono (palavras dele, é a lei)
- "a ideia aqui é adaptar o mesmo motor [Snowbody] pro game Partiu Litoral"
- "não precisa ser fiel no detalhe completo mas ser no mesmo nível em locais turísticos"
- "vamos um MVP versão pequena, Enseada apenas"
- "a ideia não é ser snowboard Guarujá, é ser paraglider, voo, mesma qualidade gráfica do game"
- "não precisa ser fiel à cidade, precisa ser divertido, muito foda visualmente e que simule o mapa real"

Resumindo: voo de parapente sobre a Praia da Enseada (Guarujá, SP), geografia real, física de diversão (arcade com alma de parapente), imagem no nível do Snowbody. Cidade parecida, sem copiar prédio por prédio.

O dono nasceu e mora no Guarujá e cuida do Instagram @partiuguaruja ("Praia, trilha, tartaruga e pôr do sol, sem filtro de turista"). Ele conhece cada canto: o contorno da praia, os morros e a direção do sol têm de estar certos. Fotos dele que definem a vibe: parapente laranja e amarelo sobre a praia cheia de guarda-sol; foto de dentro do parapente com as linhas e a mão no batoque; drone na vertical com água esmeralda e espuma rendada na pedra; pôr do sol laranja e rosa com nuvens em chamas e areia molhada que espelha; anoitecer com a avenida acesa entre os morros.

## Regras de trabalho
- Nada inventado apresentado como fato. Texto factual na tela só com fonte. Nome de lugar só os listados aqui.
- Sem travessão em nenhum texto da interface. Português do Brasil com acento.
- Corrigir a causa, nunca o sintoma. Medir antes de supor. OLHAR cada imagem gerada com a ferramenta Read antes de dizer que está bom.
- Nada de marca, logotipo ou personagem de terceiros. Nada do Snowbody aparece no jogo final: nem nome, nem boneco, nem montanha, nem vila, nem logotipo. O que se aproveita é o motor de imagem.
- Sem API paga, sem serviço externo, sem CDN. Tudo na mesma origem.
- Não publicar nada. Quem publica é o orquestrador.
- Máquina: 2 núcleos, 8 GB, sem placa de vídeo. Um navegador por vez por pessoa, feche sempre. Rode Chromium com `require('playwright')` (global: NODE_PATH=$(npm root -g)) e args `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`. Taxa de quadros medida aqui não vale nada; valem chamadas de desenho, triângulos, bytes e milissegundos de JS.

## O mundo: Enseada CONDENSADA em 1 km de praia (decisão do dono em 25/12)
"talvez seja melhor, na real, ser só 1 km de praia, a Enseada condensada". O contorno é o real; as distâncias encurtam, os morros encolhem menos que a praia, e os objetos (prédio, gente, árvore, guarda-sol) ficam em tamanho natural. Técnica e âncoras: `mundo/scripts/condensa.py`. Prévia: `fotos/_condensado.png`.

Metros, y para cima, mar em y = 0. Mesma orientação do mapa real:
- -z = rumo 260 graus (oés-sudoeste, ao longo da praia, na direção do Maluf). +x = rumo 350 graus (terra e serra). O MAR fica do lado -x.
- Área detalhada: x de -1100 a 1300, z de -1150 a 1250, célula de 1 m: NX = NZ = 2401. Linha 0 é z = -1150; coluna 0 é x = -1100.
- Horizonte: 1024 x 1024 células de 20 m a partir de x = -10240, z = -10240.
- Sol: HORA DOURADA, pedido do dono ("o jogo comeca na luz de ouro"). 18h10 de 31/12, azimute 248,6 graus, altura 8,8 graus: vetor PARA o sol (-0.1956, 0.1536, -0.9686), quase em cima do Maluf, um pouco para o lado do mar. Sombra de 6,4 vezes a altura. Depois o sol se põe e a noite chega no mesmo voo (docs/SURPRESA.md). O sol antigo, de 22 graus, só vale para a opção Tarde clara.
- A fonte da verdade em execução é `mundo/saida/mundo.json` (grade, horizonte, sol) e `mundo/saida/lugares.json` (pontos e térmicas). Nenhum módulo fixa coordenada em código.

| Lugar | x | z | altura |
|---|---|---|---|
| Linha d'água da Enseada | de (-61, -453) no canto do Maluf a (-162, 437) no istmo, barriga em (11, 193) | | 1.000 m de comprimento |
| **Rampa gramada do Maluf (DECOLAGEM, correção do dono)** | perto de -70 | perto de -480 | 95 a 100 m |
| Morro do canto leste (só mata, sem rampa) | 2 | 874 | uns 150 m |
| Península (ponta sudeste, ligada pelo istmo): CASAS no lado da praia, mata e costão do lado de fora | -454 | 292 | uns 65 m |
| Ilhota | -750 | 114 | uns 15 m |
| Morro do Maluf (canto oeste) | -84 | -518 | uns 45 m |
| Morro atrás do Maluf | 88 | -568 | uns 95 m |
| Maciço oeste | 532 | -696 | uns 200 m |
| Serra atrás da cidade | (560, -330), (740, -150), (960, 170) | | 120 a 190 m |
| Pitangueiras (começo da próxima praia) | -215 | -930 | |
| Acqua Mundo (na orla) | por volta de 75 | -120 | |

## Arquitetura
- `motor/`: o motor do Snowbody (three.js 0.187 modificado mais o código dele), em arquivos separados, com o mínimo de remendo. Dono: orquestrador.
- `litoral/`: o NOSSO código, módulos ES limpos, nomes em português, comentário curto onde a razão não é óbvia. Recebem as classes do three por parâmetro (`K`) e a fábrica de material do motor (`luz.material`), nunca importam three direto.
- `mundo/`: dados geográficos e scripts Python. `publico/`: o que vai para o ar. `fotos/`: provas visuais. `docs/`: este arquivo e relatórios.

### Fábrica de material do motor (é ela que dá a mesma luz do Snowbody a qualquer malha)
`luz.material({ color, vertexColors, side, gloss (0 a 1), glossAttribute, cloth (0 a 1, tecido), uniforms, vertex: { pars, main }, fragment: { pars, main, paint, light, after, alpha } })` devolve um ShaderMaterial (GLSL ES 3 no estilo do three, aceita InstancedMesh com instanceMatrix e instanceColor, e SkinnedMesh).
- No vertex: `transformed`, `objectNormal` (espaço do objeto), `m` (matriz de mundo já com a instância), `w` (posição de mundo, vec4), `vC` (cor), `vE` (uv.xy, gloss). `vertex.main` roda depois de `w` e antes de `vP = w.xyz; vN = mat3(m)*objectNormal`.
- No fragment: `vP` posição de mundo, `n` normal, `r` direção do olho até o ponto, `c` cor base (mexa nela em `paint`), `ao`, `e` luz do sol já com sombra, `sunPast`, `open.y` céu aberto, `uSun`, `uSunColor`, `uTime`, `skyAt(dir)` cor do céu numa direção, `ambient(p, n, aberto)` luz do céu e do chão. `light` troca a iluminação inteira (tem de declarar `vec3 o`), `after` mexe em `o` antes da névoa.
- A névoa, a exposição e a codificação de cor entram sozinhas no fim. Cores são lineares; `color` hexadecimal é convertido.

## Qualidade que se cobra
Réguas: a tela inicial do Snowbody (acabamento) e o vídeo de surfe que o dono mandou (luz, mar, céu, câmera e sensação), destrinchado em `docs/REFERENCIA.md`. Leia os dois. Pergunta em toda foto: "o dono postaria isto no Instagram dele sem legenda pedindo desculpa?". Se não, melhore. Forma feita de caixa e esfera crua não passa. Repetição visível não passa. Cor chapada não passa.
