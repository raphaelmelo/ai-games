"""Grava publico/dados/estrelas.wasm: o ceu a olho nu (magnitude ate 6,5) na posicao de 01/01/2027, 0h, visto da Enseada. dia_estrelas.js gira tudo em torno do polo sul para as outras horas.
Fontes: catalogo Hipparcos (XHIP) no pacote npm d3-celestial, data/stars.8.json (Olaf Frohn, BSD-3); planetas e conferencia em mundo/ceu_da_virada.json (pyephem).
Uso: python3 ferramentas/hora_estrelas.py caminho/stars.8.json"""
import sys, os, json, gzip, math, ephem, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); F = json.load(open(sys.argv[1]))['features']; V = json.load(open(R + '/mundo/ceu_da_virada.json'))
o = ephem.Observer(); o.lat, o.lon, o.date, o.pressure = '-23.99', '-46.22', '2027/1/1 03:00:00', 0
E = []
for f in F:
    m = f['properties']['mag']
    if m > 6.5: continue
    ra, de = f['geometry']['coordinates']; b = ephem.FixedBody(); b._ra = math.radians(ra % 360); b._dec = math.radians(de); b._epoch = ephem.J2000; b.compute(o)
    try: bv = float(f['properties']['bv'])
    except ValueError: bv = .5
    E.append((float(b.alt), float(b.az), m, bv))
for p in V['estrelas']: # planetas: brilham firme, com a cor deles
    if p['tipo'] == 'planeta': E.append((math.radians(p['alt']), math.radians(p['rumo']), p['mag'], {'Mars': 1.55, 'Jupiter': .83, 'Saturn': 1.04}[p['nome']]))
E = np.array(E); alt, az = E[:, 0], E[:, 1]; r = np.radians
D = np.stack([np.cos(alt) * np.cos(az - r(350)), np.sin(alt), -np.cos(alt) * np.cos(az - r(260))], 1) # mesma orientacao do jogo: -z e o rumo 260, +x e o 350
pior = 0
for p in V['estrelas']: # confere contra as posicoes combinadas
    a, z = r(p['alt']), r(p['rumo']); d = np.array([np.cos(a) * np.cos(z - r(350)), np.sin(a), -np.cos(a) * np.cos(z - r(260))]); k = np.degrees(np.arccos(np.clip(D @ d, -1, 1))); i = np.where(np.abs(E[:, 2] - p['mag']) < 1.2, k, 9).argmin(); pior = max(pior, k[i])
print(len(E), 'astros; maior distancia ate as 111 posicoes combinadas:', round(float(pior), 3), 'graus')
i = np.argsort(E[:, 2]); E, D = E[i], D[i]; q = np.round(D * 32767).astype('<i2'); mag = np.clip(np.round((E[:, 2] + 3) * 25), 0, 255).astype('u1'); cor = np.clip(np.round((E[:, 3] + .5) * 100), 0, 255).astype('u1')
def leb(n):
    b = bytearray()
    while True:
        c = n & 127; n >>= 7; b.append(c | (128 if n else 0))
        if not n: return bytes(b)
j = json.dumps(dict(n=len(E), campos='x,y,z i2/32767; mag u1/25-3; bv u1/100-.5')).encode(); j += b' ' * (-(len(j) + 4) % 4)
z = gzip.compress(len(j).to_bytes(4, 'little') + j + q.T.copy().tobytes() + mag.tobytes() + cor.tobytes(), 9, mtime=0); n = b'partiu'; s = leb(len(n)) + n + z; f = R + '/publico/dados/estrelas.wasm'
open(f, 'wb').write(b'\0asm\1\0\0\0' + b'\0' + leb(len(s)) + s); print('estrelas.wasm', os.path.getsize(f) // 1024, 'KB; acima do horizonte na virada:', int((D[:, 1] > 0).sum()))
