# Terminar o jogo

Ordem do dono (25/12/2026): "continuar o game ate terminar sem parar". Este arquivo diz o que falta em cada frente e quando ela está pronta. Vale junto com docs/ENSEADA.md (o lugar), docs/SURPRESA.md (luz e virada) e docs/JOGO.md (jogo).

## Regras da reta final
1. **O jogo tem de montar e rodar sempre.** Antes de largar um arquivo, rode `node --check`, `node ferramentas/valida.mjs` e `node ferramentas/monta.mjs --saida publico_SEU_NOME`. Não deixe edição pela metade.
2. Um navegador por vez na máquina: junte as fotos numa chamada só, use 960x540 para conferir e 1280x720 só para aceite. Conferência de shader é sem navegador (`valida.mjs`).
3. Cor: hora dourada (T = 0, hora 18.17). As fotos do Google Maps e do Street View valem para FORMA, ORDEM e PROPORÇÃO, nunca para cor.
4. No máximo duas rodadas de retoque por item. Item bom o bastante para emocionar segue em frente; o que faltar vai para a lista "ainda me incomoda".
5. Nada de publicar, commit ou artefato. Nada de inventar dado.
6. Ao terminar, uma seção curta em docs/ESTADO.md (até 12 linhas) e a resposta final com caminhos das fotos e números medidos.

## Perfil novo da orla (metros a partir do eixo atual da avenida; positivo para o mar)
Vem da foto de rua que o dono mandou (docs/ref_real/fotos/streetview_dez2025_av_miguel_estefno_93.png). Fica em `mundo.json`, campo `orla`, e TODOS leem de lá pelo nome.
| nome | de | até | o que é |
|---|---|---|---|
| calcada | -10,5 | -7,9 | calçada da cidade, concreto claro, guia gasta |
| pista | -7,9 | -0,7 | DUAS faixas, uma por sentido, linha dupla amarela no meio, branca nas bordas |
| separador | -0,7 | -0,35 | blocos baixos (18 cm) pintados em preto e branco alternados |
| ciclovia | -0,35 | 2,45 | mão dupla, vermelho-rosado gasto de sol, tracejado amarelo no meio |
| passeio | 2,45 | 4,65 | concreto claro com faixa de piso tátil |
| jardim | 4,65 | 8,15 | canteiro de grama, mosaico português em ondas pretas e brancas, bancos azul-marinho, postes brancos com disco no topo, fila de palmeiras altas |
| calcadao | 8,15 | 13,4 | piso avermelhado, gente andando |
| guarda_corpo | 13,4 | 13,4 | mourão de madeira escura com cabos; abre em rampa ou escada a cada 60 a 80 m |
| areia | 13,4 | mar | 40 a 70 cm abaixo do calçadão |
Três trechos: Canto do Maluf (primeiros 180 m: prédios altos perto do morro, deck de madeira plástica com inox, onda mais forte), centro (620 m: tudo com 1 a 3 andares, horizonte aberto), Canto do Tortuga (últimos 200 m: prédios médios e altos perto da areia, mansões na encosta da Península, mar calmo com lanchas e jet-ski).

## Frente a frente
| Frente | Falta | Pronta quando |
|---|---|---|
| MAPA | perfil da orla e rua.u8; prédios altos também no Canto do Tortuga e centro com 1 a 3 andares; deck_maluf; topo da rampa menor e com borda bonita (hoje um gramado liso ocupa meia tela na vista r1); patamar da areia abaixo do calçadão | vistas r1, a2, a7 e uma de rua conferidas; ESTADO.md com o que mudou; fim |
| MOTOR | pintar o perfil novo no chão; a areia seca está com desenho de paralelepípedo (ver fotos/ver/o1_orla.png): trocar por areia de verdade com pegada e ondinha de vento; grama da rampa com fio e flor; areia molhada espelhando o céu de ouro; espuma; desempenho e nível automático | as 8 fotos na hora dourada; números de quadro; fim |
| CENÁRIO | fila cerrada de palmeiras de 15 a 20 m com tronco branco até 2,5 m; postes com disco; bancos; separador; guarda-corpo; mosaico; carros e motos; deck do Maluf com postes e bancos; rampa com biruta, mirante e passarela; noite (janelas, postes, vitrines) | fotos de rua lado a lado com a foto real, mesma posição de câmera; noite; fim |
| PRAIA | gente que se mexe e reage; MUITO ciclista na ciclovia; povo no calçadão; vida na água; noite de branco com celular; golfinho aceso | tira de movimento; noite; fim |
| VOO | asa pronta de dia e acesa à noite; voo recalibrado para a rampa nova; câmera da abertura, do voo e da virada; faísca | testes de voo passando com o mapa novo; fotos da asa na cena real; fim |
| TELA | interface, sons, regras e corpo.js (controle pela câmera, com o modelo servido da nossa pasta) | fotos das telas em computador e celular; fim |
| HORA | sol que anda, noite, lua, estrelas, luz dos postes, tudo sem salto | folha de horas e tira sem piscada; fim |
| VIRADA | fogos, drones, fumaça, faísca, ardentia na noite de verdade | folha de aceite na cena real; fim |
| JUNÇÃO | `litoral/jogo.js`: laço do jogo do título ao cartão, com tudo ligado; teste que joga sozinho do começo ao fim | partida completa simulada sem erro, em computador e celular, com fotos de cada momento |

## O jogo está terminado quando
1. Abre no título em até 12 MB baixados, sem erro no console.
2. Uma pessoa joga do título ao cartão só com teclado, só com dedo, e com o corpo se quiser.
3. Num voo só ela passa por ouro, pôr do sol, noite e virada, sem salto e sem carregar nada.
4. Quem é do Guarujá reconhece: rampa do Maluf, deck, calçadão, palmeiras, casas, Península.
5. Passou na revisão isolada de produto e na de design, com as correções feitas.
