#!/usr/bin/env python3
"""Restaura os arquivos binarios do Partiu Litoral a partir dos .b64 do repo.

Os binarios (dados .wasm, imagens .webp, fontes .woff2) entraram no repo
codificados em base64 porque o caminho de envio usado so aceita texto.
Rode uma vez apos clonar:  python3 ferramentas/restaurar_binarios.py
"""
import base64, pathlib
raiz = pathlib.Path(__file__).resolve().parent.parent
n = 0
for b64 in sorted(raiz.rglob("*.b64")):
    destino = b64.with_suffix("")
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(base64.b64decode(b64.read_text()))
    print("restaurado", destino.relative_to(raiz))
    n += 1
print(n, "arquivos restaurados")
