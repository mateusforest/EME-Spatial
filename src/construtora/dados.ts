// Acesso a dados do portal da construtora. Sem servidor configurado (ou com ?demo=1) usa uma cópia
// de demonstração só na memória, para conferir a tela sem tocar no banco.
import {createClient} from '@supabase/supabase-js';

export type Status = 'disponivel' | 'reservada' | 'vendida' | 'bloqueada';
export type Empreendimento = {slug: string; nome: string; construtora: string; pagina: string | null; lead_chave: string | null};
export type Unidade = {codigo: string; andar: number | null; final: string | null; tipo: string | null; area: number | null; preco: number | null; status: Status; observacao: string | null; atualizado: string; atualizado_por: string | null};
export type Contato = {id: string; nome: string; whatsapp: string; email: string | null; ativo: boolean; ordem: number};
export type Evento = {codigo: string; de: string | null; para: Status; por: string | null; em: string};
export type Dia = {day: string; visits: number; clicks: number};
export type Evento2 = {day: string; tipo: 'sessao' | 'secao' | 'imagem' | 'clique'; alvo: string; rotulo: string | null; n: number; ms: number};
export type Forma = 'financiamento' | 'direto' | 'a_vista' | 'permuta' | 'outro';
export type Repasse = 'nao_se_aplica' | 'aguardando' | 'em_analise' | 'assinado' | 'liberado';
export type Venda = {codigo: string; valor: number | null; data: string | null; forma: Forma; repasse: Repasse; repasse_valor: number | null; repasse_data: string | null; comissao_pct: number | null; comissao_paga: boolean; observacao: string | null; atualizado?: string; atualizado_por?: string | null};
export type Financeiro = {custo_total: number | null; comissao_padrao: number};
export type Material = {id: string; nome: string; arquivo: string; categoria: string; setor: string; tamanho: number; criado: string | null; url?: string; capa?: string; origem: 'site' | 'portal'};
export type Painel = {emp: Empreendimento; papel: 'gestor' | 'consulta'; unidades: Unidade[]; contatos: Contato[]; historico: Evento[]; dias: Dia[] | null; cliquesWhats: number | null; eventos: Evento2[] | null;
  vendas: Venda[] | null; financeiro: Financeiro | null; materiais: Material[] | null};

export const FORMA: Record<Forma, string> = {financiamento: 'Financiamento', direto: 'Direto com a construtora', a_vista: 'À vista', permuta: 'Permuta', outro: 'Outra'};
export const REPASSE: Record<Repasse, string> = {nao_se_aplica: 'Não se aplica', aguardando: 'Aguardando', em_analise: 'Em análise no banco', assinado: 'Contrato assinado', liberado: 'Liberado'};

export const STATUS: Record<Status, string> = {disponivel: 'Disponível', reservada: 'Reservada', vendida: 'Vendida', bloqueada: 'Bloqueada'};

const url = import.meta.env.VITE_SPATIAL_SUPABASE_URL, key = import.meta.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY;
export const demo = !url || !key || new URLSearchParams(location.search).has('demo');
export const supabase = !demo ? createClient(url, key, {auth: {storageKey: 'eme-spatial:construtora:v1', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce'}}) : null;

const falha = (msg: string) => (e: {code?: string} | null) => {
  if (e && (e.code === '42501' || e.code === 'PGRST301')) throw Error('Sua sessão expirou ou este acesso não permite a mudança. Entre de novo.');
  throw Error(msg);
};

export function soDigitos(v: string) { return v.replace(/\D/g, ''); }
// Aceita (48) 99159-0915, 48991590915 ou +55 48 99159-0915 e devolve 5548991590915.
export function normalizarWhats(v: string) {
  let d = soDigitos(v);
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return /^55[1-9][0-9]9?[0-9]{8}$/.test(d) ? d : null;
}
export function formatarWhats(d: string) {
  const m = d.match(/^55(\d\d)(9?\d{4})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : d;
}

// ---------- demonstração ----------
const hoje = new Date();
const diaISO = (n: number) => { const d = new Date(hoje); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
function painelDemo(): Painel {
  const unidades: Unidade[] = [];
  for (let a = 2; a <= 12; a++) for (const f of ['01', '02']) unidades.push({codigo: `${a}${f}`, andar: a, final: f, tipo: 'Apartamento tipo', area: 156, preco: 1180000 + a * 22000 + (f === '01' ? 15000 : 0), status: 'disponivel', observacao: null, atualizado: hoje.toISOString(), atualizado_por: null});
  unidades.push({codigo: '1301', andar: 13, final: '01', tipo: 'Cobertura duplex', area: 269.11, preco: 2650000, status: 'disponivel', observacao: null, atualizado: hoje.toISOString(), atualizado_por: null});
  unidades.push({codigo: '1302', andar: 13, final: '02', tipo: 'Cobertura duplex', area: 269.11, preco: null, status: 'reservada', observacao: null, atualizado: hoje.toISOString(), atualizado_por: 'demo@sonego.test'});
  for (const c of ['301', '402', '702', '1101']) unidades.find(u => u.codigo === c)!.status = 'vendida';
  unidades.find(u => u.codigo === '502')!.status = 'reservada';
  const dias = Array.from({length: 30}, (_, i) => ({day: diaISO(29 - i), visits: Math.round(18 + 14 * Math.sin(i / 3) + i * 0.8), clicks: i % 3 === 0 ? 2 : 1}));
  return {
    emp: {slug: 'residencial-atlantico', nome: 'Residencial Atlântico', construtora: 'Sonego Empreendimentos', pagina: '/visitar/residencial-atlantico', lead_chave: 'residencial-atlantico'},
    papel: 'gestor', unidades,
    contatos: [{id: 'd1', nome: 'Sonego (número do site)', whatsapp: '5548991590915', email: null, ativo: true, ordem: 0}],
    historico: [{codigo: '1302', de: 'disponivel', para: 'reservada', por: 'demo@sonego.test', em: hoje.toISOString()}],
    dias, cliquesWhats: 37, eventos: eventosDemo(),
    vendas: [
      {codigo: '301', valor: 1225000, data: diaISO(64), forma: 'financiamento', repasse: 'liberado', repasse_valor: 857500, repasse_data: diaISO(20), comissao_pct: 5, comissao_paga: true, observacao: null},
      {codigo: '402', valor: 1250000, data: diaISO(41), forma: 'financiamento', repasse: 'assinado', repasse_valor: null, repasse_data: null, comissao_pct: 5, comissao_paga: false, observacao: null},
      {codigo: '702', valor: 1290000, data: diaISO(18), forma: 'financiamento', repasse: 'em_analise', repasse_valor: null, repasse_data: null, comissao_pct: 5, comissao_paga: false, observacao: null},
      {codigo: '1101', valor: 1380000, data: diaISO(6), forma: 'direto', repasse: 'nao_se_aplica', repasse_valor: null, repasse_data: null, comissao_pct: 4, comissao_paga: false, observacao: null},
    ],
    financeiro: {custo_total: 21500000, comissao_padrao: 5},
    materiais: [{id: 'mat-demo', nome: 'Tabela de vendas dezembro', arquivo: 'tabela-dezembro.pdf', categoria: 'Documentos', setor: 'Comercial', tamanho: 412000, criado: hoje.toISOString(), origem: 'portal'}],
  };
}
function eventosDemo(): Evento2[] {
  const out: Evento2[] = [];
  const secs: [string, string, number, number][] = [['inicio', 'Residencial Atlântico', 1, 14], ['visita', 'Conheça por dentro', .82, 22], ['ao-vivo', '3D ao vivo', .64, 31], ['apresentacao', 'Visita guiada com a Sofia', .58, 48], ['apartamento', '156 m² pensados para olhar o horizonte', .55, 37], ['ambientes', 'Em cada espaço, a luz do mar', .47, 29], ['local', 'Beira-mar de Balneário Rincão', .31, 18], ['contato', 'Agende sua visita', .22, 11]];
  const imgs: [string, string, number, number][] = [['piscina.webp', 'Piscina', 9, 7], ['sacada.webp', 'Sacada com churrasqueira', 7, 9], ['living.webp', 'Living integrado', 6, 6], ['lobby.webp', 'Lobby', 3, 4], ['cozinha.webp', 'Cozinha', 2, 5], ['academia.webp', 'Academia', 1, 3]];
  const clq: [string, string, number][] = [['contato:falar-com-um-corretor', 'Falar com um corretor', 2], ['visita:comecar-a-visita', 'Começar a visita', 3], ['inicio:assistir-ao-filme', 'Assistir ao filme', 4], ['apartamento:final-02', 'Final 02', 2], ['menu:o-apartamento', 'O apartamento', 1]];
  for (let i = 0; i < 30; i++) {
    const day = diaISO(29 - i), s = Math.round(14 + 10 * Math.sin(i / 3) + i * .6);
    out.push({day, tipo: 'sessao', alvo: 'total', rotulo: null, n: s, ms: s * 152000});
    out.push({day, tipo: 'sessao', alvo: 'aparelho:celular', rotulo: null, n: Math.round(s * .78), ms: 0}, {day, tipo: 'sessao', alvo: 'aparelho:computador', rotulo: null, n: s - Math.round(s * .78), ms: 0});
    out.push({day, tipo: 'sessao', alvo: 'origem:instagram', rotulo: null, n: Math.round(s * .46), ms: 0}, {day, tipo: 'sessao', alvo: 'origem:whatsapp', rotulo: null, n: Math.round(s * .31), ms: 0}, {day, tipo: 'sessao', alvo: 'origem:direto', rotulo: null, n: s - Math.round(s * .46) - Math.round(s * .31), ms: 0});
    for (const [alvo, rotulo, alc, seg] of secs) { const n = Math.round(s * alc); out.push({day, tipo: 'secao', alvo, rotulo, n, ms: n * seg * 1000}); }
    for (const [alvo, rotulo, n, seg] of imgs) out.push({day, tipo: 'imagem', alvo, rotulo, n: Math.round(n * s / 20), ms: Math.round(n * s / 20) * seg * 1000});
    for (const [alvo, rotulo, n] of clq) out.push({day, tipo: 'clique', alvo, rotulo, n: Math.round(n * s / 16), ms: 0});
  }
  return out;
}
let memoria: Painel | null = null;

// ---------- leitura ----------
export async function listarEmpreendimentos(): Promise<Empreendimento[]> {
  if (!supabase) return [(memoria ||= painelDemo()).emp];
  const {data, error} = await supabase.from('spatial_empreendimentos').select('slug,nome,construtora,pagina,lead_chave').order('nome');
  if (error) falha('Não foi possível carregar seus empreendimentos. Confira a conexão e tente de novo.')(error);
  return data as Empreendimento[];
}

export async function carregarPainel(emp: Empreendimento, email: string): Promise<Painel> {
  if (!supabase) return structuredClone(memoria ||= painelDemo());
  const desde = new Date(); desde.setDate(desde.getDate() - 89);
  const pagSlug = emp.pagina?.split('/')[2] || '';
  const [u, c, h, m, l, ev, p, vd, fi, mt] = await Promise.all([
    supabase.from('spatial_unidades').select('codigo,andar,final,tipo,area,preco,status,observacao,atualizado,atualizado_por').eq('slug', emp.slug).order('andar', {ascending: false}).order('codigo'),
    supabase.from('spatial_contatos_lead').select('id,nome,whatsapp,email,ativo,ordem').eq('slug', emp.slug).order('ordem').order('criado'),
    supabase.from('spatial_unidades_historico').select('codigo,de,para,por,em').eq('slug', emp.slug).order('em', {ascending: false}).limit(30),
    supabase.from('spatial_delivery_metrics').select('day,visits,clicks').eq('slug', pagSlug).gte('day', desde.toISOString().slice(0, 10)).order('day'),
    emp.lead_chave ? supabase.from('spatial_lead_rotacao').select('cliques').eq('chave', emp.lead_chave).maybeSingle() : Promise.resolve({data: null, error: null}),
    supabase.from('spatial_pagina_eventos').select('day,tipo,alvo,rotulo,n,ms').eq('slug', emp.slug).gte('day', desde.toISOString().slice(0, 10)).limit(5000),
    supabase.from('spatial_construtora_membros').select('papel').eq('slug', emp.slug).eq('email', email.toLowerCase()).maybeSingle(),
    supabase.from('spatial_vendas').select('codigo,valor,data,forma,repasse,repasse_valor,repasse_data,comissao_pct,comissao_paga,observacao,atualizado,atualizado_por').eq('slug', emp.slug),
    supabase.from('spatial_financeiro').select('custo_total,comissao_padrao').eq('slug', emp.slug).maybeSingle(),
    supabase.rpc('spatial_construtora_materiais', {p_slug: emp.slug}),
  ]);
  if (u.error || c.error || h.error) falha('Não foi possível carregar o painel. Confira a conexão e tente de novo.')(u.error || c.error || h.error);
  return {
    emp, papel: (p.data?.papel as Painel['papel']) || 'gestor',
    unidades: (u.data as Unidade[]).map(x => ({...x, area: x.area === null ? null : Number(x.area), preco: x.preco === null ? null : Number(x.preco)})),
    contatos: c.data as Contato[], historico: h.data as Evento[],
    dias: m.error ? null : (m.data as Dia[]).map(d => ({day: d.day, visits: Number(d.visits), clicks: Number(d.clicks)})),
    eventos: ev.error ? null : (ev.data as Evento2[]).map(e => ({...e, n: Number(e.n), ms: Number(e.ms)})),
    cliquesWhats: l.error ? null : Number((l.data as {cliques?: number} | null)?.cliques || 0),
    vendas: vd.error ? null : (vd.data as Venda[]).map(v => ({...v, valor: num(v.valor), repasse_valor: num(v.repasse_valor), comissao_pct: num(v.comissao_pct)})),
    financeiro: vd.error || fi.error ? null : fi.data ? {custo_total: num((fi.data as Financeiro).custo_total), comissao_padrao: Number((fi.data as Financeiro).comissao_padrao)} : {custo_total: null, comissao_padrao: 5},
    materiais: mt.error ? null : (mt.data as Material[]).map(x => ({...x, tamanho: Number(x.tamanho), origem: 'portal' as const})),
  };
}

const num = (v: unknown) => v === null || v === undefined ? null : Number(v);

// ---------- escrita ----------
export async function salvarVenda(slug: string, v: Venda) {
  const {atualizado: _a, atualizado_por: _p, ...campos} = v;
  if (!supabase) {
    const lista = memoria!.vendas!, i = lista.findIndex(x => x.codigo === v.codigo);
    if (i >= 0) lista[i] = campos; else lista.push(campos);
    return;
  }
  const {data, error} = await supabase.from('spatial_vendas').upsert({...campos, slug}).select('codigo');
  if (error || !data?.length) falha('Não foi possível salvar a venda. Tente de novo; se continuar, fale com a equipe Spatial.')(error);
}

export async function salvarFinanceiro(slug: string, f: Financeiro) {
  if (!supabase) { memoria!.financeiro = f; return; }
  const {data, error} = await supabase.from('spatial_financeiro').upsert({...f, slug}).select('slug');
  if (error || !data?.length) falha('Não foi possível salvar os parâmetros. Tente de novo.')(error);
}

// Link temporário (15 min) de um arquivo anexado no portal Spatial.
export async function linkMaterial(id: string) {
  if (!supabase) throw Error('Na demonstração os arquivos do portal não abrem.');
  const s = (await supabase.auth.getSession()).data.session;
  if (!s) throw Error('Entre de novo para abrir o arquivo.');
  const r = await fetch('/api/materiais', {method: 'POST', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + s.access_token}, body: JSON.stringify({action: 'compartilhado', id})});
  if (!r.ok) throw Error('Não foi possível abrir o arquivo agora. Tente de novo em instantes.');
  return (await r.json()).url as string;
}
export type Divulgacao = {ate: number; precos: Record<string, number>; contato: {id: string; nome: string; whatsapp: string} | null};
export async function divulgacao(modo: string, opcoes: Record<string, unknown> = {}): Promise<Divulgacao> {
  const s = (await supabase?.auth.getSession())?.data.session;
  if (!s) throw Error('Entre no portal para administrar a Sofia.');
  const r = await fetch('/api/sofia', {method:'POST', headers:{'Content-Type':'application/json', 'X-Sofia':'atlantico', Authorization:'Bearer '+s.access_token}, body:JSON.stringify({modo,...opcoes})});
  if (r.status === 409) throw Error('Os dados mudaram. Atualize a página e confira a seleção.');
  if (!r.ok) throw Error('Não foi possível atualizar a divulgação da Sofia. Tente de novo.');
  return r.json();
}
export async function salvarUnidade(slug: string, codigo: string, status: Status, observacao: string | null, preco: number | null) {
  if (!supabase) {
    const u = memoria!.unidades.find(x => x.codigo === codigo)!;
    if (u.status !== status) memoria!.historico.unshift({codigo, de: u.status, para: status, por: 'demonstração', em: new Date().toISOString()});
    Object.assign(u, {status, observacao, preco, atualizado: new Date().toISOString(), atualizado_por: 'demonstração'});
    return;
  }
  if (slug==='residencial-atlantico') await divulgacao('remover-unidade',{codigo});
  const {data, error} = await supabase.from('spatial_unidades').update({status, observacao, preco}).eq('slug', slug).eq('codigo', codigo).select('codigo');
  if (error || !data?.length) falha('Não foi possível salvar a unidade. Tente de novo; se continuar, fale com a equipe Spatial.')(error);
}

export async function salvarContato(slug: string, c: Omit<Contato, 'id'> & {id?: string}) {
  if (!supabase) {
    const lista = memoria!.contatos;
    if (lista.some(x => x.whatsapp === c.whatsapp && x.id !== c.id)) throw Error('Este WhatsApp já está na lista.');
    if (c.id) Object.assign(lista.find(x => x.id === c.id)!, c); else lista.push({...c, id: crypto.randomUUID()});
    return;
  }
  const {id, ...campos} = c;
  if (id && slug==='residencial-atlantico') await divulgacao('remover-contato',{contatoId:id});
  const r = id ? await supabase.from('spatial_contatos_lead').update(campos).eq('id', id).select('id') : await supabase.from('spatial_contatos_lead').insert({...campos, slug}).select('id');
  if (r.error?.code === '23505') throw Error('Este WhatsApp já está na lista.');
  if (r.error || !r.data?.length) falha('Não foi possível salvar o contato. Tente de novo.')(r.error);
}

export async function removerContato(id: string, slug: string) {
  if (!supabase) { memoria!.contatos = memoria!.contatos.filter(x => x.id !== id); return; }
  if (slug==='residencial-atlantico') await divulgacao('remover-contato',{contatoId:id});
  const {data, error} = await supabase.from('spatial_contatos_lead').delete().eq('id', id).select('id');
  if (error || !data?.length) falha('Não foi possível remover o contato. Tente de novo.')(error);
}

// ---------- números ----------
export function financas(p: Painel) {
  const padrao = p.financeiro?.comissao_padrao ?? 5, vendas = new Map((p.vendas || []).map(v => [v.codigo, v]));
  const soma = (l: number[]) => l.reduce((a, b) => a + b, 0);
  const vendidas = p.unidades.filter(u => u.status === 'vendida').map(u => {
    const v = vendas.get(u.codigo);
    const valor = v?.valor ?? u.preco ?? 0, pctC = v?.comissao_pct ?? padrao;
    return {u, v, valor, comissao: valor * pctC / 100, pctC};
  });
  const reservado = soma(p.unidades.filter(u => u.status === 'reservada').map(u => u.preco || 0));
  const estoque = soma(p.unidades.filter(u => u.status === 'disponivel' || u.status === 'bloqueada').map(u => u.preco || 0));
  const vendido = soma(vendidas.map(x => x.valor)), potencial = vendido + reservado + estoque;
  const semValor = p.unidades.filter(u => u.status !== 'vendida' && !u.preco).length + vendidas.filter(x => !x.valor).length;
  const comVendida = soma(vendidas.map(x => x.comissao)), comPaga = soma(vendidas.filter(x => x.v?.comissao_paga).map(x => x.comissao));
  const comEstimada = comVendida + (reservado + estoque) * padrao / 100;
  const repasses = vendidas.filter(x => (x.v?.repasse ?? 'aguardando') !== 'nao_se_aplica');
  const porRepasse = (r: Repasse) => repasses.filter(x => (x.v?.repasse ?? 'aguardando') === r);
  const liberado = soma(porRepasse('liberado').map(x => x.v?.repasse_valor ?? x.valor));
  const custo = p.financeiro?.custo_total ?? null;
  const resultado = custo === null ? null : potencial - custo - comEstimada;
  return {vendidas, vendido, reservado, estoque, potencial, semValor, comVendida, comPaga, comAPagar: comVendida - comPaga, comEstimada, padrao,
    repasses, porRepasse, liberado, aReceber: soma(repasses.filter(x => x.v?.repasse !== 'liberado').map(x => x.valor)), custo, resultado,
    margem: resultado === null || !potencial ? null : resultado / potencial, ticket: vendidas.length ? vendido / vendidas.length : 0};
}

// Materiais publicados com a página do empreendimento (os mesmos que o portal Spatial lista para o projeto).
const PASTAS: Record<string, [string, string]> = {
  'residencial-atlantico': ['/assets/residencial-atlantico/', 'torre.webp aerea.webp piscina.webp living.webp cozinha.webp academia.webp hall.webp sacada.webp estar-mar.webp lobby.webp acesso.webp jantar.webp mare-sacada.webp sol-no-living.webp planta-01.webp planta-02.webp planta-corte.webp planta-frente-mar.webp planta-luz-natural.webp implantacao.webp sonego.png sonego-claro.png filme.mp4 filme-4k.mp4 visita-sofia.mp4 voo.mp4 abertura-15s.mp4'],
};
const CAPAS: Record<string, string> = {'filme.mp4': 'torre.webp', 'filme-4k.mp4': 'aerea.webp', 'visita-sofia.mp4': 'visita-sofia-poster.webp', 'voo.mp4': 'voo-poster.webp', 'abertura-15s.mp4': 'abertura-15s-parado.webp'};
export function categoriaArquivo(nome: string) {
  if (/logo|sonego|assinatura|marca[-_ ]/i.test(nome)) return 'Logos';
  if (/planta|implanta|pavimento|\.(dwg|dxf|rvt)$/i.test(nome)) return 'Plantas';
  if (/\.(mp4|webm|mov|m4v)$/i.test(nome)) return 'Vídeos';
  if (/\.(png|jpe?g|avif|gif|webp|svg)$/i.test(nome)) return 'Imagens';
  if (/\.(pdf|docx?|xlsx?|pptx?|txt|csv)$/i.test(nome)) return 'Documentos';
  return 'Arquivos';
}
export function materiaisDoSite(slug: string): Material[] {
  const pasta = PASTAS[slug]; if (!pasta) return [];
  return pasta[1].split(' ').map(arq => {
    const nome = arq.replace(/\.[^.]+$/, '').replaceAll('-', ' ').replace('aerea', 'aérea').replace('implantacao', 'implantação').replace('sonego', 'Sonego').replace(' 4k', ' 4K');
    return {id: pasta[0] + arq, nome: nome[0].toUpperCase() + nome.slice(1), arquivo: arq, categoria: categoriaArquivo(arq), setor: 'Marketing', tamanho: 0, criado: null, url: pasta[0] + arq, capa: CAPAS[arq] ? pasta[0] + CAPAS[arq] : undefined, origem: 'site' as const};
  });
}
export function tamanho(n: number) { return !n ? '' : n >= 1048576 ? (n / 1048576).toLocaleString('pt-BR', {maximumFractionDigits: 1}) + ' MB' : Math.ceil(n / 1024) + ' KB'; }

export function resumoUnidades(us: Unidade[]) {
  const n = (s: Status) => us.filter(u => u.status === s).length;
  const vendidas = n('vendida');
  return {total: us.length, disponivel: n('disponivel'), reservada: n('reservada'), vendida: vendidas, bloqueada: n('bloqueada'), pctVendido: us.length ? Math.round(100 * vendidas / us.length) : 0};
}
export function resumoAcessos(dias: Dia[] | null, periodo: number) {
  if (!dias) return null;
  const corte = new Date(); corte.setDate(corte.getDate() - (periodo - 1));
  const lim = corte.toISOString().slice(0, 10);
  const janela = dias.filter(d => d.day >= lim);
  return {visitas: janela.reduce((s, d) => s + d.visits, 0), cliques: janela.reduce((s, d) => s + d.clicks, 0), janela};
}

const dinheiro = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL', maximumFractionDigits: 0});
export function formatarPreco(v: number | null) { return v === null ? '—' : dinheiro.format(v); }
export function compactoPreco(v: number) { return v >= 1e6 ? 'R$ ' + (v / 1e6).toLocaleString('pt-BR', {maximumFractionDigits: 1}) + ' mi' : v >= 1e3 ? 'R$ ' + Math.round(v / 1e3) + ' mil' : dinheiro.format(v); }
// Aceita 1.250.000, 1250000, R$ 1.250.000,00. Vazio = sem valor.
export function lerPreco(t: string): number | null | 'erro' {
  const s = t.replace(/[R\$\s]/g, ''); if (!s) return null;
  const n = Number(s.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n < 1e9 ? Math.round(n * 100) / 100 : 'erro';
}
export function valores(us: Unidade[]) {
  const soma = (l: Unidade[]) => l.reduce((s, u) => s + (u.preco || 0), 0);
  return {vendido: soma(us.filter(u => u.status === 'vendida')), reservado: soma(us.filter(u => u.status === 'reservada')), disponivel: soma(us.filter(u => u.status === 'disponivel')), semValor: us.filter(u => u.preco === null).length};
}
export type Linha = {alvo: string; rotulo: string; n: number; ms: number};
export function desempenho(eventos: Evento2[] | null, periodo: number) {
  if (!eventos) return null;
  const corte = new Date(); corte.setDate(corte.getDate() - (periodo - 1));
  const lim = corte.toISOString().slice(0, 10);
  const grupos: Record<string, Map<string, Linha>> = {sessao: new Map(), secao: new Map(), imagem: new Map(), clique: new Map()};
  const porDia = new Map<string, number>();
  for (const e of eventos) {
    if (e.day < lim) continue;
    const g = grupos[e.tipo]; if (!g) continue;
    const l = g.get(e.alvo) || {alvo: e.alvo, rotulo: '', n: 0, ms: 0};
    l.n += e.n; l.ms += e.ms; if (e.rotulo) l.rotulo = e.rotulo; g.set(e.alvo, l);
    if (e.tipo === 'sessao' && e.alvo === 'total') porDia.set(e.day, (porDia.get(e.day) || 0) + e.n);
  }
  const lista = (t: string) => [...grupos[t].values()];
  const total = grupos.sessao.get('total') || {alvo: 'total', rotulo: '', n: 0, ms: 0};
  const prefixo = (p: string) => lista('sessao').filter(l => l.alvo.startsWith(p)).map(l => ({...l, rotulo: l.alvo.slice(p.length)})).sort((a, b) => b.n - a.n);
  return {
    sessoes: total.n, tempoMedio: total.n ? total.ms / total.n : 0,
    secoes: lista('secao').sort((a, b) => b.n - a.n),
    imagens: lista('imagem').sort((a, b) => b.n - a.n || b.ms - a.ms),
    cliques: lista('clique').sort((a, b) => b.n - a.n),
    aparelhos: prefixo('aparelho:'), origens: prefixo('origem:'),
    porDia: [...porDia.entries()].sort(),
  };
}
export function duracao(ms: number) {
  const s = Math.round(ms / 1000); if (s < 60) return s + ' s';
  const m = Math.floor(s / 60), r = s % 60; return m + ' min' + (r ? ' ' + r + ' s' : '');
}
