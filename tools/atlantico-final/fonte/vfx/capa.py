# Troca "SOMEGO" por "SONEGO" na capa da visita (imagem parada), com o mesmo molde usado na garagem.
import sys, os, cv2, numpy as np
S, entrada, saida = sys.argv[1], sys.argv[2], sys.argv[3]
sys.path.insert(0, os.path.join(S, "vfx")); import logo as L
f = cv2.imread(entrada); assert f is not None
d = L.detectar(f, (737, 513), 110) or L.detectar(f); assert d, "logo não achado"
ic, pa, ct = L.separar(d["logo"], d["bbox"]); cx, cy, w, h, ang = L.retangulo(pa)
print("palavra: centro", round(cx, 1), round(cy, 1), "larg", round(w, 1), "alt", round(h, 1), "ang", round(ang, 1), "proporção", round(w / h, 2))
hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV); V = hsv[..., 2].astype(np.float32)
rect = ((float(cx), float(cy)), (float(w * 1.12 + 4), float(h * 1.42 + 3)), float(ang))
zona = np.zeros(f.shape[:2], np.uint8); cv2.fillConvexPoly(zona, cv2.boxPoints(rect).astype(np.int32), 255)
azul = cv2.inRange(hsv, (104, 110, 35), (130, 255, 255))
viz = cv2.blur(np.where(azul > 0, V, 0).astype(np.float32), (31, 31)) / np.maximum(cv2.blur((azul > 0).astype(np.float32), (31, 31)), 1e-3)
claro = ((V - viz > 14) & (zona > 0)).astype(np.uint8) * 255
claro = cv2.dilate(claro, np.ones((5, 5), np.uint8)) & cv2.dilate(zona, np.ones((5, 5), np.uint8))
limpo = cv2.inpaint(f, claro, 4, cv2.INPAINT_TELEA)
px = f[ic > 0].astype(np.float32); lum = px.mean(1); cor = np.median(px[lum >= np.percentile(lum, 75)], axis=0)
molde = np.clip(np.load(os.path.join(S, "vfx", "SONEGO-molde.npy")), 0, 1)
MW, MH = (molde.shape[1] - 80) / 4.0, (molde.shape[0] - 80) / 4.0
s = w / MW / 4.0; sh = h / MH / 4.0; esc = (s + sh) / 2
T1 = np.array([[1, 0, -molde.shape[1] / 2], [0, 1, -molde.shape[0] / 2], [0, 0, 1.]]); T2 = np.array([[1, 0, cx], [0, 1, cy], [0, 0, 1.]])
r = np.radians(ang); R = np.array([[np.cos(r), -np.sin(r), 0], [np.sin(r), np.cos(r), 0], [0, 0, 1.]])
alfa = cv2.warpAffine(molde, (T2 @ R @ np.diag([s, esc, 1.0]) @ T1)[:2], (f.shape[1], f.shape[0]), flags=cv2.INTER_AREA)
cinza = lambda im: cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
zl = cv2.dilate(zona, np.ones((3, 3), np.uint8)) > 0
e0 = float(np.percentile(np.abs(cv2.Laplacian(cinza(f), cv2.CV_32F))[zl], 92)); melhor = (1e9, alfa, 0)
for sg in [0, 0.4, 0.7, 1.0, 1.3, 1.6, 2.0, 2.4, 2.9, 3.4]:
    a = cv2.GaussianBlur(alfa, (0, 0), sg) if sg > 0 else alfa
    c = limpo.astype(np.float32) * (1 - a[..., None]) + cor[None, None, :] * a[..., None]
    e = float(np.percentile(np.abs(cv2.Laplacian(cinza(c.clip(0, 255)), cv2.CV_32F))[zl], 92))
    if abs(e - e0) < melhor[0]: melhor = (abs(e - e0), a, sg)
a = np.clip(melhor[1], 0, 1)[..., None]; out = (limpo.astype(np.float32) * (1 - a) + cor[None, None, :] * a).clip(0, 255).astype(np.uint8)
cv2.imwrite(saida, out, [cv2.IMWRITE_WEBP_QUALITY, 88]); print("desfoque", melhor[2], "->", saida, os.path.getsize(saida))
x0, y0, x1, y1 = int(cx - 110), int(cy - 90), int(cx + 110), int(cy + 50)
z = lambda im: cv2.resize(im[y0:y1, x0:x1], (660, 420), interpolation=cv2.INTER_CUBIC)
cv2.imwrite(os.path.join(S, "imagens", "capa-conferir.jpg"), np.hstack([z(f), z(cv2.imread(saida))]), [cv2.IMWRITE_JPEG_QUALITY, 90])
