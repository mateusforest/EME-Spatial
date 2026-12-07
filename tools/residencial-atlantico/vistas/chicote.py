# Passagens entre vistas feitas só com imagem real: a câmera sai da vista A, gira rápido ("chicote")
# e chega na vista B. Nada é inventado no meio: o giro é um borrão horizontal entre as duas tomadas.
# Grava as tomadas em ../voo; o montar-vistas.sh faz a ida, a volta e o recorte de celular.
# Uso: FF=<ffmpeg com libx264> python chicote.py [nome ...]   (sem nome, faz todas)
import os, subprocess, sys
import cv2
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
VOO = os.path.join(AQUI, '..', 'voo')
LTX = os.path.join(AQUI, '..', 'reel', 'pod', 'saidas')
FF = os.environ.get('FF', 'ffmpeg')
W, H = 1920, 1080


def ajusta(f):
    """Cobre 1920x1080 sem deformar (o LTX sai em 1920x1088)."""
    h, w = f.shape[:2]
    k = max(W / w, H / h)
    if k != 1:
        f = cv2.resize(f, (round(w * k), round(h * k)), interpolation=cv2.INTER_LANCZOS4)
    h, w = f.shape[:2]
    y, x = (h - H) // 2, (w - W) // 2
    return f[y:y + H, x:x + W]


def ler(caminho, ini=0, fim=None, passo=1):
    cap = cv2.VideoCapture(caminho)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    if ini < 0:
        ini += total
    fim = total if fim is None else (fim + total if fim < 0 else fim)
    cap.set(cv2.CAP_PROP_POS_FRAMES, ini)
    quadros = []
    for _ in range(ini, fim):
        ok, f = cap.read()
        if not ok:
            break
        quadros.append(ajusta(f))
    return quadros[::passo]


def desliza(f, dx, borrao):
    m = np.float32([[1, 0, dx], [0, 1, 0]])
    g = cv2.warpAffine(f, m, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    return cv2.blur(g, (max(1, int(borrao)) | 1, 1)) if borrao > 1 else g


def aproxima(f, k):
    if k <= 1.001:
        return f
    g = cv2.resize(f, None, fx=k, fy=k, interpolation=cv2.INTER_LANCZOS4)
    y, x = (g.shape[0] - H) // 2, (g.shape[1] - W) // 2
    return g[y:y + H, x:x + W]


def chicote(a, b, n=10, sentido=1, curso=0.7, borrao=520, arranque=16, zoom=0.14):
    """Junta as tomadas a e b: os n/2 últimos quadros de a e os n/2 primeiros de b viram o giro.
    Nos quadros de arranque a imagem avança (zoom) acelerando até o giro, e freia do mesmo jeito na chegada."""
    m = min(arranque, len(a), len(b))
    a = a[:-m] + [aproxima(f, 1 + zoom * ((i + 1) / m) ** 2) for i, f in enumerate(a[-m:])]
    b = [aproxima(f, 1 + zoom * (1 - i / m) ** 2) for i, f in enumerate(b[:m])] + b[m:]
    h = n // 2
    saida = a[:-h]
    for j in range(n):
        t = (j + 0.5) / n
        vel = np.sin(np.pi * t)                 # mais rápido no meio
        pos = (1 - np.cos(np.pi * t)) / 2       # 0 -> 1
        fa = desliza(a[len(a) - h + min(j, h - 1)], -sentido * pos * W * curso, vel * borrao)
        fb = desliza(b[max(j - h, 0)], sentido * (1 - pos) * W * curso, vel * borrao)
        peso = float(np.clip((t - 0.4) / 0.2, 0, 1))   # troca no auge do borrão
        saida.append(cv2.addWeighted(fa, 1 - peso, fb, peso, 0))
    return saida + b[h:]


def grava(quadros, nome):
    destino = os.path.join(VOO, nome)
    p = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', '24', '-i', '-',
                          '-an', '-c:v', 'libx264', '-crf', '12', '-preset', 'slow', '-pix_fmt', 'yuv420p', destino], stdin=subprocess.PIPE)
    for f in quadros:
        p.stdin.write(np.ascontiguousarray(f).tobytes())
    p.stdin.close()
    p.wait()
    print(nome, len(quadros), 'quadros')


def interior(clipe, ate):
    """Tomada LTX de um render parado: começa exatamente na foto e empurra a câmera devagar. Em dobro."""
    return ler(os.path.join(LTX, clipe), 0, ate, 2)


def fachada():
    """Aproximação da fachada ao terraço (LTX início+fim). O LTX amplia a foto 0,7 % e escurece um pouco:
    o encaixe abaixo devolve o quadro ao lugar e os 8 primeiros quadros saem da foto exata da vista."""
    foto = cv2.imread(os.path.join(AQUI, '..', '..', '..', 'public', 'assets', 'residencial-atlantico', 'vistas', 'fachada.webp'))
    encaixe = np.float32([[0.9931, 0, 6.83], [0, 0.9927, -0.63]])
    q = [cv2.warpAffine(f, encaixe, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
         for f in ler(os.path.join(LTX, 'v-fachada-terraco.mp4'), 0, 68)]
    q = [cv2.addWeighted(foto, 1 - min(i / 8, 1), f, min(i / 8, 1), 0) for i, f in enumerate(q)]
    return q[:30:2] + q[30:]          # o começo quase parado passa em dobro


TOMADAS = {
    # fachada -> piscina: aproxima do terraço da base (de frente, onde a piscina fica), gira para o mar e pousa no deck
    '1c-fachada-piscina.mp4': lambda: chicote(fachada(), ler(os.path.join(VOO, '1b-base-piscina.mp4'), 118), n=12, zoom=0),
    # estar (living à noite) -> living: recua da janela, gira e chega no living
    '4-estar-living.mp4': lambda: chicote(ler(os.path.join(VOO, '3-sacada-estar.mp4'), -34)[::-1], interior('living-ltx.mp4', 60)[::-1]),
    '5-living-cozinha.mp4': lambda: chicote(interior('living-ltx.mp4', 60), interior('cozinha-ltx.mp4', 40)[::-1]),
    '6-cozinha-lobby.mp4': lambda: chicote(interior('cozinha-ltx.mp4', 40), interior('lobby-ltx.mp4', 60)[::-1]),
    '7-lobby-academia.mp4': lambda: chicote(interior('lobby-ltx.mp4', 60), interior('academia-ltx.mp4', 60)[::-1]),
}

if __name__ == '__main__':
    for nome in (sys.argv[1:] or TOMADAS):
        grava(TOMADAS[nome](), nome)
