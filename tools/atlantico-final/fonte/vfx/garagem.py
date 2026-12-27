# Reescreve "SONEGO" por cima do "SOMEGO" na cena da garagem (bruto D, quadros 240-407).
import sys, os, json, cv2, numpy as np
S=sys.argv[1]; sys.path.insert(0,os.path.join(S,"vfx")); import logo as L
arq=json.load(open(os.path.join(S,"arquivos.json")))
Q0,Q1=240,408
cap=cv2.VideoCapture(os.environ.get("SOFIA_BRUTOS", os.path.expanduser("~/Downloads")).rstrip("/\\") + "/"+arq["D"]); cap.set(cv2.CAP_PROP_POS_FRAMES,Q0)
quadros=[cap.read()[1] for _ in range(Q0,Q1)]
N=len(quadros)
def medir(f,perto=None,raio=None):
    d=L.detectar(f,perto,raio)
    if d is None: return None
    sp=L.separar(d["logo"],d["bbox"])
    if sp is None: return None
    ic,pa,ct=sp; cx,cy,w,h,ang=L.retangulo(pa)
    x0,y0,x1,y1=d["bbox"]
    return dict(d=d,ic=ic,pa=pa,r=(cx,cy,w,h,ang),bb=(x0,y0,x1,y1))
# 1a passada
m=[medir(f) for f in quadros]
def boa(x):
    if x is None: return False
    cx,cy,w,h,ang=x["r"]; x0,y0,x1,y1=x["bb"]; bw=x1-x0+1; bh=y1-y0+1
    return 4.2<w/max(h,1e-3)<9 and abs(ang)<14 and 0.75<bw/max(bh,1)<2.0 and w>0.75*bw
ok=np.array([boa(x) for x in m])
# trajetória prevista por interpolação das boas, tirando saltos
idx=np.arange(N)
def interp(vals):
    return np.interp(idx, idx[ok], np.array(vals)[ok])
cx=np.array([x["r"][0] if x else np.nan for x in m]); cy=np.array([x["r"][1] if x else np.nan for x in m])
ww=np.array([x["r"][2] if x else np.nan for x in m])
for _ in range(3):  # remove saltos em relação à mediana móvel
    px,py=interp(cx),interp(cy)
    med=lambda a: np.array([np.median(a[max(0,i-4):i+5]) for i in range(N)])
    dist=np.hypot(cx-med(px),cy-med(py)); lim=np.maximum(14,0.5*np.nan_to_num(interp(ww)))
    ok&=~(dist>lim)
print("quadros bons na 1a passada:",int(ok.sum()),"de",N)
# 2a passada: procura perto do previsto
px,py,pw=interp(cx),interp(cy),interp(ww)
for i in range(N):
    if ok[i]: continue
    x=medir(quadros[i],(px[i],py[i]-0.35*pw[i]),max(18,0.95*pw[i]))
    if boa(x) and np.hypot(x["r"][0]-px[i],x["r"][1]-py[i])<max(14,0.5*pw[i]):
        m[i]=x; ok[i]=True
print("depois da 2a passada:",int(ok.sum()))
def pela_caixa(f,pc,raio,ang):
    d=L.detectar(f,pc,raio)
    if d is None: return None
    x0,y0,x1,y1=d["bbox"]; w=x1-x0+1; hh=y1-y0+1
    if not (0.85<w/max(hh,1)<1.9): return None
    h=w/6.33
    return ((x0+x1)/2.0, y1-h/2.0+0.5, float(w), float(h), ang)
px,py,pw=interp(cx),interp(cy),interp(ww)
angs=np.array([x["r"][4] if (x and ok[i]) else np.nan for i,x in enumerate(m)]); pa_=np.interp(idx,idx[ok],angs[ok])
extra={}
for i in range(N):
    if ok[i]: continue
    r=pela_caixa(quadros[i],(px[i],py[i]-0.35*pw[i]),max(20,1.0*pw[i]),float(pa_[i]))
    if r and np.hypot(r[0]-px[i],r[1]-py[i])<max(16,0.6*pw[i]) and 0.6<r[2]/max(pw[i],1)<1.6:
        extra[i]=r
print("recuperados pela caixa:",len(extra))
ok2=ok.copy()
for i in extra: ok2[i]=True
par=np.array([ (x["r"] if (x and ok[i]) else (extra[i] if i in extra else [np.nan]*5)) for i,x in enumerate(m)])
ok_orig=ok; ok=ok2
P=np.stack([np.interp(idx,idx[ok],par[ok,k]) for k in range(5)],1)
# suaviza tamanho e ângulo (posição fica como medida: precisa colar no tecido)
def suav(a,k):
    out=a.copy()
    for i in range(N): out[i]=np.mean(a[max(0,i-k):i+k+1])
    return out
P[:,2]=suav(P[:,2],3); P[:,3]=suav(P[:,3],3); P[:,4]=suav(P[:,4],4)
P[:,0]=suav(P[:,0],1); P[:,1]=suav(P[:,1],1)
conf=np.zeros(N,bool)
for i in range(N):
    conf[i]=ok[i]
cores=[]
for i,x in enumerate(m):
    if x is not None and ok_orig[i]:
        px_=quadros[i][x["ic"]>0].astype(np.float32); lum=px_.mean(1)
        cores.append(np.median(px_[lum>=np.percentile(lum,75)],axis=0))
    else: cores.append([np.nan]*3)
cores=np.array(cores,np.float32)
COR=np.stack([np.interp(idx,idx[ok_orig],cores[ok_orig,k]) for k in range(3)],1)
for k in range(3): COR[:,k]=suav(COR[:,k],4)
molde=np.clip(np.load(os.path.join(S,"vfx","SONEGO-molde.npy")),0,1)
MW,MH=(molde.shape[1]-80)/4.0,(molde.shape[0]-80)/4.0   # medidas da palavra no molde (px do bruto L)
saida=os.path.join(S,"vfx","D-gar"); os.makedirs(saida,exist_ok=True)
rel=[]; SIG=[]
for i,f in enumerate(quadros):
    cxi,cyi,w,h,ang=P[i]
    out=f.copy()
    if w<30 or not conf[i]:   # palavra ilegível nesse tamanho (ou rastro incerto): fica como está
        cv2.imwrite(os.path.join(saida,f"{i:04d}.png"),out); rel.append((i,"pequeno",w)); continue
    hsv=cv2.cvtColor(f,cv2.COLOR_BGR2HSV); V=hsv[...,2].astype(np.float32)
    # máscara da palavra antiga: retângulo girado com folga
    rect=((float(cxi),float(cyi)),(float(w*1.12+4),float(h*1.42+3)),float(ang))
    caixa=cv2.boxPoints(rect).astype(np.int32)
    zona=np.zeros(f.shape[:2],np.uint8); cv2.fillConvexPoly(zona,caixa,255)
    azul=cv2.inRange(hsv,(104,110,35),(130,255,255))
    viz=cv2.blur(np.where(azul>0,V,0).astype(np.float32),(31,31))/np.maximum(cv2.blur((azul>0).astype(np.float32),(31,31)),1e-3)
    claro=((V-viz>14)&(zona>0)).astype(np.uint8)*255
    claro=cv2.dilate(claro,np.ones((5,5),np.uint8))&cv2.dilate(zona,np.ones((5,5),np.uint8))
    limpo=cv2.inpaint(f,claro,4,cv2.INPAINT_TELEA)
    # cor e força do branco original neste quadro
    orig_alfa=np.clip((V-viz)/np.maximum(255-viz,1),0,1)
    forca=float(np.percentile(orig_alfa[(zona>0)],97)) if (zona>0).sum()>20 else 0.5
    cor=COR[i]
    # molde -> quadro
    s=w/MW/4.0*1.0; sh=h/MH/4.0
    esc=(s+sh)/2
    A=cv2.getRotationMatrix2D((molde.shape[1]/2,molde.shape[0]/2),-ang,1.0)
    A=np.vstack([A,[0,0,1]]); Sx=np.diag([s,esc,1.0])
    T1=np.array([[1,0,-molde.shape[1]/2],[0,1,-molde.shape[0]/2],[0,0,1.]]); T2=np.array([[1,0,cxi],[0,1,cyi],[0,0,1.]])
    R=np.array([[np.cos(np.radians(ang)),-np.sin(np.radians(ang)),0],[np.sin(np.radians(ang)),np.cos(np.radians(ang)),0],[0,0,1.]])
    Mx=(T2@R@Sx@T1)[:2]
    alfa=cv2.warpAffine(molde,Mx,(f.shape[1],f.shape[0]),flags=cv2.INTER_AREA)
    # desfoque para casar com a nitidez do quadro: mesma energia de borda da palavra original
    cinza=lambda im: cv2.cvtColor(im.astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32)
    zl=cv2.dilate(zona,np.ones((3,3),np.uint8))>0
    e_orig=float(np.percentile(np.abs(cv2.Laplacian(cinza(f),cv2.CV_32F))[zl],92))
    melhor=(1e9,alfa,0)
    for sg in [0,0.4,0.7,1.0,1.3,1.6,2.0,2.4,2.9,3.4,4.0,4.7,5.5,6.5]:
        a=cv2.GaussianBlur(alfa,(0,0),sg) if sg>0 else alfa
        c=limpo.astype(np.float32)*(1-a[...,None])+cor[None,None,:]*a[...,None]
        e=float(np.percentile(np.abs(cv2.Laplacian(cinza(c.clip(0,255)),cv2.CV_32F))[zl],92))
        if abs(e-e_orig)<melhor[0]: melhor=(abs(e-e_orig),a,sg)
    SIG.append(melhor[2])
    alfa=np.clip(melhor[1],0,1)[...,None]
    out=(limpo.astype(np.float32)*(1-alfa)+cor[None,None,:]*alfa).clip(0,255).astype(np.uint8)
    cv2.imwrite(os.path.join(saida,f"{i:04d}.png"),out); rel.append((i,"ok",round(float(w),1),melhor[2] if len(melhor)>2 else 0))
json.dump([list(map(float,p)) for p in P],open(os.path.join(S,"vfx","D-gar-rastro.json"),"w"))
print("pequenos:",sum(1 for r in rel if r[1]=="pequeno"),"| feitos:",sum(1 for r in rel if r[1]=="ok"))
print("desfoques:",[SIG[k] for k in range(0,len(SIG),6)])
print("larguras:",[round(float(P[i,2])) for i in range(0,N,12)])
# folha de conferência: antes/depois ampliado
cel=[]
for i in [56,62,68,70,72,74,75,76,77,78,79,80,82,90]:
    cxi,cyi,w,h,ang=P[i]; r=int(max(40,w*0.9)); x0=int(max(0,cxi-r)); y0=int(max(0,cyi-r*0.9)); x1=int(min(1280,cxi+r)); y1=int(min(720,cyi+r*0.5))
    a=quadros[i][y0:y1,x0:x1]; b=cv2.imread(os.path.join(saida,f"{i:04d}.png"))[y0:y1,x0:x1]
    a=cv2.resize(a,(300,210),interpolation=cv2.INTER_CUBIC); b=cv2.resize(b,(300,210),interpolation=cv2.INTER_CUBIC)
    cv2.putText(a,f"{(Q0+i)/24:.2f}s antes",(4,16),cv2.FONT_HERSHEY_SIMPLEX,0.5,(0,255,255),1); cv2.putText(b,"depois",(4,16),cv2.FONT_HERSHEY_SIMPLEX,0.5,(0,255,255),1)
    cel.append(np.vstack([a,b]))
while len(cel)%7: cel.append(np.zeros_like(cel[0]))
cv2.imwrite(os.path.join(S,"vfx","D-gar-conferir.jpg"),np.vstack([np.hstack(cel[i:i+7]) for i in range(0,len(cel),7)]),[cv2.IMWRITE_JPEG_QUALITY,88])
