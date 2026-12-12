// Website translation with Groq (free tier). Each English text is translated once per language,
// then saved in Supabase (table `translations`) so later visitors get it instantly.
// Vercel env var: GROQ_API_KEY (required). The server proves it may save translations with a key derived from it.
import crypto from 'node:crypto';
import { send, readJson, env } from './_lib.js';

const SB_URL = env('SUPABASE_URL') || 'https://ajuvjnlvlefvkeygrhjr.supabase.co';
const SB_KEY = env('SUPABASE_ANON_KEY') || 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ';
const LANGS = { fr: 'French', es: 'Spanish', pt: 'Portuguese', de: 'German', it: 'Italian', ar: 'Arabic', 'zh-CN': 'Simplified Chinese', hi: 'Hindi', sw: 'Swahili', yo: 'Yoruba', ig: 'Igbo', ha: 'Hausa', tr: 'Turkish', ru: 'Russian' };
const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const KEEP = 'Shop With Onyx, Onyx, Onyx Assistant, Charity Nwafor, Banking with God, Becoming Whole, Deesstrand, Shalom, Louis Vuitton, Puma, Reebok, Christian Louboutin, Prada, Givenchy, Clarks, Dior, Amazon, WhatsApp, Instagram, Facebook, TikTok, Google, Paystack, Stripe';
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 40);
const mem = new Map(); // per-instance cache: lang|h -> text
const hits = new Map();
const limited = ip => { const now = Date.now(), a = (hits.get(ip) || []).filter(t => now - t < 60000); a.push(now); hits.set(ip, a); if (hits.size > 5000) hits.clear(); return a.length > 40; };

async function fromDb(lang, hs) {
  if (!hs.length) return {};
  const r = await fetch(`${SB_URL}/rest/v1/translations?select=h,out&lang=eq.${encodeURIComponent(lang)}&h=in.(${hs.join(',')})`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } }).catch(() => null);
  const rows = r && r.ok ? await r.json() : [];
  return Object.fromEntries(rows.map(x => [x.h, x.out]));
}
async function toDb(lang, items) {
  const g = env('GROQ_API_KEY'); if (!g || !items.length) return;
  const key = 'swo-tr:' + crypto.createHash('sha256').update('swo-translations|' + g).digest('hex');
  await fetch(`${SB_URL}/rest/v1/rpc/save_translations`, { method: 'POST', headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_key: key, p_lang: lang, p_items: items }) }).catch(() => {});
}
async function groq(lang, texts) {
  const key = env('GROQ_API_KEY'); if (!key) return null;
  const sys = `You translate website text from English into ${LANGS[lang]} for an online shop called Shop With Onyx (books, wigs and hair, bags, shoes, jewellery, and website & graphic design services).
Rules:
- Translate every item in the input array, in order. Return ONLY JSON: {"t": ["...", "..."]} with exactly ${texts.length} strings.
- Keep these names exactly as they are: ${KEEP}. Also keep currency amounts (₦5,000, £20), numbers, emails, URLs, order codes (like SWO-123456-ABCDE) and product codes unchanged.
- Keep the meaning, tone and length close to the original. Use natural, simple, polite ${LANGS[lang]} that a shopper would expect. Keep capital letters for short headings and buttons.
- If an item is a single word like a colour or category, translate just that word. If it should not be translated (a name, a code), return it unchanged.`;
  for (const model of MODELS) {
    try {
      const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, temperature: 0.1, reasoning_effort: 'low', max_completion_tokens: 8000, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify(texts) }] })
      });
      if (!r.ok) { console.error('translate groq', model, r.status); continue; }
      const j = await r.json();
      const out = JSON.parse(j.choices[0].message.content || '{}').t;
      if (Array.isArray(out) && out.length === texts.length) return out.map((x, i) => typeof x === 'string' && x.trim() ? x : texts[i]);
      console.error('translate bad shape', model);
    } catch (e) { console.error('translate failed', model, e && e.message); }
  }
  return null;
}

async function warm(req, res, lang, from) {
  const site = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
  const all = await fetch(`${site}/assets/i18n-strings.json`).then(r => r.json()).catch(() => []);
  const part = all.slice(from, from + 120);
  const hs = part.map(hash);
  const have = {};
  for (let i = 0; i < hs.length; i += 60) Object.assign(have, await fromDb(lang, hs.slice(i, i + 60)));
  const todo = part.map((t, i) => ({ t, h: hs[i] })).filter(x => !have[x.h]);
  const chunks = []; for (let i = 0; i < todo.length; i += 30) chunks.push(todo.slice(i, i + 30));
  const save = []; let failed = 0;
  for (let i = 0; i < chunks.length; i += 2) {
    const outs = await Promise.all(chunks.slice(i, i + 2).map(c => groq(lang, c.map(x => x.t))));
    outs.forEach((o, k) => { const c = chunks[i + k]; if (!o) { failed += c.length; return; } c.forEach((x, n) => save.push({ h: x.h, src: x.t, out: o[n] })); });
  }
  await toDb(lang, save);
  const next = from + part.length;
  return send(res, 200, { lang, total: all.length, done_to: next, translated_now: save.length, already: part.length - todo.length, failed, finished: next >= all.length && !failed });
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const u = new URL(req.url, 'http://x'); const lang = u.searchParams.get('warm');
    if (!LANGS[lang]) return send(res, 400, { error: 'Unsupported language' });
    let from = Math.max(0, parseInt(u.searchParams.get('from') || '0', 10) || 0); const t0 = Date.now(); let last = null, made = 0;
    const fake = { statusCode: 200, setHeader() {}, end(b) { last = JSON.parse(b); } };
    while (Date.now() - t0 < 40000) {
      await warm(req, fake, lang, from); if (!last) break; made += last.translated_now;
      if (last.failed || last.done_to >= last.total) break; from = last.done_to;
    }
    return send(res, 200, { ...(last || {}), translated_this_call: made });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  if (limited(ip)) return send(res, 429, { error: 'Too many requests' });
  const b = await readJson(req);
  const lang = String(b.lang || '');
  if (!LANGS[lang]) return send(res, 400, { error: 'Unsupported language' });
  const texts = [...new Set((Array.isArray(b.texts) ? b.texts : []).filter(t => typeof t === 'string' && t.trim() && t.length <= 1200))].slice(0, 60);
  const result = {}; const need = [];
  const hs = texts.map(hash);
  texts.forEach((t, i) => { const m = mem.get(lang + '|' + hs[i]); if (m) result[t] = m; else need.push(i); });
  const db = await fromDb(lang, need.map(i => hs[i]));
  const missing = [];
  need.forEach(i => { const v = db[hs[i]]; if (v) { result[texts[i]] = v; mem.set(lang + '|' + hs[i], v); } else missing.push(i); });
  if (missing.length) {
    const save = [];
    for (let k = 0; k < missing.length; k += 30) {
      const part = missing.slice(k, k + 30), src = part.map(i => texts[i]);
      const out = await groq(lang, src);
      if (!out) break;
      part.forEach((i, n) => { result[texts[i]] = out[n]; mem.set(lang + '|' + hs[i], out[n]); save.push({ h: hs[i], src: texts[i], out: out[n] }); });
    }
    await toDb(lang, save);
  }
  if (mem.size > 20000) mem.clear();
  return send(res, 200, { lang, t: result });
}
