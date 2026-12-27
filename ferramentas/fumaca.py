#!/usr/bin/env python3
# Assa publico/dados/fumaca.webp (virada): quatro novelos de fumaça em volume, com a luz de seis lados guardada por ponto. Uso: python3 ferramentas/fumaca.py [lado] [densidade]
# Folha 2x1: à esquerda rgb = luz da direita, da esquerda e de cima, alfa = quanto tapa; à direita rgb = luz de baixo, da frente e de trás, com o mesmo alfa. Primeira linha da imagem = pé do novelo.
import os, sys, subprocess, tempfile
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = int(sys.argv[1]) if len(sys.argv) > 1 else 256; SIG = sys.argv[2] if len(sys.argv) > 2 else '5.5'; T = 2 * S
with tempfile.TemporaryDirectory() as d:
    subprocess.check_call(['gcc', '-O3', '-march=native', '-fopenmp', f'{R}/ferramentas/fumaca.c', '-lm', '-o', f'{d}/f']); subprocess.check_call([f'{d}/f', f'{d}/s.bin', str(S), SIG]); A, B = np.fromfile(f'{d}/s.bin', 'f4').reshape(2, T, T, 4)
al = A[..., 3]; peso = np.clip(al, 0, 1) ** .5
def enche(c):  # onde não há fumaça, a cor da vizinhança: sem isso a borda sai escura
    o = c.copy(); p = peso.copy(); o = o * p
    for s in (2, 6, 18, 48): g = gaussian_filter(p, s); q = gaussian_filter(c * peso, s) / np.maximum(g, 1e-5); k = np.clip(p / .25, 0, 1); o = np.where(p > .25, c, 0) + (p <= .25) * (c * k + q * (1 - k)) if s == 2 else np.where(p > .25, c, np.where(g > 1e-3, q, o))
    return np.clip(o, 0, 1)
e = [enche(A[..., i]) for i in range(3)] + [enche(B[..., i]) for i in range(3)]
esq = np.stack(e[:3] + [al], -1); di = np.stack(e[3:] + [al], -1); o = (np.clip(np.concatenate([esq, di], 1), 0, 1) * 255 + .5).astype('u1'); f = f'{R}/publico/dados/fumaca.webp'
Image.fromarray(o, 'RGBA').save(f, 'WEBP', quality=82, alpha_quality=80, method=6, exact=True); print(f, os.path.getsize(f) // 1024, 'KB', o.shape)
