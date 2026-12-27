"""Converte mundo/saida (bruto, grande) em publico/dados (o que vai para o ar). Reexecutavel: rode de novo quando o mapa mudar.

Vetores vao em caixas .wasm: um arquivo wasm valido que so tem uma secao `custom` com gzip dentro. E o que a hospedagem serve em link publico.
"""
import gzip, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S, P = R + '/mundo/saida/', R + '/publico/dados/'
if not os.path.exists(S + 'altura.f32'): S = R + '/mundo/bruto/provisorio/'; print('usando o mundo PROVISORIO')
M = json.load(open(S + 'mundo.json'))
if 'area' not in M: M = dict(M, area=dict(x0=M['x0'], z0=M['z0'], cel=M['celula'], nx=M['nx'], nz=M['nz'])); M['longe']['cel'] = M['longe'].get('celula', M['longe'].get('cel'))
AR, LG = M['area'], M['longe']; NX, NZ, CEL = AR['nx'], AR['nz'], AR['cel']
os.makedirs(P, exist_ok=True)

def leb(n):
    b = bytearray()
    while True:
        c = n & 127; n >>= 7
        b.append(c | (128 if n else 0))
        if not n: return bytes(b)

def caixa(nome, cab, partes):
    """caixa(nome, cabecalho JSON, [bytes]) -> publico/dados/nome.wasm"""
    j = json.dumps(cab, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4)
    z = gzip.compress(len(j).to_bytes(4, 'little') + j + b''.join(partes), 9, mtime=0)
    n = b'partiu'; s = leb(len(n)) + n + z
    grava(nome + '.wasm', b'\0asm\1\0\0\0' + b'\0' + leb(len(s)) + s)

def grava(nome, b):
    with open(P + nome + '.tmp', 'wb') as f: f.write(b)
    os.replace(P + nome + '.tmp', P + nome); print(f'{nome:24s}{len(b)/1024:9.0f} KB')

def plano(q):
    """u16 com preditor de plano (esquerda + cima - diagonal), zigue-zague e bytes separados: comprime bem e abre rapido."""
    q = q.astype(np.int64); d = q.copy(); d[:, 1:] -= q[:, :-1]; e = d.copy(); e[1:] -= d[:-1]
    e = ((e + 32768) & 65535) - 32768; z = ((e << 1) ^ (e >> 31)).astype(np.int64) & 65535
    return (z & 255).astype('u1').tobytes() + (z >> 8).astype('u1').tobytes()

def le(nome, tipo, padrao=None):
    if not os.path.exists(S + nome):
        if padrao is None: sys.exit('falta ' + nome)
        print('  sem', nome, ': usando padrao'); return padrao
    return np.fromfile(S + nome, tipo).reshape(NZ, NX)

def webp(nome, a, **k):
    import io
    f = io.BytesIO(); Image.fromarray(a).save(f, 'webp', method=6, **k); grava(nome, f.getvalue())

h = le('altura.f32', '<f4'); m = le('margem.f32', '<f4')
longe = np.fromfile(S + 'altura_longe.f32', '<f4').reshape(LG['n'], LG['n'])
# Janela do poente (HORA): o sol de 31/12 se poe no rumo 244 e, com a praia encurtada, um morro 2 km e uma ponta 3,5 km atras do Maluf tapavam o disco. Nesse retangulo [x0, x1, z0, z1] vira mar: visto de toda a baia o sol encosta na agua, a esquerda do Maluf. mundo.janela_poente = [] devolve o relevo de satelite.
jp = M.get('janela_poente', [-1380, -560, -3650, -1330])
if jp: jz, jx = np.ogrid[0:LG['n'], 0:LG['n']]; jx = jx * LG['cel'] + LG['x0']; jz = jz * LG['cel'] + LG['z0']; k = np.clip(np.minimum(np.minimum(jx - jp[0], jp[1] - jx), np.minimum(jz - jp[2], jp[3] - jz)) / 60, 0, 1); longe = np.where(k > 0, np.minimum(longe, longe * (1 - k) - 12 * k), longe).astype('f4')
RZ = 250.0  # altura guardada como raiz com sinal: 4 mm de erro na areia, 6 cm no topo do morro
raiz = lambda a: np.round(np.sign(a) * np.sqrt(np.abs(a)) * RZ).astype(np.int64) + 32768
# Distancia ate a linha d'agua de AREIA (positivo no mar). As ondas da praia nascem dela: assim nao contornam pedra nem ilha.
perto_areia = nd.uniform_filter(le('areia.u8', 'u1').astype('f4'), 17) > 55
linha = (m > 0) & (m <= 1.5) & perto_areia; rot, quantos = nd.label(linha, np.ones((3, 3))); tam = np.bincount(rot.ravel()); tam[0] = 0; linha = tam[rot] >= 60
dl = nd.distance_transform_edt(~linha) * CEL if linha.any() else np.full_like(m, 650.); am = np.abs(m); dp = np.where(m <= 0, 1, -1) * (am + np.maximum(dl - am - 2, 0)); dp = np.clip(nd.gaussian_filter(dp, 2.5) * (am > 6) + dp * (am <= 6), -590, 650)
print('trechos de areia', int((tam >= 60).sum()), 'celulas de linha', int(linha.sum()))
# Avenida da orla: distancia ao eixo (positiva para o mar) e metros andados. Com isso o chao desenha calcadao, ciclovia, meio-fio e faixa tracejada nitidos de perto.
sys.path.insert(0, R + '/mundo/scripts'); from orla import via, PERFIL as PADRAO, PASSO
vd = np.full(m[::4, ::4].shape, 60.); vs = np.zeros_like(vd); fr = S + 'ruas.json'; RU = json.load(open(fr)) if os.path.exists(fr) else {}
if RU.get('av'):
    jz, jx = np.mgrid[0:vd.shape[0], 0:vd.shape[1]]; lat, and_ = via(RU['av'], jx * 4. * CEL + AR['x0'], jz * 4. * CEL + AR['z0']); vd = np.clip(lat, -60, 60); vs = (and_ % (2 * PASSO)) - PASSO # a mesma conta do relevo e das mascaras (mundo/scripts/orla.py)
PERFIL = M.get('orla') or PADRAO; print('perfil da orla', [f[0] for f in PERFIL])
caixa('relevo', dict(raiz=RZ, camadas=[
    dict(nome='altura', nx=NX, nz=NZ, cel=CEL, x0=AR['x0'], z0=AR['z0']),
    dict(nome='longe', nx=LG['n'], nz=LG['n'], cel=LG['cel'], x0=LG['x0'], z0=LG['z0']),
    dict(nome='margem', nx=(NX - 1) // 4 + 1, nz=(NZ - 1) // 4 + 1, cel=CEL * 4, x0=AR['x0'], z0=AR['z0'], passo=0.02, base=-600),
    dict(nome='praia', nx=(NX - 1) // 4 + 1, nz=(NZ - 1) // 4 + 1, cel=CEL * 4, x0=AR['x0'], z0=AR['z0'], passo=0.02, base=-600),
    *[dict(nome=n, nx=(NX - 1) // 4 + 1, nz=(NZ - 1) // 4 + 1, cel=CEL * 4, x0=AR['x0'], z0=AR['z0'], passo=0.0022, base=-72) for n in ('viad', 'vias')]]),
    [plano(raiz(h)), plano(raiz(longe)), plano(np.round((m[::4, ::4] + 600) / 0.02)), plano(np.round((dp[::4, ::4] + 600) / 0.02)), plano(np.round((vd + 72) / .0022)), plano(np.round((vs + 72) / .0022))])

areia = le('areia.u8', 'u1'); mata = le('mata.u8', 'u1'); rocha = le('rocha.u8', 'u1')
sobra = np.clip(255 - areia.astype(int) - mata - rocha, 0, 255) * (h > 0.2)
grama = le('grama.u8', 'u1', np.zeros_like(areia)); urbano = le('urbano.u8', 'u1', sobra.astype('u1')); rua = le('rua.u8', 'u1', np.zeros_like(areia))
def metade(a):  # metade da resolucao: media 2x2 para a borda continuar suave
    a = np.pad(a, ((0, 1), (0, 1)), 'edge').astype('f4'); return ((a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4 + .5).astype('u1')
webp('mascara_a.webp', np.dstack([metade(areia), metade(mata), metade(rocha)]), lossless=True, quality=100, exact=True)
webp('mascara_b.webp', np.dstack([metade(grama), metade(urbano), metade(rua)]), lossless=True, quality=100, exact=True)
for n in ('cor.webp', 'cor_longe.webp', 'tipo_longe.webp'):
    if os.path.exists(S + n): grava(n, open(S + n, 'rb').read())
    else: print('  sem', n)
for n in ('praia.json', 'lugares.json'):
    if os.path.exists(S + n): grava(n, json.dumps(json.load(open(S + n)), ensure_ascii=False, separators=(',', ':')).encode())
if os.path.exists(S + 'predios.bin'):
    J = json.load(open(S + 'predios.json')) if os.path.exists(S + 'predios.json') else {}; campos = J.get('campos') or [c.strip() for c in J.get('formato', ': x, z, comprimento, largura, angulo, altura').split(':', 1)[1].split(',')]
    b = np.fromfile(S + 'predios.bin', '<f4'); b = b.reshape(-1, len(campos)); caixa('predios', dict(J, n=len(b), campos=campos), [b.T.copy().tobytes()])
raio = -max(LG['x0'], LG['z0']) * .98
M["orla"] = PERFIL; M["orla_passo"] = PASSO; M.setdefault("sombraTeto", [-84, -524, 170, 20]); M['longe'].setdefault('raio', raio); M['longe'].setdefault('marRaio', max(raio, 42000))
grava('mundo.json', json.dumps(M, ensure_ascii=False, separators=(',', ':')).encode())
print('total', round(sum(os.path.getsize(P + f) for f in os.listdir(P)) / 1e6, 2), 'MB')
