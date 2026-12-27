"""Monta a folha de contato das horas: uma linha por vista, uma coluna por hora. Chamado por hora_fotos.mjs.
Uso: python3 ferramentas/hora_folha.py lista.json   {lista: [{nome, hora, f}], colunas, mini, qual, saida}"""
import json, sys
from PIL import Image, ImageDraw, ImageFont
j = json.load(open(sys.argv[1])); L, C, W = j['lista'], j['colunas'], j['mini']
def letra(t):
    for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'):
        try: return ImageFont.truetype(f, t)
        except OSError: pass
    return ImageFont.load_default()
im = [Image.open(i['f']).convert('RGB') for i in L]; H = round(W * im[0].height / im[0].width); g = 6; linhas = -(-len(L) // C)
f = Image.new('RGB', (C * (W + g) + g, linhas * (H + g) + g), (12, 14, 18)); d = ImageDraw.Draw(f); le = letra(max(12, W // 26))
for k, (i, a) in enumerate(zip(L, im)):
    x, y = g + (k % C) * (W + g), g + (k // C) * (H + g); f.paste(a.resize((W, H), Image.LANCZOS), (x, y)); h = i['hora']; t = f"{int(h):02d}:{int(h % 1 * 60 + .5):02d}"
    if k < C: d.text((x + 9, y + 7), t, font=le, fill=(0, 0, 0)); d.text((x + 8, y + 6), t, font=le, fill=(255, 246, 226))
f.save(j['saida'], quality=j['qual'], subsampling=0); print(j['saida'], f.size)
