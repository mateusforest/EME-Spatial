# Monta os seis filmes da visita com a Sofia a partir dos brutos (imagem) e das falas consertadas (áudio).
# uso: python montar_filmes.py PASTA_DE_TRABALHO FFMPEG [filmes...]
import sys, os, json, subprocess, numpy as np, soundfile as sf
S = sys.argv[1]; FF = sys.argv[2]; SO = sys.argv[3:] or None
arq = json.load(open(os.path.join(S, "arquivos.json"))); DL = os.environ.get("SOFIA_BRUTOS", os.path.expanduser("~/Downloads")).rstrip("/\\") + "/"
SR = 48000; QS = 2000                      # amostras por quadro (48000 / 24)
AUD = {"D": "a48/D.wav", "J": "a48/J.wav", "N": "a48/N.wav", "O": "voz/O-fix.wav", "H": "voz/H2.wav",
       "I": "voz/I-fix.wav", "K9": "voz/K9.wav", "L": "voz/L3.wav", "M": "voz/M3.wav"}
# iguala o volume da fala entre as tomadas (dB)
GANHO = {"D": -0.5, "H": 0.7, "I": -0.6, "J": -0.5, "K9": 1.8, "L": -1.0, "M": 0.4, "N": -0.5, "O": 0.5}

def seg(t, a, b, modo=None, au=None, xf=0.04, lead=0, sobe=0.0, desce=None):
    """t: tomada da imagem; a,b: quadros [a,b); modo: None | 'flip' | 'png:<pasta>:<deslocamento>:<matriz>'
    au: (tomada, quadro) de onde vem o som (padrão: a mesma tomada, mesmo quadro)
    xf: fusão do som na entrada deste trecho (s); lead: quadros parados antes do trecho (som ambiente invertido)
    sobe: o som do trecho entra subindo em tantos segundos; desce: (segundos, dB) o som cai no fim do trecho"""
    return dict(t=t, a=a, b=b, modo=modo, au=au or (t, a), xf=xf, lead=lead, sobe=sobe, desce=desce)

FILMES = {
 # 1 Boas-vindas · 2 Praia
 "0": [seg("O", 0, 281, lead=8), seg("D", 14, 240, xf=0.12, desce=(0.9, -30))],
 # 3 Garagem (logo corrigido) · 4 Hall · 5 As duas plantas
 "1": [seg("D", 264, 408, "png:vfx/D-gar:240:bt709", sobe=0.25, desce=(0.9, -14)), seg("J", 43, 511, xf=0.08)],
 # 6 Living (final 01: abertura espelhada, logo desespelhado) · 7 Sacada · 8 Cozinha (espelhada) · 9 Suítes · 10 Crianças
 "2": [seg("H", 0, 270, "png:vfx/H-esp:0:bt601", lead=8), seg("I", 0, 100), seg("I", 126, 307, xf=0.10),
       seg("I", 307, 471, "flip"), seg("I", 471, 522), seg("O", 281, 649)],
 # o mesmo roteiro no final 02, sem espelhar
 "3": [seg("H", 338, 577), seg("I", 0, 100), seg("I", 126, 522, xf=0.10), seg("O", 281, 649)],
 # 11 Academia · 12 Piscina · 13 Quiosque · 14 Salão de festas
 "4": [seg("K", 26, 307, au=("K9", 26)), seg("K", 340, 481, au=("K9", 319), xf=0.10),
       seg("L", 0, 100), seg("L", 157, 403, xf=0.10)],
 # 15 Espera para lareira (a fala sobre a vista cobre a orla do começo) · 16 Inverno · 17 Proposta
 "5": [seg("N", 106, 150, sobe=0.25), seg("D", 174, 240, au=("N", 150)), seg("N", 216, 553), seg("M", 0, 457)],
}
# capítulo -> (índice do trecho, quadro da tomada) onde ele começa, para a página
CAPITULOS = {
 "0": [(0, None), (1, 14)],
 "1": [(0, None), (1, 43), (1, 281)],
 "2": [(0, None), (1, 0), (3, 307), (5, 281), (5, 495)],
 "3": [(0, None), (1, 0), (2, 307), (3, 281), (3, 495)],
 "4": [(0, None), (0, 214), (1, 391), (3, 209)],
 "5": [(0, None), (2, 390), (3, 0)],
}

def run(a): subprocess.run(a, check=True)

def seg_video(fid, k, s):
    out = os.path.join(S, "corte", "seg", f"f{fid}-{k}.mp4")
    enc = ["-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "8", "-pix_fmt", "yuv420p", "-r", "24", "-video_track_timescale", "12288"]
    lead = f",tpad=start={s['lead']}:start_mode=clone" if s["lead"] else ""
    n = s["b"] - s["a"] + s["lead"]
    if s["modo"] and s["modo"].startswith("png:"):
        _, pasta, desl, mat = s["modo"].split(":")
        run([FF, "-v", "error", "-y", "-framerate", "24", "-start_number", str(s["a"] - int(desl)), "-i", os.path.join(S, pasta, "%04d.png"),
             "-vf", f"trim=end_frame={s['b'] - s['a']},scale=out_color_matrix={mat}:out_range=tv,format=yuv420p{lead}", "-frames:v", str(n)] + enc + [out])
    else:
        vf = f"trim=start_frame={s['a']}:end_frame={s['b']},setpts=PTS-STARTPTS" + (",hflip" if s["modo"] == "flip" else "") + lead
        run([FF, "-v", "error", "-y", "-i", DL + arq[s["t"]], "-vf", vf, "-frames:v", str(n)] + enc + [out])
    return out

cache = {}
def fonte(t):
    if t not in cache:
        y, sr = sf.read(os.path.join(S, AUD[t])); assert sr == SR
        cache[t] = y * 10 ** (GANHO[t] / 20)
    return cache[t]

def pedaco(y, a, b):                         # amostras [a,b) com zeros fora da tomada
    out = np.zeros((b - a, 2)); a0, b0 = max(a, 0), min(b, len(y))
    if b0 > a0: out[a0 - a:b0 - a] = y[a0:b0]
    return out

def faixa(segs):
    pos = []; p = 0
    for s in segs:
        p += s["lead"] * QS; pos.append(p); p += (s["b"] - s["a"]) * QS
    total = p; out = np.zeros((total, 2)); emendas = []
    def continuo(i):                          # o som do trecho i segue direto no i+1?
        if i < 0 or i + 1 >= len(segs): return False
        x, y = segs[i], segs[i + 1]
        return not y["lead"] and x["au"][0] == y["au"][0] and x["au"][1] + (x["b"] - x["a"]) == y["au"][1]
    for i, s in enumerate(segs):
        y = fonte(s["au"][0]); a = s["au"][1] * QS; n = (s["b"] - s["a"]) * QS
        hi = 0 if (i == 0 or continuo(i - 1)) else int(s["xf"] * SR / 2)                 # sobra antes
        hf = 0 if (i == len(segs) - 1 or continuo(i)) else int(segs[i + 1]["xf"] * SR / 2)  # sobra depois
        c = pedaco(y, a - hi, a + n + hf); g = np.ones(len(c))
        if hi: g[:2 * hi] *= np.sin(np.linspace(0, np.pi / 2, 2 * hi))
        if hf: g[-2 * hf:] *= np.cos(np.linspace(0, np.pi / 2, 2 * hf))
        if s["sobe"]:
            k = int(s["sobe"] * SR); g[hi:hi + k] *= np.linspace(0, 1, k) ** 1.5
        if s["desce"]:
            d, db = s["desce"]; k = int(d * SR); fim = hi + n
            g[fim - k:fim] *= 10 ** (np.linspace(0, db, k) / 20); g[fim:] *= 10 ** (db / 20)
        c *= g[:, None]
        ini = pos[i] - hi; a0 = max(ini, 0); b0 = min(ini + len(c), total)
        out[a0:b0] += c[a0 - ini:b0 - ini]
        if s["lead"]:                         # ambiente do começo da tomada, de trás para a frente: emenda sem degrau
            L = s["lead"] * QS; out[pos[i] - L:pos[i]] += pedaco(y, a, a + L)[::-1]
        if hi: emendas.append(pos[i] / SR)
    fi, fo = int(0.03 * SR), int(0.30 * SR)
    out[:fi] *= np.linspace(0, 1, fi)[:, None]; out[-fo:] *= np.linspace(1, 0, fo)[:, None]
    return out, emendas, pos

def medir(wav):
    r = subprocess.run([FF, "-hide_banner", "-i", wav, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    fim = r[r.rindex("Summary:"):]
    return float(fim.split("I:")[1].split("LUFS")[0]), float(fim.split("Peak:")[1].split("dBFS")[0])

rel = {}
os.makedirs(os.path.join(S, "corte", "seg"), exist_ok=True); os.makedirs(os.path.join(S, "corte", "final"), exist_ok=True)
for fid, segs in FILMES.items():
    if SO and fid not in SO: continue
    CONTAS = bool(os.environ.get('SO_CONTAS'))
    vs = [] if CONTAS else [seg_video(fid, k, s) for k, s in enumerate(segs)]
    lista = os.path.join(S, "corte", "seg", f"f{fid}.txt"); open(lista, "w").write("".join(f"file '{os.path.basename(v)}'\n" for v in vs))
    y, emendas, pos = faixa(segs); wav = os.path.join(S, "corte", "seg", f"f{fid}.wav"); sf.write(wav, y, SR, subtype="PCM_24")
    nq = sum(s["b"] - s["a"] + s["lead"] for s in segs); dur = nq / 24
    lufs, pico = medir(wav); g = -16.0 - lufs
    af = f"volume={g:.2f}dB" + (",alimiter=limit=-1.6dB:level=false:attack=3:release=80:asc=1" if pico + g > -1.6 else "") + ",aresample=48000"
    out = os.path.join(S, "corte", "final", f"{fid}.mp4")
    if not CONTAS: run([FF, "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-i", wav, "-map", "0:v", "-map", "1:a", "-af", af,
         "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-profile:v", "high", "-level", "4.0", "-pix_fmt", "yuv420p",
         "-x264-params", "keyint=48:min-keyint=12", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-r", "24",
         "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2", "-frames:v", str(nq), "-t", f"{dur:.6f}", "-movflags", "+faststart", out])
    caps = []
    for (k, q) in CAPITULOS[fid]:
        s = segs[k]; caps.append(0.0 if q is None else round(pos[k] / SR + (q - s["a"]) / 24, 3))
    rel[fid] = dict(quadros=nq, dur=round(dur, 3), mb=round(os.path.getsize(out) / 1e6, 2), lufs_antes=lufs, pico_antes=pico, ganho=round(g, 2),
                    limitador=pico + g > -1.6, emendas=[round(e, 3) for e in emendas], capitulos=caps + [round(dur, 3)],
                    trechos=[dict(t=s["t"], a=s["a"], b=s["b"], ini=round(p / SR, 3), au=s["au"]) for s, p in zip(segs, pos)])
    print(fid, {k: v for k, v in rel[fid].items() if k != "trechos"}, flush=True)
antigo = {}
p = os.path.join(S, "corte", "edl.json")
if SO and os.path.exists(p): antigo = json.load(open(p)).get("rel", {})
antigo.update(rel); json.dump({"rel": antigo}, open(p, "w"), indent=1)
