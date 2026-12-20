// Catálogo único para o servidor, o estúdio e o simulador da equipe.
export const packs = [
  ['Essencial', 30, 49],
  ['Profissional', 100, 139],
  ['Estúdio', 250, 319],
]
export const plans = [
  ['Individual', 60, 79],
  ['Profissional', 150, 179],
  ['Estúdio', 360, 399],
]
export const levels = [
  ['Inicial', 10, 'Estudo de volume e luz', 'low', 1000],
  ['Padrão', 12, 'Primeira leitura dos materiais', 'medium', 2500],
  ['Elevado', 15, 'Texturas e sombras mais definidas', 'high', 5000],
  ['Realista', 20, 'Apresentação com luz e reflexos detalhados', 'xhigh', 9000],
  ['Ultrarrealista', 30, 'Acabamento fino para campanha', 'max', 15000],
]
export const clips = [
  ['Magi 2', 'magi-2', [85, 170, 255, 510], 20],
  ['Seedance 2.5', 'seedance-2-5', [425, 850, 1270, 2540], 55],
]
export const durations = [5, 10, 15, 30]
export const names = [
  'Render realista',
  'Interiores',
  'Vídeo com IA',
  'Apresentador digital',
  'Planta 2D',
  'Planta 3D',
  '3D imersivo',
  'Post para Instagram',
  'Landing page',
]
export const people = [
  ['Sofia', 'sofia-visita', 'Acolhedora'],
  ['Rafael', 'apresentador-estudio', 'Objetivo'],
  ['Clara', 'guia', 'Descontraída'],
]
export const sizes = { '16:9': '1536x864', '9:16': '864x1536', '4:5': '1024x1280', '1:1': '1024x1024' }
export function quote({ which, tier, model, seconds, out, person }) {
  if (typeof out !== 'string' || !Object.hasOwn(sizes, out) || ![0, 1, 2, 3].includes(which))
    throw Error('Confira a solução e o formato.')
  if (which < 2) {
    if (!Number.isInteger(tier) || !levels[tier]) throw Error('Escolha o grau de realismo.')
    return {
      credits: levels[tier][1],
      engine: 'OpenAI',
      quality: levels[tier][3],
      size: sizes[out],
      title: levels[tier][0],
    }
  }
  if (
    !durations.includes(seconds) ||
    ![0, 1].includes(model) ||
    out === '4:5' ||
    (which === 3 && (!Number.isInteger(person) || !people[person]))
  )
    throw Error('Confira o modelo, a duração e o formato.')
  return {
    credits: (clips[model][3] * seconds) / 5,
    engine: 'Lupa',
    tokens: clips[model][2][durations.indexOf(seconds)],
    title: clips[model][0] + ' · ' + seconds + ' s',
    providerModel: clips[model][1],
  }
}
export function interpret(text) {
  const s = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
  const dim = s.match(/(\d{1,2}(?:[.,]\d+)?)\s*m?\s*(?:x|×|por)\s*(\d{1,2}(?:[.,]\d+)?)\s*m?\b/)
  const which = /render/.test(s)
    ? /interior|sala|suite|quarto|cozinha/.test(s)
      ? 1
      : 0
    : /avatar|apresentador|corretora|sofia|\byara\b/.test(s)
      ? 3
      : /video|reels?|animacao|filmagem|drone/.test(s)
        ? 2
        : /landing|pagina|site\b/.test(s)
          ? 8
          : /instagram|\bpost\b|story|stories/.test(s)
            ? 7
            : /planta|estudo de volume|volumetria/.test(s) || dim
              ? /3d|volum/.test(s)
                ? 5
                : 4
              : /glb|imersiv|passeio|explorar.*3d/.test(s)
                ? 6
                : /interior|interiores|living|sala|suite|cozinha|quarto|banheiro/.test(s)
                  ? 1
                  : 0
  const dims = dim?.slice(1).map((x) => +x.replace(',', '.'))
  return {
    which,
    dims,
    seconds: Number(s.match(/\b(5|10|15|30)\s*s/)?.[1] || 5),
    out: /vertical|9:16|reels?|story/.test(s)
      ? '9:16'
      : /1:1|quadrado/.test(s)
        ? '1:1'
        : /4:5/.test(s) && which < 2
          ? '4:5'
          : /horizontal|16:9/.test(s) || which < 2
            ? '16:9'
            : '9:16',
    tier: /ultra/.test(s)
      ? 4
      : /inicial|rascunho/.test(s)
        ? 0
        : /padrao/.test(s)
          ? 1
          : /elevad/.test(s)
            ? 2
            : 3,
    light: /noite|noturn/.test(s)
      ? 'Noturna'
      : /amanhecer/.test(s)
        ? 'Amanhecer'
        : /tarde|por do sol|dourada/.test(s)
          ? 'Fim de tarde'
          : 'Luz natural',
  }
}
// Custo de cenário, nunca tratado como fatura. Impostos, taxa de uso, câmbio e refações são premissas.
export const scenario = {
  fx: 5.8,
  token: 0.0052,
  retry: 20,
  tax: 6,
  margin: 55,
  infra: 0.12,
  minutes: 0,
  hourly: 60,
  fixed: 500,
}
export function economics(params, offer, monthly = false) {
  const { fx, token, retry, tax, margin, infra, minutes, hourly, fixed } = params
  const [, quantity, revenue] = offer,
    unit = revenue / quantity,
    fee = revenue * (0.0399 + (monthly ? 0.007 : 0)) + 0.39
  const take = 1 - fee / revenue - tax / 100
  const rows = [
    ...levels.map(([name, credits, , , tokens]) => ({
      name,
      credits,
      usd: (tokens * 30 + 1000 * 5 + 2000 * 8) / 1e6,
    })),
    ...clips.flatMap(([name, , tokens, cost]) =>
      durations.map((s, i) => ({
        name: name + ' · ' + s + ' s',
        credits: (cost * s) / 5,
        usd: tokens[i] * token,
      })),
    ),
  ]
  return rows.map(({ name, credits, usd }) => {
    const expense = usd * fx * (1 + retry / 100) + infra + (minutes * hourly) / 60
    const gross = unit * credits,
      net = gross * take - expense,
      pct = (net / gross) * 100
    const minimum = take > margin / 100 ? Math.ceil(expense / (unit * (take - margin / 100))) : null
    return {
      name,
      credits,
      gross,
      net,
      pct,
      minimum,
      expense,
      breakEven: net > 0 ? Math.ceil(fixed / ((net * quantity) / credits)) : null,
    }
  })
}
