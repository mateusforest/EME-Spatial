import {readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const checks = {
  "despedida.mp4": "46fa2661ccf7964ecc8576197e2223d1e2ab5c514dcb1467823efbb3c3c7d0c4",
  "final01.mp4": "fb170f38ab595fafa503a73bc2e24b6909a54958eff16045c6b0ec20462d908a",
  "sofia.mp4": "e61623464d61018d03a2dd9d52ade0fbe4cc69e6f7eff9df0092eb79ce6eecbc",
  "final02.mp4": "bdc460de2a95a590db8f4abebe2d445e6dd194bc6d8cb3d5785db9b853eaca0e"
}
for (const [filename, sha] of Object.entries(checks)) {
  const parts = Array.from({length: filename === 'sofia.mp4' ? 4 : 2}, (_,i) =>
    readFileSync(new URL(filename+'.'+i,import.meta.url)))
  const movie = Buffer.concat(parts)
  if (createHash('sha256').update(movie).digest('hex') !== sha) throw Error('Arquivo incompleto '+filename)
  writeFileSync(new URL('../../public/atlantico/sofia/'+filename,import.meta.url),movie)
}
