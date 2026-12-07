// Palco do 3D do Residencial Atlântico: um cenário por vez. Cada cenário baixa o próprio código só quando
// o visitante entra nele e libera tudo ao sair. O cenário vai no hash (#predio, #planta); o final, na query.
import { lerRota, escreverRota } from './rota.js';
import { criarTrocador } from './trocador.js';

const CENAS = {
  predio: { nome: 'Prédio', carregar: () => import('./cenas/predio.js') },
  planta: { nome: 'Planta', carregar: () => import('./cenas/planta.js') },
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
function marcarBarra(id) {
  barra.querySelectorAll('a').forEach((a) => { if (a.dataset.cena === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}

const trocador = criarTrocador({
  cenas: Object.fromEntries(ids.map((id) => [id, CENAS[id].carregar])),
  alvo,
  aoMudar({ fase, id, progresso }) {
    if (fase === 'carregando') {
      erro.hidden = true; carregando.hidden = false;
      carregando.textContent = progresso > 0 && progresso < 1 ? `Carregando ${CENAS[id].nome.toLowerCase()}… ${Math.round(progresso * 100)}%` : `Carregando ${CENAS[id].nome.toLowerCase()}…`;
    } else if (fase === 'pronto') {
      carregando.hidden = true; veu.classList.remove('ativo');
    } else {
      carregando.hidden = true; erro.hidden = false; erro.querySelector('button').focus();
    }
  },
});

let rota = lerRota(location.hash, location.search, ids);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function abrir() {
  marcarBarra(rota.cena);
  const params = { final: rota.final, ui };
  if (trocador.atual() === rota.cena) return trocador.ir(rota.cena, params);
  if (trocador.atual() !== null) { veu.classList.add('ativo'); await espera(FADE); }
  else veu.classList.add('ativo');
  return trocador.ir(rota.cena, params);
}

window.addEventListener('hashchange', () => { rota = lerRota(location.hash, location.search, ids); abrir(); });
alvo.addEventListener('palco:ir', (e) => { location.hash = '#' + e.detail.cena; });
alvo.addEventListener('palco:rota', (e) => {
  rota = { ...rota, final: e.detail.final };
  const { hash, search } = escreverRota(rota);
  history.replaceState(null, '', location.pathname + search + hash);
});
erro.querySelector('button').addEventListener('click', () => { erro.hidden = true; abrir(); });

// para medir desempenho: ?depurar expõe o cenário ativo (info(): triângulos, chamadas, geometrias, texturas)
if (new URLSearchParams(location.search).has('depurar')) window.__palco = trocador;

abrir();
