"""Projeta o lado visivel da Lua num disco de 256 px e grava publico/dados/lua.webp. Norte em cima, Crisium a direita: quem vira para o hemisferio sul e o shader.
Fonte do mapa: lroc_color_poles, CGI Moon Kit, NASA's Scientific Visualization Studio (LRO), copia que vem no pacote npm globe.gl (exemplo moon-landing-sites).
Uso: python3 ferramentas/hora_lua.py caminho/lunar_surface.jpg"""
import sys, os, numpy as np
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); a = np.asarray(Image.open(sys.argv[1]).convert('RGB').resize((4096, 2048), Image.LANCZOS)).astype(float) / 255; H, W = a.shape[:2]; N = 256; s = 0
def le(la, lo):
    u = (lo / (2 * np.pi) + .5) * W - .5; v = (.5 - la / np.pi) * H - .5; i = np.floor(u).astype(int); j = np.clip(np.floor(v).astype(int), 0, H - 2); f = (u - i)[..., None]; g = np.clip(v - j, 0, 1)[..., None]
    p = lambda x, y: a[y, x % W]; return (p(i, j) * (1 - f) + p(i + 1, j) * f) * (1 - g) + (p(i, j + 1) * (1 - f) + p(i + 1, j + 1) * f) * g
for dy in np.linspace(-.375, .375, 4):
    for dx in np.linspace(-.375, .375, 4):
        y, x = np.mgrid[0:N, 0:N]; X = (x + .5 + dx) / N * 2 - 1; Y = 1 - (y + .5 + dy) / N * 2; r = np.hypot(X, Y); k = np.where(r > .998, .998 / np.maximum(r, 1e-6), 1); X, Y = X * k, Y * k; s = s + le(np.arcsin(Y), np.arctan2(X, np.sqrt(1 - X * X - Y * Y))) / 16
l = s @ [.25, .65, .10]; m = np.median(l); c = np.clip(.74 + (l - m) * 1.45, .16, 1.0) # os mares ficam nitidos num disco de 50 pixels
print('mediana', round(m, 3), 'mares', np.percentile(c, 5).round(2), 'raios', np.percentile(c, 99).round(2)); f = R + '/publico/dados/lua.webp'; Image.fromarray((np.dstack([c] * 3) * 255 + .5).astype('u1')).save(f, 'webp', quality=82, method=6); print(os.path.getsize(f) // 1024, 'KB')
Image.fromarray((c * 255).astype('u1')).resize((512, 512)).save('/tmp/hora_lua.png')
