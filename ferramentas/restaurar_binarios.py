#!/usr/bin/env python3
"""Restaura os arquivos binarios do Partiu Litoral a partir dos .b64 do repo.

Os binarios (dados .wasm, imagens .webp, fontes .woff2) entraram no repo
codificados em base64 porque o caminho de envio usado so aceita texto.
O maior deles, corpo.wasm, foi dividido em partes .b64.partNN.
Rode uma vez apos clonar:  python3 ferramentas/restaurar_binarios.py
"""
import base64, pathlib, collections
raiz = pathlib.Path(__file__).resolve().parent.parent
grupos = collections.defaultdict(list)
for p in sorted(raiz.rglob("*.b64*")):
    nome = p.name
    if ".b64.part" in nome:
        base = p.with_name(nome.split(".b64.part")[0] + ".b64")
        grupos[base].append(p)
    elif nome.endswith(".b64"):
        grupos[p].append(p)
n = 0
for base, partes in sorted(grupos.items()):
    texto = "".join(p.read_text() for p in sorted(partes))
    destino = base.with_suffix("")
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(base64.b64decode(texto))
    print("restaurado", destino.relative_to(raiz))
    n += 1
print(n, "arquivos restaurados")
