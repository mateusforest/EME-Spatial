// Acesso a dados do portal da construtora. Sem servidor configurado (ou com ?demo=1) usa uma cópia
// de demonstração só na memória, para conferir a tela sem tocar no banco.
import {createClient} from '@supabase/supabase-js';

export type Status = 'disponivel' | 'reservada' | 'vendida' | 'bloqueada';
export type Empreendimento = {slug: string; nome: string; construtora: string; pagina: string | null; lead_chave: string | null};
export type Unidade = {codigo: string; andar: number | null; final: string | null; tipo: string | null; area: number | null; status: Status; observacao: string | null; atualizado: string; atualizado_por: string | null};
export type Contato = {id: string; nome: string; whatsapp: string; email: string | null; ativo: boolean; ordem: number};
export type Evento = {codigo: string; de: string | null; para: Status; por: string | null; em: string};
export type Dia = {day: string; visits: number; clicks: number};
export type Painel = {emp: Empreendimento; papel: 'gestor' | 'consulta'; unidades: Unidade[]; contatos: Contato[]; historico: Evento[]; dias: Dia[] | null; cliquesWhats: number | null};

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
  for (let a = 2; a <= 12; a++) for (const f of ['01', '02']) unidades.push({codigo: `${a}${f}`, andar: a, final: f, tipo: 'Apartamento tipo', area: null, status: 'disponivel', observacao: null, atualizado: hoje.toISOString(), atualizado_por: null});
  unidades.push({codigo: '1301', andar: 13, final: '01', tipo: 'Cobertura duplex', area: 269.11, status: 'disponivel', observacao: null, atualizado: hoje.toISOString(), atualizado_por: null});
  unidades.push({codigo: '1302', andar: 13, final: '02', tipo: 'Cobertura duplex', area: 269.11, status: 'reservada', observacao: null, atualizado: hoje.toISOString(), atualizado_por: 'demo@sonego.test'});
  for (const c of ['301', '402', '702', '1101']) unidades.find(u => u.codigo === c)!.status = 'vendida';
  unidades.find(u => u.codigo === '502')!.status = 'reservada';
  const dias = Array.from({length: 30}, (_, i) => ({day: diaISO(29 - i), visits: Math.round(18 + 14 * Math.sin(i / 3) + i * 0.8), clicks: i % 3 === 0 ? 2 : 1}));
  return {
    emp: {slug: 'residencial-atlantico', nome: 'Residencial Atlântico', construtora: 'Sonego Empreendimentos', pagina: '/visitar/residencial-atlantico', lead_chave: 'residencial-atlantico'},
    papel: 'gestor', unidades,
    contatos: [{id: 'd1', nome: 'Sonego (número do site)', whatsapp: '5548991590915', email: null, ativo: true, ordem: 0}],
    historico: [{codigo: '1302', de: 'disponivel', para: 'reservada', por: 'demo@sonego.test', em: hoje.toISOString()}],
    dias, cliquesWhats: 37,
  };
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
  const [u, c, h, m, l, p] = await Promise.all([
    supabase.from('spatial_unidades').select('codigo,andar,final,tipo,area,status,observacao,atualizado,atualizado_por').eq('slug', emp.slug).order('andar', {ascending: false}).order('codigo'),
    supabase.from('spatial_contatos_lead').select('id,nome,whatsapp,email,ativo,ordem').eq('slug', emp.slug).order('ordem').order('criado'),
    supabase.from('spatial_unidades_historico').select('codigo,de,para,por,em').eq('slug', emp.slug).order('em', {ascending: false}).limit(30),
    supabase.from('spatial_delivery_metrics').select('day,visits,clicks').eq('slug', pagSlug).gte('day', desde.toISOString().slice(0, 10)).order('day'),
    emp.lead_chave ? supabase.from('spatial_lead_rotacao').select('cliques').eq('chave', emp.lead_chave).maybeSingle() : Promise.resolve({data: null, error: null}),
    supabase.from('spatial_construtora_membros').select('papel').eq('slug', emp.slug).eq('email', email.toLowerCase()).maybeSingle(),
  ]);
  if (u.error || c.error || h.error) falha('Não foi possível carregar o painel. Confira a conexão e tente de novo.')(u.error || c.error || h.error);
  return {
    emp, papel: (p.data?.papel as Painel['papel']) || 'gestor',
    unidades: (u.data as Unidade[]).map(x => ({...x, area: x.area === null ? null : Number(x.area)})),
    contatos: c.data as Contato[], historico: h.data as Evento[],
    dias: m.error ? null : (m.data as Dia[]).map(d => ({day: d.day, visits: Number(d.visits), clicks: Number(d.clicks)})),
    cliquesWhats: l.error ? null : Number((l.data as {cliques?: number} | null)?.cliques || 0),
  };
}

// ---------- escrita ----------
export async function salvarUnidade(slug: string, codigo: string, status: Status, observacao: string | null) {
  if (!supabase) {
    const u = memoria!.unidades.find(x => x.codigo === codigo)!;
    if (u.status !== status) memoria!.historico.unshift({codigo, de: u.status, para: status, por: 'demonstração', em: new Date().toISOString()});
    Object.assign(u, {status, observacao, atualizado: new Date().toISOString(), atualizado_por: 'demonstração'});
    return;
  }
  const {data, error} = await supabase.from('spatial_unidades').update({status, observacao}).eq('slug', slug).eq('codigo', codigo).select('codigo');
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
  const r = id ? await supabase.from('spatial_contatos_lead').update(campos).eq('id', id).select('id') : await supabase.from('spatial_contatos_lead').insert({...campos, slug}).select('id');
  if (r.error?.code === '23505') throw Error('Este WhatsApp já está na lista.');
  if (r.error || !r.data?.length) falha('Não foi possível salvar o contato. Tente de novo.')(r.error);
}

export async function removerContato(id: string) {
  if (!supabase) { memoria!.contatos = memoria!.contatos.filter(x => x.id !== id); return; }
  const {data, error} = await supabase.from('spatial_contatos_lead').delete().eq('id', id).select('id');
  if (error || !data?.length) falha('Não foi possível remover o contato. Tente de novo.')(error);
}

// ---------- números ----------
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
