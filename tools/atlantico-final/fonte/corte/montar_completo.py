# Monta o filme completo da Sofia: python -I montar.py PASTA_TRAB FFMPEG SAIDA
import sys,os,subprocess,cv2,numpy as np,soundfile as sf
T,FF,OUT=sys.argv[1:4]; SEG=T+"/filme/seg"; F=T+"/corte/final/"; L="C:/Users/mateu/Documents/eme-spatial/.claude/previas/sofia-final/lote-2/"
A="C:/Users/mateu/Downloads/video-79081c2d-76b7-4797-badb-47fa335bfdba.mp4"; SR=48000
ENC=["-an","-c:v","libx264","-preset","veryfast","-crf","10","-pix_fmt","yuv420p","-r","24"]
def run(a): subprocess.run(a,check=True)
def audio(src,a,b):
    w=SEG+"/_t.wav"; run([FF,"-v","error","-y","-ss",f"{a}","-t",f"{b-a}","-i",src,"-vn","-ac","2","-ar",str(SR),w]); y,_=sf.read(w); return y
def lufs(y):
    w=SEG+"/_m.wav"; sf.write(w,y,SR); r=subprocess.run([FF,"-hide_banner","-i",w,"-af","ebur128","-f","null","-"],capture_output=True,text=True).stderr
    return float(r[r.rindex("Summary:"):].split("I:")[1].split("LUFS")[0])
def video(k,src,a,b,vf=None):
    o=f"{SEG}/{k}.mp4"; run([FF,"-v","error","-y","-ss",f"{a}","-t",f"{b-a}","-i",src,"-vf",(vf or "null")+",scale=1280:720,setsar=1"]+ENC+[o]); return o
def polo(src,o):                              # fachada: polo azul-marinho -> azul-royal das outras tomadas
    cap=cv2.VideoCapture(src); p=subprocess.Popen([FF,"-v","error","-y","-f","rawvideo","-pix_fmt","bgr24","-s","1280x720","-r","24","-i","-"]+ENC+[o],stdin=subprocess.PIPE); ant=None
    while True:
        ok,f=cap.read()
        if not ok: break
        f=cv2.resize(f,(1280,720),interpolation=cv2.INTER_AREA); hsv=cv2.cvtColor(f,cv2.COLOR_BGR2HSV).astype(np.float32)
        m=((hsv[...,0]>100)&(hsv[...,0]<124)&(hsv[...,1]>95)&(hsv[...,2]>12)&(hsv[...,2]<150)).astype(np.uint8)
        m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((7,7),np.uint8)); n,lab,st,cen=cv2.connectedComponentsWithStats(m)
        best=None
        for i in range(1,n):
            x,y,w,h,ar=st[i]
            if ar<250: continue
            yy=max(0,y-int(0.45*h)-6); faixa=hsv[yy:y,x+w//4:x+3*w//4]      # acima da polo tem pele/cabelo
            pele=((faixa[...,0]<22)&(faixa[...,1]>40)&(faixa[...,2]>70)).mean() if faixa.size else 0
            nota=ar*(0.2+pele)*(1.0 if ant is None else 1/(1+np.hypot(*(cen[i]-ant))/200))
            if best is None or nota>best[0]: best=(nota,i)
        if best:
            i=best[1]; ant=cen[i]; c0=(lab==i).astype(np.uint8); kk=max(5,int(0.24*st[i][2]))
            ab=cv2.morphologyEx(c0,cv2.MORPH_OPEN,np.ones((1,kk),np.uint8))      # tira o que é estreito (coluna do prédio)
            n2,l2,s2,_=cv2.connectedComponentsWithStats(ab)
            if n2>1: ab=(l2==1+np.argmax(s2[1:,4])).astype(np.uint8)
            rr=np.where(ab.any(axis=1))[0]; hp=rr[-1]-rr[0];
            topo=np.where(ab.any(axis=1))[0][0]; resto=c0&(1-ab); n3,l3,s3,_=cv2.connectedComponentsWithStats(resto)
            for j in range(1,n3):                                        # devolve as sobras da polo; fica fora o que sobe acima dela (coluna)
                if s3[j][1]>=topo-10: ab|=(l3==j).astype(np.uint8)
                else:
                    xs=np.where(ab.any(axis=0))[0]; reg=hsv[max(0,topo-int(0.5*st[i][3])):topo,xs[0]:xs[-1]+1]
                    pl=((reg[...,0]<22)&(reg[...,1]>40)&(reg[...,2]>70)); cols=np.where(pl.any(axis=0))[0]
                    if len(cols):
                        cx=xs[0]+np.average(np.arange(pl.shape[1]),weights=pl.sum(axis=0)); meia=max(cx-xs[0],xs[-1]-cx)*1.04
                        X=np.arange(1280)[None,:]; Y=np.arange(720)[:,None]; inc=abs(X-cx)/meia          # ombro desce do pescoço para fora
                        ab|=((l3==j)&(abs(X-cx)<=meia)&(Y>=topo-np.where(inc<0.36,0.20,0.0)*hp)).astype(np.uint8)
            c0=ab
            mk=cv2.dilate(c0,np.ones((5,5),np.uint8))
            mk=cv2.GaussianBlur(mk.astype(np.float32),(0,0),2.2)[...,None]
            alvo=hsv.copy(); alvo[...,0]=114.5; alvo[...,1]=np.clip(hsv[...,1]*1.18+18,0,255); alvo[...,2]=np.clip(hsv[...,2]*2.25+22,0,255)
            novo=cv2.cvtColor(alvo.astype(np.uint8),cv2.COLOR_HSV2BGR).astype(np.float32); f=(f*(1-mk)+novo*mk).astype(np.uint8)
        p.stdin.write(f.tobytes())
    p.stdin.close(); p.wait()
segs=[]   # (video, audio)
polo(A,SEG+"/1.mp4"); segs.append((SEG+"/1.mp4",audio(A,0,10.0417)))
segs.append((video(2,F+"0.mp4",6.0,21.4583),audio(F+"0.mp4",6.0,21.4583)))
segs.append((video(3,F+"1.mp4",0,12.25),audio(F+"1.mp4",0,12.25)))
liv=L+"continuo-living-sacada-v1-cortado.mp4"; y=audio(liv,0,13.7917)
a1=audio(F+"3.mp4",15.90,19.10); a2=audio(F+"3.mp4",19.30,21.50)      # "Agora imagina tomar o primeiro café do dia aqui" / "E logo ali fica a churrasqueira"
for vo,t in ((a1,6.05),(a2,9.20)):
    k=int(0.05*SR); vo=vo.copy(); vo[:k]*=np.linspace(0,1,k)[:,None]; vo[-k:]*=np.linspace(1,0,k)[:,None]; i=int(t*SR); y[i:i+len(vo)]*=0.5; y[i:i+len(vo)]+=vo[:len(y)-i]
segs.append((video(4,liv,0,13.7917),y))
lar=L+"continuo-lareira-cozinha-v1.mp4"; segs.append((video(5,lar,0,12.4167),audio(lar,0,12.4167)*10**(-1.5/20)))
segs.append((video(6,F+"3.mp4",30.625,45.9583),audio(F+"3.mp4",30.625,45.9583)))
segs.append((video(7,F+"4.mp4",0,23.9167),audio(F+"4.mp4",0,23.9167)))
segs.append((video(8,F+"4.mp4",23.9167,27.6667,"setpts=PTS*1.3333,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:vsbmc=1"),audio(F+"4.mp4",23.9167,28.9167)))
segs.append((video(9,F+"5.mp4",22.75,30.25),audio(F+"5.mp4",22.75,30.25)))
g=-16-lufs(segs[0][1]); segs[0]=(segs[0][0],segs[0][1]*10**(g/20)); print("ganho fachada",round(g,1))
faixa=[]; pos=0; marcas=[]
for v,y in segs:
    n=int(cv2.VideoCapture(v).get(7)); y=y[:n*2000]; y=np.vstack([y,np.zeros((n*2000-len(y),2))]); k=int(0.04*SR); y[:k]*=np.linspace(0,1,k)[:,None]; y[-k:]*=np.linspace(1,0,k)[:,None]
    faixa.append(y); marcas.append(round(pos/24,2)); pos+=n
y=np.vstack(faixa); k=int(0.6*SR); y[-k:]*=np.linspace(1,0,k)[:,None]; sf.write(SEG+"/faixa.wav",y,SR,subtype="PCM_24")
open(SEG+"/lista.txt","w").write("".join(f"file '{os.path.basename(v)}'\n" for v,_ in segs))
run([FF,"-v","error","-y","-f","concat","-safe","0","-i",SEG+"/lista.txt","-i",SEG+"/faixa.wav","-map","0:v","-map","1:a","-vf",f"fade=out:st={pos/24-0.6}:d=0.6",
     "-af","alimiter=limit=-1.5dB:level=false","-c:v","libx264","-preset","slow","-crf","19","-pix_fmt","yuv420p","-r","24","-c:a","aac","-b:a","160k","-movflags","+faststart",OUT])
print("inícios dos trechos (s):",marcas,"| total",round(pos/24,2),"s")

# ---- filmes da página (mesmos trechos, agrupados como a visita toca) ----
if os.environ.get("PAGINA"):
    P=os.environ["PAGINA"]; import json
    extra=(video(10,F+"5.mp4",22.75,37.6667),audio(F+"5.mp4",22.75,37.6667))
    grupos={"0":[segs[0],segs[1]],"2":[segs[3],segs[4],segs[5]],"4":[segs[6],segs[7]],"5":[extra]}; info={}
    for k,gs in grupos.items():
        fx=[]; ini=[]; pos=0
        for v,y in gs:
            n=int(cv2.VideoCapture(v).get(7)); y=y[:n*2000]; y=np.vstack([y,np.zeros((n*2000-len(y),2))]); q=int(0.04*SR); y=y.copy(); y[:q]*=np.linspace(0,1,q)[:,None]; y[-q:]*=np.linspace(1,0,q)[:,None]
            fx.append(y); ini.append(round(pos/24,3)); pos+=n
        y=np.vstack(fx); q=int(0.3*SR); y[-q:]*=np.linspace(1,0,q)[:,None]; g=-16-lufs(y); sf.write(SEG+f"/p{k}.wav",y,SR,subtype="PCM_24")
        open(SEG+f"/p{k}.txt","w").write("".join(f"file '{os.path.basename(v)}'\n" for v,_ in gs))
        run([FF,"-v","error","-y","-f","concat","-safe","0","-i",SEG+f"/p{k}.txt","-i",SEG+f"/p{k}.wav","-map","0:v","-map","1:a","-af",f"volume={g:.2f}dB,alimiter=limit=-1.6dB:level=false:attack=3:release=80:asc=1,aresample=48000",
             "-c:v","libx264","-preset","slow","-crf","20","-profile:v","high","-level","4.0","-pix_fmt","yuv420p","-x264-params","keyint=48:min-keyint=12","-color_primaries","bt709","-color_trc","bt709","-colorspace","bt709","-r","24",
             "-c:a","aac","-b:a","128k","-ar","48000","-ac","2","-frames:v",str(pos),"-movflags","+faststart",P+f"/{k}.mp4"])
        info[k]=dict(inicios=ini,dur=round(pos/24,3),ganho=round(g,2),mb=round(os.path.getsize(P+f"/{k}.mp4")/1e6,2)); print(k,info[k])
    json.dump(info,open(SEG+"/pagina.json","w"))
