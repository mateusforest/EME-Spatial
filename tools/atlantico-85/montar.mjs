import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const base = new URL('../../public/atlantico/sofia-85/',import.meta.url)
mkdirSync(new URL('fotos/',base),{recursive:true})
const read = name => readFileSync(new URL(name,import.meta.url))
const fotos = read('fotos.bin')
const clips = {
  "fotos/academia.webp": [
    0,
    220426,
    "779b2dd807f8f2c8b67ec313df8cd89645da4e78726721487eac730ab13dad68"
  ],
  "fotos/aerea.webp": [
    220426,
    508928,
    "8a5969d5d986354825dfa61ad6535a0a05ceec98fd760e4c08270ccda6b81051"
  ],
  "fotos/banho.webp": [
    729354,
    191194,
    "9db5068c2233710e80c6f9c49056693f327201f2a7929c4cb577e2a85686b89c"
  ],
  "fotos/cena1.webp": [
    920548,
    29612,
    "83040542c91e0ab19692039ff18c443bd8eb7f84d2e633ff78d15eae3deddf75"
  ],
  "fotos/cena10-02.webp": [
    950160,
    12462,
    "c1dac09e13211c59189e294fb14dc660c5feddc7297867c56185fb6ba83abeb1"
  ],
  "fotos/cena10.webp": [
    962622,
    12364,
    "12c07dd855b606d86312725849e80c4ba73918bc977e2a97ed4b7b64c20a45a7"
  ],
  "fotos/cena11.webp": [
    974986,
    20836,
    "1c96859401ffc68940cc5eeda8df426be887784355974ae1d1c1fe4805bf970d"
  ],
  "fotos/cena12.webp": [
    995822,
    18146,
    "9d7a502bd40d439d62059ed9552bc227cc1f3ae2ab4e764119eb668c3ef86af1"
  ],
  "fotos/cena13.webp": [
    1013968,
    21728,
    "c1d327c2fb0858df04a2efec13911a1277d7c56cc563c377afabc40569a093c7"
  ],
  "fotos/cena14.webp": [
    1035696,
    18014,
    "8a349d25fb3596000368426788f6caed7ddafc8a1055eac713d384edc95a2bb2"
  ],
  "fotos/cena15.webp": [
    1053710,
    13068,
    "95800278ef4dea79945170b91a71f7536e177f71e1e8da741695811515b9bcdd"
  ],
  "fotos/cena16.webp": [
    1066778,
    17356,
    "880b641ac19d47fb04f8cf4673500dd45ecf53c7a3ed24cb910b9996b7a01f0a"
  ],
  "fotos/cena17.webp": [
    1084134,
    15080,
    "a5c49def744352167a835d7ca4522b68a9c9154ee02ee87bfee5f2c371b5fc89"
  ],
  "fotos/cena2.webp": [
    1099214,
    17126,
    "c498c05cfb624bfcbaeaceb361631bac11af652ecb5e0ad96d9fa80cbe803e47"
  ],
  "fotos/cena3.webp": [
    1116340,
    16888,
    "bdb94bb337cd1765033b766b45887182b283829271aa763a708eca66a34eae9e"
  ],
  "fotos/cena4.webp": [
    1133228,
    21036,
    "aefced992342f0cc6dc1d96c02fd60b863ac8e963ebd58f091fbdbd593e199a2"
  ],
  "fotos/cena5.webp": [
    1154264,
    25888,
    "1e4bb00499fd6fbdca8ecc6509be0c0613c0ba647f6b44127aa9b1c94acb0c8d"
  ],
  "fotos/cena6-02.webp": [
    1180152,
    18936,
    "54e4e27c7f01816920a4ba73e93acdaae2572d8badd96ff8d5c564a1a275c80a"
  ],
  "fotos/cena6.webp": [
    1199088,
    18710,
    "342695ba045d6b2570513e848597bc35ea0a2b1bad6bb014c5d65d8c1832304e"
  ],
  "fotos/cena7-02.webp": [
    1217798,
    16426,
    "51f86dc940be37a269223cd3162647e56455ee4e096b1ba9654a7d8377b64df5"
  ],
  "fotos/cena7.webp": [
    1234224,
    17086,
    "3af330e6d41cb3195807fff5d63ad5fa2e7a7c6de5c8be3db0d0d818cbf9de49"
  ],
  "fotos/cena8-02.webp": [
    1251310,
    18780,
    "7764c1579dcc243c118ea7dfe9f754c04618ae79601f5d4f01b9d5642bd90baa"
  ],
  "fotos/cena8.webp": [
    1270090,
    21756,
    "f47875dfcec3fe6dcee05983587eb7a1d60db0f10c68bce003504600058f7bff"
  ],
  "fotos/cena9-02.webp": [
    1291846,
    13476,
    "1430551ce76da07f9f8a09f5affbdcbdf5446f9062a2d84ca987661ae442e440"
  ],
  "fotos/cena9.webp": [
    1305322,
    13538,
    "22bb1c85a1e0ef838f53db8bfad89c63f4f5f04040ccf9d02a9e7a481f5ba8bf"
  ],
  "fotos/cozinha.webp": [
    1318860,
    263814,
    "8c8bf21be6206fb8b921e1e9039105e006798f83faa8fe05a3b80395ec4f4317"
  ],
  "fotos/deck.webp": [
    1582674,
    433784,
    "65fc800ee6f9c156e2edb8549b9cc6f1bbc256263564c0a885a34aa3eeb77100"
  ],
  "fotos/entrada.webp": [
    2016458,
    289702,
    "6fa89377cb26a07778463887cdb9738990f0a0f75c1d1d687c4f14e1b5142afc"
  ],
  "fotos/estar.webp": [
    2306160,
    222536,
    "ee13ca0deb0acdf187743554f898c355cc508ba47b5b0e8e1a2aeadc55b114ec"
  ],
  "fotos/fachada.webp": [
    2528696,
    245618,
    "677e36b50aeba70e133b4b6bbb5265d1e66a35c923fd473f41a344ff883d77d7"
  ],
  "fotos/film0.webp": [
    2774314,
    177480,
    "7aaa05846666e60b5fe17fefd0bb88de64060b9ebaf9cbbb64e1589c20168487"
  ],
  "fotos/film1.webp": [
    2951794,
    75728,
    "779f26b9247d74a0683253f9d8038c5f3d7e885365489c678029a286e576df22"
  ],
  "fotos/film2.webp": [
    3027522,
    103620,
    "e8f8bde91f788b9078f2576d2a300f1baad2cd36c8d4f346d65ed27e79463806"
  ],
  "fotos/film3.webp": [
    3131142,
    89356,
    "fb15f9d802ae97d2e0028c8d82755b6795c62d923f8220d37775c1697f889bc7"
  ],
  "fotos/film4.webp": [
    3220498,
    96896,
    "03c8709af486a194b98a580d2399c824007523c2cc91899beb11c02ac274c4af"
  ],
  "fotos/film5.webp": [
    3317394,
    58068,
    "526aa93b34068be7794bea3653592bb25b3504569a0b83e1c93744abfefe6217"
  ],
  "fotos/frente.webp": [
    3375462,
    348434,
    "5c8cdf2d49b76ad1d78e87ce1dd7e41c2c71408c4b0e5563d5d036f91d4d13a7"
  ],
  "fotos/hall.webp": [
    3723896,
    358756,
    "c9426560b927bb3a954b168d775181492f4cb350952be59086ebad9b40759923"
  ],
  "fotos/living2.webp": [
    4082652,
    238024,
    "62c741a2407067845ef321e148598b67f907e75136524996cafbaf8de09e840d"
  ],
  "fotos/p14.webp": [
    4320676,
    703958,
    "1ec42311f48150353c6b996272aabe55b01c429a06f6d39d118653bf8b836e17"
  ],
  "fotos/p15.webp": [
    5024634,
    657560,
    "88d442d198907051e5509d232da3475c39ce050a17131ae935ea444e606709e4"
  ],
  "fotos/p16.webp": [
    5682194,
    656696,
    "176261ed51705d4f7c32fa2ef89c30459d5c93976f3344122a6d1fea7652adf6"
  ],
  "fotos/p17.webp": [
    6338890,
    699340,
    "176f2c2446c6943a5f858c41c198edac57103ea6f5f4a9bd1dd2cce8f8547bee"
  ],
  "fotos/p18.webp": [
    7038230,
    697098,
    "77e74d10b13be1b8415197f99508108b4462db2bb55848a83e9cf736273bf2f6"
  ],
  "fotos/quiosque.webp": [
    7735328,
    290378,
    "53cc490a24cd8ea9432e3534959a25c5157ad3554da2f4cbfdcbb11100710a6a"
  ],
  "fotos/salao2.webp": [
    8025706,
    334998,
    "415fc852e0460c65c0bc1119d7d58fd1f0b50ff98a20a450046f07fe886a6e50"
  ],
  "fotos/suite.webp": [
    8360704,
    272116,
    "5a4cddfbd1e1a3b1ff27c574b38120affb0cf40cfbf25b950e4920fed6fe930e"
  ],
  "fotos/varanda.webp": [
    8632820,
    385554,
    "a01b649a05bf018da29047a00981d150421ba472ea67417a405c1ba8ce4962eb"
  ],
  "fotos/vista-piscina.webp": [
    9018374,
    610098,
    "66b7b509aebd5d49dae47f1daf286e74d9b79ed190e1d61c55b1aee94e503580"
  ],
  "fotos/vista.webp": [
    9628472,
    174794,
    "fd11e37e2507b06b370a424b5b358bcf8629b5dd3ecd58f17ea915f825dd8cf3"
  ],
  "2.mp4": [
    null,
    28285164,
    "43af0a98fc521953436e84bd5e4bb353df255d41637487b402b4b9a5e0e814d2"
  ],
  "3.mp4": [
    null,
    26640214,
    "c8c4aaad0e29dd6422ae0b5c1df9734b0a3e22f34bb4c01a46057ac0207e34d1"
  ],
  "4.mp4": [
    null,
    21421317,
    "4d65480374b327d67f304bd27d02ff73aa2cd433c135833dc7498952f303a2b5"
  ],
  "5.mp4": [
    null,
    22320399,
    "7b11bdfb74103183ffc17a75a618f1811b2e48b9290c7f0ed628414a5f3086f7"
  ],
  "0.mp4": [
    null,
    15523455,
    "241dc97138ed615e968290a30c3555c2966dc64ee7bc94085c89d8bf7a662143"
  ],
  "1.mp4": [
    null,
    14104220,
    "dd0f7aaf3906023f479d729dafcc3b239c7f8f1117e0109f26e456552b9ba3f0"
  ]
}
for (const [name,[offset,size,digest]] of Object.entries(clips)){
  const bytes = offset === null ? Buffer.concat(Array.from({length:Math.ceil(size/10500000)},(_,n)=>read(name+'.'+n))) : fotos.subarray(offset,offset+size)
  if(bytes.length !== size || createHash('sha256').update(bytes).digest('hex') !== digest) throw Error('Material incompleto em '+name)
  writeFileSync(new URL(name,base),bytes)
}

// Visita com a Sofia. Verifique cada vídeo completo antes de publicar os dois percursos.
const visita26 = new URL('../sofia-26/',base)
mkdirSync(visita26,{recursive:true})
const filmes26 = {
  "0.mp4": [
    4,
    "f71ff4e8cee2ff4f0045852332217068f18de78238b482e90fa40c76316c6c49"
  ],
  "1.mp4": [
    4,
    "88ddb4783081a43ede4262aa3ff229e53d7e85ecd2af9f6577f2f3e10b31a4e7"
  ],
  "2.mp4": [
    6,
    "47abb534ad19d4a6275915b1755dd8ab1a55b49db8dd5cf250b83b47f114de82"
  ],
  "3.mp4": [
    6,
    "15626a78c20b08d68728891fe29358cc28797f5ac80f402be8863519539bdcf3"
  ],
  "4.mp4": [
    6,
    "1d4a08437dc6633f2cb5dda359f17995d9a28b464c2720047199ede01d0f779c"
  ]
}
for(const [filme,[n,digest]] of Object.entries(filmes26)){
  const bytes = Buffer.concat(Array.from({length:n},(_,i)=>read('../atlantico-26/'+filme+'.'+i)))
  if(createHash('sha256').update(bytes).digest('hex') !== digest) throw Error('Vídeo incompleto em '+filme)
  writeFileSync(new URL(filme,visita26),bytes)
}

// Abertura sobre a orla e escolha no próprio quadro animado.
const orla = new URL('../sofia-orla/',base)
mkdirSync(orla,{recursive:true})
const visitaOrla = {
  "0.mp4": [
    3,
    "b12939b6897273e77665a801d7c8ec5104a83cf601fbde16327ff6f9686e2b7f"
  ],
  "1.mp4": [
    6,
    "b14bdf8914785f8bf3a96c3161cf8730715aa38332c1204cffbd05ae9660adc2"
  ]
}
for(const [name,[n,digest]] of Object.entries(visitaOrla)){
  const clip = Buffer.concat(Array.from({length:n},(_,i)=>read('../atlantico-orla/'+name+'.'+i)))
  if(createHash('sha256').update(clip).digest('hex') !== digest) throw Error('Vídeo incompleto em '+name)
  writeFileSync(new URL(name,orla),clip)
}
