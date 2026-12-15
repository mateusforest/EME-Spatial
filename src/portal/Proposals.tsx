import { useDeferredValue, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowUp, FileDown, ImagePlus, Plus, Trash2 } from 'lucide-react';
import type { Entry } from '../../shared/management';
import { portfolio } from '../../shared/portal-projects';
import { defaultSheet, isQuote, newQuote, paymentText } from '../../shared/quote';
import type { Quote, Sheet } from '../../shared/quote';
import { setEditorDirty, workspace } from './cloud';
import { coverUrl, shrink } from './Cover';
import { proposalBody, proposalPage } from './proposal';
import { icons } from './proposal-icons';
import { OldStudy, QuoteList } from './QuoteList';
import TermsFields, { Choice, Field } from './TermsFields';
import { fromProject, resolveQuote, startQuote, useQuote } from './use-quote';
import './proposals.css';

type Props = { doc: string; entries: Entry[]; go: (page: string, doc?: string) => void };
type Slot = 'logo' | 'cover';
export default function Proposals({ doc, entries, go }: Props) {
  if (!doc) return <QuoteList kind="propostas" entries={entries} go={go} />;
  const { project, row } = resolveQuote(doc, entries);
  if (row && !isQuote(row.payload)) return <OldStudy id={row.document_id} entries={entries} go={go} page="propostas" />;
  return <ProposalForm id={row?.document_id || doc} project={project?.id || ''} entries={entries} go={go} />;
}
function ProposalForm({ id, project, entries, go }: { id: string; project: string } & Omit<Props, 'doc'>) {
  const projects = portfolio(entries);
  const s = useQuote(id, () => startQuote(projects.find((p) => p.id === project)));
  const { q, update, errors, touch } = s;
  const linked = projects.find((p) => p.id === q.project);
  const [files, setFiles] = useState<Partial<Record<Slot, { file: File; url: string }>>>({});
  const [urls, setUrls] = useState<Record<Slot, string>>({ logo: '', cover: '' });
  const [view, setView] = useState<'edit' | 'view'>('edit');
  const current = useRef(files);
  current.current = files;
  useEffect(() => () => Object.values(current.current).forEach((f) => URL.revokeObjectURL(f.url)), []);
  useEffect(() => {
    let active = true;
    const find = async (ref: string) => (ref.startsWith('/') ? ref : ref ? coverUrl({ cover: ref }) : '');
    const photo = q.sheet.cover ? find(q.sheet.cover) : linked ? coverUrl(linked.deal, linked.site) : Promise.resolve('');
    void Promise.all([find(q.sheet.logo), photo]).then(([logo, cover]) => active && setUrls({ logo, cover }));
    return () => {
      active = false;
    };
  }, [q.sheet.logo, q.sheet.cover, linked?.id]);
  const full = (url: string) => url && new URL(url, location.origin).href;
  const body = proposalBody(q, full(files.logo?.url || urls.logo), full(files.cover?.url || urls.cover));
  const sheet = (patch: Partial<Sheet>) => update({ sheet: { ...q.sheet, ...patch } });

  function pick(slot: Slot, file?: File) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return s.setMessage('Use uma imagem em PNG, JPG ou WebP.');
    s.setMessage('');
    const old = files[slot];
    if (old) URL.revokeObjectURL(old.url);
    setFiles((x) => ({ ...x, [slot]: { file, url: URL.createObjectURL(file) } }));
    s.setDirty(true);
  }
  function drop(slot: Slot) {
    const old = files[slot];
    if (!old) return sheet({ [slot]: '' });
    URL.revokeObjectURL(old.url);
    setFiles((x) => ({ ...x, [slot]: undefined }));
  }
  // Envia as imagens escolhidas e grava; devolve o que ficou salvo.
  async function persist() {
    const next = { ...q.sheet };
    if (files.logo || files.cover) {
      const { sendFile } = await import('./material-data');
      for (const slot of ['logo', 'cover'] as const) {
        const file = files[slot]?.file;
        if (!file) continue;
        next[slot] = await sendFile(
          slot === 'cover' ? await shrink(file) : file,
          {
            project: linked?.id || '',
            company: q.client.trim(),
            sector: 'Marketing',
            category: slot === 'cover' ? 'Imagens' : 'Logos',
          },
          () => {},
        );
      }
    }
    const value = { ...q, sheet: next };
    await s.store(value);
    setFiles({});
    return value;
  }
  function check() {
    setView('edit');
    return s.valid();
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (check())
      void s.run('save', async () => {
        await persist();
        s.setNotice('Proposta salva.');
      });
  }
  function pdf() {
    if (!s.valid()) return setView('edit');
    const url = URL.createObjectURL(new Blob([proposalPage(q, body, location.origin, true)], { type: 'text/html' }));
    if (!window.open(url, '_blank')) s.setMessage('O navegador bloqueou a nova aba. Libere pop-ups para gerar o PDF.');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function leave(work: (value: Quote) => Promise<void> | void) {
    if (check())
      void s.run('leave', async () => work(s.dirty || !workspace.get('budget', id) ? await persist() : q));
  }
  const copy = () =>
    leave(async (value) => {
      const fresh = crypto.randomUUID();
      const next = { ...value, project: '', name: value.name.slice(0, 150) + ' · cópia' };
      // Sem projeto ligado, a foto herdada da capa precisa ficar gravada na cópia.
      const cover = value.sheet.cover || linked?.deal?.cover || linked?.site?.cover || '';
      await workspace.save('budget', fresh, { ...next, sheet: { ...value.sheet, cover } }, 0);
      setEditorDirty('quote', false);
      go('propostas', fresh);
    });
  const items = (key: string, patch: Partial<Quote['items'][number]>) =>
    update({ items: q.items.map((x) => (x.id === key ? { ...x, ...patch } : x)) });
  const conditions = (key: string, patch: Partial<Quote['conditions'][number]>) =>
    update({ conditions: q.conditions.map((x) => (x.id === key ? { ...x, ...patch } : x)) });
  const line = (k: keyof Sheet, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <input maxLength={160} value={String(q.sheet[k])} onChange={(e) => sheet({ [k]: e.target.value })} />
    </Field>
  );
  const image = (slot: Slot, label: string, empty: string) => {
    const own = files[slot] || q.sheet[slot];
    const src = files[slot]?.url || urls[slot];
    return (
      <div className="pp-image">
        <div
          className={'pp-thumb ' + slot}
          style={slot === 'logo' && src && !q.sheet.logoLight ? { background: q.sheet.color } : undefined}
        >
          {src && <img src={src} alt="" />}
        </div>
        <div>
          <span className="df-label">{label}</span>
          <p className="df-hint">{files[slot]?.file.name || (own ? 'Imagem desta proposta.' : empty)}</p>
          <div className="df-actions">
            <label className="df-button">
              <ImagePlus size={18} /> {src ? 'Trocar' : 'Enviar'}
              <input
                type="file"
                aria-label={(src ? 'Trocar ' : 'Enviar ') + label.toLowerCase()}
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  pick(slot, e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {own && (
              <button
                type="button"
                className="df-button"
                aria-label={'Remover ' + label.toLowerCase()}
                onClick={() => drop(slot)}
              >
                Remover
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };
  return (
    <form className={'df pp ' + view} ref={s.form} onSubmit={submit} noValidate>
      <div className="df-head">
        <h1>{q.name ? 'Proposta ' + q.name : 'Nova proposta'}</h1>
        <p>Escolha o projeto e ajuste o que quiser. A folha mostra como o PDF vai sair.</p>
      </div>
      <div className="pp-tabs">
        <Choice
          label="Mostrar"
          value={view}
          options={[
            ['edit', 'Campos'],
            ['view', 'Folha'],
          ]}
          onChange={setView}
        />
      </div>
      <div className="df-main">
        <section>
          <h2>Projeto e cliente</h2>
          <Field label="Projeto do portal" hint="Preenche nomes, marca, foto e valores. Dá para mudar tudo depois.">
            <select
              value={q.project}
              onChange={(e) => {
                setFiles({});
                update(fromProject(projects.find((p) => p.id === e.target.value), q), ['name', 'client', 'units']);
              }}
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
              <input
                name="name"
                maxLength={160}
                value={q.name}
                onChange={(e) => update({ name: e.target.value })}
                onBlur={() => touch('name')}
              />
            </Field>
            <Field label="Cliente" error={errors.client}>
              <input
                name="client"
                maxLength={160}
                value={q.client}
                onChange={(e) => update({ client: e.target.value })}
                onBlur={() => touch('client')}
              />
            </Field>
            {line('short', 'Nome curto do cliente', 'Usado no meio das frases, como Benetton.')}
            <Field label="Data da proposta">
              <input type="date" value={q.date} onChange={(e) => update({ date: e.target.value })} />
            </Field>
          </div>
        </section>
        <section>
          <h2>Aparência</h2>
          {image('logo', 'Logo do cliente', 'Sem logo, aparece o nome do cliente.')}
          {(q.sheet.logo || files.logo) && (
            <label className="df-check">
              <input
                type="checkbox"
                checked={q.sheet.logoLight}
                onChange={(e) => sheet({ logoLight: e.target.checked })}
              />
              <span>Colocar fundo branco atrás do logo</span>
            </label>
          )}
          {image('cover', 'Foto do projeto', urls.cover ? 'Usando a capa do projeto.' : 'Sem foto, o painel ocupa a largura toda.')}
          <div className="pp-color">
            <Field label="Cor dos painéis">
              <input type="color" value={q.sheet.color} onChange={(e) => sheet({ color: e.target.value })} />
            </Field>
            {q.sheet.color !== defaultSheet.color && (
              <button type="button" className="df-button" onClick={() => sheet({ color: defaultSheet.color })}>
                Voltar ao verde
              </button>
            )}
          </div>
        </section>
        <section>
          <h2>Abertura</h2>
          <Field
            label="Texto de abertura"
            hint="Em qualquer texto, {cliente} e {projeto} viram os nomes informados acima."
          >
            <textarea rows={5} maxLength={1500} value={q.intro} onChange={(e) => update({ intro: e.target.value })} />
          </Field>
        </section>
        <section>
          <h2>O que vamos entregar</h2>
          {q.items.map((item, n) => {
            const label = item.name || 'novo item';
            return (
              <div className="pp-item" key={item.id}>
                <label className="df-check">
                  <input
                    type="checkbox"
                    checked={item.included}
                    onChange={(e) => items(item.id, { included: e.target.checked })}
                  />
                  <span>{item.name || 'Nova entrega'}</span>
                </label>
                <div className="pp-tools">
                  {n > 0 && (
                    <button
                      type="button"
                      className="df-button df-icon"
                      aria-label={'Subir ' + label}
                      title="Subir"
                      onClick={() => {
                        const rows = [...q.items];
                        [rows[n - 1], rows[n]] = [rows[n], rows[n - 1]];
                        update({ items: rows });
                      }}
                    >
                      <ArrowUp size={18} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="df-button df-icon"
                    aria-label={'Remover ' + label}
                    title="Remover"
                    onClick={() => update({ items: q.items.filter((x) => x.id !== item.id) })}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
                {item.included && (
                  <div className="pp-fields">
                    <div className="df-row df-pair">
                      <Field label="Nome da entrega">
                        <input
                          maxLength={160}
                          value={item.name}
                          onChange={(e) => items(item.id, { name: e.target.value })}
                        />
                      </Field>
                      <Field label="Ícone">
                        <select value={item.icon} onChange={(e) => items(item.id, { icon: e.target.value })}>
                          {Object.entries(icons).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    <Field label="Descrição">
                      <textarea
                        rows={3}
                        maxLength={600}
                        value={item.detail}
                        onChange={(e) => items(item.id, { detail: e.target.value })}
                      />
                    </Field>
                  </div>
                )}
              </div>
            );
          })}
          <div>
            <button
              type="button"
              className="df-button"
              onClick={() =>
                update({
                  items: [...q.items, { id: crypto.randomUUID(), name: '', detail: '', icon: 'certo', included: true }],
                })
              }
            >
              <Plus size={18} /> Adicionar entrega
            </button>
          </div>
        </section>
        <section>
          <div>
            <h2>Investimento</h2>
            <p className="df-hint">São os mesmos valores do orçamento.</p>
          </div>
          <TermsFields draft={q.terms} errors={errors} change={s.change} touch={touch} />
        </section>
        <section>
          <h2>Condições</h2>
          <Field
            label="Pagamento proposto"
            hint={q.sheet.payment ? 'Texto escrito por você.' : 'Escrito a partir dos valores. Edite para usar o seu texto.'}
          >
            <textarea
              rows={3}
              maxLength={1500}
              value={q.sheet.payment || paymentText(q)}
              onChange={(e) => sheet({ payment: e.target.value })}
            />
          </Field>
          {q.sheet.payment && (
            <div>
              <button type="button" className="df-button" onClick={() => sheet({ payment: '' })}>
                Voltar ao texto automático
              </button>
            </div>
          )}
          {q.conditions.map((c) => (
            <div className="pp-condition" key={c.id}>
              <Field label="Condição">
                <input maxLength={160} value={c.title} onChange={(e) => conditions(c.id, { title: e.target.value })} />
              </Field>
              <button
                type="button"
                className="df-button df-icon"
                aria-label={'Remover condição ' + (c.title || 'nova')}
                title="Remover"
                onClick={() => update({ conditions: q.conditions.filter((x) => x.id !== c.id) })}
              >
                <Trash2 size={18} />
              </button>
              <Field label="Texto">
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={c.text}
                  onChange={(e) => conditions(c.id, { text: e.target.value })}
                />
              </Field>
            </div>
          ))}
          <div>
            <button
              type="button"
              className="df-button"
              onClick={() => update({ conditions: [...q.conditions, { id: crypto.randomUUID(), title: '', text: '' }] })}
            >
              <Plus size={18} /> Adicionar condição
            </button>
          </div>
        </section>
        <section>
          <h2>Fechamento</h2>
          {line('nextTitle', 'Título')}
          <Field label="Texto de fechamento">
            <textarea
              rows={4}
              maxLength={1500}
              value={q.sheet.nextText}
              onChange={(e) => sheet({ nextText: e.target.value })}
            />
          </Field>
          {line('contact', 'Contato', 'Com um telefone, vira link para o WhatsApp.')}
        </section>
        <section>
          <details className="pp-titles">
            <summary>Títulos e rótulos da folha</summary>
            <div className="df-row df-pair">
              {line('title', 'Cabeçalho')}
              {line('tag', 'Rótulo acima do nome')}
              {line('unitLabel', 'Texto após o número de unidades')}
              {line('deliverTitle', 'Título das entregas')}
              {line('priceTitle', 'Título dos valores')}
              {line('conditionsTitle', 'Título das condições')}
            </div>
          </details>
        </section>
      </div>
      <aside className="pp-aside">
        <div className="pp-actions">
          <button className="df-button df-primary" type="submit" aria-busy={s.busy === 'save'}>
            {s.busy === 'save' ? 'Salvando…' : 'Salvar proposta'}
          </button>
          <button className="df-button" type="button" onClick={pdf}>
            <FileDown size={18} /> Gerar PDF
          </button>
          <button className="df-button" type="button" onClick={copy}>
            Duplicar
          </button>
          <button className="df-button" type="button" onClick={() => leave(() => go('orcamentos', id))}>
            Ver custos e contrato
          </button>
        </div>
        {s.message && (
          <p className="df-error" role="alert">
            {s.message}
          </p>
        )}
        {s.notice && (
          <p className="df-notice" role="status">
            {s.notice}
          </p>
        )}
        <Preview body={body} view={view} />
      </aside>
    </form>
  );
}
// A folha real, reduzida. Só o conteúdo é trocado a cada tecla, para a página não piscar.
function Preview({ body, view }: { body: string; view: string }) {
  const frame = useRef<HTMLIFrameElement>(null),
    box = useRef<HTMLDivElement>(null);
  const [shell] = useState(() => proposalPage(newQuote(), '', location.origin));
  const [ready, setReady] = useState(0),
    [size, setSize] = useState({ scale: 0.5, height: 2300 }),
    [over, setOver] = useState<number[]>([]);
  const shown = useDeferredValue(body);
  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (!doc?.body || !ready) return;
    doc.body.innerHTML = shown;
    const measure = () => {
      const width = box.current?.clientWidth;
      if (!width) return;
      setSize({ scale: width / 834, height: (doc.querySelector('main')?.offsetHeight || 2260) + 40 });
      // Uma folha A4 tem 1122 px de altura a 96 dpi.
      setOver([...doc.querySelectorAll<HTMLElement>('.sheet')].flatMap((s, i) => (s.offsetHeight > 1123 ? [i + 1] : [])));
    };
    measure();
    void doc.fonts.ready.then(measure);
    const watch = new ResizeObserver(measure);
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [shown, ready, view]);
  return (
    <>
      {over.length > 0 && (
        <p className="df-notice" role="status">
          {over.length > 1 ? 'As duas folhas passaram' : 'A folha ' + over[0] + ' passou'} de uma página. Encurte um
          texto ou desmarque um item.
        </p>
      )}
      <div className="pp-preview" ref={box} tabIndex={0} role="region" aria-label="Prévia da proposta">
        <div style={{ height: size.height * size.scale }}>
          <iframe
            ref={frame}
            title="Folha da proposta"
            tabIndex={-1}
            srcDoc={shell}
            onLoad={() => setReady((n) => n + 1)}
            style={{ height: size.height, transform: 'scale(' + size.scale + ')' }}
          />
        </div>
      </div>
    </>
  );
}
