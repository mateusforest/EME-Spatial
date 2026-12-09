import { Shape, ExtrudeGeometry, MeshBasicMaterial, Mesh, Raycaster, Vector2, DoubleSide } from 'three';
import { PLATE, floorY, floorH } from '../../src/tower.js';

// O volume de cada andar acompanha a curva das sacadas mesmo depois de girar a câmera.
export function andaresDaTorre(v, canvas, alvo, abrir, inicial) {
  const forma = new Shape();
  PLATE.forEach(([x,z], i) => i ? forma.lineTo(x,-z) : forma.moveTo(x,-z));
  forma.closePath();
  const geo = new ExtrudeGeometry(forma, { depth:1, bevelEnabled:false }).rotateX(-Math.PI/2);
  const mat = new MeshBasicMaterial({color:0xf6cf87, transparent:true, opacity:0.42, depthWrite:false, side:DoubleSide, toneMapped:false});
  const pisos = Array.from({length:12}, (_,i) => {
    const n=i+1, piso = new Mesh(geo, mat);
    piso.position.set(0, floorY(n), -0.08);
    piso.scale.set(1.016, floorH(n)*(n===12 ? 2 : 1), 1.014);
    piso.visible=false; piso.userData.andar = n===12 ? 13 : n;
    piso.renderOrder=3; v.scene.add(piso); piso.updateMatrixWorld(true);
    return piso;
  });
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
    if(ativo) ativo.visible=false;
    ativo=piso; ficha.hidden=!piso; canvas.style.cursor=piso?'pointer':'grab';
    if(!piso) return;
    piso.visible=true;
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
    sair(){abortar.abort();v.controls.removeEventListener('change',limpar);ficha.remove();}
  };
}
