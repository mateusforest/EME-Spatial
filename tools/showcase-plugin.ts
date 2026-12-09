import type {Plugin} from 'vite';
import {featuredProjects, services, templates} from '../shared/showcase.ts';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]!));
}

export default function showcasePlugin(): Plugin {
  return {
    name: 'spatial-showcase',
    transformIndexHtml(html) {
      if (!html.includes('<!-- spatial:featured -->')) return html;
      const cards = featuredProjects.map(p => `<a class="study client reveal" href="/visitar/${encodeURIComponent(p.slug)}"><div class="study-media"><img loading="lazy" src="${escapeHtml(p.cover)}" alt="" width="1200" height="630"></div><div class="study-meta"><div><small>${escapeHtml(p.kind)}</small><h3>${escapeHtml(p.name)}</h3></div><span aria-hidden="true">↗</span></div></a>`).join('');
      const data = JSON.stringify({services, templates}).replace(/</g, '\\u003c');
      return html.replace('<!-- spatial:featured -->', () => cards).replace('<!-- spatial:catalog -->', () => `<script type="application/json" id="studio-catalog">${data}</script>`);
    },
  };
}
