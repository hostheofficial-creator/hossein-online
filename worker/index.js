// Runs at Cloudflare. Answers questions (/api/ask), gets ready for them (/api/ready), sends films in pieces, and leaves everything else to the finished pages.
import text from '../facts/hossein.md';
import { answer, check, split, vectors } from './helios.js';

const facts = split(text);
const no = (status, error) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

// Checked first. Returns the message, or a refusal
async function open(request, env, longest) {
  if (request.method !== 'POST') return no(405, 'method');
  // Only this website may ask, not other websites
  if (request.headers.get('origin') !== new URL(request.url).origin) return no(403, 'origin');
  if (!(Number(request.headers.get('content-length')) <= longest)) return no(413, 'long');
  const { success } = await env.SLOW_DOWN.limit({ key: new URL(request.url).pathname + (request.headers.get('cf-connecting-ip') || '') });
  return success ? request.json().catch(() => null) : no(429, 'fast');
}
// Only the reason goes into the log, never the question
function failed(e) {
  console.error('helios:', e?.message);
  return /3036|4006|daily free allocation/i.test(e?.message) ? no(503, 'empty') : no(502, 'model');
}

async function ask(request, env) {
  const body = await open(request, env, 20000); if (body instanceof Response) return body;
  const asked = check(body); if (!asked) return no(400, 'question');
  try {
    return new Response(await answer(env.AI, facts, asked), { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
  } catch (e) { return failed(e); }
}

// Called when the chat opens, so that the first answer does not have to wait for the facts to be prepared
async function ready(request, env) {
  const body = await open(request, env, 0); if (body instanceof Response) return body;
  try { await vectors(env.AI, facts); return new Response(null, { status: 204 }); } catch (e) { return failed(e); }
}

// iPhones only play films that arrive in pieces, and Cloudflare's file hosting does not do that by itself
async function film(request, env) {
  const file = await env.ASSETS.fetch(new Request(request.url, { method: 'GET' }));
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  const headers = new Headers(file.headers); headers.set('accept-ranges', 'bytes');
  if (file.status !== 200 || request.method !== 'GET' || !range || !(range[1] + range[2])) return new Response(request.method === 'HEAD' ? null : file.body, { status: file.status, headers });
  const all = await file.arrayBuffer(), size = all.byteLength;
  const from = range[1] ? +range[1] : Math.max(0, size - +range[2]), to = range[1] && range[2] ? Math.min(+range[2], size - 1) : size - 1;
  headers.delete('content-length');
  if (from > to) { headers.set('content-range', `bytes */${size}`); return new Response(null, { status: 416, headers }); }
  headers.set('content-range', `bytes ${from}-${to}/${size}`);
  return new Response(all.slice(from, to + 1), { status: 206, headers });
}

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/ask') return ask(request, env);
    if (pathname === '/api/ready') return ready(request, env);
    if (pathname.endsWith('.mp4')) return film(request, env);
    return env.ASSETS.fetch(request);
  }
};
