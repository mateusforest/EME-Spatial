// Vídeo com transparência que toca em todo navegador, iPhone incluído: um MP4 comum com a cor
// na metade esquerda e a máscara (branco = corretora, preto = fundo) na metade direita.
// Um shader junta as duas metades num <canvas>. O iPhone só mostra transparência de vídeo em HEVC
// com alfa, que não sai fora de um Mac; este formato sai de qualquer ffmpeg.

const VS = 'attribute vec2 p; varying vec2 uv;'
  + 'void main(){ uv = vec2((p.x + 1.) * .5, (1. - p.y) * .5); gl_Position = vec4(p, 0., 1.); }';
const FS = 'precision mediump float; uniform sampler2D t; uniform float borda; varying vec2 uv;'
  + 'void main(){ float x = clamp(uv.x * .5, 0., .5 - borda);'
  + ' vec3 c = texture2D(t, vec2(x, uv.y)).rgb; float a = texture2D(t, vec2(x + .5, uv.y)).g;'
  + ' gl_FragColor = vec4(c * a, a); }';

/** Devolve { iniciar, parar } ou null quando o navegador não tem WebGL. */
export function criarAlfa(canvas, video) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const sombreador = (tipo, fonte) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sombreador(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sombreador(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const borda = gl.getUniformLocation(prog, 'borda');
  const rvfc = typeof video.requestVideoFrameCallback === 'function';
  let ativo = false;
  let pedido = 0;

  function desenhar() {
    if (video.readyState < 2 || !video.videoWidth) return;
    const w = video.videoWidth / 2;
    const h = video.videoHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform1f(borda, 1 / video.videoWidth);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function quadro() {
    if (!ativo) return;
    desenhar();
    pedido = rvfc ? video.requestVideoFrameCallback(quadro) : requestAnimationFrame(quadro);
  }
  const cancelar = () => { if (pedido) (rvfc ? video.cancelVideoFrameCallback(pedido) : cancelAnimationFrame(pedido)); pedido = 0; };
  // um quadro novo depois de pular ou voltar com o vídeo parado
  video.addEventListener('seeked', () => { if (ativo) desenhar(); });

  return {
    iniciar() { if (ativo) return; ativo = true; desenhar(); quadro(); },
    parar() { ativo = false; cancelar(); },
  };
}
