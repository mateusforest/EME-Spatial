const el = id => document.getElementById(id);
const status = el('status');
const torre = new URL('../decimo-andar/entorno/torre.glb', document.baseURI).href;
const apple = el('apple'), android = el('android'), start = el('start'), share = el('share');
const isAndroid = /Android/i.test(navigator.userAgent);
const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const retorno = new URL(location.href);
retorno.searchParams.set('camera','indisponivel');
// O Scene Viewer baixa o GLB fora do navegador, sem os cookies da prévia.
const torrePublica = new URL(new URL(torre).pathname, 'https://www.emespatial.com').href;
android.href = 'intent://arvr.google.com/scene-viewer/1.0?file=' + encodeURIComponent(torrePublica)
  + '&mode=ar_only&resizable=false&title=Residencial%20Atl%C3%A2ntico#Intent;scheme=https;package=com.google.ar.core;action=android.intent.action.VIEW;S.browser_fallback_url='
  + encodeURIComponent(retorno.href) + ';end;';
if (isApple && apple.relList.supports('ar')) {
  apple.hidden = false;
  status.textContent = 'No visualizador do iPhone ou iPad, escolha RA. Aponte para o piso do lote, posicione e gire a base da torre.';
} else if (isAndroid && new URLSearchParams(location.search).get('camera') !== 'indisponivel') {
  android.hidden = false;
  status.textContent = 'Aponte para uma área plana, posicione a base e oriente a fachada.';
} else {
  share.hidden = false;
  if (isApple || isAndroid) status.textContent = 'A câmera exige um celular compatível. Você também pode explorar a torre na visita 3D.';
}
share.onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    status.textContent = 'Link copiado.';
  } catch { status.textContent = 'Compartilhe o endereço desta página pelo menu do navegador.'; }
};
if (window.isSecureContext && navigator.xr) {
  try {
    if (await navigator.xr.isSessionSupported('immersive-ar')) {
      start.hidden = false; android.hidden = true; share.hidden = true;
      status.textContent = 'Marque o centro da frente do lote e um segundo ponto à direita para orientar a fachada.';
    }
  } catch { /* A abertura nativa continua disponível. */ }
}
start.onclick = async () => {
  start.disabled = true;
  let session;
  try {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures:['hit-test','dom-overlay'], domOverlay:{root:el('xr')}
    });
    el('xr').hidden = false; el('guide').textContent = 'Carregando o modelo do Atlântico…';
    el('exit').onclick = () => session.end();
    let ended = false;
    session.addEventListener('end', () => { ended = true; el('xr').hidden = true; start.disabled = false; }, {once:true});
    const { visitar } = await import('./camera.js');
    if (!ended) await visitar(session, torre);
  } catch (e) {
    if (session) await session.end().catch(() => {});
    el('xr').hidden = true; start.disabled = false;
    status.textContent = e.name === 'NotAllowedError' ? 'O acesso à câmera foi cancelado. Você pode tentar novamente.' : 'Não foi possível abrir o modelo na câmera deste navegador.';
    if (isAndroid) android.hidden = false;
  }
};
