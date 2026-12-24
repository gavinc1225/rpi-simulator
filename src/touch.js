// touch.js: thumbs. A joystick on the left, looking around on the right, and the round buttons. Phones sometimes swallow a "finger up" (system swipe, notification,
// app switch, one finger too many), so nothing here waits for one: the newest finger always wins, and release() lets go of everything.
const FULL = 36, SPRINT = 52, KNOB = 42;   // pixels from where the thumb came down: full walking speed, sprint, and how far the knob travels
// acts: button id -> what a press does, decided as it goes down (the name of a switch to hold, or nothing once it has done its work). keys(): set the switches from `held` again
export function createTouch({ canvas, input: I, held, acts, turn, keys, ready }) {
  const $ = id => document.getElementById(id), ring = $('stick'), nub = $('nub'), btn = new Map(); let stick = null, look = null;   // btn: pointerId -> the finger on a button
  const unpress = id => { const f = btn.get(id); btn.delete(id); if (f?.act && ![...btn.values()].some(o => o.act === f.act)) held.delete(f.act); };
  const up = e => { const id = e.pointerId; if (stick?.id === id) { stick = null; ring.hidden = true; } else if (look?.id === id) look = null; else if (btn.has(id)) unpress(id); else return; keys(); };
  // forget: also drop presses the player has not seen yet, so a jump does not fire when the game comes back
  const release = forget => { stick = look = null; ring.hidden = true; for (const id of [...btn.keys()]) unpress(id); if (forget) for (const k of ['jump', 'swing', 'dive', 'glide']) I.tap[k] = false; keys(); };
  const down = e => { const f = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(f.id); if (f.x < innerWidth * .45) { stick = f; I.x = I.z = 0; I.run = false; ring.hidden = false; ring.classList.remove('run'); ring.style.left = f.x + 'px'; ring.style.top = f.y + 'px'; nub.style.transform = ''; } else look = f; };
  const move = e => {
    if (stick?.id === e.pointerId) { const dx = e.clientX - stick.x, dy = e.clientY - stick.y, d = Math.hypot(dx, dy) || 1, v = Math.min(1, d / FULL), k = Math.min(1, KNOB / d); I.x = dx / d * v; I.z = -dy / d * v; I.run = d > SPRINT; ring.classList.toggle('run', I.run); nub.style.transform = `translate(${dx * k}px, ${dy * k}px)`; return; }
    const f = look?.id === e.pointerId ? look : btn.get(e.pointerId); if (f) { turn(e.clientX - f.x, e.clientY - f.y, .0055); f.x = e.clientX; f.y = e.clientY; }   // a thumb on a button can also slide to look around
  };
  for (const id in acts) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); if (!ready()) return; b.setPointerCapture(e.pointerId); const act = acts[id](); btn.set(e.pointerId, { b, act, x: e.clientX, y: e.clientY }); if (act) { held.add(act); I[act] = I.tap[act] = true; } });
    for (const t of ['touchend', 'touchcancel']) b.addEventListener(t, e => { if (!e.targetTouches.length) { for (const [k, f] of [...btn]) if (f.b === b) unpress(k); keys(); } }); }   // no finger left on this button, whatever we were told
  // the first finger on an empty screen: anything still held is stale. In the capture phase, so it runs before whatever that finger is about to press
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && e.isPrimary) release(); else up(e); }, true);
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(t, up);
  for (const t of ['touchend', 'touchcancel']) addEventListener(t, e => { if (!e.touches.length) release(); });
  for (const t of ['blur', 'pagehide']) addEventListener(t, () => release(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) release(true); });
  return { down, move, release, get walking() { return !!stick; } };
}
