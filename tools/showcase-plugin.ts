import type {Plugin} from 'vite';
import {featuredProjects, services, templates} from '../shared/showcase.ts';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]!));
}

export default function showcasePlugin(): Plugin {
  return {
    name: 'spatial-showcase',
    configureServer(server) {
      // Local previews keep their changes in memory and never write to production.
      const hidden = new Set<string>();
      server.middlewares.use('/api/vitrine', async (req, res) => {
        res.setHeader('Content-Type','application/json');
        res.setHeader('Cache-Control','no-store');
        if(req.method==='POST'){
          if(!req.headers.authorization){res.statusCode=403;res.end('{}');return;}
          try{
            let body='';for await(const chunk of req)body+=chunk;
            const {slug,visible}=JSON.parse(body);
            if(!featuredProjects.some(p=>p.slug===slug)||typeof visible!=='boolean')throw Error();
            if(visible)hidden.delete(slug);else hidden.add(slug);
          }catch{res.statusCode=400;res.end('{}');return;}
        }
        res.end(JSON.stringify({visible:featuredProjects.map(p=>p.slug).filter(id=>!hidden.has(id))}));
      });
    },
    transformIndexHtml(html) {
      if (!html.includes('<!-- spatial:featured -->')) return html;
      const cards = featuredProjects.map(p => `<a class="study client reveal" href="/visitar/${encodeURIComponent(p.slug)}"><div class="study-media"><img loading="lazy" src="${escapeHtml(p.cover)}" alt="" width="1200" height="630"></div><div class="study-meta"><div><small>${escapeHtml(p.kind)}</small><h3>${escapeHtml(p.name)}</h3></div><svg class="sp-arrow" aria-hidden="true" viewBox="0 0 20 20"><path d="M4 16 16 4M5 4h11v11"/></svg></div></a>`).join('');
      const data = JSON.stringify({services, templates}).replace(/</g, '\\u003c');
      return html.replace('<!-- spatial:featured -->', () => cards).replace('<!-- spatial:catalog -->', () => `<script type="application/json" id="studio-catalog">${data}</script>`);
    },
  };
}
