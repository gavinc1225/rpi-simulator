// visitors.js: "1,204 visitors · 3 online" on the title screen and in the menu, and a small "3 online" by the clock. Asks api/players.js on arrival, then every three minutes
// while the page is in view; online means heard from in the last five. If the counter cannot be reached the lines stay empty; the game never waits for it.
const EVERY = 180_000;
export function visitors(store) {
  if (/^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname) && !new URLSearchParams(location.search).has('count')) return;   // work on the game is not a visit
  const n = v => v.toLocaleString('en-US'); let id = store.get('id'), busy = false, last = 0;   // the same number after a reload, so nobody is online twice
  if (!id) { id = '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16)); store.set('id', id); }
  async function ask() {
    if (busy || document.hidden || Date.now() - last < EVERY - 5000) return; busy = true; last = Date.now(); const first = !store.get('visited');
    try { const r = await fetch('/api/players', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ first, id }) });
      if (r.ok) { const { total, now } = await r.json(); if (first) store.set('visited', '1'); document.getElementById('online').textContent = `${n(now)} online`; for (const e of document.querySelectorAll('.count')) e.textContent = `${n(total)} visitor${total === 1 ? '' : 's'} · ${n(now)} online`; } } catch { /* offline */ }
    busy = false; }
  setInterval(ask, EVERY); document.addEventListener('visibilitychange', ask); ask();
}
