"""Tira o ruído dos atlas assados (assado/atlas-<faixa>.png -> atlas-<faixa>-limpo.png) e converte o panorama
(assado/vista.png) para WebP no diretório público. Fica fora do Blender porque usa OpenCV.

O ruído do Cycles é de alta frequência; o NL-means apaga o grão sem borrar as bordas das ilhas da UV, que têm margem
de 6 px estendida pelo próprio bake.
Uso: python limpar-assado.py [forca=6] [forca_dia=12]"""
import os, sys, glob
import cv2
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(AQUI, 'assado')
PUBLICO = os.path.abspath(os.path.join(AQUI, '..', '..', '..', '..', 'public', 'assets', 'residencial-atlantico', '3d', 'apartamento'))
ARGS = dict(a.split('=', 1) for a in sys.argv[1:] if '=' in a)
FORCA = float(ARGS.get('forca', 6))
# de dia as luminárias ficam quase apagadas e o céu ilumina por rebatimento: menos luz direta, mais grão
FORCA_DIA = float(ARGS.get('forca_dia', 12))

for f in sorted(glob.glob(os.path.join(SAIDA, 'atlas-?.png')) + glob.glob(os.path.join(SAIDA, 'atlas-?-noite.png'))):
    im = cv2.imread(f, cv2.IMREAD_COLOR)
    h = FORCA if f.endswith('-noite.png') else FORCA_DIA
    limpo = cv2.fastNlMeansDenoisingColored(im, None, h, h, 7, 21)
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
