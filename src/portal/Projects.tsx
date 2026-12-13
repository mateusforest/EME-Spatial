import { Publication, usePublication } from './Publication';
import { key, norm } from '../../shared/management';
import type { Entry } from '../../shared/management';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, RefreshCw } from 'lucide-react';
import { realProjects, summarizeMetrics, summarizeMoney } from '../../shared/portal-projects';
import type { LeadRow, MetricRow } from '../../shared/portal-projects';
import publishedDeliveries from 'virtual:delivery-public';
import { workspace } from './cloud';
import { loadMetrics } from './metrics';

const money = (n: number) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const count = (n: number) => n.toLocaleString('pt-BR');
const day = (iso: string) =>
  new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('pt-BR');
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());

const otherDeliveries = publishedDeliveries.filter((d) => !realProjects.some((p) => p.slug === d.slug));

export default function Projects({
  go,
  entries,
}: {
  entries: Entry[];
  go: (page: string, doc?: string) => void;
}) {
  const publication = usePublication();
  const [metrics, setMetrics] = useState<{ rows: MetricRow[] | null; leads: LeadRow[] | null } | null>(null);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState('');
  const refresh = () => {
    setMetrics(null);
    loadMetrics().then(setMetrics);
  };
  useEffect(refresh, []);
  const now = today();
  const cards = realProjects.map((project) => ({
    project,
    numbers: summarizeMetrics(project, metrics?.rows || null, metrics?.leads || null, now),
    cash: summarizeMoney(
      workspace.get('budget', project.slug)?.payload,
      workspace.get('operation', project.slug)?.payload,
      now,
    ),
  }));
  const total = (pick: (card: (typeof cards)[number]) => number | null) =>
    cards.reduce((n, card) => n + (pick(card) || 0), 0);
  const loading = !metrics;
  async function copy(slug: string, url: string) {
    try {
      await navigator.clipboard.writeText(location.origin + url);
      setCopied(slug);
      setTimeout(() => setCopied(''), 2500);
    } catch {
      window.prompt('Copie o link:', location.origin + url);
    }
  }
  const visible = cards.filter(({ project }) =>
    norm(
      project.name +
        ' ' +
        project.client +
        ' ' +
        project.kind +
        ' ' +
        (entries.find((e) => e.type === 'contratos' && key(e) === project.slug)?.client || ''),
    ).includes(norm(query)),
  );
  const privateProjects = entries.filter(
    (e) =>
      e.type === 'contratos' &&
      !realProjects.some((p) => p.slug === key(e)) &&
      norm(e.name + ' ' + e.client).includes(norm(query)),
  );
  return (
    <>
      <div className="catalog-bar">
        <input
          type="search"
          placeholder="Buscar projeto ou cliente"
          aria-label="Buscar projeto ou cliente"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div>
          <span>
            {publication.visible ? publication.visible.length + ' na vitrine' : cards.length + ' projetos'}
          </span>
          <span>{metrics?.rows ? count(total((c) => c.numbers.visits)) + ' acessos' : 'Acessos —'}</span>
          <span>
            {metrics?.leads || metrics?.rows
              ? count(total((c) => c.numbers.clicks)) + ' cliques'
              : 'Cliques —'}
          </span>
          <button
            className="text-button"
            title="Atualizar números"
            aria-label="Atualizar números"
            onClick={refresh}
            disabled={loading}
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>
      <div className="catalog-grid">
        {visible.map(({ project, numbers, cash }) => {
          const deal = entries.find((e) => e.type === 'contratos' && key(e) === project.slug);
          return (
            <article className="catalog-item" key={project.slug}>
              <button
                className="catalog-photo"
                onClick={() => go('projetos', project.slug)}
                aria-label={'Abrir painel de ' + project.name}
              >
                <img loading="lazy" src={project.cover} alt="" />
                <span>{deal?.status || project.kind.split(' · ')[0]}</span>
              </button>
              <div className="catalog-content">
                <div className="catalog-title">
                  <h2>{project.name}</h2>
                  <button
                    className="text-button"
                    aria-label={'Copiar link de ' + project.name}
                    title="Copiar link"
                    onClick={() => copy(project.slug, project.url)}
                  >
                    {copied === project.slug ? (
                      <>
                        <Check size={15} /> Copiado
                      </>
                    ) : (
                      <Copy size={16} />
                    )}
                  </button>
                </div>
                <small>{[deal?.client || project.client, project.kind].filter(Boolean).join(' · ')}</small>
                <div className="catalog-metrics">
                  <div
                    title={
                      numbers.since
                        ? 'Desde ' +
                          day(numbers.since) +
                          ' · ' +
                          numbers.visitsToday +
                          ' hoje · ' +
                          numbers.visitsWeek +
                          ' em 7 dias'
                        : 'Acessos registrados'
                    }
                  >
                    <small>Acessos</small>
                    <b>{numbers.visits === null ? '—' : count(numbers.visits)}</b>
                  </div>
                  <div
                    title={
                      numbers.lastClick ? 'Último clique em ' + day(numbers.lastClick) : 'Cliques no WhatsApp'
                    }
                  >
                    <small>WhatsApp</small>
                    <b>{numbers.clicks === null ? '—' : count(numbers.clicks)}</b>
                  </div>
                  <div>
                    <small>Orçamento</small>
                    <button onClick={() => go('orcamentos', project.slug)}>
                      {cash.quoted === null ? 'Abrir' : money(cash.quoted)} ↗
                    </button>
                  </div>
                  <div>
                    <small>Repasses</small>
                    <button onClick={() => go('contratos', project.slug)}>
                      {cash.received === null ? 'Abrir' : money(cash.received)} ↗
                    </button>
                  </div>
                </div>
                <div className="catalog-foot">
                  <Publication state={publication} slug={project.slug} name={project.name} />
                  <button className="primary" onClick={() => go('projetos', project.slug)}>
                    Painel do projeto
                  </button>
                  <a href={project.url} target="_blank" rel="noreferrer">
                    Visitar <ArrowUpRight size={15} />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {privateProjects.map((e) => (
        <button className="secondary" key={e.id} onClick={() => go('projetos', key(e))}>
          {e.name} ↗
        </button>
      ))}
      {!privateProjects.length && !visible.length && (
        <p className="empty-state">Nenhum projeto encontrado.</p>
      )}
      {otherDeliveries.length > 0 && (
        <details className="panel showcase-deliveries">
          <summary>Outras entregas públicas ({otherDeliveries.length})</summary>
          {otherDeliveries.map((d) => (
            <a className="showcase-tool" key={d.slug} href={d.href} target="_blank" rel="noreferrer">
              <div>
                <strong>{d.name}</strong>
                <small>
                  {d.category} · {d.stage}
                </small>
              </div>
              <ArrowUpRight size={15} />
            </a>
          ))}
        </details>
      )}
    </>
  );
}
