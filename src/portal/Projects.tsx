import { Publication, usePublication } from './Publication';
import { norm, stages, summarize } from '../../shared/management';
import type { Entry } from '../../shared/management';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, Plus, RefreshCw } from 'lucide-react';
import { isListed, portfolio, projectPages, summarizeMetrics } from '../../shared/portal-projects';
import type { LeadRow, MetricRow } from '../../shared/portal-projects';
import publishedDeliveries from 'virtual:delivery-public';
import { workspace } from './cloud';
import { loadMetrics } from './metrics';
import { Cover } from './Cover';
import type { Operation } from '../../shared/lot-operation';
import './deal.css';

const money = (n: number) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const count = (n: number) => n.toLocaleString('pt-BR');
const day = (iso: string) =>
  new Date(iso.length === 10 ? iso + 'T12:00:00' : iso).toLocaleDateString('pt-BR');
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());

const otherDeliveries = publishedDeliveries.filter((d) => !projectPages.some((p) => p.slug === d.slug));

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
  const [status, setStatus] = useState('');
  const refresh = () => {
    setMetrics(null);
    loadMetrics().then(setMetrics);
  };
  useEffect(refresh, []);
  const now = today();
  const cards = portfolio(entries).map((item) => ({
    ...item,
    numbers: item.site && summarizeMetrics(item.site, metrics?.rows || null, metrics?.leads || null, now),
    money: summarize(
      item.id,
      item.name,
      entries,
      workspace.get('operation', item.id)?.payload as Operation | undefined,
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
  const visible = cards.filter(
    (card) =>
      (!status || card.money.status === status) &&
      norm([card.name, card.client, card.site?.kind].join(' ')).includes(norm(query)),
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
        <select aria-label="Filtrar situação" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todas as situações</option>
          {[...stages, 'Sem contrato'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <div>
          <span>
            {publication.visible ? publication.visible.length + ' na vitrine' : cards.length + ' projetos'}
          </span>
          <span>{metrics?.rows ? count(total((c) => c.numbers?.visits ?? null)) + ' acessos' : 'Acessos —'}</span>
          <span>
            {metrics?.leads || metrics?.rows
              ? count(total((c) => c.numbers?.clicks ?? null)) + ' cliques'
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
        {visible.map(({ id, name, client, deal, site, numbers, money: p }) => {
          const open = () => go(deal ? 'projetos' : 'cadastro', id);
          return (
            <article className="catalog-item" key={id}>
              <button
                className="catalog-photo"
                onClick={open}
                aria-label={(deal ? 'Abrir painel de ' : 'Cadastrar contrato de ') + name}
              >
                <Cover deal={deal} site={site} />
                <span>{p.status}</span>
              </button>
              <div className="catalog-content">
                <div className="catalog-title">
                  <h2>{name}</h2>
                  {site && (
                    <button
                      className="text-button"
                      aria-label={'Copiar link de ' + name}
                      title="Copiar link"
                      onClick={() => copy(site.slug, site.url)}
                    >
                      {copied === site.slug ? (
                        <>
                          <Check size={15} /> Copiado
                        </>
                      ) : (
                        <Copy size={16} />
                      )}
                    </button>
                  )}
                </div>
                <small>
                  {[client, site?.kind || (p.units ? p.units + ' unidades' : 'Sem página ainda')]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
                <div className="catalog-metrics">
                  <div>
                    <small>{p.closed ? 'Contratado' : 'Valor'}</small>
                    <b>
                      {p.amount ? money(p.amount) + (p.terms.high ? ' a ' + money(p.terms.high) : '') : 'A definir'}
                    </b>
                  </div>
                  <div>
                    <small>Recebido</small>
                    <b>{money(p.received)}</b>
                  </div>
                  <div
                    title={
                      numbers?.since
                        ? 'Desde ' +
                          day(numbers.since) +
                          ' · ' +
                          numbers.visitsToday +
                          ' hoje · ' +
                          numbers.visitsWeek +
                          ' em 7 dias'
                        : undefined
                    }
                  >
                    <small>Acessos</small>
                    <b>{numbers?.visits == null ? '—' : count(numbers.visits)}</b>
                  </div>
                  <div title={numbers?.lastClick ? 'Último clique em ' + day(numbers.lastClick) : undefined}>
                    <small>WhatsApp</small>
                    <b>{numbers?.clicks == null ? '—' : count(numbers.clicks)}</b>
                  </div>
                </div>
                <div className="catalog-foot">
                  <button className="primary" onClick={open}>
                    {deal ? 'Abrir projeto' : 'Cadastrar contrato'}
                  </button>
                  {site && isListed(site.slug) && (
                    <Publication state={publication} slug={site.slug} name={name} />
                  )}
                  {site && (
                    <a href={site.url} target="_blank" rel="noreferrer">
                      Visitar <ArrowUpRight size={15} />
                    </a>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {!visible.length && (
        <div className="empty-state">
          <p>Nenhum projeto com esse filtro.</p>
          <button className="primary" onClick={() => go('cadastro')}>
            <Plus size={16} /> Novo projeto
          </button>
        </div>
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
