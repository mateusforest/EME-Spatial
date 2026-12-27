// Motor da visita 360° do Residencial Atlântico (WebGL2, sem biblioteca).
// Cada panorama é um cubo de seis faces visto do centro. Para ir ao ponto vizinho a câmera anda de verdade: cada vista vira
// um relevo (a distância de cada direção vem de um mapa por ponto) e é desenhada de onde a câmera está no caminho. O caminho
// é reto ou passa pelo vão da porta, quando o passeio diz por onde. Cada vista só anda até onde enxerga bem (metade do espaço
// livre à frente, até a beira dos móveis, menos onde há muita beira para abrir buraco). Se as duas juntas cobrem o caminho, a
// câmera anda ele inteiro e uma preenche o que a outra não via; se não cobrem (trecho longo, porta, parede no meio), a de saída
// avança a sua parte, a de chegada chega a dela e o meio passa numa fusão curta, sem nada atravessado nem esticado na tela.
// Onde o relevo estica ele é cortado; o pouco que sobra é preenchido com uma versão lisa do relevo. Longe demais, em outro
// andar ou sem mapa de distância, a vista vira para lá, aproxima e funde. Com filme da caminhada, ele toca inteiro. Onde a
// máscara marca o mar, a imagem escorre devagar para a praia.
// Eixos: x = leste, y = cima, -z = mar (yaw 0 olha para o mar, positivo gira para o leste).
(() => {
  'use strict';

  const VS = `#version 300 es
  in vec2 a_uv;
  uniform mat4 u_vp;
  out vec3 v_pos;
  void main() {
    float yaw = (a_uv.x - 0.5) * 6.283185307, pit = (0.5 - a_uv.y) * 3.141592654;
    vec3 d = vec3(sin(yaw) * cos(pit), sin(pit), -cos(yaw) * cos(pit));
    v_pos = d * 40.0;
    gl_Position = u_vp * vec4(v_pos, 1.0);
  }`;

  // relevo: um vértice por célula do mapa de distância; a câmera sai do centro (u_desloc) e a perspectiva aparece
  const VSR = `#version 300 es
  in vec2 a_ij;
  uniform sampler2D u_prof;
  uniform vec2 u_tam;
  uniform vec3 u_desloc;
  uniform float u_liso;
  uniform mat4 u_vp;
  out vec3 v_pos;
  out vec3 v_cam;
  void main() {
    vec2 rr = texelFetch(u_prof, ivec2(int(a_ij.x) % int(u_tam.x), int(a_ij.y)), 0).rg;
    float r = u_liso > 0.5 ? rr.g : rr.r;
    float yaw = ((a_ij.x + 0.5) / u_tam.x - 0.5) * 6.283185307, pit = (0.5 - (a_ij.y + 0.5) / u_tam.y) * 3.141592654;
    v_pos = vec3(sin(yaw) * cos(pit), sin(pit), -cos(yaw) * cos(pit)) * r;
    v_cam = v_pos - u_desloc;
    gl_Position = u_vp * vec4(v_cam, 1.0);
  }`;

  const FS = `#version 300 es
  precision highp float;
  //RELEVO
  in vec3 v_pos;
  uniform samplerCube u_cubo;
  uniform sampler2D u_mar;
  uniform float u_temMar, u_tempo, u_alfa, u_altura;
  out vec4 saida;
  vec2 eq(vec3 d) { return vec2(atan(d.x, -d.z) * 0.15915494 + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) * 0.31830989); }
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  // uma camada do mar: a imagem lida um pouco atrás (a onda já andou), só onde a origem também é mar
  vec3 camada(vec3 c0, vec2 q) {
    vec3 d = normalize(vec3(q.x, -u_altura, q.y));
    return mix(c0, texture(u_cubo, d).rgb, smoothstep(0.55, 0.98, texture(u_mar, eq(d)).r));
  }
  void main() {
    vec3 d = normalize(v_pos);
  #ifdef RELEVO
    // de que ângulo a vista de origem via esta superfície (sa) e de que ângulo a câmera a vê agora (sb). Quase de perfil na
    // origem é o lençol que liga o que está perto ao que está longe: sai quando a câmera o vê esticado mais de 3,5 vezes, e ali
    // aparece a outra vista. Superfície de verdade só sai quando esticou demais. Sem corte (u_corte 0) a vista sai inteira, sem furo
    vec3 nr = normalize(cross(dFdx(v_pos), dFdy(v_pos)));
    float sa = abs(dot(nr, d)), sb = abs(dot(nr, normalize(v_cam)));
    float gr = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));      // a beira do corte sai em grão fino, não em degrau
    if (u_corte > 0.0 && sb > sa * (sa < u_corte ? 3.5 : 8.0) * u_rigor * (0.85 + 0.3 * gr)) discard;
  #endif
    vec3 c = texture(u_cubo, d).rgb;
    if (u_temMar > 0.5 && d.y < -0.004) {
      float m = texture(u_mar, eq(d)).r;
      if (m > 0.02) {
        vec2 p = d.xz * (u_altura / -d.y);                 // ponto na água, em metros (x = leste, y = para a terra)
        float longe = length(p);
        vec2 onda = vec2(ruido(p * 0.13 + vec2(0.0, -u_tempo * 0.30)), ruido(p * 0.10 + vec2(7.3, -u_tempo * 0.24))) - 0.5;
        float f0 = fract(u_tempo / 4.0), f1 = fract(u_tempo / 4.0 + 0.5);
        vec2 praia = vec2(0.0, 5.0);                       // metros que a espuma anda por ciclo
        vec3 a = camada(c, p - praia * (f0 - 0.5) + onda * 0.9);
        vec3 b = camada(c, p - praia * (f1 - 0.5) + onda * 0.9);
        vec3 vivo = mix(a, b, abs(2.0 * f0 - 1.0));
        vivo *= 1.0 + 0.07 * (ruido(p * 0.55 + vec2(u_tempo * 0.5, -u_tempo * 0.8)) - 0.5);      // a superfície respira
        // ondulação: faixas de luz e sombra paralelas à praia, andando para a areia a uns 3 m/s (some com a distância)
        float crista = sin(6.2831853 * (p.y / 17.0 - u_tempo / 5.5) + 3.0 * (onda.x + onda.y) + 6.0 * ruido(p * 0.02));
        vivo *= 1.0 + 0.045 * crista * (1.0 - smoothstep(120.0, 420.0, longe));
        c = mix(c, vivo, smoothstep(0.3, 0.95, m) * (1.0 - smoothstep(260.0, 520.0, longe)));
      }
    }
    saida = vec4(c, u_alfa);
  }`;

  // caminhada filmada: o quadro do filme (100 x 90 graus) enche a tela conforme a abertura da vista
  const VSF = `#version 300 es
  in vec2 a_uv; uniform vec2 u_esc; out vec2 v_t;
  void main() { vec2 p = a_uv * 2.0 - 1.0; v_t = 0.5 + 0.5 * vec2(p.x, -p.y) * u_esc; gl_Position = vec4(p, 0.0, 1.0); }`;
  const FSF = `#version 300 es
  precision highp float;
  in vec2 v_t; uniform sampler2D u_filme; uniform float u_alfa; out vec4 saida;
  void main() { saida = vec4(texture(u_filme, v_t).rgb, u_alfa); }`;
  const FSR = FS.replace('//RELEVO', '#define RELEVO\n  in vec3 v_cam;\n  uniform float u_corte, u_rigor;');
  const ALCANCE = 2.6, PARTE = 0.5, BEIRA = 0.5, FURO = 0.45;      // cada vista anda no máximo 2,6 m do seu centro, metade do espaço livre que tem à frente, para 50 cm antes da passagem (o marco da porta, de perto, entorta) e menos onde há muita beira para abrir buraco
  const CORTE = 0.12, TROCA = 0.12, FOLGA = 0.3, LONGE = 14;      // relevo: é lençol o que a origem via a menos de 7 graus; as duas vistas se cruzam em 24% do caminho, e a de saída some 30 cm antes do que está na frente; além de 14 m não se anda até lá
  const TX = Math.tan(50 * Math.PI / 180), TY = 1, VIRA = 450, CHEGA = 220, PITCH = -4, AVANCO = 0.22;

  const RAD = Math.PI / 180, NX = 96, NY = 48, FUNDO = [11 / 255, 22 / 255, 29 / 255];
  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
  // A mesma conta no worker e no modo de compatibilidade.
  async function calcularRelevo(px, w, h, MW, MH) {
    // Sem worker, devolva o controle ao navegador entre blocos do mapa.
    const local = typeof document !== 'undefined';
    let inicio = performance.now();
    const d = new Float32Array(MW * MH).fill(500);
    for (let j = 0; j < h; j++) {
      if (local && j % 32 === 0 && performance.now() - inicio > 6) { await quadro(); inicio = performance.now(); }
      const J = Math.min(MH - 1, Math.floor(j * MH / h)) * MW;
      for (let i = 0; i < w; i++) {
        const q = (j * w + i) * 4, inv = (px[q] * 256 + px[q + 1]) / 65535, k = J + Math.min(MW - 1, Math.floor(i * MW / w));
        if (inv > 0.004) { const r = Math.max(0.3, 2 / inv - 2); if (r < d[k]) d[k] = r; }
      }
    }
    // versão lisa do mapa (o inverso da distância, borrado): é com ela que se preenche o que nenhuma das duas vistas viu, sem rasgar a imagem em fiapos
    const liso = new Float32Array(MW * MH), tmp = new Float32Array(MW * MH), R = Math.round(MW / 100), n = 2 * R + 1;
    for (let k = 0; k < liso.length; k++) liso[k] = 1 / d[k];
    for (let vez = 0; vez < 2; vez++) {
      for (let j = 0; j < MH; j++) {       // na horizontal, dando a volta
        if (local && j % 32 === 0 && performance.now() - inicio > 6) { await quadro(); inicio = performance.now(); }
        const J = j * MW; let s = 0;
        for (let i = -R; i <= R; i++) s += liso[J + (i + MW) % MW];
        for (let i = 0; i < MW; i++) { tmp[J + i] = s / n; s += liso[J + (i + R + 1) % MW] - liso[J + (i - R + MW) % MW]; }
      }
      for (let i = 0; i < MW; i++) {       // na vertical, parando nas bordas
        if (local && i % 32 === 0 && performance.now() - inicio > 6) { await quadro(); inicio = performance.now(); }
        let s = 0;
        for (let j = -R; j <= R; j++) s += tmp[limitar(j, 0, MH - 1) * MW + i];
        for (let j = 0; j < MH; j++) { liso[j * MW + i] = s / n; s += tmp[Math.min(MH - 1, j + R + 1) * MW + i] - tmp[Math.max(0, j - R) * MW + i]; }
      }
    }
    const rg = new Float32Array(MW * MH * 2);
    for (let k = 0; k < d.length; k++) { rg[2 * k] = d[k]; rg[2 * k + 1] = 1 / liso[k]; }
    return { d, rg };
  }

  // O mar usa somente o canal vermelho. Extraia-o fora da animação, em faixas
  // para não manter uma segunda cópia RGBA da máscara inteira de 4096 x 2048.
  async function canalMar(blob) {
    const im = await createImageBitmap(blob);
    try {
      const { width: w, height: h } = im, linhas = 128;
      const x = new OffscreenCanvas(w, linhas).getContext('2d', { willReadFrequently: true });
      const pixels = new Uint8Array(w * h);
      for (let y = 0; y < h; y += linhas) {
        const n = Math.min(linhas, h - y);
        x.drawImage(im, 0, y, w, n, 0, 0, w, n);
        const rgba = x.getImageData(0, 0, w, n).data;
        for (let i = 0; i < n * w; i++) pixels[y * w + i] = rgba[i * 4];
      }
      return { pixels, w, h };
    } finally { im.close(); }
  }

  // O próprio script versionado também funciona como worker.
  if (typeof document === 'undefined') {
    self.onmessage = async ({ data: { id, tipo, args } }) => {
      try {
        if (tipo === 'mar') {
          const { pixels, w, h } = await canalMar(args[0]);
          self.postMessage({ id, pixels, w, h }, [pixels.buffer]);
        } else {
          const { d, rg } = await calcularRelevo(...args);
          self.postMessage({ id, d, rg }, [d.buffer, rg.buffer]);
        }
      } catch { self.postMessage({ id, falhou: true }); }
    };
    return;
  }

  const scriptMotor = document.currentScript?.src;
  let worker, proximoId = 0;
  const calculos = new Map();
  function pararWorker() {
    worker?.terminate();
    worker = null;
    for (const terminar of calculos.values()) terminar(null);
  }
  async function calcularAsync(tipo, ...args) {
    if (worker === undefined && scriptMotor && window.Worker) {
      try {
        worker = new Worker(scriptMotor);
        worker.onmessage = ({ data }) => calculos.get(data.id)?.(data);
        worker.onerror = worker.onmessageerror = pararWorker;
      } catch { pararWorker(); }
    }
    if (!worker) return null;
    const resultado = await new Promise(resolve => {
      const id = ++proximoId, limite = setTimeout(pararWorker, 3000);
      calculos.set(id, valor => {
        clearTimeout(limite);
        calculos.delete(id);
        resolve(valor);
      });
      // Mantenha os pixels originais disponíveis caso o navegador bloqueie o worker.
      try { worker.postMessage({ id, tipo, args }); } catch { pararWorker(); }
    });
    return resultado?.falhou ? null : resultado;
  }

  // numa aba em segundo plano o navegador não chama requestAnimationFrame: o relógio garante que a troca de vista termina
  const quadro = () => new Promise(r => { let foi = false; const f = () => { if (!foi) { foi = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 150); });
  const suave = k => k * k * (3 - 2 * k), macio = k => k * k * k * (k * (k * 6 - 15) + 10);
  const volta = g => ((g + 180) % 360 + 360) % 360 - 180;

  // rede de celular falha às vezes: tenta mais uma vez antes de desistir
  const baixar = (url, prio, sinal) => baixarUma(url, prio, sinal).catch(e => (sinal && sinal.aborted ? Promise.reject(e) : new Promise(r => setTimeout(r, 700)).then(() => baixarUma(url, prio, sinal))));
  // Rede. As vistas vão por uma conexão e os filmes por outra (no navegador, credentials separa as duas): um filme pesado nunca fica na frente da vista que a pessoa pediu.
  // O endereço já leva a versão (?v=), então o que está guardado vale sem perguntar de novo ao servidor.
  const pedir = (url, o) => fetch(url, o).then(r => (r.ok ? r.blob() : Promise.reject(new Error(url))));
  const PACIENCIA = 3000, ESPERA_FILME = 2500;
  // se a vista não chegar em PACIENCIA ms (ou falhar), pede de novo pelo outro caminho e fica com a que chegar primeiro
  // prio 'low' é o que pode esperar (a versão nítida); sinal larga o pedido quando a pessoa já foi para outro lugar
  function buscarVista(url, prio = 'high', sinal) {
    return new Promise((ok, erro) => {
      const a = new AbortController(), b = new AbortController();
      let abertos = 1, reforcado = false, fim = false;
      if (sinal && sinal.aborted) { erro(new Error('largado')); return; }
      if (sinal) sinal.addEventListener('abort', () => { if (fim) return; fim = true; clearTimeout(t); a.abort(); b.abort(); erro(new Error('largado')); }, { once: true });
      const certo = outro => v => { if (fim) return; fim = true; clearTimeout(t); outro.abort(); ok(v); };
      const falhou = e => { abertos--; if (fim) return; if (!reforcado) reforcar(); else if (!abertos) { fim = true; erro(e); } };
      const reforcar = () => {
        if (fim || reforcado) return;
        reforcado = true; clearTimeout(t); abertos++;
        pedir(url, { signal: b.signal, credentials: 'omit', cache: 'no-store', priority: prio }).then(certo(a), falhou);
      };
      const t = setTimeout(reforcar, PACIENCIA);
      pedir(url, { signal: a.signal, cache: 'force-cache', priority: prio }).then(certo(b), falhou);
    });
  }
  // Somente as faces da próxima vista. Não decodifique imagens especulativas.
  const emCurso = new Map();
  function adiantar(url) {
    if (!emCurso.has(url)) {
      const pedido = pedir(url, { cache: 'force-cache', priority: 'low' })
        .finally(() => emCurso.delete(url));
      emCurso.set(url, pedido);
    }
    return emCurso.get(url).then(() => true, () => false);
  }
  function baixarUma(url, prio, sinal) {
    if (self.createImageBitmap && emCurso.has(url)) {
      const normal = () => buscarVista(url, prio, sinal);
      return Promise.race([emCurso.get(url), new Promise(r => setTimeout(r, PACIENCIA, null))])
        .then(b => b || normal(), normal).then(b => createImageBitmap(b));
    }
    if (self.createImageBitmap) return buscarVista(url, prio, sinal).then(b => createImageBitmap(b));
    return new Promise((ok, erro) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => erro(new Error(url)); im.src = url; });
  }

  window.criarMotor = function (palco, op = {}) {
    const tela = document.createElement('canvas');
    tela.setAttribute('aria-hidden', 'true');
    palco.append(tela);
    const gl = tela.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) { tela.remove(); return null; }
    const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---------------------------------------------------------------- programa e malha
    const compilar = (tipo, fonte) => { const s = gl.createShader(tipo); gl.shaderSource(s, fonte); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, compilar(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compilar(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, 'a_uv'); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const U = {};
    for (const n of ['u_vp', 'u_cubo', 'u_mar', 'u_temMar', 'u_tempo', 'u_alfa', 'u_altura']) U[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(U.u_cubo, 0); gl.uniform1i(U.u_mar, 2);
    const pf = gl.createProgram();
    gl.attachShader(pf, compilar(gl.VERTEX_SHADER, VSF)); gl.attachShader(pf, compilar(gl.FRAGMENT_SHADER, FSF)); gl.bindAttribLocation(pf, 0, 'a_uv'); gl.linkProgram(pf);
    if (!gl.getProgramParameter(pf, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pf));
    const UF = { esc: gl.getUniformLocation(pf, 'u_esc'), alfa: gl.getUniformLocation(pf, 'u_alfa') };
    gl.useProgram(pf); gl.uniform1i(gl.getUniformLocation(pf, 'u_filme'), 3); gl.useProgram(prog);
    // relevo: programa e malha só são montados quando chega o primeiro mapa de distância
    const fina = !matchMedia('(pointer: coarse)').matches, MW = fina ? 1024 : 512, MH = MW / 2;
    let pr = null, UR = null, vaoR = null, nR = 0;
    function montarRelevo() {
      pr = gl.createProgram();
      gl.attachShader(pr, compilar(gl.VERTEX_SHADER, VSR)); gl.attachShader(pr, compilar(gl.FRAGMENT_SHADER, FSR)); gl.bindAttribLocation(pr, 0, 'a_ij'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      UR = {}; for (const n of ['u_vp', 'u_cubo', 'u_prof', 'u_mar', 'u_temMar', 'u_tempo', 'u_alfa', 'u_altura', 'u_desloc', 'u_tam', 'u_corte', 'u_rigor', 'u_liso']) UR[n] = gl.getUniformLocation(pr, n);
      gl.useProgram(pr); gl.uniform1i(UR.u_cubo, 0); gl.uniform1i(UR.u_prof, 1); gl.uniform1i(UR.u_mar, 2); gl.uniform2f(UR.u_tam, MW, MH); gl.useProgram(prog);
      const ij = new Float32Array((MW + 1) * MH * 2), id = new Uint32Array(MW * (MH - 1) * 6);
      for (let j = 0, k = 0; j < MH; j++) for (let i = 0; i <= MW; i++) { ij[k++] = i; ij[k++] = j; }
      for (let j = 0, k = 0; j < MH - 1; j++) for (let i = 0; i < MW; i++) {
        const a = j * (MW + 1) + i, b = a + MW + 1;
        id[k++] = a; id[k++] = b; id[k++] = a + 1; id[k++] = a + 1; id[k++] = b; id[k++] = b + 1;
      }
      vaoR = gl.createVertexArray(); gl.bindVertexArray(vaoR); nR = id.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, ij, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, id, gl.STATIC_DRAW);
      gl.bindVertexArray(vao);
    }
    const texFilme = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texFilme);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const uv = new Float32Array((NX + 1) * (NY + 1) * 2), ind = new Uint32Array(NX * NY * 6);
    for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { uv[k++] = i / NX; uv[k++] = j / NY; }
    for (let j = 0, k = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const a = j * (NX + 1) + i, b = a + NX + 1;
      ind[k++] = a; ind[k++] = b; ind[k++] = a + 1; ind[k++] = a + 1; ind[k++] = b; ind[k++] = b + 1;
    }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ind, gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);

    // ---------------------------------------------------------------- texturas
    // RGBA mantém os canais do bitmap, sem reempacotar os pixels em RGB a cada face.
    const ladoDe = new WeakMap();      // lado, em pixels, das faces de cada textura: diz se a tela pede a versão nítida
    async function enviarCubo(urls, mip, vivo, porQuadro, prio, sinal) {
      const imgs = await Promise.all(urls.map(u => baixar(u, prio, sinal)));
      const largar = () => imgs.forEach(i => i.close && i.close());
      if (!vivo()) { largar(); return null; }
      const tex = gl.createTexture();
      for (let f = 0; f < 6; f++) {
        if (porQuadro && f && f % porQuadro === 0) { await quadro(); if (!vivo()) { largar(); gl.deleteTexture(tex); return null; } }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
        gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, imgs[f]);
      }
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (mip) { gl.generateMipmap(gl.TEXTURE_CUBE_MAP); if (aniso) gl.texParameterf(gl.TEXTURE_CUBE_MAP, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
      ladoDe.set(tex, imgs[0].width);
      largar();
      return tex;
    }

    async function lerMar(url) {
      let mar = null, im;
      if (self.OffscreenCanvas && self.createImageBitmap && self.Worker) {
        const blob = await buscarVista(url).catch(() => null);
        if (blob) {
          mar = await calcularAsync('mar', blob);
          if (!mar) im = await createImageBitmap(blob);
        }
      }
      if (!mar && !im) im = await baixar(url);
      if ((mar ? mar.w : im.width) > maxTex) { im?.close?.(); return null; }
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t);
      if (mar) {
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, mar.w, mar.h, 0, gl.RED, gl.UNSIGNED_BYTE, mar.pixels);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, im);
        im.close?.();
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    // distância por direção: PNG de 1024 x 512 com 16 bits em R (alto) e G (baixo) de 65535 * 2 / (2 + d); 0 = céu.
    // Vira uma textura de MW x MH com o mais perto de cada célula (objeto fino não some) e fica também na memória, para medir o caminho
    async function lerProf(url) {
      const im = await baixar(url), w = im.width, h = im.height;
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); if (im.close) im.close();
      const px = x.getImageData(0, 0, w, h).data;
      const { d, rg } = await calcularAsync('relevo', px, w, h, MW, MH) || await calcularRelevo(px, w, h, MW, MH);
      if (!pr) montarRelevo();
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, MW, MH, 0, gl.RG, gl.FLOAT, rg);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return { t, d };
    }
    // o mais perto que há na altura dos olhos, bem na direção do caminho: até onde a câmera pode ir sem atravessar nada
    function livre(d, dir, cone = 6) {
      const y0 = Math.atan2(dir[0], -dir[2]) / RAD, p0 = Math.asin(limitar(dir[1] / (Math.hypot(...dir) || 1), -1, 1)) / RAD;
      let perto = 500;
      for (let dy = -cone; dy <= cone; dy += cone / 3) for (let dp = -cone; dp <= cone; dp += cone / 3) {
        const u = ((y0 + dy) / 360 + 1.5) % 1, v = limitar(0.5 - (p0 + dp) / 180, 0, 1);
        perto = Math.min(perto, d[Math.min(MH - 1, Math.floor(v * MH)) * MW + Math.min(MW - 1, Math.floor(u * MW))]);
      }
      return perto;
    }
    // quanto do que se vê vira buraco (o que a vista não viu, atrás da beira de cada coisa) por metro andado numa direção: soma,
    // em cada beira do mapa dentro do campo de visão, o quanto ela abre com o passo. Sala cheia de móveis e fachada de vidro com
    // montantes abrem muito; corredor e garagem, quase nada
    function furos(d, dir) {
      const y0 = Math.atan2(dir[0], -dir[2]), i0 = Math.round((y0 / (2 * Math.PI) + 0.5) * MW), ni = Math.round(50 / 360 * MW), nj = Math.round(45 / 180 * MH), D = 2 * Math.PI / MW;
      let soma = 0;
      for (let j = MH / 2 - nj; j < MH / 2 + nj; j++) {
        const p = -(j - MH / 2 + 0.5) / MH * Math.PI, cp = Math.cos(p);
        for (let k = -ni; k < ni; k++) {
          const i = ((i0 + k) % MW + MW) % MW, a = k / MW * 2 * Math.PI, q = j * MW + i, r = d[q], rh = d[j * MW + (i + 1) % MW], rv = d[q + MW];
          const st = Math.sqrt(Math.max(0, 1 - (Math.cos(a) * cp) ** 2)), rad = Math.hypot(a * cp, p) + 1e-6;
          if (Math.max(r, rh) > 1.12 * Math.min(r, rh)) soma += Math.abs(1 / r - 1 / rh) * st * Math.abs(a * cp) / rad * D;
          if (Math.max(r, rv) > 1.12 * Math.min(r, rv)) soma += Math.abs(1 / r - 1 / rv) * st * Math.abs(p) / rad * D * cp;
        }
      }
      return soma / (2 * 50 * RAD * 2 * Math.sin(45 * RAD));
    }
    // quanto uma vista pode andar numa direção e continuar inteira: metade do caminho até o que está na altura dos olhos (parede,
    // porta, armário), e até pouco depois da beira do que é baixo (sofá, mesa, cama): por cima dele a vista não tem o que mostrar.
    // Mede numa faixa estreita, da cabeça ao piso; o piso em si não conta
    function alcanceDe(d, dir) {
      const y0 = Math.atan2(dir[0], -dir[2]) / RAD, chao = Math.min(d[(MH - 1) * MW], d[(MH - 1) * MW + (MW >> 1)], 3);
      let alto = 500, baixo = 500;
      for (let dy = -7; dy <= 7; dy += 3.5) for (let dp = -42; dp <= 9; dp += 3) {
        const u = ((y0 + dy) / 360 + 1.5) % 1, v = 0.5 - dp / 180;
        const r = d[Math.min(MH - 1, Math.floor(v * MH)) * MW + Math.min(MW - 1, Math.floor(u * MW))], desce = -r * Math.sin(dp * RAD), h = r * Math.cos(dp * RAD);
        if (desce < 0.55) alto = Math.min(alto, h); else if (desce < chao - 0.25) baixo = Math.min(baixo, h);
      }
      return Math.min(ALCANCE, PARTE * alto, baixo + 0.25, FURO / Math.max(furos(d, dir), 1e-3));
    }

    // a máscara do mar e a distância são do ponto (não mudam com a hora): ficam guardadas para os últimos pontos visitados e os vizinhos
    const doPonto = new Map();
    function auxiliares(cena) {
      let a = doPonto.get(cena.ponto);
      if (a) { doPonto.delete(cena.ponto); doPonto.set(cena.ponto, a); return a.pronto; }
      a = { mar: null, prof: null, mapa: null };
      a.pronto = (cena.mar ? lerMar(cena.mar).then(t => { a.mar = t; }, () => {}) : Promise.resolve()).then(() => a);
      a.relevo = cena.prof ? lerProf(cena.prof.replace('{n}', MW)).then(m => { a.prof = m.t; a.mapa = m.d; }, () => {}) : Promise.resolve();      // não segura a vista: só a caminhada espera por ele ({n} = 1024 no computador, 512 no celular)
      doPonto.set(cena.ponto, a);
      for (const [k, v] of doPonto) {
        if (doPonto.size <= 14) break;
        if ((atual && atual.cena.ponto === k) || k === cena.ponto) continue;
        doPonto.delete(k); v.pronto.then(x => gl.deleteTexture(x.mar)); v.relevo.then(() => gl.deleteTexture(v.prof));
      }
      return a.pronto;
    }

    // ---------------------------------------------------------------- estado
    let yaw = 0, pitch = 0, hfov = 98, sujo = true, parado = false;
    let atual = null, trans = null, senha = 0, ultimo = 0;
    let toque = null, vel = [0, 0], dedos = new Map(), pinca = 0, mexendo = false, fixo = null;
    const vp = new Float32Array(16), base = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1], fy: 1, asp: 1 };

    function medir() {
      const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(palco.clientWidth * dpr), h = Math.round(palco.clientHeight * dpr);
      if (w && h && (tela.width !== w || tela.height !== h)) { tela.width = w; tela.height = h; sujo = true; }
    }

    function camera(y0 = yaw, p0 = pitch, h0 = hfov) {
      const cy = Math.cos(y0 * RAD), sy = Math.sin(y0 * RAD), cp = Math.cos(p0 * RAD), sp = Math.sin(p0 * RAD);
      const f = [sy * cp, sp, -cy * cp], r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp];
      const asp = tela.width / tela.height, fy = 1 / (Math.tan(h0 * RAD / 2) / asp), fx = fy / asp, n = 0.05, l = 3000;
      const a = (l + n) / (n - l), b = 2 * l * n / (n - l);
      vp.set([fx * r[0], fy * u[0], -a * f[0], f[0], fx * r[1], fy * u[1], -a * f[1], f[1], fx * r[2], fy * u[2], -a * f[2], f[2], 0, 0, b, 0]);
      base.r = r; base.u = u; base.f = f; base.fy = fy; base.asp = asp;
      gl.uniformMatrix4fv(U.u_vp, false, vp);
    }

    function projetar(yawG, pitchG) {
      const cy = Math.cos(yawG * RAD), sy = Math.sin(yawG * RAD), cp = Math.cos(pitchG * RAD), sp = Math.sin(pitchG * RAD);
      const d = [sy * cp, sp, -cy * cp], dot = v => v[0] * d[0] + v[1] * d[1] + v[2] * d[2], w = dot(base.f);
      if (w < 0.05) return null;
      const x = dot(base.r) * base.fy / base.asp / w, y = dot(base.u) * base.fy / w;
      if (Math.abs(x) > 1.15 || Math.abs(y) > 1.15) return null;
      return { x: (x * 0.5 + 0.5) * palco.clientWidth, y: (0.5 - y * 0.5) * palco.clientHeight };
    }

    function camadaGL(c, alfa, tempo) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, c.cubo);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, c.aux.mar);
      gl.uniform1f(U.u_temMar, c.aux.mar && !reduz ? 1 : 0);
      gl.uniform1f(U.u_altura, c.cena.altura || 10);
      gl.uniform1f(U.u_tempo, tempo); gl.uniform1f(U.u_alfa, alfa);
      if (alfa < 1) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
      gl.drawElements(gl.TRIANGLES, ind.length, gl.UNSIGNED_INT, 0);
    }

    // tela de apoio, do tamanho da tela: onde o quadro da vista de chegada é montado para entrar por cima do da saída
    let telaApoio = null;
    function apoio() {
      const w = tela.width, h = tela.height;
      if (telaApoio && telaApoio.w === w && telaApoio.h === h) return telaApoio;
      if (telaApoio) { gl.deleteFramebuffer(telaApoio.fb); gl.deleteTexture(telaApoio.cor); gl.deleteRenderbuffer(telaApoio.z); }
      const fb = gl.createFramebuffer(), cor = gl.createTexture(), z = gl.createRenderbuffer();
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, cor);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cor, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, texFilme);
      return telaApoio = { fb, cor, z, w, h };
    }

    // a vista como relevo, com a câmera fora do centro; inteira = sem cortar o que esticou (serve de fundo sem furos). Meio
    // transparente, passa duas vezes: a primeira só marca o que está na frente, para que nada de trás se some ao que o tapa
    function relevoGL(c, desloc, alfa, tempo, inteira, rigor) {
      gl.useProgram(pr); gl.bindVertexArray(vaoR); gl.uniform1f(UR.u_corte, inteira ? 0 : CORTE); gl.uniform1f(UR.u_rigor, rigor || 1); gl.uniform1f(UR.u_liso, inteira ? 1 : 0);
      gl.uniformMatrix4fv(UR.u_vp, false, vp); gl.uniform3f(UR.u_desloc, desloc[0], desloc[1], desloc[2]);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, c.cubo);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, c.aux.prof);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, c.aux.mar);
      gl.uniform1f(UR.u_temMar, c.aux.mar && !reduz ? 1 : 0); gl.uniform1f(UR.u_altura, c.cena.altura || 10);
      gl.uniform1f(UR.u_tempo, tempo); gl.uniform1f(UR.u_alfa, alfa);
      gl.disable(gl.BLEND); if (!inteira) gl.enable(gl.CULL_FACE);      // onde vale, a vista não se mostra pelas costas: a parede atravessada some
      if (alfa < 1) { gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, nR, gl.UNSIGNED_INT, 0); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); }
      gl.drawElements(gl.TRIANGLES, nR, gl.UNSIGNED_INT, 0);
      gl.disable(gl.CULL_FACE); gl.bindVertexArray(vao); gl.useProgram(prog);
    }

    // filmes baixados inteiros e guardados (poucos MB cada); a caminhada só começa com o filme pronto para tocar
    const filmes = new Map();
    function buscarFilme(url) {
      let f = filmes.get(url);
      if (!f) {
        f = { pronto: false, parar: new AbortController() };
        f.p = pedir(url, { signal: f.parar.signal, credentials: 'omit', cache: 'force-cache', priority: 'low' }).then(b => { f.pronto = true; return URL.createObjectURL(b); });
        f.p.catch(() => { if (filmes.get(url) === f) filmes.delete(url); });
        filmes.set(url, f);
      }
      return f.p;
    }
    // os filmes que podem servir a seguir, na ordem: baixa um de cada vez e larga os que saíram da lista
    let querer = [];
    function guardarFilmes(urls) {
      querer = urls.slice();
      for (const [u, f] of filmes) if (!f.pronto && !urls.includes(u)) { filmes.delete(u); f.parar.abort(); }
      seguirFilmes();
    }
    function seguirFilmes() {
      for (const f of filmes.values()) if (!f.pronto) return;
      let u;
      while ((u = querer.shift()) && filmes.has(u));
      if (u) buscarFilme(u).then(seguirFilmes, seguirFilmes);
    }
    async function abrirFilme(url) {
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = await buscarFilme(url);
      await new Promise((ok, erro) => { v.oncanplaythrough = ok; v.onerror = () => erro(new Error(url)); setTimeout(() => erro(new Error('filme lento')), 8000); v.load(); });
      return v;
    }
    function quadroFilme(v, alfa) {
      gl.useProgram(pf); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texFilme);
      if (v.readyState >= 2) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
      const tx = Math.tan(hfov * RAD / 2);
      gl.uniform2f(UF.esc, tx / TX, tx / base.asp / TY); gl.uniform1f(UF.alfa, alfa);
      gl.disable(gl.DEPTH_TEST); if (alfa < 1) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
      gl.drawElements(gl.TRIANGLES, ind.length, gl.UNSIGNED_INT, 0);
      gl.enable(gl.DEPTH_TEST); gl.useProgram(prog);
    }
    // 1) vira para o caminho ainda na vista de onde saiu  2) toca o filme  3) a vista do destino entra por cima, já no mesmo lugar e direção
    function desenharFilme(agora, tempo) {
      const t = trans, v = t.filme, D = v.duration * 1000, total = t.vira + D + CHEGA;
      let m = fixo === null ? agora - t.t0 : fixo * total;
      if (fixo !== null) { t.t0 = agora - m; const q = limitar((m - t.vira) / 1000, 0, v.duration - 0.001); if (!v.paused) v.pause(); if (Math.abs(v.currentTime - q) > 0.004 && !v.seeking) v.currentTime = q; }
      else if (m >= t.vira && !t.tocou) { t.tocou = true; v.play().catch(() => { t.falhou = true; }); t.t0 = agora - t.vira; m = t.vira; }
      else if (t.tocou && !v.ended && !t.falhou && m < t.vira + D + 4000) m = Math.min(m, t.vira + D - 1), m = t.vira + v.currentTime * 1000;      // o relógio é o do filme
      else if (t.tocou && !t.acabou) { t.acabou = true; t.t0 = agora - t.vira - D; m = t.vira + D; }
      const a = suave(limitar(m / t.vira, 0, 1)), z = suave(limitar((m - t.vira - D) / CHEGA, 0, 1));
      yaw = volta(t.olhar0[0] + t.giro * a); pitch = t.olhar0[1] + (PITCH - t.olhar0[1]) * a; hfov = t.olhar0[2] + (t.abre - t.olhar0[2]) * a;
      camera();
      if (m < t.vira) camadaGL(t.de, 1, tempo);
      else {
        if (!t.falhou) quadroFilme(v, 1);
        if (z > 0) { gl.clear(gl.DEPTH_BUFFER_BIT); camadaGL(t.para, z, tempo); }
      }
      if (m >= total - 1) {
        trans = null; v.removeAttribute('src'); v.load(); gl.deleteTexture(t.de.cubo); atual = t.para;
        volta0 = reabrir(t.olhar0[2]); t.fim();
      }
      sujo = true;
    }
    // no celular a vista fecha um pouco durante o filme; ao chegar, volta à abertura que a pessoa usava
    let volta0 = null;
    const reabrir = h => (Math.abs(h - hfov) > 0.5 ? { de: hfov, para: h, t0: performance.now() } : null);

    // troca sem filme: cada vista tem a sua câmera, parada no centro dela. A de saída vira para o caminho (se for andar) e
    // avança um pouco a abertura; a de chegada já entra na direção certa, assentando na abertura da pessoa
    function desenharTroca(k, tempo) {
      const t = trans, anda = t.modo === 'virar', m = k * t.dur, f = limitar((m - t.vira) / (t.dur - t.vira), 0, 1), a = t.vira ? suave(limitar(m / t.vira, 0, 1)) : 1;
      const alfa = anda ? suave(limitar((f - 0.3) / 0.45, 0, 1)) : suave(f), [y0, p0, h0] = t.olhar0, [y1, p1, h1] = t.mexeu || !t.olhar ? [yaw, pitch, hfov] : t.olhar;
      if (t.de) {
        if (t.mexeu || !t.olhar) camera(); else if (anda) { t.vista = [volta(y0 + t.giro * a), p0 + (p1 - p0) * a]; camera(t.vista[0], t.vista[1], h0 * (1 - AVANCO * f * f)); } else camera(y0, p0, h0);
        camadaGL(t.de, 1, tempo);
        gl.clear(gl.DEPTH_BUFFER_BIT);
      }
      camera(y1, p1, anda && !t.mexeu ? h1 * (1 + AVANCO * 0.6 * (1 - f) * (1 - f)) : h1);
      if (alfa > 0.001) camadaGL(t.para, alfa, tempo);
      if (k < 1) return;
      if (t.olhar && !t.mexeu) [yaw, pitch, hfov] = t.olhar;
      trans = null;
      if (t.de && t.de.cubo !== t.para.cubo) gl.deleteTexture(t.de.cubo);
      atual = t.para; sujo = true; t.fim();
    }

    // caminhada: a câmera vai do centro de uma vista ao da outra (s de 0 a 1) olhando para onde anda. As duas vistas são
    // desenhadas em relevo; a de chegada entra no meio do caminho (w). Quando estão no mesmo lugar, cada uma mostra o que a outra
    // não via; no salto (t.salto) cada uma está no seu trecho do caminho e só a fusão as junta
    function desenharAndar(k, tempo) {
      const t = trans, m = k * t.dur, a = suave(limitar(m / (t.dur * 0.5), 0, 1)), s = macio(limitar((m - t.dur * 0.06) / (t.dur * 0.94), 0, 1));
      const w = suave(limitar((s - t.lo) / (t.hi - t.lo), 0, 1)), [y0, p0, h0] = t.olhar0;
      const livreMao = t.mexeu || !t.olhar, vDe = livreMao ? null : [volta(y0 + (t.giro + t.curva(s)) * a), p0 + (t.olhar[1] - p0) * a];
      // no salto as duas vistas não estão no mesmo lugar, e cada uma olha para onde ela anda: a de chegada entra já na direção final
      const vPara = livreMao || !t.salto ? vDe : [volta(t.olhar[0] - t.assenta * (1 - suave(limitar((s - t.lo) / (1 - t.lo), 0, 1)))), vDe[1]];
      const mirar = v => { if (v) camera(v[0], v[1], h0); else camera(); };
      if (!livreMao) t.vista = w < 0.5 ? vDe : vPara;
      mirar(vDe);
      const dDe = t.pDe(s), dPara = t.pPara(s);
      // quadro inteiro de uma vista: ela onde vale; nos furos dela, a outra onde vale; no pouco que sobra, ela mesma esticada
      const quadroDe = (frente, dF, tras, dT) => {
        gl.clear(gl.DEPTH_BUFFER_BIT); relevoGL(frente, dF, 1, tempo, true);
        if (!t.salto) { gl.clear(gl.DEPTH_BUFFER_BIT); relevoGL(tras, dT, 1, tempo, false, 0.45); }      // a outra só entra onde está bem vista (de longe e de lado ela erra), e só quando as duas estão no mesmo lugar
        gl.clear(gl.DEPTH_BUFFER_BIT); relevoGL(frente, dF, 1, tempo);
      };
      if (w < 1) quadroDe(t.de, dDe, t.para, dPara);
      if (w > 0) {       // no meio do caminho o quadro da chegada é montado à parte e entra por cima, aos poucos
        const a = w < 1 ? apoio() : null;
        if (a) { gl.bindFramebuffer(gl.FRAMEBUFFER, a.fb); gl.clear(gl.COLOR_BUFFER_BIT); }
        mirar(vPara);
        quadroDe(t.para, dPara, t.de, dDe);
        if (a) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.useProgram(pf); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, a.cor);
          gl.uniform2f(UF.esc, 1, -1); gl.uniform1f(UF.alfa, w);
          gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
          gl.drawElements(gl.TRIANGLES, ind.length, gl.UNSIGNED_INT, 0);
          gl.enable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, texFilme); gl.useProgram(prog);
        }
      }
      if (k < 1) return;
      if (t.olhar && !t.mexeu) [yaw, pitch, hfov] = t.olhar;
      trans = null;
      if (t.de.cubo !== t.para.cubo) gl.deleteTexture(t.de.cubo);
      atual = t.para; sujo = true; t.fim();
    }

    // vira a vista sozinha até uma direção (seta na borda da tela)
    let virada = null;
    function virar(y, p) {
      if (trans) return;
      vel = [0, 0];
      if (reduz) { yaw = volta(y); pitch = p; } else virada = { y0: yaw, p0: pitch, giro: volta(y - yaw), p1: p, t0: performance.now(), dur: limitar(Math.abs(volta(y - yaw)) * 6, 300, 700) };
      sujo = true;
    }

    // A versão nítida da vista. Só vem se a tela pede mais do que a leve tem (no celular em pé, a leve já basta), espera os
    // mapas de distância dos vizinhos (é com eles que a próxima caminhada sai na hora) e é largada se a pessoa for embora antes
    let largarG = null, aquecendo = 0;
    function nitidaSeFalta(agora) {
      const c = atual;
      if (!c || c.nitida || c.pedindo || !c.cena.facesG || agora < (c.espera || 0) || (aquecendo && agora < (c.espera || 0) + 1500)) return;
      if (tela.width / (2 * Math.tan(hfov * RAD / 2)) < (ladoDe.get(c.cubo) || 1024) / 2 * (fina ? 1 : 1.12)) return;
      const s = largarG = new AbortController();
      c.pedindo = true;
      enviarCubo(c.cena.facesG, false, () => atual === c && !s.signal.aborted, 1, 'low', s.signal).then(t => {
        c.pedindo = false;
        if (!t) return;
        if (atual !== c) { gl.deleteTexture(t); return; }
        gl.deleteTexture(c.cubo); c.cubo = t; c.nitida = true; sujo = true;
      }, () => { c.pedindo = false; });
    }

    function desenhar(agora) {
      medir();
      if (virada) { if (mexendo || trans) virada = null; else { const q = suave(limitar((agora - virada.t0) / virada.dur, 0, 1)); yaw = volta(virada.y0 + virada.giro * q); pitch = virada.p0 + (virada.p1 - virada.p0) * q; sujo = true; if (q >= 1) virada = null; } }
      if (volta0) { if (mexendo || trans) volta0 = null; else { const k = limitar((agora - volta0.t0) / 400, 0, 1); hfov = volta0.de + (volta0.para - volta0.de) * suave(k); sujo = true; if (k >= 1) volta0 = null; } }
      const dt = Math.min(0.05, (agora - ultimo) / 1000 || 0.016);
      // inércia depois de soltar
      if (!mexendo && (Math.abs(vel[0]) > 0.5 || Math.abs(vel[1]) > 0.5)) {
        yaw = volta(yaw + vel[0] * dt); pitch = limitar(pitch + vel[1] * dt, -85, 85);
        const atrito = Math.exp(-dt * 5); vel[0] *= atrito; vel[1] *= atrito; sujo = true;
      }
      let k = 1;
      if (trans && !trans.filme) {
        k = fixo === null ? limitar((agora - trans.t0) / trans.dur, 0, 1) : fixo;
        if (fixo !== null) trans.t0 = agora - fixo * trans.dur;          // ao soltar, a troca continua de onde parou
        sujo = true;
      }
      if (!trans) nitidaSeFalta(agora);
      const mar = !reduz && atual && atual.aux.mar && !document.hidden;
      if (!sujo && !trans && !(mar && agora - ultimo >= 33)) return;
      ultimo = agora; sujo = false;
      gl.viewport(0, 0, tela.width, tela.height);
      gl.clearColor(FUNDO[0], FUNDO[1], FUNDO[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const tempo = (agora / 1000) % 3600;
      if (trans && trans.filme) desenharFilme(agora, tempo);
      else if (trans) (trans.modo === 'andar' ? desenharAndar : desenharTroca)(k, tempo);
      else if (atual) { camera(); camadaGL(atual, 1, tempo); }
      if (op.aoDesenhar) op.aoDesenhar();
    }

    let pedido = 0, relogio = 0;
    function laco() {
      cancelAnimationFrame(pedido); clearTimeout(relogio);
      if (parado) return;
      try { desenhar(performance.now()); } catch (e) { parado = true; if (op.aoErro) op.aoErro(e); return; }
      pedido = requestAnimationFrame(laco); relogio = setTimeout(laco, 250);
    }
    pedido = requestAnimationFrame(laco); relogio = setTimeout(laco, 250);      // o primeiro quadro vem depois: quem criou o motor ainda não o recebeu

    // ---------------------------------------------------------------- trocar de panorama
    // cena: { id, ponto, faces: [6 urls], facesG: [6 urls] | null, prof: url | null, mar: url | null, pos: [x, y, z] (mundo), altura: metros acima do mar }
    // o: { olhar: () => [yaw, pitch, hfov] (lido na hora da troca; sem ele a direção não muda), relevo: false desliga a caminhada em relevo, via: [x, y] da planta por onde o caminho passa (porta), dur: ms da fusão (300 se faltar), calma: ms de espera antes de pedir a versão nítida, andar: bool, rumo: yaw da marca, filme: url, depois: [filmes dos próximos passos] }. Resolve quando a nova vista está inteira na tela.
    async function ir(cena, o = {}) {
      const minha = ++senha, vivo = () => minha === senha;
      // Não retome a textura nítida da vista de saída enquanto a próxima carrega.
      if (atual) atual.espera = Infinity;
      if (largarG) { largarG.abort(); largarG = null; }       // a vez é do que a pessoa pediu agora
      // enquanto a vista de chegada não vem, a câmera já vira para o caminho: o toque responde na hora, com qualquer internet
      const previa = o.andar && atual && !reduz && o.rumo !== undefined ? setTimeout(() => { if (vivo() && !trans && !mexendo && Math.abs(volta(o.rumo - yaw)) > 4) virar(o.rumo, pitch); }, 150) : 0;
      const rodar = o.filme && !reduz && atual ? abrirFilme(o.filme).catch(() => null) : null;
      if (atual && atual.cena.ponto !== cena.ponto) guardarFilmes([...(o.filme ? [o.filme] : []), ...(o.depois || [])]);      // a vez é deste passo: os outros filmes saem da frente
      // Com a vista anterior no ar, divida o envio das seis faces entre quadros.
      const [cubo, aux] = await Promise.all([enviarCubo(cena.faces, true, vivo, atual && !document.hidden ? (fina ? 2 : 1) : 0), auxiliares(cena)]);
      clearTimeout(previa);
      if (!cubo) return false;
      if (!vivo()) { gl.deleteTexture(cubo); return false; }
      while (trans) { await quadro(); if (!vivo()) { gl.deleteTexture(cubo); return false; } }
      const filme = rodar && await Promise.race([rodar, new Promise(r => setTimeout(r, ESPERA_FILME, null))]);      // a vista já chegou: o filme tem pouco tempo, senão vira e funde
      if (!vivo()) { gl.deleteTexture(cubo); return false; }
      const para = { cena, cubo, aux }, de = atual;
      let modo = 'fundir', delta = null, dur = reduz ? 1 : o.dur || 300, vira = 0, giro = 0;
      if (de && de.cena.pos && cena.pos) { const a = de.cena.pos, b = cena.pos; delta = [b[0] - a[0], b[2] - a[2], -(b[1] - a[1])]; }
      let olhar0 = [yaw, pitch, hfov];
      let olhar = o.olhar ? o.olhar() : null;
      let passo = null;
      if (o.andar && de && !reduz && delta && Math.hypot(delta[0], delta[2]) > 0.3) {
        const reto = Math.atan2(delta[0], -delta[2]) / RAD, rumo = o.rumo === undefined ? reto : o.rumo;
        giro = volta(rumo - yaw);
        olhar = [rumo, olhar ? olhar[1] : pitch, olhar ? olhar[2] : hfov];
        const degrau = Math.abs(delta[1]) > 1.2 || Math.hypot(...delta) > LONGE;       // outro andar, ou longe demais: não se anda até lá, a vista vira, aproxima e funde
        // o mapa de distância é leve e costuma já estar guardado. Se ainda não chegou, espera por ele: a caminhada é sempre a mesma,
        // com internet boa ou ruim. Só depois de 5 s (ou se ele falhar) a vista vira e funde
        if (!filme && !degrau && o.relevo !== false) await Promise.race([Promise.all([de.aux.relevo, aux.relevo]), new Promise(r => setTimeout(r, 5000))]);
        while (virada && vivo()) await quadro();       // a virada de espera termina antes: a caminhada parte dela, sem tranco
        giro = volta(rumo - yaw);
        if (!vivo()) { gl.deleteTexture(cubo); return false; }
        if (!filme && !degrau && o.relevo !== false && de.aux.prof && aux.prof && !trans) {       // anda de verdade até lá
          modo = 'andar';
          const dist = Math.hypot(...delta), u = delta.map(v => v / dist), menos = (a, b) => a.map((v, i) => v - b[i]);
          let lo, hi, pDe, pPara, ponto, curva = () => 0, L = dist, d1 = u, d2 = u, L1 = dist, L2 = dist, dobra = 0, salto = 0;
          let via = o.via ? [o.via[0] - de.cena.pos[0], 0, -(o.via[1] - de.cena.pos[1])] : null;
          if (via && Math.hypot(via[0], via[2]) + Math.hypot(delta[0] - via[0], delta[2] - via[2]) > 1.5 * Math.hypot(delta[0], delta[2])) via = null;      // desvio grande demais não é porta: vai reto
          if (via) {
            // dois trechos por um ponto de passagem (o vão da porta, a volta da ilha), com a quina arredondada. A vista de saída vale
            // até a passagem e a de chegada dali em diante: a troca é ali. O olhar acompanha a curva um pouco antes dela
            const d2v = menos(delta, via); L1 = Math.hypot(via[0], via[2]); L2 = Math.hypot(d2v[0], d2v[2]);
            d1 = via.map(v => v / L1); d2 = [d2v[0] / L2, 0, d2v[2] / L2];
            const r = Math.min(0.45, 0.4 * L1, 0.4 * L2), rv = Math.min(1.1, 0.7 * L1, 0.7 * L2);
            dobra = volta(Math.atan2(d2[0], -d2[2]) / RAD - Math.atan2(d1[0], -d1[2]) / RAD);
            L = L1 + L2;
            ponto = l => {
              const q = (l - (L1 - r)) / (2 * r), y = delta[1] * l / L;
              const p = l <= L1 - r ? d1.map(v => v * l) : l >= L1 + r ? via.map((v, i) => v + d2[i] * (l - L1))
                : via.map((v, i) => (1 - q) * (1 - q) * (v - r * d1[i]) + 2 * q * (1 - q) * v + q * q * (v + r * d2[i]));
              return [p[0], y, p[2]];
            };
            pDe = s => ponto(s * L); pPara = s => menos(pDe(s), delta);
            curva = s => dobra * suave(limitar((s * L - (L1 - 1.3 * rv)) / (2 * rv), 0, 1));
            giro = volta(Math.atan2(d1[0], -d1[2]) / RAD - yaw);
            olhar = [volta(Math.atan2(d2[0], -d2[2]) / RAD), olhar[1], olhar[2]];
            // a troca é na passagem. Com a porta fechada, termina antes de a câmera chegar nela, mas nunca começa a mais de
            // 90 cm da passagem: de longe e por fora, a vista de chegada não cobre a tela
            const cDe = livre(de.aux.mapa, d1, 1.5), ate = cDe >= L1 + FOLGA ? L1 / L + TROCA : (cDe - FOLGA) / L;
            const meio = limitar(Math.min(ate - TROCA, L1 / L), Math.max(TROCA + 0.04, (L1 - 0.9) / L + TROCA), 0.75); lo = meio - TROCA; hi = meio + TROCA;
          } else {       // em linha reta, inteiro. Se há algo no caminho (uma parede fina, um móvel), a troca termina antes de a câmera chegar nele
            const aDe = Math.min(1, (livre(de.aux.mapa, u) - FOLGA) / dist), aPara = Math.min(1, livre(aux.mapa, u.map(v => -v)) / dist);
            const meio = limitar(Math.min(aDe - TROCA, (aDe + 1 - aPara) / 2), TROCA + 0.04, 0.7); lo = meio - TROCA; hi = meio + TROCA;
            ponto = l => u.map(v => v * l); pDe = s => ponto(s * dist); pPara = s => u.map(v => -v * (1 - s) * dist);
            giro = volta(reto - yaw); olhar = [reto, olhar[1], olhar[2]];
          }
          // Cada vista só anda até onde enxerga bem: pouco mais da metade do espaço livre à sua frente, no máximo ALCANCE, e sem
          // dobrar a passagem. Se as duas juntas cobrem o caminho, a câmera anda ele inteiro, como acima. Se não cobrem (caminho
          // longo, porta fechada, parede ou móvel no meio), cada uma faz só a sua parte: a de saída avança, a de chegada chega, e o
          // trecho do meio, que nenhuma das duas viu, passa na fusão. Assim nada aparece atravessado nem esticado na tela
          const aDe = Math.max(0.2, Math.min(alcanceDe(de.aux.mapa, d1), via ? L1 - BEIRA : L1, o.curto || Infinity));
          const aPara = Math.max(0.2, Math.min(alcanceDe(aux.mapa, d2.map(v => -v)), via ? L2 - BEIRA : L2, o.curto || Infinity));
          if (L - aDe - aPara > 0.25) {
            salto = L - aDe - aPara;
            const meio = limitar((aDe * (1 + TROCA) - aPara * TROCA) / (aDe + aPara), 0.42, 0.62); lo = meio - TROCA; hi = meio + TROCA;
            pDe = s => ponto(Math.min(L, aDe * s / hi));
            pPara = s => menos(ponto(Math.max(0, L - aPara * (1 - s) / (1 - lo))), delta);
            curva = () => 0;       // cada vista olha para onde ela mesma anda: a de saída para a passagem, a de chegada já quase na direção final
          }
          dur = limitar(650 + 160 * (salto ? aDe + aPara + 1.5 : L) + 2 * Math.abs(giro), 850, 1600);
          passo = { lo, hi, pDe, pPara, curva, L, salto, alcance: [aDe, aPara], assenta: Math.sign(dobra) * Math.min(Math.abs(dobra) * 0.25, 12) };
        } else {       // sem mapa: vira para onde está indo e funde
          modo = 'virar';
          // passagem com porta no caminho: a vista de saída vira para a porta e a de chegada já entra olhando para onde o caminho segue
          if (o.via && !degrau) {
            const v = [o.via[0] - de.cena.pos[0], -(o.via[1] - de.cena.pos[1])], w = [delta[0] - v[0], delta[2] - v[1]], lv = Math.hypot(...v), lw = Math.hypot(...w);
            if (lv > 0.3 && lw > 0.3 && lv + lw <= 1.5 * Math.hypot(delta[0], delta[2])) { giro = volta(Math.atan2(v[0], -v[1]) / RAD - yaw); olhar = [volta(Math.atan2(w[0], -w[1]) / RAD), olhar[1], olhar[2]]; }
          }
          vira = Math.abs(giro) < 3 ? 0 : limitar(Math.abs(giro) * 6, 200, 700); dur = vira + 600;
        }
      }
      if (olhar && !de) { [yaw, pitch, hfov] = olhar; olhar = null; }
      olhar0 = [yaw, pitch, hfov];       // a virada de espera pode ter mexido na direção
      vel = [0, 0];
      if (filme) modo = 'filme';
      if (o.aoComecar) o.aoComecar(modo);
      await new Promise(fim => {
        trans = { de, para, modo, dur, vira, giro, t0: performance.now(), olhar, olhar0, mexeu: false, fim, ...passo };
        if (filme) {
          const giro = volta(Math.atan2(delta[0], -delta[2]) / RAD - yaw), asp = palco.clientWidth / palco.clientHeight;
          Object.assign(trans, { filme, giro, vira: Math.max(VIRA * 0.6, Math.abs(giro) * 9), abre: Math.min(hfov, 2 * Math.atan(Math.min(TX, TY * asp) * 0.995) / RAD) });
        }
        sujo = true;
      });
      // a versão nítida chega depois e entra no lugar, sem piscar (nitidaSeFalta). calma: quem está passando de hora em hora
      // não espera a nítida de cada parada; ela só vem quando a pessoa para. Fora isso, 60 ms: os mapas dos vizinhos saem na frente
      para.espera = performance.now() + (o.calma || 60);
      return true;
    }

    // ---------------------------------------------------------------- olhar ao redor
    const grausPorPx = () => hfov / palco.clientWidth;
    const soltar = () => {        // a pessoa pegou a vista no meio da troca: daqui em diante a direção é dela, a partir do que está na tela
      virada = null;
      const t = trans;
      if (!t || t.filme || !t.de || t.mexeu) return;
      if (t.olhar) { [yaw, pitch, hfov] = t.olhar; if (t.vista) [yaw, pitch] = t.vista; }
      t.mexeu = true;
    };
    tela.addEventListener('pointerdown', ev => {
      tela.setPointerCapture(ev.pointerId); dedos.set(ev.pointerId, [ev.clientX, ev.clientY, performance.now()]);
      toque = dedos.size === 1 ? [ev.clientX, ev.clientY, performance.now()] : null;
      mexendo = true; vel = [0, 0]; pinca = 0; soltar();
      if (op.aoTocar) op.aoTocar();
    });
    tela.addEventListener('pointermove', ev => {
      const p = dedos.get(ev.pointerId);
      if (!p) return;
      const agora = performance.now(), dx = ev.clientX - p[0], dy = ev.clientY - p[1], dt = Math.max(1, agora - p[2]) / 1000;
      dedos.set(ev.pointerId, [ev.clientX, ev.clientY, agora]);
      if (dedos.size === 1) {
        const g = grausPorPx();
        yaw = volta(yaw - dx * g); pitch = limitar(pitch + dy * g, -85, 85);
        vel = [limitar(vel[0] * 0.5 - dx * g / dt * 0.5, -160, 160), limitar(vel[1] * 0.5 + dy * g / dt * 0.5, -160, 160)];
      } else if (dedos.size === 2) {
        const [a, b] = [...dedos.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinca) hfov = limitar(hfov * pinca / d, 55, 110);
        pinca = d; vel = [0, 0];
      }
      sujo = true;
    });
    const fimDedo = ev => {
      // toque curto e parado: devolve a direção tocada (é o "andar para lá")
      if (ev.type === 'pointerup' && toque && op.aoApontar && performance.now() - toque[2] < 400 && Math.hypot(ev.clientX - toque[0], ev.clientY - toque[1]) < 8) {
        const q = palco.getBoundingClientRect(), x = ((ev.clientX - q.left) / q.width * 2 - 1) * base.asp / base.fy, y = (1 - (ev.clientY - q.top) / q.height * 2) / base.fy;
        const d = base.f.map((v, i) => v + base.r[i] * x + base.u[i] * y);
        op.aoApontar(Math.atan2(d[0], -d[2]) / RAD, Math.atan2(d[1], Math.hypot(d[0], d[2])) / RAD);
      }
      toque = null;
      const p = dedos.get(ev.pointerId); dedos.delete(ev.pointerId); pinca = 0;
      if (!dedos.size) { mexendo = false; if (reduz || !p || performance.now() - p[2] > 90) vel = [0, 0]; }      // só segue girando se soltou em movimento
    };
    tela.addEventListener('pointerup', fimDedo); tela.addEventListener('pointercancel', fimDedo);
    tela.addEventListener('wheel', ev => { ev.preventDefault(); hfov = limitar(hfov + ev.deltaY * 0.04, 55, 110); soltar(); sujo = true; }, { passive: false });
    palco.addEventListener('keydown', ev => {
      const p = hfov / 10, t = { ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, p], ArrowDown: [0, -p] }[ev.key];
      if (t) { yaw = volta(yaw + t[0]); pitch = limitar(pitch + t[1], -85, 85); }
      else if (ev.key === '+' || ev.key === '=') hfov = limitar(hfov - 6, 55, 110);
      else if (ev.key === '-' || ev.key === '_') hfov = limitar(hfov + 6, 55, 110);
      else return;
      ev.preventDefault(); soltar(); sujo = true;
    });
    addEventListener('resize', () => { sujo = true; });
    document.addEventListener('visibilitychange', () => { sujo = true; });
    tela.addEventListener('webglcontextlost', ev => { ev.preventDefault(); parado = true; if (op.aoErro) op.aoErro(new Error('contexto perdido')); });

    return {
      ir, projetar, virar, maxTex, adiantar,
      guardarFilmes,
      aquecer(cenas) {       // adianta o mapa de distância dos vizinhos, um de cada vez, para a caminhada começar no toque
        const fila = cenas.filter(c => c.prof && !doPonto.has(c.ponto)).slice(0, 8);
        aquecendo += fila.length;
        (function prox() { const c = fila.shift(); if (!c) return; if (parado) { aquecendo -= fila.length + 1; return; } auxiliares(c).then(() => doPonto.get(c.ponto) ? doPonto.get(c.ponto).relevo : 0).then(() => { aquecendo--; setTimeout(prox, 30); }); })();
      },
      apressar() { if (trans && trans.modo === 'fundir') { const e = performance.now() - trans.t0; if (trans.dur - e > 90) { trans.t0 = performance.now() - e / trans.dur * (e + 90); trans.dur = e + 90; } } },      // chegou outro pedido no meio da fusão: ela termina em 90 ms, sem salto
      fixar(k) { fixo = k; sujo = true; },          // para conferência: congela a troca de vista num ponto do caminho (0 a 1); null solta
      olhar(y, p, h) { yaw = volta(y); pitch = limitar(p, -85, 85); if (h) hfov = limitar(h, 55, 110); vel = [0, 0]; sujo = true; },
      get yaw() { return yaw; }, get pitch() { return pitch; }, get hfov() { return hfov; },
      get andando() { return !!trans && trans.modo !== 'fundir'; },
      estado: () => ({ yaw, pitch, hfov, trans: trans && trans.modo, junto: false, dur: trans && !trans.filme ? trans.dur : 0, filme: trans && trans.filme ? trans.vira + trans.filme.duration * 1000 + CHEGA : 0, buscando: !!(trans && trans.filme && trans.filme.seeking), nitida: !!(atual && atual.nitida), mar: !!(atual && atual.aux.mar), prof: !!(atual && atual.aux.prof), aquecendo, pedindo: !!(atual && atual.pedindo), passo: trans && trans.modo === 'andar' ? [trans.L, trans.lo, trans.hi, trans.curva(1), trans.salto, ...trans.alcance].map(v => +v.toFixed(2)) : null, tela: [tela.width, tela.height] }),
    };
  };
})();
