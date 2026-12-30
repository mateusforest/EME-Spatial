import { createHmac, timingSafeEqual } from 'node:crypto'

// A referência e a chave ficam apenas no servidor. O navegador recebe uma
// autorização curta para ler a resposta já validada, nunca um sintetizador livre.
const config=()=> (process.env.SOFIA_VOZ || '').split('.')
const assinatura=(texto,ate)=>createHmac('sha256',config()[0]).update(JSON.stringify([texto,ate])).digest()

export function roteiro(mensagem) {
  // Deixa as listas na tela para evitar ditar uma sequência longa de códigos.
  const blocos=mensagem.split('\n\n')
  let s=mensagem
  if (blocos[1]?.startsWith('Valores divulgados')) {
    s=blocos[0]+' Deixei os valores aqui na conversa. '+blocos.at(-1)
  } else if (/^\d{3,4}(, \d{3,4}){3,}\.$/.test(blocos[1])) {
    s=blocos[0]+' Deixei a lista aqui na conversa. '+blocos.at(-1)
  }
  s=s.replace(/[\[\]{}<>*#_]/g,'').replace(/\s+/g,' ')
    .replace(/(\d+),(\d{2})\s*m²/g,'$1 vírgula $2 metros quadrados')
    .replace(/m²/g,'metros quadrados').replace(/\b0([12])\b/g,'zero $1')
    .replace(/\bAv\. /g,'Avenida ').replace(/\bSC\b/g,'Santa Catarina')
    .trim()
  if (s.length>400) {
    const inicio=s.slice(0,350)
    const fim=Math.max(inicio.lastIndexOf('. '),inicio.lastIndexOf('? '),inicio.lastIndexOf('! '))
    s=(fim>24 ? inicio.slice(0,fim+1)+' ' : '')+'Deixei os detalhes aqui na conversa.'
  }
  return s
}

export function autorizarFala(mensagem) {
  const [chave,ref]=config()
  if (!chave || !ref) return
  const texto=roteiro(mensagem)
  if (!texto) return
  const ate=Date.now()+15*60*1000
  return {texto,ate,selo:assinatura(texto,ate).toString('hex')}
}

export function validaFala(f) {
  return !!(config()[0] && typeof f?.texto==='string' && f.texto.length<=400 &&
    Number.isSafeInteger(f.ate) && f.ate>Date.now() && typeof f.selo==='string' &&
    /^[a-f0-9]{64}$/.test(f.selo) && timingSafeEqual(assinatura(f.texto,f.ate),Buffer.from(f.selo,'hex')))
}

export function validaGravacao(base64) {
  if (typeof base64!=='string' || base64.length<8600 || base64.length>960000 ||
      !/^[a-zA-Z0-9+/]+={0,2}$/.test(base64)) return false
  const b=Buffer.from(base64,'base64')
  // Apenas o formato do gravador do chat: PCM mono, 16 kHz, 16 bits, até 22 s.
  return b.length<=44+22*32000 && b.length%2===0 && b.toString('utf8',0,4)==='RIFF' &&
    b.readUInt32LE(4)===b.length-8 && b.toString('utf8',8,16)==='WAVEfmt ' &&
    b.readUInt32LE(16)===16 && b.readUInt16LE(20)===1 && b.readUInt16LE(22)===1 &&
    b.readUInt32LE(24)===16000 && b.readUInt32LE(28)===32000 &&
    b.readUInt16LE(32)===2 && b.readUInt16LE(34)===16 &&
    b.toString('utf8',36,40)==='data' && b.readUInt32LE(40)===b.length-44
}

async function gateway(token,tipo,modelo,dados) {
  const r=await fetch('https://ai-gateway.vercel.sh/v4/ai/'+tipo+'-model',{
    method:'POST',signal:AbortSignal.timeout(12500),headers:{
      Authorization:'Bearer '+token,'Content-Type':'application/json',
      'ai-gateway-protocol-version':'0.0.1',['ai-'+tipo+'-model-specification-version']:'4',
      'ai-model-id':modelo
    },body:JSON.stringify(dados)
  })
  if (!r.ok) {
    const falha=await r.json().catch(()=>null)
    const codigo=falha?.error?.code || falha?.error?.type
    console.warn('Sofia áudio',tipo,r.status,/^[a-zA-Z0-9_-]{1,55}$/.test(codigo)?codigo:'')
    throw Error('Áudio indisponível')
  }
  return r.json()
}

export async function sintetizar(token,fala) {
  if (!validaFala(fala)) throw Error('Fala inválida')
  const r=await gateway(token,'speech','mistral/voxtral-mini-tts-3.1',{
    text:fala.texto,outputFormat:'mp3',providerOptions:{mistral:{refAudio:config()[1]}}
  })
  if (typeof r.audio!=='string' || r.audio.length<400 || r.audio.length>2500000) throw Error('Sem áudio')
  return r.audio
}

export async function transcrever(token,audio) {
  const r=await gateway(token,'transcription','openai/gpt-transcribe',{
    audio,mediaType:'audio/wav',providerOptions:{openai:{language:'pt'}}
  })
  return typeof r.text==='string'?r.text.trim().slice(0,600):''
}
