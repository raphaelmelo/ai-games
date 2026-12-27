"""Mundo provisorio na Enseada condensada, so para o motor nao esperar: usa a deformacao de mundo/scripts/condensa.py sobre mundo/real. Sai em mundo/bruto/provisorio."""
import sys, json, numpy as np
sys.path.insert(0, '/home/claude/partiu-litoral/mundo/scripts')
import condensa as c
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates, zoom
from PIL import Image
O = '/home/claude/partiu-litoral/mundo/bruto/provisorio/'; R = '/home/claude/partiu-litoral/mundo/real/'
c.R = R; N = 2401; st = 4
xs = np.arange(-1100, 1301, st, dtype='f4'); zs = np.arange(-1150, 1251, st, dtype='f4'); X, Z = np.meshgrid(xs, zs); x, z, v, e = c.inverso(X, Z)
h = gaussian_filter(np.fromfile(R + 'altura.f32', '<f4').reshape(4001, 3001), 2); H = zoom(c.amostra(h, x, z) * v, (N / len(zs), N / len(xs)), order=3)[:N, :N].astype('f4')
def mask(n): return np.clip(zoom(c.amostra(np.fromfile(R + n, 'u1').reshape(4001, 3001).astype('f4'), x, z), (N / len(zs), N / len(xs)), order=1)[:N, :N], 0, 255)
terra = H > 0.05; d = np.where(terra, distance_transform_edt(terra), -distance_transform_edt(~terra)).astype('f4'); d = gaussian_filter(d, 1.2)
ar, ma, ro = mask('areia.u8'), mask('mata.u8'), mask('rocha.u8')
# praia: rampa suave; fundo do mar por distancia
prof = -np.interp(-d, [0, 15, 60, 200, 600], [0, .55, 1.9, 5.5, 12]); perfil = np.interp(d, [0, 12, 30, 45], [0, .45, 1.5, 2.6])
k = np.clip(ar / 255 * 1.6, 0, 1) * (d > 0) * np.clip((60 - d) / 15, 0, 1); H = np.where(d > 0, np.maximum(H, .05) * (1 - k) + perfil * k, prof).astype('f4')
rng = np.random.default_rng(3); n = sum(gaussian_filter(rng.standard_normal((N, N)), s) * s * a for s, a in ((3, .5), (9, 1.1), (24, 1.8))).astype('f4'); incl = np.hypot(*np.gradient(gaussian_filter(H, 6))); H += np.where(d > 3, n * np.clip(incl - .12, 0, .6) * 6, 0)
H.astype('<f4').tofile(O + 'altura.f32'); np.clip(d, -600, 600).astype('<f4').tofile(O + 'margem.f32')
for nome, a in (('areia', ar), ('mata', ma), ('rocha', ro)): a.astype('u1').tofile(O + nome + '.u8')
cor = np.asarray(Image.open(R + 'cor.webp').convert('RGB')).astype('f4'); col = np.dstack([map_coordinates(gaussian_filter(cor[..., q], 1), [(z + 4200) / 4, (x + 2800) / 4], order=1, mode='nearest') for q in range(3)]); Image.fromarray(np.clip(col, 0, 255).astype('u1')).resize((1200, 1200), 3).save(O + 'cor.webp', quality=88)
L = np.fromfile(R + 'altura_longe.f32', '<f4').reshape(1024, 1024); g = np.arange(1024, dtype='f4') * 20 - 10240; GX, GZ = np.meshgrid(g, g); a, b, w, _ = c.inverso(GX, GZ); F = map_coordinates(gaussian_filter(L, .6), [(b + 20480) / 40, (a + 20480) / 40], order=1, mode='nearest') * np.where(L[0, 0] > 1e9, 1, w)
F = F.astype('f4'); i, j = np.ogrid[0:1024, 0:1024]; dentro = (np.abs(GX - 100) < 1180) & (np.abs(GZ - 50) < 1180); F[dentro] = map_coordinates(H, [(GZ[dentro] + 1150), (GX[dentro] + 1100)], order=1); F.astype('<f4').tofile(O + 'altura_longe.f32')
json.dump(dict(area=dict(x0=-1100, z0=-1150, cel=1, nx=N, nz=N), longe=dict(x0=-10240, z0=-10240, cel=20, n=1024), sol=[-0.1956, 0.1536, -0.9686]), open(O + 'mundo.json', 'w'))
alt = lambda x, z: float(H[int(z + 1150), int(x + 1100)]); json.dump(dict(decolagem=dict(x=2, z=874, altura=round(alt(2, 874), 1)), maluf=dict(x=-84, z=-518, altura=round(alt(-84, -518), 1)), ilhota=dict(x=-750, z=114, altura=round(alt(-750, 114), 1))), open(O + 'lugares.json', 'w'))
print('ok', H.min(), H.max(), alt(2, 874), F.max())
