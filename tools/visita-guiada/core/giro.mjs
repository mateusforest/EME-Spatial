// Geometria do giro e da âncora da corretora. Sem DOM, sem Node.
export const ESPERA_MAX_MS = 4000;

// Arredonda ruído de ponto flutuante (159.9999999999999 -> 160).
const limpo = (v) => Math.round(v * 1e6) / 1e6;
const limitar = (v, max) => Math.max(-max, Math.min(max, v));

export function limitesGiro({ imgW, imgH, telaW, telaH, modo }) {
  const escala = Math.max(telaW / imgW, telaH / imgH) * (modo === 'zoom' ? 1.25 : 1);
  return {
    escala,
    maxX: Math.max(0, limpo((imgW * escala - telaW) / 2)),
    maxY: Math.max(0, limpo((imgH * escala - telaH) / 2)),
  };
}

const GIRO_MINIMO = 80; // "zoom" só entra se o "largo" deixar girar menos que isto (tela deitada)

export function limitesDaCena(cena, telaW, telaH) {
  const base = { imgW: cena.w, imgH: cena.h, telaW, telaH };
  const largo = limitesGiro({ ...base, modo: 'largo' });
  return cena.giro === 'zoom' && largo.maxX < GIRO_MINIMO ? limitesGiro({ ...base, modo: 'zoom' }) : largo;
}

// Retângulo da imagem na tela, com 1 px de sobra para nenhuma borda subpixel aparecer no limite do giro.
export function retanguloCena(dims, lim, pos) {
  const width = dims.imgW * lim.escala + 1;
  const height = dims.imgH * lim.escala + 1;
  return { left: dims.telaW / 2 - width / 2 + pos.x, top: dims.telaH / 2 - height / 2 + pos.y, width, height };
}

// Retângulo da passagem (fora do "-m"): na altura da cena, com a largura da proporção do próprio vídeo, centrado
// no meio da cena. Passagem e cena com a mesma proporção: é exatamente o retângulo da cena. Cena mais larga
// (panorâmica): o vídeo não estica, e termina no miolo da cena. Sem as medidas do vídeo, o retângulo da cena.
export function retanguloPassagem(video, dims, lim, pos) {
  if (!(video?.w > 0 && video?.h > 0)) return retanguloCena(dims, lim, pos);
  const escala = (dims.imgH / video.h) * lim.escala;
  const width = video.w * escala + 1;
  const height = video.h * escala + 1;
  return { left: dims.telaW / 2 - width / 2 + pos.x, top: dims.telaH / 2 - height / 2 + pos.y, width, height };
}

// O "-m" do celular é o miolo 720×1080 do quadro 1920×1080, desenhado em "cover". Só serve quando a tela mostra
// no máximo esse miolo da cena: numa tela mais larga, o "cover" aproximaria mais que a cena, e o corte pularia.
const MIOLO = { w: 720, h: 1080 };
export function usarMiolo(cena, lim, telaW) {
  return telaW / lim.escala <= (cena.h * MIOLO.w) / MIOLO.h;
}

// O filme da parada (`fala.video_cena`) tem uma versão em pé (`video_cena_celular`, 720×1080, reenquadrada na
// corretora) para a tela em pé: até 4:5. Mais larga que isso, o filme deitado.
export const filmeEmPe = (telaW, telaH) => telaW > 0 && telaH > 0 && telaW / telaH <= 0.8;

// Qual arquivo do filme toca: o em pé quando a tela pede e ele existe; `cobrir` diz que ele ocupa a tela inteira.
export function filmeDaFala(fala, emPe) {
  if (!fala?.video_cena) return null;
  const cobrir = !!emPe && !!fala.video_cena_celular;
  return { src: cobrir ? fala.video_cena_celular : fala.video_cena, cobrir };
}

// Filme e voz andam juntos, e quem espera é a voz: enquanto o filme carrega (no começo e a cada engasgo da rede),
// ela fica segurada, até ESPERA_MAX_MS por vez e ESPERAS_FILME vezes por fala. Passou disso, a parada segue sem o
// filme (imagem, voz e retrato). O filme nunca pula para um trecho que ainda não baixou: isso trava de novo.
export const ESPERAS_FILME = 3;
export const SALTO_FILME_S = 0.6; // mais longe que isso da voz, o filme pula (se o trecho já baixou)
// Depois de um engasgo, o filme só volta com COLCHAO_S de vídeo baixado à frente (ou passados COLCHAO_MS):
// voltar com meio segundo de folga é engasgar de novo logo em seguida.
export const COLCHAO_S = 2;
export const COLCHAO_MS = 2000;
// Com este tanto de filme baixado à frente, os vídeos da parada seguinte já podem começar a baixar.
export const FOLGA_PRE_S = 6;

// Passo do filme para acompanhar a voz; `d` = segundos que ele está adiantado (negativo: atrasado).
// Só muda de passo com folga: no celular, trocar de velocidade a cada medida aparece como engasgo.
export function passoDoFilme(d, passo = 1) {
  const a = Math.abs(d);
  if (a < 0.04 || (passo === 1 && a < 0.12)) return 1;
  return d > 0 ? 0.94 : 1.06;
}

// O trecho [de, ate] já baixou? `faixas` = [[início, fim], ...], como em video.buffered.
export function trechoBaixado(faixas, de, ate) {
  return faixas.some(([a, b]) => a <= de + 0.05 && b >= ate);
}

export function posInicial(foco, lim, dims) {
  const x = (0.5 - foco) * dims.imgW * lim.escala;
  return { x: limitar(x, lim.maxX), y: 0 };
}

export function reajustar(pos, lim) {
  return { x: limitar(pos.x, lim.maxX), y: limitar(pos.y, lim.maxY) };
}

export function arrastar(pos, dx, dy, lim) {
  return reajustar({ x: pos.x + dx, y: pos.y + dy }, lim);
}

export function ancoraNaTela(ancora, pos, lim, dims) {
  const { imgW, imgH, telaW, telaH } = dims;
  const w = imgW * lim.escala;
  const h = imgH * lim.escala;
  const esq = telaW / 2 - w / 2 + pos.x;
  const topo = telaH / 2 - h / 2 + pos.y;
  const left = esq + ancora.x * w;
  const top = topo + ancora.y * h;
  const lado = left < 0 ? 'esquerda' : left > telaW ? 'direita' : null;
  return { left, top, altura: ancora.altura * h, visivel: lado === null, lado };
}

// `falhou`: o vídeo da passagem deu erro (rede, formato); não adianta esperar os 4 s.
export function escolherTransicao({ temPassagem, pronta, esperouMs, reduzirMovimento, falhou = false }) {
  if (!temPassagem) return 'esmaecer';
  if (reduzirMovimento) return 'esmaecer';
  if (falhou) return 'esmaecer';
  if (pronta) return 'passagem';
  if (esperouMs >= ESPERA_MAX_MS) return 'esmaecer';
  return 'esperar';
}
