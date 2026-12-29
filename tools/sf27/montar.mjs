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
function unpack(dir,keys,files,legacy=false){
 let part=Buffer.alloc(0),offset=0,index=0
 for(const [name,length,sha] of files){
  if(!/^[A-Za-z0-9_.-]+$/.test(name)||!Number.isSafeInteger(length)||length<=0||!/^[a-f0-9]{64}$/.test(sha))throw Error(name)
  const folder=name.endsWith('.mp4')?new URL(sha.slice(0,12)+'/',media):dest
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
