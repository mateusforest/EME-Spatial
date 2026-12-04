# Gera as cenas do filme do Residencial Atlântico (compositions/*.html) e o index.html.
# Rode de novo depois de mudar textos ou tempos: python gerar-cenas.py
import json, os

AQUI = os.path.dirname(os.path.abspath(__file__))
O = 0.8  # sobreposição entre cenas (dissolve)

FONTES = """
@font-face { font-family: 'Cormorant Garamond'; font-style: normal; font-weight: 300 700; src: url('assets/fonts/cormorant.woff2') format('woff2'); }
@font-face { font-family: 'Cormorant Garamond'; font-style: italic; font-weight: 300 700; src: url('assets/fonts/cormorant-italic.woff2') format('woff2'); }
@font-face { font-family: 'Hanken Grotesk'; font-style: normal; font-weight: 300 700; src: url('assets/fonts/hanken.woff2') format('woff2'); }
"""

BASE = """
#root { position: absolute; inset: 0; overflow: hidden; background: #0b161d; }
.fade { position: absolute; inset: 0; }
.full { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; object-fit: cover; }
.wrap { position: absolute; inset: 0; overflow: hidden; }
.scrim { position: absolute; inset: 0; background:
  linear-gradient(90deg, rgba(6,13,18,.72) 0%, rgba(6,13,18,.38) 34%, rgba(6,13,18,0) 60%),
  linear-gradient(0deg, rgba(6,13,18,.7) 0%, rgba(6,13,18,0) 42%); }
.txt { position: absolute; left: 200px; bottom: 150px; width: 1100px; color: #f3eee6; }
.k { font: 500 28px/1.3 'Hanken Grotesk', sans-serif; color: #d6b98f; margin-bottom: 22px; letter-spacing: .01em; }
.t { font: 300 92px/1.02 'Cormorant Garamond', serif; letter-spacing: -.01em; }
.t em { font-style: italic; color: #d6b98f; }
.s { font: 400 30px/1.4 'Hanken Grotesk', sans-serif; color: #dfe3e2; margin-top: 26px; }
.line { display: block; }
"""


def texto(p, k=None, t=None, s=None, at=1.0, out=None, extra=''):
    """Bloco de texto (sobrancelha, título, linha de apoio). Devolve (html, js)."""
    parts, ids = [], []
    if k: parts.append(f'<div id="{p}-k" class="k line">{k}</div>'); ids.append(f'#{p}-k')
    if t: parts.append(f'<div id="{p}-t" class="t line">{t}</div>'); ids.append(f'#{p}-t')
    if s: parts.append(f'<div id="{p}-s" class="s line">{s}</div>'); ids.append(f'#{p}-s')
    html = f'<div id="{p}-txt" class="txt"{extra}>' + ''.join(parts) + '</div>'
    js = ''
    for i, sel in enumerate(ids):
        js += f'tl.fromTo("{sel}", {{opacity: 0, y: 28}}, {{opacity: 1, y: 0, duration: 1.1, ease: "power3.out"}}, {at + i * 0.16:.2f});\n'
    if out is not None:
        js += f'tl.to("#{p}-txt", {{opacity: 0, duration: 0.6, ease: "power2.in"}}, {out:.2f});\n'
    return html, js


def cena(cid, dur, corpo, js, fade_in=True):
    fade = f'tl.fromTo("#{cid}-fade", {{opacity: 0}}, {{opacity: 1, duration: {O}, ease: "none"}}, 0);\n' if fade_in else \
        f'tl.fromTo("#{cid}-fade", {{opacity: 1}}, {{opacity: 1, duration: 0.01}}, 0);\n'
    return f"""<template>
  <style>{FONTES}{BASE}</style>
  <div id="root" data-composition-id="{cid}" data-width="1920" data-height="1080">
    <div id="{cid}-fade" class="fade">
{corpo}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({{ paused: true }});
    {fade}{js}
    window.__timelines["{cid}"] = tl;
  </script>
</template>
"""


def tomada3d(cid, dur, src, txt):
    corpo = f'''      <video id="{cid}-v" class="clip full" data-start="0" data-duration="{dur}" data-track-index="0" src="assets/video/{src}.mp4" muted playsinline></video>
      <div id="{cid}-scrim" class="scrim"></div>
      {txt[0]}'''
    return cena(cid, dur, corpo, txt[1])


def stills(cid, dur, imgs, txts):
    """imgs: lista de (nome, início, duração, object-position, zoom de, zoom até, x de, x até)."""
    corpo, js = '', ''
    for i, (nome, st, du, pos, z0, z1, x0, x1) in enumerate(imgs):
        iid = f'{cid}-i{i}'
        corpo += f'      <div id="{iid}" class="clip wrap" data-start="{st}" data-duration="{du}" data-track-index="0"><img id="{iid}-img" class="full" src="assets/img/{nome}.jpg" alt="" style="object-position:{pos}"></div>\n'
        js += f'tl.fromTo("#{iid}-img", {{scale: {z0}, x: {x0}}}, {{scale: {z1}, x: {x1}, duration: {du}, ease: "none"}}, {st});\n'
        if i > 0:
            js += f'tl.fromTo("#{iid}", {{opacity: 0}}, {{opacity: 1, duration: 0.9, ease: "power1.inOut"}}, {st});\n'
    corpo += f'      <div id="{cid}-scrim" class="scrim"></div>\n'
    for h, j in txts:
        corpo += '      ' + h + '\n'; js += j
    return cena(cid, dur, corpo, js)


# ---------- roteiro ----------
CENAS = []
t = 0.0
def add(cid, dur, html):
    global t
    CENAS.append((cid, round(t, 2), dur, html))
    t = round(t + dur - O, 2)

# 1. praia (vídeo da SNG)
dur = 6.0
corpo = f'''      <video id="praia-v" class="clip full" data-start="0" data-duration="{dur}" data-media-start="0.6" data-track-index="0" src="assets/video/praia.mp4" muted playsinline></video>
      <div id="praia-scrim" class="scrim"></div>
      '''
h, j = texto('praia', k='Balneário Rincão, Santa Catarina', t='Beira-mar.', at=1.2, out=dur - 1.3)
add('praia', dur, cena('praia', dur, corpo + h, j, fade_in=False))

# 2. mar ao amanhecer: título
add('mar', 8.0, tomada3d('mar', 8.0, 'mar', texto('mar', k='Sonego Empreendimentos apresenta', t='Residencial <em>Atlântico</em>', at=1.5, out=6.6)))

# 3. fachada: grua
add('fachada', 7.5, tomada3d('fachada', 7.5, 'fachada', texto('fachada', t='24 apartamentos<br><em>frente-mar.</em>', s='Dois por andar, um de cada lado do eixo de vidro.', at=1.2, out=6.1)))

# 4. sacada
add('sacada', 7.5, tomada3d('sacada', 7.5, 'sacada', texto('sacada', k='O mar fica a leste', t='O sol nasce de frente<br><em>para a sua sacada.</em>', at=1.2, out=6.1)))

# 5. voo contínuo (três tomadas geradas no Lupa a partir das perspectivas da SNG): aérea, piscina, sacada, living
dur = 24.0
corpo = f'''      <video id="voo-v" class="clip full" data-start="0" data-duration="{dur}" data-track-index="0" src="assets/video/voo.mp4" muted playsinline></video>
      <div id="voo-scrim" class="scrim"></div>
'''
js = ''
for h, j in [
    texto('voo-a', k='Avenida Beira-Mar', t='Lazer de frente<br><em>para o mar.</em>', at=4.6, out=8.6),
    texto('voo-b', k='3 suítes, 2 com sacada · 2 vagas cobertas', t='Sacada com <em>churrasqueira.</em>', at=11.6, out=16.2),
    texto('voo-c', t='156 m² pensados<br>para olhar <em>o horizonte.</em>', at=18.4, out=22.6),
]:
    corpo += '      ' + h + '\n'; js += j
add('voo', dur, cena('voo', dur, corpo, js))

# 7. coberturas
add('coberturas', 7.5, tomada3d('coberturas', 7.5, 'coberturas', texto('cob', k='Coberturas duplex · 269,11 m²', t='Só duas.<br><em>Com piscina privativa.</em>', at=1.2, out=6.1)))

# 8. aérea ao entardecer
add('aerea', 7.0, tomada3d('aerea', 7.0, 'aerea', texto('aer', k='Avenida Beira-Mar', t='A praia logo<br><em>em frente.</em>', at=1.2, out=5.6)))

# 9. noite
add('noite', 7.0, tomada3d('noite', 7.0, 'noite', texto('noi', t='Não será<br>apresentado<br><em>ao mercado.</em>', at=1.4, out=5.9)))

# 10. fechamento
dur = 5.8
corpo = '''      <div id="fim-bg" style="position:absolute;inset:0;background:radial-gradient(120% 90% at 50% 110%, #16303b 0%, #0b161d 62%)"></div>
      <div id="fim-c" style="position:absolute;left:0;right:0;top:330px;text-align:center;color:#f3eee6">
        <div id="fim-t" class="t" style="font-size:84px">Será apresentado<br><em>às pessoas certas.</em></div>
        <div id="fim-linha" style="width:120px;height:1px;background:#d6b98f;margin:56px auto 48px"></div>
        <img id="fim-logo" src="assets/img/sonego.png" alt="Sonego Empreendimentos" style="width:300px;height:auto;display:block;margin:0 auto">
        <div id="fim-s" class="s" style="font-size:28px;margin-top:30px;color:#bcc5c7">Residencial Atlântico · Balneário Rincão, SC</div>
      </div>'''
js = '''tl.fromTo("#fim-t", {opacity: 0, y: 24}, {opacity: 1, y: 0, duration: 1.2, ease: "power3.out"}, 0.6);
tl.fromTo("#fim-linha", {scaleX: 0}, {scaleX: 1, duration: 0.9, ease: "power2.inOut"}, 1.2);
tl.fromTo("#fim-logo", {opacity: 0, y: 12}, {opacity: 1, y: 0, duration: 0.9, ease: "power2.out"}, 1.5);
tl.fromTo("#fim-s", {opacity: 0}, {opacity: 1, duration: 0.9, ease: "power1.out"}, 1.9);
'''
add('fim', dur, cena('fim', dur, corpo, js))

TOTAL = round(CENAS[-1][1] + CENAS[-1][2], 2)

os.makedirs(os.path.join(AQUI, 'compositions'), exist_ok=True)
hosts = ''
for i, (cid, st, du, html) in enumerate(CENAS):
    open(os.path.join(AQUI, 'compositions', cid + '.html'), 'w', encoding='utf-8').write(html)
    hosts += f'''      <div id="{cid}" data-composition-id="{cid}" data-composition-src="compositions/{cid}.html" data-start="{st}" data-duration="{du}" data-track-index="{i % 2}" data-track-kind="graphics" data-width="1920" data-height="1080" style="z-index:{i + 1}"></div>\n'''

# som: trilha (loop de 23,84 s) em três trechos, mar por baixo, dois efeitos
L = 23.84
fim_logo = CENAS[-1][1] + 1.5
titulo = CENAS[1][1] + 1.5
pedacos = []
k = 0; t0 = 0.0
while t0 < TOTAL - 0.01:
    d = round(min(L, TOTAL - t0), 2); k += 1
    fade = ' data-fade-in="2.5"' if k == 1 else ''
    if t0 + d >= TOTAL - 0.01: fade += ' data-fade-out="3"'
    pedacos.append(f'      <audio id="trilha-{k}" class="clip" data-start="{round(t0, 2)}" data-duration="{d}" data-track-index="3" src="assets/audio/trilha.wav" data-volume="0.9"{fade}></audio>\n')
    t0 += L
M = 64.0
for k, t0 in enumerate([0.0, M - 2]):
    if t0 >= TOTAL: break
    d = round(min(M, TOTAL - t0), 2)
    pedacos.append(f'      <audio id="mar-som-{k + 1}" class="clip" data-start="{t0}" data-duration="{d}" data-track-index="{4 + k}" src="assets/audio/mar.wav" data-volume="1.1" data-fade-in="{1 if k == 0 else 2}" data-fade-out="{3 if t0 + d >= TOTAL - 0.01 else 2}"></audio>\n')
pedacos.append(f'      <audio id="sfx-titulo" class="clip" data-start="{round(titulo - 0.08, 2)}" data-duration="0.22" data-track-index="6" src="assets/audio/titulo.wav" data-volume="0.35"></audio>\n')
pedacos.append(f'      <audio id="sfx-logo" class="clip" data-start="{round(fim_logo - 0.36 + 0.06, 2)}" data-duration="0.5" data-track-index="6" src="assets/audio/logo.wav" data-volume="0.5"></audio>\n')
audio = ''.join(pedacos)

index = f'''<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>Residencial Atlântico · filme</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #0b161d; }}
      #main-bg {{ position: absolute; inset: 0; background: #0b161d; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL}" data-width="1920" data-height="1080">
      <div id="main-bg"></div>
{hosts}{audio}    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
'''
open(os.path.join(AQUI, 'index.html'), 'w', encoding='utf-8').write(index)
print('cenas:', [(c, s, d) for c, s, d, _ in CENAS], 'total', TOTAL)
