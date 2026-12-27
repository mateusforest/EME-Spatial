# Aplica na página da visita os filmes finais: endereços, legendas com tempo, linha do tempo calculada, troca de filme sem piscar.
import sys, os, json, re
S, pagina = sys.argv[1], sys.argv[2]
h = open(pagina, encoding="utf-8").read(); n0 = len(h)
def troca(a, b, vezes=1):
    global h
    assert h.count(a) == vezes, (h.count(a), a[:90]); h = h.replace(a, b)
P = "/atlantico/sofia-final/"
# 1. pôsteres, capa e miniaturas
troca('"0": "/atlantico/sofia-orla/film0.webp", "1": "/atlantico/sofia-orla/film1.webp", "2": "/atlantico/sofia-26/film2.webp", "3": "/atlantico/sofia-26/film3.webp", "4": "fotos/film4.webp", "5": "fotos/film5.webp", "capa": "/atlantico/sofia-orla/cover.webp"',
      ", ".join(f'"{k}": "{P}film{k}.webp"' for k in range(6)) + f', "capa": "{P}cover.webp"')
m = re.search(r"caps=\{[^}]*\};", h); assert m
nomes = [str(k) for k in range(1, 18)] + ["6-02", "8-02"]
h = h[:m.start()] + "caps=" + json.dumps({k: f"{P}cena{k}.webp" for k in nomes}) + ";" + h[m.end():]
troca('<img id="cover" fetchpriority="high" src="/atlantico/sofia-orla/cover.webp" alt="">', f'<img id="cover" fetchpriority="high" src="{P}cover.webp" alt="">')
troca("function chapterThumb(id){return caps[id+(final==='02'&&id>=6&&id<=10?'-02':'')]}", "function chapterThumb(id){return (final==='02'&&caps[id+'-02'])||caps[id]}")
# 2. roteiro de reserva e legendas com tempo
troca('[7.07,"a piscina tem prainha e vista pro mar. E ali,"]', '[7.07,"a piscina tem vista pro mar. E ali,"]')
m = re.search(r"const synced=\{.*?\};\n", h, re.S); assert m
sy = json.load(open(os.path.join(S, "corte", "synced.json"), encoding="utf-8"))
h = h[:m.start()] + "const synced=" + json.dumps(sy, ensure_ascii=False) + ";\n" + h[m.end():]
# 3. vídeos
troca("function localVideo(k){if(k==='0'||k==='1')return '/atlantico/sofia-orla/'+k+'.mp4?v=orla-1';return k==='5'||k==='5-01'?'5.mp4?v=85r3':'/atlantico/sofia-26/'+k+'.mp4?v=26.4'}",
      "function localVideo(k){return '" + P + "'+(k==='5-01'?'5':k)+'.mp4?v=final-1'}")
# 4. troca de filme sem piscar: o 1º quadro do próximo filme entra na tela enquanto o vídeo carrega
troca("let pendingFrame=0;\nfunction drawFrame(){\n if(idx<0||movie.hidden||movie.readyState<2||!movie.videoWidth||!ctx){screenFrame.hidden=true;return}\n try{if(screenFrame.width!==movie.videoWidth||screenFrame.height!==movie.videoHeight){screenFrame.width=movie.videoWidth;screenFrame.height=movie.videoHeight}ctx.drawImage(movie,0,0,screenFrame.width,screenFrame.height);screenFrame.hidden=false}catch{screenFrame.hidden=true}\n}",
      "let pendingFrame=0,holding=false;\nfunction drawFrame(){\n if(idx<0||movie.hidden||movie.readyState<2||!movie.videoWidth||!ctx){if(!holding)screenFrame.hidden=true;return}\n try{if(screenFrame.width!==movie.videoWidth||screenFrame.height!==movie.videoHeight){screenFrame.width=movie.videoWidth;screenFrame.height=movie.videoHeight}ctx.drawImage(movie,0,0,screenFrame.width,screenFrame.height);screenFrame.hidden=false;holding=false}catch{screenFrame.hidden=true;holding=false}\n}")
troca("movie.addEventListener('emptied',()=>{cancelPaint();screenFrame.hidden=true});\nmovie.addEventListener('error',()=>{cancelPaint();screenFrame.hidden=true});",
      "movie.addEventListener('emptied',()=>{cancelPaint();if(!holding)screenFrame.hidden=true});\nmovie.addEventListener('error',()=>{cancelPaint();holding=false;screenFrame.hidden=true});")
troca("const choicePoster=new Image();\n",
      "const choicePoster=new Image();\n"
      "const stills={},warm=new Map();\n"
      "function still(k){if(!stills[k]){const im=new Image();im.decoding='async';im.src=images[k];stills[k]=im}return stills[k]}\n"
      "// Adianta o pôster e o começo do(s) próximo(s) filme(s); solta os que já passaram.\n"
      "// O navegador reaproveita o que este vídeo de apoio baixou por cerca de 30 s: por isso só adianta perto do fim do filme atual.\n"
      "function prepare(...films){\n"
      " for(const [k,v] of warm)if(!films.includes(k)){v.removeAttribute('src');v.load();warm.delete(k)}\n"
      " const lean=navigator.connection&&navigator.connection.saveData;\n"
      " for(const k of films){still(k);if(!lean&&!warm.has(k)){const v=document.createElement('video');v.muted=true;v.preload='auto';v.src=localVideo(String(k));warm.set(k,v)}}\n"
      "}\n"
      "const upcoming=()=>idx===0?[1]:idx===1?(final?[last(final)]:[2,3]):isApt()?[4]:idx===4?[5]:[];\n")
troca(" screenFrame.hidden=true;cancelPaint();movie.poster=images[i];movie.src=localVideo(file);movie.load();$('cover').hidden=true; $('retry').hidden=true;refresh();play()\n}",
      " cancelPaint();\n"
      " const first=pending?null:still(i);\n"
      " if(ctx&&first&&first.complete&&first.naturalWidth){\n"
      "  if(screenFrame.width!==first.naturalWidth||screenFrame.height!==first.naturalHeight){screenFrame.width=first.naturalWidth;screenFrame.height=first.naturalHeight}\n"
      "  ctx.drawImage(first,0,0,screenFrame.width,screenFrame.height);screenFrame.hidden=false;holding=true\n"
      " }else{holding=false;screenFrame.hidden=true}\n"
      " movie.poster=pending?chapterThumb(current.id):images[i];movie.src=localVideo(file);movie.load();$('cover').hidden=true; $('retry').hidden=true;refresh();play()\n}")
troca("dismiss(false);current=null;pending=null;idx=-1;deciding=false;movie.pause();movie.removeAttribute('src');movie.load();movie.hidden=true;screenFrame.hidden=true;",
      "dismiss(false);current=null;pending=null;idx=-1;deciding=false;holding=false;movie.pause();movie.removeAttribute('src');movie.load();movie.hidden=true;screenFrame.hidden=true;")
# 5. linha do tempo calculada pelas durações reais (cada final tem a sua)
troca("const totalTime=4205/24;\nfunction updateBar(seconds){\n const u=Math.min(1,seconds/totalTime);\n $('seek').value=Math.round(1000*u);$('seek').style.setProperty('--played',100*u+'%');\n $('clock').textContent=time(seconds)+' / 2:55';\n $('seek').setAttribute('aria-valuetext',time(seconds)+' de 2:55')\n}",
      "const filmLength=k=>synced[k][0].at(-1);\n"
      "function offsets(){const a=filmLength(0),b=a+filmLength(1),c=b+filmLength(last(final)),d=c+filmLength(4);return [0,a,b,b,c,d]}\n"
      "const totalTime=()=>offsets()[5]+filmLength(5);\n"
      "function updateBar(seconds){\n const total=totalTime(),u=Math.min(1,seconds/total);\n $('seek').value=Math.round(1000*u);$('seek').style.setProperty('--played',100*u+'%');\n $('clock').textContent=time(seconds)+' / '+time(total);\n $('seek').setAttribute('aria-valuetext',time(seconds)+' de '+time(total))\n}")
troca(" const offset=[0,356,1108,1108,2285,3197][idx]/24;\n if(!scrubbing)updateBar(offset+(pending??t));",
      " const offset=offsets()[idx];\n if(!scrubbing)updateBar(offset+(pending??t));\n if(len&&!movie.paused&&pending==null){const left=len-t,b=movie.buffered,got=b.length?b.end(b.length-1):0;if(left<8||(left<20&&got>=len-.5))prepare(...upcoming())}")
troca("$('seek').oninput=()=>{scrubbing=true;updateBar(Number($('seek').value)*totalTime/1000)};", "$('seek').oninput=()=>{scrubbing=true;updateBar(Number($('seek').value)*totalTime()/1000)};")
troca(" const t=Math.min(4204/24,Number($('seek').value)*totalTime/1000);\n if(t>=1108/24 && t<2285/24 && !final){\n   refresh();return choose(synced[2][0].slice(1).reduce((id,end)=>id+(t-1108/24>=end?1:0),6));\n }\n const target=t<356/24?0:t<1108/24?1:t<2285/24?last(final):t<3197/24?4:5;\n const at=t-[0,356,1108,1108,2285,3197][target]/24;",
      " const total=totalTime(),o=offsets(),t=Math.min(total-.05,Number($('seek').value)*total/1000);\n if(t>=o[2] && t<o[4] && !final){\n   refresh();return choose(synced[2][0].slice(1).reduce((id,end)=>id+(t-o[2]>=end?1:0),6));\n }\n const target=t<o[1]?0:t<o[2]?1:t<o[4]?last(final):t<o[5]?4:5;\n const at=t-o[target];")
# 7. área de toque de 48 px nos botões pequenos e na barra de tempo (o desenho fica igual)
troca("</style>", "</style>\n<style id=\"alvo48\">"
      "button.round,#chapters,.tools button,.mapOptions button,#sheet button{position:relative}"
      "button.round::after,#chapters::after,.tools button::after,.mapOptions button::after,#sheet button::after{content:\"\";position:absolute;left:50%;top:50%;width:max(100%,48px);height:max(100%,48px);transform:translate(-50%,-50%)}"
      "#seek{height:48px;margin:-22.5px 0;border-radius:0;background:linear-gradient(to right,white var(--played,0%),#ffffff50 var(--played,0%)) center/100% 3px no-repeat}"
      "</style>")
# 6. atalhos que apontavam para tempos do filme antigo
troca("btn('Rever animação',()=>go(1,5,19))", "btn('Rever a explicação',()=>go(1,5))")
troca("$('start').onclick=()=>go(1,4,16.8);", "$('start').onclick=()=>go(1,4,12.3);")
troca("$('start').onclick=()=>go(1,5,19);", "$('start').onclick=()=>go(1,5);")
troca("if(url.searchParams.get('escolha')==='1')choose(6);", "still(0);\naddEventListener('load',()=>{if(idx<0)prepare(0)});\nif(url.searchParams.get('escolha')==='1')choose(6);")
open(pagina, "w", encoding="utf-8", newline="").write(h); print("ok", n0, "->", len(h))
