"""Compila e roda nuvens.c (todas as luzes do voo de uma vez), espalha a cor para fora das bordas e grava em publico/dados:
nuvens.webp  r luz do sol da hora dourada, g luz do ceu, b distancia/60 km, a opacidade (o formato de sempre)
nuvens_hora.webp  r sol a 4 graus, g sol a 1 grau, b fogo por baixo, depois do por do sol
nuvens_noite.webp  r lua, g tarde clara (22 graus), b altura da camada (0 cumulo, 1 cirro)
Uso: python3 ferramentas/nuvens.py [largura] [altura] [qualidade] [--so-empacota]. Dois minutos em dois nucleos."""
import subprocess, sys, os, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); so = '--so-empacota' in sys.argv; v = [int(x) for x in sys.argv[1:] if x.isdigit()]; w, h, q = v + [4096, 768, 86][len(v):]
B = '/tmp/nuvens_partiu'; D = next((x[4:] for x in sys.argv if x.startswith('--p=')), R + '/publico/dados') # --p=pasta grava noutro lugar, para conferir antes
if not so:
    subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', R + '/ferramentas/nuvens.c', '-o', B, '-lm'], check=True); subprocess.run(['nice', '-n', '5', B, str(w), str(h), B + '.raw'], check=True)
a = np.fromfile(B + '.raw', 'u1').reshape(10, h, w).transpose(1, 2, 0); op = a[..., 2].copy()
b = np.concatenate([a[:, -64:], a, a[:, :64]], 1); i = distance_transform_edt(b[..., 2] < 6, return_distances=False, return_indices=True); b = b[i[0], i[1]][:, 64:-64] # a cor da borda se espalha pelo vazio: sem franja escura no filtro e no mipmap
def grava(nome, *p, alfa=None):
    im = np.dstack([b[..., k] if k >= 0 else np.zeros((h, w), 'u1') for k in p] + ([alfa] if alfa is not None else [])); f = f'{D}/{nome}'
    Image.fromarray(im, 'RGBA' if alfa is not None else 'RGB').save(f + '.tmp', 'webp', quality=q, method=6, alpha_quality=92, exact=True, use_sharp_yuv=True); os.replace(f + '.tmp', f); print(nome, os.path.getsize(f) // 1024, 'KB')
grava('nuvens.webp', 4, 0, 1, alfa=op); grava('nuvens_hora.webp', 5, 6, 7); grava('nuvens_noite.webp', 8, 9, 3); print('coberto', (op > 20).mean().round(3))
