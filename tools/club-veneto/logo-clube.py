# Extrai o logo do Club Vêneto (letras brancas) de cima da foto da obra enviada
# (source/logo-clube-sobre-foto.png) e gera PNGs transparentes em branco e em grafite. Só a folha e a
# assinatura; a palavra RESIDENCIAL é escrita em texto na página, porque na foto ela fica falhada.
#   python tools/club-veneto/logo-clube.py
from pathlib import Path
from PIL import Image
import numpy as np
from scipy import ndimage

here = Path(__file__).parent
out = here.parents[1] / 'public' / 'assets' / 'club-veneto'
a = np.array(Image.open(here / 'source' / 'logo-clube-sobre-foto.png').convert('RGB')).astype(float)
lum, sat = a.mean(2), a.max(2) - a.min(2)
def alpha_for(size):
    bg = ndimage.median_filter(lum, size=size)           # fundo da foto sem os traços
    al = np.clip((lum - bg) / np.maximum(255 - bg, 30), 0, 1)
    al[sat > 45] = 0
    return al
fine, coarse = alpha_for(11), alpha_for(27)               # letras finas; folha cheia
box = np.zeros_like(lum); box[48:206, 28:475] = 1
def keep(al, hi, lo, min_size, it):
    al = al * box
    lab, n = ndimage.label(al > hi, structure=np.ones((3, 3)))
    sizes = ndimage.sum(al > hi, lab, range(1, n + 1))
    seed = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= min_size])
    return np.where(ndimage.binary_dilation(seed, iterations=it) & (al > lo), al, 0)
letters = keep(fine, 0.7, 0.15, 6, 3)
leaf = keep(coarse, 0.8, 0.2, 10, 2); leafbox = np.zeros_like(lum); leafbox[48:92, 222:278] = 1
letters[:90, :] = 0; letters[181:, :] = 0                 # só a assinatura: o RESIDENCIAL vai em texto na página
alpha = np.maximum(letters, leaf * leafbox)
lab, n = ndimage.label(alpha > 0.1, structure=np.ones((3, 3)))   # tira respingos da foto
sizes = ndimage.sum(alpha > 0.1, lab, range(1, n + 1))
alpha = np.where(np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= 16]), alpha, 0)
ys, xs = np.nonzero(alpha > 0.05)
alpha = alpha[ys.min() - 3:ys.max() + 4, xs.min() - 3:xs.max() + 4]
h, w = alpha.shape
A = Image.fromarray((alpha * 255).astype(np.uint8)).resize((w * 3, h * 3), Image.LANCZOS)
for suffix, col in (('-branco', (255, 255, 255)), ('', (29, 35, 44))):
    im = Image.new('RGBA', A.size, col + (0,)); im.putalpha(A); im.save(out / f'logo-club-veneto{suffix}.png', optimize=True)
print('ok', A.size)
