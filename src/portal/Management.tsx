import ProjectAccess from './ProjectAccess';
import { Publication, usePublication } from './Publication';
import { lazy, Suspense, useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowUpRight,
  ChevronRight,
  Plus,
  Pencil,
  ChartNoAxesCombined,
  CircleCheck,
  CircleAlert,
  Building2,
  Wallet,
  ArrowRight,
  FileSignature,
  FileText,
} from 'lucide-react';
import { Dialog } from '../ui';
import { workspace } from './cloud';
import { isListed, portfolio, summarizeMetrics, summarizeMoney } from '../../shared/portal-projects';
import { finance, key, norm, stages, states, summarize, validateDeal } from '../../shared/management';
import type { Entry, Project } from '../../shared/management';
import type { Operation } from '../../shared/lot-operation';
import { loadMetrics } from './metrics';
import './management.css';
import { Cover } from './Cover';
import { quoteOf } from './use-quote';
import './deal.css';
const Materials = lazy(() => import('./Materials'));
const money = (x: number) =>
  x.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: Number.isInteger(x) ? 0 : 2,
  });
const range = (a: number, b?: number) =>
  !a && !b ? 'A definir' : money(a) + (b && b !== a ? ' – ' + money(b) : '');
const date = (d: string) => (d ? d.split('-').reverse().join('/') : 'Sem data');
function Stats({ items }: { items: [string, string, string?][] }) {
  return (
    <div className="mg-stats">
      {items.map(([title, value, note]) => (
        <div key={title}>
          <small>{title}</small>
          <strong>{value}</strong>
          {note && <small>{note}</small>}
        </div>
      ))}
    </div>
  );
}
function Health({ title, list }: { title: string; list: string[] }) {
  return (
    <div>
      <small>{title}</small>
      <b className={list.length ? 'mg-warn' : ''}>
        {list.length ? <CircleAlert size={15} /> : <CircleCheck size={15} />}
        {list.length ? 'Atenção' : 'Sem alertas'}
      </b>
      {list.map((x) => (
        <p key={x}>{x}</p>
      ))}
    </div>
  );
}
type Props = {
  page: string;
  doc: string;
  go: (page: string, doc?: string) => void;
  entries: Entry[];
  save: (rows: Entry[]) => Promise<boolean>;
  saving: boolean;
};
export default function Management({ page, doc, go, entries, save, saving }: Props) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const publication = usePublication();
  const [edit, setEdit] = useState<Entry>(),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState(''),
    [error, setError] = useState(''),
    [batch, setBatch] = useState<Entry[]>([]);
  const [view, setView] = useState('Resumo');
  const [counts, setCounts] = useState<Awaited<ReturnType<typeof loadMetrics>>>();
  const operations = workspace.list('operation');
  const items = portfolio(entries);
  const names = new Map(items.map((p) => [p.id, p.name]));
  for (const row of operations)
    if (!names.has(row.document_id)) names.set(row.document_id, (row.payload as Operation).name);
  const projects = [...names].map(([id, name]) =>
    summarize(
      id,
      name,
      entries,
      operations.find((r) => r.document_id === id)?.payload as Operation | undefined,
      today,
    ),
  );
  const f = finance(entries, projects, today),
    p = projects.find((x) => x.id === doc),
    site = items.find((x) => x.id === doc)?.site;
  useEffect(() => {
    if (site) void loadMetrics().then(setCounts);
  }, [site?.slug]);
  const stats = site && summarizeMetrics(site, counts?.rows || null, counts?.leads || null, today);
  const quote = summarizeMoney(doc && quoteOf(doc, entries)?.payload, null, today).quoted;
  const cash = page === 'financeiro',
    home = page === 'inicio';
  const closed = p?.closed;
  const track = !!(closed && p?.amount);
  const percent = track && p ? (100 * p.settled) / p.amount : 0;
  const balance = track && p ? Math.max(0, Math.round((p.amount - p.settled) * 100) / 100) : 0;
  const blank = (type: string, x?: Project): Entry => ({
    id: crypto.randomUUID(),
    project: x?.id,
    type,
    name: '',
    client: x?.deal?.client || '',
    status: 'Previsto',
    value: 0,
    date: today,
    direction: 'Entrada',
  });
  function open(e: Entry) {
    setError('');
    setEdit(e);
  }
  function panel(id: string) {
    go('projetos', id);
  }
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    if (!edit) return;
    const data = new FormData(ev.currentTarget);
    const get = (k: string) => String(data.get(k) || '').trim();
    const row = {
      ...edit,
      name: get('name'),
      client: get('client'),
      status: get('status'),
      value: Number(get('value')),
      date: get('date'),
      direction: get('direction') || 'Entrada',
      project: get('project') || undefined,
      note: get('note'),
    };
    try {
      if (!row.name || !row.client) throw Error('Preencha o nome e o contato.');
      if (row.project !== edit.project) delete row.installment;
      if (row.status === 'Realizado' && row.date > today)
        throw Error('Use Previsto para datas futuras.');
      if (await save([row, ...entries.filter((e) => e.id !== row.id)])) setEdit(undefined);
      else setError('Falha ao salvar. Confira a conexão e a versão do registro.');
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function importFile(file: File) {
    setError('');
    try {
      const rows: Entry[] = JSON.parse(await file.text());
      if (
        !Array.isArray(rows) ||
        !rows.length ||
        rows.length > 100 ||
        new Set(rows.map(key)).size !== rows.length ||
        new Set(rows.map((e) => e.id)).size !== rows.length
      )
        throw Error();
      rows.forEach(validateDeal);
      const fresh = rows.filter(
        (r) =>
          !entries.some(
            (e) =>
              e.id === r.id ||
              (e.type === 'contratos' && (key(e) === key(r) || norm(r.name) === norm(e.name))),
          ),
      );
      if (!fresh.length) throw Error('Contratos já cadastrados.');
      setBatch(fresh);
    } catch (e) {
      setError((e as Error).message || 'Arquivo de contratos inválido.');
    }
  }
  const match = (name: string, status: string) =>
    (!filter || filter === status) && norm(name).includes(norm(search));
  const rows = entries
    .filter(
      (e) => e.type === 'financeiro' && (!p || e.project === doc) && match(e.name + ' ' + e.client, e.status),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const ledger = (
    <div className="mg-list">
      {rows.map((e) => (
        <button key={e.id} onClick={() => open(e)}>
          <span>
            <b>{e.name}</b>
            <small>{[e.client, names.get(e.project || '')].filter(Boolean).join(' · ')}</small>
          </span>
          <span>
            {e.status}
            <small>{date(e.date)}</small>
          </span>
          <b>
            {e.direction === 'Saída' ? '− ' : ''}
            {money(e.value)}
          </b>
          <ChevronRight size={15} />
        </button>
      ))}
      {!rows.length && <p>Nenhum lançamento manual nesta seleção.</p>}
    </div>
  );
  const toolbar = (
    <div className="mg-bar">
      <input
        type="search"
        placeholder="Buscar por nome ou cliente"
        aria-label="Buscar"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <select aria-label="Filtrar situação" value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="">Todas as situações</option>
        {(cash ? ['Previsto', 'Realizado', 'Rascunho', 'Cancelado'] : [...stages, 'Sem contrato']).map(
          (s) => (
            <option key={s}>{s}</option>
          ),
        )}
      </select>
    </div>
  );
  const filtered = projects
    .filter((x) => match(x.name + ' ' + (x.deal?.client || ''), x.status))
    .sort(
      (a, b) =>
        Number(!!b.deal) - Number(!!a.deal) ||
        Number(b.status === 'Fechado') - Number(a.status === 'Fechado'),
    );
  const receipts = (list: Project[]) => (
    <div className="mg-list">
      {list.flatMap((x) =>
        x.receipts.map((r) => (
          <button key={x.id + r.id} onClick={() => go('contratos', x.id)}>
            <span>
              <b>{r.lot}</b>
              <small>{x.name}</small>
            </span>
            <span>
              {+r.received === +r.fee ? 'Quitado' : r.dueDate < today ? 'Vencido' : 'Em aberto'}
              <small>Vence em {date(r.dueDate)}</small>
            </span>
            <b>
              {money(+r.received)}
              <small>de {money(+r.fee)}</small>
            </b>
            <ChevronRight size={15} />
          </button>
        )),
      )}
      {!list.some((x) => x.receipts.length) && <p>Nenhum repasse registrado.</p>}
    </div>
  );
  return (
    <div className="mg">
      <div className="mg-head">
        <div>
          {!p && (
            <small>
              {new Date(today + 'T12:00:00').toLocaleDateString('pt-BR', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </small>
          )}
          <h1>{p?.name || (cash ? 'Financeiro' : home ? 'Visão geral' : 'Contratos')}</h1>
        </div>
        <div className="mg-bar">
          {p ? (
            <>
              {site && isListed(site.slug) && (
                <Publication state={publication} slug={site.slug} name={p.name} />
              )}
              {site && (
                <a className="secondary" href={site.url} target="_blank" rel="noreferrer">
                  Ver projeto <ArrowUpRight size={15} />
                </a>
              )}
              <button className="primary" onClick={() => go('cadastro', p.id)}>
                <Pencil size={14} />
                {p.deal ? 'Editar projeto e contrato' : 'Cadastrar contrato'}
              </button>
            </>
          ) : (
            <>
              {!home && !cash && (
                <label className="secondary">
                  Importar contratos
                  <input
                    hidden
                    type="file"
                    accept=".json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void importFile(file);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
              <button
                className="primary"
                onClick={() => (cash ? open(blank('financeiro')) : go('cadastro'))}
              >
                <Plus size={16} />
                {cash ? 'Novo lançamento' : 'Novo projeto'}
              </button>
            </>
          )}
        </div>
      </div>
      {error && !edit && <p role="alert">{error}</p>}
      {p ? (
        <>
          <section className="project-banner">
            {(site || p.deal?.cover) && <Cover deal={p.deal} site={site} />}
            <div className="project-copy">
              <div className="project-meta">
                <span>{p.status}</span>
                {p.deal?.client || site?.client}
                {p.units > 0 && (
                  <span>
                    {p.units} {p.units === 1 ? 'unidade' : 'unidades'}
                  </span>
                )}
              </div>
              <div className="project-value">
                <small>
                  {track
                    ? 'Saldo a receber'
                    : closed
                      ? p.deal?.fee
                        ? 'Valor por venda'
                        : 'Valor contratado'
                      : p.deal
                        ? 'Valor em negociação'
                        : 'Valor do projeto'}
                </small>
                <strong>
                  {track
                    ? money(balance)
                    : closed && p.deal?.fee
                      ? money(p.deal.fee)
                      : range(p.amount, p.terms.high)}
                </strong>
              </div>
              {track ? (
                <>
                  <div className="project-track">
                    <i style={{ width: Math.min(percent, 100) + '%' }} />
                  </div>
                  <div className="project-progress">
                    <span>
                      <b>{money(p.settled)}</b> de {money(p.amount)}
                    </span>
                    <span>{percent.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% recebido</span>
                  </div>
                </>
              ) : (
                <div className="project-progress">
                  {p.terms.perUnit && !closed
                    ? money(p.terms.perUnit) + ' por unidade'
                    : closed
                      ? 'Total contratado a confirmar'
                      : 'Aguardando fechamento'}
                </div>
              )}
            </div>
          </section>
          <nav className="project-tabs" aria-label="Seções do projeto">
            {['Resumo', 'Unidades', 'Financeiro', 'Materiais', 'Acessos'].map((label) => (
              <button key={label} aria-pressed={view === label} onClick={() => setView(label)}>
                {label}
              </button>
            ))}
          </nav>
          {view === 'Acessos' && <ProjectAccess key={p.id} slug={p.id} name={p.name} client={p.deal?.client || site?.client || ''} />}
          {view === 'Materiais' && (
            <Suspense fallback={<p>Carregando materiais…</p>}>
              <Materials entries={entries} go={go} project={doc} />
            </Suspense>
          )}
          <div className="project-section" hidden={view !== 'Resumo'}>
            <div className="project-panels">
              <section className="project-card">
                <h2>
                  <Building2 /> Operação
                </h2>
                <div className="project-checks">
                  <Health title="Contrato" list={p.risks} />
                  <Health title="Estoque e operação" list={p.issues} />
                </div>
                {p.deal?.date && (
                  <p>
                    {closed ? 'Prazo de entrega' : 'Próximo retorno'} · {date(p.deal.date)}
                  </p>
                )}
                {p.deal?.note && <p className="project-note">{p.deal.note}</p>}
                <button className="project-link" onClick={() => setView('Unidades')}>
                  Ver unidades <ArrowRight size={15} />
                </button>
              </section>
              <section className="project-card">
                <h2>
                  <ChartNoAxesCombined /> Desempenho
                </h2>
                {stats && (
                  <div className="project-checks">
                    <div>
                      <small>Acessos em 7 dias</small>
                      <strong>{stats.visits === null ? '—' : stats.visitsWeek}</strong>
                    </div>
                    <div>
                      <small>Cliques no WhatsApp</small>
                      <strong>{stats.clicks ?? '—'}</strong>
                    </div>
                  </div>
                )}
                <p>
                  {stats?.visits != null ? stats.visits.toLocaleString('pt-BR') + ' acessos no total · ' : ''}
                  {p.units && p.stock.size
                    ? p.sold + ' de ' + p.units + ' unidades vendidas'
                    : 'Vendas a confirmar'}
                </p>
                <button className="project-link" onClick={() => go('orcamentos', doc)}>
                  <FileText size={15} /> Orçamento {quote ? money(quote) : ''}
                  <ArrowUpRight size={15} />
                </button>
                <button className="project-link" onClick={() => go('propostas', doc)}>
                  <FileSignature size={15} /> Proposta <ArrowUpRight size={15} />
                </button>
              </section>
            </div>
            <div className="project-actions">
              <button onClick={() => setView('Financeiro')}>
                <Wallet size={18} /> Financeiro do projeto <ChevronRight size={16} />
              </button>
              <button onClick={() => go('contratos', doc)}>
                Etapas e repasses <ArrowUpRight size={16} />
              </button>
            </div>
          </div>
          <div className="project-section" hidden={view !== 'Resumo' || !p.deal}>
            <h2>Valor e pagamento</h2>
            <Stats
              items={[
                [
                  closed ? 'Valor contratado' : 'Valor proposto',
                  range(p.amount, p.terms.high),
                  p.units && p.terms.perUnit
                    ? p.units + ' × ' + money(p.terms.perUnit)
                    : undefined,
                ],
                [
                  'Entrada',
                  p.terms.entry ? money(p.terms.entry) : 'Sem entrada',
                  p.terms.entry && p.amount
                    ? p.terms.entryPct.toLocaleString('pt-BR') + '% do total'
                    : undefined,
                ],
                [
                  'Mensalidade',
                  p.terms.monthly ? money(p.terms.monthly) : 'Sem mensalidade',
                  p.terms.months
                    ? p.terms.months +
                      ' meses · ' +
                      (p.terms.included ? 'desconta do total' : 'cobrada à parte')
                    : undefined,
                ],
                [
                  'Saldo nas vendas',
                  p.amount ? money(p.terms.balance) : 'A definir',
                  p.terms.balancePerUnit ? money(p.terms.balancePerUnit) + ' por unidade' : undefined,
                ],
              ]}
            />
          </div>
          <div className="project-section" hidden={view !== 'Unidades'}>
            <h2>Estoque · {p.units || 'Total a confirmar'}</h2>
            <Stats
              items={[
                [states[0], String(p.available)],
                [states[1], String(p.reserved)],
                [states[2], String(p.sold)],
                ['A confirmar', p.units ? String(Math.max(0, p.units - p.stock.size)) : '—'],
              ]}
            />
            {p.deal ? (
              <Inventory
                project={p}
                saving={saving}
                update={(row) => save(entries.map((e) => (e.id === row.id ? row : e)))}
              />
            ) : (
              <p>Vincule o contrato para editar as unidades.</p>
            )}
          </div>
          <div className="project-section" hidden={view !== 'Financeiro'}>
            <Stats
              items={[
                [
                  closed ? 'Valor contratado' : 'Valor proposto',
                  range(p.amount, p.terms.high),
                  p.terms.perUnit ? money(p.terms.perUnit) + ' por unidade' : undefined,
                ],
                [
                  'Recebido',
                  money(p.received),
                  p.deal?.deposit ? 'Entrada de ' + money(p.deal.deposit) : undefined,
                ],
                ['Despesas', money(p.costs)],
                ['Resultado de caixa', money(p.received - p.costs)],
              ]}
            />
            {p.schedule.length > 0 && (
              <>
                <h2>Entrada e mensalidades</h2>
                <div className="schedule">
                  {p.schedule.map((x) => (
                    <div key={x.id}>
                      <b>{x.label}</b>
                      <span>{x.date ? 'Vence em ' + date(x.date) : 'Data a definir'}</span>
                      <span>
                        {money(x.value)}
                        {x.paid > 0 && x.open > 0 && <small>{money(x.paid)} recebidos</small>}
                      </span>
                      {!x.open ? (
                        <span>Recebida</span>
                      ) : closed ? (
                        <button
                          className="df-button"
                          onClick={() =>
                            open({
                              ...blank('financeiro', p),
                              name: x.label + ' · ' + p.name,
                              value: x.open,
                              status: 'Realizado',
                              installment: x.id,
                            })
                          }
                        >
                          Registrar recebimento
                        </button>
                      ) : (
                        <span>Cobrança após fechar</span>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className="mg-head">
              <h2>
                Repasses{' '}
                {p.receipts.length > 0 &&
                  '· ' + (p.receipts.length - p.open) + ' de ' + p.receipts.length + ' quitados'}
              </h2>
              <button className="secondary" onClick={() => go('contratos', doc)}>
                Gerenciar repasses
              </button>
            </div>
            <Stats
              items={[
                ['Total registrado', money(p.earned)],
                ['Repassado', money(p.earned - p.due)],
                ['Repasses pendentes', money(p.due), p.open + ' em aberto'],
                ['Vencido', money(p.overdue)],
              ]}
            />
            {receipts([p])}
            <div className="mg-head">
              <h2>Outras receitas e despesas</h2>
              <button className="secondary" onClick={() => open(blank('financeiro', p))}>
                Novo lançamento
              </button>
            </div>
            {ledger}
            <small>
              Custos informados nas etapas • {money(p.spent)}. Registre os pagamentos no financeiro para
              afetar o caixa.
            </small>
          </div>
        </>
      ) : cash ? (
        <>
          <Stats
            items={[
              ['Receitas realizadas', money(f.income), 'Inclui repasses recebidos'],
              ['Despesas pagas', money(f.expenses)],
              ['Saldo realizado', money(f.income - f.expenses)],
              ['Repasses em aberto', money(f.due), money(f.overdue) + ' vencidos'],
              ['Entradas e mensalidades', money(f.toCollect), 'A receber de contratos fechados'],
            ]}
          />
          <Stats
            items={[
              ['MRR', money(f.mrr), 'Mensalidades ativas'],
              ['ARR', money(f.arr), 'MRR × 12'],
              ['Projeção de saldo', money(f.forecast[5].balance), 'Fim do sexto mês'],
            ]}
          />
          <h2>Fluxo de caixa previsto</h2>
          <div className="mg-table">
            <table>
              <thead>
                <tr>
                  <th>Mês</th>
                  <th>Entradas</th>
                  <th>Saídas</th>
                  <th>Saldo acumulado</th>
                </tr>
              </thead>
              <tbody>
                {f.forecast.map((m) => (
                  <tr key={m.month}>
                    <td>{date(m.month)}</td>
                    <td>{money(m.incoming)}</td>
                    <td>{money(m.outgoing)}</td>
                    <td>{money(m.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small>
            Saldo atual mais entradas, mensalidades, repasses em aberto e lançamentos previstos. Valores
            vencidos entram no primeiro mês. O saldo das unidades entra quando a venda é registrada. Propostas
            e rascunhos ficam fora.
          </small>
          {f.booked.some((x) => x.deal?.deposit) && (
            <>
              <h2>Entradas de contratos</h2>
              <div className="mg-list">
                {f.booked
                  .filter((x) => x.deal?.deposit)
                  .map((x) => (
                    <button key={x.id} onClick={() => panel(x.id)}>
                      <span>
                        <b>{x.name}</b>
                      </span>
                      <span>Recebido</span>
                      <b>{money(x.deal!.deposit!)}</b>
                      <ChevronRight size={15} />
                    </button>
                  ))}
              </div>
            </>
          )}
          <h2>Lançamentos</h2>
          {toolbar}
          {ledger}
          <h2>Repasses por unidade</h2>
          {receipts(projects)}
        </>
      ) : (
        <>
          <Stats
            items={[
              [
                'Contratado',
                f.booked.length ? range(f.total) : money(0),
                f.booked.length +
                  (f.booked.length === 1 ? ' contrato' : ' contratos') +
                  (f.booked.some((x) => !x.amount) ? ' · total pendente' : ''),
              ],
              [
                'Em negociação',
                f.pipeline.length ? range(f.low, f.high) : money(0),
                f.pipeline.length + (f.pipeline.length === 1 ? ' oportunidade' : ' oportunidades'),
              ],
              ['Recebido', money(f.income), 'Inclui outras receitas'],
              [
                'Saldo dos contratos',
                money(f.remaining),
                money(f.toCollect) + ' em entradas e mensalidades · ' + money(f.due) + ' em repasses',
              ],
            ]}
          />
          {home ? (
            <div className="mg-head">
              <h2>Carteira de projetos</h2>
              <button className="secondary" onClick={() => go('financeiro')}>
                Saldo de caixa　{money(f.income - f.expenses)} <ArrowUpRight size={15} />
              </button>
            </div>
          ) : (
            toolbar
          )}
          <div className="mg-list">
            {filtered.map((x) => {
              const page = items.find((i) => i.id === x.id)?.site;
              const alerts = [...x.risks, ...x.issues];
              return (
                <button key={x.id} onClick={() => panel(x.id)}>
                  <span className="mg-name">
                    <span className="mg-cover">
                      <Cover deal={x.deal} site={page} />
                    </span>
                    <span>
                      <b>{x.name}</b>
                      <small>
                        {x.deal?.client ||
                          page?.client ||
                          x.op?.name ||
                          'Cliente a definir'}
                      </small>
                    </span>
                  </span>
                  <span>
                    <span className="portfolio-state" data-status={x.status}>
                      {x.status}
                    </span>
                    <small className={alerts.length ? 'mg-warn' : ''}>
                      {alerts[0] || 'Sem alertas'}
                      {alerts.length > 1 ? ' +' + (alerts.length - 1) : ''}
                    </small>
                  </span>
                  <b>
                    {!x.amount && x.deal?.fee
                      ? money(x.deal.fee) + ' por venda'
                      : range(x.amount, x.terms.high)}
                    <small>
                      {x.units && x.stock.size
                        ? x.sold + ' de ' + x.units + ' vendidas'
                        : 'Estoque a confirmar'}
                    </small>
                  </b>
                  <ChevronRight size={16} />
                </button>
              );
            })}
            {!filtered.length && <p>Nenhum resultado.</p>}
          </div>
          <div className="mg-bar">
            <button onClick={() => go(home ? 'contratos' : 'operacao')}>
              {home ? 'Gerenciar contratos' : 'Abrir acompanhamentos e repasses'} ↗
            </button>
            <button onClick={() => go('orcamentos')}>Orçamentos ↗</button>
            <button onClick={() => go('propostas')}>Propostas ↗</button>
          </div>
        </>
      )}

      {edit && (
        <Dialog
          title="Lançamento"
          onClose={() => {
            if (!saving) {
              setEdit(undefined);
              setError('');
            }
          }}
        >
          <form className="brief-form mg-form" onSubmit={submit}>
            <label>
              Projeto
              <select name="project" defaultValue={edit.project}>
                <option value="">Geral</option>
                {projects.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nome
              <input name="name" required maxLength={160} defaultValue={edit.name} />
            </label>
            <label>
              Cliente ou contato
              <input name="client" required maxLength={160} defaultValue={edit.client} />
            </label>
            <div className="form-columns">
              <label>
                Situação
                <select name="status" defaultValue={edit.status}>
                  {['Previsto', 'Realizado', 'Rascunho', 'Cancelado'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Data prevista ou efetiva
                <input type="date" name="date" defaultValue={edit.date} required />
              </label>
            </div>
            <div className="form-columns">
              <label>
                Valor (R$)
                <input
                  name="value"
                  type="number"
                  min={0.01}
                  step=".01"
                  required
                  defaultValue={edit.value || undefined}
                />
              </label>
              <label>
                Tipo
                <select name="direction" defaultValue={edit.direction}>
                  <option>Entrada</option>
                  <option>Saída</option>
                </select>
              </label>
            </div>
            <small>
              {edit.installment
                ? 'Este recebimento quita a parcela do contrato e já abate do saldo.'
                : 'Repasses, entradas e mensalidades do contrato já aparecem sozinhos. Evite lançar o mesmo valor aqui.'}
            </small>
            <label>
              Observações
              <textarea name="note" maxLength={1500} defaultValue={edit.note} />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="primary" disabled={saving}>
              Salvar
            </button>
          </form>
        </Dialog>
      )}
      {batch.length > 0 && (
        <Dialog title="Revisar novos contratos" onClose={() => setBatch([])}>
          {batch.map((e) => (
            <p key={e.id}>
              {e.name} · {e.status} · {range(e.value, e.high)}
              {e.deposit ? ' · Entrada recebida ' + money(e.deposit) : ''}{' '}
              {e.fee ? ' · ' + money(e.fee) + ' por venda' : ''}
            </p>
          ))}
          <p>Registros existentes foram preservados.</p>
          <button
            className="primary"
            disabled={saving}
            onClick={async () => {
              if (await save([...entries, ...batch])) setBatch([]);
            }}
          >
            Confirmar importação
          </button>
        </Dialog>
      )}
    </div>
  );
}
function Inventory({
  project: p,
  saving,
  update,
}: {
  project: Project;
  saving: boolean;
  update: (e: Entry) => Promise<boolean>;
}) {
  const [error, setError] = useState(''),
    [unit, setUnit] = useState('');
  const locked = new Set(p.receipts.map((r) => norm(r.lot)));
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget),
      inventory = new Map(Object.entries(p.deal?.inventory || {}));
    const ids = unit.split(',').map(norm).filter(Boolean);
    if (!ids.length || ids.some((id) => id.length > 80 || locked.has(id)))
      return setError('Confira os nomes. Uma unidade com repasse só pode ser alterada em Repasses.');
    for (const id of ids)
      if (data.get('state') === 'Limpar') inventory.delete(id);
      else inventory.set(id, String(data.get('state')));
    if (p.units && new Set([...inventory.keys(), ...locked]).size > p.units)
      return setError('Quantidade acima do total contratado.');
    if (await update({ ...p.deal!, inventory: Object.fromEntries(inventory) })) {
      setUnit('');
      setError('');
    } else setError('Não foi possível salvar o estoque.');
  }
  return (
    <details className="mg-stock" open>
      <summary>Consultar ou atualizar unidades</summary>
      <form className="mg-bar" onSubmit={submit}>
        <input
          placeholder="Ex. 101, 102, 103"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          required
          aria-label="Unidades separadas por vírgula"
        />
        <select name="state" aria-label="Situação da unidade">
          {[...states, 'Limpar'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button disabled={saving} className="primary">
          Atualizar estoque
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div className="mg-bar">
        {[...p.stock].map(([id, s]) => (
          <button key={id} disabled={locked.has(id)} onClick={() => setUnit(id)}>
            {id} · {s}
          </button>
        ))}
      </div>
    </details>
  );
}

