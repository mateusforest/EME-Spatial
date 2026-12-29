import fs from 'node:fs'
import {createHash} from 'node:crypto'
const base=new URL('./',import.meta.url),dest=new URL('../../public/atlantico/sf27/',base)
const files=JSON.parse(fs.readFileSync(new URL('files.json',base)))
const parts=fs.readdirSync(base).filter(s=>/^part[0-9]+[.]bin$/.test(s)).sort((a,b)=>parseInt(a.slice(4),10)-parseInt(b.slice(4),10))
fs.mkdirSync(dest,{recursive:true})
// Videos are larger than the build runner's usual per-file memory budget.
let part=Buffer.alloc(0), offset=0, index=0
for(const [name,length,sha] of files){
  if(!/^[A-Za-z0-9_.-]+$/.test(name)||!Number.isSafeInteger(length)||length<=0)throw Error(name)
  const h=createHash('sha256'),fd=fs.openSync(new URL(name,dest),'w')
  let left=length
  try{
    while(left){
      if(offset===part.length){
        const key=parts[index]
        if(key!=='part'+String(index).padStart(2,'0')+'.bin')throw Error('Parte ausente '+index)
        part=fs.readFileSync(new URL(key,base));index++;offset=0
      }
      const n=Math.min(left,part.length-offset)
      if(!n)throw Error(name)
      const bytes=part.subarray(offset,offset+n)
      fs.writeFileSync(fd,bytes);h.update(bytes);left-=n;offset+=n
    }
  }finally{fs.closeSync(fd)}
  if(h.digest('hex')!==sha)throw Error('Arquivo inválido '+name)
}
if(offset!==part.length||index!==parts.length)throw Error('Tamanho incorreto')

