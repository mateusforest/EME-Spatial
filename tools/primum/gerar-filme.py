# Gera as duas composições HyperFrames do filme de abertura do Primum (15 s):
#   tools/primum/filme/index.html          1920x1080 (site no computador)
#   tools/primum/filme-vertical/index.html 1080x1920 (celular)
# Mesmo desenho do filme do Prime Eldorado: renders com zoom lento, legenda curta, cartão final com a marca.
# Uso: python tools/primum/gerar-filme.py   e depois, em cada pasta: npx hyperframes check / render
from pathlib import Path

AQUI = Path(__file__).parent

# [id, imagem, início, duração, zoom de, zoom até, deriva x, título, subtítulo]
CENAS = [
    ('s1', 'torres',  0.0, 3.55, 1.20, 1.10, -30, None, None),
    ('s2', 'aerea',   3.2, 2.35, 1.10, 1.20, -50, 'No Jardim Elizabeth', 'De frente para o verde'),
    ('s3', 'cozinha', 5.2, 2.15, 1.12, 1.20,  40, '2 dormitórios', 'Opção de suíte, até 71,83 m²'),
    ('s4', 'varanda', 7.0, 2.35, 1.12, 1.20,   0, 'Varanda com churrasqueira', 'A carvão'),
    ('s5', 'kids',    9.0, 1.95, 1.12, 1.20, -40, 'Espaço kids e espaço pet', None),
    ('s6', 'salao',  10.6, 2.15, 1.20, 1.12,  30, 'Salão de festas', 'e academia'),
]

# no celular, onde o quadro em pé corta os lados, centralizar no que importa (as duas torres na aérea)
FOCO = {'aerea': ' style="object-position:72% 50%"'}

def html(vertical):
    W, H = (1080, 1920) if vertical else (1920, 1080)
    texto = 'left:96px;right:120px;bottom:440px' if vertical else 'left:192px;bottom:150px'
    origem = '50% 100%' if vertical else '0% 100%'
    cenas = []
    for i, (cid, img, t, d, *_rest, tit, sub) in enumerate(CENAS):
        src = 'vertical' if (vertical and cid == 's1') else img
        if cid == 's1':
            corpo = (f'<div id="s1t" class="titulo">Primum<br><span>Residencial</span></div>'
                     f'<div id="s1s" class="sub">Benetton Empreendimentos · Cocal do Sul, SC</div>')
        else:
            corpo = f'<div id="{cid}t" class="legenda">{tit}</div>' + (f'<div id="{cid}s" class="sub">{sub}</div>' if sub else '')
        cenas.append(f'''      <div id="{cid}" class="cena clip" data-start="{t}" data-duration="{d}" data-track-index="{i % 2}" style="z-index:{i + 1}">
        <div id="{cid}q" class="quadro"><img id="{cid}i" src="assets/img/{src}.jpg" alt=""{FOCO.get(src, '') if vertical else ''}></div>
        <div class="texto">{corpo}</div>
      </div>''')
    C = ', '.join(f'{c[0]}: [{c[2]}, {c[3]}, {c[4]}, {c[5]}, {c[6]}]' for c in CENAS)
    return f'''<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      /* cores do próprio prédio: grafite da platibanda, madeira das faixas, verde-limão do "B" da Benetton */
      :root {{ --grafite: #1e2631; --limao: #d4e24a; }}
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ width: {W}px; height: {H}px; overflow: hidden; background: #141a22; }}
      #root {{ position: relative; width: 100%; height: 100%; overflow: hidden; }}
      .cena {{ position: absolute; inset: 0; overflow: hidden; }}
      .quadro {{ position: absolute; inset: 0; }}
      .quadro img {{ position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; transform-origin: {origem}; }}
      .quadro::after {{ content: ""; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(14,19,26,.85) 0%, rgba(14,19,26,0) {55 if vertical else 48}%); }}
      .texto {{ position: absolute; {texto}; color: #fff; }}
      .legenda {{ font-family: Outfit, sans-serif; font-weight: 500; font-size: {88 if vertical else 92}px; line-height: 1.02; letter-spacing: -.02em; }}
      .sub {{ margin-top: 20px; font-family: Outfit, sans-serif; font-size: {32 if vertical else 32}px; color: var(--limao); }}
      .titulo {{ font-family: Outfit, sans-serif; font-weight: 500; font-size: {150 if vertical else 170}px; line-height: .9; letter-spacing: -.03em; }}
      .titulo span {{ display: block; font-weight: 400; font-size: .4em; letter-spacing: 0; color: rgba(255,255,255,.85); margin-top: 18px; }}
      #fim {{ background: var(--grafite); display: flex; align-items: center; justify-content: center; text-align: center; color: #fff; }}
      .marca {{ width: 120px; height: 120px; border-radius: 18px; background: var(--limao); color: var(--grafite); font: 600 78px/120px Outfit, sans-serif; margin: 0 auto 56px; }}
      .fim-nome {{ font-family: Outfit, sans-serif; font-weight: 500; font-size: {104 if vertical else 116}px; line-height: 1; letter-spacing: -.02em; }}
      .fim-dados {{ margin-top: 34px; font-family: Outfit, sans-serif; font-size: 36px; color: rgba(255,255,255,.88); }}
      .fim-mcmv {{ margin-top: 14px; font-family: Outfit, sans-serif; font-weight: 500; font-size: 36px; color: var(--limao); }}
      .fim-assina {{ margin-top: 56px; font-family: Outfit, sans-serif; font-size: 28px; color: rgba(255,255,255,.6); letter-spacing: .06em; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="15" data-width="{W}" data-height="{H}">

{chr(10).join(cenas)}

      <div id="fim" class="cena clip" data-start="12.4" data-duration="2.6" data-track-index="0" style="z-index:7">
        <div id="fimc">
          <div id="fiml" class="marca">B</div>
          <div id="fimn" class="fim-nome">Primum{'<br>' if vertical else ' '}Residencial</div>
          <div id="fimd" class="fim-dados">2 dormitórios · até 71,83 m²</div>
          <div id="fimp" class="fim-mcmv">Minha Casa Minha Vida</div>
          <div id="fima" class="fim-assina">BENETTON · COCAL DO SUL/SC</div>
        </div>
      </div>

      <audio id="trilha" src="assets/audio/trilha.wav" data-start="0" data-duration="15" data-track-index="10" data-volume="0.8" data-fade-in="0.3" data-fade-out="1.4"></audio>
      <audio id="som-titulo" src="assets/audio/titulo.wav" data-start="0.55" data-duration="0.22" data-track-index="11" data-volume="0.7"></audio>
      <audio id="som-passa1" src="assets/audio/passagem.wav" data-start="3.15" data-duration="0.39" data-track-index="11" data-volume="0.55"></audio>
      <audio id="som-passa2" src="assets/audio/passagem.wav" data-start="6.95" data-duration="0.39" data-track-index="11" data-volume="0.4"></audio>
      <audio id="som-passa3" src="assets/audio/passagem.wav" data-start="10.55" data-duration="0.39" data-track-index="11" data-volume="0.5"></audio>
      <audio id="som-logo" src="assets/audio/logo.wav" data-start="12.45" data-duration="0.5" data-track-index="11" data-volume="0.75"></audio>
    </div>
    <script>
      const tl = gsap.timeline({{ paused: true }});
      // cada cena: [início, duração, zoom de, zoom até, deriva x]
      const C = {{ {C} }};
      for (const [id, [t, d, a, b, dx]] of Object.entries(C)) {{
        tl.fromTo(`#${{id}}i`, {{ scale: a, x: 0 }}, {{ scale: b, x: dx, duration: d, ease: "none" }}, t);
        if (id !== "s1") tl.fromTo(`#${{id}}q`, {{ opacity: 0 }}, {{ opacity: 1, duration: 0.35, ease: "power1.inOut" }}, t);
        tl.fromTo(`#${{id}}t`, {{ opacity: 0, y: 36 }}, {{ opacity: 1, y: 0, duration: 0.55, ease: "power3.out" }}, t + (id === "s1" ? 0.55 : 0.3));
        if (document.getElementById(`${{id}}s`)) tl.fromTo(`#${{id}}s`, {{ opacity: 0, y: 18 }}, {{ opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }}, t + (id === "s1" ? 0.9 : 0.5));
      }}
      // fim: o grafite entra, o "B" gira para o lugar e os dados sobem em sequência
      tl.fromTo("#fimc", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.3 }}, 12.4);
      tl.fromTo("#fiml", {{ rotation: -90, scale: 0.6, opacity: 0 }}, {{ rotation: 0, scale: 1, opacity: 1, duration: 0.7, ease: "power3.out" }}, 12.45);
      tl.fromTo("#fimn", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }}, 12.6);
      tl.fromTo("#fimd", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }}, 12.75);
      tl.fromTo("#fimp", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }}, 12.85);
      tl.fromTo("#fima", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.5 }}, 12.85);
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
'''

(AQUI / 'filme' / 'index.html').write_text(html(False), encoding='utf-8')
(AQUI / 'filme-vertical' / 'index.html').write_text(html(True), encoding='utf-8')
print('ok: filme e filme-vertical')
