// touch_test.js: can the joystick, looking around or a round button get stuck? Real multi-touch in a phone-sized Chrome. Open the game with ?debug&touch&q=low (390 x 800, touch emulation on) and run this
// through any Chrome driver that passes { ev, shot, sleep, send, log }: ev(js) runs in the page, send(method, params) is raw DevTools. Prints one line per check and a total; returns the number that failed.
module.exports = async ({ ev, sleep, send, log }) => {
  let bad = 0, n = 0; const ok = (name, pass, x) => { n++; if (!pass) bad++; if (!pass || !/^order/.test(name)) log((pass ? 'ok   ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(x))); };
  await ev(`game.play(); game.clock.set('13:00'); 1`); await sleep(3500);   // the title sheet lifts away
  // by hand from here on. __drop: the phone swallows every sign that a finger left
  await ev(`game.hold(true); game.step(2); window.__drop = false; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'touchend', 'touchcancel']) addEventListener(t, e => { if (__drop) e.stopImmediatePropagation(); }, true); 1`);
  const at = await ev(`(() => { const o = { stick: [innerWidth * .2, innerHeight * .7], look: [innerWidth * .6, innerHeight * .42] }; for (const k of ['tj', 'ts', 'tc', 'tb', 'gear']) { const r = document.getElementById(k).getBoundingClientRect(); o[k] = [r.x + r.width / 2, r.y + r.height / 2]; } return o; })()`);
  // Chrome wants every finger that is down for touchStart and touchMove, but for touchEnd the ones that leave. Moves arrive with the next frame, so wait for it
  const on = new Map(), touch = async (type, ids = [...on.keys()]) => { const r = await send('Input.dispatchTouchEvent', { type, touchPoints: ids.map(id => ({ id, x: on.get(id)[0], y: on.get(id)[1] })) }); if (r?.error) log('TOUCH ' + type + ' ' + r.error.message); if (type === 'touchMove') await ev('new Promise(r => requestAnimationFrame(() => setTimeout(r)))'); };
  const put = async (id, where) => { on.set(id, [...at[where]]); await touch('touchStart'); }, slide = async (id, dx, dy) => { const p = on.get(id); p[0] += dx; p[1] += dy; await touch('touchMove'); }, lift = async (...ids) => { await touch('touchEnd', ids); for (const id of ids) on.delete(id); };
  const swallow = async (...ids) => { await ev('__drop = true'); await lift(...ids); await ev('__drop = false'); };   // these fingers leave and the page is never told
  const get = () => ev(`(() => { const { tap, ...i } = game.player.input, s = game.player.state; return { ...i, tap: ['jump', 'swing', 'dive', 'glide'].some(k => tap[k]), ring: !document.getElementById('stick').hidden, yaw: s.camYaw, mode: s.mode }; })()`);
  const still = s => !s.x && !s.z && !s.run && !s.jump && !s.swing && !s.dive && !s.glide && !s.ring;
  // everything let go; the switches also stay off once an unrelated key makes the game read its keys again
  const clean = async (name, tap) => { const a = await get(); await ev(`dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); 1`); const b = await get(); ok(name + ': all let go', still(a) && still(b) && !(tap && a.tap), a); };
  const works = async name => {   // the next touches do what they should
    await put(1, 'stick'); await slide(1, 0, -40); const a = await get(); await put(2, 'look'); await slide(2, 30, 0); const b = await get(); await put(3, 'ts'); const c = await get(); await lift(3); const d = await get(); await lift(2); await lift(1); const e = await get();
    ok(name + ': next touch works', a.z > .99 && Math.abs(a.x) < .01 && !a.run && a.ring && Math.abs(b.yaw - a.yaw) > .05 && c.swing && !d.swing && d.z > .99 && still(e), { a, b, c, d, e }); };
  const reset = async () => { if (on.size) await lift(...on.keys()); await ev(`(() => { const p = game.player; if (p.state.mode === 'board') p.toggleBoard(); for (const k in p.input.tap) p.input.tap[k] = false; game.travel(42, 3); })()`); };
  const scene = async () => { await put(1, 'stick'); await slide(1, 0, -60); await put(2, 'look'); await slide(2, 20, 0); await put(3, 'ts'); await put(4, 'tj'); };

  // how the joystick feels
  await put(1, 'stick'); await slide(1, 18, 0); let a = await get(); await slide(1, 20, 0); let b = await get(); await slide(1, 16, 0); let c = await get(); const nub = await ev(`document.getElementById('nub').style.transform`); await lift(1);
  ok('joystick: half, full, sprint', Math.abs(a.x - .5) < .03 && b.x === 1 && !b.run && c.run && /^translate\(42px/.test(nub), { a, b, c, nub }); await clean('joystick');

  // joystick + look + two buttons, let go in every order
  const orders = (l, r = []) => l.length ? l.flatMap(x => orders(l.filter(y => y !== x), [...r, x])) : [r]; let odd = 0;
  for (const o of orders([1, 2, 3, 4])) { await scene(); let good = true, s; for (const id of o) { await lift(id); s = await get(); if ((s.z > .9) !== on.has(1) || s.ring !== on.has(1) || s.swing !== on.has(3) || s.jump !== on.has(4)) good = false; } if (on.has(2)) good = false; if (!good || !still(s)) odd++; ok('order ' + o.join(''), good && still(s), s); }
  ok('24 orders of letting go', !odd, odd); await clean('orders'); await works('orders'); await reset();

  // finger-ups the page never hears of
  await scene(); await swallow(1, 2, 3, 4); await put(5, 'look'); await lift(5); await clean('all four swallowed, then one tap'); await works('all four swallowed'); await reset();
  await scene(); await swallow(1, 2, 3, 4); await put(5, 'tb'); a = await get(); await lift(5); ok('all four swallowed, then a button: only that button', still(a), a); await clean('all four swallowed, then a button'); await reset();
  await put(2, 'look'); await put(1, 'stick'); await slide(1, 0, -60); await swallow(1); await put(5, 'stick'); a = await get(); await slide(5, 40, 0); b = await get(); await lift(5); c = await get(); ok('joystick finger swallowed while looking: a new thumb takes over', still({ ...a, ring: false }) && b.x > .99 && still(c), { a, b, c }); await lift(2); await clean('joystick finger swallowed'); await works('joystick finger swallowed'); await reset();
  await put(1, 'stick'); await slide(1, 0, -40); await put(2, 'look'); await swallow(2); await put(5, 'look'); a = await get(); await slide(5, 30, 0); b = await get(); ok('look finger swallowed while walking: a new thumb takes over', Math.abs(a.yaw - b.yaw) > .05 && b.z > .99, { a, b }); await lift(5); await lift(1); await clean('look finger swallowed'); await reset();
  await put(1, 'stick'); await slide(1, 0, -40); await put(3, 'ts'); await swallow(3); await put(5, 'ts'); await lift(5); a = await get(); ok('Swing finger swallowed while walking: the next tap on it lets go', !a.swing && a.z > .99, a); await lift(1); await clean('Swing finger swallowed'); await reset();

  // two fingers on the Board/Glide button: glide in the air, then a second one after landing
  await ev(`(() => { const p = game.player; p.pos.y += 40; p.vel.y = 0; p.state.ground = false; })()`); await put(1, 'tb'); a = await get(); await ev(`game.player.state.mode = 'foot'; game.player.state.ground = true; 1`); await put(2, 'tb'); b = await get(); await lift(1); c = await get(); await lift(2);
  ok('Board/Glide: decided when pressed', a.glide && b.mode === 'board' && !c.glide, { a, b, c }); await clean('Board/Glide with two fingers'); await reset();

  // the game loses the screen, or a panel opens, in the middle of it all
  for (const [name, js, back] of [['blur', `dispatchEvent(new Event('blur'))`], ['pagehide', `dispatchEvent(new Event('pagehide'))`], ['hidden', `Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden`], ...['menu', 'char', 'big', 'pass'].map(p => ['panel ' + p, `game.ui.show('${p}')`, 'game.ui.hide()'])]) {
    await scene(); await ev(js + '; 1'); await clean(name, true); await slide(1, 9, 9); await slide(2, 9, 9); await clean(name + ', fingers still sliding', true); if (back) await ev(back + '; 1'); await lift(1, 2, 3, 4); await works(name); await reset(); }
  // the Menu button itself, tapped while walking; a tap outside closes the menu again
  await put(1, 'stick'); await slide(1, 0, -60); await ev(`document.getElementById('gear').click(); 1`); await clean('Menu while walking', true); await lift(1);
  at.out = await ev(`(() => { for (let y = 5; y < innerHeight; y += 10) for (let x = 5; x < innerWidth; x += 10) if (document.elementFromPoint(x, y)?.id === 'view') return [x, y]; return null; })()`);
  if (at.out) { await put(2, 'out'); await lift(2); const open = await ev('game.ui.open || null'); ok('a tap outside closes the menu', !open, open); } else { log('skip a tap outside closes the menu: the menu fills this screen'); await ev('game.ui.hide(); 1'); } await works('Menu while walking');
  // the character panel still turns the body under a finger, and closes ready to play
  await ev(`game.ui.show('char'); game.step(1); 1`); const yaw = 'game.orbit.yaw', o0 = await ev(yaw); at.body = [at.look[0], 200]; await put(1, 'body'); await slide(1, 40, 0); const o1 = await ev(yaw); await lift(1); ok('character panel: drag turns the body', Math.abs(o0 - o1 - .36) < .01, [o0, o1]); await ev('game.ui.hide(); 1'); await works('character panel');
  log(`${n - bad} of ${n} passed, ${bad} failed`); return bad;
};
