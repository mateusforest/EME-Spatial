// Motor da visita 360° do Residencial Atlântico (WebGL2, sem biblioteca).
// Cada panorama é um cubo de seis faces desenhado numa esfera com relevo: a distância de cada direção vem de um mapa por
// ponto. Parado no centro, o relevo não aparece; ao andar para o ponto vizinho a câmera se desloca dentro dele e o
// vizinho entra por cima, o que dá a sensação de caminhar em vez de trocar de foto. Onde a máscara marca o mar, a imagem
// escorre devagar para a praia. Eixos: x = leste, y = cima, -z = mar (yaw 0 olha para o mar, positivo gira para o leste).
(() => {
  'use strict';

  const VS = `#version 300 es
  in vec2 a_uv;
  uniform sampler2D u_prof;
  uniform float u_temProf;
  uniform vec3 u_desloc;
  uniform mat4 u_vp;
  out vec3 v_pos;
  void main() {
    float yaw = (a_uv.x - 0.5) * 6.283185307, pit = (0.5 - a_uv.y) * 3.141592654;
    vec3 d = vec3(sin(yaw) * cos(pit), sin(pit), -cos(yaw) * cos(pit));
    float dist = 40.0;
    if (u_temProf > 0.5) dist = textureLod(u_prof, a_uv, 0.0).r;
    v_pos = d * dist;
    gl_Position = u_vp * vec4(v_pos - u_desloc, 1.0);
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

  const RAD = Math.PI / 180, NX = 384, NY = 192, FUNDO = [11 / 255, 22 / 255, 29 / 255], PASSO_MAX = 3;
  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
  // numa aba em segundo plano o navegador não chama requestAnimationFrame: o relógio garante que a troca de vista termina
  const quadro = () => new Promise(r => { let foi = false; const f = () => { if (!foi) { foi = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 150); });
  const suave = k => k * k * (3 - 2 * k);
  const degrau = (a, b, k) => suave(limitar((k - a) / (b - a), 0, 1));
  const volta = g => ((g + 180) % 360 + 360) % 360 - 180;

  function baixar(url) {
    if (self.createImageBitmap) return fetch(url).then(r => (r.ok ? r.blob() : Promise.reject(new Error(url)))).then(b => createImageBitmap(b));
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
    for (const n of ['u_prof', 'u_temProf', 'u_desloc', 'u_vp', 'u_cubo', 'u_mar', 'u_temMar', 'u_tempo', 'u_alfa', 'u_altura']) U[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(U.u_cubo, 0); gl.uniform1i(U.u_prof, 1); gl.uniform1i(U.u_mar, 2);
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

    // distância por direção: PNG com 16 bits em R (alto) e G (baixo) de 65535 * 2 / (2 + d); 0 = céu
    async function lerProf(url) {
      const im = await baixar(url), w = im.width, h = im.height;
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); if (im.close) im.close();
      const px = x.getImageData(0, 0, w, h).data, d = new Float32Array(w * h);
      for (let i = 0; i < d.length; i++) {
        const inv = (px[i * 4] * 256 + px[i * 4 + 1]) / 65535;
        d[i] = inv > 0.004 ? Math.max(0.3, 2 / inv - 2) : 500;
      }
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, d);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return { t, d, w, h };
    }

    // o mais perto que há num cone de 30 graus em volta de uma direção: até onde a câmera pode avançar sem esticar a imagem
    function livre(m, dir) {
      const y0 = Math.atan2(dir[0], -dir[2]) / RAD, p0 = Math.asin(limitar(dir[1] / (Math.hypot(...dir) || 1), -1, 1)) / RAD;
      let perto = 500;
      for (let dy = -30; dy <= 30; dy += 5) for (let dp = -25; dp <= 15; dp += 5) {
        const u = ((y0 + dy) / 360 + 0.5 + 1) % 1, v = limitar(0.5 - (p0 + dp) / 180, 0, 1);
        perto = Math.min(perto, m.d[Math.min(m.h - 1, Math.floor(v * m.h)) * m.w + Math.min(m.w - 1, Math.floor(u * m.w))]);
      }
      return perto;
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

    // máscara e distância são do ponto (não mudam com a hora): ficam guardadas para os últimos pontos visitados
    const doPonto = new Map();
    function auxiliares(cena) {
      let a = doPonto.get(cena.ponto);
      if (a) { doPonto.delete(cena.ponto); doPonto.set(cena.ponto, a); return a.pronto; }
      a = { prof: null, mar: null, mapa: null };
      a.pronto = Promise.all([
        cena.prof ? lerProf(cena.prof).then(m => { a.prof = m.t; a.mapa = m; }, () => {}) : 0,
        cena.mar ? lerMar(cena.mar).then(t => { a.mar = t; }, () => {}) : 0,
      ]).then(() => a);
      doPonto.set(cena.ponto, a);
      for (const [k, v] of doPonto) {
        if (doPonto.size <= 5) break;
        if ((atual && atual.cena.ponto === k) || k === cena.ponto) continue;
        doPonto.delete(k); v.pronto.then(x => { gl.deleteTexture(x.prof); gl.deleteTexture(x.mar); });
      }
      return a.pronto;
    }

    // ---------------------------------------------------------------- estado
    let yaw = 0, pitch = 0, hfov = 98, sujo = true, parado = false;
    let atual = null, trans = null, senha = 0, ultimo = 0;
    let vel = [0, 0], dedos = new Map(), pinca = 0, mexendo = false, fixo = null;
    const vp = new Float32Array(16), base = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1], fy: 1, asp: 1 };

    function medir() {
      const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(palco.clientWidth * dpr), h = Math.round(palco.clientHeight * dpr);
      if (w && h && (tela.width !== w || tela.height !== h)) { tela.width = w; tela.height = h; sujo = true; }
    }

    function camera() {
      const cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD);
      const f = [sy * cp, sp, -cy * cp], r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp];
      const asp = tela.width / tela.height, fy = 1 / (Math.tan(hfov * RAD / 2) / asp), fx = fy / asp, n = 0.05, l = 3000;
      const a = (l + n) / (n - l), b = 2 * l * n / (n - l);
      vp.set([fx * r[0], fy * u[0], -a * f[0], f[0], fx * r[1], fy * u[1], -a * f[1], f[1], fx * r[2], fy * u[2], -a * f[2], f[2], 0, 0, b, 0]);
      base.r = r; base.u = u; base.f = f; base.fy = fy; base.asp = asp;
    }

    function projetar(yawG, pitchG) {
      const cy = Math.cos(yawG * RAD), sy = Math.sin(yawG * RAD), cp = Math.cos(pitchG * RAD), sp = Math.sin(pitchG * RAD);
      const d = [sy * cp, sp, -cy * cp], dot = v => v[0] * d[0] + v[1] * d[1] + v[2] * d[2], w = dot(base.f);
      if (w < 0.05) return null;
      const x = dot(base.r) * base.fy / base.asp / w, y = dot(base.u) * base.fy / w;
      if (Math.abs(x) > 1.15 || Math.abs(y) > 1.15) return null;
      return { x: (x * 0.5 + 0.5) * palco.clientWidth, y: (0.5 - y * 0.5) * palco.clientHeight };
    }

    function camadaGL(c, desloc, alfa, tempo) {
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, c.cubo);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, c.aux.prof);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, c.aux.mar);
      gl.uniform1f(U.u_temProf, c.aux.prof ? 1 : 0);
      gl.uniform1f(U.u_temMar, c.aux.mar && !reduz ? 1 : 0);
      gl.uniform1f(U.u_altura, c.cena.altura || 10);
      gl.uniform1f(U.u_tempo, tempo); gl.uniform1f(U.u_alfa, alfa);
      gl.uniform3f(U.u_desloc, desloc[0], desloc[1], desloc[2]);
      if (alfa < 1) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
      gl.drawElements(gl.TRIANGLES, ind.length, gl.UNSIGNED_INT, 0);
    }

    function desenhar(agora) {
      medir();
      const dt = Math.min(0.05, (agora - ultimo) / 1000 || 0.016);
      // inércia depois de soltar
      if (!mexendo && (Math.abs(vel[0]) > 0.5 || Math.abs(vel[1]) > 0.5)) {
        yaw = volta(yaw + vel[0] * dt); pitch = limitar(pitch + vel[1] * dt, -85, 85);
        const atrito = Math.exp(-dt * 5); vel[0] *= atrito; vel[1] *= atrito; sujo = true;
      }
      let k = 1;
      if (trans) {
        k = fixo === null ? limitar((agora - trans.t0) / trans.dur, 0, 1) : fixo;
        if (fixo !== null) trans.t0 = agora - fixo * trans.dur;          // ao soltar, a troca continua de onde parou
        const s = suave(k);
        if (trans.olhar && !trans.mexeu) {
          yaw = volta(trans.olhar0[0] + trans.giro * s); pitch = trans.olhar0[1] + (trans.olhar[1] - trans.olhar0[1]) * s; hfov = trans.olhar0[2] + (trans.olhar[2] - trans.olhar0[2]) * s;
        }
        sujo = true;
      }
      const mar = !reduz && atual && atual.aux.mar && !document.hidden;
      if (!sujo && !(mar && agora - ultimo >= 33)) return;
      ultimo = agora; sujo = false;
      camera();
      gl.viewport(0, 0, tela.width, tela.height);
      gl.clearColor(FUNDO[0], FUNDO[1], FUNDO[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(U.u_vp, false, vp);
      const tempo = (agora / 1000) % 3600;
      if (trans) {
        const s = suave(k), D = trans.dDe, E = trans.dPara, anda = trans.modo === 'andar';
        const passo = anda ? Math.sin(s * Math.PI * trans.passos) * 0.012 * Math.sin(s * Math.PI) : 0;      // o corpo sobe e desce um pouco a cada passo
        if (trans.de) camadaGL(trans.de, anda ? [D[0] * s, D[1] * s + passo, D[2] * s] : [0, 0, 0], 1, tempo);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        const alfa = anda ? degrau(0.3, 0.8, k) : s;
        if (alfa > 0.001) camadaGL(trans.para, anda ? [E[0] * (s - 1), E[1] * (s - 1) + passo, E[2] * (s - 1)] : [0, 0, 0], alfa, tempo);
        if (k >= 1) {
          const t = trans; trans = null;
          if (t.de && t.de.cubo !== t.para.cubo) gl.deleteTexture(t.de.cubo);
          atual = t.para; sujo = true; t.fim();
        }
      } else if (atual) camadaGL(atual, [0, 0, 0], 1, tempo);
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
    // o: { olhar: [yaw, pitch, hfov], andar: bool }. Resolve quando a nova vista está inteira na tela.
    async function ir(cena, o = {}) {
      const minha = ++senha, vivo = () => minha === senha;
      const [cubo, aux] = await Promise.all([enviarCubo(cena.faces, true, vivo, false), auxiliares(cena)]);
      if (!cubo) return false;
      if (!vivo()) { gl.deleteTexture(cubo); return false; }
      while (trans) { await quadro(); if (!vivo()) { gl.deleteTexture(cubo); return false; } }
      const para = { cena, cubo, aux }, de = atual;
      let modo = 'fundir', delta = [0, 0, 0], dur = reduz ? 1 : 300, dist = 0;
      if (de && de.cena.pos && cena.pos) {
        const a = de.cena.pos, b = cena.pos;
        delta = [b[0] - a[0], b[2] - a[2], -(b[1] - a[1])]; dist = Math.hypot(...delta);
      }
      let dDe = delta, dPara = delta;
      if (o.andar && de && !reduz && de.aux.mapa && aux.mapa && dist > 0.3 && dist < 30) {
        modo = 'andar'; dur = limitar(700 + dist * 110, 900, 1600);
        // cada vista avança só até onde o caminho está livre (um pouco mais da metade da distância até o que está na
        // frente): andar a distância inteira atravessaria móveis e paredes com a imagem toda esticada
        const passo = (m, dir) => limitar(0.55 * livre(m, dir), 0.35, Math.min(dist, PASSO_MAX)) / dist;
        const a = passo(de.aux.mapa, delta), b = passo(aux.mapa, delta.map(v => -v));
        dDe = delta.map(v => v * a); dPara = delta.map(v => v * b);
      }
      const olhar0 = [yaw, pitch, hfov];
      let olhar = o.olhar || null;
      if (modo === 'andar' && olhar) olhar = [Math.atan2(delta[0], -delta[2]) / RAD, olhar[1], olhar[2]];      // vira para onde está indo
      if (olhar && !de) { [yaw, pitch, hfov] = olhar; olhar = null; }
      vel = [0, 0];
      if (o.aoComecar) o.aoComecar(modo);
      await new Promise(fim => {
        trans = { de, para, modo, dDe, dPara, dur, t0: performance.now(), passos: Math.max(2, Math.round(dist / 0.7)), olhar, olhar0, giro: olhar ? volta(olhar[0] - olhar0[0]) : 0, mexeu: false, fim };
        sujo = true;
      });
      if (cena.facesG && vivo()) {          // a versão nítida chega depois e entra no lugar, sem piscar
        enviarCubo(cena.facesG, false, () => vivo() && atual === para, true).then(t => { if (!t) return; gl.deleteTexture(para.cubo); para.cubo = t; para.nitida = true; sujo = true; }, () => {});
      }
      return true;
    }

    // ---------------------------------------------------------------- olhar ao redor
    const grausPorPx = () => hfov / palco.clientWidth;
    const soltar = () => { if (trans) trans.mexeu = true; };
    tela.addEventListener('pointerdown', ev => {
      tela.setPointerCapture(ev.pointerId); dedos.set(ev.pointerId, [ev.clientX, ev.clientY, performance.now()]);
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
      ir, projetar, maxTex,
      fixar(k) { fixo = k; sujo = true; },          // para conferência: congela a troca de vista num ponto do caminho (0 a 1); null solta
      olhar(y, p, h) { yaw = volta(y); pitch = limitar(p, -85, 85); if (h) hfov = limitar(h, 55, 110); vel = [0, 0]; sujo = true; },
      get yaw() { return yaw; }, get pitch() { return pitch; }, get hfov() { return hfov; },
      get andando() { return !!trans && trans.modo === 'andar'; },
      estado: () => ({ yaw, pitch, hfov, trans: trans && trans.modo, nitida: !!(atual && atual.nitida), mar: !!(atual && atual.aux.mar), prof: !!(atual && atual.aux.prof), tela: [tela.width, tela.height] }),
    };
  };
})();
