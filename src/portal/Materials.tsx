import { useEffect, useState, useRef } from 'react';
import type { FormEvent } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  Check,
  Download,
  File,
  FileText,
  Film,
  FolderOpen,
  Grid2X2,
  Image,
  Layers,
  List,
  Palette,
  Pencil,
  Play,
  Search,
  UploadCloud,
  X,
} from 'lucide-react';
import { Dialog } from '../ui';
import { categories, sectors, category, types, ext, maxSize } from '../../shared/materials';
import type { Category } from '../../shared/materials';
import type { Entry } from '../../shared/management';
import { assets, projectList, sendFile, updateItem, downloadItem, urlFor } from './material-data';
import type { Item } from './material-data';
import { setEditorDirty } from './cloud';
import './materials.css';

const icons = {
  Imagens: Image,
  Vídeos: Film,
  Logos: Palette,
  Plantas: Layers,
  Documentos: FileText,
  Arquivos: File,
};
const unique = (a: string[]) =>
  Array.from(new Set(a.filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pt-BR'));
const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
const bytes = (n: number) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB');
function Preview({ item, large = false }: { item: Item; large?: boolean }) {
  const [url, setUrl] = useState(item.url || ''),
    [error, fail] = useState(false);
  const type = types[ext(item.filename)] || item.legacy?.mime || '';
  const image = type.startsWith('image/') || (item.url && ext(item.filename) === 'svg');
  const video = type.startsWith('video/');
  const pdf = type === 'application/pdf';
  useEffect(() => {
    if (item.url || !(image || (large && (video || pdf))) || (!large && item.size > 8 * 1024 * 1024)) return;
    let active = true,
      source = '';
    function clean() {
      if (source.startsWith('blob:')) URL.revokeObjectURL(source);
    }
    urlFor(item)
      .then((value) => {
        source = value;
        if (active) setUrl(value);
        else clean();
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
      clean();
    };
  }, [item.id, large]);
  const Icon = icons[item.category];
  return (
    <div
      className={
        'mat-preview ' +
        (large ? 'mat-large ' : '') +
        (item.category === 'Logos' ? 'mat-logo' : item.category === 'Plantas' ? 'mat-plan' : '')
      }
    >
      {!error && image && url ? (
        <img loading="lazy" src={url} alt={item.name} onError={() => fail(true)} />
      ) : !error && video && url && large ? (
        <video controls playsInline src={url} onError={() => fail(true)} />
      ) : !error && large && pdf && url ? (
        <iframe sandbox="" title={item.name} src={url} />
      ) : (
        <>
          {item.poster && !large ? (
            <img src={item.poster} alt="" loading="lazy" />
          ) : (
            <Icon size={large ? 46 : 30} strokeWidth={1.35} />
          )}
          {video && !large && (
            <span className="mat-play">
              <Play size={15} fill="currentColor" />
            </span>
          )}
          {large && (
            <small>
              {!error && (image || video || pdf)
                ? 'Carregando prévia…'
                : 'Baixe o original para abrir este formato.'}
            </small>
          )}
        </>
      )}
    </div>
  );
}
type Props = { entries: Entry[]; project?: string; go: (page: string, doc?: string) => void };
export default function Materials({ entries, project = '', go }: Props) {
  const projects = projectList(entries),
    all = assets(projects);
  const find = (id: string) => projects.find((p) => p.id === id);
  const label = (id: string) =>
    find(id)?.name || all.find((i) => i.project === id)?.legacy?.origin.projectName || id || 'Institucional';
  const [scope, setScope] = useState(project),
    [company, setCompany] = useState(''),
    [sector, setSector] = useState(''),
    [kind, setKind] = useState(''),
    [q, setQ] = useState('');
  const [arch, setArch] = useState(false),
    [list, setList] = useState(false),
    [limit, setLimit] = useState(18);
  const [modal, setModal] = useState(''),
    [current, select] = useState<Item>(),
    [files, setFiles] = useState<File[]>([]),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(''),
    [notice, setNotice] = useState(''),
    [error, setError] = useState('');
  const [target, setTarget] = useState(''),
    [brand, setBrand] = useState(''),
    [dept, setDept] = useState('');
  const lock = useRef(false);
  useEffect(() => {
    setEditorDirty('materials', busy);
    return () => setEditorDirty('materials', false);
  }, [busy]);
  useEffect(() => {
    setLimit(18);
  }, [q, scope, sector, company, kind, arch]);
  const companies = unique([
    'EME Spatial',
    'Grupo MF',
    'M Select',
    ...projects.map((p) => p.company),
    ...all.map((m) => m.company),
  ]);
  const departments = unique([...sectors, ...all.map((m) => m.sector)]);
  const ids = unique([...projects.map((p) => p.id), ...all.map((m) => m.project)]);
  const base = all.filter(
    (i) =>
      i.archived === arch &&
      (!scope || (scope === '*' ? !i.project : i.project === scope)) &&
      (!company || i.company === company) &&
      (!sector || i.sector === sector) &&
      normalize([i.name, i.filename, i.company, i.category, i.sector, label(i.project)].join(' ')).includes(
        normalize(q),
      ),
  );
  const items = base.filter((i) => !kind || kind === i.category);
  function clear() {
    setScope(project);
    setSector('');
    setCompany('');
    setKind('');
    setQ('');
    setArch(false);
  }
  function close() {
    if (!lock.current) {
      setError('');
      setModal('');
      setFiles([]);
      select(undefined);
    }
  }
  function form(i?: Item) {
    const id = i?.project ?? (scope === '*' ? '' : scope);
    setTarget(id);
    setBrand(i?.company || company || find(id)?.company || 'EME Spatial');
    setDept(i?.sector || sector || 'Marketing');
    select(i);
    setError('');
    setNotice('');
    setModal(i ? 'edit' : 'add');
  }
  function add(fileList: FileList | null) {
    if (!fileList) return;
    const next = Array.from(fileList);
    setFiles((prev) => [
      ...prev,
      ...next.filter(
        (f) => !prev.some((x) => x.name === f.name && x.size === f.size && x.lastModified === f.lastModified),
      ),
    ]);
    setError('');
  }
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
      setProgress('');
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget),
      type = String(fd.get('category') || '') as Category;
    const info = { company: brand.trim(), sector: dept.trim(), project: target };
    void run(async () => {
      if (!info.company || !info.sector) throw Error('Informe empresa e setor.');
      if (current) {
        const name = String(fd.get('name')).trim();
        await updateItem(current, { ...info, category: type, name });
        setNotice('Organização atualizada.');
      } else {
        if (!files.length) throw Error('Escolha pelo menos um arquivo.');
        if (files.some((f) => !f.size || f.size > maxSize))
          throw Error('Remova arquivos vazios ou maiores que 500 MB.');
        for (const [i, f] of files.entries()) {
          const prefix = i + 1 + ' de ' + files.length + ' · ' + f.name;
          setProgress(prefix);
          await sendFile(f, { ...info, category: type || category(f.name) }, (n) =>
            setProgress(prefix + ' · ' + n + '%'),
          );
          setFiles((prev) => prev.filter((x) => x !== f));
        }
        setNotice(files.length === 1 ? 'Material salvo.' : files.length + ' materiais salvos.');
      }
      clear();
      setModal('');
      select(undefined);
    });
  }
  const title =
    modal === 'add' ? 'Adicionar materiais' : modal === 'edit' ? 'Organizar material' : current?.name || '';
  return (
    <section className="mat" aria-label="Acervo de materiais">
      <header>
        <div>
          {project ? <h2>Materiais do projeto</h2> : <h1>Materiais</h1>}
          <small>
            {base.length} {base.length === 1 ? 'arquivo' : 'arquivos'}
            {!project && ' · Acervo do portal'}
          </small>
        </div>
        <div className="mat-actions">
          {project && (
            <button className="mat-text" onClick={() => go('materiais')}>
              Acervo geral <ArrowUpRight size={15} />
            </button>
          )}
          <button className="primary" onClick={() => form()}>
            <UploadCloud size={17} />
            Adicionar materiais
          </button>
        </div>
      </header>
      {notice && (
        <div className="mat-notice" role="status">
          <Check size={16} />
          {notice}
          <button onClick={() => setNotice('')} aria-label="Fechar aviso">
            <X size={15} />
          </button>
        </div>
      )}
      <div className="mat-kinds">
        {categories.map((k) => {
          const Icon = icons[k];
          return (
            <button key={k} onClick={() => setKind(kind === k ? '' : k)} aria-pressed={kind === k}>
              <Icon size={19} strokeWidth={1.6} />
              <span>{k}</span>
              <b>{base.filter((i) => i.category === k).length}</b>
            </button>
          );
        })}
      </div>
      <div className="mat-filters">
        <label>
          <Search size={16} />
          <input
            type="search"
            aria-label="Buscar materiais"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar no acervo"
          />
        </label>
        <select aria-label="Filtrar por empresa" value={company} onChange={(e) => setCompany(e.target.value)}>
          <option value="">Todas as empresas</option>
          {companies.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        {!project && (
          <select aria-label="Filtrar por projeto" value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="">Todos os projetos</option>
            <option value="*">Institucional</option>
            {ids.map((id) => (
              <option value={id} key={id}>
                {label(id)}
              </option>
            ))}
          </select>
        )}
        <select aria-label="Filtrar por setor" value={sector} onChange={(e) => setSector(e.target.value)}>
          <option value="">Todos os setores</option>
          {departments.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="mat-strip">
        <strong>
          {arch ? 'Arquivados' : kind || 'Todos os materiais'} <small>{items.length}</small>
        </strong>
        {(company || sector || kind || q || scope !== project || arch) && (
          <button className="mat-text" onClick={clear}>
            Limpar filtros
          </button>
        )}
        <div className="mat-actions">
          <button
            aria-pressed={arch}
            aria-label="Arquivados"
            title="Arquivados"
            onClick={() => setArch(!arch)}
          >
            <Archive size={16} />
          </button>
          <button aria-label="Grade" aria-pressed={!list} onClick={() => setList(false)}>
            <Grid2X2 size={16} />
          </button>
          <button aria-label="Lista" aria-pressed={list} onClick={() => setList(true)}>
            <List size={17} />
          </button>
        </div>
      </div>
      <div className={list ? 'mat-list' : 'mat-grid'}>
        {items.slice(0, limit).map((item) => (
          <button
            className="mat-card"
            key={item.id}
            onClick={() => {
              select(item);
              setModal('preview');
              setError('');
            }}
          >
            <Preview item={item} />
            <div>
              <b title={item.name}>{item.name}</b>
              <small>{project ? item.company : label(item.project)}</small>
            </div>
            <span>{item.sector}</span>
            <em>{ext(item.filename).toUpperCase().slice(0, 8)}</em>
          </button>
        ))}
      </div>
      {!items.length && (
        <div className="mat-empty">
          <FolderOpen size={30} />
          <b>Nenhum material nesta seleção</b>
          <button className="mat-text" onClick={clear}>
            Ver todos
          </button>
        </div>
      )}
      {limit < items.length && (
        <button className="secondary" onClick={() => setLimit((n) => n + 18)}>
          Mostrar mais
        </button>
      )}
      {modal && (
        <Dialog className="mat-dialog" wide={modal === 'preview'} title={title} onClose={close}>
          {modal === 'preview' && current ? (
            <div className="mat-info">
              <Preview item={current} large />
              <div>
                <b>
                  {label(current.project)} · {current.company}
                </b>
                <p>
                  {[
                    current.sector,
                    current.category,
                    current.size ? bytes(current.size) : '',
                    current.url ? 'Site público' : current.legacy ? 'Produção visual' : 'Privado',
                    current.createdAt ? new Date(current.createdAt).toLocaleDateString('pt-BR') : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className="mat-actions">
                {!current.url && !current.legacy && (
                  <>
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await updateItem(current, { archived: !current.archived });
                          setModal('');
                          setNotice(current.archived ? 'Material restaurado.' : 'Material arquivado.');
                          select(undefined);
                        })
                      }
                    >
                      {current.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                      {current.archived ? 'Restaurar' : 'Arquivar'}
                    </button>
                    <button className="secondary" disabled={busy} onClick={() => form(current)}>
                      <Pencil size={14} />
                      Organizar
                    </button>
                  </>
                )}
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => void run(() => downloadItem(current))}
                >
                  <Download size={16} />
                  {busy ? 'Aguarde…' : 'Baixar original'}
                </button>
              </div>
            </div>
          ) : (
            <form className="mat-form" onSubmit={submit}>
              <fieldset disabled={busy}>
                {current ? (
                  <label>
                    Nome
                    <input name="name" defaultValue={current.name} required maxLength={255} />
                  </label>
                ) : (
                  <>
                    <label
                      className="mat-drop"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (!busy) add(e.dataTransfer.files);
                      }}
                    >
                      <UploadCloud size={25} />
                      Selecionar ou arrastar arquivos<small>Até 500 MB por arquivo · Envios privados</small>
                      <input
                        type="file"
                        multiple
                        aria-label="Selecionar arquivos"
                        onChange={(e) => {
                          add(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {files.length > 0 && (
                      <div className="mat-queue">
                        {files.map((f, i) => (
                          <div key={i}>
                            <span>{f.name}</span>
                            <small>{bytes(f.size)}</small>
                            <button
                              type="button"
                              aria-label={'Remover ' + f.name}
                              onClick={() => setFiles(files.filter((_, n) => n !== i))}
                            >
                              <X size={15} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
                <label>
                  Projeto
                  <select
                    value={target}
                    disabled={!!project && !current}
                    onChange={(e) => {
                      setTarget(e.target.value);
                      setBrand(find(e.target.value)?.company || 'EME Spatial');
                    }}
                  >
                    <option value="">Institucional · Sem projeto</option>
                    {ids.map((id) => (
                      <option key={id} value={id}>
                        {label(id)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Empresa
                  <input
                    list="mat-companies"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    required
                    maxLength={150}
                  />
                  <datalist id="mat-companies">
                    {companies.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>
                <label>
                  Setor
                  <input
                    list="mat-sectors"
                    required
                    maxLength={100}
                    value={dept}
                    onChange={(e) => setDept(e.target.value)}
                  />
                  <datalist id="mat-sectors">
                    {departments.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>
                <label>
                  Categoria
                  <select name="category" defaultValue={current?.category || kind}>
                    {!current && <option value="">Detectar por arquivo</option>}
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                {progress && <small role="status">{progress}</small>}
                <button className="primary" type="submit" disabled={!current && !files.length}>
                  {busy ? 'Salvando…' : current ? 'Salvar alterações' : 'Enviar arquivos'}
                </button>
              </fieldset>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
    </section>
  );
}
