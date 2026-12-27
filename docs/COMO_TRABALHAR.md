# Como trabalhar neste projeto (leia primeiro)

Pasta: /home/claude/partiu-litoral. Jogo de parapente na Praia da Enseada, Guarujá, em three.js 0.180 (WebGL2), código nosso. O dono é Raphael, do Guarujá.

**Você continua o trabalho de um especialista que foi interrompido.** O código dele já está no lugar, monta e roda. Não recomece do zero: leia, fotografe o estado atual, compare com o pedido e termine. Estado de referência: `fotos/ver/*.png` (00:55 UTC).

## Ordem de leitura
1. `docs/TERMINAR.md`: o que falta em cada frente, regras da reta final, perfil da orla, quando está pronto.
2. `docs/ENSEADA.md`: o lugar de verdade. A palavra do dono vale mais que qualquer outro texto.
3. `docs/SURPRESA.md`: relógio do voo, direção de arte (hora dourada, pôr do sol, noite, virada), nomes de uniformes.
4. `docs/JOGO.md`: desenho do jogo. 5. `docs/ESTADO.md`: como usar cada peça do motor. 6. `docs/ESPEC.md` e `docs/MOTOR.md`: contrato técnico. 7. `docs/REFERENCIA.md`: régua visual.

## Ferramentas
- `node --check arquivo.js`; `node ferramentas/valida.mjs` (confere shaders sem navegador, 3 s).
- `node ferramentas/monta.mjs --saida publico_NOME [--claro] [--so a,b] [--sem x]` monta numa pasta sua, sem atropelar ninguém.
- `node ferramentas/foto.mjs --pasta publico_NOME --saida fotos/NOME --t 960x540 cena1 cena2 "minha:x=..,y=..,z=..,proa=..,arfa=..,fov=..,t=..,hora=18.17"`. Cenas prontas em `ferramentas/cenas.json`. proa 0 = -z (Maluf, oeste), 90 = +x (terra), 180 = +z (Península, leste); arfa negativa olha para baixo; `solo=2` põe a câmera 2 m acima do chão. O script espera a vez do navegador (um por vez na máquina toda) e imprime erros de shader.
- Outro script de navegador: `flock -w 1800 /tmp/partiu_navegador.lock node seu_script.mjs`, com os argumentos de Chromium que estão em foto.mjs.
- Abra cada PNG com a ferramenta Read e olhe com severidade. Quem não olha a própria foto não terminou.
- Máquina: 2 núcleos, 8 GB, sem placa de vídeo. Junte fotos numa chamada só.

## Convivência
- Vários especialistas editam ao mesmo tempo. Mexa só nos seus arquivos. Em arquivo de outro, só Edit pequeno relido na hora, nunca regravar inteiro.
- Precisa de algo de outra frente? Escreva em `docs/PEDIDOS.md` (uma linha: de, para, o quê) e siga com uma saída provisória. Leia esse arquivo de vez em quando: pode haver pedido para você.
- Não publicar, não criar artefato, não fazer commit, não apagar pasta de ninguém.
- Texto e comentário em português do Brasil, sem travessão. Não inventar dado. Não copiar código sem licença.
- Causa antes de remendo: meça, ache a raiz, conserte a raiz.
