# Extrai as paredes da planta humanizada (pixels escuros e sem cor) e grava retângulos para a planta em 3D.
# Uso: python extrair.py <planta.webp> <x0,y0,x1,y1 da planta> <saida-base>
import sys, json, numpy as np, cv2
from PIL import Image
src, caixa, saida = sys.argv[1], [int(v) for v in sys.argv[2].split(',')], sys.argv[3]
x0, y0, x1, y1 = caixa
im = Image.open(src).convert('RGB').crop((x0, y0, x1, y1))
a = np.asarray(im).astype(int)
m = ((a.mean(2) < 70) & ((a.max(2) - a.min(2)) < 40)).astype(np.uint8)
n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
keep = np.zeros_like(m)
for i in range(1, n):
    w, h, area = st[i, 2], st[i, 3], st[i, 4]
    if area >= 120 and max(w, h) >= 18: keep[lab == i] = 1
C = 3  # célula em px
H, W = keep.shape
g = keep[:H // C * C, :W // C * C].reshape(H // C, C, W // C, C).mean((1, 3)) > 0.4
rects, abertos = [], {}
for y in range(g.shape[0]):
    runs, x = [], 0
    while x < g.shape[1]:
        if g[y, x]:
            s = x
            while x < g.shape[1] and g[y, x]: x += 1
            runs.append((s, x))
        else: x += 1
    novos = {}
    for r in runs:
        if r in abertos: novos[r] = abertos.pop(r)
        else: novos[r] = y
    for (s, e), y_ini in abertos.items(): rects.append([s * C, y_ini * C, (e - s) * C, (y - y_ini) * C])
    abertos = novos
for (s, e), y_ini in abertos.items(): rects.append([s * C, y_ini * C, (e - s) * C, (g.shape[0] - y_ini) * C])
im.save(saida + '-piso.webp', quality=88)
json.dump({'largura': W, 'altura': H, 'paredes': rects}, open(saida + '.json', 'w'))
print(len(rects), 'retângulos', W, 'x', H)
