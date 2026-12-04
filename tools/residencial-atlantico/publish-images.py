# Converte as imagens do site da Sonego (sngempreendimentos.com.br, baixadas em tools/residencial-atlantico/source)
# em WebP para public/assets/residencial-atlantico/, em tamanho cheio e miniatura, e monta a imagem de compartilhamento.
#   python tools/residencial-atlantico/publish-images.py
from pathlib import Path
from PIL import Image, ImageOps

src = Path(__file__).resolve().parent / 'source'
out = Path(__file__).resolve().parents[2] / 'public' / 'assets' / 'residencial-atlantico'
out.mkdir(parents=True, exist_ok=True)
# nome publicado: arquivo original (os nomes do site não batem com o conteúdo)
IMAGES = {
    'estar-mar': 'fachada-entardecer.jpg',  # living ao entardecer, homem na poltrona olhando o mar
    'torre': 'fachada-dia.jpg',             # torre ao pôr do sol, com coqueiros
    'torre-base': 'fachada2.jpg',           # torre e acesso com o letreiro
    'acesso': 'piscina2.jpg',               # embasamento, letreiro e deck
    'hall': 'hall.jpg', 'lobby': 'lobby.jpg', 'academia': 'academia.jpg', 'piscina': 'piscina.jpg',
    'cozinha': 'living4.jpg', 'jantar': 'living2.jpg', 'living': 'living1.jpg', 'sacada': 'sacada.jpg',
    'aerea': 'localizacao-aerea.jpg',
    'planta-01': '02.png', 'planta-02': '03.png', 'implantacao': '01.png',
}
for name, f in IMAGES.items():
    im = Image.open(src / f).convert('RGB')
    full = im.copy(); full.thumbnail((1800, 1800), Image.LANCZOS)
    full.save(out / f'{name}.webp', 'WEBP', quality=84, method=6)
    mini = im.copy(); mini.thumbnail((720, 720), Image.LANCZOS)
    mini.save(out / f'{name}-mini.webp', 'WEBP', quality=78, method=6)
    print(name, full.size)
share = ImageOps.fit(Image.open(src / 'fachada-dia.jpg').convert('RGB'), (1200, 630), Image.LANCZOS, centering=(0.5, 0.3))
share.save(out / 'compartilhar.jpg', 'JPEG', quality=86, optimize=True, progressive=True)
logo = Image.open(src / 'logo-sng.png'); logo.save(out / 'sonego.png', optimize=True)
print('ok', out, logo.size, logo.mode)
