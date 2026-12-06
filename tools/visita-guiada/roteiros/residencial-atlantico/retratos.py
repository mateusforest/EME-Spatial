"""Silhuetas ilustrativas 256x256 (cabeca e ombros, fundo liso, sem texto, sem pessoa real).
Uso: python -I retratos.py <pasta-de-saida>   (gera sofia, ana e rafael .webp)"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

S, K = 256, 4  # tamanho final e fator de supersampling

# nome: (pasta, fundo, corpo, cabeca, cabelo, estilo do cabelo)
RETRATOS = {
    "sofia": ("corretora", (214, 224, 232), (88, 108, 128), (150, 168, 186), (88, 108, 128), "longo"),
    "ana": ("corretores", (226, 218, 206), (126, 104, 90), (172, 146, 128), (110, 88, 76), "longo"),
    "rafael": ("corretores", (206, 218, 212), (84, 108, 100), (140, 164, 154), (84, 108, 100), "curto"),
}

def desenhar(fundo, corpo, cabeca, cabelo, estilo):
    im = Image.new("RGB", (S * K, S * K), fundo)
    d = ImageDraw.Draw(im)
    u = lambda v: int(v * K)
    if estilo == "longo":  # cabelo atras da cabeca e dos ombros
        d.rounded_rectangle([u(78), u(52), u(178), u(176)], radius=u(48), fill=cabelo)
    d.ellipse([u(28), u(176), u(228), u(380)], fill=corpo)      # ombros
    d.rounded_rectangle([u(110), u(140), u(146), u(190)], radius=u(10), fill=cabeca)  # pescoco
    d.ellipse([u(88), u(56), u(168), u(158)], fill=cabeca)      # rosto
    if estilo == "curto":
        d.pieslice([u(84), u(50), u(172), u(124)], 180, 360, fill=cabelo)
    else:
        d.pieslice([u(84), u(50), u(172), u(130)], 185, 355, fill=cabelo)
    return im.resize((S, S), Image.LANCZOS)

if __name__ == "__main__":
    saida = Path(sys.argv[1])
    for nome, (pasta, *cores, estilo) in RETRATOS.items():
        alvo = saida / pasta
        alvo.mkdir(parents=True, exist_ok=True)
        desenhar(*cores, estilo).save(alvo / f"{nome}.webp", quality=86)
