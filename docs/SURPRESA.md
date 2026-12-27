# A surpresa: o voo atravessa o dia

Pedidos do dono, palavra por palavra (25/12/2026): "aproveitar todo potencial do modelo e me surpreenda no visual" e "o jogo comeca na luz de ouro (ou golden hour / hora dourada)".

## A ideia em uma frase
Você decola às 18h10 na luz de ouro, voa dentro do pôr do sol, vê a cidade acender janela por janela, a onda brilhar azul no escuro e, se ficar no ar até a meia-noite, os drones contam 5, 4, 3, 2, 1 no céu e o réveillon da Enseada explode em volta da sua asa. Tudo num voo só, sem carregar nada no meio.

Objetivo do jogo que qualquer um entende: **fique no ar até a virada**.

## O relógio (tempo de voo T em segundos -> hora na tela)
| T | hora | sol | o que muda |
|---|---|---|---|
| **0** | **18:10** | **8,8 graus, rumo 248,6** | **HORA DOURADA: a abertura e a cara do jogo** |
| 30 | 18:24 | 5,9 | ouro mais fundo, sombra de torre atravessando a areia |
| 60 | 18:38 | 3,1 | contraluz total: crista de onda em ouro, gente em silhueta, prédio pegando fogo |
| 80 a 98 | 18:47 a 18:56 | 1,3 a -0,3 | o sol encosta no mar à esquerda do Maluf, devagar de propósito |
| 106 | 19:02 | -1,2 | céu rosa e lilás, base das nuvens em brasa |
| 130 | 19:20 | -5,5 | hora azul: postes, quiosques e janelas acendem aos poucos |
| 150 | 19:45 | -11 | noite, lua, primeiras estrelas |
| 150 a 165 | 19:45 a 23:55 | noite | o céu gira depressa, as estrelas correm |
| 175 | 23:59:50 | noite | contagem de 10 em tempo real; os drones desenham os números a partir do 5 |
| 185 | 00:00 | noite | FOGOS por 75 s, com final maior nos últimos 12 s |
| depois | 00:01 em diante | noite | noite calma, um fogo perdido de vez em quando, voo livre até pousar |

Vetor PARA o sol no começo (T = 0): (-0,1956; 0,1536; -0,9686). É também o sol padrão de `mundo.json` e de toda vitrine. A tarde de 22 graus deixou de ser a luz do jogo.
Na abertura dá para escolher a hora da decolagem: `Hora dourada` (padrão, T = 0), `Virada` (T = 160) e `Tarde clara` (T = -70, que começa às 17h10 e chega à hora dourada em 70 s). Quem pousa antes vê no cartão quanto faltava para a virada.

## Fatos conferidos (só estes podem virar texto na tela)
- Sol de dezembro na Enseada: se põe às 18h53, rumo 244 graus (efemérides, lat -23,99, lon -46,22). O eixo da praia aponta para 260: o sol se põe quase na ponta do Maluf, sobre o mar.
- Céu da virada (01/01/2027, 0h, mesma posição): Sírius a 82 graus de altura; Canopus a 61 graus, rumo 184, sobre o mar; Cruzeiro do Sul a 20 graus de altura, rumo 145 a 151, sobre o mar; Órion a 57 a 65 graus, rumo 306 a 341, sobre a serra; Júpiter a 29 graus, rumo 58; Marte a 19 graus, rumo 68. Já calculado: `mundo/ceu_da_virada.json` tem 111 astros (nome, magnitude, tipo espectral, altura, rumo; 55 acima do horizonte), o polo e o centro da Via Láctea e o polo sul celeste (24 graus de altura, rumo 180), em torno do qual o céu gira. Use as posições de verdade.
- A lua cheia é licença poética: na virada real ela só nasce 0h27 e está em 36%. Nunca escrever o contrário.
- Guarujá usa fogos sem estampido e lança de balsas no mar (Costa Norte, 20/12/2026: 15 minutos, duas balsas em Pitangueiras e uma nas Astúrias). A matéria NÃO cita a Enseada: no jogo as balsas na Enseada são ficção, então não afirmar que é assim. O som dos nossos fogos acompanha: baque macio, chiado e estalinho, nunca bomba.
- Mar que brilha azul à noite existe no litoral de SP (Itamambuca, Ubatuba, março de 2025, Olhar Digital): alga unicelular, acende quando a onda quebra ou o barco passa. Nome caiçara: ardentia.

## Quem faz o quê
| Peça | Arquivo | Dono |
|---|---|---|
| Relógio, sol que anda, passagem sol para lua, nuvens reacesas, estrelas, Via Láctea, lua, clarão da cidade, luz dos postes no chão, exposição da noite | `litoral/dia.js` e ganchos pequenos em `motor/luz.js`, `ceu.js`, `sombra.js`, `quadro.js`; `ferramentas/nuvens*` | especialista HORA |
| Drones, fogos, fumaça, balsas, rastro de luz e faísca do piloto, luz dos fogos na cena, brilho dos fogos no mar, rastro de ardentia | `litoral/virada.js` (e `virada_*.js`) e gancho no `motor/mar.js` | especialista VIRADA |
| Janelas que acendem uma a uma, postes, carros com farol, letreiro, terraços | `cidade.js` | cenário |
| Gente de branco na beira d'água, celular aceso balançando, quiosque com cordão de luz, barcos iluminados, golfinho que acende a água | `praia.js`, `mar_vida.js` | praia |
| Asa acesa por dentro, luz dela na água, câmera do momento da virada | `asa.js`, `camera.js` | voo |
| Escolha da hora, relógio na tela, contagem, cartão com a virada, sons da noite, dos fogos e do povo | `regras.js`, `interface.js`, `som.js` | jogo |
| Hora dourada perfeita, espuma, mar, chão, desempenho | `motor/*` | motor |

Regra de convivência: em arquivo que não é seu, só `Edit` pequeno e relido na hora, nunca regravar inteiro. Gancho novo em `luz.js` ou `mar.js`: avisar o dono do motor em uma mensagem curta.

## Nomes combinados (uniformes em `luz.uniforms`, valem para todo mundo)
- `uSun`, `uSunColor`: a luz principal do momento. De dia é o sol; de noite é a lua. A troca acontece com o sol entre -2 e -4 graus, quando a luz direta é zero, e a sombra é refeita antes de a lua aparecer.
- `uNoite`: 0 de dia, 1 de noite fechada. Começa a subir com o sol a 2 graus e chega a 1 com o sol a -9.
- `uAcende`: 0 a 1, quanto da cidade já acendeu. Vai de 0 (sol a 1 grau) a 1 (sol a -8). Cada janela, poste e lâmpada tem um sorteio próprio `h` e acende quando `uAcende > h`, com meio segundo de piscada em algumas.
- `uLuzRua` (textura vista de cima da área do jogo, RGB) e função GLSL `luzRua(vec3 p, vec3 n)`: luz quente dos postes, quiosques e vitrines que chega ao ponto, caindo com a altura. O `luz.material`, o chão e o mar raso já somam isso.
- `luz.lampada(x, y, z, cor, alcance, h)`: cidade, praia e barcos parados registram cada lâmpada durante a criação; HORA assa tudo em `uLuzRua` no fim do carregamento. `h` é o sorteio de quando ela acende.
- `uFogo[4]` (vec4: posição e força) e `uFogoCor[4]` (vec3): as explosões mais fortes do momento. `luzFogo(vec3 p, vec3 n)` devolve a luz que chega; `luz.material`, chão, mata, prédio, gente e asa já somam. No mar, `brilhoFogo(p, n, r)` faz a coluna colorida.
- `uArdentia`: 0 a 1, quanto a água acende quando mexida. Sobe junto com a noite.
- `uRastro[24]` (vec4: x, z, força, idade): por onde passou pé, ponta de asa, barco ou golfinho. A água acende ali em azul e apaga em 3 s.
- `dia.hora` (número, 18.17 no começo, 24 na virada; 17.17 na tarde clara), `dia.T`, `dia.poe(T)`, `dia.anda(dt)`, `dia.para(bool)`. `ctx.dia` fica disponível para todos. No modo foto: `?hora=18.8` ou `foto({..., hora: 18.8})`.
- `ctx.virada.contagem` (10 a 0 ou null), `ctx.virada.fogos(tipo, x, y, z)`, `ctx.virada.aoExplodir(fn)` para o som (posição, tamanho, tipo; o som chega atrasado pela distância, 343 m por segundo).

Limites: no máximo 16 texturas por shader (conte as do chão antes de somar uma nova; junte canais ou use textura em camadas). Nada de carregar arquivo durante o voo.

## Direção de arte
**Hora dourada (a cara do jogo, é nela que todo material tem de ser julgado).** O segredo é o contraste entre luz quente e sombra fria. Luz direta ouro (#ffb861), sombra azul-violeta (#54698f), nunca marrom. Céu: branco-creme em volta do sol, ouro (#ffd58f), pêssego (#f3b98c), azul suave (#86abc6) no alto e azul-petróleo do lado oposto. Nuvem com borda incandescente, barriga lilás e topo pêssego. Morro com fio de luz no espigão e névoa dourada nas grotas, com raios entre um morro e outro e entre as torres. Areia listrada de sombras compridas: um guarda-sol faz 15 m de sombra, uma pessoa 11 m. Prédio com a face do poente em ouro e janela faiscando. Mar: tapete de ouro do horizonte até a pessoa, e fora dele o turquesa fundo (#0f5a66) CONTINUA aparecendo; crista fina acende em verde-ouro com o sol por trás. Areia molhada vira espelho do céu. Gente e coqueiro em meia silhueta com contorno aceso. Asa laranja translúcida como vitral. Cuidado: se tudo ficar laranja, perdeu. Ouro só brilha ao lado de azul e verde.
**Pôr do sol.** O minuto que faz a pessoa parar de respirar. Sol grande, achatado, vermelho-alaranjado (#ff5a1f no miolo, #ffc16b na coroa) encostando no mar. Céu em camadas: brasa no horizonte, pêssego, rosa, lilás, azul-petróleo no alto. As nuvens acendem por baixo em coral e magenta e ficam roxas no topo. O mar vira metal líquido, com a cor do céu na face da onda e verde-garrafa na sombra. Prédios com vidro pegando fogo.
**Hora azul.** Tudo azul-petróleo (#12324a a #1d5266) com lâmpadas âmbar (#ffb65c) e uma faixa laranja fina onde o sol foi. É a hora mais bonita da cidade: segure um pouco.
**Noite.** Noite de cinema, nunca preta: o morro, a onda e a pessoa têm de ser legíveis. Luar azul-prata vindo do lado da rampa, rumo 60 graus, 32 de altura. Vetor (0,290; 0,530; 0,797). Clarão quente da cidade no horizonte do lado da serra. Estrela de verdade, nítida, com cor (Betelgeuse laranja, Rigel azul) e Via Láctea discreta. Na água, colunas verticais das luzes da orla.
**Ardentia.** Azul elétrico (#2fd0ff no miolo, #0a5cff na borda) só onde a água mexe: frente da onda que quebra, lambida na areia, rastro do pé. Fora disso o mar é escuro. É discreto até a pessoa descer e encostar: aí é o truque de mágica.
**Drones.** Uns 700 pontos de luz sobre o mar, a 90 a 180 m de altura, na frente da praia. Eles voam de uma figura para outra como cardume, com cor que corre pela forma: 5, 4, 3, 2, 1, `2027`, um parapente, um coração. Dá para voar no meio: eles abrem caminho e fecham atrás.
**Fogos.** Três balsas a 150 a 300 m da areia. Cada tipo com o desenho certo: peônia redonda, crisântemo de rastro longo, palmeira de braço grosso, chorão dourado que desce até a água, anel, cascata baixa nas balsas, coração no final. Cor saturada com miolo branco. Fumaça que fica, deriva com o vento e acende por dentro com a explosão seguinte. Reflexo colorido na água e luz de verdade no morro, nos prédios, na areia, na gente e na asa. O final tem de ser grande demais para caber na tela.
**Desenhar com luz.** De noite, segurar a manobra solta uma chuva de faísca dourada do piloto que fica 6 a 8 s no ar e se reflete no mar. A pessoa escreve no céu.
**A asa** acesa por dentro, laranja, como lanterna de papel: é a imagem que resume o jogo.

## Desempenho
Máquina comum com placa de vídeo integrada tem de voar liso. Orçamento somado da surpresa: até 3 ms por quadro no nível 2, até 40 chamadas de desenho. Fogos e drones calculados no shader (posição por fórmula fechada, com arrasto), sem simular partícula na CPU. Sombra e nuvem que mudam com o sol são refeitas em fatias, com passagem suave entre a antiga e a nova: nada pode pular na tela.
Nível 0 e 1: metade dos drones e das faíscas, sem fumaça em camadas, mesma história.

## Aceite por foto (mesmos pontos de vista, horas diferentes)
Vistas: `a1_rampa` (da rampa, contra o sol), `a2_cidade` (do mar para a cidade), `a3_rasante_contra` (colado na água), `s1_virada` (x -330, y 95, z 210, olhando para o meio da baía com a orla no fundo: escolher a proa que junte drones, fogos, prédios e reflexo).
Horas: **18,17 (a principal, fazer primeiro)** / 18,5 / 18,85 / 19,1 / 19,35 / 19,75 / 23,9 / 24,005 / 24,02.
Cada uma tem de passar em: "se um amigo mandasse essa imagem, eu perguntaria que jogo é esse?". Se a resposta for "não sei", refaça antes de seguir.
Sem salto: uma tira de 12 quadros entre 18,7 e 19,5 na mesma vista tem de mudar por igual, sem piscada de sombra, nuvem ou exposição.
