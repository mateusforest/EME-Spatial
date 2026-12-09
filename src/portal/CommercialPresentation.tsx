import presentation from './spatial-atlantico.html?raw';

export default function CommercialPresentation() {
  return (
    <iframe
      title="Apresentação comercial do EME Spatial"
      srcDoc={presentation}
      allowFullScreen
      style={{ width: '100%', height: 'max(70dvh, 420px)', border: 0, borderRadius: 12 }}
    />
  );
}
