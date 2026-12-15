import geist from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url';
import { fill, paymentText, quoteResult } from '../../shared/quote';
import type { Quote } from '../../shared/quote';
import { icons } from './proposal-icons';

// Marcas que o portal já conhece: a proposta desses projetos abre preenchida.
export const kits: Record<string, { name?: string; client?: string; short?: string; logo?: string; cover?: string }> = {
  'primum-residencial': {
    name: 'Primum',
    client: 'Benetton Empreendimentos',
    short: 'Benetton',
    logo: '/assets/capas/benetton.svg',
    cover: '/assets/capas/primum-proposta.webp',
  },
  absoluto: { short: 'São Marcos' },
  'residencial-atlantico': { short: 'Sônego', logo: '/assets/residencial-atlantico/sonego-claro.png' },
  'residencial-club-veneto': { logo: '/assets/club-veneto/logo-club-veneto-branco.png' },
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const money = (n: number) => esc(n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const line = (n: string, d: string) => `<div class="row"><b>${n}</b><p>${d}</p></div>`;
// Luminância relativa (WCAG): decide se o texto sobre a cor escolhida é claro ou escuro.
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const proposalTitle = (q: Quote) =>
  ['Proposta', q.name.trim(), q.sheet.short.trim() || q.client.trim()].filter(Boolean).join(' - ');

export const proposalStyle = (origin: string) => `
@font-face{font-family:Geist;src:url('${new URL(geist, origin).href}') format('woff2');font-weight:100 900}
@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;background:#dfe5dd;color:#07382b;font:15.5px/22px Geist,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}p{margin:0}b{font-weight:560}
.sheet{width:210mm;min-height:296.5mm;margin:20px auto;padding:13mm 15mm 8mm;background:#fcfcf8;display:flex;flex-direction:column;break-after:page;overflow-wrap:anywhere}.sheet:last-child{break-after:auto}
header,footer{display:flex;justify-content:space-between;align-items:center}header{font-size:15px;margin-bottom:8mm}header span:last-child{display:flex;gap:14px}.logo{font-size:30px;line-height:30px;letter-spacing:-.05em}.logo b{font-weight:700}.soft{color:#465b53}
footer{margin-top:auto;border-top:1px solid #97afa2;padding-top:4mm;font-size:13px;line-height:18px}footer span:first-child{font-weight:540}
.hero{display:grid;grid-template-columns:64mm 1fr;height:87.5mm;background:var(--brand);color:var(--on);margin-bottom:6.5mm}.hero.solo{grid-template-columns:1fr}.hero>div{padding:7mm 6.6mm;display:flex;flex-direction:column;min-width:0}.hero>img{width:100%;height:87.5mm;object-fit:cover;display:block}
.mark{display:flex;align-items:center;min-height:38px;font-size:20px;line-height:25px;font-weight:560;margin-bottom:auto}.mark img{max-width:150px;max-height:60px;object-fit:contain;object-position:left}.mark.light img{background:#fff;padding:8px 10px;border-radius:6px}
.tag,.label{display:block;font-size:11px;line-height:14px;letter-spacing:.11em;text-transform:uppercase;font-weight:540}.hero h2{font-size:50px;font-weight:500;letter-spacing:-.045em;line-height:1.05;margin:5px 0 auto}.hero h2.mid{font-size:34px}.hero h2.long{font-size:26px}.hero .units{border-top:1px solid color-mix(in srgb,var(--on) 35%,transparent);padding-top:4.5mm;font-size:15px;margin-top:4mm}
.intro{font-size:18px;line-height:25.5px}h1{font-size:46px;font-weight:500;letter-spacing:-.045em;line-height:1.1;margin:1mm 0 5mm}.sheet>h2{font-size:27px;line-height:30px;font-weight:500;letter-spacing:-.035em;margin:6.5mm 0 3mm}
.item,.row{display:grid;border-top:1px solid #cddad2;break-inside:avoid;color:#324c42}.item{grid-template-columns:47px 197px 1fr;padding:13px 0}.row{grid-template-columns:204px 1fr;padding:8px 0}.item b,.row b{font-size:16.5px;color:#07382b;padding-right:16px}.item svg{width:24px;height:24px;stroke:#073d31;fill:none;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.price{background:#e3eee4;padding:6.4mm 7.4mm 8mm}.price strong{display:block;font-size:45px;line-height:54px;font-weight:540;letter-spacing:-.04em}.price strong.range{font-size:32px}.price>p{font-size:17px}.facts{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:16px;border-top:1px solid #afc7b6;margin-top:6mm;padding-top:5.5mm}.facts b{display:block;font-size:23px;line-height:30px;font-weight:540;letter-spacing:-.03em}.facts.many b{font-size:19px}
.next{background:var(--brand);color:var(--on);padding:5mm 6.4mm;margin:3mm 0 4mm;break-inside:avoid}.next b{display:block;font-size:20px;line-height:24px;font-weight:520;margin-bottom:6px}.next a{display:inline-block;margin-top:9px;color:inherit;font-weight:540;font-size:15px;text-decoration:none}
@media print{body{background:#fff}.sheet{margin:0}}
@media screen and (max-width:700px){.sheet{width:auto;min-height:0;margin:12px;padding:20px}.hero,.hero.solo,.item,.row,.facts{grid-template-columns:1fr;height:auto}.item svg{margin-bottom:6px}.hero>div{min-height:260px}header{flex-wrap:wrap;gap:8px}h1{font-size:36px}.price strong{font-size:34px}footer{margin-top:24px}}`;

// As duas folhas do modelo. Custos internos, impostos e margem nunca entram aqui.
export function proposalBody(q: Quote, logo: string, cover: string) {
  const t = quoteResult(q).terms,
    s = q.sheet;
  const text = (v: string) => esc(fill(v.trim(), q)).replace(/\n/g, '<br>');
  const units = t.units ? esc(t.units.toLocaleString('pt-BR') + ' ' + (s.unitLabel.trim() || 'unidades')) : '';
  const facts: [string, string][] = [];
  if (t.entry)
    facts.push([
      'Entrada' + (t.total ? ' de ' + t.entryPct.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%' : ''),
      money(t.entry),
    ]);
  if (t.monthly) facts.push([t.months ? t.months + ' mensalidades' : 'Mensalidade', money(t.monthly)]);
  if (t.balance && t.balance !== t.total) facts.push(['Saldo restante', money(t.balance)]);
  if (t.units && t.balance && t.balance !== t.total) facts.push(['Saldo por unidade', money(t.balancePerUnit)]);
  const day = q.date ? q.date.split('-').reverse().join('/') : '';
  const head = `<header><span class="logo"><b>eme</b>spatial<b>.</b></span><span><b>${text(s.title)}</b><span class="soft">${day}</span></span></header>`;
  const foot = (n: number) => `<footer><span>emespatial.com</span><span class="soft">0${n} &nbsp;/&nbsp; 02</span></footer>`;
  const payment = s.payment.trim() || paymentText(q);
  const phone = s.contact.replace(/\D/g, '');
  const contact =
    phone.length === 10 || phone.length === 11
      ? `<a href="https://wa.me/55${phone}">${text(s.contact)} ↗</a>`
      : phone.length > 11
        ? `<a href="https://wa.me/${phone}">${text(s.contact)} ↗</a>`
        : s.contact.trim()
          ? `<a>${text(s.contact)}</a>`
          : '';
  const on = luminance(s.color) > 0.3 ? '#0b2a20' : '#fbfaf2';
  const size = q.name.trim().length > 22 ? 'long' : q.name.trim().length > 8 ? 'mid' : '';
  const total = t.total ? money(t.total) + (t.high ? ' a ' + money(t.high) : '') : 'A definir';
  return `<main style="--brand:${s.color};--on:${on}"><section class="sheet">${head}<div class="hero${cover ? '' : ' solo'}"><div><div class="mark${s.logoLight ? ' light' : ''}">${logo ? `<img src="${esc(logo)}" alt="${esc(q.client)}">` : esc(s.short.trim() || q.client.trim() || 'Cliente')}</div><span class="tag">${text(s.tag)}</span><h2 class="${size}">${esc(q.name.trim() || 'Nome do projeto')}</h2>${units ? `<span class="units">${units}</span>` : ''}</div>${cover ? `<img src="${esc(cover)}" alt="">` : ''}</div>${q.intro.trim() ? `<p class="intro">${text(q.intro)}</p>` : ''}<h2>${text(s.deliverTitle)}</h2>${q.items
    .filter((i) => i.included && i.name.trim())
    .map(
      (i) =>
        `<div class="item"><svg viewBox="0 0 24 24" aria-hidden="true">${(icons[i.icon] || icons.certo).svg}</svg><b>${text(i.name)}</b><p>${text(i.detail)}</p></div>`,
    )
    .join(
      '',
    )}${foot(1)}</section><section class="sheet">${head}<p class="soft">${esc(q.client.trim() || 'Cliente')} &nbsp;/&nbsp; ${esc(q.name.trim() || 'Projeto')}</p><h1>${text(s.priceTitle)}</h1><div class="price"><span class="label soft">Valor total do projeto</span><strong${t.high ? ' class="range"' : ''}>${total}</strong>${units && t.perUnit && t.mode === 'unit' ? `<p>${units} × ${money(t.perUnit)} por unidade</p>` : units ? `<p>${units}</p>` : ''}${facts.length ? `<div class="facts${facts.length > 3 ? ' many' : ''}" style="--n:${facts.length}">${facts.map(([k, v]) => `<div><span class="label soft">${k}</span><b>${v}</b></div>`).join('')}</div>` : ''}</div><h2>${text(s.conditionsTitle)}</h2>${payment ? line('Pagamento proposto', text(payment)) : ''}${q.conditions
    .filter((c) => c.title.trim() || c.text.trim())
    .map((c) => line(text(c.title), text(c.text)))
    .join(
      '',
    )}${s.nextText.trim() || contact ? `<div class="next"><b>${text(s.nextTitle)}</b><p>${text(s.nextText)}</p>${contact}</div>` : ''}${foot(2)}</section></main>`;
}
// Documento completo. Com print, a janela de impressão abre assim que fonte e imagens carregam.
export const proposalPage = (q: Quote, body: string, origin: string, print = false) =>
  `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(proposalTitle(q))}</title><style>${proposalStyle(origin)}</style></head><body>${body}${print ? '<script>addEventListener("load",()=>document.fonts.ready.then(()=>setTimeout(print,150)))</script>' : ''}</body></html>`;
