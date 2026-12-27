# Pôsteres (1º quadro de cada filme) e miniaturas dos 17 ambientes, tirados dos filmes finais.
import sys, os, cv2, numpy as np
S, destino = sys.argv[1], sys.argv[2]
def quadro(filme, t):
    cap = cv2.VideoCapture(os.path.join(S, "corte", "final", f"{filme}.mp4")); cap.set(cv2.CAP_PROP_POS_FRAMES, int(round(t * 24))); ok, f = cap.read(); assert ok, (filme, t); return f
for k in range(6):
    cv2.imwrite(os.path.join(destino, f"film{k}.webp"), quadro(k, 0), [cv2.IMWRITE_WEBP_QUALITY, 84])
CENAS = {"1": (0, 3.0), "2": (0, 19.6), "3": (1, 1.2), "4": (1, 11.6), "5": (1, 20.5), "6": (2, 0.2), "6-02": (3, 0.3), "7": (2, 14.9),
         "8": (2, 28.6), "8-02": (3, 27.0), "9": (2, 36.6), "10": (2, 42.3), "11": (4, 3.2), "12": (4, 9.4), "13": (4, 15.6),
         "14": (4, 26.6), "15": (5, 8.6), "16": (5, 13.0), "17": (5, 19.3)}
cel = []
for nome, (filme, t) in CENAS.items():
    m = cv2.resize(quadro(filme, t), (512, 288), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(destino, f"cena{nome}.webp"), m, [cv2.IMWRITE_WEBP_QUALITY, 78])
    c = cv2.resize(m, (320, 180)); cv2.rectangle(c, (0, 0), (96, 18), (0, 0, 0), -1); cv2.putText(c, f"{nome} f{filme} {t}s", (3, 13), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 255, 255), 1); cel.append(c)
while len(cel) % 7: cel.append(np.zeros_like(cel[0]))
cv2.imwrite(os.path.join(S, "imagens", "miniaturas.jpg"), np.vstack([np.hstack(cel[i:i + 7]) for i in range(0, len(cel), 7)]), [cv2.IMWRITE_JPEG_QUALITY, 85])
print({f: os.path.getsize(os.path.join(destino, f)) for f in sorted(os.listdir(destino)) if f.endswith(".webp")})
