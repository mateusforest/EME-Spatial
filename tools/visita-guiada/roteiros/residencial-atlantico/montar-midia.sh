#!/usr/bin/env bash
# Midia gratuita do primeiro e do segundo corte da Visita guiada do Residencial Atlantico, feita so com material que ja esta no repo.
# Uso: FF=<ffmpeg com libx264 e libwebp> bash montar-midia.sh
#   (o ffmpeg do PATH pode nao ter libx264/libwebp; aponte FF para um que tenha)
# Saida: public/assets/visita-residencial-atlantico/{cenas,passagens,plantas,corretora,corretores}
set -e
FF=${FF:-ffmpeg}
AQUI=$(cd "$(dirname "$0")" && pwd)
R="$AQUI/../../../.."
V="$R/tools/residencial-atlantico/voo"
A="$R/public/assets/residencial-atlantico"
OUT="$R/public/assets/visita-residencial-atlantico"
mkdir -p "$OUT"/{cenas,passagens,plantas,corretora,corretores}
N="scale=1920:1080:flags=lanczos,setsar=1"
COVER="scale=1920:1080:flags=lanczos:force_original_aspect_ratio=increase,crop=1920:1080,setsar=1"
M="crop=720:1080:600:0"                     # celular: o miolo do quadro, sem reduzir
X="-c:v libx264 -preset slow -pix_fmt yuv420p -profile:v high -g 48 -movflags +faststart"
Q=${Q:-86}                                  # qualidade WebP das cenas

# passagem fachada -> sala: as tres tomadas em cadeia, 3x mais rapido (~8 s)
IN="-i $V/1b-base-piscina.mp4 -i $V/2-piscina-sacada.mp4 -i $V/3-sacada-estar.mp4"
CAT="[0:v][1:v][2:v]concat=n=3:v=1:a=0,$N,setpts=PTS/3"
$FF -v error -y $IN -filter_complex "$CAT[v]" -map "[v]" $X -crf 21 -an "$OUT/passagens/fachada-sala.mp4"
$FF -v error -y $IN -filter_complex "$CAT,$M[v]" -map "[v]" $X -crf 24 -an "$OUT/passagens/fachada-sala-m.mp4"   # CRF 24 (22 passava de 2,5 MB)

# sala = ultimo quadro da passagem (a troca nao pula). A recepcao nao sai daqui: e a fachada com a Sofia na
# calcada, gerada a parte (openai-image no EditorMF, a partir do 1o quadro desta passagem) e montada com
# ../../fala-na-cena.sh; refazer aqui apagaria a Sofia da cena.
$FF -v error -y -sseof -0.08 -i "$OUT/passagens/fachada-sala.mp4" -update 1 -c:v libwebp -quality $Q "$OUT/cenas/sala.webp"

# demais cenas
$FF -v error -y -i "$A/vistas/sacada.webp" -vf "$COVER" -frames:v 1 -c:v libwebp -quality $Q "$OUT/cenas/sacada.webp"
$FF -v error -y -i "$A/jantar.webp"        -vf "$COVER" -frames:v 1 -c:v libwebp -quality $Q "$OUT/cenas/cozinha.webp"
$FF -v error -y -i "$A/cozinha.webp"       -vf "$COVER" -frames:v 1 -c:v libwebp -quality $Q "$OUT/cenas/mesa.webp"

# passagem sala -> sacada ja existe
cp "$A/vistas/estar-sacada.mp4"   "$OUT/passagens/sala-sacada.mp4"
cp "$A/vistas/estar-sacada-m.mp4" "$OUT/passagens/sala-sacada-m.mp4"

# segundo corte: hall e lobby (renders quase quadrados, recorte baixo para sobrar piso para a corretora)
BAIXO="scale=1920:-2:flags=lanczos,crop=1920:1080:0:(ih-1080)*0.95,setsar=1"
$FF -v error -y -i "$A/hall.webp"     -vf "$BAIXO" -frames:v 1 -c:v libwebp -quality $Q "$OUT/cenas/hall.webp"
$FF -v error -y -i "$A/lobby.webp"    -vf "$BAIXO" -frames:v 1 -c:v libwebp -quality $Q "$OUT/cenas/lobby.webp"
$FF -v error -y -i "$A/academia.webp" -vf "$COVER" -frames:v 1 -c:v libwebp -quality $Q "$OUT/cenas/academia.webp"

# segundo corte: passagem sacada -> piscina, recodificada (o -m original passava de 2,5 MB, CRF 24 como a fachada-sala-m;
# o desktop cai de 8,8 para 6,6 MB e ganha +faststart)
$FF -v error -y -i "$A/vistas/sacada-piscina.mp4"   -vf "$N" $X -crf 21 -an "$OUT/passagens/sacada-piscina.mp4"
$FF -v error -y -i "$A/vistas/sacada-piscina-m.mp4"           $X -crf 24 -an "$OUT/passagens/sacada-piscina-m.mp4"
# piscina = ultimo quadro da passagem (a troca nao pula)
$FF -v error -y -sseof -0.08 -i "$OUT/passagens/sacada-piscina.mp4" -update 1 -c:v libwebp -quality $Q "$OUT/cenas/piscina.webp"

# plantas
cp "$A/planta-01.webp" "$OUT/plantas/final-01.webp"
cp "$A/planta-02.webp" "$OUT/plantas/final-02.webp"

# retratos: silhuetas ilustrativas (corretora provisoria ate a Tarefa 12; corretores de exemplo)
python -I "$AQUI/retratos.py" "$OUT"
echo ok
