import {StrictMode, useCallback, useEffect, useRef, useState} from 'react';
import type {FormEvent, ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import type {User} from '@supabase/supabase-js';
import {Activity, Building2, ExternalLink, Image as ImageIcon, LayoutGrid, LayoutDashboard, List, LogOut, MessageCircle, MousePointerClick, Pencil, Plus, RefreshCw, Smartphone, Timer, Trash2, Users, X} from 'lucide-react';
import {STATUS, carregarPainel, compactoPreco, demo, desempenho, duracao, formatarPreco, formatarWhats, lerPreco, listarEmpreendimentos, normalizarWhats, removerContato, resumoAcessos, resumoUnidades, salvarContato, salvarUnidade, supabase, valores} from './dados';
import type {Contato, Empreendimento, Linha, Painel, Status, Unidade} from './dados';
import {FACHADAS, FachadaPredio} from './fachada';
import './construtora.css';

const data = (iso: string) => new Date(iso).toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
const numero = (n: number) => n.toLocaleString('pt-BR');
const pct = (a: number, b: number) => b ? Math.round(100 * a / b) : 0;
// Marcas de cada empreendimento: logo do empreendimento e da construtora, em versão clara e escura.
const MARCAS: Record<string, {emp: string; construtora: string; vertical?: string}> = {
  'residencial-atlantico': {emp: '/assets/marcas/atlantico', construtora: '/assets/marcas/sonego', vertical: '/assets/marcas/sonego-vertical'},
};
const Spatial = ({claro = true}: {claro?: boolean}) => <span className={'spatial' + (claro ? ' claro' : '')}><img className="selo" src="/assets/marcas/spatial-selo.webp" alt="" width={40} height={40} /><span className="palavra"><b>eme</b>spatial<i>.</i></span></span>;
const ORIGEM: Record<string, string> = {instagram: 'Instagram', whatsapp: 'WhatsApp', facebook: 'Facebook', google: 'Google', direto: 'Link direto'};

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
    <div className="entrar-arte"><img src="/assets/marcas/spatial-logo.webp" alt="EME Spatial" width={320} height={320} /></div>
    <form onSubmit={enviar} noValidate>
      <Spatial claro={false} />
      <h1>Portal da construtora</h1>
      <p className="sub">Unidades, valores, contatos dos leads e o desempenho da página do seu empreendimento.</p>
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
  return <main className="entrar so"><form onSubmit={enviar}>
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

// ---------- moldura ----------
type Aba = 'geral' | 'unidades' | 'desempenho' | 'contatos';
const ABAS: [Aba, string, ReactNode][] = [['geral', 'Visão geral', <LayoutDashboard key="g" />], ['unidades', 'Unidades', <Building2 key="u" />], ['desempenho', 'Desempenho', <Activity key="d" />], ['contatos', 'Contatos', <Users key="c" />]];

function Portal({email, sair}: {email: string; sair: (() => void) | null}) {
  const [emps, setEmps] = useState<Empreendimento[] | null>(null), [slug, setSlug] = useState(''), [painel, setPainel] = useState<Painel | null>(null);
  const [erro, setErro] = useState(''), [aba, setAba] = useState<Aba>(() => { const h = location.hash.slice(1) as Aba; return ABAS.some(a => a[0] === h) ? h : 'geral'; });
  useEffect(() => { listarEmpreendimentos().then(l => { setEmps(l); setSlug(l[0]?.slug || ''); }, e => setErro(e.message)); }, []);
  const recarregar = useCallback(() => {
    const emp = emps?.find(e => e.slug === slug); if (!emp) return;
    setErro(''); carregarPainel(emp, email).then(setPainel, e => setErro(e.message));
  }, [emps, slug, email]);
  useEffect(recarregar, [recarregar]);
  useEffect(() => { history.replaceState(null, '', '#' + aba); window.scrollTo(0, 0); }, [aba]);
  useEffect(() => { const f = () => { const h = location.hash.slice(1) as Aba; if (ABAS.some(a => a[0] === h)) setAba(h); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const nome = painel?.emp.nome || emps?.find(e => e.slug === slug)?.nome || '';
  const marca = MARCAS[slug];

  return <div className="portal">
    <aside className="lateral">
      <div className="lat-marca"><Spatial /><small>Portal da construtora</small></div>
      <div className="lat-emp">
        <span className="rotulo">Empreendimento</span>
        {emps && emps.length > 1
          ? <label><span className="vh">Empreendimento</span><select value={slug} onChange={e => { setPainel(null); setSlug(e.target.value); }}>{emps.map(e => <option key={e.slug} value={e.slug}>{e.nome}</option>)}</select></label>
          : <b className={marca ? 'vh' : ''}>{nome || 'Carregando…'}</b>}
        {marca && <img className="lat-logo-emp" src={marca.emp + '-claro.svg'} alt="" />}
        {painel && (marca ? <span className="lat-por"><span>por</span><img src={marca.construtora + '-claro.svg'} alt={painel.emp.construtora} /></span> : <small>{painel.emp.construtora}</small>)}
      </div>
      <nav className="lat-nav" aria-label="Seções">
        {ABAS.map(([id, n, i]) => <button key={id} className={aba === id ? 'ativa' : ''} aria-current={aba === id ? 'page' : undefined} onClick={() => setAba(id)}>{i}<span>{n}</span></button>)}
      </nav>
      <div className="lat-conta">
        {painel?.emp.pagina && <a className="lat-link" href={painel.emp.pagina} target="_blank" rel="noopener"><ExternalLink />Ver a página</a>}
        <div className="conta"><span className="email" title={email}>{email}</span>{sair && <button className="btn icone escuro" onClick={sair} aria-label="Sair" title="Sair"><LogOut /></button>}</div>
      </div>
    </aside>

    <div className="principal">
      <header className="topo-movel">
        <div className="tm-marcas"><img className="selo" src="/assets/marcas/spatial-selo.webp" alt="EME Spatial" width={36} height={36} />{marca ? <img className="tm-emp" src={marca.emp + '-claro.svg'} alt={nome} /> : <b>{nome || 'Carregando…'}</b>}</div>
        {sair && <button className="btn icone" onClick={sair} aria-label="Sair" title="Sair"><LogOut /></button>}
      </header>
      {demo && <p className="faixa-demo">Demonstração com números de exemplo. As mudanças ficam só nesta aba e somem ao recarregar.</p>}
      <main className="conteudo" id="conteudo">
        {marca && painel && aba === 'geral' && <div className="faixa-marca">
          <img className="fm-emp" src={marca.emp + '-escuro.svg'} alt={nome} />
          <span className="fm-sep" aria-hidden="true" />
          <div className="fm-cons"><small>Incorporação</small><img src={marca.construtora + '-escuro.svg'} alt={painel.emp.construtora} /></div>
          <div className="fm-cons fm-spatial"><small>Tecnologia e vendas digitais</small><Spatial claro={false} /></div>
        </div>}
        <div className="cabeca"><h1>{ABAS.find(a => a[0] === aba)![1]}</h1>{painel && <button className="btn fantasma" onClick={recarregar}><RefreshCw />Atualizar</button>}</div>
        {erro && <div className="aviso-erro" role="alert"><p>{erro}</p><button className="btn" onClick={recarregar}><RefreshCw />Tentar de novo</button></div>}
        {emps && !emps.length && <div className="vazio"><h2>Nenhum empreendimento liberado ainda</h2><p>Esta conta entrou, mas ainda não está ligada a um empreendimento. Peça à equipe Spatial para liberar o acesso de <b>{email}</b>.</p></div>}
        {!painel && !erro && emps?.length !== 0 && <Esqueleto />}
        {painel && aba === 'geral' && <Geral p={painel} irPara={setAba} />}
        {painel && aba === 'unidades' && <Unidades p={painel} mudou={recarregar} />}
        {painel && aba === 'desempenho' && <Desempenho p={painel} />}
        {painel && aba === 'contatos' && <Contatos p={painel} mudou={recarregar} />}
      </main>
    </div>

    <nav className="abas-movel" aria-label="Seções">
      {ABAS.map(([id, n, i]) => <button key={id} className={aba === id ? 'ativa' : ''} aria-current={aba === id ? 'page' : undefined} onClick={() => setAba(id)}>{i}<span>{n}</span></button>)}
    </nav>
  </div>;
}

function Esqueleto() {
  return <div className="esqueleto" aria-busy="true" aria-label="Carregando"><div className="largo" /><div /><div /><div className="alto" /></div>;
}

function Periodo({v, set}: {v: number; set: (n: number) => void}) {
  return <div className="segmento" role="group" aria-label="Período">
    {[7, 30, 90].map(n => <button key={n} aria-pressed={v === n} onClick={() => set(n)}>{n} dias</button>)}
  </div>;
}

function Kpi({rotulo, valor, detalhe, icone}: {rotulo: string; valor: ReactNode; detalhe?: ReactNode; icone?: ReactNode}) {
  return <div className="kpi">{icone && <span className="kpi-ico" aria-hidden="true">{icone}</span>}<dt>{rotulo}</dt><dd>{valor}</dd>{detalhe && <small>{detalhe}</small>}</div>;
}

function Colunas({serie, rotulo}: {serie: [string, number][]; rotulo: string}) {
  const maior = Math.max(1, ...serie.map(s => s[1]));
  const dm = (d: string) => d.split('-').reverse().slice(0, 2).join('/');
  return <figure className="grafico">
    <div className="colunas" role="img" aria-label={rotulo}>
      {serie.map(([d, v]) => <span key={d} style={{height: Math.max(2, 100 * v / maior) + '%'}} title={`${dm(d)}: ${v}`} />)}
    </div>
    {serie.length > 1 && <div className="eixo"><span>{dm(serie[0][0])}</span><span>{dm(serie[serie.length - 1][0])}</span></div>}
    <figcaption>{rotulo}</figcaption>
  </figure>;
}

// ---------- visão geral ----------
function Geral({p, irPara}: {p: Painel; irPara: (a: Aba) => void}) {
  const [periodo, setPeriodo] = useState(30);
  const u = resumoUnidades(p.unidades), v = valores(p.unidades), a = resumoAcessos(p.dias, periodo), d = desempenho(p.eventos, periodo);
  const ativos = p.contatos.filter(c => c.ativo).length;
  const topSec = d?.secoes.slice().sort((x, y) => y.ms / Math.max(1, y.n) - x.ms / Math.max(1, x.n))[0];
  return <div className="grade">
    <section className="bloco destaque largo">
      <div className="bloco-topo"><h2>Vendas</h2><button className="btn link claro" onClick={() => irPara('unidades')}>Atualizar unidades</button></div>
      <div className="vendas">
        <div className="anel" style={{'--p': u.pctVendido} as React.CSSProperties} role="img" aria-label={`${u.pctVendido}% vendido`}><b>{u.pctVendido}%</b><small>vendido</small></div>
        <dl className="numeros">
          <Kpi rotulo="Vendidas" valor={u.vendida} detalhe={v.vendido ? compactoPreco(v.vendido) : undefined} />
          <Kpi rotulo="Reservadas" valor={u.reservada} detalhe={v.reservado ? compactoPreco(v.reservado) : undefined} />
          <Kpi rotulo="Disponíveis" valor={u.disponivel} detalhe={v.disponivel ? compactoPreco(v.disponivel) + ' em estoque' : undefined} />
          <Kpi rotulo="Unidades" valor={u.total} detalhe={v.semValor ? `${v.semValor} sem valor` : 'todas com valor'} />
        </dl>
      </div>
      <div className="barra-vendas" aria-hidden="true">{(['vendida', 'reservada', 'bloqueada', 'disponivel'] as Status[]).map(s => <span key={s} className={'st-' + s} style={{flexGrow: u[s]}} />)}</div>
      <ul className="legenda">{(['vendida', 'reservada', 'disponivel', 'bloqueada'] as Status[]).map(s => <li key={s} className={'st-' + s}><i />{STATUS[s]}</li>)}</ul>
    </section>

    <section className="bloco largo">
      <div className="bloco-topo"><h2>Página do empreendimento</h2><Periodo v={periodo} set={setPeriodo} /></div>
      {!a ? <p className="nota">Os acessos ainda não estão disponíveis para este empreendimento.</p> : <>
        <dl className="numeros quatro">
          <Kpi rotulo="Visitas" valor={numero(a.visitas)} />
          <Kpi rotulo="Tempo médio" valor={d && d.sessoes ? duracao(d.tempoMedio) : '—'} />
          <Kpi rotulo="Cliques em contato" valor={numero(a.cliques)} detalhe={a.visitas ? `${(100 * a.cliques / a.visitas).toLocaleString('pt-BR', {maximumFractionDigits: 1})}% das visitas` : undefined} />
          <Kpi rotulo="Seção que mais prende" valor={topSec ? <span className="txt">{topSec.rotulo || topSec.alvo}</span> : '—'} detalhe={topSec ? duracao(topSec.ms / Math.max(1, topSec.n)) + ' em média' : undefined} />
        </dl>
        {a.janela.length ? <Colunas serie={a.janela.map(x => [x.day, x.visits])} rotulo={`Visitas por dia nos últimos ${periodo} dias · pessoas, sem robôs e prévias de link`} /> : <p className="nota">Nenhuma visita registrada neste período.</p>}
        <button className="btn link" onClick={() => irPara('desempenho')}>Ver desempenho por seção e imagem</button>
      </>}
    </section>

    <section className="bloco">
      <div className="bloco-topo"><h2>Quem recebe os leads</h2><button className="btn link" onClick={() => irPara('contatos')}>Editar</button></div>
      <p>{ativos === 0 ? 'Nenhum contato ativo: os cliques vão para o número fixo da página.' : ativos === 1 ? `Todos os cliques de WhatsApp vão para ${p.contatos.find(c => c.ativo)!.nome}.` : `Os cliques de WhatsApp se revezam entre ${ativos} contatos, um de cada vez.`}</p>
      <ul className="mini-contatos">{p.contatos.filter(c => c.ativo).slice(0, 4).map(c => <li key={c.id}><MessageCircle aria-hidden="true" /><b>{c.nome}</b><span>{formatarWhats(c.whatsapp)}</span></li>)}</ul>
      {p.cliquesWhats !== null && <p className="nota">{numero(p.cliquesWhats)} cliques no WhatsApp desde o início.</p>}
    </section>

    <section className="bloco">
      <h2>Últimas mudanças</h2>
      {p.historico.length ? <ol className="historico">
        {p.historico.slice(0, 6).map((h, i) => <li key={i}><b>Unidade {h.codigo}</b><span className={'tag st-' + h.para}>{STATUS[h.para]}</span><small>{data(h.em)}{h.por ? ' · ' + h.por : ''}</small></li>)}
      </ol> : <p className="nota">Nenhuma unidade mudou de situação ainda.</p>}
    </section>
  </div>;
}

// ---------- unidades ----------
function Unidades({p, mudou}: {p: Painel; mudou: () => void}) {
  const [filtro, setFiltro] = useState<Status | 'todas'>('todas'), [aberta, setAberta] = useState<Unidade | null>(null), [alvo, setFoco] = useState<string | null>('901');
  const temFachada = !!FACHADAS[p.emp.slug];
  const [vista, setVista] = useState<'predio' | 'lista'>(() => (localStorage.getItem('construtora:vista') as 'lista') || 'predio');
  useEffect(() => { localStorage.setItem('construtora:vista', vista); }, [vista]);
  const andares = [...new Set(p.unidades.map(u => u.andar ?? 0))].sort((a, b) => b - a);
  const r = resumoUnidades(p.unidades), v = valores(p.unidades);
  const visiveis = p.unidades.filter(u => filtro === 'todas' || u.status === filtro);
  const foco = temFachada ? (visiveis.find(u => u.codigo === alvo) ?? visiveis[0])?.codigo ?? null : alvo;
  return <div className="grade">
    <section className="bloco largo">
      <div className="bloco-topo">
        <div className="filtros" role="group" aria-label="Mostrar">
          {(['todas', 'disponivel', 'reservada', 'vendida', 'bloqueada'] as const).map(s => <button key={s} className={s === 'todas' ? '' : 'st-' + s} aria-pressed={filtro === s} onClick={() => setFiltro(s)}>{s !== 'todas' && <i aria-hidden="true" />}{s === 'todas' ? 'Todas' : STATUS[s]}<span>{s === 'todas' ? r.total : r[s]}</span></button>)}
        </div>
        <div className="segmento" role="group" aria-label="Ver como">
          <button aria-pressed={vista === 'predio'} onClick={() => setVista('predio')} aria-label="Ver como prédio" title="Prédio"><LayoutGrid /></button>
          <button aria-pressed={vista === 'lista'} onClick={() => setVista('lista')} aria-label="Ver como lista" title="Lista"><List /></button>
        </div>
      </div>
      {p.papel === 'consulta' && <p className="nota">Seu acesso é só de consulta. Para mudar unidades, peça a um gestor.</p>}

      <div className={temFachada ? 'unidades-layout' : ''}>
      {temFachada && <FachadaPredio slug={p.emp.slug} unidades={visiveis} foco={foco} setFoco={setFoco} abrir={setAberta} />}
      {vista === 'predio' ? <div className="predio">
        {andares.map(a => <div className="andar" key={a}>
          <span className="n-andar">{a === 13 ? 'Cob.' : a + 'º'}</span>
          {p.unidades.filter(u => (u.andar ?? 0) === a).map(u => {
            const apagada = filtro !== 'todas' && u.status !== filtro;
            return <button key={u.codigo} disabled={apagada} className={`unidade st-${u.status}${apagada ? ' apagada' : ''}${foco === u.codigo ? ' foco' : ''}`} onClick={() => setAberta(u)} onMouseEnter={() => setFoco(u.codigo)} onFocus={() => setFoco(u.codigo)} aria-label={`Unidade ${u.codigo}, ${STATUS[u.status]}${u.preco ? ', ' + formatarPreco(u.preco) : ''}`}>
              <span className="u-l1"><b>{u.codigo}</b><span className="u-st">{STATUS[u.status]}</span></span>
              <span className="u-l2">{u.preco ? compactoPreco(u.preco) : 'Sem valor'}</span>
            </button>;
          })}
        </div>)}
      </div> : <div className="tabela-rolo"><table className="tabela">
        <thead><tr><th scope="col">Unidade</th><th scope="col">Tipo</th><th scope="col" className="num">Área</th><th scope="col" className="num">Valor</th><th scope="col">Situação</th><th scope="col">Atualizado</th></tr></thead>
        <tbody>{visiveis.map(u => <tr key={u.codigo} className={foco === u.codigo ? 'foco' : ''} onClick={() => setAberta(u)} onMouseEnter={() => setFoco(u.codigo)}>
          <th scope="row"><button className="link-linha" onClick={e => { e.stopPropagation(); setAberta(u); }}>{u.codigo}</button></th>
          <td>{[u.tipo, u.final && 'final ' + u.final].filter(Boolean).join(' · ')}</td>
          <td className="num">{u.area ? u.area.toLocaleString('pt-BR') + ' m²' : '—'}</td>
          <td className="num">{formatarPreco(u.preco)}</td>
          <td><span className={'tag st-' + u.status}>{STATUS[u.status]}</span></td>
          <td className="sub">{data(u.atualizado)}</td>
        </tr>)}</tbody>
      </table></div>}
      </div>

      <dl className="resumo-valores">
        <div><dt>Vendido</dt><dd>{formatarPreco(v.vendido)}</dd></div>
        <div><dt>Reservado</dt><dd>{formatarPreco(v.reservado)}</dd></div>
        <div><dt>Em estoque</dt><dd>{formatarPreco(v.disponivel)}</dd></div>
      </dl>
      <p className="nota">Andares e finais a confirmar com a construtora. Valores e observações são internos: o site mostra só a situação. O registro de reserva não constitui compromisso de venda.</p>
    </section>
    {aberta && <EditarUnidade u={aberta} p={p} fechar={() => setAberta(null)} salvo={() => { setAberta(null); mudou(); }} />}
  </div>;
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
  const inicial = u.preco ? u.preco.toLocaleString('pt-BR', {minimumFractionDigits: 0, maximumFractionDigits: 2}) : '';
  const [status, setStatus] = useState<Status>(u.status), [obs, setObs] = useState(u.observacao || ''), [preco, setPreco] = useState(inicial);
  const [erroPreco, setErroPreco] = useState(''), [erro, setErro] = useState(''), [salvando, setSalvando] = useState(false);
  const pode = p.papel === 'gestor';
  const mudou = status !== u.status || obs !== (u.observacao || '') || preco !== inicial;
  async function enviar(e: FormEvent) {
    e.preventDefault();
    const valor = lerPreco(preco);
    if (valor === 'erro') { setErroPreco('Escreva só o valor, como 1.250.000.'); return; }
    setSalvando(true); setErro('');
    try { await salvarUnidade(p.emp.slug, u.codigo, status, obs.trim() || null, valor); salvo(); } catch (x) { setErro((x as Error).message); setSalvando(false); }
  }
  return <Dialogo titulo={`Unidade ${u.codigo}`} fechar={fechar}>
    <p className="sub">{[u.tipo, u.final && 'Final ' + u.final, u.andar && (u.andar === 13 ? 'cobertura' : u.andar + 'º andar'), u.area && u.area.toLocaleString('pt-BR') + ' m²'].filter(Boolean).join(' · ')}</p>
    <form onSubmit={enviar} noValidate>
      <fieldset disabled={!pode}>
        <legend>Situação</legend>
        <div className="opcoes">
          {(Object.keys(STATUS) as Status[]).map(s => <label key={s} className={'opcao st-' + s}><input type="radio" name="status" checked={status === s} onChange={() => setStatus(s)} />{STATUS[s]}</label>)}
        </div>
        <label>Valor de venda <span className="opc">(interno, não aparece no site)</span>
          <span className="campo-moeda"><span aria-hidden="true">R$</span><input inputMode="decimal" value={preco} aria-invalid={!!erroPreco} aria-describedby={erroPreco ? 'preco-erro' : undefined}
            onChange={e => { setPreco(e.target.value); setErroPreco(''); }} onBlur={() => { const v = lerPreco(preco); if (v === 'erro') setErroPreco('Escreva só o valor, como 1.250.000.'); else setPreco(v === null ? '' : v.toLocaleString('pt-BR', {maximumFractionDigits: 2})); }} placeholder="1.250.000" /></span>
          {erroPreco && <span className="erro" id="preco-erro">{erroPreco}</span>}
        </label>
        <label>Observação interna <span className="opc">(opcional)</span><textarea rows={2} maxLength={280} value={obs} onChange={e => setObs(e.target.value)} placeholder="Ex.: reserva até 20/12" /></label>
      </fieldset>
      <p className="nota">Última mudança {data(u.atualizado)}{u.atualizado_por ? ' por ' + u.atualizado_por : ''}.</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes">
        <button type="button" className="btn" onClick={fechar}>{pode ? 'Cancelar' : 'Fechar'}</button>
        {pode && <button className="btn primario" disabled={salvando || !mudou}>{salvando ? 'Salvando…' : 'Salvar unidade'}</button>}
      </div>
    </form>
  </Dialogo>;
}

// ---------- desempenho ----------
function Ranking({linhas, total, metrica, vazio, rotulo}: {linhas: Linha[]; total: number; metrica: (l: Linha) => ReactNode; vazio: string; rotulo: (l: Linha) => string}) {
  if (!linhas.length) return <p className="nota">{vazio}</p>;
  const maior = Math.max(1, ...linhas.map(l => l.n));
  return <ol className="ranking">
    {linhas.map((l, i) => <li key={l.alvo}>
      <span className="r-pos">{i + 1}</span>
      <div className="r-corpo">
        <div className="r-linha"><span className="r-nome">{rotulo(l)}</span><span className="r-val">{metrica(l)}</span></div>
        <span className="r-barra" aria-hidden="true"><i style={{width: (total ? Math.min(100, 100 * l.n / total) : 100 * l.n / maior) + '%'}} /></span>
      </div>
    </li>)}
  </ol>;
}

function Desempenho({p}: {p: Painel}) {
  const [periodo, setPeriodo] = useState(30), [ordem, setOrdem] = useState<'alcance' | 'tempo'>('alcance');
  const d = desempenho(p.eventos, periodo), a = resumoAcessos(p.dias, periodo);
  if (!d) return <div className="vazio"><h2>Desempenho ainda indisponível</h2><p>Não foi possível ler os números da página agora. Use Atualizar ou tente mais tarde.</p></div>;
  const secoes = ordem === 'alcance' ? d.secoes : d.secoes.slice().sort((x, y) => y.ms / Math.max(1, y.n) - x.ms / Math.max(1, x.n));
  const cliquesContato = d.cliques.filter(c => /whats|corretor|agendar|contato|falar/i.test(c.rotulo + c.alvo)).reduce((s, c) => s + c.n, 0);
  const nomeSec = (alvo: string) => d.secoes.find(s => s.alvo === alvo.split(':')[0])?.rotulo;
  if (!d.sessoes) return <>
    <div className="cabeca-2"><Periodo v={periodo} set={setPeriodo} /></div>
    <div className="vazio"><h2>Ainda sem visitas medidas neste período</h2><p>A medição por seção, imagem e clique começou em 13/12/2026. Os números aparecem aqui conforme as pessoas visitam a página; cada visita entra quando a pessoa sai ou troca de aba.</p>{p.emp.pagina && <a className="btn" href={p.emp.pagina} target="_blank" rel="noopener"><ExternalLink />Abrir a página</a>}</div>
  </>;
  return <div className="grade">
    <div className="cabeca-2 largo"><Periodo v={periodo} set={setPeriodo} /></div>
    <section className="bloco largo">
      <dl className="numeros quatro">
        <Kpi icone={<Activity />} rotulo="Visitas medidas" valor={numero(d.sessoes)} detalhe={a ? `${numero(a.visitas)} visitas no total` : undefined} />
        <Kpi icone={<Timer />} rotulo="Tempo médio na página" valor={duracao(d.tempoMedio)} />
        <Kpi icone={<ImageIcon />} rotulo="Imagens ampliadas" valor={numero(d.imagens.reduce((s, i) => s + i.n, 0))} detalhe={`${(d.imagens.reduce((s, i) => s + i.n, 0) / d.sessoes).toLocaleString('pt-BR', {maximumFractionDigits: 1})} por visita`} />
        <Kpi icone={<MousePointerClick />} rotulo="Cliques em contato" valor={numero(cliquesContato)} detalhe={`${pct(cliquesContato, d.sessoes)}% das visitas`} />
      </dl>
      {d.porDia.length > 1 && <Colunas serie={d.porDia} rotulo="Visitas medidas por dia" />}
    </section>

    <section className="bloco largo">
      <div className="bloco-topo"><div><h2>Seções da página</h2><p className="sub">Quantas visitas chegaram a cada seção e quanto tempo ficaram nela.</p></div>
        <div className="segmento" role="group" aria-label="Ordenar">
          <button aria-pressed={ordem === 'alcance'} onClick={() => setOrdem('alcance')}>Mais vistas</button>
          <button aria-pressed={ordem === 'tempo'} onClick={() => setOrdem('tempo')}>Mais tempo</button>
        </div>
      </div>
      <Ranking linhas={secoes} total={d.sessoes} rotulo={l => l.rotulo || l.alvo} vazio="Nenhuma seção registrada no período."
        metrica={l => <><b>{pct(l.n, d.sessoes)}%</b> das visitas · <b>{duracao(l.ms / Math.max(1, l.n))}</b> em média</>} />
    </section>

    <section className="bloco">
      <h2>Imagens mais vistas</h2>
      <p className="sub">Fotos ampliadas na galeria e tempo olhando cada uma.</p>
      <Ranking linhas={d.imagens.slice(0, 12)} total={0} rotulo={l => l.rotulo || l.alvo} vazio="Ninguém ampliou uma imagem no período."
        metrica={l => <><b>{numero(l.n)}</b>× · {duracao(l.ms / Math.max(1, l.n))}</>} />
    </section>

    <section className="bloco">
      <h2>Cliques</h2>
      <p className="sub">Botões e links mais tocados, com a seção onde estão.</p>
      <Ranking linhas={d.cliques.slice(0, 12)} total={0} rotulo={l => l.rotulo || l.alvo} vazio="Nenhum clique registrado no período."
        metrica={l => <><b>{numero(l.n)}</b>{nomeSec(l.alvo) ? <span className="r-onde"> · {nomeSec(l.alvo)}</span> : null}</>} />
    </section>

    <section className="bloco">
      <h2>De onde vêm</h2>
      <Ranking linhas={d.origens} total={d.sessoes} rotulo={l => ORIGEM[l.rotulo] || l.rotulo} vazio="Sem origem registrada." metrica={l => <b>{pct(l.n, d.sessoes)}%</b>} />
    </section>
    <section className="bloco">
      <h2><Smartphone className="inline" aria-hidden="true" />Aparelho</h2>
      <Ranking linhas={d.aparelhos} total={d.sessoes} rotulo={l => l.rotulo === 'celular' ? 'Celular e tablet' : 'Computador'} vazio="Sem aparelho registrado." metrica={l => <b>{pct(l.n, d.sessoes)}%</b>} />
      <p className="nota">Sem nome, telefone ou endereço de ninguém: a página manda só somas de tempo e de cliques.</p>
    </section>
  </div>;
}

// ---------- contatos ----------
function Contatos({p, mudou}: {p: Painel; mudou: () => void}) {
  const [editando, setEditando] = useState<Contato | 'novo' | null>(null), [removendo, setRemovendo] = useState<Contato | null>(null), [erro, setErro] = useState('');
  const pode = p.papel === 'gestor';
  async function alternar(c: Contato) {
    setErro('');
    try { await salvarContato(p.emp.slug, {...c, ativo: !c.ativo}); mudou(); } catch (x) { setErro((x as Error).message); }
  }
  return <div className="grade"><section className="bloco largo">
    <div className="bloco-topo"><div><h2>Quem recebe os leads</h2><p className="sub">Quem clica em “Falar com um corretor” na página cai no WhatsApp de um destes contatos. Com mais de um ativo, eles se revezam: um clique para cada.</p></div>
      {pode && <button className="btn primario" onClick={() => setEditando('novo')}><Plus />Adicionar contato</button>}</div>
    {erro && <p className="erro" role="alert">{erro}</p>}
    {p.contatos.length ? <ul className="contatos">
      {p.contatos.map(c => <li key={c.id} className={c.ativo ? '' : 'inativo'}>
        <span className="avatar" aria-hidden="true">{c.nome.trim()[0]?.toUpperCase()}</span>
        <div className="c-info"><b>{c.nome}</b><span>{formatarWhats(c.whatsapp)}{c.email ? ' · ' + c.email : ''}</span></div>
        <label className="chave"><input type="checkbox" role="switch" checked={c.ativo} disabled={!pode} onChange={() => alternar(c)} /><span>{c.ativo ? 'Recebendo' : 'Pausado'}</span></label>
        {pode && <div className="c-acoes"><button className="btn icone" onClick={() => setEditando(c)} aria-label={`Editar ${c.nome}`} title="Editar"><Pencil /></button>
        <button className="btn icone" onClick={() => setRemovendo(c)} aria-label={`Remover ${c.nome}`} title="Remover"><Trash2 /></button></div>}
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
  </section></div>;
}

function EditarContato({c, p, fechar, salvo}: {c: Contato | null; p: Painel; fechar: () => void; salvo: () => void}) {
  const [nome, setNome] = useState(c?.nome || ''), [whats, setWhats] = useState(c ? formatarWhats(c.whatsapp) : ''), [email, setEmail] = useState(c?.email || '');
  const [erros, setErros] = useState<Record<string, string>>({}), [erro, setErro] = useState(''), [salvando, setSalvando] = useState(false);
  const regra = (campo: string) => campo === 'nome' ? (nome.trim() ? '' : 'Escreva o nome de quem atende.')
    : campo === 'whats' ? (normalizarWhats(whats) ? '' : 'Use DDD e número, como (48) 99159-0915.')
    : (email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) ? 'Confira o e-mail, ou deixe em branco.' : '');
  const checar = (campo: string) => setErros(e => { const m = regra(campo); const r = {...e}; if (m) r[campo] = m; else delete r[campo]; return r; });
  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    const todos: Record<string, string> = {};
    for (const k of ['nome', 'whats', 'email']) { const m = regra(k); if (m) todos[k] = m; }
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
