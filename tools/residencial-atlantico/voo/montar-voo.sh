#!/usr/bin/env bash
# Junta as tomadas do voo (geradas no Lupa a partir das perspectivas da SNG) num vídeo só,
# com quadro-chave a cada 4 quadros para a rolagem poder ir e voltar sem travar.
# Uso: bash montar-voo.sh 1-aerea-piscina.mp4 2-piscina-sacada.mp4 3-sacada-estar.mp4
set -e
FF=${FF:-ffmpeg}
AQUI=$(cd "$(dirname "$0")" && pwd)
OUT="$AQUI/../../../public/assets/residencial-atlantico"
n=$#; inputs=(); filt=""; i=0
for f in "$@"; do
  inputs+=(-i "$AQUI/$f")
  # a partir da segunda tomada, tira o primeiro quadro (é o mesmo do fim da anterior)
  if [ $i -eq 0 ]; then filt+="[$i:v]setpts=PTS-STARTPTS[v$i];"; else filt+="[$i:v]trim=start_frame=1,setpts=PTS-STARTPTS[v$i];"; fi
  i=$((i+1))
done
for ((k=0; k<n; k++)); do filt+="[v$k]"; done
filt+="concat=n=$n:v=1:a=0,fps=24,format=yuv420p[v]"
"$FF" -v error -y "${inputs[@]}" -filter_complex "$filt" -map "[v]" -an -c:v libx264 -preset slow -crf 25 -g 4 -keyint_min 4 -movflags +faststart "$OUT/voo.mp4"
"$FF" -v error -y -i "$OUT/voo.mp4" -vf "scale=960:-2" -an -c:v libx264 -preset slow -crf 24 -g 4 -keyint_min 4 -movflags +faststart "$OUT/voo-mini.mp4"
"$FF" -v error -y -i "$OUT/voo.mp4" -frames:v 1 -vf "scale=1600:-2" -c:v libwebp -quality 82 "$OUT/voo-poster.webp"
ls -la "$OUT"/voo*
