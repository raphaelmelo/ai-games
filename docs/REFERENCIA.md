# Referência visual que o dono mandou

Vídeo: jogo de surfe em onda gigante (Leo Elory), 56,3 s, 3.380 quadros a 60 por segundo, 1080p, um plano só, sem corte. Decodificado inteiro: medidas por quadro em `ref_surf/metricas.npy`, folhas de contato em `ref_surf/folhas/`, quadros-chave em alta em `ref_surf/quadros/`.
Serve de régua de LUZ, COR, MAR, CÉU, CÂMERA e SENSAÇÃO. Não se copia nada dele: nem personagem, nem onda, nem ilha.

## O que faz aquilo parecer cinema
1. **Contraluz com névoa quente.** O sol fica alto na tela, uns 25 graus. Em volta dele o céu vira creme (#e4d7ce a #f8eee2), o horizonte é creme claro (#ddd5cd) e tudo que está longe se dissolve nesse creme. Do lado oposto o céu é azul fundo e limpo (#2d5b89 no alto, #6e8dab perto do horizonte). A mesma cena tem os dois climas: vira a câmera e muda o filme.
2. **Mar turquesa com corpo.** Perto e na sombra: #16505e a #08414f. Lado iluminado: #15727c. Onda contra a luz acende em verde-água forte (#1fb5a8). Nunca azul-marinho chapado, nunca ciano de piscina.
3. **Brilho do sol em papel amassado.** O rastro não é um risco nem uma pontilhada fina: é uma área larga, creme, feita de facetas de onda pequena, com ilhas escuras lisas dentro (as cavas das ondas). Essas ilhas é que dão escala.
4. **Sombra de nuvem na água.** Manchas grandes, azul-escuras, de borda macia, correndo devagar. Sozinhas elas dão profundidade a um mar vazio. Quem voa por cima precisa muito disso.
5. **Espuma em três famílias:** faixa grossa branca-creme na arrebentação da praia; renda solta e rasgada em manchas; e névoa d'água levantada, sempre creme, nunca cinza.
6. **Cúmulos com volume.** Base reta e azulada-cinza, topo creme com borda acesa, tamanhos muito diferentes: um grande perto e uma fileira de torres pequenas no horizonte, meio apagadas pela névoa. Mais cirros finos abrindo em leque a partir do sol.
7. **Mata em duas cores.** Crista e face ao sol em verde-amarelado vivo, sombra em verde quase preto azulado (#182a2e). Nervuras fortes descendo o morro. É a diferença de luz que mostra o relevo.
8. **Lente viva.** Poeira e gotas na lente contra o sol, gotas que escorrem depois de um respingo, arco-íris na névoa quando o sol está atrás da câmera, desfoque de movimento só no que passa perto.

## Números medidos
- Luz média por trecho: 75 a 144 (de 255). Contra o sol 120 a 144, a favor do sol 75 a 98. Brancos (p98) entre 188 e 231: nada estoura fora do disco do sol. Pretos (p2) entre 24 e 59: sombra nunca é preto puro.
- Saturação: 0,57 a 0,71 a favor do sol, 0,24 a 0,44 contra o sol. O contraluz é quase creme; a cor mora do outro lado.
- Personagem com 6% a 12% da altura da tela. Horizonte entre 30% e 48% a partir do topo, sobe e desce junto com a ação e inclina de leve na curva.
- Movimento médio entre quadros de 5 a 12, com picos perto de 19 nas viradas: a câmera gira rápido e para macio.

## Como isso vira regra no Partiu Litoral
- **Atualizado: a luz principal do jogo é a hora dourada, sol a 8,8 graus (docs/SURPRESA.md, Direção de arte). A linha abaixo vale para a opção Tarde clara.**
- Sol a uns 22 graus de altura e azimute 252 (dezembro, fim de tarde), quase em cima do Morro do Maluf. Voar para oeste é o lado creme e dourado; voltar para leste ou olhar para a serra é o lado azul, verde e turquesa.
- A praia aérea acrescenta o que o vídeo não tem: linhas de onda em camadas chegando na areia, areia molhada que espelha o céu, água verde clara no raso, prédios da orla com luz de lado.
- Rasante na água levanta véu de névoa creme, com arco-íris a favor do sol e gotas na lente. É o momento mais gostoso do vídeo e tem de ser o nosso também.
- Um dos critérios de aceite do visual: pôr a nossa foto ao lado de um quadro da pasta `ref_surf/quadros` e não passar vergonha.
