// Palco do 3D do Residencial Atlântico: um cenário por vez. Cada cenário baixa o próprio código só quando
// o visitante entra nele e libera tudo ao sair. O cenário vai no hash (#predio, #planta, #apartamento, #vista); final, andar e ambiente, na query.
// ?embed=1: aberto por cima da página do empreendimento (a página tem o próprio botão de fechar).
import { lerRota, escreverRota } from './rota.js';
import { criarTrocador } from './trocador.js';

const CENAS = {
  predio: { nome: 'Prédio', carregar: () => import('./cenas/predio.js') },
  planta: { nome: 'Planta', carregar: () => import('./cenas/planta.js') },
  apartamento: { nome: 'Apartamento', carregar: () => import('./cenas/apartamento.js') },
  vista: { nome: 'Vista', carregar: () => import('./cenas/vista.js') },
};
const ids = Object.keys(CENAS);
const $ = (s) => document.querySelector(s);
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FADE = reduz ? 120 : 300;

const alvo = $('#alvo');
const ui = { cabeca: $('#cabeca'), direita: $('#direita'), acoes: $('#acoes'), aviso: $('#aviso'), rotulos: $('#rotulos') };
const veu = $('#veu'), carregando = $('#carregando'), erro = $('#erro');

// barra de cenários
const barra = $('#cenas');
for (const id of ids) {
  const li = document.createElement('li'), a = document.createElement('a');
  a.href = '#' + id; a.textContent = CENAS[id].nome; a.dataset.cena = id;
  li.appendChild(a); barra.appendChild(li);
}
function linksDasCenas() {
  for (const a of barra.querySelectorAll('a')) {
    const { hash, search } = escreverRota({ ...rota, cena: a.dataset.cena });
    a.href = location.pathname + search + hash;
  }
}
function marcarBarra(id) {
  linksDasCenas();
  barra.querySelectorAll('a').forEach((a) => { if (a.dataset.cena === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const trocador = criarTrocador({
  cenas: Object.fromEntries(ids.map((id) => [id, CENAS[id].carregar])),
  alvo,
  transicao: () => espera(FADE), // o véu escurece antes de o cenário atual sair
  aoMudar({ fase, id, progresso }) {
    if (fase === 'carregando') {
      veu.classList.add('ativo'); erro.hidden = true; carregando.hidden = false;
      carregando.textContent = progresso > 0 && progresso < 1 ? `Carregando ${CENAS[id].nome.toLowerCase()}… ${Math.round(progresso * 100)}%` : `Carregando ${CENAS[id].nome.toLowerCase()}…`;
    } else if (fase === 'pronto') {
      carregando.hidden = true; veu.classList.remove('ativo');
    } else {
      carregando.hidden = true; erro.hidden = false; erro.querySelector('button').focus();
    }
  },
});

let rota = lerRota(location.hash, location.search, ids);
document.documentElement.classList.toggle('embed', rota.embed);
// por cima da página: Esc dentro do 3D também fecha (o foco está no iframe, e a página não recebe a tecla)
if (rota.embed && parent !== window) addEventListener('keydown', (e) => { if (e.key === 'Escape') parent.postMessage({ tipo: 'palco:fechar' }, location.origin); });
const ajustes = $('.ajustes');
ajustes.addEventListener('click', () => {
  ajustes.setAttribute('aria-expanded', String(ajustes.getAttribute('aria-expanded') !== 'true'));
});
function abrir() {
  ajustes.setAttribute('aria-expanded', 'false');
  marcarBarra(rota.cena);
  return trocador.ir(rota.cena, { final: rota.final, andar: rota.andar, ambiente: rota.ambiente, ui });
}

// Mesmo documento: conserva a hora do sol e evita recarregar a aplicação quando a query muda.
barra.addEventListener('click', e => {
  const link = e.target.closest('a[data-cena]');
  if (!link || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (rota.cena !== link.dataset.cena) alvo.dispatchEvent(new CustomEvent('palco:ir', { detail: { cena: link.dataset.cena } }));
});

// popstate cobre os links da barra (#cena) e o voltar do navegador, inclusive depois de um pushState
window.addEventListener('popstate', () => { rota = lerRota(location.hash, location.search, ids); abrir(); });
// palco:ir leva a outro cenário, podendo levar o final, o andar e o ambiente junto
alvo.addEventListener('palco:ir', (e) => {
  const { cena, ...resto } = e.detail;
  rota = { ...rota, ...resto, cena };
  const { hash, search } = escreverRota(rota);
  history.pushState(null, '', location.pathname + search + hash);
  abrir();
});
alvo.addEventListener('palco:rota', (e) => {
  rota = { ...rota, ...e.detail };
  const { hash, search } = escreverRota(rota);
  linksDasCenas();
  history.replaceState(null, '', location.pathname + search + hash);
});
erro.querySelector('button').addEventListener('click', () => { erro.hidden = true; abrir(); });

// para medir desempenho: ?depurar expõe o cenário ativo (info(): triângulos, chamadas, geometrias, texturas)
if (new URLSearchParams(location.search).has('depurar')) window.__palco = trocador;

abrir();
