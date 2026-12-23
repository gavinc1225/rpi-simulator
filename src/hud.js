// hud.js: the aiming mark, and the clock in the top left. createHud({ clock, state }) → { aim('' | 'on' | 'on lock'), update(dt) }.
const $ = id => document.getElementById(id);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], two = n => String(n).padStart(2, '0');
export function createHud({ clock, state }) {
  // ---- the diamond stays in the exact middle of the view (css/hud.css); aim() in player.js scores holds round the same point
  const frame = $('frame'), mark = frame.firstElementChild, calm = matchMedia('(prefers-reduced-motion: reduce)'); let mode = '', swings = state?.swings || 0;
  // ---- the clock: RPI time, whatever zone the visitor is in
  const box = $('clock'), time = box.firstElementChild, [hm, half, day] = time.querySelectorAll('b, i, span'); let h24 = false, was = '', since = 1; try { h24 = localStorage.getItem('gh-hour24') === '1'; } catch { /* private mode */ }
  const put1 = (n, s) => { if (n.textContent !== s) n.textContent = s; };
  function tell() {
    const ms = clock.now(), k = Math.floor(ms / 60000) + '|' + h24; if (k === was) return; was = k;
    const p = clock.parts(ms), a = p.hour < 12 ? 'AM' : 'PM', t = h24 ? two(p.hour) + ':' + two(p.minute) : (p.hour % 12 || 12) + ':' + two(p.minute), d = `${p.weekday}, ${MONTHS[p.month - 1]} ${p.day}`;
    put1(hm, t); put1(half, h24 ? '' : a); put1(day, d); time.dateTime = new Date(ms).toISOString().slice(0, 16) + 'Z';
    box.setAttribute('aria-label', `${t}${h24 ? '' : ' ' + a}, ${d}, Troy, New York time. Switch to ${h24 ? 12 : 24}-hour time`); }
  box.onclick = () => { h24 = !h24; try { localStorage.setItem('gh-hour24', h24 ? '1' : '0'); } catch { /* private mode */ } tell(); $('view').focus(); };   // focus goes back, or Space would press the clock
  return {
    aim(s) { mode = s; frame.className = s; },   // '' hidden, 'on' ready to swing, 'on lock' a hold is picked
    update(dt) {                                               // every frame, on the title too
      if (mode && state && state.swings !== swings) { swings = state.swings; if (!calm.matches) mark.animate([{ transform: 'none' }, { transform: 'scale(1.2)', offset: .3 }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }); }
      if ((since += dt) < .2) return; since = 0; tell(); },
  };
}
