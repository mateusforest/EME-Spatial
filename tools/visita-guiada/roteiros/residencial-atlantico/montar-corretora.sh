#!/usr/bin/env bash
# Sofia falando: vídeo da Fabric (fundo verde chapado) -> video_alfa + voz da parada.
# Uso: FF=<ffmpeg com libx264> bash montar-corretora.sh <parada> <video-fabric.mp4> <voz-elevenlabs.mp3> [tom]
#   tom: "entardecer" (padrão; luz quente das cenas de fim de tarde) ou "neutro"
# Saída: public/assets/visita-residencial-atlantico/corretora/falas/<parada>-alfa.mp4 e <parada>.m4a
#
# O video_alfa é um MP4 comum com a cor na metade esquerda e a máscara na direita; o player junta as
# duas metades num canvas (player/alfa.js). Assim a transparência funciona também no iPhone.
# A foto e o vídeo saem do EditorMF (openai-image, eleven-voice e fal-talk com veed/fabric-1.0 em 720p).
set -e
FF=${FF:-ffmpeg}
PARADA=$1; VIDEO=$2; VOZ=$3; TOM=${4:-entardecer}
[ -n "$PARADA" ] && [ -f "$VIDEO" ] && [ -f "$VOZ" ] || { echo "uso: montar-corretora.sh <parada> <video> <voz> [tom]"; exit 1; }
AQUI=$(cd "$(dirname "$0")" && pwd)
OUT="$AQUI/../../../../public/assets/visita-residencial-atlantico/corretora/falas"
mkdir -p "$OUT"

# recorte: chave no verde chapado da foto (#00B140), sem verde nas bordas do cabelo
CHAVE="chromakey=0x00B140:0.11:0.07,despill=type=green:mix=0.6:expand=0.1"
case "$TOM" in
  entardecer) LUZ="colortemperature=temperature=4700:mix=0.55,eq=brightness=-0.03:saturation=1.04" ;;
  *)          LUZ="null" ;;
esac
# altura 1080: a Sofia ocupa no máximo ~820 px de altura na tela; o arquivo fica leve para o celular
$FF -v error -y -i "$VIDEO" -filter_complex \
  "[0:v]scale=-2:1080:flags=lanczos,format=rgba,$CHAVE,split[c][a];\
   [c]$LUZ,format=rgb24[cor];\
   [a]alphaextract,format=gray,gblur=sigma=0.6,format=rgb24[mascara];\
   [cor][mascara]hstack=inputs=2,format=yuv420p[v]" \
  -map "[v]" -an -c:v libx264 -preset slow -crf 25 -profile:v high -pix_fmt yuv420p -g 50 -movflags +faststart \
  "$OUT/$PARADA-alfa.mp4"
# a voz vai à parte (o iPhone só liga o som de um áudio destravado no toque de "Começar")
$FF -v error -y -i "$VOZ" -c:a aac -b:a 96k -ac 1 "$OUT/$PARADA.m4a"
echo "ok: corretora/falas/$PARADA-alfa.mp4 e corretora/falas/$PARADA.m4a"
