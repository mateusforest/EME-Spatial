// Envia blocos mono de 40 ms apenas durante a vez do visitante.
// A saída do nó permanece silenciosa, sem retorno do microfone nos alto-falantes.
class CapturaSofia extends AudioWorkletProcessor {
  constructor() {
    super()
    this.tamanho=Math.round(sampleRate*.04)
    this.bloco=new Float32Array(this.tamanho)
    this.usados=0
    this.vez=0
    this.port.onmessage=e=>{this.vez=e.data; this.usados=0}
  }
  process(entradas) {
    const entrada=entradas[0]?.[0]
    if (!this.vez || !entrada) return true
    let pos=0
    while (pos<entrada.length) {
      const n=Math.min(this.tamanho-this.usados,entrada.length-pos)
      this.bloco.set(entrada.subarray(pos,pos+n),this.usados)
      this.usados+=n
      pos+=n
      if (this.usados===this.tamanho) {
        this.port.postMessage({vez:this.vez,bloco:this.bloco},[this.bloco.buffer])
        this.bloco=new Float32Array(this.tamanho)
        this.usados=0
      }
    }
    return true
  }
}
registerProcessor('captura-sofia',CapturaSofia)
