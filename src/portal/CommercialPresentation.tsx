import presentation from './spatial-atlantico.html?raw';
import styles from './commercial-presentation.css?raw';

const documentHtml = presentation.replace('</head>', () => `<style>${styles}</style></head>`);

export default function CommercialPresentation() {
  return (
    <iframe
      title="Apresentação comercial do EME Spatial"
      srcDoc={documentHtml}
      allowFullScreen
      style={{ display: 'block', width: '100%', height: 'max(75dvh, 420px)', border: '1px solid #d7dfd7', borderRadius: 14 }}
    />
  );
}
