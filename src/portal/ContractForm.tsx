import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ImagePlus } from 'lucide-react';
import { draftTerms, dealTerms, termsDraft, termsErrors } from '../../shared/deal';
import type { TermsDraft } from '../../shared/deal';
import { isClosed, key, stages, validateDeal } from '../../shared/management';
import type { Entry } from '../../shared/management';
import { pageOf, portfolio, projectPages } from '../../shared/portal-projects';
import { setEditorDirty } from './cloud';
import { Cover, shrink } from './Cover';
import TermsFields, { Field, TermsSummary } from './TermsFields';

type Props = {
  doc: string;
  entries: Entry[];
  saving: boolean;
  save: (rows: Entry[]) => Promise<boolean>;
  go: (page: string, doc?: string) => void;
};
// Cadastro único: cada projeto é um contrato, com capa, página, valores e forma de pagamento.
export default function ContractForm({ doc, entries, saving, save, go }: Props) {
  const item = portfolio(entries).find((x) => x.id === doc);
  const deal = item?.deal;
  const [id] = useState(() => deal?.id || crypto.randomUUID());
  const [d, setD] = useState(() => ({
    name: item?.name || '',
    client: item?.client || '',
    status: deal?.status || 'Prospecção',
    date: deal?.date || '',
    page: (deal ? pageOf(deal) : item?.site)?.slug || '',
    note: deal?.note || '',
    received: !!deal?.deposit,
  }));
  const [terms, setTerms] = useState<TermsDraft>(() =>
    termsDraft(deal || { units: Number(item?.site?.units) || undefined }),
  );
  const [cover, setCover] = useState(deal?.cover || '');
  const [file, setFile] = useState<{ file: File; url: string } | null>(null);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('');
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    setEditorDirty('contract', dirty);
    const leave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', leave);
    return () => {
      setEditorDirty('contract', false);
      window.removeEventListener('beforeunload', leave);
    };
  }, [dirty]);
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file.url);
    },
    [file],
  );

  const closed = isClosed(d.status);
  const linked = entries.some(
    (e) =>
      e.type === 'financeiro' && e.project === doc && e.installment === 'entrada' && e.status !== 'Cancelado',
  );
  const all: Record<string, string> = { ...termsErrors(terms) };
  if (closed) delete all.high;
  if (!d.name.trim()) all.name = 'Dê um nome ao projeto, como Residencial Absoluto.';
  if (!d.client.trim()) all.client = 'Informe a construtora, a imobiliária ou a pessoa de contato.';
  const errors = Object.fromEntries(Object.entries(all).filter(([k]) => touched.has(k)));
  const touch = (name: string) => setTouched((s) => new Set(s).add(name));
  const clean = (names: string[]) =>
    setTouched((s) => new Set([...s].filter((n) => !names.includes(n))));
  function set(patch: Partial<typeof d>) {
    setD((x) => ({ ...x, ...patch }));
    setDirty(true);
    clean(Object.keys(patch));
  }
  function change(patch: Partial<TermsDraft>) {
    setTerms((x) => ({ ...x, ...patch }));
    setDirty(true);
    clean(Object.keys(patch));
  }
  const taken = new Set(
    entries.filter((e) => e.type === 'contratos' && e.id !== deal?.id).map((e) => pageOf(e)?.slug),
  );
  const site = projectPages.find((p) => p.slug === d.page);
  function choosePage(slug: string) {
    const p = projectPages.find((x) => x.slug === slug);
    set({
      page: slug,
      ...(p && !d.name ? { name: p.name } : {}),
      ...(p && !d.client ? { client: p.client } : {}),
    });
    if (p?.units && !terms.units) change({ units: p.units });
  }
  async function submit(ev: FormEvent) {
    ev.preventDefault();
    if (busy || saving) return;
    setMessage('');
    if (Object.keys(all).length) {
      setTouched(new Set(Object.keys(all)));
      [...form.current!.querySelectorAll<HTMLInputElement>('[name]')].find((el) => all[el.name])?.focus();
      return;
    }
    setBusy(true);
    try {
      const t = draftTerms(terms);
      // Um projeto novo usa o endereço da página como identificador: materiais e repasses já se encontram.
      const free = !entries.some((e) => e.type === 'contratos' && key(e) === d.page);
      const project = deal ? deal.project : d.page && free ? d.page : undefined;
      const row: Entry = {
        ...deal,
        ...t,
        value: t.value || 0,
        high: closed ? 0 : t.high,
        id,
        project,
        type: 'contratos',
        direction: 'Entrada',
        name: d.name.trim(),
        client: d.client.trim(),
        status: d.status,
        date: d.date,
        page: d.page,
        note: d.note.trim(),
        deposit: d.received && closed && !linked ? dealTerms(t).entry : 0,
        cover: cover || undefined,
      };
      validateDeal(row);
      const count = Object.keys(row.inventory || {}).length;
      if (row.units && count > row.units)
        throw Error(
          'Já há ' + count + ' unidades no estoque. Revise o estoque antes de reduzir o total.',
        );
      if (file) {
        const { sendFile } = await import('./material-data');
        row.cover = await sendFile(
          await shrink(file.file),
          { project: key(row), company: row.client, sector: 'Marketing', category: 'Imagens' },
          () => {},
        );
        setCover(row.cover);
        setFile(null);
      }
      const rows = deal ? entries.map((e) => (e.id === id ? row : e)) : [row, ...entries];
      if (!(await save(rows)))
        throw Error(
          'Não foi possível salvar. O que você preencheu continua aqui: confira a conexão e tente de novo.',
        );
      setEditorDirty('contract', false);
      setEditorDirty('records', false);
      go('projetos', key(row));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="df" ref={form} onSubmit={submit} noValidate>
      <div className="df-head">
        <h1>{deal ? 'Editar ' + deal.name : 'Novo projeto'}</h1>
        <p>Projeto e contrato são o mesmo cadastro. Os valores seguem para a visão geral e o financeiro.</p>
      </div>
      <div className="df-main">
        <section>
          <h2>Projeto</h2>
          <div className="df-row df-pair">
            <Field label="Nome do projeto" error={errors.name}>
              <input
                name="name"
                maxLength={160}
                value={d.name}
                onChange={(e) => set({ name: e.target.value })}
                onBlur={() => touch('name')}
              />
            </Field>
            <Field label="Cliente ou contato" error={errors.client}>
              <input
                name="client"
                maxLength={160}
                value={d.client}
                onChange={(e) => set({ client: e.target.value })}
                onBlur={() => touch('client')}
              />
            </Field>
            <Field label="Situação">
              <select name="status" value={d.status} onChange={(e) => set({ status: e.target.value })}>
                {stages.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label={closed ? 'Prazo de entrega' : 'Próximo retorno'}>
              <input
                type="date"
                name="date"
                value={d.date}
                onChange={(e) => set({ date: e.target.value })}
              />
            </Field>
          </div>
          <Field
            label="Página do projeto"
            hint="Liga os acessos, os cliques e o botão Visitar a este projeto."
          >
            <select name="page" value={d.page} onChange={(e) => choosePage(e.target.value)}>
              <option value="">Ainda sem página</option>
              {projectPages
                .filter((p) => !taken.has(p.slug))
                .map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name}
                  </option>
                ))}
            </select>
          </Field>
          <div className="df-cover">
            <div className="df-cover-view">
              {file ? <img src={file.url} alt="" /> : <Cover deal={{ cover }} site={site} />}
            </div>
            <div>
              <span className="df-label">Capa</span>
              <p className="df-hint">
                {file
                  ? file.file.name
                  : cover
                    ? 'Imagem enviada por você.'
                    : site
                      ? 'Usando a imagem da página do projeto.'
                      : 'Envie uma imagem em JPG, PNG ou WebP.'}
              </p>
              <div className="df-actions">
                <label className="df-button">
                  <ImagePlus size={18} />
                  {file || cover ? 'Trocar imagem' : 'Enviar imagem'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const next = e.target.files?.[0];
                      if (next) {
                        setFile({ file: next, url: URL.createObjectURL(next) });
                        setDirty(true);
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                {(file || cover) && (
                  <button
                    type="button"
                    className="df-button"
                    onClick={() => {
                      if (file) setFile(null);
                      else setCover('');
                      setDirty(true);
                    }}
                  >
                    {file ? 'Descartar imagem' : site ? 'Usar imagem da página' : 'Retirar capa'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
        <section>
          <h2>Valor e pagamento</h2>
          <TermsFields draft={terms} errors={errors} change={change} touch={touch} closed={closed} />
          {closed && Number(terms.entry) > 0 && linked && (
            <p className="df-hint">O recebimento da entrada já está lançado no financeiro.</p>
          )}
          {closed && Number(terms.entry) > 0 && !linked && (
            <label className="df-check">
              <input
                type="checkbox"
                checked={d.received}
                onChange={(e) => set({ received: e.target.checked })}
              />
              <span>
                A entrada já foi recebida
                <small>Soma ao caixa. Deixe desmarcado se esse valor já está no financeiro.</small>
              </span>
            </label>
          )}
        </section>
        <section>
          <Field label="Observações">
            <textarea
              name="note"
              rows={4}
              maxLength={1500}
              value={d.note}
              onChange={(e) => set({ note: e.target.value })}
            />
          </Field>
        </section>
      </div>
      <aside className="df-aside">
        <TermsSummary draft={terms} />
        {message && (
          <p className="df-error" role="alert">
            {message}
          </p>
        )}
        <button className="df-button df-primary" type="submit" aria-busy={busy || saving}>
          {busy || saving ? 'Salvando…' : deal ? 'Salvar alterações' : 'Cadastrar projeto'}
        </button>
        <button className="df-button" type="button" onClick={() => go('projetos', deal ? doc : undefined)}>
          Cancelar
        </button>
      </aside>
    </form>
  );
}
