// visitors.js: "1,204 visitors · 3 playing now" on the title screen and in the menu. Asks api/players.js once on the title screen, then once a minute while someone plays.
// If the counter cannot be reached the line stays empty; the game never waits for it.
export function createVisitors(store, playing) {
  if (/^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname) && !new URLSearchParams(location.search).has('count')) return { ask() {} };   // work on the game is not a visit
  const id = '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16)), n = v => v.toLocaleString('en-US'); let busy = false, last = 0;
  async function ask() {
    if (busy || document.hidden) return; busy = true; last = Date.now(); const first = !store.get('visited');
    try { const r = await fetch('/api/players', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ first, id: playing() ? id : undefined }) });
      if (r.ok) { const { total, now } = await r.json(); if (first) store.set('visited', '1'); for (const e of document.querySelectorAll('.count')) e.textContent = `${n(total)} visitor${total === 1 ? '' : 's'}${now ? ` · ${n(now)} playing now` : ''}`; } } catch { /* offline */ }
    busy = false; }
  setInterval(() => { if (playing()) ask(); }, 60_000); document.addEventListener('visibilitychange', () => { if (playing() && Date.now() - last > 60_000) ask(); });
  ask(); return { ask };
}
