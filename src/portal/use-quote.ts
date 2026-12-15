import { useEffect, useRef, useState } from 'react';
import { termsDraft, termsErrors } from '../../shared/deal';
import type { TermsDraft } from '../../shared/deal';
import { key } from '../../shared/management';
import type { Entry } from '../../shared/management';
import { portfolio } from '../../shared/portal-projects';
import type { PortfolioItem } from '../../shared/portal-projects';
import { isQuote, itemsFor, newQuote, validateQuote } from '../../shared/quote';
import type { Quote } from '../../shared/quote';
import { setEditorDirty, workspace } from './cloud';
import { kits } from './proposal';

export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
// Encontra o orçamento de um projeto: o ligado ao contrato, o que aponta para ele ou o de mesmo identificador.
export function quoteOf(project: string, entries: Entry[]) {
  const deal = entries.find((e) => e.type === 'contratos' && key(e) === project);
  const rows = workspace.list('budget');
  return (
    rows.find((r) => r.document_id === deal?.budget) ||
    rows.find((r) => isQuote(r.payload) && r.payload.project === project) ||
    rows.find((r) => r.document_id === project)
  );
}
// O endereço aceita o identificador do orçamento ou o do projeto.
export function resolveQuote(doc: string, entries: Entry[]) {
  const project = portfolio(entries).find((p) => p.id === doc);
  return { project, row: workspace.get('budget', doc) || (project && quoteOf(doc, entries)) || null };
}
// O que muda ao escolher um projeto: nomes, marca, foto e textos de loteamento ou edifício.
export function fromProject(p: PortfolioItem | undefined, q: Quote): Partial<Quote> {
  if (!p) return { project: '' };
  const kit = kits[p.site?.slug || ''] || {};
  return {
    project: p.id,
    name: kit.name || p.name,
    client: kit.client || p.client || q.client,
    items: itemsFor(q.items, /loteamento/i.test(p.site?.kind || '')),
    sheet: { ...q.sheet, short: kit.short || '', logo: kit.logo || '', logoLight: false, cover: kit.cover || '' },
    ...(!q.terms.fee && !q.terms.value
      ? { terms: termsDraft(p.deal || { units: Number(p.site?.units) || undefined }) }
      : {}),
  };
}
export function startQuote(p?: PortfolioItem) {
  const base = newQuote({ date: today() });
  return { ...base, ...fromProject(p, base) };
}
// Estado comum das telas Orçamento e Proposta, que editam o mesmo registro.
export function useQuote(id: string, create: () => Quote) {
  const [q, setQ] = useState<Quote>(() => {
    const row = workspace.get('budget', id);
    return row ? validateQuote(row.payload) : create();
  });
  const version = useRef(workspace.get('budget', id)?.version || 0);
  const [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(''),
    [notice, setNotice] = useState(''),
    [message, setMessage] = useState('');
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    setEditorDirty('quote', dirty);
    const leave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', leave);
    return () => {
      setEditorDirty('quote', false);
      window.removeEventListener('beforeunload', leave);
    };
  }, [dirty]);
  const all: Record<string, string> = { ...termsErrors(q.terms) };
  if (!q.name.trim()) all.name = 'Dê um nome ao projeto, como Primum.';
  if (!q.client.trim()) all.client = 'Informe para quem é a proposta.';
  if (Number(q.tax) < 0 || Number(q.tax) > 100) all.tax = 'Informe um percentual de 0 a 100.';
  const errors = Object.fromEntries(Object.entries(all).filter(([k]) => touched.has(k)));
  const touch = (name: string) => setTouched((s) => new Set(s).add(name));
  function update(patch: Partial<Quote>, fields = Object.keys(patch)) {
    setQ((x) => ({ ...x, ...patch }));
    setDirty(true);
    setNotice('');
    setTouched((s) => new Set([...s].filter((n) => !fields.includes(n))));
  }
  const change = (patch: Partial<TermsDraft>) => update({ terms: { ...q.terms, ...patch } }, Object.keys(patch));
  function valid() {
    setMessage('');
    if (!Object.keys(all).length) return true;
    setTouched(new Set(Object.keys(all)));
    [...form.current!.querySelectorAll<HTMLInputElement>('[name]')].find((el) => all[el.name])?.focus();
    return false;
  }
  async function store(value: Quote) {
    const row = await workspace.save('budget', id, validateQuote(value), version.current);
    version.current = row.version;
    setQ(value);
    setDirty(false);
    setEditorDirty('quote', false);
  }
  async function run(label: string, work: () => Promise<void>) {
    if (busy) return;
    setBusy(label);
    try {
      await work();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy('');
    }
  }
  return { q, update, change, errors, touch, valid, store, run, form, dirty, setDirty, busy, notice, setNotice, message, setMessage };
}
