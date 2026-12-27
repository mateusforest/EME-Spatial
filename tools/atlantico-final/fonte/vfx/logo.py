# Rastreia o logo branco (ícone S + palavra) na camisa azul, quadro a quadro.
import cv2, numpy as np

def mascara_camisa(f):
    hsv=cv2.cvtColor(f,cv2.COLOR_BGR2HSV)
    azul=cv2.inRange(hsv,(104,110,35),(130,255,255))
    return azul, hsv

def detectar(f, perto=None, raio=None):
    """Devolve dict com máscara do logo inteiro, do ícone e da palavra; None se não achar."""
    h,w=f.shape[:2]
    azul,hsv=mascara_camisa(f)
    cheio=cv2.morphologyEx(azul,cv2.MORPH_CLOSE,np.ones((25,25),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(cheio)
    if n<2: return None
    k=1+np.argmax(st[1:,cv2.CC_STAT_AREA])
    if st[k,cv2.CC_STAT_AREA]<1500: return None
    camisa=(lab==k).astype(np.uint8)*255
    dentro=cv2.erode(camisa,np.ones((7,7),np.uint8))
    V=hsv[...,2].astype(np.float32); Sx=hsv[...,1].astype(np.float32)
    # branco = bem mais claro que o azul em volta e pouco saturado
    viz=cv2.blur(np.where(azul>0,V,0).astype(np.float32),(31,31))/np.maximum(cv2.blur((azul>0).astype(np.float32),(31,31)),1e-3)
    br=((V-viz>38)&(Sx<150)&(dentro>0)&(azul==0)).astype(np.uint8)*255
    if perto is not None:
        m=np.zeros_like(br); cv2.circle(m,(int(perto[0]),int(perto[1])),int(raio),255,-1); br&=m
    if int((br>0).sum())<10: return None
    # junta as letras e o ícone num bloco só
    esc=max(3,int(np.sqrt(st[k,cv2.CC_STAT_AREA])*0.03))
    junto=cv2.dilate(br,np.ones((esc*2+1,esc*2+1),np.uint8))
    n2,lab2,st2,cen2=cv2.connectedComponentsWithStats(junto)
    if n2<2: return None
    pes=[int(((lab2==i)&(br>0)).sum()) for i in range(1,n2)]
    j=1+int(np.argmax(pes))
    logo=((lab2==j)&(br>0)).astype(np.uint8)*255
    ys,xs=np.nonzero(logo)
    if len(xs)<10: return None
    x0,x1,y0,y1=xs.min(),xs.max(),ys.min(),ys.max()
    return dict(logo=logo,bbox=(int(x0),int(y0),int(x1),int(y1)),n=len(xs),camisa=camisa,azul=azul,V=V,viz=viz,area=int(st[k,cv2.CC_STAT_AREA]))

def separar(logo,bbox):
    """Separa ícone (em cima) da palavra (embaixo) pela linha mais vazia entre 45% e 80% da altura."""
    x0,y0,x1,y1=bbox; H=y1-y0+1
    if H<8: return None
    linhas=(logo[y0:y1+1,x0:x1+1]>0).sum(axis=1).astype(np.float32)
    a,b=int(H*0.42),int(H*0.82)
    if b<=a+1: return None
    k=a+int(np.argmin(cv2.blur(linhas.reshape(-1,1),(1,3)).ravel()[a:b]))
    corte=y0+k
    icone=logo.copy(); icone[corte:]=0
    palavra=logo.copy(); palavra[:corte]=0
    if (palavra>0).sum()<6 or (icone>0).sum()<6: return None
    return icone,palavra,corte

def retangulo(m):
    ys,xs=np.nonzero(m); pts=np.stack([xs,ys],1).astype(np.float32)
    c=pts.mean(0); u,s,vt=np.linalg.svd(pts-c,full_matrices=False)
    eixo=vt[0]; 
    if eixo[0]<0: eixo=-eixo
    ang=float(np.degrees(np.arctan2(eixo[1],eixo[0])))
    p=(pts-c)@np.array([[eixo[0],-eixo[1]],[eixo[1],eixo[0]]])
    larg=float(np.percentile(p[:,0],99.5)-np.percentile(p[:,0],0.5)); alt=float(np.percentile(p[:,1],98)-np.percentile(p[:,1],2))
    cx=float(c[0]+ (np.percentile(p[:,0],99.5)+np.percentile(p[:,0],0.5))/2*eixo[0]); cy=float(c[1]+(np.percentile(p[:,0],99.5)+np.percentile(p[:,0],0.5))/2*eixo[1])
    return cx,cy,larg,alt,ang
