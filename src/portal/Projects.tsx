import {key} from '../../shared/management'
import type {Entry} from '../../shared/management'
import {useEffect, useState} from 'react';
import {ArrowUpRight, Check, Copy, RefreshCw} from 'lucide-react';
import {realProjects, summarizeMetrics, summarizeMoney} from '../../shared/portal-projects';
import type {LeadRow, MetricRow} from '../../shared/portal-projects';
import publishedDeliveries from 'virtual:delivery-public';
import {workspace} from './cloud';
import {loadMetrics} from './metrics';

const money = (n: number) => n.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL', maximumFractionDigits: 0});
const count = (n: number) => n.toLocaleString('pt-BR');
const day = (iso: string) => new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('pt-BR');
const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone: 'America/Sao_Paulo'}).format(new Date());

const otherDeliveries = publishedDeliveries.filter(d => !realProjects.some(p => p.slug === d.slug));

export default function Projects({go,entries}: {entries:Entry[],go: (page: string, doc?: string) => void}) {
  const [metrics, setMetrics] = useState<{rows: MetricRow[] | null; leads: LeadRow[] | null} | null>(null);
  const [copied, setCopied] = useState('');
  const refresh = () => { setMetrics(null); loadMetrics().then(setMetrics); };
  useEffect(refresh, []);
  const now = today();
  const cards = realProjects.map(project => ({
    project,
    numbers: summarizeMetrics(project, metrics?.rows || null, metrics?.leads || null, now),
    cash: summarizeMoney(workspace.get('budget', project.slug)?.payload, workspace.get('operation', project.slug)?.payload, now),
  }));
  const total = (pick: (card: typeof cards[number]) => number | null) => cards.reduce((n, card) => n + (pick(card) || 0), 0);
  const loading = !metrics;
  async function copy(slug: string, url: string) {
    try { await navigator.clipboard.writeText(location.origin + url); setCopied(slug); setTimeout(() => setCopied(''), 2500); } catch { window.prompt('Copie o link:', location.origin + url); }
  }
  return <>
    <div className="metrics">
      <article><div><span>Acessos</span></div><strong>{loading ? '…' : metrics.rows ? count(total(c => c.numbers.visits)) : '—'}</strong><small>Aberturas das páginas, somando os projetos</small></article>
      <article><div><span>Cliques no WhatsApp</span></div><strong>{loading ? '…' : metrics.rows || metrics.leads ? count(total(c => c.numbers.clicks)) : '—'}</strong><small>Cliques registrados nos projetos com medição</small></article>
      <article><div><span>Orçado</span></div><strong>{money(total(c => c.cash.quoted))}</strong><small>Soma dos orçamentos dos projetos</small></article>
      <article><div><span>Repassado</span></div><strong>{money(total(c => c.cash.received))}</strong><small>Já recebido pelo Grupo MF</small></article>
    </div>
    <div className="section-head"><div><h2>Em destaque no site</h2><p className="fine">Os projetos da página inicial, na mesma ordem da vitrine.</p></div><button className="text-button" onClick={refresh} disabled={loading}><RefreshCw size={14}/>Atualizar números</button></div>
    {metrics && !metrics.rows && <p className="demo-note"><span className="note-icon">i</span>A contagem de acessos ainda não está ligada. Ela começa a contar depois que a tabela de medição for criada no banco e esta versão for publicada.</p>}
    {metrics && !metrics.leads && <p className="demo-note"><span className="note-icon">i</span>O contador de cliques ainda não está ligado. Ele aparece depois que a tabela de medição for criada no banco.</p>}
    <div className="real-projects">{cards.map(({project, numbers, cash}) => <article className="real-project" key={project.slug}>
      <a className="real-cover" href={project.url} target="_blank" rel="noreferrer"><img src={project.cover} alt={'Capa de ' + project.name}/><span className="image-tag">{project.stage.toUpperCase()}</span></a>
      <div className="real-body">
        <small>{[project.client, project.kind].filter(Boolean).join(' · ')}</small>
        <h3>{project.name}</h3><button className="secondary" onClick={()=>go('projetos',project.slug)}>Painel do projeto <ArrowUpRight size={14}/></button>
        <div className="real-link"><a href={project.url} target="_blank" rel="noreferrer">emespatial.com{project.url} <ArrowUpRight size={13}/></a><button className="text-button" onClick={() => copy(project.slug, project.url)}>{copied === project.slug ? <><Check size={13}/>Copiado</> : <><Copy size={13}/>Copiar link</>}</button></div>
        <dl className="real-numbers">
          <div><dt>Acessos</dt><dd>{loading ? '…' : numbers.visits === null ? '—' : count(numbers.visits)}</dd><small>{numbers.visits === null ? 'Contagem ainda não ligada' : numbers.since ? 'Hoje ' + count(numbers.visitsToday) + ' · 7 dias ' + count(numbers.visitsWeek) + ' · desde ' + day(numbers.since) : 'Nenhum acesso contado ainda'}</small></div>
          <div><dt>Cliques no WhatsApp</dt><dd>{loading ? '…' : numbers.clicks === null ? '—' : count(numbers.clicks)}</dd><small>{numbers.clicks === null ? 'Sem medição disponível' : numbers.lastClick ? 'Último em ' + day(numbers.lastClick) : 'Nenhum clique ainda'}</small></div>
          <div><dt>Orçamento</dt><dd>{cash.quoted === null ? 'A definir' : money(cash.quoted)}</dd><button className="text-button" onClick={() => go('orcamentos', project.slug)}>{cash.hasBudget ? 'Abrir orçamento' : 'Criar orçamento'} <ArrowUpRight size={13}/></button></div>
          <div><dt>Repassado</dt><dd>{cash.received === null ? 'A registrar' : money(cash.received)}</dd><small>{cash.hasOperation && cash.due ? 'Falta receber ' + money(cash.due) : cash.hasOperation && cash.agreed ? 'Combinado ' + money(cash.agreed) : ''}</small><button className="text-button" onClick={() => go('contratos', project.slug)}>{cash.hasOperation ? 'Abrir repasses' : 'Registrar repasses'} <ArrowUpRight size={13}/></button></div>
        </dl>
      </div>
    </article>)}</div>
    {entries.filter(e=>e.type==='contratos'&&!realProjects.some(p=>p.slug===key(e))).map(e=><button className="secondary" key={e.id} onClick={()=>go('projetos',key(e))}>{e.name} ↗</button>)}{otherDeliveries.length > 0 && <details className="panel showcase-deliveries"><summary>Outras entregas públicas ({otherDeliveries.length})</summary>
      {otherDeliveries.map(d => <a className="showcase-tool" key={d.slug} href={d.href} target="_blank" rel="noreferrer"><div><strong>{d.name}</strong><small>{d.category} · {d.stage}</small></div><ArrowUpRight size={15}/></a>)}
    </details>}
  </>;
}
