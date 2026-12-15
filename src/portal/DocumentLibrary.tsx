import {useState} from 'react';
import type {ReactNode} from 'react';
import {Copy,Plus,FolderOpen} from 'lucide-react';
import {workspace,canLeaveWorkspace} from './cloud';
import {isQuote} from '../../shared/quote';
import './commercial-budget.css';

export type EditorDocument<T>={documentId:string;seed?:T;onSaved:()=>void};
// seedFor: rascunho inicial quando o portal abre um documento ainda não salvo pelo endereço ?doc=<id> (ex.: orçamento de um projeto).
export default function DocumentLibrary<T extends {name:string}>({kind,label,copy,seedFor,children}:{kind:'budget'|'operation';label:string;copy:(value:T)=>T;seedFor?:(id:string)=>T|undefined;children:(props:EditorDocument<T>)=>ReactNode}){
 const list=()=>workspace.list(kind).filter(r=>!isQuote(r.payload));
 const [rows,setRows]=useState(list);
 const asked=new URLSearchParams(location.search).get('doc')||'',wanted=/^[\w-]{1,100}$/.test(asked)?asked:'';
 const [selected,setSelected]=useState(()=>wanted||(rows.some(r=>r.document_id==='main')?'main':rows[0]?.document_id||'main'));
 const [seed,setSeed]=useState<T|undefined>(()=>wanted&&!rows.some(r=>r.document_id===wanted)?seedFor?.(wanted):undefined);
 const current=rows.find(r=>r.document_id===selected);
 function open(id:string){if(!canLeaveWorkspace())return;setSeed(undefined);setSelected(id);}
 function create(duplicate=false){
  if(!canLeaveWorkspace())return;
  setSeed(duplicate&&current?copy(structuredClone(current.payload as T)):undefined);setSelected(crypto.randomUUID());
 }
 return <><section className="cb cb-library" aria-label={'Biblioteca de '+label.toLowerCase()}><label><FolderOpen size={16}/>{label} salvo<select aria-label={label+' salvo'} value={current?selected:''} onChange={e=>{if(e.target.value)open(e.target.value);}}><option value="" disabled>Novo rascunho · ainda não salvo</option>{rows.map(r=><option key={r.document_id} value={r.document_id}>{(r.payload as T).name} · versão {r.version}</option>)}</select></label><div className="cb-actions">{kind==='operation'&&<button onClick={()=>create()}><Plus size={15}/>Novo {label.toLowerCase()}</button>}<button disabled={!current} onClick={()=>create(true)}><Copy size={15}/>{kind==='operation'?'Copiar plano sem repasses':'Duplicar versão salva'}</button></div><p className="cb-note">{current?'Versão '+current.version+' · salva em '+new Date(current.updated_at).toLocaleString('pt-BR'):'Edite e salve para adicionar este documento à sua biblioteca.'} {kind==='operation'?'Cada acompanhamento mantém suas etapas e recebimentos separados.':'Duplique para comparar propostas sem substituir o orçamento original.'}</p></section><div key={selected}>{children({documentId:selected,seed,onSaved:()=>{setRows(list());setSeed(undefined);}})}</div></>;
}
