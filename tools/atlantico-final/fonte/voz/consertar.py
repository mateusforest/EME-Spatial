# Cirurgia de fonema nas falas novas. Lê a48/<X>.wav (48 kHz estéreo) e grava voz/<X>-fix.wav com a MESMA duração.
import sys, os, numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt
S=sys.argv[1]; SR=48000
def ler(n): y,sr=sf.read(os.path.join(S,"a48",n+".wav")); assert sr==SR; return y.copy()
def i(t): return int(round(t*SR))
def rampa(n): return np.linspace(0,1,n,endpoint=False)[:,None]
def trocar(y,t0,t1,seg,xf=0.006):
    """Troca y[t0:t1] por seg (pode ter outra duração), com fusão de xf s nas duas pontas."""
    a,b,n=i(t0),i(t1),i(xf); seg=seg.copy()
    r=rampa(n)
    seg[:n]=seg[:n]*r+y[a:a+n]*(1-r)            # entrada: original -> trecho novo
    seg[-n:]=seg[-n:]*(1-r)+y[b-n:b]*r          # saída: trecho novo -> original
    return np.concatenate([y[:a],seg,y[b:]])
def calar(y,t0,t1,fade=0.005,db=-34):
    a,b,n=i(t0),i(t1),i(fade); g=np.ones(len(y)); k=10**(db/20)
    g[a:a+n]=np.linspace(1,k,n); g[a+n:b-n]=k; g[b-n:b]=np.linspace(k,1,n)
    return y*g[:,None]
def abafar(y,t0,t1,fc,xf=0.008,ordem=6):
    a,b,n=i(t0),i(t1),i(xf); m=i(0.05)
    sos=butter(ordem,fc,btype="low",fs=SR,output="sos")
    filt=sosfiltfilt(sos,y[a-m:b+m],axis=0)[m:-m]
    return trocar(y,t0,t1,filt,xf)
def pausa(y,t,delta,xf=0.012):
    """delta>0: insere delta s de ambiente em t (repete o que vem antes); delta<0: tira."""
    a=i(t); d=i(abs(delta)); n=i(xf)
    if d==0: return y
    if delta>0:
        ins=y[a-d-n:a].copy(); r=rampa(n)
        ins[:n]=ins[:n]*r+y[a:a+n][::1]*0+y[a-n:a]*(1-r) if False else ins[:n]
        out=np.concatenate([y[:a],ins[n:],y[a:]])
        # fusão no ponto de emenda
        out[a-n:a]=y[a-n:a]*(1-r)+ins[:n]*r if False else out[a-n:a]
        return out
    else:
        r=rampa(n); out=np.concatenate([y[:a],y[a+d:]]); out[a-n:a]=y[a-n:a]*(1-r)+y[a+d-n:a+d]*r; return out
def ganho_igual(seg,ref):
    rs=np.sqrt((seg**2).mean()); rr=np.sqrt((ref**2).mean()); return seg*(rr/max(rs,1e-9))
def fechar(y,n0): 
    # devolve à duração original cortando/pondo no fim
    if len(y)>n0: return y[:n0]
    return np.concatenate([y,np.zeros((n0-len(y),y.shape[1]))])
rel={}
# ---- H: "jandar" -> "jantar" (tira a voz do fim da oclusão) x2
y=ler("H"); n0=len(y)
y=calar(y,6.497,6.553); y=calar(y,20.452,20.506)
sf.write(os.path.join(S,"voz","H-fix.wav"),fechar(y,n0),SR,subtype="PCM_16")
# ---- M: "flanta" -> "planta" (cala o chiado do f; fica só o estalo final)
y=ler("M"); n0=len(y)
y=calar(y,1.698,1.786,fade=0.004,db=-40)
sf.write(os.path.join(S,"voz","M-fix.wav"),fechar(y,n0),SR,subtype="PCM_16")
# ---- L: "churrosqueira" -> "churrasqueira" (vogal 'a' doada de "mostrar a"), "caminha" -> "caminho" (abafa a vogal final)
y=ler("L"); n0=len(y)
y=abafar(y,15.815,15.985,820)
doador=y[i(1.995):i(2.100)].copy(); alvo=y[i(2.335):i(2.440)]
y=trocar(y,2.335,2.440,ganho_igual(doador,alvo)*0.95,xf=0.010)
sf.write(os.path.join(S,"voz","L-fix.wav"),fechar(y,n0),SR,subtype="PCM_16")
# ---- I: "temar" -> "tomar" (abafa a vogal), "churrosqueira" (vogal 'a' doada de "imagina")
y=ler("I"); n0=len(y)
doador=y[i(8.100):i(8.210)].copy(); alvo=y[i(11.970):i(12.080)]
y=trocar(y,11.970,12.080,ganho_igual(doador,alvo)*0.95,xf=0.010)
y=abafar(y,8.306,8.378,1050,xf=0.005)
sf.write(os.path.join(S,"voz","I-fix.wav"),fechar(y,n0),SR,subtype="PCM_16")
# ---- K: "parinha" -> "prainha" (leva o 'r' para antes do 'a')
y=ler("K"); n0=len(y)
a_ini=y[i(11.980):i(12.006)].copy(); r=y[i(12.132):i(12.156)].copy(); a_resto=y[i(12.006):i(12.132)].copy()
n=i(0.004); rp=rampa(n)
def cola(x,z):
    o=np.concatenate([x[:-n], x[-n:]*(1-rp)+z[:n]*rp, z[n:]]); return o
novo=cola(cola(a_ini*0.8,r),a_resto)
seg=np.concatenate([novo,np.zeros((i(12.156)-i(11.980)-len(novo),2))]) if len(novo)<i(12.156)-i(11.980) else novo
# emenda a->i com fusão longa (pseudo-ditongo de 30 ms)
m=i(0.030); rm=rampa(m); fim=i(12.156)
trecho=np.concatenate([y[:i(11.980)],novo])
cauda=y[fim-m:]                      # começa 30 ms antes do 'i' (dentro do r original) 
trecho[-m:]=trecho[-m:]*(1-rm)+y[fim:fim+m]*rm
y=np.concatenate([trecho,y[fim+m:]])
d=n0-len(y)
if d>0: y=np.concatenate([y[:i(14.5)],y[i(14.5)-d:i(14.5)],y[i(14.5):]])
sf.write(os.path.join(S,"voz","K-fix.wav"),fechar(y,n0),SR,subtype="PCM_16"); rel["K"]=len(y)-n0
# ---- O: "suítas" -> "suítes" (vogal 'i' doada da sílaba tônica)
y=ler("O"); n0=len(y)
doador=y[i(13.385):i(13.455)].copy(); alvo=y[i(13.600):i(13.690)]
y=trocar(y,13.600,13.690,ganho_igual(doador,alvo),xf=0.008)
y=np.concatenate([y[:i(13.95)],y[i(13.95)-i(0.020):i(13.95)],y[i(13.95):]])   # devolve os 20 ms na pausa
sf.write(os.path.join(S,"voz","O-fix.wav"),fechar(y,n0),SR,subtype="PCM_16")
print("ok", rel)
