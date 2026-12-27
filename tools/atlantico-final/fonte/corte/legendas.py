# Gera a tabela "synced" da página: início de cada capítulo e legendas com tempo, a partir da transcrição dos filmes finais.
import sys, os, json, re, unicodedata
S = sys.argv[1]; rel = json.load(open(os.path.join(S, "corte", "edl.json")))["rel"]
APT = lambda um, lado1, lado2: [f"Esse é o final {um}.", "De frente pro mar,", f"a cozinha e a mesa de jantar ficam à {lado1}.", f"O estar fica à {lado2}.",
    "Lembra da praia que eu te mostrei lá embaixo?", "Agora imagina tomar o primeiro café do dia aqui.", "E logo ali fica a churrasqueira.",
    "Da bancada dá pra conversar com quem tá no sofá", "e ficar de olho em quem tá de olho no lanche.", "São três suítes.",
    "A primeira e a terceira têm sacada própria.", "Agora, quem fica com qual?", "Bom, essa parte eu deixo com vocês."]
FALAS = {
 "0": ["Oi, eu sou a Sofia.", "Hoje eu vou te mostrar o Residencial Atlântico.", "Mas, antes de entrar,", "dá uma olhada atrás de você.",
       "Essa é a praia de Balneário Rincão.", "Pra chegar na areia,", "é só atravessar a avenida.", "Guarda bem essa vista."],
 "1": ["Disseram que vinham só passar o fim de semana.", "Olha a altura desse hall.", "Agora vem por aqui.", "Enquanto o elevador não chega,",
       "eu quero te mostrar uma coisa.", "São dois apartamentos por andar.", "Os dois ficam de frente pro mar.", "As plantas são espelhadas.", "Qual você quer conhecer primeiro?"],
 "2": APT("um", "esquerda", "direita"), "3": APT("dois", "direita", "esquerda"),
 "4": ["A academia já vem equipada.", "Agora, se você prefere caminhar na praia,", "o caminho você já conhece.", "Aqui no primeiro pavimento,",
       "a piscina tem vista pro mar.", "E ali, do lado do salão,", "fica o quiosque.", "Eu ia só mostrar a churrasqueira…",
       "Pra reunir a família toda,", "o salão de festas já vem mobiliado.", "E o almoço já tá a caminho."],
 "5": ["Lembra que eu pedi pra guardar essa vista?", "Agora imagina ela em julho.", "O living já vem preparado pra receber uma lareira.", "E olha só…",
       "aquele fim de semana virou tradição.", "Qual planta combina mais com a sua família?", "Me conta como você pensa em pagar.",
       "Eu preparo a proposta pra você conversar", "com um dos nossos corretores.", "Escolhemos cada um com muito cuidado", "pra te receber à altura do Atlântico."],
}
import difflib
norm = lambda s: re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode())
def canon(w):                                  # iguala as grafias que o transcritor troca entre si
    w = norm(w); return {"1": ["um"], "2": ["dois"], "para": ["pra"], "esta": ["ta"], "pro": ["pra", "o"]}.get(w, [w] if w else [])
saida = {}
for fid, falas in FALAS.items():
    ouv = []
    for s_ in json.load(open(os.path.join(S, "corte", "tr", fid + ".json"), encoding="utf-8")):
        for w in s_["w"]: ouv += [(c, w[1], w[2]) for c in canon(w[0])]
    alvo = []
    for k, fala in enumerate(falas):
        for x in fala.split(): alvo += [(c, k) for c in canon(x)]
    sm = difflib.SequenceMatcher(None, [a for a, _ in alvo], [o[0] for o in ouv], autojunk=False)
    par = {}
    for a, b, n in sm.get_matching_blocks():
        for j in range(n): par[a + j] = b + j
    if len(par) != len(alvo): print(f"  ! filme {fid}: {len(alvo) - len(par)} palavra(s) do roteiro sem par:", [alvo[i][0] for i in range(len(alvo)) if i not in par])
    if len(par) != len(ouv): print(f"  ! filme {fid}: palavras ouvidas fora do roteiro:", [ouv[j][0] for j in range(len(ouv)) if j not in par.values()])
    cues = []
    for k, fala in enumerate(falas):
        js = [par[i] for i in range(len(alvo)) if alvo[i][1] == k and i in par]; assert js, (fid, fala)
        cues.append([ouv[js[0]][1], ouv[js[-1]][2], fala])
    dur = rel[fid]["dur"]; fim = []
    cortes = sorted(set([t["ini"] for t in rel[fid]["trechos"][1:]] + rel[fid]["capitulos"][1:-1]))
    for k, (a, b, txt) in enumerate(cues):
        ini = max(0.0, a - 0.10) if k == 0 else max(cues[k - 1][1] + 0.02, a - 0.10)
        prox = cues[k + 1][0] - 0.12 if k + 1 < len(cues) else dur - 0.05
        ate = min(b + 0.45, prox)
        for c in cortes:                       # a legenda não invade o plano seguinte quando a fala terminou antes do corte
            if b <= c < ate: ate = max(b + 0.08, c - 0.04)
        fim.append([round(ini, 2), round(ate, 2), txt]); cues[k][1] = fim[-1][1]
    saida[fid] = [rel[fid]["capitulos"], fim, []]
    print("filme", fid, "capítulos", rel[fid]["capitulos"]); [print(f"   {a:6.2f}-{b:6.2f}  {t}".encode("ascii", "replace").decode()) for a, b, t in fim]
json.dump(saida, open(os.path.join(S, "corte", "synced.json"), "w", encoding="utf-8"), ensure_ascii=False)
