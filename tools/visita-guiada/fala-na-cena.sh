#!/usr/bin/env bash
# Corretora DENTRO da cena: a imagem da parada já traz a corretora (gerada junto com o lugar, com a luz dele);
# só o recorte em volta dela vira vídeo falando, que o player desenha por cima da imagem, no lugar exato.
#
# 1) recorte: tira da cena o retângulo em volta da corretora (proporção 9:16), a foto que vai para o Fabric.
#    FF=… bash fala-na-cena.sh recorte <cena.png> <x0> <y0> <w> <saida.png>
#    (altura = w * 16 / 9; x0, y0, w em pixels da cena)
#
# 2) montar: o vídeo do Fabric vira o video_alfa (cor à esquerda, máscara à direita) do tamanho do recorte. A máscara
#    é o retângulo com as bordas esfumadas (o fundo do vídeo some na imagem); borda que encosta na beira da cena
#    não esfuma. Imprime a "ancora" para o roteiro.json.
#    FF=… bash fala-na-cena.sh montar <cenaW> <cenaH> <x0> <y0> <w> <fabric.mp4> <voz.mp3> <saida-sem-extensao>
#    Gera <saida>-alfa.mp4 e <saida>.m4a.
set -euo pipefail
FF="${FF:-ffmpeg}"

par() { echo $(( ($1 + 1) / 2 * 2 )); }

case "${1:-}" in
  recorte)
    CENA="$2"; X0="$3"; Y0="$4"; W=$(par "$5"); SAIDA="$6"
    H=$(par $(( W * 16 / 9 )))
    "$FF" -hide_banner -loglevel error -y -i "$CENA" -vf "crop=${W}:${H}:${X0}:${Y0}" -frames:v 1 "$SAIDA"
    echo "recorte ${W}x${H} em (${X0},${Y0}) -> $SAIDA"
    ;;
  montar)
    CW="$2"; CH="$3"; X0="$4"; Y0="$5"; W=$(par "$6"); FAB="$7"; VOZ="$8"; SAIDA="$9"
    H=$(par $(( W * 16 / 9 )))
    F=$(( W * 8 / 100 ))                       # largura do esfumado
    # lados que encostam na beira da cena não esfumam (o branco vai até a borda do quadro com folga)
    L=$F; T=$F; R=$F; B=$F
    [ "$X0" -le 0 ] && L=0
    [ "$Y0" -le 0 ] && T=0
    [ $(( X0 + W )) -ge "$CW" ] && R=0
    [ $(( Y0 + H )) -ge "$CH" ] && B=0
    PW=$(( W + 2 * F )); PH=$(( H + 2 * F ))
    BX=$(( L == 0 ? 0 : F + L )); BY=$(( T == 0 ? 0 : F + T ))
    BW=$(( PW - BX - (R == 0 ? 0 : F + R) )); BH=$(( PH - BY - (B == 0 ? 0 : F + B) ))
    "$FF" -hide_banner -loglevel error -y -i "$FAB" \
      -filter_complex "\
[0:v]scale=${W}:${H}:flags=lanczos,format=yuv420p,setsar=1[cor];\
color=c=black:s=${PW}x${PH}:r=${FPS:-25},format=gray,drawbox=x=${BX}:y=${BY}:w=${BW}:h=${BH}:c=white:t=fill,\
gblur=sigma=$(( F / 2 > 1 ? F / 2 : 1 )),crop=${W}:${H}:${F}:${F},format=yuv420p,setsar=1[masc];\
[cor][masc]hstack=inputs=2:shortest=1[v]" \
      -map "[v]" -shortest -c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p -movflags +faststart -an "${SAIDA}-alfa.mp4"
    "$FF" -hide_banner -loglevel error -y -i "$VOZ" -c:a aac -b:a 96k -ac 1 "${SAIDA}.m4a"
    node -e "const [cw,ch,x0,y0,w,h]=process.argv.slice(1).map(Number);const r=(v)=>Math.round(v*1e4)/1e4;
console.log(JSON.stringify({ancora:{x:r((x0+w/2)/cw),y:r((y0+h)/ch),altura:r(h/ch)}}))" "$CW" "$CH" "$X0" "$Y0" "$W" "$H"
    ;;
  *)
    sed -n '2,16p' "$0"; exit 1 ;;
esac
