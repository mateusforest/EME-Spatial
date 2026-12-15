import { useState } from 'react';
import type { FormEvent } from 'react';
import { FileText, Plus, Trash2 } from 'lucide-react';
import { Dialog } from '../ui';
import { dealTerms, draftTerms } from '../../shared/deal';
import { isClosed, key, validateDeal } from '../../shared/management';
import type { Entry } from '../../shared/management';
import { isQuote, quoteResult } from '../../shared/quote';
import type { Quote } from '../../shared/quote';
import { portfolio } from '../../shared/portal-projects';
import { setEditorDirty, workspace } from './cloud';
import { OldStudy, QuoteList } from './QuoteList';
import TermsFields, { brl, Field, TermsSummary } from './TermsFields';
import { fromProject, resolveQuote, startQuote, useQuote } from './use-quote';

type Props = {
  doc: string;
  entries: Entry[];
  save: (rows: Entry[]) => Promise<boolean>;
  go: (page: string, doc?: string) => void;
};
export default function Quotes({ doc, entries, save, go }: Props) {
  if (!doc) return <QuoteList kind="orcamentos" entries={entries} go={go} />;
  const { project, row } = resolveQuote(doc, entries);
  if (row && !isQuote(row.payload)) return <OldStudy id={row.document_id} entries={entries} go={go} page="orcamentos" />;
  return <QuoteForm id={row?.document_id || doc} project={project?.id || ''} entries={entries} save={save} go={go} />;
}
function QuoteForm({ id, project, entries, save, go }: { id: string; project: string } & Omit<Props, 'doc'>) {
  const projects = portfolio(entries);
  const state = useQuote(id, () => startQuote(projects.find((x) => x.id === project)));
  const { q, update, change, errors, touch, valid, store, run, busy, notice, setNotice, message } = state;
  const [confirming, setConfirming] = useState(false);
  const result = quoteResult(q);
  const linked = projects.find((p) => p.id === q.project);
  const deal = linked?.deal;
  function submit(e: FormEvent) {
    e.preventDefault();
    if (valid())
      void run('save', async () => {
        await store(q);
        setNotice('Orçamento salvo.');
      });
  }
  function apply() {
    void run('apply', async () => {
      const terms = draftTerms(q.terms);
      const closed = !!deal && isClosed(deal.status);
      const fresh = crypto.randomUUID();
      const row: Entry = deal
        ? {
            ...deal,
            ...terms,
            value: terms.value || 0,
            high: closed ? 0 : terms.high,
            start: terms.start || deal.start || '',
            budget: id,
          }
        : {
            ...terms,
            value: terms.value || 0,
            id: fresh,
            project: linked?.site?.slug,
            page: linked?.site?.slug || '',
            type: 'contratos',
            direction: 'Entrada',
            name: q.name.trim(),
            client: q.client.trim(),
            status: 'Proposta',
            date: '',
            budget: id,
          };
      validateDeal(row);
      const value: Quote = { ...q, project: key(row) };
      await store(value);
      if (!(await save(deal ? entries.map((e) => (e.id === deal.id ? row : e)) : [row, ...entries])))
        throw Error('O orçamento foi salvo, mas o contrato não. Confira a conexão e tente de novo.');
      setConfirming(false);
      setEditorDirty('quote', false);
      setEditorDirty('records', false);
      go('projetos', key(row));
    });
  }
  function proposal() {
    if (valid())
      void run('proposal', async () => {
        if (state.dirty || !workspace.get('budget', id)) await store(q);
        go('propostas', id);
      });
  }
  const before = deal && dealTerms(deal).total;
  return (
    <form className="df" ref={state.form} onSubmit={submit} noValidate>
      <div className="df-head">
        <h1>{q.name ? 'Orçamento ' + q.name : 'Novo orçamento'}</h1>
        <p>Quanto cobrar, quanto custa e quanto sobra. O mesmo cálculo vai para a proposta e para o contrato.</p>
      </div>
      <div className="df-main">
        <section>
          <h2>Projeto</h2>
          <Field label="Projeto do portal" hint="Opcional. Ao criar o contrato, um projeto novo é cadastrado.">
            <select
              name="project"
              value={q.project}
              onChange={(e) =>
                update(fromProject(projects.find((x) => x.id === e.target.value), q), ['name', 'client', 'units'])
              }
            >
              <option value="">Projeto novo</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="df-row df-pair">
            <Field label="Nome do projeto" error={errors.name}>
              <input name="name" maxLength={160} value={q.name} onChange={(e) => update({ name: e.target.value })} onBlur={() => touch('name')} />
            </Field>
            <Field label="Cliente" error={errors.client}>
              <input name="client" maxLength={160} value={q.client} onChange={(e) => update({ client: e.target.value })} onBlur={() => touch('client')} />
            </Field>
          </div>
        </section>
        <section>
          <h2>Preço</h2>
          <TermsFields draft={q.terms} errors={errors} change={change} touch={touch} />
        </section>
        <section>
          <div>
            <h2>Custos internos</h2>
            <p className="df-hint">Só você vê. Não aparecem na proposta.</p>
          </div>
          {q.costs.map((cost) => {
            const set = (patch: Partial<typeof cost>) =>
              update({ costs: q.costs.map((x) => (x.id === cost.id ? { ...x, ...patch } : x)) });
            return (
              <div className="df-cost" key={cost.id}>
                <Field label="Custo">
                  <input maxLength={160} value={cost.name} onChange={(e) => set({ name: e.target.value })} />
                </Field>
                <Field label="Valor (R$)">
                  <input type="number" min={0} step={0.01} inputMode="decimal" value={cost.amount} onChange={(e) => set({ amount: e.target.value })} />
                </Field>
                <Field label="Frequência">
                  <select value={cost.monthly ? 'm' : 'u'} onChange={(e) => set({ monthly: e.target.value === 'm' })}>
                    <option value="u">Uma vez</option>
                    <option value="m">Por mês</option>
                  </select>
                </Field>
                <button type="button" className="df-button df-icon" aria-label={'Remover ' + (cost.name || 'custo')} title="Remover custo" onClick={() => update({ costs: q.costs.filter((x) => x.id !== cost.id) })}>
                  <Trash2 size={18} />
                </button>
              </div>
            );
          })}
          <div>
            <button type="button" className="df-button" onClick={() => update({ costs: [...q.costs, { id: crypto.randomUUID(), name: '', amount: '', monthly: false }] })}>
              <Plus size={18} /> Adicionar custo
            </button>
          </div>
          <div className="df-row df-pair">
            <Field label="Meses de custo mensal">
              <input name="costMonths" type="number" min={0} max={120} value={q.costMonths} onChange={(e) => update({ costMonths: e.target.value })} />
            </Field>
            <Field label="Impostos sobre o total (%)" error={errors.tax}>
              <input name="tax" type="number" min={0} max={100} step={0.01} value={q.tax} onChange={(e) => update({ tax: e.target.value })} onBlur={() => touch('tax')} />
            </Field>
          </div>
        </section>
      </div>
      <aside className="df-aside">
        <TermsSummary draft={q.terms} />
        <dl className="df-result">
          <div>
            <dt>Custos</dt>
            <dd>{result.informed ? brl(result.production) : 'A informar'}</dd>
          </div>
          {result.tax > 0 && (
            <div>
              <dt>Impostos</dt>
              <dd>{brl(result.tax)}</dd>
            </div>
          )}
          <div>
            <dt>Sobra para você</dt>
            <dd>
              {result.informed && result.margin !== null
                ? brl(result.profit) + ' · ' + (result.margin * 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + '%'
                : 'A calcular'}
            </dd>
          </div>
        </dl>
        {message && (
          <p className="df-error" role="alert">
            {message}
          </p>
        )}
        {notice && (
          <p className="df-notice" role="status">
            {notice}
          </p>
        )}
        <button className="df-button df-primary" type="submit" aria-busy={busy === 'save'}>
          {busy === 'save' ? 'Salvando…' : 'Salvar orçamento'}
        </button>
        <button
          className="df-button"
          type="button"
          onClick={() => {
            if (valid()) deal ? setConfirming(true) : apply();
          }}
        >
          {deal ? 'Atualizar contrato' : 'Criar contrato'}
        </button>
        <button className="df-button" type="button" onClick={proposal}>
          <FileText size={18} /> Montar proposta
        </button>
        <button className="df-button" type="button" onClick={() => go('orcamentos')}>
          Voltar aos orçamentos
        </button>
      </aside>
      {confirming && deal && (
        <Dialog title={'Atualizar contrato de ' + deal.name + '?'} onClose={() => !busy && setConfirming(false)}>
          <div className="publication-confirm">
            <p>
              O valor passa de {before ? brl(before) : 'a definir'} para{' '}
              {result.terms.total ? brl(result.terms.total) : 'a definir'}. Unidades, entrada e mensalidade
              também seguem este orçamento.
            </p>
            <small>Situação do contrato, estoque e recebimentos não mudam.</small>
            {message && <p role="alert">{message}</p>}
            <div>
              <button type="button" className="df-button" onClick={() => setConfirming(false)}>
                Cancelar
              </button>
              <button type="button" className="df-button df-primary" aria-busy={busy === 'apply'} onClick={apply}>
                {busy === 'apply' ? 'Atualizando…' : 'Atualizar contrato'}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </form>
  );
}
