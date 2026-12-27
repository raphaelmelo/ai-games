# Partiu Litoral

Jogo de parapente sobre a Praia da Enseada, no Guarujá. three.js 0.180 (WebGL2), sem servidor: é uma pasta de arquivos.

## Rodar
Primeiro restaure os binários. Neste repositório eles estão codificados em base64 (arquivos `.b64`, o maior dividido em partes `.b64.partNN`), porque o caminho de envio usado só aceitava texto. Rodar ou montar o jogo não recria esses arquivos: mapa, céu, modelo de pose e fontes são entrada pronta. Sem este passo o jogo abre sem mapa, sem céu e sem fonte.
```bash
python3 ferramentas/restaurar_binarios.py   # recria os 18 binários nos lugares certos
cd ferramentas && npm ci && cd ..
node ferramentas/monta.mjs            # junta litoral/ em publico/jogo.js e gera publico/index.html
npx http-server publico -p 8080       # ou: python3 -m http.server 8080 -d publico
```
Abra http://localhost:8080. Abrir o index.html com dois cliques não funciona: precisa de um servidor simples.

## Publicar
`node ferramentas/monta.mjs --saida publico_final` gera uma pasta completa, pronta para qualquer hospedagem de arquivos estáticos. Nenhum pedido sai para outro domínio. A câmera (voar com o corpo) exige https.

## Onde está cada coisa
| Pasta | O que é |
|---|---|
| `litoral/motor/` | motor gráfico: atmosfera, luz, sombra, mar, ondas, chão, filme, qualidade |
| `litoral/principal.js` | arranque e laço |
| `litoral/jogo.js` | liga tudo: título, decolagem, voo, virada, pouso, cartão |
| `litoral/voo.js`, `asa.js`, `camera.js` | física do voo, parapente e piloto, câmera |
| `litoral/mata.js`, `cidade.js`, `cenario_*.js` | mata, casas, prédios, palmeiras, orla, trânsito |
| `litoral/praia*.js`, `mar_vida.js` | gente, guarda-sóis, barcos, bichos |
| `litoral/dia*.js` | relógio, pôr do sol, noite, lua, estrelas |
| `litoral/virada*.js` | drones, fogos, fumaça, faísca |
| `litoral/interface.js`, `interface.css`, `regras.js`, `som.js`, `comandos.js`, `corpo.js` | telas, regras, som, teclado, toque e controle pelo corpo |
| `ferramentas/` | montar, fotografar, medir e jogar sozinho para testar |
| `mundo/scripts/` | como o mapa foi feito a partir de satélite |
| `publico/dados/` | o mapa pronto que o jogo lê |
| `docs/` | desenho do jogo, direção de arte, contrato do motor, fatos conferidos |

## Estado
Código em obra: esta cópia foi tirada no meio do trabalho. `docs/ESTADO.md` diz como usar cada peça.
Licenças e créditos dos dados: `LICENCAS.txt`.
