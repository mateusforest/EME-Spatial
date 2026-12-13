import type {Unidade} from './dados';
import {STATUS, compactoPreco} from './dados';

// Coordenadas do recorte do render original (330, 20, 600, 1110).
// Cada laje é compartilhada por dois andares. Medidas da esquerda para a direita.
const lajes = [
  [322, 20, 85, 133, 138, 235],
  [388,100,166,202, 258, 300],
  [443,178,239,268, 321, 360],
  [499,253,310,334, 388, 422],
  [554,328,382,402, 453, 484],
  [610,405,453,472, 518, 546],
  [665,481,525,542, 583, 608],
  [720,558,596,612, 647, 670],
  [775,634,668,681, 712, 731],
  [830,711,739,750, 777, 793],
  [885,788,810,819, 841, 855],
  [940,864,882,890, 906, 917],
  [995,940,953,959, 971, 979],
  [1020,1017,1025,1030,1035,1041],
];

// Cobertura duplex. O primeiro pavimento habitável começa acima do embasamento.
function contorno(codigo: string) {
  const match = /^(1[0-3]|[2-9])(01|02)$/.exec(codigo);
  if (!match) return null;
  const andar = Number(match[1]), esquerda = match[2] === '01';
  const i = andar === 13 ? 0 : 14 - andar;
  const topo = lajes[i], base = lajes[15 - andar];
  function curva(l: number[], volta: boolean) {
    const [a,b,c,d] = l;
    const inicio = `76 ${a}`, meio = `253 ${b}`, fim = `398 ${d}`;
    const arco = `Q 195 ${a - (a-b)*.26}`;
    return volta ? `L${fim} L338 ${c} L${meio} ${arco} ${inicio}`
      : `M${inicio} ${arco} ${meio} L338 ${c} L${fim}`;
  }
  const d = esquerda ? curva(topo,false) + curva(base,true) + 'Z'
    : `M406 ${topo[3]} L456 ${topo[4]} L530 ${topo[5]} V${base[5]} L456 ${base[4]} L406 ${base[3]} Z`;
  const y = esquerda ? (topo[1]+base[1]+topo[2]+base[2])/4 : (topo[4]+base[4]+topo[5]+base[5])/4;
  return {d, x: esquerda ? 295 : 490, y, esquerda};
}

export const FACHADAS: Record<string,string> = {
  'residencial-atlantico': '/assets/residencial-atlantico/torre.webp',
};

export function FachadaPredio({slug, unidades, foco, setFoco, abrir}: {
  slug: string; unidades: Unidade[]; foco: string | null;
  setFoco: (c: string | null) => void; abrir: (u: Unidade) => void;
}) {
  const atual = unidades.find(u => u.codigo === foco);
  const ponto = atual && contorno(atual.codigo);
  const largura = atual?.codigo.length === 4 ? 104 : 84;
  const rx = ponto ? ponto.x + (ponto.esquerda ? 20 : -largura - 20) : 0;
  return <figure className="fachada">
    <div className="fachada-quadro">
      <svg viewBox="0 0 600 1110" role="group" aria-label="Fachada do Residencial Atlântico">
        <image href={FACHADAS[slug]} x="-330" y="-20" width="1254" height="1254" />
        {unidades.map(u => {
          const forma = contorno(u.codigo);
          return forma && <path key={u.codigo} d={forma.d} className="fu" data-codigo={u.codigo}
            role="button" tabIndex={0} aria-label={`Unidade ${u.codigo}, ${STATUS[u.status]}`}
            onPointerEnter={e => { if (e.pointerType === 'mouse') setFoco(u.codigo); }}
            onFocus={() => setFoco(u.codigo)}
            onClick={() => { setFoco(u.codigo); abrir(u); }}
            onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(u); } }} />;
        })}
        {atual && ponto && <g key={atual.codigo} className={'pino st-' + atual.status} aria-hidden="true">
          <path className="halo" d={ponto.d} />
          <path className="contorno" d={ponto.d} />
          <circle cx={ponto.x} cy={ponto.y} r="8" />
          <rect x={rx} y={ponto.y-56} width={largura} height="44" rx="15" />
          <text x={rx+largura/2} y={ponto.y-25}>{atual.codigo}</text>
        </g>}
      </svg>
      {atual && ponto && <div className={'fachada-ficha' + (ponto.y > 805 ? ' alta' : '')}
        aria-live="polite">
        <b>Unidade {atual.codigo}</b><span className={'tag st-' + atual.status}>{STATUS[atual.status]}</span>
        <small>{atual.andar === 13 ? 'Cobertura duplex' : atual.andar + 'º andar'} · Final {atual.final}{atual.preco ? ' · ' + compactoPreco(atual.preco) : ''}</small>
      </div>}
    </div>
    <figcaption>Vista da frente para o mar. Final 01 na ala curva à esquerda, final 02 à direita (a confirmar com a construtora).</figcaption>
  </figure>;
}
