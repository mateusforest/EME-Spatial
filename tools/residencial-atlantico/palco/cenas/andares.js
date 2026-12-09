import { Shape, ExtrudeGeometry, MeshBasicMaterial, Mesh, Raycaster, Vector2, DoubleSide, ShaderMaterial, Color } from 'three';
import { PLATE, floorY, floorH } from '../../src/tower.js';

// O volume de cada andar acompanha a curva das sacadas mesmo depois de girar a câmera.
export function andaresDaTorre(v, canvas, alvo, abrir, inicial) {
  const forma = new Shape();
  PLATE.forEach(([x,z], i) => i ? forma.lineTo(x,-z) : forma.moveTo(x,-z));
  forma.closePath();
  const geo = new ExtrudeGeometry(forma, { depth:1, bevelEnabled:false }).rotateX(-Math.PI/2);
  const mat = new MeshBasicMaterial({ side: DoubleSide, visible: false });
  const pisos = Array.from({length:12}, (_,i) => {
    const n=i+1, piso = new Mesh(geo, mat);
    piso.position.set(0, floorY(n), -0.08);
    piso.scale.set(1.016, floorH(n)*(n===12 ? 2 : 1), 1.014);
    piso.visible=false; piso.userData.andar = n===12 ? 13 : n;
    piso.renderOrder=3; v.scene.add(piso); piso.updateMatrixWorld(true);
    return piso;
  });
  // Um único envoltório acompanha as curvas laterais e os fundos da laje.
  // Na frente, o vidro e o friso central avançam além da borda de concreto.
  const contorno = new Shape();
  PLATE.forEach(([x, z], i) => {
    const frente = z <= 0.62 ? -0.06 - 0.26 * Math.max(0, 1 - Math.abs(x) / 3.6) : z;
    const px = x * 1.005, pz = -(frente + (frente - 12) * 0.004);
    if (i === 0) contorno.moveTo(px, pz); else contorno.lineTo(px, pz);
  });
  contorno.closePath();
  const casca = new ExtrudeGeometry(contorno, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2);
  const dourado = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: {
      ouro: { value: new Color(0xe8b667) },
      borda: { value: new Color(0xffdfa1) },
      intensidade: { value: 0 },
    },
    vertexShader: `
      varying float altura;
      varying float lateral;
      void main() {
        altura = position.y;
        lateral = 1.0 - abs(normal.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 ouro, borda;
      uniform float intensidade;
      varying float altura, lateral;
      void main() {
        float distancia = min(altura, 1.0 - altura);
        float pixel = clamp(fwidth(altura), 0.003, 0.12);
        float friso = lateral * (1.0 - smoothstep(0.008, 0.008 + 1.25 * pixel, distancia));
        gl_FragColor = vec4(mix(ouro, borda, friso), intensidade * mix(0.46, 0.90, friso));
        #include <colorspace_fragment>
      }`,
  });
  const faixa = new Mesh(casca, dourado);
  faixa.name = 'destaque-da-laje';
  faixa.visible = false; faixa.renderOrder = 4; v.scene.add(faixa);

  const reduzir = matchMedia('(prefers-reduced-motion: reduce)');
  let quadro = 0;
  function deslocar(piso) {
    cancelAnimationFrame(quadro);
    const destino = piso ? piso.position.y : faixa.position.y;
    const espessura = piso ? piso.scale.y : faixa.scale.y;
    const opacidade = piso ? 1 : 0;
    if (!faixa.visible) {
      if (!piso) return;
      faixa.position.y = destino; faixa.scale.y = espessura; faixa.visible = true;
    }
    const inicio = performance.now(), y = faixa.position.y, h = faixa.scale.y;
    const alpha = dourado.uniforms.intensidade.value;
    function animar(agora) {
      const t = reduzir.matches ? 1 : Math.min(1, Math.max(0, agora - inicio) / (piso ? 235 : 115));
      const k = 1 - (1 - t) ** 3;
      faixa.position.y = y + (destino - y) * k;
      faixa.scale.y = h + (espessura - h) * k;
      dourado.uniforms.intensidade.value = alpha + (opacidade - alpha) * k;
      if (t < 1) quadro = requestAnimationFrame(animar);
      else faixa.visible = Boolean(piso);
    }
    animar(inicio);
  }
  const ficha=document.createElement('button');
  ficha.className='andar-ficha'; ficha.type='button'; ficha.hidden=true;
  const nome=document.createElement('strong'), detalhe=document.createElement('span');
  ficha.append(nome,detalhe); alvo.appendChild(ficha);
  let ativo=null, toque=null, arrastou=false;
  const ray=new Raycaster(), nd=new Vector2();
  function sob(e) {
    const r=canvas.getBoundingClientRect();
    nd.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);
    ray.setFromCamera(nd,v.camera);
    return ray.intersectObjects(pisos,false)[0]?.object ?? null;
  }
  function mostrar(piso) {
    if(ativo===piso) return;
    deslocar(piso);
    ativo=piso; ficha.hidden=!piso; canvas.style.cursor=piso?'pointer':'grab';
    if(!piso) return;
    const n=piso.userData.andar;
    nome.textContent=n===13?'Cobertura duplex':n+'º andar';
    detalhe.textContent=n===13?'269,11 m² · Ver terraço →':'A partir de 156,52 m² · Abrir planta →';
  }
  ficha.onclick=()=>{ if(ativo) abrir(ativo.userData.andar); };
  const abortar=new AbortController();
  const ouvir=(tipo,fn,op={})=>canvas.addEventListener(tipo,fn,{...op,signal:abortar.signal});
  ouvir('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) { toque=null; mostrar(null); return; }
    const piso=sob(e);
    toque={id:e.pointerId,x:e.clientX,y:e.clientY,piso}; arrastou=false;
    if(e.pointerType==='touch' && piso) {
      // Deslizar na fachada percorre os pisos. Fora dela, o mesmo gesto orbita.
      canvas.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); mostrar(piso);
    }
  },{capture:true});
  ouvir('pointermove',e=>{
    if (!e.isPrimary) return;
    if (toque && e.pointerId===toque.id && Math.hypot(e.clientX-toque.x,e.clientY-toque.y)>7) arrastou=true;
    if (toque && e.pointerType==='touch' && toque.piso) { mostrar(sob(e)); return; }
    if(e.pointerType==='mouse') mostrar(e.buttons?null:sob(e));
  });
  ouvir('pointerup',e=>{
    const inicio=toque; toque=null;
    if(inicio?.id!==e.pointerId || arrastou || !inicio.piso) return;
    if(sob(e)===inicio.piso) abrir(inicio.piso.userData.andar);
  });
  ouvir('pointercancel',()=>{toque=null;mostrar(null);});
  ouvir('pointerleave',e=>{if(e.pointerType==='mouse' && !ficha.contains(e.relatedTarget)) mostrar(null);});
  const limpar=()=>{ if(!toque) mostrar(null); };
  v.controls.addEventListener('change',limpar);
  return {
    abrirAtual:()=>abrir(ativo?.userData.andar ?? inicial ?? 10),
    sair(){cancelAnimationFrame(quadro);abortar.abort();v.controls.removeEventListener('change',limpar);ficha.remove();}
  };
}
