import {StrictMode, useCallback, useEffect, useRef, useState} from 'react';
import type {FormEvent, ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import type {User} from '@supabase/supabase-js';
import {Activity, Building2, CheckCircle2, Download, ExternalLink, FileText, Film, FolderOpen, Layers, Palette, Wallet, Image as ImageIcon, LayoutGrid, LayoutDashboard, List, LogOut, MessageCircle, MousePointerClick, Pencil, Plus, RefreshCw, Smartphone, Timer, Trash2, Users, X} from 'lucide-react';
import {FORMA, REPASSE, STATUS, financas, linkMaterial, materiaisDoSite, salvarFinanceiro, salvarVenda, tamanho, carregarPainel, compactoPreco, demo, desempenho, duracao, formatarPreco, formatarWhats, lerPreco, listarEmpreendimentos, normalizarWhats, removerContato, resumoAcessos, resumoUnidades, salvarContato, salvarUnidade, supabase, valores} from './dados';
import type {Contato, Empreendimento, Forma, Linha, Material, Painel, Repasse, Status, Unidade, Venda} from './dados';
import {FACHADAS, FachadaPredio} from './fachada';
import {divulgacao, type Divulgacao} from './dados';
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
type Aba = 'geral' | 'unidades' | 'financeiro' | 'desempenho' | 'materiais' | 'contatos';
const ABAS: [Aba, string, ReactNode][] = [['geral', 'Visão geral', <LayoutDashboard key="g" />], ['unidades', 'Unidades', <Building2 key="u" />], ['financeiro', 'Financeiro', <Wallet key="f" />], ['desempenho', 'Desempenho', <Activity key="d" />], ['materiais', 'Materiais', <FolderOpen key="m" />], ['contatos', 'Contatos', <Users key="c" />]];

const CURTO: Partial<Record<Aba, string>> = {geral: 'Início', desempenho: 'Acessos'};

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
        {painel && aba === 'financeiro' && <Financeiro p={painel} mudou={recarregar} />}
        {painel && aba === 'materiais' && <Materiais p={painel} />}
        {painel && aba === 'contatos' && <Contatos p={painel} mudou={recarregar} />}
      </main>
    </div>

    <nav className="abas-movel" aria-label="Seções">
      {ABAS.map(([id, n, i]) => <button key={id} className={aba === id ? 'ativa' : ''} aria-current={aba === id ? 'page' : undefined} onClick={() => setAba(id)}>{i}<span>{CURTO[id] || n}</span></button>)}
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
    {!demo && p.emp.slug==='residencial-atlantico' && p.papel==='gestor' && <AcessoSofia p={p}/>}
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

function AcessoSofia({p}: {p:Painel}) {
  const [aberto, abrir] = useState(false);
  const [atual, atualizar] = useState<Divulgacao|null>(null);
  const [precos, selecionar] = useState<Record<string,number>>({});
  const [destino, escolher] = useState('');
  const [erro, falhou] = useState(''), [aviso, avisar] = useState('');
  const [ocupado, aguardar] = useState(false);
  const livres = p.unidades.filter(u=>u.status==='disponivel' && u.preco);
  const ativos = p.contatos.filter(c=>c.ativo);
  const n = Object.keys(precos).length;
  async function executar(modo:string) {
    aguardar(true); falhou(''); avisar('');
    try {
      const d = await divulgacao(modo,{precos,contatoId:destino,confirmar:modo==='publicar'});
      atualizar(d);
      if (modo==='painel') {
        const valida = d.ate>Date.now();
        selecionar(valida?Object.fromEntries(livres.filter(u=>d.precos[u.codigo]===u.preco).map(u=>[u.codigo,u.preco!])):{});
        escolher(valida && ativos.some(c=>c.id===d.contato?.id)?d.contato!.id:'');
      } else {
        avisar(modo==='retirar'?'Divulgação retirada. A Sofia voltou ao contato padrão.':'Seleção publicada até '+data(new Date(d.ate).toISOString())+'.');
        abrir(false);
      }
    } catch(e) { falhou((e as Error).message); } finally { aguardar(false); }
  }
  return <section className="bloco largo">
    <div className="bloco-topo"><h2>Atendimento da Sofia</h2><button className="btn" onClick={()=>{atualizar(null); abrir(true); void executar('painel');}}>Preços e WhatsApp</button></div>
    <p className="nota" role="status">{aviso || 'A Sofia consulta a disponibilidade no mapa. Escolha quais valores e qual contato podem aparecer no chat.'}</p>
    {aberto && <Dialogo titulo="Preços e WhatsApp" fechar={()=>{if(!ocupado) abrir(false);}}>
      {ocupado && <p role="status">Aguarde…</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {atual && <form onSubmit={e=>{e.preventDefault(); void executar('publicar');}}>
        <p className="nota">{atual.ate>Date.now()?'Divulgação ativa até '+data(new Date(atual.ate).toISOString())+'.':'Nenhuma divulgação ativa.'} A publicação substitui a seleção anterior por 24 horas. Editar uma unidade ou contato retira esse item do chat.</p>
        <label>WhatsApp do corretor<select disabled={ocupado} value={destino} onChange={e=>escolher(e.target.value)}>
          <option value="">Equipe comercial · (48) 99643-9567</option>
          {ativos.map(c=><option key={c.id} value={c.id}>{c.nome} · {formatarWhats(c.whatsapp)}</option>)}
        </select></label>
        <fieldset disabled={ocupado}><legend>Unidades com preço autorizado</legend>
          {livres.length===0?<p className="nota">Cadastre o valor de venda nas unidades disponíveis para poder selecioná-las.</p>:
          <div className="sofia-valores">{livres.map(u=><label key={u.codigo}>
            <input type="checkbox" checked={!!precos[u.codigo]} onChange={e=>{
              const v={...precos}; if(e.target.checked) v[u.codigo]=u.preco!; else delete v[u.codigo]; selecionar(v);
            }}/>{u.codigo}<span>{formatarPreco(u.preco)}</span></label>)}</div>}
        </fieldset>
        <p className="nota">Somente os valores selecionados e o contato escolhido ficarão públicos. Observações e dados de venda continuam privados.</p>
        <div className="acoes">{atual.ate>Date.now() && <button className="btn perigo" disabled={ocupado} type="button" onClick={()=>void executar('retirar')}>Retirar divulgação</button>}
          <button className="btn primario" disabled={ocupado || (!n && !destino)}>{n?'Publicar seleção por 24 h':'Publicar contato por 24 h'}</button></div>
      </form>}
    </Dialogo>}
  </section>;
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
        <label>Valor de venda <span className="opc">{p.emp.slug==='residencial-atlantico'?'(interno até ser liberado para a Sofia)':'(interno, não aparece no site)'}</span>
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

// ---------- financeiro ----------
const moeda = (v: number) => formatarPreco(v);
const pctTxt = (v: number) => (100 * v).toLocaleString('pt-BR', {maximumFractionDigits: 1}) + '%';
const dataCurta = (d: string | null) => d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '—';
const REPASSE_ORDEM: Repasse[] = ['aguardando', 'em_analise', 'assinado', 'liberado'];

function Financeiro({p, mudou}: {p: Painel; mudou: () => void}) {
  const [venda, setVenda] = useState<Unidade | null>(null), [param, setParam] = useState(false);
  if (p.papel !== 'gestor') return <div className="vazio"><h2>O financeiro é só para gestores</h2><p>Vendas, repasses, comissões e margem ficam visíveis para quem gerencia o empreendimento. Peça acesso a um gestor da construtora.</p></div>;
  if (!p.vendas || !p.financeiro) return <div className="vazio"><h2>Financeiro indisponível agora</h2><p>Não conseguimos ler os dados financeiros. Toque em Atualizar; se continuar, fale com a equipe Spatial.</p></div>;
  const f = financas(p);
  const pv = f.potencial || 1;
  return <div className="grade">
    <section className="bloco destaque largo">
      <div className="bloco-topo"><h2>VGV do empreendimento</h2><button className="btn link claro" onClick={() => setParam(true)}>Custo e comissão</button></div>
      <dl className="numeros quatro">
        <Kpi rotulo="VGV total" valor={compactoPreco(f.potencial)} detalhe={f.semValor ? `${f.semValor} unidade(s) sem valor` : 'vendido + reservado + estoque'} />
        <Kpi rotulo="Vendido" valor={compactoPreco(f.vendido)} detalhe={`${f.vendidas.length} unidades · ${pctTxt(f.vendido / pv)} do VGV`} />
        <Kpi rotulo="Ticket médio" valor={f.ticket ? compactoPreco(f.ticket) : '—'} detalhe="por unidade vendida" />
        <Kpi rotulo="Margem projetada" valor={f.margem === null ? '—' : pctTxt(f.margem)} detalhe={f.resultado === null ? 'informe o custo total' : 'resultado ' + compactoPreco(f.resultado)} />
      </dl>
      <div className="barra-vgv" aria-hidden="true"><span className="st-vendida" style={{flexGrow: f.vendido}} /><span className="st-reservada" style={{flexGrow: f.reservado}} /><span className="st-disponivel" style={{flexGrow: f.estoque}} /></div>
      <ul className="legenda claro"><li className="st-vendida"><i />Vendido {moeda(f.vendido)}</li><li className="st-reservada"><i />Reservado {moeda(f.reservado)}</li><li className="st-disponivel"><i />Em estoque {moeda(f.estoque)}</li></ul>
    </section>

    <section className="bloco">
      <h2>Repasses</h2>
      <dl className="numeros dois">
        <Kpi rotulo="Liberado" valor={compactoPreco(f.liberado)} detalhe={`${f.porRepasse('liberado').length} de ${f.repasses.length} unidades`} />
        <Kpi rotulo="A receber" valor={compactoPreco(f.aReceber)} detalhe="vendas ainda sem repasse liberado" />
      </dl>
      <ol className="funil">{REPASSE_ORDEM.map(r => { const l = f.porRepasse(r); return <li key={r} className={'rp-' + r}><b>{l.length}</b><span>{REPASSE[r]}</span></li>; })}</ol>
    </section>

    <section className="bloco">
      <h2>Comissões</h2>
      <dl className="numeros dois">
        <Kpi rotulo="Sobre o vendido" valor={compactoPreco(f.comVendida)} detalhe={`padrão ${f.padrao.toLocaleString('pt-BR')}%`} />
        <Kpi rotulo="A pagar" valor={compactoPreco(f.comAPagar)} detalhe={`pago ${compactoPreco(f.comPaga)}`} />
      </dl>
      <p className="nota">Se vender todo o estoque na tabela, as comissões somam {compactoPreco(f.comEstimada)}.</p>
    </section>

    <section className="bloco largo">
      <div className="bloco-topo"><div><h2>Vendas</h2><p className="sub">Toque numa venda para lançar valor fechado, forma de pagamento, repasse e comissão.</p></div></div>
      {f.vendidas.length === 0 ? <div className="vazio-mini"><p>Nenhuma unidade vendida ainda. Quando marcar uma unidade como vendida em Unidades, ela aparece aqui.</p></div> :
      <div className="tabela-rolo"><table className="tabela">
        <thead><tr><th scope="col">Unidade</th><th scope="col">Data</th><th scope="col" className="num">Valor</th><th scope="col">Pagamento</th><th scope="col">Repasse</th><th scope="col" className="num">Comissão</th></tr></thead>
        <tbody>{f.vendidas.map(({u, v, valor, comissao}) => <tr key={u.codigo} onClick={() => setVenda(u)}>
          <th scope="row"><button className="link-linha" onClick={e => { e.stopPropagation(); setVenda(u); }}>{u.codigo}</button></th>
          <td className="sub">{dataCurta(v?.data ?? null)}</td>
          <td className="num">{valor ? moeda(valor) : '—'}{!v?.valor && valor ? <small className="sub bloco-txt">valor de tabela</small> : null}</td>
          <td>{v ? FORMA[v.forma] : <span className="sub">Lançar</span>}</td>
          <td><span className={'tag rp-' + (v?.repasse ?? 'aguardando')}>{REPASSE[v?.repasse ?? 'aguardando']}</span></td>
          <td className="num">{moeda(comissao)}{v?.comissao_paga && <CheckCircle2 className="pago" aria-label="paga" />}</td>
        </tr>)}</tbody>
      </table></div>}
      <p className="nota">Margem projetada = VGV total menos custo total e comissões estimadas, sobre o VGV. Sem impostos e despesas de venda além da comissão. Valores internos: não aparecem no site.</p>
    </section>
    {venda && <EditarVenda u={venda} v={p.vendas.find(x => x.codigo === venda.codigo)} padrao={f.padrao} p={p} fechar={() => setVenda(null)} salvo={() => { setVenda(null); mudou(); }} />}
    {param && <EditarParametros p={p} fechar={() => setParam(false)} salvo={() => { setParam(false); mudou(); }} />}
  </div>;
}

function CampoMoeda({rotulo, valor, set, erro, id, falhou}: {rotulo: ReactNode; valor: string; set: (v: string) => void; erro: string; id: string; falhou?: (m: string) => void}) {
  return <label>{rotulo}
    <span className="campo-moeda"><span aria-hidden="true">R$</span><input inputMode="decimal" value={valor} aria-invalid={!!erro} aria-describedby={erro ? id : undefined}
      onChange={e => set(e.target.value)} onBlur={() => { const v = lerPreco(valor); if (v === 'erro') falhou?.('Escreva só o valor, como 1.250.000.'); else set(v === null ? '' : v.toLocaleString('pt-BR', {maximumFractionDigits: 2})); }} placeholder="1.250.000" /></span>
    {erro && <span className="erro" id={id}>{erro}</span>}
  </label>;
}
const txtMoeda = (v: number | null | undefined) => v ? v.toLocaleString('pt-BR', {maximumFractionDigits: 2}) : '';
const lerPct = (t: string): number | null | 'erro' => { const s = t.trim().replace('%', '').replace(',', '.'); if (!s) return null; const n = Number(s); return Number.isFinite(n) && n >= 0 && n <= 20 ? n : 'erro'; };

function EditarVenda({u, v, padrao, p, fechar, salvo}: {u: Unidade; v?: Venda; padrao: number; p: Painel; fechar: () => void; salvo: () => void}) {
  const [valor, setValor] = useState(txtMoeda(v?.valor ?? u.preco)), [dataV, setData] = useState(v?.data || ''), [forma, setForma] = useState<Forma>(v?.forma || 'financiamento');
  const [repasse, setRepasse] = useState<Repasse>(v?.repasse || 'aguardando'), [rValor, setRValor] = useState(txtMoeda(v?.repasse_valor)), [rData, setRData] = useState(v?.repasse_data || '');
  const [pctC, setPct] = useState(v?.comissao_pct?.toLocaleString('pt-BR') ?? ''), [paga, setPaga] = useState(v?.comissao_paga || false), [obs, setObs] = useState(v?.observacao || '');
  const [erros, setErros] = useState<Record<string, string>>({}), [erro, setErro] = useState(''), [salvando, setSalvando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    const a = lerPreco(valor), b = lerPreco(rValor), c = lerPct(pctC), es: Record<string, string> = {};
    if (a === 'erro') es.valor = 'Escreva só o valor, como 1.250.000.';
    if (b === 'erro') es.rvalor = 'Escreva só o valor, como 875.000.';
    if (c === 'erro') es.pct = 'Use um número de 0 a 20, como 5 ou 4,5.';
    setErros(es); if (Object.keys(es).length) return;
    setSalvando(true); setErro('');
    try {
      await salvarVenda(p.emp.slug, {codigo: u.codigo, valor: a as number | null, data: dataV || null, forma, repasse, repasse_valor: repasse === 'nao_se_aplica' ? null : b as number | null, repasse_data: repasse === 'nao_se_aplica' ? null : rData || null, comissao_pct: c as number | null, comissao_paga: paga, observacao: obs.trim() || null});
      salvo();
    } catch (x) { setErro((x as Error).message); setSalvando(false); }
  }
  return <Dialogo titulo={`Venda da unidade ${u.codigo}`} fechar={fechar}>
    <p className="sub">Sem dados do comprador: só os números da venda.</p>
    <form onSubmit={enviar} noValidate>
      <div className="duas">
        <CampoMoeda rotulo="Valor fechado" valor={valor} set={x => { setValor(x); setErros({...erros, valor: ''}); }} erro={erros.valor || ''} id="v-erro" falhou={m => setErros(x => ({...x, valor: m}))} />
        <label>Data da venda<input type="date" value={dataV} onChange={e => setData(e.target.value)} /></label>
      </div>
      <label>Forma de pagamento<select value={forma} onChange={e => { const f = e.target.value as Forma; setForma(f); if (f !== 'financiamento' && repasse === 'aguardando') setRepasse('nao_se_aplica'); if (f === 'financiamento' && repasse === 'nao_se_aplica') setRepasse('aguardando'); }}>
        {(Object.keys(FORMA) as Forma[]).map(k => <option key={k} value={k}>{FORMA[k]}</option>)}</select></label>
      <fieldset>
        <legend>Repasse do banco</legend>
        <div className="opcoes">{(Object.keys(REPASSE) as Repasse[]).map(r => <label key={r} className="opcao"><input type="radio" name="repasse" checked={repasse === r} onChange={() => setRepasse(r)} />{REPASSE[r]}</label>)}</div>
        {repasse !== 'nao_se_aplica' && <div className="duas">
          <CampoMoeda rotulo={<>Valor repassado <span className="opc">(opcional)</span></>} valor={rValor} set={x => { setRValor(x); setErros({...erros, rvalor: ''}); }} erro={erros.rvalor || ''} id="rv-erro" falhou={m => setErros(x => ({...x, rvalor: m}))} />
          <label>Data do repasse <span className="opc">(opcional)</span><input type="date" value={rData} onChange={e => setRData(e.target.value)} /></label>
        </div>}
      </fieldset>
      <div className="duas">
        <label>Comissão (%)<input inputMode="decimal" value={pctC} placeholder={padrao.toLocaleString('pt-BR') + ' (padrão)'} aria-invalid={!!erros.pct} aria-describedby={erros.pct ? 'pct-erro' : undefined} onChange={e => { setPct(e.target.value); setErros({...erros, pct: ''}); }} onBlur={() => { if (lerPct(pctC) === 'erro') setErros(x => ({...x, pct: 'Use um número de 0 a 20, como 5 ou 4,5.'})); }} />{erros.pct && <span className="erro" id="pct-erro">{erros.pct}</span>}</label>
        <label className="marcar"><input type="checkbox" checked={paga} onChange={e => setPaga(e.target.checked)} />Comissão já paga</label>
      </div>
      <label>Observação interna <span className="opc">(opcional)</span><textarea rows={2} maxLength={280} value={obs} onChange={e => setObs(e.target.value)} placeholder="Ex.: parcelas mensais até a entrega" /></label>
      {v?.atualizado && <p className="nota">Última mudança {data(v.atualizado)}{v.atualizado_por ? ' por ' + v.atualizado_por : ''}.</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes"><button type="button" className="btn" onClick={fechar}>Cancelar</button><button className="btn primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar venda'}</button></div>
    </form>
  </Dialogo>;
}

function EditarParametros({p, fechar, salvo}: {p: Painel; fechar: () => void; salvo: () => void}) {
  const [custo, setCusto] = useState(txtMoeda(p.financeiro!.custo_total)), [pctC, setPct] = useState(p.financeiro!.comissao_padrao.toLocaleString('pt-BR'));
  const [erros, setErros] = useState<Record<string, string>>({}), [erro, setErro] = useState(''), [salvando, setSalvando] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    const a = lerPreco(custo), c = lerPct(pctC), es: Record<string, string> = {};
    if (a === 'erro') es.custo = 'Escreva só o valor, como 21.500.000.';
    if (c === 'erro' || c === null) es.pct = 'Use um número de 0 a 20, como 5.';
    setErros(es); if (Object.keys(es).length) return;
    setSalvando(true); setErro('');
    try { await salvarFinanceiro(p.emp.slug, {custo_total: a as number | null, comissao_padrao: c as number}); salvo(); } catch (x) { setErro((x as Error).message); setSalvando(false); }
  }
  return <Dialogo titulo="Custo e comissão" fechar={fechar}>
    <form onSubmit={enviar} noValidate>
      <CampoMoeda rotulo={<>Custo total do empreendimento <span className="opc">(terreno, obra e despesas)</span></>} valor={custo} set={x => { setCusto(x); setErros({...erros, custo: ''}); }} erro={erros.custo || ''} id="c-erro" falhou={m => setErros(x => ({...x, custo: m}))} />
      <label>Comissão padrão (%)<input inputMode="decimal" value={pctC} aria-invalid={!!erros.pct} aria-describedby={erros.pct ? 'pp-erro' : undefined} onChange={e => { setPct(e.target.value); setErros({...erros, pct: ''}); }} onBlur={() => { if (lerPct(pctC) === 'erro') setErros(x => ({...x, pct: 'Use um número de 0 a 20, como 5 ou 4,5.'})); }} />{erros.pct && <span className="erro" id="pp-erro">{erros.pct}</span>}</label>
      <p className="nota">A comissão padrão vale para vendas sem percentual próprio e para a projeção do estoque.</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes"><button type="button" className="btn" onClick={fechar}>Cancelar</button><button className="btn primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button></div>
    </form>
  </Dialogo>;
}

// ---------- materiais ----------
const ICONES: Record<string, ReactNode> = {Imagens: <ImageIcon />, Vídeos: <Film />, Plantas: <Layers />, Logos: <Palette />, Documentos: <FileText />, Arquivos: <FolderOpen />};
function Materiais({p}: {p: Painel}) {
  const todos = [...(p.materiais || []), ...materiaisDoSite(p.emp.slug)];
  const cats = ['Todos', ...['Imagens', 'Vídeos', 'Plantas', 'Logos', 'Documentos', 'Arquivos'].filter(c => todos.some(m => m.categoria === c))];
  const [cat, setCat] = useState('Todos'), [abrindo, setAbrindo] = useState(''), [erro, setErro] = useState('');
  const lista = todos.filter(m => cat === 'Todos' || m.categoria === cat);
  async function abrir(m: Material, baixar: boolean) {
    setErro('');
    const aba = !baixar && m.origem === 'portal' ? window.open('', '_blank') : null;
    try {
      setAbrindo(m.id);
      const url = m.url || await linkMaterial(m.id);
      if (baixar) { const a = document.createElement('a'); a.href = url; a.download = m.arquivo; a.click(); }
      else if (aba) aba.location.href = url; else window.open(url, '_blank', 'noopener');
    } catch (x) { aba?.close(); setErro((x as Error).message); } finally { setAbrindo(''); }
  }
  return <div className="grade">
    <section className="bloco largo">
      <div className="bloco-topo">
        <div className="filtros" role="group" aria-label="Mostrar">{cats.map(c => <button key={c} aria-pressed={cat === c} onClick={() => setCat(c)}>{c}<span>{c === 'Todos' ? todos.length : todos.filter(m => m.categoria === c).length}</span></button>)}</div>
      </div>
      <p className="sub">Tudo o que a equipe Spatial anexa ao projeto no portal aparece aqui, junto com as imagens, plantas e filmes da página.{p.materiais === null && ' Os anexos do portal não carregaram agora; toque em Atualizar.'}</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {lista.length === 0 ? <div className="vazio-mini"><p>Nenhum material nesta categoria.</p></div> :
      <ul className="materiais">{lista.map(m => <li key={m.id} className="material">
        <div className={'mt-capa' + (m.categoria === 'Logos' ? ' logo' : m.categoria === 'Plantas' ? ' planta' : '')}>
          {m.url && m.categoria !== 'Vídeos' ? <img src={m.url} alt="" loading="lazy" /> : m.capa ? <img src={m.capa} alt="" loading="lazy" /> : <span className="mt-ico" aria-hidden="true">{ICONES[m.categoria] || <FileText />}</span>}
          {m.origem === 'portal' && <span className="mt-novo">Anexo do portal</span>}
        </div>
        <div className="mt-info"><b>{m.nome}</b><small>{[m.categoria, m.setor !== 'Marketing' && m.setor, tamanho(m.tamanho), m.criado && new Date(m.criado).toLocaleDateString('pt-BR')].filter(Boolean).join(' · ')}</small></div>
        <div className="mt-acoes">
          <button className="btn" disabled={abrindo === m.id} onClick={() => void abrir(m, false)}><ExternalLink />Abrir</button>
          <button className="btn icone borda" disabled={abrindo === m.id} onClick={() => void abrir(m, true)} aria-label={'Baixar ' + m.nome} title="Baixar"><Download /></button>
        </div>
      </li>)}</ul>}
      <p className="nota">Os materiais são para uso na divulgação do empreendimento. Links de anexos do portal valem por 15 minutos.</p>
    </section>
  </div>;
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
        <button className="btn perigo" onClick={async () => { try { await removerContato(removendo.id,p.emp.slug); setRemovendo(null); mudou(); } catch (x) { setErro((x as Error).message); setRemovendo(null); } }}>Remover {removendo.nome}</button>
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
