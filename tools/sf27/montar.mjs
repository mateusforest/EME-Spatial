import fs from 'node:fs'
import {createHash} from 'node:crypto'
const base=new URL('./',import.meta.url)
const dest=new URL('../../public/atlantico/sf27/',base)
const media=new URL('../sofia-v12/',dest)
const compat=new URL('compat/',base)
const manifest=(dir,name='files.json')=>JSON.parse(fs.readFileSync(new URL(name,dir)))
const parts=dir=>fs.readdirSync(dir).filter(s=>/^part[0-9]+[.]bin$/.test(s)).sort((a,b)=>parseInt(a.slice(4),10)-parseInt(b.slice(4),10))
const clips=new Set(['filmeL.mp4','filmeP.mp4','filme4K.mp4'])
// Never change bytes behind an existing media URL. A tab can seek for the
// first time hours after opening, even after a different release goes live.
function unpack(dir,keys,files,legacy=false,mediaDir=media){
 let part=Buffer.alloc(0),offset=0,index=0
 for(const [name,length,sha] of files){
  if(!/^[A-Za-z0-9_.-]+$/.test(name)||!Number.isSafeInteger(length)||length<=0||!/^[a-f0-9]{64}$/.test(sha))throw Error(name)
  const folder=name.endsWith('.mp4')?new URL(sha.slice(0,12)+'/',mediaDir):dest
  const skip=legacy&&!clips.has(name)
  if(!skip)fs.mkdirSync(folder,{recursive:true})
  const h=createHash('sha256'),fd=skip?null:fs.openSync(new URL(name,folder),'w')
  let left=length
  try{
   while(left){
    if(offset===part.length){
     const key=keys[index++]
     if(!key)throw Error('Parte ausente de '+name)
     part=fs.readFileSync(new URL(key,dir));offset=0
    }
    const n=Math.min(left,part.length-offset)
    if(!n)throw Error(name)
    const bytes=part.subarray(offset,offset+n)
    if(!skip)fs.writeFileSync(fd,bytes)
    h.update(bytes);left-=n;offset+=n
   }
  }finally{if(!skip)fs.closeSync(fd)}
  if(h.digest('hex')!==sha)throw Error('Arquivo inválido '+name)
 }
 if(offset!==part.length||index!==keys.length)throw Error('Tamanho incorreto')
}
unpack(base,parts(base),manifest(base))
unpack(compat,parts(compat),manifest(compat),true)
unpack(base,fs.readdirSync(base).filter(n=>/^low[0-9]+-[0-9]+\.bin$/.test(n)).sort(),manifest(base,'low.json'))
console.log('Atlântico: mídia e compatibilidade verificadas')


// The garage occupies a complete set of closed GOPs (frames 501..668).
// Reuse the unchanged media from the previous release, including the audio.
// Each version is a complete fast-start MP4, so playback never switches files
// at a scene change. Existing URLs stay valid for tabs that are already open.
const garage=new URL('garagem/',base)
for(const {name,fromHash,sha,total,head,oldHead,cut,after,parts:chunks} of manifest(garage,'index.json')){
 if(!/^(filme(L|P|4K)|leve(L|P))\.mp4$/.test(name)||!/^[a-f0-9]{12}$/.test(fromHash)||!/^[a-f0-9]{64}$/.test(sha))throw Error('Mídia inválida')
 const patch=Buffer.concat(chunks.map(file=>{
   if(!/^[A-Za-z0-9-]+\.bin$/.test(file))throw Error(file)
   return fs.readFileSync(new URL(file,garage))
 }))
 const folder=new URL(sha.slice(0,12)+'/',media)
 fs.mkdirSync(folder,{recursive:true})
 const input=fs.openSync(new URL(fromHash+'/'+name,media),'r')
 const output=fs.openSync(new URL(name,folder),'w')
 const hasher=createHash('sha256'),buf=Buffer.allocUnsafe(2**20)
 const put=data=>{hasher.update(data);fs.writeFileSync(output,data)}
 const copy=(offset,end)=>{
   while(offset<end){
     const count=fs.readSync(input,buf,0,Math.min(end-offset,buf.length),offset)
     if(!count)throw Error('Leitura interrompida: '+name)
     put(buf.subarray(0,count))
     offset+=count
   }
 }
 try{
   put(patch.subarray(0,head))
   copy(oldHead,cut)
   put(patch.subarray(head))
   copy(after,fs.fstatSync(input).size)
   if(fs.fstatSync(output).size!==total||hasher.digest('hex')!==sha)throw Error('Erro na atualização: '+name)
 }finally{fs.closeSync(input);fs.closeSync(output)}
}
console.log('Atlântico: garagem sincronizada nas cinco versões')

// Visita contínua com Sofia, em HD e modo econômico.
const visita12=new URL('./visita-31/',base)
unpack(visita12,parts(visita12),manifest(visita12))

const v15Media=new URL('../sofia-v15/',dest)
// Mantém os endereços das versões anteriores para visitas já abertas.
for(const mode of ['hd','low','phone','small','uhd','uhd-sr']){
 const folder=new URL('./visita-v15/'+mode+'/',base)
 unpack(folder,parts(folder),manifest(folder),false,v15Media)
}
