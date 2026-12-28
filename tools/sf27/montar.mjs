import fs from 'node:fs'
import {createHash} from 'node:crypto'
const base=new URL('./',import.meta.url),dest=new URL('../../public/atlantico/sf27/',base)
const files=JSON.parse(fs.readFileSync(new URL('files.json',base)))
const all=Buffer.concat(fs.readdirSync(base).filter(n=>/^part[0-9]+[.]bin$/.test(n)).sort().map(n=>fs.readFileSync(new URL(n,base))))
fs.mkdirSync(dest,{recursive:true})
let i=0
for(const [name,len,hash] of files){
 const data=all.subarray(i,i+len)
 if(createHash('sha256').update(data).digest('hex')!==hash)throw Error(name)
 fs.writeFileSync(new URL(name,dest),data)
 i+=len
}
if(i!==all.length)throw Error('Tamanho do conjunto incorreto')
