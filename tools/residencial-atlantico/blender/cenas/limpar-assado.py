"""Tira o ruído dos atlas assados (assado/atlas-<faixa>.png -> atlas-<faixa>-limpo.png) e converte o panorama
(assado/vista.png) para WebP no diretório público. Fica fora do Blender porque usa OpenCV.

O ruído do Cycles é de alta frequência; o NL-means apaga o grão sem borrar as bordas das ilhas da UV, que têm margem
de 6 px estendida pelo próprio bake.
Uso: python limpar-assado.py [forca=6] [forca_dia=12]"""
import os, sys, glob
import cv2
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(AQUI, 'assado')
PUBLICO = os.path.abspath(os.path.join(AQUI, '..', '..', '..', '..', 'public', 'assets', 'residencial-atlantico', '3d', 'apartamento'))
ARGS = dict(a.split('=', 1) for a in sys.argv[1:] if '=' in a)
FORCA = float(ARGS.get('forca', 6))
# de dia as luminárias ficam quase apagadas e o céu ilumina por rebatimento: menos luz direta, mais grão
FORCA_DIA = float(ARGS.get('forca_dia', 12))



def ilhas(cru):
    """Máscara das ilhas da UV: texel assado não preto, com os buracos de 1-2 px fechados (o grão preto dentro da
    ilha não é fundo). As ilhas ficam a 12 px umas das outras, então o fechamento 5x5 não as junta."""
    return cv2.morphologyEx((cru.sum(axis=2) > 0).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) > 0


def alisar_grao(im, ilha, limiar=10.0, sigma=3.0):
    """O NL-means não tira o grão grosso das faces encostadas em outra peça (lateral do painel de madeira, parede
    atrás do quadro, pilar da sacada): lá o Cycles deixa texel preto e texel aceso lado a lado. Mede o grão pelo
    resto da mediana 3x3 (que ignora as bordas de desenho) e, onde ele passa do limiar, troca o texel por um
    desfoque feito só dentro da ilha. Depois tira os pontos soltos que ainda sobram (claro no escuro e o inverso)."""
    f = im.astype(np.float32); m = ilha.astype(np.float32)
    L = f.mean(axis=2)
    resto = L - cv2.medianBlur(L.clip(0, 255).astype(np.uint8), 3).astype(np.float32)
    grao = np.sqrt(cv2.GaussianBlur(resto * resto, (0, 0), 4) / np.maximum(cv2.GaussianBlur(m, (0, 0), 4), 1e-3))
    liso = cv2.GaussianBlur(f * m[..., None], (0, 0), sigma) / np.maximum(cv2.GaussianBlur(m, (0, 0), sigma), 1e-3)[..., None]
    w = (np.clip((grao - limiar) / limiar, 0, 1) * m)[..., None]
    f = f * (1 - w) + liso * w
    med = cv2.medianBlur(f.clip(0, 255).astype(np.uint8), 3).astype(np.float32)
    solto = (np.abs(f.mean(axis=2) - med.mean(axis=2)) > 30) & ilha
    f[solto] = med[solto]
    return f.clip(0, 255).astype(np.uint8)


def preencher_fundo(limpo, ilha):
    """Pinta o fundo vazio do atlas com a cor da ilha mais próxima, para o filtro de textura e os mipmaps não
    puxarem preto para dentro das ilhas finas (2-3 px) das laterais."""
    _, (iy, ix) = distance_transform_edt(~ilha, return_indices=True)
    return limpo[iy, ix]


for f in sorted(glob.glob(os.path.join(SAIDA, 'atlas-?.png')) + glob.glob(os.path.join(SAIDA, 'atlas-?-noite.png'))):
    im = cv2.imread(f, cv2.IMREAD_COLOR)
    h = FORCA if f.endswith('-noite.png') else FORCA_DIA
    ilha = ilhas(im)
    limpo = preencher_fundo(cv2.fastNlMeansDenoisingColored(alisar_grao(im, ilha), None, h, h, 7, 21), ilha)
    cv2.imwrite(f.replace('.png', '-limpo.png'), limpo)
    print('limpo', os.path.basename(f), im.shape[1], 'px')
    # os atlas da noite não vão no GLB: o palco só baixa quando o visitante leva o sol para baixo do horizonte
    if f.endswith('-noite.png'):
        os.makedirs(PUBLICO, exist_ok=True)
        destino = os.path.join(PUBLICO, os.path.basename(f).replace('.png', '.webp'))
        Image.fromarray(cv2.cvtColor(limpo, cv2.COLOR_BGR2RGB)).save(destino, 'WEBP', quality=80, method=6)
        print('noite', os.path.basename(destino), os.path.getsize(destino) // 1024, 'KB')

vista = os.path.join(SAIDA, 'vista.png')
if os.path.exists(vista):
    os.makedirs(PUBLICO, exist_ok=True)
    destino = os.path.join(PUBLICO, 'vista.webp')
    Image.open(vista).convert('RGB').save(destino, 'WEBP', quality=80, method=6)
    print('vista', os.path.getsize(destino) // 1024, 'KB')
