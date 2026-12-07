"""Paredes limpas do Final 01 para o Blender, a partir das paredes rasterizadas de planta3d/final01.json.

Gera apartamento-paredes.json com polígonos em metros, no referencial local (x para a direita, z para baixo):
- paredes: piso ao teto;
- vergas: o trecho de cima dos vãos internos (portas), achado por fechamento direcional menos as paredes;
- vidros: segmentos ao longo das linhas de fachada onde não há parede (janelas e panos de vidro).

Uso: python paredes.py   (grava apartamento-paredes.json e paredes-previa.png ao lado)"""
import json, os
import numpy as np
import cv2

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..', '..', '..'))
PX = 46.2
EIXO = 758 - 370          # x do eixo do prédio na planta recortada (px)

# linhas de fachada do Final 01, medidas na planta recortada (px); vidro onde não há parede ao longo delas
FACHADAS = {
    'oeste': [(32, 150), (36, 250), (40, 330), (42, 390), (40, 450), (32, 510), (31, 540), (57, 562), (57, 785), (32, 800), (31, 880), (30, 1032)],
    'frente': [(213, 42), (352, 40)],
    'sacada': [(40, 147), (168, 147)],
    'fundos': [(28, 1032), (245, 1032), (318, 1027), (385, 1027)],
}
# núcleo (escadas e elevadores) fica fora do apartamento: some, e a parede dele do lado do apartamento é fechada
NUCLEO = (296, 365, EIXO + 1, 842)        # x0, y0, x1, y1
PAREDE_NUCLEO = (290, 365, 300, 842)
# áreas sem parede que a extração pegou (cadeiras da mesa da sacada)
LIMPAR = [(40, 60, 115, 150)]


def vergas_mascara(paredes, k=55, fina=18):
    """Vãos entre pontas de parede alinhadas, até k px, que formam tiras finas (até ~fina px de espessura)."""
    p = paredes.astype(np.uint8)
    h = cv2.morphologyEx(p, cv2.MORPH_CLOSE, np.ones((1, k), np.uint8))
    v = cv2.morphologyEx(p, cv2.MORPH_CLOSE, np.ones((k, 1), np.uint8))
    regiao = ((h | v) > 0) & ~paredes
    grossa = cv2.morphologyEx(regiao.astype(np.uint8), cv2.MORPH_OPEN, np.ones((fina, fina), np.uint8)) > 0
    return regiao & ~grossa


def sem_miudos(mascara, area_min):
    """Tira componentes menores que area_min px (pedaços de móvel lidos como parede)."""
    n, lab, st, _ = cv2.connectedComponentsWithStats(mascara.astype(np.uint8), connectivity=8)
    manter = np.zeros(n, bool); manter[1:] = st[1:, cv2.CC_STAT_AREA] >= area_min
    return manter[lab]


def so_vergas_de_verdade(mascara, espessura=4, comprimento=25):
    """Mantém só peças com cara de verga: pelo menos `espessura` px de grossura e `comprimento` px de vão."""
    n, lab, st, _ = cv2.connectedComponentsWithStats(mascara.astype(np.uint8), connectivity=8)
    out = np.zeros_like(mascara, bool)
    for i in range(1, n):
        pts = np.column_stack(np.nonzero(lab == i))[:, ::-1].astype(np.float32)
        (_, _), (w, h), _ = cv2.minAreaRect(pts)
        if min(w, h) + 1 >= espessura and max(w, h) + 1 >= comprimento: out |= lab == i
    return out


def poligonos(mascara, area_min=40, tol=1.5):
    """Contornos externos da máscara, simplificados, como listas de (x, y) em px."""
    cs, _ = cv2.findContours(mascara.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    out = []
    for c in cs:
        if cv2.contourArea(c) < area_min: continue
        a = cv2.approxPolyDP(c, tol, True).reshape(-1, 2)
        if len(a) >= 3: out.append([(float(x), float(y)) for x, y in a])
    return out


def poligonos_com_furos(mascara, area_min=30, tol=1.5):
    """Contornos com furos (os cômodos dentro do anel de paredes): lista de [contorno, furo, furo...] em px."""
    cs, hier = cv2.findContours(mascara.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hier is None: return []
    simp = lambda c: [(float(x), float(y)) for x, y in cv2.approxPolyDP(c, tol, True).reshape(-1, 2)]
    out = []
    for i, c in enumerate(cs):
        if hier[0][i][3] != -1 or cv2.contourArea(c) < area_min: continue   # só os de fora; os furos vêm por eles
        aneis = [simp(c)]
        j = hier[0][i][2]
        while j != -1:
            if cv2.contourArea(cs[j]) >= area_min and len(simp(cs[j])) >= 3: aneis.append(simp(cs[j]))
            j = hier[0][j][0]
        if len(aneis[0]) >= 3: out.append(aneis)
    return out


def vaos_ao_longo(paredes, linha, tol=6, minimo=10):
    """Trechos da polilinha (px) sem parede a até tol px dela, com pelo menos minimo px. Lista de ((x0,y0),(x1,y1))."""
    H, W = paredes.shape
    perto = cv2.dilate(paredes.astype(np.uint8), np.ones((2 * tol + 1, 2 * tol + 1), np.uint8)) > 0
    amostras = []
    for (ax, ay), (bx, by) in zip(linha, linha[1:]):
        n = max(2, int(np.hypot(bx - ax, by - ay)))
        for i in range(n):
            t = i / n
            amostras.append((ax + (bx - ax) * t, ay + (by - ay) * t))
    amostras.append(linha[-1])
    livre = [not perto[min(H - 1, max(0, int(round(y)))), min(W - 1, max(0, int(round(x))))] for x, y in amostras]
    vaos, ini = [], None
    for i, l in enumerate(livre + [False]):
        if l and ini is None: ini = i
        if not l and ini is not None:
            # a dilatação encolheu o vão em tol px de cada lado (as amostras têm ~1 px): devolve
            a, b = amostras[max(0, ini - tol)], amostras[min(len(amostras) - 1, i - 1 + tol)]
            if np.hypot(b[0] - a[0], b[1] - a[1]) >= minimo:
                vaos.append(((round(a[0], 1), round(a[1], 1)), (round(b[0], 1), round(b[1], 1))))
            ini = None
    return vaos


def mascara_final01():
    d = json.load(open(os.path.join(RAIZ, 'public/assets/residencial-atlantico/planta3d/final01.json')))
    m = np.zeros((d['altura'], d['largura']), bool)
    for x, y, w, h in d['paredes']: m[y:y + h, x:x + w] = True
    m[:, EIXO + 1:] = False
    x0, y0, x1, y1 = NUCLEO; m[y0:y1, x0:x1] = False
    x0, y0, x1, y1 = PAREDE_NUCLEO; m[y0:y1, x0:x1] = True
    for x0, y0, x1, y1 in LIMPAR: m[y0:y1, x0:x1] = False
    return sem_miudos(m, 150)


def main():
    m = mascara_final01()
    ver = so_vergas_de_verdade(vergas_mascara(m))
    metros = lambda pts: [[round(x / PX, 4), round(y / PX, 4)] for x, y in pts]
    vidros = {k: [[list(a), list(b)] for a, b in vaos_ao_longo(m, linha, tol=7, minimo=14)] for k, linha in FACHADAS.items()}
    # guarda-corpo: bordas da laje longe de parede e de vidro, fora do eixo (as sacadas)
    dados = json.load(open(os.path.join(AQUI, 'apartamento-dados.json')))
    laje_px = [(x * PX, z * PX) for x, z in dados['laje']]
    ocupado = m.copy().astype(np.uint8)
    for k in vidros:
        for (ax, ay), (bx, by) in vidros[k]: cv2.line(ocupado, (int(ax), int(ay)), (int(bx), int(by)), 1, 3)
    guardas = []
    for a, b in zip(laje_px, laje_px[1:] + laje_px[:1]):
        if a[0] > EIXO - 3 and b[0] > EIXO - 3: continue
        guardas += vaos_ao_longo(ocupado > 0, [a, b], tol=22, minimo=20)
    out = {
        'guardas': [metros(s) for s in guardas],
        'paredes': [[metros(a) for a in aneis] for aneis in poligonos_com_furos(m, area_min=30)],
        'vergas': [metros(p) for p in poligonos(ver, area_min=40)],
        'vidros': [metros(s) for k in vidros for s in vidros[k]],
    }
    json.dump(out, open(os.path.join(AQUI, 'apartamento-paredes.json'), 'w'), indent=1)
    print(len(out['paredes']), 'paredes', len(out['vergas']), 'vergas', len(out['vidros']), 'vidros', len(out['guardas']), 'guardas')

    # prévia: paredes, vergas (laranja), vidros (azul) e laje (verde) sobre a planta
    from PIL import Image, ImageDraw
    im = Image.open(os.path.join(RAIZ, 'public/assets/residencial-atlantico/planta-01.webp')).convert('RGB').crop((370, 290, 370 + m.shape[1], 290 + m.shape[0]))
    a = np.asarray(im).copy()
    a[m] = (a[m] * 0.25 + np.array([230, 20, 20]) * 0.75).astype(np.uint8)
    a[ver] = (255, 140, 0)
    im = Image.fromarray(a).resize((m.shape[1] * 2, m.shape[0] * 2))
    d = ImageDraw.Draw(im)
    for (ax, ay), (bx, by) in [s for k in vidros for s in vidros[k]]:
        d.line([(ax * 2, ay * 2), (bx * 2, by * 2)], fill=(0, 90, 255), width=6)
    for (ax, ay), (bx, by) in guardas:
        d.line([(ax * 2, ay * 2), (bx * 2, by * 2)], fill=(0, 200, 200), width=6)
    laje = [(x * PX * 2, z * PX * 2) for x, z in dados['laje']]
    d.line(laje + [laje[0]], fill=(0, 170, 60), width=3)
    for p in dados['pontos']:
        cx, cy = p['x'] * PX * 2, p['z'] * PX * 2
        d.ellipse([cx - 10, cy - 10, cx + 10, cy + 10], outline=(200, 0, 120), width=4)
    im.save(os.path.join(AQUI, 'paredes-previa.png'))


if __name__ == '__main__':
    main()
