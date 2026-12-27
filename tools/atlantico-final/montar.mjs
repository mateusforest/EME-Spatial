// Visita com a Sofia (versão final): junta os pedaços dos seis filmes e confere cada um antes de servir.
// Os pedaços ficam abaixo de 8 MB para caber no repositório; os .mp4 inteiros não são versionados.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const destino = new URL('../../public/atlantico/sofia-final/', import.meta.url)
mkdirSync(destino, {recursive: true})
const filmes = {
  "0.mp4": [
    2,
    "9e038fff5a8e3a0ebb3879abe5e6f066605d0fe2b8064ae6eb53eecda7ad4bb6"
  ],
  "1.mp4": [
    2,
    "1df0d49f732506d37a4056c216458ad522d021628385d423d8c6e33dee258a13"
  ],
  "2.mp4": [
    2,
    "bda53038e65dd028497eb61f73b4703e489dea18bea3dab6f96d50690df02bb1"
  ],
  "4.mp4": [
    1,
    "676f087ccdebfd92a944d6177d8c43e9db470cdc71686cfcb80353459ea8f0e8"
  ],
  "5.mp4": [
    1,
    "3b9ad2c24e28a208a83b319d2916bbf0879104d38ffae64b20c44d5dd676384a"
  ]
}
for (const [nome, [partes, sha]] of Object.entries(filmes)) {
  const filme = Buffer.concat(Array.from({length: partes}, (_, i) => readFileSync(new URL(nome + '.' + i, import.meta.url))))
  if (createHash('sha256').update(filme).digest('hex') !== sha) throw Error('Vídeo incompleto em ' + nome)
  writeFileSync(new URL(nome, destino), filme)
}
