import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import { ArrowUpRight, ChevronRight, Plus } from 'lucide-react';
import { Dialog } from '../ui';
import { workspace } from './cloud';
import { realProjects, summarizeMetrics, summarizeMoney } from '../../shared/portal-projects';
import { finance, key, norm, stages, states, summarize, validateDeal, round } from '../../shared/management';
import type { Entry, Project } from '../../shared/management';
import type { Operation } from '../../shared/lot-operation';
import { loadMetrics } from './metrics';
import './management.css';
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
      <b className={list.length ? 'mg-warn' : ''}>{list.length ? 'Atenção' : 'Sem alertas'}</b>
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
  const [edit, setEdit] = useState<Entry>(),
    [search, setSearch] = useState(''),
    [filter, setFilter] = useState(''),
    [error, setError] = useState(''),
    [batch, setBatch] = useState<Entry[]>([]);
  const [counts, setCounts] = useState<Awaited<ReturnType<typeof loadMetrics>>>();
  const operations = workspace.list('operation');
  const names = new Map(realProjects.map((p) => [p.slug, p.name]));
  for (const row of operations)
    if (!names.has(row.document_id)) names.set(row.document_id, (row.payload as Operation).name);
  for (const e of entries) if (e.type === 'contratos') names.set(key(e), e.name);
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
    site = realProjects.find((x) => x.slug === doc);
  useEffect(() => {
    if (site) void loadMetrics().then(setCounts);
  }, [site]);
  const stats = site && summarizeMetrics(site, counts?.rows || null, counts?.leads || null, today);
  const quote = summarizeMoney(workspace.get('budget', doc)?.payload, null, today).quoted;
  const cash = page === 'financeiro',
    home = page === 'inicio';
  const blank = (type: string, x?: Project): Entry => ({
    id: crypto.randomUUID(),
    project: x?.id,
    type,
    name: type === 'contratos' ? x?.name || '' : '',
    client: x?.deal?.client || realProjects.find((r) => r.slug === x?.id)?.client || '',
    status: type === 'contratos' ? 'Prospecção' : 'Previsto',
    value: type === 'contratos' ? x?.amount || 0 : 0,
    date: type === 'contratos' ? '' : today,
    direction: 'Entrada',
    units: x?.units,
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
      if (row.type === 'contratos') {
        Object.assign(row, {
          units: Number(get('units')),
          fee: Number(get('fee')),
          monthly: Number(get('monthly')),
          deposit: Number(get('deposit')),
          high: Number(get('high')),
        });
        validateDeal(row);
        if (entries.some((e) => e.id !== row.id && e.type === 'contratos' && key(e) === key(row)))
          throw Error('Já há um contrato vinculado. Abra o projeto para editá-lo.');
        if (row.units && Object.keys(row.inventory || {}).length > row.units)
          throw Error('Revise o estoque antes de reduzir o total.');
      } else if (row.status === 'Realizado' && row.date > today)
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
  const linked =
    edit &&
    entries.some(
      (e) =>
        e.id === edit.id &&
        (e.project ||
          e.inventory ||
          workspace.get('operation', e.id) ||
          entries.some((i) => i.project === e.id)),
    );
  const deal = edit?.type === 'contratos';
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
          <small>EME SPATIAL　 /　 {date(today)}</small>
          <h1>{p?.name || (cash ? 'Financeiro' : home ? 'Visão geral' : 'Contratos')}</h1>
        </div>
        <div className="mg-bar">
          {p ? (
            <>
              <button className="secondary" onClick={() => go('projetos')}>
                Todos os projetos
              </button>
              <button className="primary" onClick={() => open(p.deal || blank('contratos', p))}>
                {p.deal ? 'Editar contrato' : 'Criar contrato'}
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
              <button className="primary" onClick={() => open(blank(cash ? 'financeiro' : 'contratos'))}>
                <Plus size={16} />
                {cash ? 'Novo lançamento' : 'Novo contrato'}
              </button>
            </>
          )}
        </div>
      </div>
      {error && !edit && <p role="alert">{error}</p>}
      {p ? (
        <>
          <div className="mg-bar">
            <b>{p.status}</b>
            {p.deal?.client} {p.deal?.date && ' · Prazo ' + date(p.deal.date)}
            {site && (
              <a href={site.url} target="_blank" rel="noreferrer">
                Ver projeto ↗
              </a>
            )}
            <button onClick={() => go('orcamentos', doc)}>Orçamento {quote ? money(quote) : '↗'}</button>
            <button onClick={() => go('contratos', doc)}>Etapas e repasses ↗</button>
          </div>
          {p.deal?.note && <p>{p.deal.note}</p>}
          <Stats
            items={[
              [
                ['Proposta', 'Prospecção'].includes(p.status) ? 'Valor proposto' : 'Valor global',
                range(p.amount, p.deal?.high),
                p.deal?.fee ? money(p.deal.fee) + ' por unidade' : undefined,
              ],
              [
                'Recebido',
                money(p.received),
                p.deal?.deposit ? 'Entrada de ' + money(p.deal.deposit) : undefined,
              ],
              [
                'Saldo global',
                p.amount && !p.deal?.high && !p.deal?.monthly
                  ? money(round(Math.max(0, p.amount - p.received)))
                  : '—',
                'Inclui valores ainda não exigíveis',
              ],
              ['Resultado de caixa', money(p.received - p.costs), money(p.costs) + ' em despesas'],
            ]}
          />
          <div className="mg-health">
            <Health title="Saúde do contrato" list={p.risks} />
            <Health title="Saúde da operação" list={p.issues} />
            <div>
              <small>Desempenho comercial</small>
              <b>
                {p.units && p.stock.size
                  ? Math.round((100 * p.sold) / p.units) + '% vendido'
                  : 'Sem base de estoque'}
              </b>
              {stats && (
                <p>
                  {stats.visits ?? '—'} acessos · {stats.visits === null ? '—' : stats.visitsWeek} nos últimos
                  7 dias · {stats.clicks ?? '—'} cliques no WhatsApp
                </p>
              )}
            </div>
          </div>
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
          <div className="mg-head">
            <h2>
              Repasses · {p.receipts.length - p.open} de {p.receipts.length} quitados
            </h2>
            <button className="secondary" onClick={() => go('contratos', doc)}>
              Gerenciar repasses
            </button>
          </div>
          <Stats
            items={[
              ['Total registrado', money(p.earned)],
              ['Repassado', money(p.earned - p.due)],
              ['Falta receber', money(p.due), p.open + ' em aberto'],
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
            Custos informados nas etapas • {money(p.spent)}. Registre os pagamentos no financeiro para afetar
            o caixa.
          </small>
        </>
      ) : cash ? (
        <>
          <Stats
            items={[
              ['Receitas realizadas', money(f.income), 'Inclui repasses recebidos'],
              ['Despesas pagas', money(f.expenses)],
              ['Saldo realizado', money(f.income - f.expenses)],
              ['Repasses em aberto', money(f.due), money(f.overdue) + ' vencidos'],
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
            Saldo atual mais lançamentos previstos e repasses em aberto. Vencidos entram no primeiro mês.
            Mensalidades só entram no fluxo quando lançadas. Propostas e rascunhos ficam fora.
          </small>
          {f.booked.some((x) => x.deal?.deposit) && (
            <>
              <h2>Entradas de contratos</h2>
              <div className="mg-list">
                {f.booked
                  .filter((x) => x.deal?.deposit)
                  .map((x) => (
                    <button key={x.id} onClick={() => panel(x.id)}>
                      <b>{x.name}</b>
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
                  ' contrato(s)' +
                  (f.booked.some((x) => !x.amount) ? ' · total pendente' : ''),
              ],
              [
                'Em negociação',
                f.pipeline.length ? range(f.low, f.high) : money(0),
                f.pipeline.length + ' oportunidades',
              ],
              ['Recebido', money(f.income), 'Inclui outras receitas'],
              [
                'Saldo dos contratos',
                money(f.remaining),
                money(f.due) + ' em repasses · ' + money(f.overdue) + ' vencidos',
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
              const cover = realProjects.find((s) => s.slug === x.id)?.cover;
              const alerts = [...x.risks, ...x.issues];
              return (
                <button key={x.id} onClick={() => panel(x.id)}>
                  <span className="mg-name">
                    {cover && <img src={cover} alt="" />}
                    <span>
                      <b>{x.name}</b>
                      <small>{x.deal?.client || x.op?.name || 'Projeto publicado'}</small>
                    </span>
                  </span>
                  <span>
                    {x.status}
                    <small className={alerts.length ? 'mg-warn' : ''}>
                      {alerts[0] || 'Sem alertas'}
                      {alerts.length > 1 ? ' +' + (alerts.length - 1) : ''}
                    </small>
                  </span>
                  <b>
                    {!x.amount && x.deal?.fee
                      ? money(x.deal.fee) + ' por venda'
                      : range(x.amount, x.deal?.high)}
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
          </div>
        </>
      )}

      {edit && (
        <Dialog
          title={deal ? 'Contrato' : 'Lançamento'}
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
              {deal && linked ? (
                <input name="project" readOnly value={key(edit)} />
              ) : (
                <select name="project" defaultValue={edit.project}>
                  <option value="">{deal ? 'Projeto independente' : 'Geral'}</option>
                  {projects
                    .filter((x) => !deal || !x.deal)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
              )}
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
                  {(deal ? stages : ['Previsto', 'Realizado', 'Rascunho', 'Cancelado']).map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                {deal ? 'Prazo' : 'Data prevista ou efetiva'}
                <input type="date" name="date" defaultValue={edit.date} required={!deal} />
              </label>
            </div>
            <div className="form-columns">
              <label>
                {deal ? 'Valor global (R$)' : 'Valor (R$)'}
                <input
                  name="value"
                  type="number"
                  min={deal ? 0 : 0.01}
                  step=".01"
                  required
                  defaultValue={deal ? edit.value : edit.value || undefined}
                  placeholder={deal ? '0 se indefinido' : ''}
                />
              </label>
              {deal ? (
                <label>
                  Teto da proposta (R$)
                  <input type="number" name="high" min="0" step=".01" defaultValue={edit.high || ''} />
                </label>
              ) : (
                <label>
                  Tipo
                  <select name="direction" defaultValue={edit.direction}>
                    <option>Entrada</option>
                    <option>Saída</option>
                  </select>
                </label>
              )}
            </div>
            {deal ? (
              <>
                <div className="form-columns">
                  <label>
                    Unidades
                    <input name="units" type="number" min="0" max="10000" defaultValue={edit.units || ''} />
                  </label>
                  <label>
                    Por venda (R$)
                    <input name="fee" type="number" min="0" step=".01" defaultValue={edit.fee || ''} />
                  </label>
                </div>
                <label>
                  Entrada já recebida (R$)
                  <input type="number" name="deposit" min="0" step=".01" defaultValue={edit.deposit || ''} />
                </label>
                <small>
                  A entrada soma ao caixa. Se já foi lançada no financeiro ou nos repasses, deixe este campo
                  vazio.
                </small>
                <label>
                  Mensalidade recorrente (R$)
                  <input type="number" name="monthly" min="0" step=".01" defaultValue={edit.monthly || ''} />
                </label>
                <small>
                  Informe o valor global separadamente. Somente mensalidades de contratos fechados contam para
                  o MRR. Para valor global desconhecido, informe 0.
                </small>
              </>
            ) : (
              <small>Repasses já entram automaticamente. Evite lançar o mesmo recebimento aqui.</small>
            )}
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
    <details className="mg-stock">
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
