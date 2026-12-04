# Recorta os logos da Construtora Vacaria e da corretora Michele Rossi da imagem enviada
# (source/logos-construtora-corretora.png, fundo branco) e gera PNGs com fundo transparente,
# na cor original e em branco, ampliados 3× para ficarem nítidos em telas de alta densidade.
#   python tools/club-veneto/logos.py
from pathlib import Path
from PIL import Image
import numpy as np

here = Path(__file__).parent
out = here.parents[1] / 'public' / 'assets' / 'club-veneto'
src = Image.open(here / 'source' / 'logos-construtora-corretora.png').convert('RGBA')
a = np.array(src).astype(float)
rgb = a[..., :3] * (a[..., 3:4] / 255) + 255 * (1 - a[..., 3:4] / 255)  # sobre branco
CROPS = {'construtora-vacaria': (152, 327, 115, 380), 'michele-rossi': (512, 613, 92, 403)}
for name, (y0, y1, x0, x1) in CROPS.items():
    p = 6
    sub = rgb[y0 - p:y1 + p + 1, x0 - p:x1 + p + 1]
    lum = sub.mean(axis=2)
    ink = sub[lum <= np.percentile(lum[lum < 200], 25)].mean(axis=0)  # cor da tinta
    alpha = np.clip((255 - lum) / (255 - ink.mean()), 0, 1)
    alpha[alpha < 0.04] = 0
    h, w = alpha.shape
    A = Image.fromarray((alpha * 255).astype(np.uint8)).resize((w * 3, h * 3), Image.LANCZOS)
    for suffix, col in (('', tuple(int(c) for c in ink)), ('-branco', (255, 255, 255))):
        im = Image.new('RGBA', A.size, col + (0,)); im.putalpha(A)
        im.save(out / f'{name}{suffix}.png', optimize=True)
    print(name, 'cor', '#%02x%02x%02x' % tuple(int(c) for c in ink), A.size)
