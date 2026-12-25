// players.js: how many people have visited, and how many are online: heard from in the last five minutes. Runs on Vercel; the numbers live in a Redis store (Upstash).
// Nothing personal is kept: a total, and random numbers, one per browser, dropped five minutes after they were last heard from.
const env = process.env, AWAY = 300_000;
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(req) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL, token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return json({ error: 'no store' }, 503);
  let from; try { from = new URL(req.headers.get('origin')).host; } catch { /* no origin */ } if (from !== req.headers.get('host')) return json({ error: 'wrong site' }, 403);
  const { id, first } = await req.json().catch(() => null) ?? {}; if (id !== undefined && !/^[0-9a-f-]{36}$/.test(id)) return json({ error: 'bad id' }, 400);
  const live = env.VERCEL_ENV === 'production' ? 'live' : 'test', total = `${live}:visitors`, now = `${live}:playing`, t = Date.now();   // test copies of the site keep their own count
  const ask = [first === true ? ['INCR', total] : ['GET', total], ['ZREMRANGEBYSCORE', now, 0, t - AWAY], ...(id ? [['ZADD', now, t, id]] : []), ['ZCARD', now]];
  try {
    const r = await fetch(`${url}/pipeline`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(ask), signal: AbortSignal.timeout(4000) }), a = await r.json();
    if (!r.ok || a.some(q => q.error)) throw Error('store'); return json({ total: +a[0].result || 0, now: a.at(-1).result });
  } catch { return json({ error: 'store' }, 502); }
}
