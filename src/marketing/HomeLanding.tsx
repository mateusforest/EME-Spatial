import {useEffect, useState} from 'react';
import {ArrowDown, ArrowRight, ArrowUpRight, Menu, X} from 'lucide-react';
import {offerings, solutions} from './data';
import LandingVideo from './LandingVideo';
import './home-landing.css';
import './landing-content.css';

const scenes = [
  {name:'Fachada', file:'casa-m-exterior', alt:'Casa M ao anoitecer, com dois pavimentos envidraçados e piscina iluminada.'},
  {name:'Interior', file:'casa-m-interior', alt:'Sala de estar da Casa M aberta para o terraço e a piscina.'},
  {name:'Vista aérea', file:'casa-m-aerea', alt:'Vista elevada da Casa M mostrando a relação entre piscina, jardins e volumes da casa.'},
];
const navigation = [['experimentar','Experiência'],['possibilidades','Soluções'],['como-funciona','Processo'],['planos','Planos']];
const steps = [
  ['Compartilhe o projeto','Envie sua ideia, planta ou modelo e indique o que precisa apresentar.'],
  ['Defina a experiência','Alinhamos os ambientes, os materiais e os percursos que vão compor a apresentação.'],
  ['Apresente por um link','Abra a experiência e compartilhe o projeto com quem vai percorrê-lo.'],
];

function Brand() {
  return <a className="sp-brand" href="/" aria-label="EME Spatial — início"><img src="/assets/spatial-symbol-transparent.png" alt="" width="42" height="44"/><span>SPATIAL</span></a>;
}

export default function HomeLanding() {
  const [menu, setMenu] = useState(false);
  const [scene, setScene] = useState(0);
  const [film, setFilm] = useState<'hero'|'product'>('product');
  const current = scenes[scene];
  useEffect(() => {
    const aliases: Record<string,string> = {projetos:'experimentar',autorais:'experimentar',solucoes:'possibilidades',ferramentas:'possibilidades'};
    const frame = requestAnimationFrame(() => {
      try {
        const id = decodeURIComponent(location.hash.slice(1));
        if (id) document.getElementById(aliases[id] || id)?.scrollIntoView({behavior:'instant'});
      } catch { /* Ignore malformed external fragments. */ }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return <div className="sp-home">
    <a className="sp-skip" href="#conteudo">Pular para o conteúdo</a>
    <header className="sp-header" onKeyDown={event => {
      if (menu && event.key === 'Escape') { setMenu(false); document.getElementById('sp-menu')?.focus(); }
    }}>
      <div className="sp-bar sp-wrap"><Brand/>
        <button id="sp-menu" type="button" className="sp-toggle" aria-label={menu?'Fechar menu':'Abrir menu'} aria-expanded={menu} aria-controls="sp-navigation" onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button>
        <nav id="sp-navigation" className={menu?'is-open':''} aria-label="Principal">
          {navigation.map(([id,title])=><a href={'#'+id} key={id} onClick={()=>setMenu(false)}>{title}</a>)}
          <a className="sp-mobile-project" href="/criar-projeto">Começar meu projeto <ArrowUpRight size={16}/></a>
        </nav>
        <a className="sp-nav-cta" href="/criar-projeto">Começar meu projeto <ArrowUpRight size={16}/></a>
      </div>
    </header>
    <main id="conteudo">
      <section className="sp-cover" id="experiencia" aria-labelledby="sp-title">
        <div className="sp-cover-inner">
          <div className="sp-cover-copy">
            <p className="sp-kicker">Visualização arquitetônica · 3D</p>
            <h1 id="sp-title">O espaço,<br/><em>em primeira <br/>pessoa.</em></h1>
            <p className="sp-intro">Percorra a arquitetura antes da obra. Explore ambientes, materiais e luz no seu próprio ritmo.</p>
            <a className="sp-btn light" href="/visitar/torre-m">Explorar a Torre M em 3D <ArrowUpRight size={18}/></a>
          </div>
          <figure className="sp-cover-figure">
            <div className="sp-scene-image"><img key={current.file} src={'/assets/marketing/'+current.file+'.webp'} alt={current.alt} fetchPriority="high" width="1600" height="1000"/></div>
            <figcaption><div className="sp-project-title">Casa M</div><div className="sp-scenes" role="group" aria-label="Perspectiva da Casa M">
              {scenes.map((item,i)=><button type="button" key={item.file} aria-pressed={scene===i} onClick={()=>setScene(i)}>{item.name}</button>)}
            </div></figcaption>
          </figure>
        </div>
      </section>

      <section className="sp-experience sp-wrap" id="experimentar" aria-labelledby="sp-experience-title">
        <div className="sp-section-heading"><div><p className="sp-kicker">Experiência imersiva</p><h2 id="sp-experience-title">Arquitetura <em>em movimento.</em></h2></div>
          <p>Do acesso ao edifício até a escala dos interiores, acompanhe como cada ambiente se conecta ao próximo.</p></div>
        <div className="sp-cinema"><LandingVideo key={film} kind={film} label={film==='hero'?'Filme de arquitetura e fachadas':'Percurso por ambientes e interiores em 3D'}/></div>
        <div className="sp-film-bar"><div className="sp-film-tabs" role="group" aria-label="Filme em exibição">
          <button type="button" aria-pressed={film==='product'} onClick={()=>setFilm('product')}>Interiores</button>
          <button type="button" aria-pressed={film==='hero'} onClick={()=>setFilm('hero')}>Arquitetura</button></div>
          <a className="sp-link" href="/visitar/torre-m">Visitar a Torre M <ArrowUpRight size={16}/></a></div>
      </section>

      <section id="possibilidades" className="sp-solutions"><div className="sp-wrap sp-columns">
        <div><p className="sp-kicker">Soluções</p><h2>Para cada escala<br/><em>de projeto.</em></h2></div>
        <div className="sp-sol-list">{solutions.map(item=><a key={item.id} href={'/solucoes/'+item.id}>
          <img src={'/assets/'+item.image+'.webp'} alt="" loading="lazy" width="86" height="54"/>
          <span>{item.name}</span><ArrowUpRight size={21}/></a>)}</div>
      </div></section>

      <section className="sp-process sp-wrap" id="como-funciona"><div><p className="sp-kicker">Como funciona</p><h2>Do desenho <em>à visita.</em></h2></div>
        <ol>{steps.map(([name,desc],i)=><li key={name}><span className="sp-step-index">0{i+1}</span><h3>{name}</h3><p>{desc}</p></li>)}</ol>
      </section>
      <section className="sp-plans" id="planos"><div className="sp-wrap" id="spatial-experience">
        <div className="sp-section-heading"><div><p className="sp-kicker">Planos</p><h2>Escolha o <em>seu ponto de partida.</em></h2></div></div>
        <div className="sp-plan-grid">{offerings.map(plan=><article key={plan.id}>
          <img src={'/assets/'+plan.image+'.webp'} loading="lazy" alt={'Referência visual do plano '+plan.name} width="480" height="270"/>
          <div className="sp-plan-body"><h3>{plan.name}</h3><p>{plan.description}</p>
            <details><summary>O que inclui <ArrowDown size={15}/></summary><ul>{plan.features.map(f=><li key={f}>{f}</li>)}</ul></details>
            <a className="sp-link" href={'/criar-projeto?'+new URLSearchParams({nivel:plan.id,interesse:'Spatial Experience — '+plan.name})}>Escolher {plan.name} <ArrowRight size={17}/></a>
          </div></article>)}</div>
        <p className="sp-scope">Escopo, recursos e revisões definidos na proposta personalizada.</p>
      </div></section>
    </main>
    <footer className="sp-footer"><div className="sp-wrap">
      <div className="sp-invite"><h2>Vamos entrar <em>no seu projeto?</em></h2><a className="sp-btn light" href="/criar-projeto">Começar meu projeto <ArrowUpRight size={18}/></a></div>
      <div className="sp-footer-nav"><Brand/><nav aria-label="Rodapé"><a href="#experimentar">Experiência</a><a href="#planos">Planos</a><a href="/portal">Workspace <ArrowUpRight size={14}/></a></nav></div>
    </div></footer>
  </div>;
}
