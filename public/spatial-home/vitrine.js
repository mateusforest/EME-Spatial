(() => {
  const section = document.querySelector('#projetos');
  const grid = section?.querySelector('.client-grid');
  if (!grid) return;
  const links = document.querySelectorAll('a[href="#projetos"]');
  const cards = Array.from(grid.querySelectorAll('a.client'));
  let revision = 0;
  async function sync() {
    const id = ++revision;
    try {
      const res = await fetch('/api/vitrine', { cache: 'no-store', signal: AbortSignal.timeout(9000) });
      if (!res.ok) throw Error();
      const { visible } = await res.json();
      if (id !== revision || !Array.isArray(visible)) return;
      const active = cards.filter((c) => visible.includes(c.pathname.split('/')[2]));
      grid.replaceChildren(...active);
      section.hidden = !active.length;
      links.forEach((a) => {
        a.hidden = !active.length;
      });
      if (location.hash === '#projetos' && active.length && id === 1) section.scrollIntoView();
    } catch {
      /* Preserve the last confirmed state. */
    }
  }
  void sync();
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) void sync();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void sync();
  });
})();
