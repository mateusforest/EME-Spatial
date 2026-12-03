# Lê a planta baixa do pavimento tipo (PDF da TBR Construções, prancha 09, escala 1:100) e gera
# tools/club-veneto/src/plan-data.js com as paredes, as janelas e os ambientes em metros.
#   python tools/club-veneto/extract-plan.py "C:/.../9 PLANTA BAIXA PAV 3,4,5 BL A.pdf"
# Eixos: x para a direita (21,50 m), y para baixo (18,90 m), origem no canto superior esquerdo da torre.
import sys, json, re
from pathlib import Path
import numpy as np
import pymupdf as fitz
from PIL import Image, ImageDraw
from scipy import ndimage

pdf = sys.argv[1]
out = Path(__file__).parent / 'src' / 'plan-data.js'
page = fitz.open(pdf)[0]
PT_M = 72 / 25.4 * 10  # pontos por metro na escala 1:100
R = 40                 # resolução da rasterização (px por metro)

# 1. paredes: os triângulos pretos da hachura, só na área do desenho (fora do carimbo)
tri = [d for d in page.get_drawings() if d['type'] == 'f' and len(d['items']) == 3 and d['rect'].y1 < 760 and d['rect'].x0 > 100]
X0 = min(d['rect'].x0 for d in tri); Y0 = min(d['rect'].y0 for d in tri)
X1 = max(d['rect'].x1 for d in tri); Y1 = max(d['rect'].y1 for d in tri)
W = int((X1 - X0) / PT_M * R) + 2; H = int((Y1 - Y0) / PT_M * R) + 2
img = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(img)
for d in tri:
    dr.polygon([((it[1].x - X0) / PT_M * R, (it[1].y - Y0) / PT_M * R) for it in d['items']], fill=255, outline=255)
a = np.array(img) > 127
lab, n = ndimage.label(a)
sizes = ndimage.sum(a, lab, range(1, n + 1))
w = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > 60])  # descarta marcas de cota
ys, xs = np.nonzero(w)
OX, OY = xs.min() / R, ys.min() / R  # deslocamento até a face externa da torre
w = ndimage.binary_dilation(w[ys.min():ys.max() + 1, xs.min():xs.max() + 1], iterations=1)

def rects(m, res):
    g = m.copy(); res_ = []; hh, ww = g.shape
    for y in range(hh):
        x = 0
        while x < ww:
            if g[y, x]:
                x1 = x
                while x1 < ww and g[y, x1]: x1 += 1
                y1 = y + 1
                while y1 < hh and g[y1, x:x1].all(): y1 += 1
                g[y:y1, x:x1] = False
                res_.append([round(x / res, 2), round(y / res, 2), round(x1 / res, 2), round(y1 / res, 2)])
                x = x1
            else:
                x += 1
    return res_

walls = rects(w, R)

def to_m(bb):
    return ((bb[0] + bb[2]) / 2 - X0) / PT_M - OX, ((bb[1] + bb[3]) / 2 - Y0) / PT_M - OY

# 2. ambientes e áreas
words = []
for b in page.get_text('words'):
    x, y = to_m(b[:4])
    if -0.5 < x < 22 and -0.5 < y < 19.5: words.append((x, y, b[4]))
NAMES = [('SALA', 'Sala e cozinha'), ('DORMIT', 'Dormitório'), ('WC', 'Banheiro'), ('CIRC', 'Circulação'), ('HALL', 'Hall'), ('ELEVADOR', 'Elevador'), ('ESCADA', 'Escada')]
areas = [t for t in words if t[2].startswith('A=')]
rooms = []
for x, y, t in words:
    nm = next((v for k, v in NAMES if t.startswith(k)), None)
    if not nm: continue
    ax, ay, at = min(areas, key=lambda q: (q[0] - x) ** 2 + (q[1] - y) ** 2)
    area = re.sub(r'[^0-9,]', '', at) if (ax - x) ** 2 + (ay - y) ** 2 < 1.44 else ''
    rooms.append([round(x, 2), round(y, 2), nm, area])

# 3. janelas: rótulo "largura x altura / peitoril" junto da fachada
windows = []
for b in page.get_text('dict')['blocks']:
    for l in b.get('lines', []):
        t = ''.join(s['text'] for s in l['spans'])
        m = re.match(r'\s*(\d,\d\d)x(\d,\d\d)/\s*(\d,\d\d)', t)
        if not m: continue
        x, y = to_m(l['bbox'])
        if not (-1 < x < 23 and -1 < y < 20): continue
        f = lambda s: float(s.replace(',', '.'))
        windows.append([round(x, 2), round(y, 2), 'h' if l['dir'][0] > 0.5 else 'v', f(m[1]), f(m[2]), f(m[3])])

data = dict(width=round(w.shape[1] / R, 2), depth=round(w.shape[0] / R, 2), walls=walls, rooms=rooms, windows=windows)
out.write_text('// Gerado por extract-plan.py a partir da planta do pavimento tipo (3º, 4º e 5º pavimentos, Bloco A). Não editar à mão.\n'
               f'export const PLAN = {json.dumps(data, ensure_ascii=False, separators=(",", ":"))};\n', encoding='utf-8')
print('ok', out, 'paredes', len(walls), 'ambientes', len(rooms), 'janelas', len(windows), 'medidas', data['width'], data['depth'])
