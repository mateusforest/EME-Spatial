// Motor da visita 360° do Residencial Atlântico (WebGL2, sem biblioteca).
// Cada panorama é um cubo de seis faces visto do centro; a imagem nunca é deslocada nem esticada. Para ir ao ponto vizinho
// há dois jeitos: com filme da caminhada, ele toca inteiro; sem filme, a vista vira para o caminho e funde com a do destino,
// com um leve avanço de abertura. Onde a máscara marca o mar, a imagem escorre devagar para a praia.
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

  const FS = `#version 300 es
  precision highp float;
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
  const TX = Math.tan(50 * Math.PI / 180), TY = 1, VIRA = 450, CHEGA = 220, PITCH = -4, AVANCO = 0.16;

  const RAD = Math.PI / 180, NX = 96, NY = 48, FUNDO = [11 / 255, 22 / 255, 29 / 255];
  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
  // numa aba em segundo plano o navegador não chama requestAnimationFrame: o relógio garante que a troca de vista termina
  const quadro = () => new Promise(r => { let foi = false; const f = () => { if (!foi) { foi = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 150); });
  const suave = k => k * k * (3 - 2 * k);
  const volta = g => ((g + 180) % 360 + 360) % 360 - 180;

  // rede de celular falha às vezes: tenta mais uma vez antes de desistir
  const baixar = url => baixarUma(url).catch(() => new Promise(r => setTimeout(r, 700)).then(() => baixarUma(url)));
  // Rede. As vistas vão por uma conexão e os filmes por outra (no navegador, credentials separa as duas): um filme pesado nunca fica na frente da vista que a pessoa pediu.
  // O endereço já leva a versão (?v=), então o que está guardado vale sem perguntar de novo ao servidor.
  const pedir = (url, o) => fetch(url, o).then(r => (r.ok ? r.blob() : Promise.reject(new Error(url))));
  const PACIENCIA = 3000, ESPERA_FILME = 2500;
  // se a vista não chegar em PACIENCIA ms (ou falhar), pede de novo pelo outro caminho e fica com a que chegar primeiro
  function buscarVista(url) {
    return new Promise((ok, erro) => {
      const a = new AbortController(), b = new AbortController();
      let abertos = 1, reforcado = false, fim = false;
      const certo = outro => v => { if (fim) return; fim = true; clearTimeout(t); outro.abort(); ok(v); };
      const falhou = e => { abertos--; if (fim) return; if (!reforcado) reforcar(); else if (!abertos) { fim = true; erro(e); } };
      const reforcar = () => {
        if (fim || reforcado) return;
        reforcado = true; clearTimeout(t); abertos++;
        pedir(url, { signal: b.signal, credentials: 'omit', cache: 'no-store', priority: 'high' }).then(certo(a), falhou);
      };
      const t = setTimeout(reforcar, PACIENCIA);
      pedir(url, { signal: a.signal, cache: 'force-cache', priority: 'high' }).then(certo(b), falhou);
    });
  }
  function baixarUma(url) {
    if (self.createImageBitmap) return buscarVista(url).then(b => createImageBitmap(b));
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
    // seis faces numa textura nova. espalhar = uma face por quadro (a troca pela versão nítida não pode travar a tela)
    async function enviarCubo(urls, mip, vivo, espalhar) {
      const imgs = await Promise.all(urls.map(baixar));
      const largar = () => imgs.forEach(i => i.close && i.close());
      if (!vivo()) { largar(); return null; }
      const tex = gl.createTexture();
      for (let f = 0; f < 6; f++) {
        if (espalhar && f) { await quadro(); if (!vivo()) { largar(); gl.deleteTexture(tex); return null; } }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
        gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, imgs[f]);
      }
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (mip) { gl.generateMipmap(gl.TEXTURE_CUBE_MAP); if (aniso) gl.texParameterf(gl.TEXTURE_CUBE_MAP, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
      largar();
      return tex;
    }

    async function lerMar(url) {
      const im = await baixar(url);
      if (im.width > maxTex) { if (im.close) im.close(); return null; }
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, im); if (im.close) im.close();
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    // a máscara do mar é do ponto (não muda com a hora): fica guardada para os últimos pontos visitados
    const doPonto = new Map();
    function auxiliares(cena) {
      let a = doPonto.get(cena.ponto);
      if (a) { doPonto.delete(cena.ponto); doPonto.set(cena.ponto, a); return a.pronto; }
      a = { mar: null };
      a.pronto = (cena.mar ? lerMar(cena.mar).then(t => { a.mar = t; }, () => {}) : Promise.resolve()).then(() => a);
      doPonto.set(cena.ponto, a);
      for (const [k, v] of doPonto) {
        if (doPonto.size <= 5) break;
        if ((atual && atual.cena.ponto === k) || k === cena.ponto) continue;
        doPonto.delete(k); v.pronto.then(x => gl.deleteTexture(x.mar));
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
      const alfa = anda ? suave(limitar((f - 0.1) / 0.7, 0, 1)) : suave(f), [y0, p0, h0] = t.olhar0, [y1, p1, h1] = t.mexeu || !t.olhar ? [yaw, pitch, hfov] : t.olhar;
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

    // vira a vista sozinha até uma direção (seta na borda da tela)
    let virada = null;
    function virar(y, p) {
      if (trans) return;
      vel = [0, 0];
      if (reduz) { yaw = volta(y); pitch = p; } else virada = { y0: yaw, p0: pitch, giro: volta(y - yaw), p1: p, t0: performance.now(), dur: limitar(Math.abs(volta(y - yaw)) * 6, 300, 700) };
      sujo = true;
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
      const mar = !reduz && atual && atual.aux.mar && !document.hidden;
      if (!sujo && !trans && !(mar && agora - ultimo >= 33)) return;
      ultimo = agora; sujo = false;
      gl.viewport(0, 0, tela.width, tela.height);
      gl.clearColor(FUNDO[0], FUNDO[1], FUNDO[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const tempo = (agora / 1000) % 3600;
      if (trans && trans.filme) desenharFilme(agora, tempo);
      else if (trans) desenharTroca(k, tempo);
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
    // cena: { id, ponto, faces: [6 urls], facesG: [6 urls] | null, mar: url | null, pos: [x, y, z] (mundo), altura: metros acima do mar }
    // o: { olhar: () => [yaw, pitch, hfov] (lido na hora da troca; sem ele a direção não muda), andar: bool, rumo: yaw da marca, filme: url, depois: [filmes dos próximos passos] }. Resolve quando a nova vista está inteira na tela.
    async function ir(cena, o = {}) {
      const minha = ++senha, vivo = () => minha === senha;
      const rodar = o.filme && !reduz && atual ? abrirFilme(o.filme).catch(() => null) : null;
      if (atual && atual.cena.ponto !== cena.ponto) guardarFilmes([...(o.filme ? [o.filme] : []), ...(o.depois || [])]);      // a vez é deste passo: os outros filmes saem da frente
      const [cubo, aux] = await Promise.all([enviarCubo(cena.faces, true, vivo, false), auxiliares(cena)]);
      if (!cubo) return false;
      if (!vivo()) { gl.deleteTexture(cubo); return false; }
      while (trans) { await quadro(); if (!vivo()) { gl.deleteTexture(cubo); return false; } }
      const filme = rodar && await Promise.race([rodar, new Promise(r => setTimeout(r, ESPERA_FILME, null))]);      // a vista já chegou: o filme tem pouco tempo, senão vira e funde
      if (!vivo()) { gl.deleteTexture(cubo); return false; }
      const para = { cena, cubo, aux }, de = atual;
      let modo = 'fundir', delta = null, dur = reduz ? 1 : 300, vira = 0, giro = 0;
      if (de && de.cena.pos && cena.pos) { const a = de.cena.pos, b = cena.pos; delta = [b[0] - a[0], b[2] - a[2], -(b[1] - a[1])]; }
      const olhar0 = [yaw, pitch, hfov];
      let olhar = o.olhar ? o.olhar() : null;
      if (o.andar && de && !reduz && delta && Math.hypot(delta[0], delta[2]) > 0.3) {       // vira para onde está indo e funde
        modo = 'virar';
        const rumo = o.rumo === undefined ? Math.atan2(delta[0], -delta[2]) / RAD : o.rumo;
        giro = volta(rumo - yaw); vira = Math.abs(giro) < 3 ? 0 : limitar(Math.abs(giro) * 6, 200, 700); dur = vira + 450;
        olhar = [rumo, olhar ? olhar[1] : pitch, olhar ? olhar[2] : hfov];
      }
      if (olhar && !de) { [yaw, pitch, hfov] = olhar; olhar = null; }
      vel = [0, 0];
      if (filme) modo = 'filme';
      if (o.aoComecar) o.aoComecar(modo);
      await new Promise(fim => {
        trans = { de, para, modo, dur, vira, giro, t0: performance.now(), olhar, olhar0, mexeu: false, fim };
        if (filme) {
          const giro = volta(Math.atan2(delta[0], -delta[2]) / RAD - yaw), asp = palco.clientWidth / palco.clientHeight;
          Object.assign(trans, { filme, giro, vira: Math.max(VIRA * 0.6, Math.abs(giro) * 9), abre: Math.min(hfov, 2 * Math.atan(Math.min(TX, TY * asp) * 0.995) / RAD) });
        }
        sujo = true;
      });
      if (cena.facesG && vivo()) {          // a versão nítida chega depois e entra no lugar, sem piscar
        enviarCubo(cena.facesG, false, () => vivo() && atual === para, true).then(t => { if (!t) return; gl.deleteTexture(para.cubo); para.cubo = t; para.nitida = true; sujo = true; }, () => {});
      }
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
      ir, projetar, virar, maxTex,
      guardarFilmes,
      fixar(k) { fixo = k; sujo = true; },          // para conferência: congela a troca de vista num ponto do caminho (0 a 1); null solta
      olhar(y, p, h) { yaw = volta(y); pitch = limitar(p, -85, 85); if (h) hfov = limitar(h, 55, 110); vel = [0, 0]; sujo = true; },
      get yaw() { return yaw; }, get pitch() { return pitch; }, get hfov() { return hfov; },
      get andando() { return !!trans && trans.modo !== 'fundir'; },
      estado: () => ({ yaw, pitch, hfov, trans: trans && trans.modo, junto: false, dur: trans && !trans.filme ? trans.dur : 0, filme: trans && trans.filme ? trans.vira + trans.filme.duration * 1000 + CHEGA : 0, buscando: !!(trans && trans.filme && trans.filme.seeking), nitida: !!(atual && atual.nitida), mar: !!(atual && atual.aux.mar), tela: [tela.width, tela.height] }),
    };
  };
})();
