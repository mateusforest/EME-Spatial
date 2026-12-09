import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { descartar } from '../palco/descartar.js';

export async function visitar(session, url) {
  const overlay = document.getElementById('xr');
  const guia = document.getElementById('guide'), confirmar = document.getElementById('confirm'), reset = document.getElementById('reset');
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, xrCompatible: true });
  overlay.prepend(renderer.domElement);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local');
  renderer.setClearColor(0, 0);
  const cena = new T.Scene(), camera = new T.PerspectiveCamera(60, 1, 0.05, 320);
  const luz = new T.DirectionalLight(0xffe6bd, 2.5);
  luz.position.set(-12, 32, -18);
  cena.add(luz, new T.HemisphereLight(0xfff5e6, 0xb0aca4, 2.3));
  const mira = new T.Mesh(new T.RingGeometry(0.095, 0.14, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xffd389, side: T.DoubleSide }));
  cena.add(mira); mira.visible = false;
  let hitSource, torre, origem, posicionado = false, encerrada = false;
  const evitarToqueNaCena = e => e.preventDefault();
  overlay.addEventListener('beforexrselect', evitarToqueNaCena);
  const finalizar = () => {
    if (encerrada) return;
    encerrada = true;
    hitSource?.cancel(); renderer.setAnimationLoop(null);
    descartar(cena); renderer.dispose(); renderer.domElement.remove();
    overlay.removeEventListener('beforexrselect', evitarToqueNaCena);
    confirmar.onclick = null; reset.onclick = null;
  };
  session.addEventListener('end', finalizar, { once: true });
  function reiniciar() {
    origem = null; posicionado = false; mira.visible = false; torre.visible = false;
    confirmar.hidden = false; confirmar.disabled = true; reset.hidden = true;
    confirmar.textContent = 'Marcar centro';
    guia.textContent = 'Mire o círculo no chão, no centro da frente do lote, junto à testada.';
  }
  confirmar.hidden = false; confirmar.disabled = true; reset.hidden = true;
  try {
    await renderer.xr.setSession(session);
    if (encerrada) return;
    const observador = await session.requestReferenceSpace('viewer');
    if (encerrada) return;
    hitSource = await session.requestHitTestSource({ space: observador });
    if (encerrada) { hitSource.cancel(); return; }
    const gltf = await new GLTFLoader().loadAsync(url);
    if (encerrada) { descartar(gltf.scene); return; }
    torre = gltf.scene; cena.add(torre);
    reiniciar();
    confirmar.onclick = () => {
      if (!mira.visible || posicionado) return;
      if (!origem) {
        origem = mira.position.clone();
        guia.textContent = 'De frente para o terreno, mire outro ponto da mesma testada, pelo menos 1 m à direita.';
        confirmar.textContent = 'Alinhar fachada'; reset.hidden = false; return;
      }
      const dx = mira.position.x - origem.x, dz = mira.position.z - origem.z;
      if (Math.hypot(dx, dz) < 1 || Math.abs(mira.position.y - origem.y) > 0.35) {
        guia.textContent = 'Use um ponto mais à direita, no mesmo nível do primeiro.';
        return;
      }
      // No GLB a frente do lote passa por (0, 0, -0.6) e a fachada olha para -Z.
      const yaw = Math.atan2(dz, -dx);
      torre.rotation.y = yaw;
      torre.position.set(origem.x + 0.6 * Math.sin(yaw), origem.y, origem.z + 0.6 * Math.cos(yaw));
      torre.visible = true; posicionado = true; mira.visible = false;
      confirmar.hidden = true;
      guia.textContent = 'Torre posicionada. Olhe para cima para acompanhar os andares.';
    };
    reset.onclick = reiniciar;
    renderer.setAnimationLoop((_, frame) => {
      if (frame && !posicionado) {
        const ref = renderer.xr.getReferenceSpace();
        const pose = ref && frame.getHitTestResults(hitSource)[0]?.getPose(ref);
        mira.visible = Boolean(pose && pose.transform.matrix[5] > 0.93);
        if (mira.visible) mira.position.copy(pose.transform.position);
        confirmar.disabled = !mira.visible;
      }
      renderer.render(cena, camera);
    });
  } catch (e) {
    finalizar(); throw e;
  }
}
