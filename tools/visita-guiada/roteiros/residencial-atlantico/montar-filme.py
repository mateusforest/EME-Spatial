# Filme da visita, parada por parada: corta o vídeo da Sofia (um arquivo só, 1920x1080, 24 qps) nos trechos de
# cada parada do roteiro e gera, em public/assets/visita-residencial-atlantico/filme/:
#   <parada>.mp4     o filme deitado (fala.video_cena)
#   <parada>-m.mp4   o filme em pé, 608x1080 (9:16), reenquadrado na Sofia plano a plano (fala.video_cena_celular)
#   <parada>.m4a     a voz (fala.audio)
#   a parte `som` põe a voz dentro dos dois filmes: o celular toca um arquivo só, e imagem e voz não se separam.
#   O .m4a continua existindo: é a reserva de quando a rede não dá conta do filme.
#   <parada>.webp    o primeiro quadro (cena.img): a troca de parada não pula quando o filme começa
# e imprime o `foco` de cada cena (o centro do primeiro enquadre em pé) e o `voz_no_filme` (quanto dura a voz).
#
# Uso: python montar-filme.py <filme.mp4> [deitado] [pe] [audio] [imagens] [som]     (sem nada depois do arquivo: tudo)
#   FF=<ffmpeg com libx264 e libwebp>   (o do PATH pode não ter)
# O filme em pé precisa de opencv (cv2). Os cortes e o enquadre ficam em filme.json; as marcas da legenda saem de
# marcas-filme.mjs.
import json, os, subprocess, sys

FF = os.environ.get('FF', 'ffmpeg')
AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.environ.get('SAIDA') or os.path.normpath(os.path.join(AQUI, '../../../../public/assets/visita-residencial-atlantico/filme'))

# filme.json: os cortes por parada ([primeiro quadro, quadro depois do último, fim da voz em s, quadrado]) e o
# enquadre do filme em pé, por plano. `quadrado`: o trecho veio 1:1 no meio do quadro 16:9 (x de 420 a 1500); no
# deitado, as laterais ganham o próprio quadro desfocado.
with open(os.path.join(AQUI, 'filme.json'), encoding='utf-8') as f:
    FILME = json.load(f)
QPS = FILME['qps']
LARGURA = FILME['largura_em_pe']  # 608x1080 = 9:16
PARADAS = FILME['paradas']
ENQUADRE = {float(k): v for k, v in FILME['enquadre'].items()}
RESPIRO = 0.4  # a voz termina este tanto depois da última palavra; o filme pode seguir um pouco mais

X264 = ['-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart', '-an']
# O filme em pé é o que toca no celular, muitas vezes no 4G: leve o bastante para não engasgar numa rede de 2 Mbps.
# (CRF, teto em kbps, quadros entre quadros-chave.) Dá para testar outros valores com PE_CRF, PE_TETO e PE_GOP.
PE_CRF = os.environ.get('PE_CRF', '28')
PE_TETO = int(os.environ.get('PE_TETO', '1300'))
PE_GOP = os.environ.get('PE_GOP', str(2 * QPS))
LATERAIS = ('split[a][b];[a]crop=1080:1080:420:0,scale=1920:1920:flags=bicubic,crop=1920:1080,boxblur=36:2,'
            'eq=brightness=-0.14:saturation=0.85[fundo];[b]crop=1080:1080:420:0[meio];[fundo][meio]overlay=420:0')


def rodar(args, **k):
    subprocess.run([FF, '-v', 'error', '-y', *args], check=True, **k)


def inicio(a):  # meio quadro antes: o corte cai no quadro `a`, sem depender de arredondamento
    return f'{max(0, a - 0.5) / QPS:.5f}'


def deitado(filme, nome, a, b, quadrado):
    vf = ['-vf', LATERAIS] if quadrado else []
    rodar(['-ss', inicio(a), '-i', filme, '-frames:v', str(b - a), *vf, *X264, '-g', str(QPS), '-crf', '27', '-maxrate', '4M', '-bufsize', '8M', f'{SAIDA}/{nome}.mp4'])


def imagem(nome):
    rodar(['-i', f'{SAIDA}/{nome}.mp4', '-frames:v', '1', '-c:v', 'libwebp', '-quality', '84', f'{SAIDA}/{nome}.webp'])


def duracao_voz(a, b, fim_voz):
    return min(b / QPS, fim_voz + RESPIRO) - a / QPS


def audio(filme, nome, a, b, fim_voz):
    dur = duracao_voz(a, b, fim_voz)
    af = f'volume=6.5dB,alimiter=limit=0.89:level=disabled,afade=t=in:d=0.03,afade=t=out:st={dur - 0.08:.3f}:d=0.08'
    rodar(['-ss', f'{a / QPS:.5f}', '-t', f'{dur:.3f}', '-i', filme, '-vn', '-af', af, '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-movflags', '+faststart', f'{SAIDA}/{nome}.m4a'])


def juntar(nome):
    """Põe a voz (<parada>.m4a) dentro do filme deitado e do filme em pé, sem recodificar nada."""
    for arq in (f'{SAIDA}/{nome}.mp4', f'{SAIDA}/{nome}-m.mp4'):
        if not os.path.exists(arq): continue
        tmp = arq[:-4] + '.tmp.mp4'
        rodar(['-i', arq, '-i', f'{SAIDA}/{nome}.m4a', '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy', '-movflags', '+faststart', tmp])
        os.replace(tmp, arq)


def suave(u):
    return u * u * (3 - 2 * u)


def centro(t):
    """Centro do recorte em pé (fração da largura) no segundo `t` do filme."""
    planos = sorted(ENQUADRE)
    p = [s for s in planos if s <= t + 0.5 / QPS][-1]  # meio quadro de folga: o plano começa no quadro do corte
    pares = ENQUADRE[p]
    if t <= pares[0][0]: return pares[0][1]
    for (t0, c0), (t1, c1) in zip(pares, pares[1:]):
        if t <= t1: return c0 + (c1 - c0) * suave((t - t0) / (t1 - t0))
    return pares[-1][1]


def esquerda(t, quadrado):
    lo, hi = (420, 1500 - LARGURA) if quadrado else (0, 1920 - LARGURA)
    return int(round(min(hi, max(lo, centro(t) * 1920 - LARGURA / 2))))


def em_pe(filme, nome, a, b, quadrado):
    import cv2
    cap = cv2.VideoCapture(filme)
    cap.set(cv2.CAP_PROP_POS_FRAMES, a)
    p = subprocess.Popen([FF, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{LARGURA}x1080', '-r', str(QPS), '-i', '-',
                          *X264, '-g', PE_GOP, '-crf', PE_CRF, '-maxrate', f'{PE_TETO}k', '-bufsize', f'{2 * PE_TETO}k', f'{SAIDA}/{nome}-m.mp4'],
                         stdin=subprocess.PIPE)
    for i in range(a, b):
        ok, q = cap.read()
        if not ok: break
        x = esquerda(i / QPS, quadrado)
        p.stdin.write(q[:, x:x + LARGURA].tobytes())
    p.stdin.close()
    if p.wait(): raise SystemExit(f'ffmpeg falhou em {nome}-m.mp4')
    cap.release()


if __name__ == '__main__':
    filme, *partes = sys.argv[1:]
    partes = partes or ['deitado', 'pe', 'audio', 'imagens', 'som']
    os.makedirs(SAIDA, exist_ok=True)
    for nome, (a, b, fim_voz, quadrado) in PARADAS.items():
        if os.environ.get('SO') and nome not in os.environ['SO'].split(','): continue  # SO=recepcao,hall: só essas
        if 'deitado' in partes: deitado(filme, nome, a, b, quadrado)
        if 'imagens' in partes: imagem(nome)
        if 'audio' in partes: audio(filme, nome, a, b, fim_voz)
        if 'pe' in partes: em_pe(filme, nome, a, b, quadrado)
        if 'som' in partes: juntar(nome)  # sempre por último: os filmes saem mudos de `deitado` e `pe`
        foco = (esquerda(a / QPS, quadrado) + LARGURA / 2) / 1920
        print(f'{nome}: {(b - a) / QPS:.2f} s, foco {foco:.3f}, "voz_no_filme": {duracao_voz(a, b, fim_voz):.2f}', flush=True)
