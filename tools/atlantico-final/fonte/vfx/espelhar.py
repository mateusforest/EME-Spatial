# Espelha a abertura do apartamento (bruto H, 0 a 11,25 s) para virar o final 01 e desespelha o logo da camisa.
import sys, os, json, cv2, numpy as np
S=sys.argv[1]; sys.path.insert(0,os.path.join(S,"vfx")); import logo as L
arq=json.load(open(os.path.join(S,"arquivos.json")))
Q0,Q1=0,270
cap=cv2.VideoCapture(os.environ.get("SOFIA_BRUTOS", os.path.expanduser("~/Downloads")).rstrip("/\\") + "/"+arq["H"]); quadros=[cap.read()[1] for _ in range(Q1)]
saida=os.path.join(S,"vfx","H-esp"); os.makedirs(saida,exist_ok=True)
W=quadros[0].shape[1]; ant=None; falhas=[]; caixas=[]
for k,f in enumerate(quadros):
    d=L.detectar(f) if ant is None else (L.detectar(f,ant,90) or L.detectar(f))
    esp=np.ascontiguousarray(f[:,::-1])
    ok=False
    if d is not None:
        x0,y0,x1,y1=d["bbox"]; bw,bh=x1-x0+1,y1-y0+1
        if 14<bw<140 and 0.7<bw/bh<2.2 and (ant is None or np.hypot((x0+x1)/2-ant[0],(y0+y1)/2-ant[1])<60):
            ok=True; ant=((x0+x1)/2,(y0+y1)/2)
    if not ok:
        falhas.append(k); cv2.imwrite(os.path.join(saida,f"{k:04d}.png"),esp); continue
    caixas.append((k,x0,y0,x1,y1))
    V,viz=d["V"],d["viz"]; logo=d["logo"]
    gordo=cv2.dilate(logo,np.ones((7,7),np.uint8))
    vw=float(np.percentile(V[logo>0],92)); base=float(viz[logo>0].mean())
    alfa=np.clip((V-viz)/max(vw-base,8),0,1)*(gordo>0)
    px=f[logo>0].astype(np.float32); lum=px.mean(1); cor=np.median(px[lum>=np.percentile(lum,70)],axis=0)
    m=6; X0,Y0,X1,Y1=max(0,x0-m),max(0,y0-m),min(W-1,x1+m),min(f.shape[0]-1,y1+m)
    # apaga o logo espelhado
    mesp=np.ascontiguousarray(cv2.dilate(logo,np.ones((9,9),np.uint8))[:,::-1])
    limpo=cv2.inpaint(esp,mesp,4,cv2.INPAINT_TELEA)
    # cola o logo na orientação certa, no lugar espelhado
    a=alfa[Y0:Y1+1,X0:X1+1][...,None]
    ex0=W-1-X1; reg=limpo[Y0:Y1+1,ex0:ex0+(X1-X0+1)].astype(np.float32)
    limpo[Y0:Y1+1,ex0:ex0+(X1-X0+1)]=(reg*(1-a)+cor[None,None,:]*a).clip(0,255).astype(np.uint8)
    cv2.imwrite(os.path.join(saida,f"{k:04d}.png"),limpo)
print("quadros:",len(quadros),"falhas:",len(falhas),falhas[:30])
print("caixa típica:",caixas[len(caixas)//2])
cel=[]
for k in [5,60,120,180,240,265]:
    c=[c for c in caixas if c[0]==k]
    if not c: continue
    _,x0,y0,x1,y1=c[0]; r=70; cx=W-1-(x0+x1)//2; cy=(y0+y1)//2
    o=quadros[k][cy-50:cy+50,(x0+x1)//2-r:(x0+x1)//2+r]; e=cv2.imread(os.path.join(saida,f"{k:04d}.png")); n=e[cy-50:cy+50,cx-r:cx+r]
    o=cv2.resize(o,(420,300),interpolation=cv2.INTER_CUBIC); n=cv2.resize(n,(420,300),interpolation=cv2.INTER_CUBIC)
    cv2.putText(o,f"q{k} original",(4,16),cv2.FONT_HERSHEY_SIMPLEX,0.5,(0,255,255),1); cv2.putText(n,"espelhado+logo",(4,16),cv2.FONT_HERSHEY_SIMPLEX,0.5,(0,255,255),1)
    cel.append(np.vstack([o,n]))
inteiro=cv2.resize(cv2.imread(os.path.join(saida,"0120.png")),(840,472))
cv2.imwrite(os.path.join(S,"vfx","H-esp-conferir.jpg"),np.hstack(cel),[cv2.IMWRITE_JPEG_QUALITY,88]); cv2.imwrite(os.path.join(S,"vfx","H-esp-quadro.jpg"),inteiro,[cv2.IMWRITE_JPEG_QUALITY,86])
