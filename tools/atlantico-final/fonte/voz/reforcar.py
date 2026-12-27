# Dois consertos de consoante feitos direto no som: "jandar" -> "jantar" (bruto H, duas vezes) e "flanta" -> "planta" (bruto M).
# A oclusão é silenciada e um estalo curto de ruído filtrado entra logo antes da vogal. Lê a48/, grava voz/H2.wav e voz/M3.wav.
import sys, os, numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt
S = sys.argv[1]; SR = 48000; i = lambda t: int(round(t * SR)); ramp = lambda n: np.linspace(0, 1, n, endpoint=False)[:, None]
# --- H: t de "jantar"
y, _ = sf.read(os.path.join(S, "a48", "H.wav")); rng = np.random.default_rng(7)
def te(y, fim_nasal, ataque):
    a, b = i(fim_nasal), i(ataque); f = i(0.005); k = 10 ** (-40 / 20)
    g = np.ones(len(y)); g[a:a + f] = np.linspace(1, k, f); g[a + f:b] = k
    y = y * g[:, None]
    nb = i(0.009); ru = rng.standard_normal(nb + i(0.02)); ru = sosfiltfilt(butter(4, [2500, 7000], btype="band", fs=SR, output="sos"), ru)[i(0.01):i(0.01) + nb]
    ru = ru / np.abs(ru).max() * 0.085 * np.exp(-np.linspace(0, 3.2, nb)); y[b - nb:b] += ru[:, None]
    hp = sosfiltfilt(butter(4, 700, btype="high", fs=SR, output="sos"), y[b - i(0.03):b + i(0.05)], axis=0)[i(0.03):i(0.03) + i(0.014)]
    rr = ramp(i(0.014)); y[b:b + i(0.014)] = hp * (1 - rr) + y[b:b + i(0.014)] * rr
    return y
y = te(y, 6.497, 6.560); y = te(y, 20.452, 20.512)
sf.write(os.path.join(S, "voz", "H2.wav"), y, SR, subtype="PCM_16")
# --- M: p de "planta"
y0, _ = sf.read(os.path.join(S, "a48", "M.wav")); rng = np.random.default_rng(11)
def pe(y, a, b, amp=0.07, banda=(150, 2200), dur=0.007):
    y = y.copy(); A, B, f = i(a), i(b), i(0.003); k = 10 ** (-60 / 20); g = np.ones(len(y))
    g[A:A + f] = np.linspace(1, k, f); g[A + f:B - f] = k; g[B - f:B] = np.linspace(k, 1, f); y *= g[:, None]
    n = i(dur); ru = rng.standard_normal(n + i(0.04)); ru = sosfiltfilt(butter(4, banda, btype="band", fs=SR, output="sos"), ru)[i(0.02):i(0.02) + n]
    ru = ru / np.abs(ru).max() * amp * np.exp(-np.linspace(0, 3.5, n)); y[B - n:B] += ru[:, None]
    return y
sf.write(os.path.join(S, "voz", "M3.wav"), pe(y0, 1.700, 1.806), SR, subtype="PCM_16")
