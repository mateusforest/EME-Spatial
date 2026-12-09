#!/usr/bin/env bash
# Abertura do Residencial Atlântico: quadros das vistas (o que a página usa: <vista>.webp, -m.webp e -p.webp),
# passagens entre vistas vizinhas (ida e volta) e a entrada rápida com som.
# Desde 2026-12-09 a abertura da página troca de vista por fusão entre os quadros: as passagens e a entrada em
# vídeo continuam saindo daqui, mas a página não as carrega. Uso: FF=<ffmpeg com libx264> bash montar-vistas.sh
# SO="fachada-piscina estar-living" refaz só essas passagens (e os quadros e miniaturas das vistas de chegada).
# As tomadas 1c e 4 a 7 saem do chicote.py (aproximação + giro rápido + chegada, só com imagem real).
set -e
FF=${FF:-ffmpeg}
AQUI=$(cd "$(dirname "$0")" && pwd)
V="$AQUI/../voo"
OUT="$AQUI/../../../public/assets/residencial-atlantico/vistas"
A="$AQUI/../../../public/assets/residencial-atlantico"
mkdir -p "$OUT"
N="scale=1920:1080:flags=lanczos,setsar=1"
M="crop=720:1080:600:0"                     # celular: o miolo do quadro, sem reduzir
# quadro parado para tela em pé: 720 px em volta do assunto de cada vista (x do canto esquerdo do recorte no quadro
# de 1920; 600 = miolo). Os mesmos números estão em build.mjs (VIEWS, campo x), que deles tira o enquadre no tablet
foco() { case "$1" in sacada) echo 1080;; estar) echo 260;; living) echo 150;; cozinha) echo 1040;; lobby) echo 700;; *) echo 600;; esac; }
X="-c:v libx264 -preset slow -pix_fmt yuv420p -profile:v high -g 48 -movflags +faststart"

# passagem $1 (tomada) liga a vista $2 à vista $3; a volta é a mesma tomada invertida
quer() { [ -z "$SO" ] || [[ " $SO " == *" $1 "* ]]; }
pass() {
  quer "$2-$3" || return 0
  $FF -v error -y -i "$V/$1" -vf "$N" $X -crf 19 -an "$OUT/$2-$3.mp4"
  $FF -v error -y -i "$V/$1" -vf "$N,reverse" $X -crf 19 -an "$OUT/$3-$2.mp4"
  $FF -v error -y -i "$V/$1" -vf "$N,$M" $X -crf 20 -an "$OUT/$2-$3-m.mp4"
  $FF -v error -y -i "$V/$1" -vf "$N,$M,reverse" $X -crf 20 -an "$OUT/$3-$2-m.mp4"
}
if [ -z "$SO_ENTRADA" ]; then
pass 0-nuvens-fachada.mp4 nuvens fachada
pass 1c-fachada-piscina.mp4 fachada piscina
pass 2-piscina-sacada.mp4 piscina sacada
pass 3-sacada-estar.mp4 sacada estar
pass 4-estar-living.mp4 estar living
pass 5-living-cozinha.mp4 living cozinha
pass 6-cozinha-lobby.mp4 cozinha lobby
pass 7-lobby-academia.mp4 lobby academia
fi

# quadro parado de cada vista = o quadro exato onde a passagem chega (a troca não pula)
quadro() { # $1 tomada, $2 vista, $3 first|last, $4 passagem que chega nela
  quer "$4" || return 0
  if [ "$3" = first ]; then $FF -v error -y -i "$V/$1" -vf "$N" -frames:v 1 -c:v libwebp -quality 90 "$OUT/$2.webp"
  else $FF -v error -y -sseof -0.08 -i "$V/$1" -vf "$N" -update 1 -c:v libwebp -quality 90 "$OUT/$2.webp"; fi
}
[ -z "$SO_ENTRADA" ] && {
quadro 0-nuvens-fachada.mp4 nuvens first nuvens-fachada
quadro 0-nuvens-fachada.mp4 fachada last nuvens-fachada
quadro 1c-fachada-piscina.mp4 piscina last fachada-piscina
quadro 2-piscina-sacada.mp4 sacada last piscina-sacada
quadro 3-sacada-estar.mp4 estar last sacada-estar
quadro 4-estar-living.mp4 living last estar-living
quadro 5-living-cozinha.mp4 cozinha last living-cozinha
quadro 6-cozinha-lobby.mp4 lobby last cozinha-lobby
quadro 7-lobby-academia.mp4 academia last lobby-academia

# miniaturas da coluna e a vista para tela em pé (recorte em volta do assunto, sem reduzir: mais leve no celular)
for v in nuvens fachada piscina sacada estar living cozinha lobby academia; do
  [ -z "$SO" ] || [[ " $SO " == *"-$v "* ]] || continue
  $FF -v error -y -i "$OUT/$v.webp" -vf "scale=208:117:force_original_aspect_ratio=increase,crop=208:117" -c:v libwebp -quality 82 "$OUT/$v-p.webp"
  $FF -v error -y -i "$OUT/$v.webp" -vf "crop=720:1080:$(foco $v):0" -c:v libwebp -quality 88 "$OUT/$v-m.webp"
done
}

[ -n "$SO" ] && { ls -la "$OUT"; exit 0; }

# entrada: desce do céu acelerada (com rastro de movimento), freia de repente diante da fachada e segura o quadro
# chega na fachada em ~3,3 s e assenta até 4,45 s; depois 1,6 s parado com o mar entrando
VF="[0:v]$N,split=3[a][b][c];
[a]trim=0:8.6,setpts=(PTS-STARTPTS)/2.6,tmix=frames=3,fps=30[s1];
[b]trim=8.6:9.4,setpts=(PTS-STARTPTS)/1.6,fps=30[s2];
[c]trim=9.4,setpts=PTS-STARTPTS,fps=30,tpad=stop_mode=clone:stop_duration=1.6[s3];
[s1][s2][s3]concat=n=3:v=1:a=0"
AF="[1:a]afade=t=out:st=3.3:d=0.15[w];
[2:a]adelay=2760:all=1,volume=2[h];
[3:a]adelay=3320:all=1,volume=3[t];
[4:a]adelay=3200:all=1,volume=4,afade=t=in:st=3.2:d=0.5,afade=t=out:st=5.0:d=1.0[m];
[w][h][t][m]amix=inputs=4:normalize=0:duration=longest,atrim=0:6.05,alimiter=limit=0.7:level=0"
S="$AQUI/som"
for alvo in entrada entrada-m; do
  if [ $alvo = entrada ]; then VV="$VF[v]"; else VV="$VF,$M[v]"; fi
  $FF -v error -y -i "$V/0-nuvens-fachada.mp4" -i "$S/vento.wav" -i "$S/passada2.wav" -i "$S/parada.wav" -i "$S/mar.wav" \
    -filter_complex "$VV;$AF[s]" -map "[v]" -map "[s]" $X -crf 19 -c:a aac -b:a 160k -ar 48000 -shortest "$OUT/$alvo.mp4"
done

# som curto das passagens (toca só com o som ligado)
$FF -v error -y -i "$S/passagem.wav" -af "volume=6,afade=t=in:d=0.2,afade=t=out:st=2.2:d=0.8,alimiter=limit=0.7:level=0" -c:a libmp3lame -b:a 128k "$OUT/passagem.mp3"
ls -la "$OUT"
