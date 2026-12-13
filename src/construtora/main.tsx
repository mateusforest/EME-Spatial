import {StrictMode, useCallback, useEffect, useRef, useState} from 'react';
import type {FormEvent, ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import type {User} from '@supabase/supabase-js';
import {Building2, ChartNoAxesColumn, ExternalLink, LogOut, MessageCircle, Pencil, Plus, RefreshCw, Trash2, Users, X} from 'lucide-react';
import {STATUS, carregarPainel, demo, formatarWhats, listarEmpreendimentos, normalizarWhats, removerContato, resumoAcessos, resumoUnidades, salvarContato, salvarUnidade, supabase} from './dados';
import type {Contato, Empreendimento, Painel, Status, Unidade} from './dados';
import './construtora.css';

const data = (iso: string) => new Date(iso).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
const numero = (n: number) => n.toLocaleString('pt-BR');

// ---------- acesso ----------
function Entrar() {
  const [email, setEmail] = useState(''), [senha, setSenha] = useState(''), [erro, setErro] = useState(''), [aviso, setAviso] = useState(''), [enviando, setEnviando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro(''); setAviso(''); setEnviando(true);
    const {error} = await supabase!.auth.signInWithPassword({email: email.trim(), password: senha});
    setEnviando(false);
    if (error) setErro('E-mail ou senha não conferem. Confira e tente de novo, ou peça uma nova senha.');
  }
  async function esqueci() {
    setErro(''); setAviso('');
    if (!email.trim()) { setErro('Escreva seu e-mail acima para receber o link de nova senha.'); return; }
    const {error} = await supabase!.auth.resetPasswordForEmail(email.trim(), {redirectTo: location.origin + '/construtora'});
    if (error) setErro('Não foi possível enviar o link agora. Tente de novo em alguns minutos.');
    else setAviso('Se este e-mail tiver acesso, o link de nova senha chega em instantes.');
  }
  return <main className="entrar">
    <form onSubmit={enviar} noValidate>
      <p className="marca">EME Spatial</p>
      <h1>Portal da construtora</h1>
      <p className="sub">Unidades, contatos dos leads e acessos da página do seu empreendimento.</p>
      <label>E-mail<input type="email" autoComplete="email" value={email} onChange={e => { setEmail(e.target.value); setErro(''); }} required /></label>
      <label>Senha<input type="password" autoComplete="current-password" value={senha} onChange={e => { setSenha(e.target.value); setErro(''); }} required /></label>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {aviso && <p className="ok" role="status">{aviso}</p>}
      <button className="btn primario" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      <button type="button" className="btn link" onClick={esqueci}>Esqueci minha senha</button>
      <p className="nota">O acesso é liberado pela equipe Spatial.</p>
    </form>
  </main>;
}

function NovaSenha({pronto}: {pronto: () => void}) {
  const [senha, setSenha] = useState(''), [erro, setErro] = useState('');
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (senha.length < 8) { setErro('Use pelo menos 8 caracteres.'); return; }
    const {error} = await supabase!.auth.updateUser({password: senha});
    if (error) setErro('Não foi possível trocar a senha. Peça um novo link e tente de novo.'); else pronto();
  }
  return <main className="entrar"><form onSubmit={enviar}>
    <h1>Criar nova senha</h1>
    <label>Nova senha<input type="password" autoComplete="new-password" value={senha} onChange={e => { setSenha(e.target.value); setErro(''); }} /></label>
    {erro && <p className="erro" role="alert">{erro}</p>}
    <button className="btn primario">Salvar senha</button>
  </form></main>;
}

function App() {
  const [user, setUser] = useState<User | null>(null), [checando, setChecando] = useState(!demo), [recuperando, setRecuperando] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    const {data: {subscription}} = supabase.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') setRecuperando(true); setUser(s?.user || null); setChecando(false); });
    void supabase.auth.getUser().then(({data}) => { setUser(data.user); setChecando(false); });
    return () => subscription.unsubscribe();
  }, []);
  if (checando) return <main className="centro" aria-busy="true"><p>Abrindo o portal…</p></main>;
  if (recuperando) return <NovaSenha pronto={() => setRecuperando(false)} />;
  if (!demo && !user) return <Entrar />;
  return <Portal email={user?.email || 'demonstração'} sair={demo ? null : () => void supabase!.auth.signOut()} />;
}

// ---------- portal ----------
type Aba = 'geral' | 'unidades' | 'contatos';
function Portal({email, sair}: {email: string; sair: (() => void) | null}) {
  const [emps, setEmps] = useState<Empreendimento[] | null>(null), [slug, setSlug] = useState(''), [painel, setPainel] = useState<Painel | null>(null);
  const [erro, setErro] = useState(''), [aba, setAba] = useState<Aba>(() => (location.hash.slice(1) as Aba) || 'geral');
  useEffect(() => { listarEmpreendimentos().then(l => { setEmps(l); setSlug(l[0]?.slug || ''); }, e => setErro(e.message)); }, []);
  const recarregar = useCallback(() => {
    const emp = emps?.find(e => e.slug === slug); if (!emp) return;
    setErro(''); carregarPainel(emp, email).then(setPainel, e => setErro(e.message));
  }, [emps, slug, email]);
  useEffect(recarregar, [recarregar]);
  useEffect(() => { history.replaceState(null, '', '#' + aba); }, [aba]);

  const abas: [Aba, string, ReactNode][] = [['geral', 'Visão geral', <ChartNoAxesColumn key="g" />], ['unidades', 'Unidades', <Building2 key="u" />], ['contatos', 'Contatos', <Users key="c" />]];
  return <div className="portal">
    <header className="topo">
      <div className="topo-linha">
        <div>
          <p className="marca">EME Spatial · Portal da construtora</p>
          {emps && emps.length > 1
            ? <label className="escolha"><span className="vh">Empreendimento</span><select value={slug} onChange={e => { setPainel(null); setSlug(e.target.value); }}>{emps.map(e => <option key={e.slug} value={e.slug}>{e.nome}</option>)}</select></label>
            : <h1>{painel?.emp.nome || emps?.[0]?.nome || 'Carregando…'}</h1>}
        </div>
        <div className="conta">
          <span className="email" title={email}>{email}</span>
          {sair && <button className="btn icone" onClick={sair} aria-label="Sair" title="Sair"><LogOut /></button>}
        </div>
      </div>
      {demo && <p className="faixa-demo">Demonstração: as mudanças ficam só nesta aba e somem ao recarregar.</p>}
      <nav className="abas" aria-label="Seções">
        {abas.map(([id, nome, icone]) => <button key={id} className={aba === id ? 'ativa' : ''} aria-current={aba === id ? 'page' : undefined} onClick={() => setAba(id)}>{icone}<span>{nome}</span></button>)}
      </nav>
    </header>
    <main className="conteudo" id="conteudo">
      {erro && <div className="aviso-erro" role="alert"><p>{erro}</p><button className="btn" onClick={recarregar}><RefreshCw />Tentar de novo</button></div>}
      {emps && !emps.length && <div className="vazio"><h2>Nenhum empreendimento liberado ainda</h2><p>Esta conta entrou, mas ainda não está ligada a um empreendimento. Peça à equipe Spatial para liberar o acesso de <b>{email}</b>.</p></div>}
      {!painel && !erro && emps?.length !== 0 && <Esqueleto />}
      {painel && aba === 'geral' && <Geral p={painel} irPara={setAba} />}
      {painel && aba === 'unidades' && <Unidades p={painel} mudou={recarregar} />}
      {painel && aba === 'contatos' && <Contatos p={painel} mudou={recarregar} />}
    </main>
  </div>;
}

function Esqueleto() {
  return <div className="esqueleto" aria-busy="true" aria-label="Carregando"><div /><div /><div /><div className="alto" /></div>;
}

// ---------- visão geral ----------
function Geral({p, irPara}: {p: Painel; irPara: (a: Aba) => void}) {
  const [periodo, setPeriodo] = useState(30);
  const u = resumoUnidades(p.unidades), a = resumoAcessos(p.dias, periodo);
  const maior = Math.max(1, ...(a?.janela.map(d => d.visits) || [1]));
  const ativos = p.contatos.filter(c => c.ativo).length;
  return <>
    <section className="bloco">
      <div className="bloco-topo"><h2>Vendas</h2><button className="btn link" onClick={() => irPara('unidades')}>Atualizar unidades</button></div>
      <div className="barra-vendas" role="img" aria-label={`${u.vendida} vendidas, ${u.reservada} reservadas, ${u.disponivel} disponíveis de ${u.total}`}>
        {(['vendida', 'reservada', 'bloqueada', 'disponivel'] as Status[]).map(s => <span key={s} className={'st-' + s} style={{flexGrow: u[s]}} />)}
      </div>
      <dl className="numeros">
        <div><dt>Vendidas</dt><dd>{u.vendida}<small> · {u.pctVendido}%</small></dd></div>
        <div><dt>Reservadas</dt><dd>{u.reservada}</dd></div>
        <div><dt>Disponíveis</dt><dd>{u.disponivel}</dd></div>
        <div><dt>Total</dt><dd>{u.total}</dd></div>
      </dl>
    </section>

    <section className="bloco">
      <div className="bloco-topo">
        <h2>Página do empreendimento</h2>
        <div className="segmento" role="group" aria-label="Período">
          {[7, 30, 90].map(n => <button key={n} aria-pressed={periodo === n} onClick={() => setPeriodo(n)}>{n} dias</button>)}
        </div>
      </div>
      {!a ? <p className="nota">Os acessos ainda não estão disponíveis para este empreendimento.</p> : <>
        <dl className="numeros">
          <div><dt>Visitas</dt><dd>{numero(a.visitas)}</dd></div>
          <div><dt>Cliques em contato</dt><dd>{numero(a.cliques + 0)}</dd></div>
          <div><dt>WhatsApp (total)</dt><dd>{p.cliquesWhats === null ? '—' : numero(p.cliquesWhats)}</dd></div>
          <div><dt>Conversão</dt><dd>{a.visitas ? (100 * a.cliques / a.visitas).toLocaleString('pt-BR', {maximumFractionDigits: 1}) + '%' : '—'}</dd></div>
        </dl>
        {a.janela.length ? <figure className="grafico">
          <div className="colunas" role="img" aria-label={`Visitas por dia nos últimos ${periodo} dias`}>
            {a.janela.map(d => <span key={d.day} style={{height: Math.max(2, 100 * d.visits / maior) + '%'}} title={`${d.day.split('-').reverse().slice(0, 2).join('/')}: ${d.visits} visitas`} />)}
          </div>
          <figcaption>Visitas por dia · pessoas, sem contar robôs e prévias de link</figcaption>
        </figure> : <p className="nota">Nenhuma visita registrada neste período. A contagem começa quando a página estiver ligada ao portal.</p>}
      </>}
      {p.emp.pagina && <a className="btn" href={p.emp.pagina} target="_blank" rel="noopener"><ExternalLink />Abrir a página</a>}
    </section>

    <section className="bloco">
      <div className="bloco-topo"><h2>Quem recebe os leads</h2><button className="btn link" onClick={() => irPara('contatos')}>Editar contatos</button></div>
      <p>{ativos === 0 ? 'Nenhum contato ativo: os cliques vão para o número fixo da página.' : ativos === 1 ? `Todos os cliques de WhatsApp vão para ${p.contatos.find(c => c.ativo)!.nome}.` : `Os cliques de WhatsApp se revezam entre ${ativos} contatos, um de cada vez.`}</p>
    </section>

    <section className="bloco">
      <h2>Últimas mudanças</h2>
      {p.historico.length ? <ol className="historico">
        {p.historico.slice(0, 8).map((h, i) => <li key={i}><b>Unidade {h.codigo}</b> {h.de ? STATUS[h.de as Status].toLowerCase() : ''} → <span className={'tag st-' + h.para}>{STATUS[h.para]}</span><small>{data(h.em)}{h.por ? ' · ' + h.por : ''}</small></li>)}
      </ol> : <p className="nota">Nenhuma unidade mudou de situação ainda.</p>}
    </section>
  </>;
}

// ---------- unidades ----------
function Unidades({p, mudou}: {p: Painel; mudou: () => void}) {
  const [filtro, setFiltro] = useState<Status | 'todas'>('todas'), [aberta, setAberta] = useState<Unidade | null>(null);
  const andares = [...new Set(p.unidades.map(u => u.andar ?? 0))].sort((a, b) => b - a);
  const r = resumoUnidades(p.unidades);
  return <section className="bloco">
    <div className="bloco-topo"><h2>Unidades</h2>{p.papel === 'consulta' && <span className="nota">Somente leitura</span>}</div>
    <div className="filtros" role="group" aria-label="Mostrar">
      {(['todas', 'disponivel', 'reservada', 'vendida', 'bloqueada'] as const).map(s => <button key={s} aria-pressed={filtro === s} onClick={() => setFiltro(s)}>{s === 'todas' ? `Todas · ${r.total}` : `${STATUS[s]} · ${r[s]}`}</button>)}
    </div>
    <div className="predio">
      {andares.map(a => <div className="andar" key={a}>
        <span className="n-andar">{a === 13 ? 'Cob.' : a + 'º'}</span>
        {p.unidades.filter(u => (u.andar ?? 0) === a).map(u => {
          const apagada = filtro !== 'todas' && u.status !== filtro;
          return <button key={u.codigo} className={`unidade st-${u.status}${apagada ? ' apagada' : ''}`} onClick={() => setAberta(u)} aria-label={`Unidade ${u.codigo}, ${STATUS[u.status]}`}>
            <b>{u.codigo}</b><span>{STATUS[u.status]}</span>
          </button>;
        })}
      </div>)}
    </div>
    <p className="nota">Andares e finais a confirmar com a construtora. O registro de reserva não constitui compromisso de venda. O mapa público mostra só a situação, nunca o comprador ou a observação.</p>
    {aberta && <EditarUnidade u={aberta} p={p} fechar={() => setAberta(null)} salvo={() => { setAberta(null); mudou(); }} />}
  </section>;
}

function Dialogo({titulo, fechar, children}: {titulo: string; fechar: () => void; children: ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; const volta = document.activeElement as HTMLElement | null; d.showModal(); return () => { d.close(); volta?.focus(); }; }, []);
  return <dialog ref={ref} className="dialogo" onCancel={e => { e.preventDefault(); fechar(); }} aria-labelledby="dlg-titulo">
    <div className="dlg-topo"><h2 id="dlg-titulo">{titulo}</h2><button className="btn icone" onClick={fechar} aria-label="Fechar"><X /></button></div>
    {children}
  </dialog>;
}

function EditarUnidade({u, p, fechar, salvo}: {u: Unidade; p: Painel; fechar: () => void; salvo: () => void}) {
  const [status, setStatus] = useState<Status>(u.status), [obs, setObs] = useState(u.observacao || ''), [erro, setErro] = useState(''), [salvando, setSalvando] = useState(false);
  const pode = p.papel === 'gestor';
  async function enviar(e: FormEvent) {
    e.preventDefault(); setSalvando(true); setErro('');
    try { await salvarUnidade(p.emp.slug, u.codigo, status, obs.trim() || null); salvo(); } catch (x) { setErro((x as Error).message); setSalvando(false); }
  }
  return <Dialogo titulo={`Unidade ${u.codigo}`} fechar={fechar}>
    <p className="sub">{[u.tipo, u.final && 'Final ' + u.final, u.area && u.area.toLocaleString('pt-BR') + ' m²'].filter(Boolean).join(' · ')}</p>
    <form onSubmit={enviar}>
      <fieldset disabled={!pode}>
        <legend>Situação</legend>
        <div className="opcoes">
          {(Object.keys(STATUS) as Status[]).map(s => <label key={s} className={'opcao st-' + s}><input type="radio" name="status" checked={status === s} onChange={() => setStatus(s)} />{STATUS[s]}</label>)}
        </div>
        <label>Observação interna <span className="opc">(opcional, não aparece no site)</span><textarea rows={2} maxLength={280} value={obs} onChange={e => setObs(e.target.value)} placeholder="Ex.: reserva até 20/12" /></label>
      </fieldset>
      <p className="nota">Última mudança {data(u.atualizado)}{u.atualizado_por ? ' por ' + u.atualizado_por : ''}.</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes">
        <button type="button" className="btn" onClick={fechar}>Cancelar</button>
        {pode && <button className="btn primario" disabled={salvando || (status === u.status && obs === (u.observacao || ''))}>{salvando ? 'Salvando…' : 'Salvar unidade'}</button>}
      </div>
    </form>
  </Dialogo>;
}

// ---------- contatos ----------
function Contatos({p, mudou}: {p: Painel; mudou: () => void}) {
  const [editando, setEditando] = useState<Contato | 'novo' | null>(null), [removendo, setRemovendo] = useState<Contato | null>(null), [erro, setErro] = useState('');
  const pode = p.papel === 'gestor';
  async function alternar(c: Contato) {
    setErro('');
    try { await salvarContato(p.emp.slug, {...c, ativo: !c.ativo}); mudou(); } catch (x) { setErro((x as Error).message); }
  }
  return <section className="bloco">
    <div className="bloco-topo"><h2>Contatos dos leads</h2>{pode && <button className="btn primario" onClick={() => setEditando('novo')}><Plus />Adicionar contato</button>}</div>
    <p className="sub">Quem clica em “Falar com um corretor” na página cai no WhatsApp de um destes contatos. Com mais de um ativo, eles se revezam: um clique para cada.</p>
    {erro && <p className="erro" role="alert">{erro}</p>}
    {p.contatos.length ? <ul className="contatos">
      {p.contatos.map(c => <li key={c.id} className={c.ativo ? '' : 'inativo'}>
        <MessageCircle aria-hidden="true" />
        <div className="c-info"><b>{c.nome}</b><span>{formatarWhats(c.whatsapp)}{c.email ? ' · ' + c.email : ''}</span></div>
        <label className="chave"><input type="checkbox" role="switch" checked={c.ativo} disabled={!pode} onChange={() => alternar(c)} /><span>{c.ativo ? 'Recebendo' : 'Pausado'}</span></label>
        {pode && <><button className="btn icone" onClick={() => setEditando(c)} aria-label={`Editar ${c.nome}`} title="Editar"><Pencil /></button>
        <button className="btn icone" onClick={() => setRemovendo(c)} aria-label={`Remover ${c.nome}`} title="Remover"><Trash2 /></button></>}
      </li>)}
    </ul> : <div className="vazio"><h3>Nenhum contato cadastrado</h3><p>Sem contatos, os cliques vão para o número fixo da página.</p>{pode && <button className="btn primario" onClick={() => setEditando('novo')}><Plus />Adicionar o primeiro contato</button>}</div>}
    {editando && <EditarContato c={editando === 'novo' ? null : editando} p={p} fechar={() => setEditando(null)} salvo={() => { setEditando(null); mudou(); }} />}
    {removendo && <Dialogo titulo={`Remover ${removendo.nome}?`} fechar={() => setRemovendo(null)}>
      <p>{formatarWhats(removendo.whatsapp)} deixa de receber leads deste empreendimento. Para só parar por um tempo, use “Pausado”.</p>
      <div className="acoes">
        <button className="btn" onClick={() => setRemovendo(null)}>Manter contato</button>
        <button className="btn perigo" onClick={async () => { try { await removerContato(removendo.id); setRemovendo(null); mudou(); } catch (x) { setErro((x as Error).message); setRemovendo(null); } }}>Remover {removendo.nome}</button>
      </div>
    </Dialogo>}
  </section>;
}

function EditarContato({c, p, fechar, salvo}: {c: Contato | null; p: Painel; fechar: () => void; salvo: () => void}) {
  const [nome, setNome] = useState(c?.nome || ''), [whats, setWhats] = useState(c ? formatarWhats(c.whatsapp) : ''), [email, setEmail] = useState(c?.email || '');
  const [erros, setErros] = useState<Record<string, string>>({}), [erro, setErro] = useState(''), [salvando, setSalvando] = useState(false);
  const checar = (campo: string) => {
    const e = {...erros}; delete e[campo];
    if (campo === 'nome' && !nome.trim()) e.nome = 'Escreva o nome de quem atende.';
    if (campo === 'whats' && !normalizarWhats(whats)) e.whats = 'Use DDD e número, como (48) 99159-0915.';
    if (campo === 'email' && email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) e.email = 'Confira o e-mail, ou deixe em branco.';
    setErros(e); return e;
  };
  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    const todos = {...(nome.trim() ? {} : {nome: 'Escreva o nome de quem atende.'}), ...(normalizarWhats(whats) ? {} : {whats: 'Use DDD e número, como (48) 99159-0915.'}), ...(email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) ? {email: 'Confira o e-mail, ou deixe em branco.'} : {})};
    setErros(todos); if (Object.keys(todos).length) return;
    setSalvando(true); setErro('');
    try {
      await salvarContato(p.emp.slug, {id: c?.id, nome: nome.trim(), whatsapp: normalizarWhats(whats)!, email: email.trim().toLowerCase() || null, ativo: c?.ativo ?? true, ordem: c?.ordem ?? p.contatos.length});
      salvo();
    } catch (x) { setErro((x as Error).message); setSalvando(false); }
  }
  const campo = (id: string, rotulo: string, valor: string, set: (v: string) => void, extra: object) => <label>
    {rotulo}<input {...extra} value={valor} aria-invalid={!!erros[id]} aria-describedby={erros[id] ? id + '-erro' : undefined}
      onChange={e => { set(e.target.value); if (erros[id]) setErros(({[id]: _, ...r}) => r); }} onBlur={() => checar(id)} />
    {erros[id] && <span className="erro" id={id + '-erro'}>{erros[id]}</span>}
  </label>;
  return <Dialogo titulo={c ? `Editar ${c.nome}` : 'Adicionar contato'} fechar={fechar}>
    <form onSubmit={enviar} noValidate>
      {campo('nome', 'Nome', nome, setNome, {autoComplete: 'name', maxLength: 80})}
      {campo('whats', 'WhatsApp', whats, setWhats, {type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '(48) 99159-0915'})}
      {campo('email', 'E-mail (opcional)', email, setEmail, {type: 'email', autoComplete: 'email'})}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes">
        <button type="button" className="btn" onClick={fechar}>Cancelar</button>
        <button className="btn primario" disabled={salvando}>{salvando ? 'Salvando…' : c ? 'Salvar contato' : 'Adicionar contato'}</button>
      </div>
    </form>
  </Dialogo>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
