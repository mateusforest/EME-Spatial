import {ArrowUpRight} from 'lucide-react';
import {services, templates} from '../../shared/showcase';

export default function ShowcaseTools() {
  return <div className="showcase-tools">
    <section className="panel">
      <div className="section-head"><h2>Soluções do estúdio</h2><a href="/#briefing" target="_blank" rel="noreferrer">Abrir briefing ↗</a></div>
      {services.map(s => <a className="showcase-tool" href={'/#solucao/' + s.slug} target="_blank" rel="noreferrer" key={s.slug}>
        <div><strong>{s.title}</strong><small>{s.deliverables.join(' · ')}</small></div>
        {s.developing && <span className="badge">Em desenvolvimento</span>}<ArrowUpRight size={15}/>
      </a>)}
    </section>
    <section className="panel"><h2>Ferramentas e modelos</h2>
      <a className="showcase-tool" href="/visita-terreno/" target="_blank" rel="noreferrer"><div><strong>3D ao vivo no terreno</strong><small>Abrir a experiência de visita</small></div><ArrowUpRight size={15}/></a>
      {templates.map(t => <a className="showcase-tool" key={t.slug} href={'/spatial-home/modelos/' + t.slug + '.html'} target="_blank" rel="noreferrer"><div><strong>{t.name}</strong><small>{t.sector} · {t.feature}</small></div><ArrowUpRight size={15}/></a>)}
    </section>
  </div>;
}
