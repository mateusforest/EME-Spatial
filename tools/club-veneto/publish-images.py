# Converte as imagens enviadas pela incorporadora (WhatsApp, pasta "Residencial Club Vêneto") em WebP
# para public/assets/club-veneto/, cada uma em tamanho cheio e miniatura, e monta a imagem de compartilhamento.
#   python tools/club-veneto/publish-images.py "C:/Users/mateu/Downloads/Residencial Club Vêneto"
import sys
from pathlib import Path
from PIL import Image, ImageOps

src = Path(sys.argv[1])
out = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'club-veneto'
out.mkdir(parents=True, exist_ok=True)
W = 'WhatsApp Image 2026-12-03 at '
IMAGES = {
    # perspectivas externas (Zares Arquitetura e Urbanismo)
    'esquina': '12.00.24 (1)', 'frente': '12.00.29 (2)', 'entrada': '12.00.27 (1)', 'entre-torres': '12.00.18 (1)',
    'lazer-aereo': '12.00.15', 'piscina': '12.00.10', 'piscina-salao': '12.00.22 (1)', 'deck': '12.00.18',
    'garagem': '12.00.22 (2)', 'torres-aereo': '12.00.32 (1)', 'rua': '12.00.09', 'torres-rua': '12.00.28 (1)',
    'salao-esquina': '12.00.27', 'torre-lateral': '12.00.19',
    # apartamento decorado
    'cozinha': '12.00.46 (2)', 'sala-tv': '12.00.47', 'sala-integrada': '12.00.49 (1)', 'estar': '12.00.48 (1)',
    'dormitorio-casal': '12.00.45 (1)', 'dormitorio-galeria': '12.00.46', 'dormitorio-infantil': '12.00.45',
    'banheiro': '12.00.44 (1)', 'banheiro-suite': '12.00.42 (1)', 'lavanderia': '12.00.47 (1)', 'bar': '12.00.49',
    # plantas
    'pavimento-decorado': '12.00.33 (1)', 'planta-iii': '12.00.36 (1)', 'planta-i': '12.00.36', 'planta-iv': '12.00.37',
    'apartamento-decorado': '12.00.42',
}
for name, stamp in IMAGES.items():
    im = Image.open(src / f'{W}{stamp}.jpeg').convert('RGB')
    full = im.copy(); full.thumbnail((1600, 1600), Image.LANCZOS)
    full.save(out / f'{name}.webp', 'WEBP', quality=84, method=6)
    mini = im.copy(); mini.thumbnail((640, 640), Image.LANCZOS)
    mini.save(out / f'{name}-mini.webp', 'WEBP', quality=78, method=6)
    print(name, full.size)

# capa: perspectiva tratada enviada depois (tools/club-veneto/source/capa-original.webp), também usada no compartilhamento
capa = Image.open(Path(__file__).parent / 'source' / 'capa-original.webp').convert('RGB')
c = capa.copy(); c.thumbnail((2400, 2400), Image.LANCZOS); c.save(out / 'capa.webp', 'WEBP', quality=86, method=6)
c = capa.copy(); c.thumbnail((900, 900), Image.LANCZOS); c.save(out / 'capa-mini.webp', 'WEBP', quality=80, method=6)
share = ImageOps.fit(capa, (1200, 630), Image.LANCZOS, centering=(0.5, 0.45))
share.save(out / 'compartilhar.jpg', 'JPEG', quality=86, optimize=True, progressive=True)
print('ok', out)
