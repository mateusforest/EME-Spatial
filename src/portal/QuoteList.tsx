import { lazy, Suspense, useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { calculateBudget, validateBudget } from '../../shared/commercial-budget';
import { norm } from '../../shared/management';
import type { Entry } from '../../shared/management';
import { isQuote, quoteFromStudy, quoteResult, validateQuote } from '../../shared/quote';
import { portfolio } from '../../shared/portal-projects';
import { workspace } from './cloud';
import { brl } from './TermsFields';
import './management.css';

const Study = lazy(() => import('./CommercialBudget'));
type Kind = 'orcamentos' | 'propostas';
type Props = { entries: Entry[]; go: (page: string, doc?: string) => void };
export function QuoteList({ kind, entries, go }: Props & { kind: Kind }) {
  const word = kind === 'propostas' ? 'proposta' : 'orçamento';
  const [query, setQuery] = useState('');
  const projects = portfolio(entries);
  const rows = workspace.list('budget').map((r) => {
    const quote = isQuote(r.payload) ? r.payload : null;
    let total = 0;
    try {
      total = quote ? quoteResult(quote).terms.total : calculateBudget(validateBudget(r.payload)).maxRevenue;
    } catch {
      /* estudo incompleto: aparece sem valor */
    }
    const project = projects.find((p) => p.deal?.budget === r.document_id || p.id === (quote?.project || r.document_id));
    return {
      id: r.document_id,
      old: !quote,
      name: (r.payload as { name: string }).name || 'Sem nome',
      client: quote?.client || project?.client || '',
      total,
      project,
      date: new Date(r.updated_at).toLocaleDateString('pt-BR'),
    };
  });
  const shown = rows.filter((r) => norm(r.name + ' ' + r.client).includes(norm(query)));
  return (
    <div className="df-list mg">
      <div className="mg-head">
        <h1>{kind === 'propostas' ? 'Propostas' : 'Orçamentos'}</h1>
        <button className="df-button df-primary" onClick={() => go(kind, crypto.randomUUID())}>
          <Plus size={18} /> {kind === 'propostas' ? 'Nova proposta' : 'Novo orçamento'}
        </button>
      </div>
      {rows.length > 0 && (
        <div className="mg-bar">
          <input
            type="search"
            aria-label={'Buscar ' + word + ' ou cliente'}
            placeholder={'Buscar ' + word + ' ou cliente'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}
      <div className="mg-list">
        {shown.map((r) => (
          <button key={r.id} onClick={() => go(kind, r.id)}>
            <span>
              <b>{r.name}</b>
              <small>{r.client || 'Cliente a definir'}</small>
            </span>
            <span>
              {r.old ? 'Estudo no formato antigo' : r.project?.deal ? 'Contrato: ' + r.project.deal.status : 'Sem contrato'}
              <small>Salvo em {r.date}</small>
            </span>
            <b>{r.total ? brl(r.total) : 'A definir'}</b>
            <ChevronRight size={16} />
          </button>
        ))}
        {!shown.length && (
          <p>
            {rows.length
              ? 'Nada com esse nome. Limpe a busca para ver a lista toda.'
              : kind === 'propostas'
                ? 'Nenhuma proposta salva. Crie a primeira: escolha o projeto e o modelo já vem preenchido.'
                : 'Nenhum orçamento salvo. Crie o primeiro: ele calcula preço e sobra, e vira proposta e contrato.'}
          </p>
        )}
      </div>
    </div>
  );
}
export function OldStudy({ id, entries, go, page }: Props & { id: string; page: Kind }) {
  const [notice, setNotice] = useState('');
  async function convert() {
    try {
      const project = portfolio(entries).find((p) => p.deal?.budget === id || p.id === id);
      const quote = quoteFromStudy(
        validateBudget(workspace.get('budget', id)!.payload),
        project?.id,
        project?.client,
      );
      const next = crypto.randomUUID();
      await workspace.save('budget', next, validateQuote(quote), 0);
      go(page, next);
    } catch (e) {
      setNotice((e as Error).message);
    }
  }
  return (
    <div className="df-list">
      <div className="mg-head">
        <h1>Estudo no formato antigo</h1>
        <button className="df-button df-primary" onClick={() => void convert()}>
          {page === 'propostas' ? 'Criar proposta a partir deste' : 'Criar orçamento simples a partir deste'}
        </button>
      </div>
      <p className="df-notice">O estudo original continua guardado, sem alterações.</p>
      {notice && (
        <p className="df-error" role="alert">
          {notice}
        </p>
      )}
      <Suspense fallback={<p>Carregando estudo…</p>}>
        <Study />
      </Suspense>
    </div>
  );
}
