# Refaz as duas emendas que deixaram estalo: preenche com ambiente em fusão (sem corte seco).
import sys, os, numpy as np, soundfile as sf
S=sys.argv[1]; SR=48000; i=lambda t:int(round(t*SR))
def fusao(a,b):                      # potência constante, a some e b entra
    n=len(a); x=np.linspace(0,np.pi/2,n)[:,None]; return a*np.cos(x)+b*np.sin(x)
def inserir(y,t,d,de,xf=0.030):      # insere d s de ambiente (tirado de 'de') no instante t
    n,x=i(d),i(xf); pad=y[i(de):i(de)+n+2*x].copy(); T=i(t)
    return np.concatenate([y[:T-x], fusao(y[T-x:T],pad[:x]), pad[x:-x], fusao(pad[-x:],y[T:T+x]), y[T+x:]])
def cortar(y,a,b,xf=0.012):
    A,B,x=i(a),i(b),i(xf); return np.concatenate([y[:A-x], fusao(y[A-x:A],y[B-x:B]), y[B:]])
# K: tira "parinha e" (11,935–12,800) e devolve o tempo logo depois da frase, com ambiente da própria piscina
y,_=sf.read(os.path.join(S,"a48","K.wav")); n0=len(y)
pad_de=15.00                                   # trecho estável do ambiente (medido: -36 a -39 dB)
y2=inserir(y,13.62,0.865,pad_de)               # primeiro insere (tempos ainda originais)...
y2=cortar(y2,11.935,12.800)                    # ...depois corta a palavra
assert len(y2)==n0, (len(y2),n0); sf.write(os.path.join(S,"voz","K8.wav"),y2,SR,subtype="PCM_16")
# L: encurta o ditongo de "vem" (12,893–12,938) e devolve os 45 ms na pausa seguinte
y,_=sf.read(os.path.join(S,"voz","L-fix.wav")); n0=len(y)
y2=inserir(y,13.80,0.045,13.70,xf=0.008); y2=cortar(y2,12.893,12.938,xf=0.010)
assert len(y2)==n0; sf.write(os.path.join(S,"voz","L3.wav"),y2,SR,subtype="PCM_16")
def salto(arq,pontos):
    y,sr=sf.read(os.path.join(S,arq)); m=y.mean(1); d=np.abs(np.diff(m))
    for t in pontos:
        a=int((t-0.04)*sr); b=int((t+0.04)*sr); viz=d[int((t-0.15)*sr):int((t+0.15)*sr)]
        print(f"  {arq} {t:7.3f}s  salto max={d[a:b].max():.4f}  razao={d[a:b].max()/(np.percentile(viz,99)+1e-6):.1f}")
salto("voz/K8.wav",[11.935,12.755,13.62]); salto("voz/L3.wav",[12.893,13.755,13.80])
# varredura geral: maior salto isolado do arquivo todo, comparado com o original
for novo,orig in [("voz/K8.wav","a48/K.wav"),("voz/L3.wav","a48/L.wav"),("voz/H2.wav","a48/H.wav"),("voz/I-fix.wav","a48/I.wav"),("voz/O-fix.wav","a48/O.wav"),("voz/M-fix.wav","a48/M.wav")]:
    r=[]
    for arq in (novo,orig):
        y,sr=sf.read(os.path.join(S,arq)); m=y.mean(1); d=np.abs(np.diff(m)); k=int(0.02*sr)
        loc=np.array([np.percentile(d[j:j+k],95) for j in range(0,len(d)-k,k)])+2e-4
        pk=np.array([d[j:j+k].max() for j in range(0,len(d)-k,k)]); viz=np.minimum(np.roll(loc,1),np.roll(loc,-1))
        q=pk/np.maximum(loc,viz); r.append((round(float(q.max()),1), round(float(np.argmax(q)*0.02),2)))
    print(f"  {novo}: pior estalo razão {r[0][0]} em {r[0][1]}s  | original: {r[1][0]} em {r[1][1]}s")
# K9: só o corte de "parinha e" (0,875 s = 21 quadros); a imagem perde os mesmos 21 quadros na montagem
y,_=sf.read(os.path.join(S,"a48","K.wav")); y2=cortar(y,11.935,12.810); assert len(y)-len(y2)==42000
sf.write(os.path.join(S,"voz","K9.wav"),y2,SR,subtype="PCM_16"); salto("voz/K9.wav",[11.935])
