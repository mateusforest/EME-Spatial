# Segunda passada (27/12): filmes com a fachada e os planos contínuos, 15 ambientes, paradas com o próximo lugar e dúvidas.
# uso: python -I pagina2.py RAIZ_DO_REPOSITORIO     (os filmes novos já devem estar em public/atlantico/sofia-final)
import sys, os, re, json, glob, hashlib, shutil, cv2
R = sys.argv[1]; PUB = R + "/public/atlantico/sofia-final"; T = R + "/tools/atlantico-final"; pagina = R + "/public/atlantico/sofia.html"
h = open(pagina, encoding="utf-8").read()
def troca(a, b, vezes=1):
    global h
    assert h.count(a) == vezes, (h.count(a), a[:90]); h = h.replace(a, b)
velho = json.loads(re.search(r"const synced=(\{.*?\});\n", h, re.S).group(1))
assert len(velho["5"][0]) == 4, "a página já passou por esta etapa"

# 1. pedaços dos filmes para o repositório
for f in glob.glob(T + "/*.mp4.*"): os.remove(f)
if os.path.exists(PUB + "/3.mp4"): os.remove(PUB + "/3.mp4")
filmes = {}
for k in "01245":
    b = open(f"{PUB}/{k}.mp4", "rb").read(); n = 0
    for i in range(0, len(b), 7950000): open(f"{T}/{k}.mp4.{n}", "wb").write(b[i:i + 7950000]); n += 1
    filmes[k + ".mp4"] = [n, hashlib.sha256(b).hexdigest()]
m = open(T + "/montar.mjs", encoding="utf-8").read(); a = m.index("const filmes = "); z = m.index("\nfor (const [nome")
open(T + "/montar.mjs", "w", encoding="utf-8", newline="\n").write(m[:a] + "const filmes = " + json.dumps(filmes, indent=2) + m[z:])

# 2. pôsteres e miniaturas
def quadro(k, t):
    cap = cv2.VideoCapture(f"{PUB}/{k}.mp4"); cap.set(1, int(round(t * 24))); ok, f = cap.read(); assert ok, (k, t); return f
for k in "0245": cv2.imwrite(f"{PUB}/film{k}.webp", quadro(k, 0), [cv2.IMWRITE_WEBP_QUALITY, 84])
shutil.copyfile(PUB + "/film2.webp", PUB + "/film3.webp")
CENAS = {1: (0, 6.5), 2: (0, 23.6), 3: (1, 1.2), 4: (1, 11.6), 5: (1, 20.5), 6: (2, 3.0), 7: (2, 12.6), 8: (2, 19.5), 9: (2, 30.6), 10: (2, 36.3),
         11: (4, 3.2), 12: (4, 9.4), 13: (4, 15.6), 14: (4, 26.6), 15: (5, 1.0)}
for f in glob.glob(PUB + "/cena*.webp"): os.remove(f)
for n, (k, t) in CENAS.items(): cv2.imwrite(f"{PUB}/cena{n}.webp", cv2.resize(quadro(k, t), (512, 288), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 78])

# 3. legendas com tempo
mv = lambda cues, de, d, ate=1e9: [[round(a + d, 2), round(b + d, 2), t] for a, b, t in cues if a >= de and b <= ate]
A = 10.042; L = 13.792; U = 26.208
novo = {
 "0": [[0.0, round(A + 12.042 - 6.0, 3), 25.5],
       [[1.75, 3.2, "Que bom te ver por aqui."], [3.38, 4.4, "Eu sou a Sofia."], [4.52, 7.0, "Vem conhecer o Residencial Atlântico,"], [7.0, 8.9, "aqui em Balneário Rincão."]] + mv(velho["0"][1], 6.0, A - 6.0), []],
 "1": velho["1"],
 "2": [[0.0, 6.0, L, U, round(U + 39.542 - 30.625, 3), 41.542],
       [[0.15, 1.2, "Chegamos!"], [1.75, 3.0, "Olha esse living."], [3.75, 5.8, "A família inteira cabe aqui."],
        [6.1, 9.2, "Agora imagina tomar o primeiro café do dia aqui."], [9.25, 11.5, "E logo ali fica a churrasqueira."],
        [L + 0.1, L + 3.7, "E o living já vem com lareira."], [L + 4.5, L + 7.3, "Imagina o inverno aqui."], [L + 7.6, L + 12.0, "E a cozinha, bem do lado, junto com todo mundo."]]
       + mv(velho["3"][1], 30.625, U - 30.625), []],
 "4": [[0.0, 7.833, 13.833, 23.917, 28.833], mv(velho["4"][1], 0, 0, 28.9), []],
 "5": [[0.0, 14.917], mv(velho["5"][1], 22.75, -22.75), []],
}
novo["2"][1] = [[round(a, 2), round(b, 2), t] for a, b, t in novo["2"][1]]; novo["3"] = novo["2"]
for k, v in novo.items(): assert all(x[0] < x[1] for x in v[1]) and all(v[1][i][1] <= v[1][i + 1][0] + .01 for i in range(len(v[1]) - 1)), k
m = re.search(r"const synced=\{.*?\};\n", h, re.S); h = h[:m.start()] + "const synced=" + json.dumps(novo, ensure_ascii=False) + ";\n" + h[m.end():]
m = re.search(r"caps=\{[^}]*\};", h); h = h[:m.start()] + "caps=" + json.dumps({str(n): f"/atlantico/sofia-final/cena{n}.webp" for n in CENAS}) + ";" + h[m.end():]

# 4. os 15 ambientes
a = h.index("const chapters=[\n"); z = h.index("].map(([duration,title,room,face,faq,voiceIn,subtitles],i)")
linhas = h[a:z].split("\n")[1:-1]; assert len(linhas) == 17
def linha(n, dur, titulo, subs):
    cab = re.match(r' \[\d+,"[^"]*",("[^"]*",\d+,\[[^\]]*\],[\d.]+),', linhas[n - 1]).group(1)
    return f' [{dur},{json.dumps(titulo, ensure_ascii=False)},{cab},{json.dumps(subs, ensure_ascii=False, separators=(",", ":"))}]'
linhas[0] = linha(1, 16, "Boas-vindas", [[3.2, "Que bom te ver por aqui."], [4.4, "Eu sou a Sofia."], [8.9, "Vem conhecer o Residencial Atlântico, aqui em Balneário Rincão."], [15.0, "Mas, antes de entrar, dá uma olhada atrás de você."]])
linhas[5] = linha(6, 6, "Living integrado", [[1.2, "Chegamos!"], [3.0, "Olha esse living."], [5.8, "A família inteira cabe aqui."]])
linhas[6] = linha(7, 8, "Sacada com churrasqueira", [[3.2, "Agora imagina tomar o primeiro café do dia aqui."], [5.5, "E logo ali fica a churrasqueira."]])
linhas[7] = linha(8, 12, "Lareira e cozinha", [[3.7, "E o living já vem com lareira."], [7.3, "Imagina o inverno aqui."], [12.0, "E a cozinha, bem do lado, junto com todo mundo."]]).replace(',[8,3,0,9],', ',[16,8,3,0],')
linhas[13] = linha(14, 5, "Salão de festas", [[2.2, "Pra reunir a família toda,"], [4.9, "o salão de festas já vem mobiliado."]])
linhas[16] = linha(17, 15, "Sua proposta", [[2.6, "Me conta como você pensa em pagar."], [5.4, "Eu preparo a proposta pra você conversar"], [7.3, "com um dos nossos corretores."], [11.5, "Escolhemos cada um com muito cuidado,"], [14.8, "pra te receber à altura do Atlântico."]])
assert ',[16,8,3,0],' in linhas[7]
h = h[:a] + "const chapters=[\n" + ",\n".join(x.rstrip(",") for x in linhas[:14] + [linhas[16]]) + "\n" + h[z:]
troca("[[1,2],[3,4,5],[6,7,8,9,10],[6,7,8,9,10],[11,12,13,14],[15,16,17]]", "[[1,2],[3,4,5],[6,7,8,9,10],[6,7,8,9,10],[11,12,13,14],[15]]")
troca("subtitles:index===3&&n===6?secondIntro:item.subtitles", "subtitles:item.subtitles")
troca("'.mp4?v=final-1'}", "'.mp4?v=final-2'}"); troca("(k==='5-01'?'5':k)", "(k==='5-01'?'5':k==='3'?'2':k)")
troca(" if(id<=17)return go(5,id);", " if(id<=15)return go(5,id);")
troca("['Ver garagem','Ver plantas','Ver lazer','Ver lazer','Ver inverno','Proposta']", "['Ver garagem','Ver plantas','Ver lazer','Ver lazer','Ver proposta','Montar proposta']")
troca("current.id===17?'Proposta'", "current.id===15?'Proposta'"); troca("return go(5,17);", "return go(5,15);")

# 5. lareira e endereço
troca('   <p id="fireNote" hidden>Espera para lareira · Instalação ilustrativa</p>\n', "")
troca("  $('fireNote').hidden=current.id!==15;\n", "")
troca("'O living tem espera para lareira. A imagem do living ilustra uma possibilidade de instalação. Um dos nossos corretores pode conferir o memorial da unidade com você.'",
      "'Sim. O living já vem com lareira, no canto ao lado das poltronas. Um dos nossos corretores pode conferir os detalhes no memorial da unidade com você.'")
troca("lareira:'O living tem espera para lareira na parede lateral, ao lado da poltrona. A instalação é ilustrativa.'", "lareira:'O living já vem com lareira, no canto ao lado das poltronas.'")
troca("'Na Avenida Beira-Mar, em Balneário Rincão, no litoral sul de Santa Catarina. A avenida separa o prédio da praia.'",
      "'Na Avenida Waldemar Carlos Petrini, esquina com a Rua Manoel Hipólito da Silva, em Balneário Rincão, no litoral sul de Santa Catarina. A avenida separa o prédio da praia.'")

# 6. paradas: o filme para na troca de lugar e mostra o próximo e as dúvidas dali
troca('<style id="alvo48">', '<style id="parada">#stop{display:grid;gap:10px;justify-items:start;width:fit-content;max-width:min(100%,600px);margin:0 0 16px;padding:18px;background:#04192af5;border:1px solid #ffffff59;border-radius:20px;color:#fff}#stop[hidden]{display:none}'
      '.stopLabel{font-size:14px;font-weight:600;line-height:1.3}.stopLabel+.stopAsk{margin-top:-2px}#stop .primary{display:inline-flex;align-items:center;gap:12px;min-height:56px;padding:0 24px;font-size:18px;margin:0 0 6px}#stop .primary svg{width:22px;height:22px}'
      '.stopAsk{display:flex;flex-wrap:wrap;gap:8px}#stop .chip{min-height:48px;padding:8px 16px;margin:0;border:1px solid #ffffff8c;border-radius:14px;background:transparent;color:#fff;font-size:15px;line-height:1.3;text-align:left}'
      '.stopped #caption{display:none}@media(max-width:600px){#stop{width:100%;padding:16px;margin-bottom:12px}#stop .primary{width:100%;justify-content:space-between}.stopAsk{display:grid;width:100%}#stop .chip{width:100%}}'
      '@media(max-height:580px) and (orientation:landscape){#stop{padding:10px 14px;gap:6px;margin-bottom:6px}#stop .primary{min-height:48px;margin:0}.stopLabel{font-size:12px}}</style>\n<style id="alvo48">')
troca('   <p id="caption">', '   <div id="stop" role="group" aria-label="Próxima parada" hidden></div>\n   <p id="caption">')
troca(" if(idx!==5)return forward();\n", " if(idx!==5)return showStop(actualTiming().parts.at(-1),true);\n")
troca("function revealTitle(){", """// O filme para onde a Sofia muda de lugar: mostra o próximo ambiente e as dúvidas de onde ela está.
const stopAfter=new Set([3,7,8]);
let stopped=null,skipStop=0,lastT=0;
function watchStop(){
 const t=movie.currentTime,was=lastT;lastT=t;
 if(idx<0||movie.paused||pending!=null||t<was||t-was>.5)return;
 for(const p of actualTiming().parts){
  if(!stopAfter.has(p.id))continue;
  if(skipStop===p.id){if(t<p.end-1||t>p.end+1)skipStop=0;continue}
  if(was<p.end-.11&&t>=p.end-.11){movie.pause();showStop(p,false);return}
 }
}
function showStop(p,atEnd){
 stopped={p,atEnd};skipStop=p.id;
 const box=$('stop'),goOn=btn('',leaveStop,'primary'),qs=node('div','stopAsk');
 goOn.append(node('span','',chapters[p.id].title));goOn.insertAdjacentHTML('beforeend',icon('arrow'));
 for(const j of p.faq.slice(0,2))qs.append(btn(questions[j][0],()=>ask(questions[j][0]),'chip'));
 box.replaceChildren(node('p','stopLabel','Próxima parada'),goOn,node('p','stopLabel','Dúvidas deste ambiente'),qs);
 box.hidden=false;$('visit').classList.add('stopped');$('visit').classList.remove('quiet');$('words').textContent='';goOn.focus({preventScroll:true})
}
function hideStop(){if(!stopped)return;stopped=null;$('stop').hidden=true;$('visit').classList.remove('stopped')}
function leaveStop(){const s=stopped;if(!s)return;hideStop();if(s.atEnd)return forward();movie.currentTime=s.p.end+.02;play()}
movie.addEventListener('playing',hideStop);
function revealTitle(){""")
troca("function painting(){\n drawFrame();", "function painting(){\n drawFrame();watchStop();")
troca("function go(i,id=0,at=0){\n", "function go(i,id=0,at=0){\n hideStop();\n")
troca("function goHome(){\n", "function goHome(){\n hideStop();\n")
troca("$('seek').onchange=()=>{\n scrubbing=false;", "$('seek').onchange=()=>{\n scrubbing=false;hideStop();")
open(pagina, "w", encoding="utf-8", newline="\n").write(h)
print("ok", filmes, {k: v[0] for k, v in novo.items()})
