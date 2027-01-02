/* Shop With Onyx — shared storefront engine (no build step needed). */
(function () {
  'use strict';
  const CFG = {
    supabaseUrl: 'https://ajuvjnlvlefvkeygrhjr.supabase.co',
    supabaseKey: 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ',
    brand: 'Shop With Onyx',
    tagline: 'Your destination for more',
    lowStock: 3,
    // Card payments (Paystack/Stripe) are switched off until the keys are added in Vercel.
    // While off, priced items still go in the cart and the order is sent on WhatsApp.
    onlinePayments: false
  };
  const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bus = new EventTarget();
  const emit = (n, d) => bus.dispatchEvent(new CustomEvent(n, { detail: d }));
  const on = (n, f) => bus.addEventListener(n, e => f(e.detail));

  /* ---------- photography (Pexels, free for commercial use) ---------- */
  const PX = (id, w = 1200) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
  const DIVISIONS = [
    { key: 'publishing', n: '01', name: 'Onyx Books', href: '/books', img: PX(4031547), alt: 'Open book with glasses', blurb: 'Becoming Whole and Banking with God. Our books, available on Amazon.', cta: 'Explore the books →' },
    { key: 'store', n: '02', name: 'Onyx Store', href: '/shop', img: '/assets/img/products/braided-notless-wigs.jpg', alt: 'Braided knotless wig', blurb: 'Wigs, braiding hair, beaded lace, bags and shoes, chosen with care for you.', cta: 'Shop now →' },
    { key: 'consultation', n: '03', name: 'Speak to Onyx', href: '/consultation', img: PX(601170), alt: 'Two women talking over coffee and notes', blurb: 'One-on-one advice and personal training with Onyx, for your life, business and growth.', cta: 'Book a session →' },
    { key: 'services', n: '04', name: 'Onyx Services', href: '/services', img: PX(7594479), alt: 'Laptop and notebook on a desk', blurb: 'Website design and graphic design: logos, flyers and brand graphics for your business.', cta: 'See our services →' }

  ];

  /* ---------- currency ---------- */
  // WhatsApp number -> wa.me digits (Nigerian 0803... becomes 234803...)
  function waNumber(n) { let d = String(n || '').replace(/\D/g, ''); if (!d) return ''; if (d.startsWith('0') && d.length === 11) d = '234' + d.slice(1); return d.length >= 10 ? d : ''; }
  // Store products are priced in naira, so naira (with a small ≈ $ hint) is the default for everyone.
  // Visitors can still switch to £ in the menu. (One-time reset of the old "£ outside Africa" guess.)
  if (!store.get('swo_cur_v2', null)) { store.set('swo_cur_v2', 1); if (store.get('swo_currency', null) === 'GBP') store.set('swo_currency', 'NGN'); }
  let currency = store.get('swo_currency', null) || 'NGN';
  function setCurrency(c) { currency = c === 'NGN' ? 'NGN' : 'GBP'; store.set('swo_currency', currency); $$('.cur-sel').forEach(s => s.value = currency); emit('currency', currency); }
  function money(n, cur = currency) {
    if (n === null || n === undefined || n === '') return '';
    return new Intl.NumberFormat(cur === 'NGN' ? 'en-NG' : 'en-GB', { style: 'currency', currency: cur, maximumFractionDigits: cur === 'NGN' ? 0 : 2 }).format(Number(n));
  }
  const pick = (o, cur = currency) => { if (!o) return null; const v = cur === 'NGN' ? o.price_ngn : o.price_gbp; return v === null || v === undefined ? null : Number(v); };
  const hasVariants = p => !!(p.variants && p.variants.length);
  function priceOf(p, cur = currency, vid) {
    if (hasVariants(p)) {
      const own = pick(p, cur), vp = v => { const x = v ? pick(v, cur) : null; return x === null ? own : x; };
      if (vid) return vp(p.variants.find(v => v.id === vid));
      const ps = p.variants.map(vp).filter(v => v !== null); return ps.length ? Math.min(...ps) : null;
    }
    return pick(p, cur);
  }
  const stockOf = (p, vid) => p && p.track_stock === false ? 99 : hasVariants(p) ? (vid ? ((p.variants.find(v => v.id === vid) || {}).stock || 0) : p.variants.reduce((a, v) => a + v.stock, 0)) : p.stock;

  /* ---------- catalogue ---------- */
  let productsPromise = null;
  const SELECT = 'id,slug,name,subtitle,short_description,description,details,sale_type,amazon_url,price_ngn,price_gbp,stock,is_featured,is_bestseller,is_placeholder,popularity,created_at,option_name,release_status,sizes,ask_colour,track_stock,category:categories(slug,name),images:product_images(url,alt,sort),variants:product_variants(id,label,price_ngn,price_gbp,stock,sort)';
  function loadProducts(force) {
    if (productsPromise && !force) return productsPromise;
    const cached = !force && (() => { try { const c = JSON.parse(sessionStorage.getItem('swo_products3') || 'null'); return c && Date.now() - c.t < 120000 ? c.d : null; } catch { return null; } })();
    if (cached) return (productsPromise = Promise.resolve(cached));
    productsPromise = sb.from('products').select(SELECT).eq('status', 'active').order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) throw error;
        const list = (data || []).map(p => ({ ...p, images: (p.images || []).sort((a, b) => a.sort - b.sort), variants: (p.variants || []).sort((a, b) => a.sort - b.sort), category: p.category || { slug: '', name: '' } }));
        try { sessionStorage.setItem('swo_products3', JSON.stringify({ t: Date.now(), d: list })); } catch {}
        return list;
      }).catch(e => { productsPromise = null; throw e; });
    return productsPromise;
  }
  let settingsPromise = null;
  function settings() {
    if (!settingsPromise) settingsPromise = sb.from('settings').select('key,value').then(({ data }) => Object.fromEntries((data || []).map(r => [r.key, r.value]))).catch(() => ({}));
    return settingsPromise;
  }
  const isNew = p => Date.now() - new Date(p.created_at).getTime() < 1000 * 60 * 60 * 24 * 30;
  const availability = (p, vid) => {
    if (p.sale_type === 'amazon') return p.release_status === 'coming_soon' ? { cls: 'ext', text: 'Coming soon · open for pre-orders' } : { cls: 'ext', text: p.amazon_url ? 'Available on Amazon' : 'Amazon link coming soon' };
    if (priceOf(p, 'NGN') === null && priceOf(p, 'GBP') === null) return { cls: '', text: 'Available to order' };
    const s = stockOf(p, vid);
    if (s <= 0) return { cls: 'out', text: 'Out of stock' };
    if (s <= CFG.lowStock) return { cls: 'low', text: `Only ${s} left` };
    return { cls: '', text: 'In stock' };
  };

  /* ---------- artwork: real photo first, designed cover/illustration as fallback ---------- */
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const BOOK_TONES = { 'banking-with-god': ['#123A35', '#D9C29A'], 'becoming-whole': ['#EDE3D3', '#5A1E23'], 'the-gentle-writer': ['#1C1B1A', '#D2B47C'] };
  function wrapTitle(t, max) { const w = String(t).split(' '); const lines = []; let cur = ''; for (const x of w) { if ((cur + ' ' + x).trim().length > max) { lines.push(cur.trim()); cur = x; } else cur += ' ' + x; } if (cur.trim()) lines.push(cur.trim()); return lines; }
  function bookSVG(p, alt) {
    const [bg, fg] = BOOK_TONES[p.slug] || (hash(p.slug) % 2 ? ['#1E1B18', '#C4A479'] : ['#5A1E23', '#EADFCD']);
    const lines = wrapTitle(p.name.toUpperCase(), 9);
    const tx = lines.map((l, i) => `<text x="200" y="${205 + i * 44}" text-anchor="middle" font-family="Jost,Arial,sans-serif" font-size="36" font-weight="600" letter-spacing="2" fill="${fg}">${esc(l)}</text>`).join('');
    const sub = p.subtitle ? wrapTitle(p.subtitle, 24).slice(0, 3).map((l, i) => `<text x="200" y="${214 + lines.length * 44 + i * 19}" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif" font-style="italic" font-size="16" fill="${fg}" opacity=".85">${esc(l)}</text>`).join('') : '';
    return `<svg viewBox="0 0 400 448" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(p.name)} cover"><rect width="400" height="448" fill="${alt ? '#E9E1D5' : '#F2ECE3'}"/><ellipse cx="200" cy="420" rx="116" ry="10" fill="#000" opacity=".12"/><g transform="${alt ? 'rotate(-4 200 224)' : ''}"><rect x="90" y="40" width="220" height="370" fill="${bg}"/><rect x="90" y="40" width="9" height="370" fill="#000" opacity=".18"/><rect x="108" y="58" width="184" height="334" fill="none" stroke="${fg}" stroke-opacity=".5"/><line x1="172" y1="140" x2="228" y2="140" stroke="${fg}" stroke-opacity=".7"/>${tx}${sub}<text x="200" y="372" text-anchor="middle" font-family="Jost,Arial,sans-serif" font-size="11" font-weight="600" letter-spacing="3" fill="${fg}">CHARITY NWAFOR</text></g></svg>`;
  }
  function plainSVG(p) { return `<svg viewBox="0 0 400 448" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(p.name)}"><rect width="400" height="448" fill="#F2ECE3"/><text x="200" y="232" text-anchor="middle" font-family="Jost,Arial,sans-serif" font-size="18" font-weight="600" letter-spacing="3" fill="#A8844C">${esc(String(p.name).toUpperCase().slice(0, 24))}</text></svg>`; }
  function art(p, alt = false) {
    const isBook = p.category && p.category.slug === 'books';
    const img = p.images && p.images[alt ? 1 : 0];
    if (alt && !img && !isBook) return '';
    const fallback = isBook ? bookSVG(p, alt) : plainSVG(p);
    return `<div class="art${alt ? ' alt' : ''}">${fallback}${img ? `<img src="${esc(img.url)}" alt="${esc(img.alt || p.name)}" loading="lazy" decoding="async" onerror="this.remove()" style="position:absolute;inset:0">` : ''}</div>`;
  }
  const photo = (src, alt, cls = '') => `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'">`;

  /* ---------- quiet US dollar equivalent (live rate, refreshed daily) ---------- */
  let USD_PER_NGN = 0.000723;
  try { const c = JSON.parse(localStorage.getItem('swo_usd') || 'null'); if (c && c.r > 0) USD_PER_NGN = c.r; if (!c || Date.now() - c.t > 12 * 3600e3) throw 0; }
  catch { fetch('https://open.er-api.com/v6/latest/NGN').then(r => r.json()).then(j => { const r = j && j.rates && j.rates.USD; if (r > 0) { USD_PER_NGN = r; try { localStorage.setItem('swo_usd', JSON.stringify({ r, t: Date.now() })); } catch {} } }).catch(() => {}); }
  /* ---------- smart product search: colours, types, plurals, small typos ---------- */
  const SYN = [ // words that mean the same thing (a general word like "shoes" matches the whole category instead)
    ['sneaker', 'sneakers', 'trainer', 'trainers', 'canvas', 'kicks'],
    ['slipper', 'slippers', 'slide', 'slides', 'sandal', 'sandals', 'palm', 'palms', 'pam', 'pams', 'flip-flop', 'toe-post'],
    ['loafer', 'loafers', 'oxford', 'oxfords', 'lace-up', 'formal', 'corporate'],
    ['bag', 'bags', 'handbag', 'handbags', 'purse', 'purses'], ['tote', 'totes', 'shopper'],
    ['wig', 'wigs', 'unit', 'units'], ['braid', 'braids', 'braiding'], ['curl', 'curls', 'curly'], ['straight', 'bone-straight'],
    ['oil', 'cream', 'fertilizer', 'fertiliser', 'growth', 'treatment', 'food'],
    ['jewellery', 'jewelry', 'bracelet', 'earring', 'earrings', 'necklace'],
    ['book', 'books', 'novel'],
    ['men', 'mens', 'male', 'man', 'gentlemen', 'guys'], ['women', 'womens', 'ladies', 'lady', 'female', 'woman', 'girls'],
    ['wine', 'burgundy', 'maroon', 'plum', 'oxblood'], ['red', 'burgundy', 'wine', 'maroon'], ['grey', 'gray', 'silver'],
    ['white', 'off-white', 'cream', 'ivory'], ['cream', 'beige', 'nude', 'off-white', 'ivory'], ['brown', 'tan', 'chestnut', 'caramel', 'chocolate', 'coffee', 'taupe'],
    ['pink', 'rose', 'blush'], ['gold', 'golden'], ['blue', 'navy', 'denim'], ['green', 'olive', 'mint'], ['blonde', 'blond', 'honey', 'platinum']
  ];
  const CAT_WORDS = { shoes: 'shoe shoes footwear', bags: 'bag bags handbag', hair: 'hair', 'hair-care': 'hair care haircare', fabrics: 'fabric fabrics material materials beaded stone', books: 'book books', jewellery: 'jewellery jewelry' };
  const who = p => { const z = p.sizes || [], n = (p.name || '').toLowerCase(); if (z[0] === '41') return 'men mens'; if (/slide|sandal|slipper/.test(n)) return 'women ladies'; return ''; };
  const STOP = new Set(['a', 'an', 'the', 'and', 'or', 'for', 'with', 'in', 'of', 'to', 'my', 'me', 'i', 'want', 'need', 'show', 'some', 'any', 'please', 'colour', 'color', 'size']);
  const norm = w => w.replace(/[’']s$/, '').replace(/(ches|shes|sses|xes)$/, m => m.slice(0, -2)).replace(/ies$/, 'y').replace(/([^s])s$/, '$1');
  const lev1 = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
  const hayCache = new WeakMap();
  function hay(p) {
    let h = hayCache.get(p); if (h) return h;
    const det = p.details ? (typeof p.details === 'string' ? p.details : JSON.stringify(p.details)) : '';
    const strong = [p.name, p.subtitle, (p.variants || []).map(v => v.label).join(' '), CAT_WORDS[p.category && p.category.slug] || (p.category && p.category.name) || '', who(p)].join(' ').toLowerCase();
    const weak = [p.short_description, p.description, det, p.option_name, (p.sizes || []).join(' ')].join(' ').toLowerCase();
    const words = s => s.split(/[^a-z0-9&-]+/).filter(Boolean).flatMap(w => [w, norm(w), ...w.split('-')]);
    h = { strong, weak, sw: new Set(words(strong)), ww: new Set(words(weak)), nw: new Set(words((p.name || '').toLowerCase())) }; hayCache.set(p, h); return h;
  }
  function termForms(t) { const n = norm(t), f = new Set([t, n]); SYN.forEach(g => { if (g.includes(t) || g.includes(n)) g.forEach(x => { f.add(x); f.add(norm(x)); }); }); return [...f]; }
  function matchTerm(h, t) { // 3 = strong word match, 2 = strong partial, 1 = description, 0 = no match
    const forms = termForms(t);
    if (forms.some(f => h.nw.has(f))) return 4;
    if (forms.some(f => h.sw.has(f))) return 3;
    if (t.length >= 3) { for (const w of h.sw) if (forms.some(f => w.startsWith(f))) return 2; }
    if (forms.some(f => h.ww.has(f)) || (t.length >= 4 && forms.some(f => h.weak.includes(f)))) return 1;
    if (t.length >= 5) { for (const w of h.sw) if (lev1(t, w) || lev1(norm(t), w)) return 1; }
    return 0;
  }
  function searchProducts(list, query) {
    const terms = String(query || '').toLowerCase().split(/[^a-z0-9&-]+/).filter(t => t && !STOP.has(t));
    if (!terms.length) return list;
    const out = [];
    for (const p of list) { const h = hay(p); let score = 0, ok = true;
      for (const t of terms) { const m = matchTerm(h, t); if (!m) { ok = false; break; } score += m; }
      if (ok) out.push([score + (h.strong.includes(terms.join(' ')) ? 4 : 0), p]); }
    if (!out.length && terms.length > 1) { // nothing has every word: offer the closest matches instead
      const near = [];
      for (const p of list) { const h = hay(p); let hit = 0, score = 0; for (const t of terms) { const m = matchTerm(h, t); if (m) { hit++; score += m; } } if (hit) near.push([hit * 10 + score, p]); }
      const r = near.sort((a, b) => b[0] - a[0]).map(x => x[1]); r.partial = true; return r;
    }
    return out.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  /* ---------- visitor country + live rates (for shoppers outside Nigeria) ---------- */
  const COUNTRIES = [['Nigeria','NG','NGN'],['United Kingdom','GB','GBP'],['United States','US','USD'],['Ghana','GH','GHS'],['Canada','CA','CAD'],['Ireland','IE','EUR'],['Germany','DE','EUR'],['France','FR','EUR'],['Netherlands','NL','EUR'],['Italy','IT','EUR'],['Spain','ES','EUR'],['Belgium','BE','EUR'],['Uganda','UG','UGX'],['Kenya','KE','KES'],['South Africa','ZA','ZAR'],['Rwanda','RW','RWF'],['Tanzania','TZ','TZS'],['Cameroon','CM','XAF'],['Benin','BJ','XOF'],['Togo','TG','XOF'],['Côte d’Ivoire','CI','XOF'],['Senegal','SN','XOF'],['Gambia','GM','GMD'],['Sierra Leone','SL','SLE'],['Liberia','LR','LRD'],['Egypt','EG','EGP'],['United Arab Emirates','AE','AED'],['Saudi Arabia','SA','SAR'],['Qatar','QA','QAR'],['India','IN','INR'],['China','CN','CNY'],['Australia','AU','AUD'],['New Zealand','NZ','NZD'],['Sweden','SE','SEK'],['Norway','NO','NOK'],['Denmark','DK','DKK'],['Switzerland','CH','CHF'],['Other country','XX','USD']];
  const countryBy = v => { const t = String(v || '').trim().toLowerCase(); return COUNTRIES.find(c => c[0].toLowerCase() === t || c[1].toLowerCase() === t) || (/^(uk|england|scotland|wales|great britain)$/.test(t) ? COUNTRIES[1] : /^(usa|us|america)$/.test(t) ? COUNTRIES[2] : null); };
  let geoP = null;
  function geo() { // two-letter country code from the visitor's connection, e.g. 'NG', 'GB'
    if (!geoP) geoP = (async () => { try { const c = sessionStorage.getItem('swo_geo'); if (c) return c; } catch {}
      try { const j = await fetch('/api/notify?a=geo').then(r => r.json()); const c = String(j.country || '').toUpperCase(); try { sessionStorage.setItem('swo_geo', c); } catch {} return c; } catch { return ''; } })();
    return geoP;
  }
  let ratesP = null;
  function rates() { // how much 1 NGN is worth in other currencies (refreshed every 12 hours)
    if (!ratesP) ratesP = (async () => { try { const c = JSON.parse(localStorage.getItem('swo_rates') || 'null'); if (c && c.r && Date.now() - c.t < 12 * 3600e3) return c.r; } catch {}
      try { const j = await fetch('https://open.er-api.com/v6/latest/NGN').then(r => r.json()); if (j && j.rates) { try { localStorage.setItem('swo_rates', JSON.stringify({ r: j.rates, t: Date.now() })); } catch {} return j.rates; } } catch {}
      return null; })();
    return ratesP;
  }
  function fmtCur(amount, cur) { try { return new Intl.NumberFormat('en', { style: 'currency', currency: cur, maximumFractionDigits: amount >= 100 ? 0 : 2 }).format(amount); } catch { return cur + ' ' + Math.round(amount).toLocaleString('en'); } }
  const isLocalOnly = p => p && p.sale_type === 'direct' && !(p.category && p.category.slug === 'books');

  function usdNote(ngn) {
    const d = Number(ngn) * USD_PER_NGN; if (!(d > 0)) return '';
    return ` <span class="usd" translate="no" title="Approximate US dollar price">≈ $${d >= 10 ? Math.round(d).toLocaleString('en-US') : d.toFixed(2)}</span>`;
  }
  function priceHTML(p, vid) {
    if (p.sale_type === 'amazon') return p.release_status === 'coming_soon' ? '<span class="muted">Coming soon · Pre-order now</span>' : '<span class="muted">Available on Amazon</span>';
    const v = priceOf(p, currency, vid);
    if (v === null) return '<span class="muted">Price on request</span>';
    const varies = hasVariants(p) && !vid && new Set(p.variants.map(x => priceOf(p, currency, x.id))).size > 1;
    return `<span>${varies ? 'From ' : ''}${money(v)}</span>${currency === 'NGN' ? usdNote(v) : ''}`;
  }

  /* ---------- icons ---------- */
  const ICON = {
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
    bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12.5H6L5 8z"/><path d="M9 10V6.5a3 3 0 0 1 6 0V10"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c1.2-3.8 4-5.6 7.5-5.6s6.3 1.8 7.5 5.6"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.5 15.5l5 5"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M3 7h18M3 12h18M3 17h18"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="M4 10.5L12 4l8 6.5V20H4z"/><path d="M10 20v-5h4v5"/></svg>',
    grid: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    chev: '<svg viewBox="0 0 10 6" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M1 1l4 4 4-4"/></svg>',
    wa: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.4-3c-.3-.4.3-.4.8-1.3a.5.5 0 0 0 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.8 11.8 0 0 0 4.6 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.2-.2-.3-.5-.4z"/></svg>',
    tt: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.62c.27 0 .53.04.77.12V9.75a5.73 5.73 0 0 0-.77-.05A5.68 5.68 0 1 0 15.54 15.4V9.1a7.33 7.33 0 0 0 4.3 1.38V7.4a4.28 4.28 0 0 1-3.24-1.58z"/></svg>',
    ig: '<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2"><rect x="3" y="3" width="18" height="18" rx="5.2"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.25" style="fill:currentColor;stroke:none"/></svg>',
    fb: '<svg viewBox="0 0 24 24"><path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.2-1.5 1.5-1.5h1.6V4.3a21 21 0 0 0-2.3-.1c-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z"/></svg>'
  };

  /* ---------- product cards ---------- */
  function primaryAction(p) {
    if (p.sale_type === 'amazon') {
      if (p.release_status === 'coming_soon') return `<a class="btn sm" href="/checkout?preorder=${esc(p.slug)}">Pre-order</a>`;
      return p.amazon_url ? `<a class="btn sm" href="${esc(p.amazon_url)}" target="_blank" rel="noopener">Buy on Amazon</a>` : `<a class="btn sm" href="/product?p=${esc(p.slug)}">View book</a>`;
    }
    if (priceOf(p) === null && CFG.onlinePayments) return orderBtn(p, 'btn sm');
    if (stockOf(p) <= 0) return '<button class="btn sm" disabled>Sold out</button>';
    if (hasVariants(p)) return `<a class="btn sm" href="/product?p=${esc(p.slug)}">Select options</a>`;
    return `<button class="btn sm" data-add="${p.id}">Add to cart</button>`;
  }
  /* ---------- WhatsApp ordering ---------- */
  let waNum = '';
  const waLink = text => waNum ? `https://wa.me/${waNum}?text=${encodeURIComponent(text)}` : '';
  function orderBtn(p, cls, label = 'Order now') {
    return `<a class="${cls}" href="/contact?about=${esc(p.slug)}" data-order="${esc(p.slug)}" data-name="${esc(p.name)}">${label}</a>`;
  }
  function orderText(lines) { return `Hello Shop With Onyx, I'd like to order:\n${lines.join('\n')}\n\nThank you.`; }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-order]'); if (!a || !waNum) return;
    e.preventDefault();
    window.open(waLink(orderText([`• ${a.dataset.name}`, `${location.origin}/product?p=${a.dataset.order}`])), '_blank', 'noopener');
  });

  function cardHTML(p) {
    const st = availability(p);
    const badges = [p.release_status === 'coming_soon' ? '<span class="badge gold">Coming soon</span>' : '', p.sale_type === 'direct' && priceOf(p) !== null && stockOf(p) <= 0 ? '<span class="badge">Sold out</span>' : '', p.is_bestseller ? '<span class="badge soft">Bestseller</span>' : (isNew(p) && p.sale_type === 'direct' ? '<span class="badge soft">New</span>' : '')].join('');
    return `<article class="card" data-id="${p.id}">
      <div class="mwrap"><a class="media" href="/product?p=${esc(p.slug)}" aria-label="${esc(p.name)}">${art(p)}${art(p, true)}</a>
        <div class="badges">${badges}</div>
        <button class="heart${wish.has(p.id) ? ' on' : ''}" data-wish="${p.id}" aria-label="Save ${esc(p.name)}" aria-pressed="${wish.has(p.id)}">${ICON.heart}</button>
        <div class="quick">${primaryAction(p)}<button class="btn sm" data-quick="${p.id}" aria-label="Quick view ${esc(p.name)}">${ICON.eye}</button></div></div>
      <div class="meta"><span class="cat">${esc(p.category.name)}</span><h3><a href="/product?p=${esc(p.slug)}">${esc(p.name)}</a></h3><div class="price">${priceHTML(p)}</div>${hasVariants(p) ? `<span class="opts">${p.variants.length} ${esc((p.option_name || 'option').toLowerCase())}s</span>` : ''}<span class="sr">${esc(st.text)}</span></div>
    </article>`;
  }
  const skeletonCards = n => Array.from({ length: n }, () => '<div class="skel-card"><div class="media skel"></div><div class="skel skel-line w40"></div><div class="skel skel-line"></div></div>').join('');
  let productIndex = new Map();
  async function indexProducts() { const l = await loadProducts(); productIndex = new Map(l.map(p => [p.id, p])); return l; }
  function bindCards(root = document) {
    root.addEventListener('click', e => {
      const add = e.target.closest('[data-add]'), w = e.target.closest('[data-wish]'), q = e.target.closest('[data-quick]');
      if (add) { e.preventDefault(); cart.add(add.dataset.add, +(add.dataset.qty || 1), add.closest('.card,.qv,.pdp') || add, add.dataset.vid || null); }
      if (w) { e.preventDefault(); wish.toggle(w.dataset.wish, w); }
      if (q) { e.preventDefault(); const p = productIndex.get(q.dataset.quick); if (p) quickView(p); }
    });
  }

  /* ---------- toasts ---------- */
  function toast(msg, opt = {}) {
    let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast' + (opt.type === 'error' ? ' err' : '');
    t.innerHTML = `<span>${esc(msg)}</span>${opt.action ? `<a href="${esc(opt.action.href)}">${esc(opt.action.label)}</a>` : ''}`;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 360); }, opt.ms || 3200);
  }

  /* ---------- cart (on this device; items are product + optional size) ---------- */
  const keyOf = i => i.id + ':' + (i.vid || '') + ':' + (i.size || '') + (i.colour ? ':' + i.colour.toLowerCase() : '');
  const hasSizes = p => !!(p && Array.isArray(p.sizes) && p.sizes.length);
  const cart = {
    items() { return store.get('swo_cart', []).filter(i => i && i.id && i.qty > 0); },
    save(items) { store.set('swo_cart', items); emit('cart', items); },
    count() { return this.items().reduce((a, i) => a + i.qty, 0); },
    async add(id, qty = 1, fromEl, vid = null, size = null, colour = null) {
      colour = colour ? String(colour).replace(/[<>]/g, '').trim().slice(0, 40) : null;
      const p = productIndex.get(id) || (await indexProducts()).find(x => x.id === id);
      if (!p) return;
      if (p.sale_type === 'amazon') { if (p.amazon_url) window.open(p.amazon_url, '_blank', 'noopener'); return; }
      if ((hasVariants(p) && !vid) || (hasSizes(p) && !size) || (p.ask_colour && !colour)) { location.href = '/product?p=' + encodeURIComponent(p.slug); return; }
      const items = this.items(); const it = items.find(i => keyOf(i) === keyOf({ id, vid, size, colour })); const already = items.filter(i => i.id === id && (i.vid || null) === (vid || null)).reduce((a, i) => a + i.qty, 0); const want = (it ? it.qty : 0) + qty;
      const max = stockOf(p, vid);
      if (already + qty > max) { toast(max ? `Only ${max} available.` : 'This item is sold out.', { type: 'error' }); return; }
      if (it) it.qty = want; else items.push({ id, vid, qty, ...(size ? { size } : {}), ...(colour ? { colour } : {}) });
      this.save(items); flyToBag(fromEl, p);
      const v = vid && p.variants.find(x => x.id === vid);
      toast(`${p.name}${v || size || colour ? ' (' + [v && v.label, size && 'Size ' + size, colour && 'Colour: ' + colour].filter(Boolean).join(', ') + ')' : ''} added to your cart.`, { action: { label: 'View cart', href: '/cart' } });
    },
    set(key, qty) { this.save(this.items().map(i => keyOf(i) === key ? { ...i, qty: Math.max(0, qty) } : i).filter(i => i.qty > 0)); },
    remove(key) { this.save(this.items().filter(i => keyOf(i) !== key)); },
    clear() { this.save([]); },
    keyOf
  };
  function flyToBag(fromEl, p) {
    const target = innerWidth <= 760 ? $('#bnBag') : $('#bagBtn'); if (!target || reduced || !fromEl || !fromEl.getBoundingClientRect) return;
    const a = (fromEl.querySelector && fromEl.querySelector('.media,.stage')) || fromEl; const r = a.getBoundingClientRect(), t = target.getBoundingClientRect();
    const f = document.createElement('div'); f.className = 'fly'; f.innerHTML = art(p);
    f.style.left = r.left + r.width / 2 - 30 + 'px'; f.style.top = r.top + r.height / 2 - 30 + 'px'; document.body.appendChild(f);
    requestAnimationFrame(() => { f.style.transform = `translate(${t.left + t.width / 2 - (r.left + r.width / 2)}px,${t.top + t.height / 2 - (r.top + r.height / 2)}px) scale(.3)`; f.style.opacity = '.4'; });
    setTimeout(() => f.remove(), 780);
  }

  /* ---------- recently viewed ---------- */
  const recent = {
    add(id) { const l = store.get('swo_recent', []).filter(x => x !== id); l.unshift(id); store.set('swo_recent', l.slice(0, 12)); },
    ids() { return store.get('swo_recent', []); }
  };

  /* ---------- auth ---------- */
  let session = null;
  const auth = {
    user: () => session && session.user,
    async ready() { const { data } = await sb.auth.getSession(); session = data.session; return session; }
  };
  sb.auth.onAuthStateChange(async (ev, s) => {
    const was = session && session.user && session.user.id; session = s;
    if (s && s.user && s.user.id !== was) await wish.syncOnLogin();
    if (!s) wish.ids = new Set(store.get('swo_wish', []));
    emit('auth', s); paintCounts(); checkAdmin(s);
  });
  async function checkAdmin(s) {
    const show = v => { $$('#mnAdmin, .admin-only').forEach(el => (el.hidden = !v)); };
    if (!s || !s.user) return show(false);
    try { const { data } = await sb.from('profiles').select('is_admin').eq('id', s.user.id).maybeSingle(); show(!!(data && data.is_admin)); } catch { show(false); }
  }

  /* ---------- wishlist (device for guests, account for signed-in) ---------- */
  const wish = {
    ids: new Set(store.get('swo_wish', [])),
    has(id) { return this.ids.has(id); },
    async syncOnLogin() {
      const u = auth.user(); if (!u) return;
      const local = store.get('swo_wish', []);
      if (local.length) { await sb.from('wishlist_items').upsert(local.map(product_id => ({ user_id: u.id, product_id })), { onConflict: 'user_id,product_id', ignoreDuplicates: true }); store.set('swo_wish', []); }
      const { data } = await sb.from('wishlist_items').select('product_id');
      this.ids = new Set((data || []).map(r => r.product_id)); emit('wish', this.ids);
    },
    async toggle(id) {
      const u = auth.user(); const had = this.ids.has(id);
      had ? this.ids.delete(id) : this.ids.add(id);
      $$(`[data-wish="${id}"]`).forEach(b => { b.classList.toggle('on', !had); b.setAttribute('aria-pressed', String(!had)); if (b.classList.contains('heart-btn')) b.textContent = had ? 'Add to wishlist' : 'Saved to wishlist'; if (!had) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } });
      if (u) {
        const { error } = had ? await sb.from('wishlist_items').delete().eq('user_id', u.id).eq('product_id', id) : await sb.from('wishlist_items').insert({ user_id: u.id, product_id: id });
        if (error && !/duplicate/i.test(error.message)) { had ? this.ids.add(id) : this.ids.delete(id); toast('Could not update your wishlist. Please try again.', { type: 'error' }); return; }
      } else store.set('swo_wish', [...this.ids]);
      emit('wish', this.ids);
      toast(had ? 'Removed from your wishlist.' : 'Saved to your wishlist.', had ? {} : { action: { label: u ? 'View' : 'Sign in to keep', href: u ? '/wishlist' : '/login?next=/wishlist' } });
    }
  };

  /* ---------- header / footer ---------- */
  const path = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  const cur = test => test ? ' aria-current="page"' : '';
  function utilHTML() {
    return `<div class="wrap util-in"><a href="#" id="waLink" target="_blank" rel="noopener" hidden>${ICON.wa}<span class="wa-label">Live chat</span></a><span class="ann" id="announce"></span>
      <label class="sr" for="curSel">Currency</label><select class="cur-sel" id="curSel"><option value="NGN">₦ NGN</option><option value="GBP">£ GBP</option></select></div>`;
  }
  function headerHTML() {
    return `<div class="wrap head-in">
      <a class="brand" href="/" aria-label="${CFG.brand} home"><img class="brand-mark" src="/assets/img/brand/mark.png?v=6" alt="" width="40" height="40"><img class="brand-word" src="/assets/img/brand/wordmark.svg?v=6" alt="Shop With Onyx" width="134" height="75"></a>
      <nav class="primary-nav" aria-label="Main">
        <a href="/"${cur(path === '/')}>Home</a>
        <div class="has-mega"><button aria-expanded="false" aria-haspopup="true">What we do ${ICON.chev}</button>
          <div class="mega" role="region" aria-label="What we do"><div class="wrap mega-in">
            ${DIVISIONS.map(d => `<a class="mega-tile" href="${d.href}"><div class="ph">${photo(d.img.replace('w=1200', 'w=600'), d.alt)}</div><b>${d.n}. ${d.name}</b><span>${d.blurb}</span></a>`).join('')}
            <a class="mega-word" href="/word">✨ <b>Word for today</b><span>A short word of encouragement, new every day</span><em>Read →</em></a>
          </div></div></div>
        <a href="/shop"${cur(path === '/shop')}>Shop</a>
        <a href="/books"${cur(path === '/books')}>Books</a>
        <a href="/services"${cur(path === '/services' || path === '/start-project')}>Services</a>
        <a href="/consultation"${cur(path === '/consultation')}>Speak to Onyx</a>
        <a href="/about"${cur(path === '/about')}>About us</a>
        <a href="/contact"${cur(path === '/contact')}>Contact us</a>
      </nav>
      <div class="head-tools">
        ${langMenuHTML()}
        <label class="sr" for="curSel">Currency</label><select class="cur-sel head-cur" id="curSel" aria-label="Currency" translate="no"><option value="NGN">₦ NGN</option><option value="GBP">£ GBP</option></select>
        <button class="icon-btn" id="searchBtn" aria-label="Search">${ICON.search}</button>
        <a class="icon-btn hide-sm" id="acctBtn" href="/account" aria-label="Account">${ICON.user}</a>
        <a class="icon-btn hide-sm" href="/wishlist" aria-label="Wishlist">${ICON.heart}<span class="count" id="wishCount"></span></a>
        <a class="icon-btn" id="bagBtn" href="/cart" aria-label="Cart">${ICON.bag}<span class="count" id="bagCount"></span></a>
        <button class="icon-btn menu-btn" id="menuBtn" aria-label="Open menu">${ICON.menu}</button>
      </div></div>`;
  }
  function chromeHTML() {
    return `${path.startsWith('/admin') ? '' : `<button class="chat-fab" id="chatFab" aria-label="Chat with Onyx Assistant" aria-expanded="false"><img src="/assets/img/brand/mark.png?v=6" alt="" width="28" height="28"><span>Ask us</span></button>
    <section class="chat" id="chatBox" role="dialog" aria-label="Onyx Assistant" hidden>
      <header class="chat-head"><img src="/assets/img/brand/mark.png?v=6" alt="" width="34" height="34"><div><b>Onyx Assistant</b><small id="chatSub"><i></i> Here to help</small></div><button class="icon-btn" id="chatClose" aria-label="Close chat">${ICON.close}</button></header>
      <div class="chat-log" id="chatLog" aria-live="polite"></div>
      <div class="chat-chips" id="chatChips"></div>
      <form class="chat-form" id="chatForm" autocomplete="off"><input id="chatIn" placeholder="Type your question…" maxlength="500" aria-label="Your message"><button aria-label="Send"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg></button></form>
      <p class="chat-foot" id="chatFoot">AI assistant · it can make mistakes · <button type="button" id="chatHuman">Talk to a person</button></p>
    </section>`}
    <a class="wa-float" id="waFloat" hidden target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp">${ICON.wa}<span>Chat with us</span></a>
    <div class="drawer-backdrop" id="backdrop"></div>
    <aside class="drawer left" id="navDrawer" aria-label="Menu" aria-hidden="true">
      <div class="drawer-head"><span class="brand"><img class="brand-mark" src="/assets/img/brand/mark.png?v=6" alt="" width="40" height="40"><img class="brand-word" src="/assets/img/brand/wordmark.svg?v=6" alt="Shop With Onyx" width="134" height="75"></span><button class="icon-btn" data-close aria-label="Close menu">${ICON.close}</button></div>
      <nav class="drawer-body mnav"><a href="/">Home <span class="arrow">→</span></a>
        <details class="mgrp"><summary>Shop</summary><div class="sub"><a href="/shop">All products</a><a href="/shop?c=hair">Wigs & hair</a><a href="/shop?c=bags">Bags</a><a href="/shop?c=shoes">Shoes & slides</a><a href="/shop?c=hair-care">Hair care</a><a href="/shop?c=fabrics">Lace & fabrics</a></div></details>
        <a href="/books">Books <span class="arrow">→</span></a>
        <a href="/consultation">Consultation <span class="arrow">→</span></a>
        <a href="/word" class="mn-word">✨ Word for today <span class="arrow">→</span></a>
        <details class="mgrp"><summary>Services</summary><div class="sub"><a href="/services">Website & graphic design</a><a href="/start-project">Start a project</a></div></details>
        <details class="mgrp"><summary>Help</summary><div class="sub"><a href="/track">Track my order</a><a href="/contact">Contact us</a><a href="/about">About us</a></div></details>
        <a href="/admin" class="mn-admin" id="mnAdmin" hidden>Admin dashboard <span class="arrow">→</span></a>
        <div style="margin-top:20px" translate="no"><label class="lbl" for="langSel2">Language</label><select class="select" id="langSel2" style="margin-top:8px">${LANGS.map(l => `<option value="${l[0]}">${l[1]}</option>`).join('')}</select></div>
        <div style="margin-top:20px"><label class="lbl" for="curSel2">Currency</label><select class="select cur-sel" id="curSel2" style="margin-top:8px" translate="no"><option value="NGN">₦ Naira (NGN)</option><option value="GBP">£ Pound (GBP)</option></select></div>
        <button class="install-btn" id="installBtn" hidden><img src="/assets/img/brand/icon-192.png" alt="" width="40" height="40"><span><b>Get the app</b><small>Add Shop With Onyx to your phone</small></span></button></nav>
    </aside>
    <aside class="drawer right" id="bagDrawer" aria-label="Cart" aria-hidden="true">
      <div class="drawer-head"><h3>Your cart</h3><button class="icon-btn" data-close aria-label="Close cart">${ICON.close}</button></div>
      <div class="drawer-body" id="miniBody"></div><div class="drawer-foot" id="miniFoot"></div>
    </aside>
    <div class="search-ov" id="searchOv" role="dialog" aria-label="Search" aria-hidden="true">
      <button class="icon-btn close" data-close aria-label="Close search">${ICON.close}</button>
      <form action="/shop" role="search"><input name="q" id="searchInput" placeholder="Search products & books" autocomplete="off"><button class="icon-btn" aria-label="Search">${ICON.search}</button></form>
      <p class="search-hint">Try “black shoes”, “brown bags”, “wigs” or “Banking with God”.</p><div class="search-results" id="searchResults"></div>
    </div>
    <div class="modal" id="qvModal" role="dialog" aria-modal="true" aria-label="Quick view"><div class="modal-box"><button class="icon-btn modal-close" data-close aria-label="Close">${ICON.close}</button><div id="qvBody"></div></div></div>
    <nav class="bottom-nav" aria-label="Quick links">
      <a href="/"${cur(path === '/')}>${ICON.home}Home</a><a href="/shop"${cur(path === '/shop')}>${ICON.grid}Shop</a>
      <a href="/wishlist"${cur(path === '/wishlist')}>${ICON.heart}Wishlist<span class="count" id="bnWish"></span></a>
      <a href="/account"${cur(path === '/account')}>${ICON.user}Account</a><a href="/cart" id="bnBag"${cur(path === '/cart')}>${ICON.bag}Cart<span class="count" id="bnBagCount"></span></a>
    </nav>`;
  }
  function footerHTML(s) {
    const c = (s && s.contact) || {};
    const wa = waNumber(c.whatsapp) ? `https://wa.me/${waNumber(c.whatsapp)}` : '';
    const contact = [c.email && `<li><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>`, wa && `<li><a href="${wa}" target="_blank" rel="noopener">WhatsApp us</a></li>`, '<li><a href="/contact">Send a message</a></li>'].filter(Boolean).join('');
    const socials = [c.instagram && `<a href="${esc(c.instagram)}" target="_blank" rel="noopener" aria-label="Instagram">${ICON.ig}</a>`, c.tiktok && `<a href="${esc(c.tiktok)}" target="_blank" rel="noopener" aria-label="TikTok">${ICON.tt}</a>`, c.facebook && `<a href="${esc(c.facebook)}" target="_blank" rel="noopener" aria-label="Facebook">${ICON.fb}</a>`, wa && `<a href="${wa}" target="_blank" rel="noopener" aria-label="WhatsApp">${ICON.wa}</a>`].filter(Boolean).join('');
    return `<div class="wrap"><div class="foot-top">
      <div class="foot-brand"><span class="brand light"><img class="brand-mark" src="/assets/img/brand/mark.png?v=6" alt="" width="40" height="40"><img class="brand-word" src="/assets/img/brand/wordmark-dark.svg?v=6" alt="Shop With Onyx" width="134" height="75"></span><small>${CFG.tagline}</small><p style="margin-top:18px;max-width:36ch">We bring together books, hair and beauty, and website and design services, all in one place.</p>${socials ? `<div class="socials">${socials}</div>` : ''}</div>
      <div><h4>What we do</h4><ul>${DIVISIONS.map(d => `<li><a href="${d.href}">${d.name}</a></li>`).join('')}<li><a href="/word">Word for today</a></li><li><a href="/about">About us</a></li></ul></div>
      <div><h4>Your account</h4><ul><li><a href="/account">My account</a></li><li><a href="/track">Track order</a></li><li><a href="/wishlist">Wishlist</a></li><li><a href="/start-project">Start a project</a></li><li><a href="/consultation">Book a consultation</a></li></ul></div>
      <div><h4>Contact us</h4><ul>${contact}</ul></div>
    </div>
    <div class="foot-bot"><span>© ${new Date().getFullYear()} ${CFG.brand}. All rights reserved.</span><span class="foot-legal"><a href="/terms">Terms &amp; conditions</a><a href="/privacy">Privacy policy</a><a href="/terms#returns">Returns</a></span></div></div>`;
  }

  function paintCounts() {
    const n = cart.count(), w = wish.ids.size;
    [$('#bagCount'), $('#bnBagCount')].forEach(b => { if (!b) return; if (b.dataset.n !== String(n)) { b.textContent = n || ''; b.dataset.n = n; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } });
    [$('#wishCount'), $('#bnWish')].forEach(x => { if (x) { x.textContent = w || ''; x.dataset.n = w; } });
  }

  function openLayer(el) { $$('.drawer.on,.search-ov.on,.modal.on').forEach(x => x !== el && closeLayer(x)); el.classList.add('on'); el.setAttribute('aria-hidden', 'false'); if (el.classList.contains('drawer')) $('#backdrop').classList.add('on'); document.body.style.overflow = 'hidden'; }
  function closeLayer(el) { el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); if (!$$('.drawer.on').length) $('#backdrop').classList.remove('on'); if (!$$('.drawer.on,.search-ov.on,.modal.on').length) document.body.style.overflow = ''; }

  async function renderMiniCart() {
    const body = $('#miniBody'), foot = $('#miniFoot'); if (!body) return;
    const items = cart.items();
    if (!items.length) { body.innerHTML = '<div class="empty" style="margin-top:24px"><h3>Your cart is empty</h3><p class="muted">Explore the collection and add something you love.</p><a class="btn sm" href="/shop">Shop now</a></div>'; foot.innerHTML = ''; return; }
    const list = await indexProducts(); let sub = 0;
    body.innerHTML = items.map(i => { const p = list.find(x => x.id === i.id); if (!p) return ''; const pr = priceOf(p, currency, i.vid) || 0; sub += pr * i.qty; const v = i.vid && p.variants.find(x => x.id === i.vid);
      return `<div class="mini-item"><a class="thumb" href="/product?p=${esc(p.slug)}">${art(p)}</a><div><h4>${esc(p.name)}</h4><p class="tiny">${v ? esc(v.label) + ' · ' : ''}Qty ${i.qty}</p></div><strong>${money(pr * i.qty)}</strong></div>`; }).join('');
    foot.innerHTML = `<div class="row"><span>Subtotal</span><strong>${money(sub)}</strong></div>${CFG.onlinePayments ? '<p class="tiny">Delivery is calculated at checkout.</p><a class="btn block" href="/checkout">Checkout</a><a class="btn ghost block" href="/cart">View cart</a>' : '<p class="tiny">We’ll confirm delivery and payment with you.</p><a class="btn block" href="/cart">Review &amp; send order</a>'}`;
  }

  /* ---------- quick view ---------- */
  function buyBlock(p) {
    if (p.sale_type === 'amazon') { if (p.release_status === 'coming_soon') return `<a class="btn" href="/checkout?preorder=${esc(p.slug)}">Pre-order now</a>`; return p.amazon_url ? `<a class="btn" href="${esc(p.amazon_url)}" target="_blank" rel="noopener">Buy on Amazon <span class="arrow">↗</span></a>` : '<button class="btn" disabled>Amazon link coming soon</button>'; }
    if (priceOf(p) === null && CFG.onlinePayments) return orderBtn(p, 'btn', 'Order now on WhatsApp');
    if (hasVariants(p)) return `<a class="btn" href="/product?p=${esc(p.slug)}">Select options</a>`;
    return stockOf(p) > 0 ? `<button class="btn" data-add="${p.id}">Add to cart</button>` : '<button class="btn" disabled>Sold out</button>';
  }
  function quickView(p) {
    const st = availability(p);
    $('#qvBody').innerHTML = `<div class="qv"><div class="media">${art(p)}</div><div class="info">
      <span class="eyebrow">${esc(p.category.name)}</span><h2>${esc(p.name)}</h2>${p.subtitle ? `<p class="it" style="font-size:20px">${esc(p.subtitle)}</p>` : ''}
      <div style="font-size:19px;font-weight:600">${priceHTML(p)}</div><span class="stock ${st.cls}">${esc(st.text)}</span>
      <p class="muted">${esc(p.short_description || '')}</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">${buyBlock(p)}<button class="btn ghost heart-btn" data-wish="${p.id}">${wish.has(p.id) ? 'Saved to wishlist' : 'Add to wishlist'}</button></div>
      <a class="link" href="/product?p=${esc(p.slug)}" style="margin-top:auto;align-self:flex-start">Full details <span class="arrow">→</span></a></div></div>`;
    openLayer($('#qvModal'));
  }

  /* ---------- motion ---------- */
  function initReveal(root = document) {
    const els = $$('[data-reveal],.img-reveal', root).filter(e => !e.classList.contains('in'));
    if (reduced || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    const map = new Map();
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { (map.get(e.target) || []).forEach(x => x.classList.add('in')); map.delete(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px', threshold: .01 });
    els.forEach(e => { if (e.dataset.delay) e.style.transitionDelay = e.dataset.delay + 'ms'; const t = e.classList.contains('img-reveal') ? e.parentElement : e; if (!map.has(t)) map.set(t, []); map.get(t).push(e); io.observe(t); });
  }
  function initParallax() {
    const els = $$('[data-parallax]'); if (reduced || !els.length) return;
    let ticking = false;
    const run = () => { const vh = innerHeight; els.forEach(el => { const r = el.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return; el.style.transform = `translate3d(0,${((r.top + r.height / 2) - vh / 2) * -(parseFloat(el.dataset.parallax) || .1)}px,0) scale(1.12)`; }); ticking = false; };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true }); run();
  }
  // horizontal rails with arrow buttons
  function initRails(root = document) {
    $$('[data-rail]', root).forEach(wrap => {
      const track = wrap.querySelector('.rail'); if (!track || wrap.dataset.bound) return; wrap.dataset.bound = 1;
      const step = () => Math.max(260, track.clientWidth * .8);
      wrap.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => track.scrollBy({ left: step() * +b.dataset.dir, behavior: reduced ? 'auto' : 'smooth' }));
    });
  }

  /* ---------- boot ---------- */
  function boot() {
    const head = document.createElement('header'); head.className = 'site-head'; head.innerHTML = headerHTML();
    document.body.prepend(head);
    document.body.insertAdjacentHTML('beforeend', chromeHTML());
    const foot = document.createElement('footer'); foot.className = 'site-foot'; foot.innerHTML = footerHTML(null); document.body.appendChild(foot);
    settings().then(s => {
      waNum = waNumber(((s && s.contact) || {}).whatsapp);
      // WhatsApp is only offered after a Nigeria (naira) order, not as a floating bubble on every page.
      foot.innerHTML = footerHTML(s); emit('settings', s);
    });
    $$('.cur-sel').forEach(sel => { sel.value = currency; sel.onchange = () => setCurrency(sel.value); });
    const mega = $('.has-mega'); const mb = mega.querySelector('button');
    mb.onclick = () => { const o = mega.classList.toggle('open'); mb.setAttribute('aria-expanded', o); };
    mega.addEventListener('mouseleave', () => { mega.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); });
    $('#menuBtn').onclick = () => openLayer($('#navDrawer'));
    $('#searchBtn').onclick = () => { openLayer($('#searchOv')); setTimeout(() => $('#searchInput').focus(), 60); };
    $('#bagBtn').addEventListener('click', e => { if (path === '/cart' || path === '/checkout') return; e.preventDefault(); renderMiniCart(); openLayer($('#bagDrawer')); });
    $('#backdrop').onclick = () => $$('.drawer.on').forEach(closeLayer);
    document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) closeLayer(c.closest('.drawer,.search-ov,.modal')); if (e.target.classList && e.target.classList.contains('modal')) closeLayer(e.target); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.drawer.on,.search-ov.on,.modal.on').forEach(closeLayer); });
    const si = $('#searchInput');
    si.addEventListener('input', async () => {
      const q = si.value.trim().toLowerCase(); const out = $('#searchResults'); if (q.length < 2) { out.innerHTML = ''; return; }
      const l = await indexProducts().catch(() => []);
      const found = searchProducts(l, q);
      out.innerHTML = (found.partial ? `<p class="muted" style="padding:6px 0">No exact match for “${esc(si.value.trim())}”. Here are the closest:</p>` : '') + (found.length ? '' : `<p class="muted" style="padding:6px 0">No matches for “${esc(si.value.trim())}”. Try a colour or type, like “black shoes”, “bags” or “wigs”.</p>`) + found.slice(0, 6).map(p => `<a href="/product?p=${esc(p.slug)}"><span class="ph">${art(p)}</span><span style="font:600 14px var(--display);letter-spacing:.04em;text-transform:uppercase">${esc(p.name)}</span><span class="tiny">${priceHTML(p)}</span></a>`).join('') + (found.length > 6 ? `<a class="link" style="padding:10px 0;display:inline-block" href="/shop?q=${encodeURIComponent(si.value.trim())}">See all ${found.length} results →</a>` : '') || '<p class="muted">No matches yet.</p>';
    });
    const onScroll = () => head.classList.toggle('scrolled', scrollY > 8); addEventListener('scroll', onScroll, { passive: true }); onScroll();
    on('cart', () => { paintCounts(); if ($('#bagDrawer').classList.contains('on')) renderMiniCart(); });
    on('wish', paintCounts);
    on('currency', () => { if ($('#bagDrawer').classList.contains('on')) renderMiniCart(); });
    addEventListener('storage', e => { if (e.key === 'swo_cart') emit('cart', cart.items()); });
    paintCounts(); bindCards(document.body);
    auth.ready().then(s => { const a = $('#acctBtn'); if (a) a.setAttribute('aria-label', s ? 'My account' : 'Sign in'); });
    indexProducts().catch(() => {});
    initReveal(); initParallax(); initRails(); initPWA(); initChat(); auth.ready().then(checkAdmin).catch(() => {}); initTracking(); initTapRipple(); $$('.hero, [data-ripple]').forEach(initRipple); $$('.marquee').forEach(initMarquee); initI18n(); initUnveil();
  }

  /* ---------- launch unveil: the site is wrapped like a gift; everyone unwraps it once (Jan 2027) ---------- */
  function initUnveil() {
    const KEY = 'swo_unveiled_2027', END = Date.parse('2027-02-01T00:00:00Z');
    try { if (localStorage.getItem(KEY) || Date.now() > END) return; } catch (e) { return; }
    if (/^\/(admin|checkout|reset|auth)/.test(location.pathname)) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ov = document.createElement('div'); ov.className = 'unveil'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Welcome to Shop With Onyx');
    ov.innerHTML = `<div class="uv-half uv-l"></div><div class="uv-half uv-r"></div>
      <i class="uv-rib uv-v"></i><i class="uv-rib uv-h"></i>
      <button class="uv-bow" type="button" aria-label="Unwrap the website"><i class="uv-loop a"></i><i class="uv-loop b"></i><i class="uv-tail a"></i><i class="uv-tail b"></i><i class="uv-knot"></i></button>
      <div class="uv-text"><img src="/assets/img/brand/mark.png" alt="" width="64" height="62"><p class="uv-k">It's here</p><h2>Welcome to the new<br>Shop With Onyx</h2><p class="uv-s">Books, hair, clothes, consultation and services, all in one place.</p></div><button class="uv-go" type="button">Tap to unwrap</button><button class="uv-skip" type="button">Skip</button>`;
    document.body.appendChild(ov); document.documentElement.classList.add('uv-lock');
    requestAnimationFrame(() => ov.classList.add('in'));
    let done = false;
    const open = () => {
      if (done) return; done = true;
      try { localStorage.setItem(KEY, '1'); } catch (e) {}
      if (still) { ov.classList.add('fade'); } else { ov.classList.add('open'); confetti(ov); }
      setTimeout(() => { ov.remove(); document.documentElement.classList.remove('uv-lock'); }, still ? 450 : 2300);
    };
    ov.querySelector('.uv-bow').onclick = open; ov.querySelector('.uv-go').onclick = open;
    ov.querySelector('.uv-skip').onclick = () => { done = true; try { localStorage.setItem(KEY, '1'); } catch (e) {} ov.classList.add('fade'); setTimeout(() => { ov.remove(); document.documentElement.classList.remove('uv-lock'); }, 450); };
    addEventListener('keydown', function k(e) { if (e.key === 'Escape' && !done) { ov.querySelector('.uv-skip').click(); removeEventListener('keydown', k); } });
    setTimeout(() => ov.querySelector('.uv-go') && ov.querySelector('.uv-go').focus({ preventScroll: true }), 700);
    function confetti(host) {
      const cols = ['#D2B47C', '#A8844C', '#C8175D', '#FFFFFF', '#F6F2EC'];
      for (let i = 0; i < 70; i++) { const c = document.createElement('i'); c.className = 'uv-cf';
        const a = Math.random() * Math.PI * 2, d = 160 + Math.random() * 420;
        c.style.cssText = `background:${cols[i % cols.length]};--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 120}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * .15}s;width:${6 + Math.random() * 8}px;height:${8 + Math.random() * 10}px`;
        host.appendChild(c); }
    }
  }

  /* ---------- installable web app ---------- */
  function initPWA() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
    const btn = $('#installBtn'); if (!btn) return;
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (standalone) return;
    let deferred = null;
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; btn.hidden = false; });
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (ios) btn.hidden = false;
    btn.onclick = async () => {
      if (deferred) { deferred.prompt(); const r = await deferred.userChoice; if (r.outcome === 'accepted') btn.hidden = true; deferred = null; }
      else if (ios) toast('On iPhone: tap the Share button, then “Add to Home Screen”.');
    };
    window.addEventListener('appinstalled', () => { btn.hidden = true; toast('Shop With Onyx is now on your phone.'); });
  }

  /* ---------- visitor analytics (anonymous id, counts only) ---------- */
  function initTracking() {
    if (path.startsWith('/admin')) return;
    let vid; try { vid = localStorage.getItem('swo_vid'); if (!vid) { vid = crypto.randomUUID(); localStorage.setItem('swo_vid', vid); } } catch { return; }
    let fresh = false; try { fresh = !sessionStorage.getItem('swo_sess'); sessionStorage.setItem('swo_sess', '1'); } catch {}
    const w = innerWidth, device = w < 760 ? 'mobile' : w < 1100 ? 'tablet' : 'desktop';
    let ref = ''; try { const r = document.referrer && new URL(document.referrer); if (r && r.host !== location.host) ref = r.host; } catch {}
    const page = location.pathname + (location.pathname === '/product' ? location.search : '');
    if (navigator.webdriver) return;
    const send = (fresh2) => auth.ready().then(async () => {
      const { data: { session } } = await sb.auth.getSession();
      return fetch('/api/track', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) }, body: JSON.stringify({ visitor: vid, path: page, referrer: ref, device, fresh: fresh2 }) });
    }).catch(() => {});
    // Only real people count: wait for a human action (tap, scroll, mouse or key). Bots that just load the page never do this.
    let started = false;
    const human = () => { if (started) return; started = true; EV.forEach(t => removeEventListener(t, human, true));
      send(fresh);
      setInterval(() => { if (document.visibilityState === 'visible') sb.rpc('heartbeat', { p_visitor: vid, p_path: page }).then(() => {}, () => {}); }, 60000); };
    const EV = ['pointerdown', 'pointermove', 'touchstart', 'keydown', 'wheel'];
    if (/bot|crawl|spider|headless|lighthouse|preview|inspect/i.test(navigator.userAgent)) return;
    EV.forEach(t => addEventListener(t, human, { capture: true, passive: true }));
    let linked = !!auth.user();
    on('auth', se => { if (se && !linked && started) { linked = true; send(false); } });
  }

  /* ---------- AI chat assistant ---------- */
  function initChat() {
    const fab = $('#chatFab'), box = $('#chatBox'); if (!fab) return;
    const log = $('#chatLog'), form = $('#chatForm'), inp = $('#chatIn'), chips = $('#chatChips');
    let msgs = []; try { msgs = JSON.parse(sessionStorage.getItem('swo_chat') || '[]'); } catch {}
    const save = () => { try { sessionStorage.setItem('swo_chat', JSON.stringify(msgs.slice(-20))); } catch {} };
    // Turn the assistant's reply into clean text: links become short, friendly buttons (never raw paths or codes)
    const NICE = { '/shop': 'Shop now', '/books': 'See our books', '/consultation': 'Book a consultation', '/contact': 'Contact us', '/cart': 'View your bag', '/checkout': 'Go to checkout', '/account': 'My account', '/word': 'Word for today', '/start-project': 'Start a project', '/services': 'Our services', '/about': 'About us', '/login': 'Sign in' };
    const safeHref = u => /^\/(?!\/)[\w\-/?=&.%]*$/.test(u) || /^https:\/\/(wa\.me|www\.amazon\.|amazon\.|www\.instagram\.com|instagram\.com|www\.tiktok\.com|tiktok\.com)\b/.test(u) ? u : '';
    const label = (u, text) => {
      if (text && !/^(https?:|\/|www\.)/i.test(text) && !/[?=]/.test(text)) return text;
      if (/^\/product\?p=/.test(u)) return 'Order now';
      if (/wa\.me/.test(u)) return 'Chat on WhatsApp'; if (/amazon\./.test(u)) return 'Buy on Amazon'; if (/instagram/.test(u)) return 'Instagram'; if (/tiktok/.test(u)) return 'TikTok';
      const base = u.split('?')[0]; return NICE[base] || 'Open page';
    };
    const linkBtn = (u, text) => { const h = safeHref(u); if (!h) return esc(text || ''); const ext = /^https?:/.test(h); return `<a class="chat-link" href="${esc(h)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(label(h, text))} →</a>`; };
    const fmtMsg = t => {
      const keep = []; const hold = html => `\u0000${keep.push(html) - 1}\u0000`;
      let x = String(t || '');
      x = x.replace(/\[([^\]\n]{1,60})\]\(\s*([^)\s]+)\s*\)/g, (m, txt, u) => hold(linkBtn(u.replace(/&amp;/g, '&'), txt)));     // [text](link)
      x = x.replace(/https?:\/\/[^\s<)\]]+/g, u => { u = u.replace(/[.,!?]+$/, ''); const own = u.match(/^https?:\/\/(?:www\.)?(?:shopwithonyx\.vercel\.app|shopwithonyx\.com)(\/[^\s]*)?$/); return hold(linkBtn(own ? (own[1] || '/') : u)); });   // bare web links (our own site becomes a page link)
      x = x.replace(/(^|[\s(:])(\/(?:[a-z][\w-]*)(?:\?[\w=&;.%-]+)?)(?=[\s).,!?:]|$)/gm, (m, pre, p) => pre + hold(linkBtn(p.replace(/[.,]$/, ''))));  // site paths
      x = x.replace(/#[0-9a-f]{6}\b|\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '');                     // never show colour codes or IDs
      x = x.replace(/\(\s*\)/g, '').replace(/\b(?:Page|Link|URL)\s*:\s*(?=\u0000)/gi, '').replace(/[ \t]{2,}/g, ' ');
      let h = esc(x).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
      h = h.split('\n').map(l => /^\s*[-•*]\s+/.test(l) ? `<li>${l.replace(/^\s*[-•*]\s+/, '')}</li>` : l).join('\n')
        .replace(/(<li>.*<\/li>\n?)+/g, m => `<ul>${m.replace(/\n/g, '')}</ul>`).replace(/\n/g, '<br>');
      h = h.replace(/\(\s*(\u0000\d+\u0000)\s*\)/g, ' $1');            // drop brackets around links
      return h.replace(/\u0000(\d+)\u0000/g, (m, n) => keep[+n]);
    };
    // Suggested questions: a fresh mix each time the chat opens
    const QPOOL = ['What books do you have?', 'Can I pre-order Banking with God?', 'How do I order a wig?', 'Show me black shoes', 'Do you have sneakers in size 42?', 'Which bags come in black?', 'What’s new this week?', 'Do you deliver outside Nigeria?', 'How do I pay?', 'Can I book a consultation?', 'What is Mentoring & Personal Training?', 'I need a website', 'Do you design logos and flyers?', 'Which hair is good for braids?', 'Track my order', 'What sandals do you have?'];
    let chipSet = null;
    const pickChips = () => { let last = []; try { last = JSON.parse(sessionStorage.getItem('swo_chips') || '[]'); } catch {}
      const pool = QPOOL.filter(q => !last.includes(q)); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      chipSet = pool.slice(0, 4); try { sessionStorage.setItem('swo_chips', JSON.stringify(chipSet)); } catch {} };
    const WELCOME = 'Hi there 👋 I’m the Onyx Assistant. Ask me about our books, hair products, website or design services, or your order.';
    function paint() {
      log.innerHTML = `<div class="msg bot">${fmtMsg(WELCOME)}</div>` + msgs.map(m => `<div class="msg ${m.role === 'user' ? 'me' : 'bot'}" translate="no">${fmtMsg(m.content)}</div>`).join('') + liveHTML();
      if (!chipSet) pickChips();
      chips.innerHTML = live || askForm ? '' : (msgs.length ? chipSet.slice(0, 2) : chipSet).map(q => `<button type="button">${esc(q)}</button>`).join('');
      bindLive(); liveHead();
      log.scrollTop = log.scrollHeight;
    }
    let busy = false;
    async function ask(q) {
      if (!q.trim()) return;
      if (live && (live.status === 'waiting' || live.status === 'active')) return liveSend(q);
      if (live) foldLive();
      if (HUMAN.test(q)) { msgs.push({ role: 'user', content: q.trim().slice(0, 500) }, { role: 'assistant', content: 'Sure! I’ll connect you with a member of our team. 😊' }); save(); askForm = true; paint(); return; }
      if (busy) return; busy = true;
      msgs.push({ role: 'user', content: q.trim().slice(0, 500) }); save(); paint();
      log.insertAdjacentHTML('beforeend', '<div class="msg bot typing" translate="no"><i></i><i></i><i></i></div>'); log.scrollTop = log.scrollHeight;
      let reply;
      try {
        const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: msgs, lang, page: location.pathname, visitor: (() => { try { return localStorage.getItem('swo_vid'); } catch { return null; } })() }) });
        const j = await r.json().catch(() => ({}));
        reply = r.ok ? j.reply : (j.error || 'Sorry, something went wrong.') + (r.status >= 500 && !/\/contact/.test(j.error || '') ? ' You can also reach us on /contact.' : '');
      } catch { reply = 'I can’t connect right now. Please check your internet, or reach us on /contact.'; }
      msgs.push({ role: 'assistant', content: reply || 'Sorry, something went wrong.' }); save(); busy = false; paint();
    }
    /* ---------- Talk to a real person (live chat) ---------- */
    const HUMAN = /\b(agent|human|real person|a person|someone real|customer (care|service|support)|representative|live (agent|person|chat)|speak (to|with) (someone|somebody|admin|the owner|staff)|talk (to|with) (someone|somebody|admin|the owner|staff))\b/i;
    let live = null, askForm = false, liveMsgs = [], pollT = null; try { live = JSON.parse(sessionStorage.getItem('swo_live') || 'null'); } catch {}
    const saveLive = () => { try { live ? sessionStorage.setItem('swo_live', JSON.stringify(live)) : sessionStorage.removeItem('swo_live'); } catch {} };
    const tm = t => { try { return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
    const offlineCard = title => `<div class="msg bot lc-card"><b>${esc(title)}</b><p>We’ve saved your request and will get back to you at <b>${esc(live.contact || '')}</b>. For a quicker reply:</p><div class="lc-btns">${waNum ? `<a class="chat-link" href="https://wa.me/${waNum}?text=${encodeURIComponent('Hi Shop With Onyx! I’d like to talk to someone.')}" target="_blank" rel="noopener">Chat on WhatsApp →</a>` : ''}<a class="chat-link" href="/contact">Send us a message →</a></div></div>`;
    function liveHTML() {
      let h = '';
      if (askForm) h += `<div class="msg bot lc-card"><b>Talk to a person</b><p>Leave your name and email or phone number, so we can reach you even if you get disconnected.</p><form id="lcStart"><input name="n" placeholder="Your name" maxlength="80" autocomplete="name" required><input name="c" placeholder="Email or phone number" maxlength="120" autocomplete="email" required><div class="lc-btns"><button class="btn sm">Connect me</button><button type="button" class="btn sm ghost" id="lcCancel">Cancel</button></div></form></div>`;
      if (live) {
        h += liveMsgs.filter(m => !(m.sender === 'system' && /offline right now|in time/.test(m.body))).map(m => m.sender === 'system' ? `<div class="msg sys">${esc(m.body)}</div>` : `<div class="msg ${m.sender === 'visitor' ? 'me' : 'bot agent'}" translate="no">${m.sender === 'admin' ? `<small>${esc(live.agent || 'Shop With Onyx')}</small>` : ''}${esc(m.body)}<time>${tm(m.at)}</time></div>`).join('');
        if (live.status === 'waiting') h += '<div class="msg sys lc-wait"><i></i><i></i><i></i> Waiting for our team to join… (up to 10 minutes)</div>';
        if (live.status === 'missed') h += offlineCard(liveMsgs.some(m => /in time/.test(m.body)) ? 'Sorry, our team couldn’t join in time' : 'Our team is offline right now');
        if (live.status === 'waiting' || live.status === 'active') h += '<div class="lc-end"><button type="button" id="lcLeave">End chat</button></div>';
      }
      return h;
    }
    function liveHead() {
      const sub = $('#chatSub'), foot = $('#chatFoot'); if (!sub) return;
      const on = live && (live.status === 'waiting' || live.status === 'active');
      sub.innerHTML = !on ? '<i></i> Here to help' : live.status === 'active' ? `<i></i> Chatting with ${esc(live.agent || 'our team')}` : '<i class="wait"></i> Connecting you to our team…';
      foot.hidden = !!on; inp.placeholder = on ? 'Type your message to our team…' : 'Type your question…';
    }
    function bindLive() {
      const f = $('#lcStart');
      if (f) {
        sb.auth.getSession().then(({ data }) => { const u = data && data.session && data.session.user; if (u && !f.c.value) { f.c.value = u.email || ''; f.n.value = (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || ''; } }).catch(() => {});
        f.onsubmit = async e => {
          e.preventDefault(); const b = f.querySelector('button'); b.disabled = true; b.textContent = 'Connecting…';
          const { data, error } = await sb.rpc('live_start', { p_name: f.n.value, p_contact: f.c.value, p_transcript: msgs.slice(-12), p_page: location.pathname });
          if (error) { toast(error.message || 'Couldn’t connect. Please try again.', { type: 'error' }); b.disabled = false; b.textContent = 'Connect me'; return; }
          live = { id: data.id, token: data.token, status: data.status, contact: f.c.value.trim(), last: 0, agent: null }; liveMsgs = []; askForm = false; saveLive();
          fetch('/api/notify?a=push', { method: 'POST', keepalive: true }).catch(() => {});
          await livePoll(); startPoll();
        };
        $('#lcCancel').onclick = () => { askForm = false; paint(); };
      }
      const lv = $('#lcLeave'); if (lv) lv.onclick = async () => { if (!confirm('End this chat with our team?')) return; await sb.rpc('live_leave', { p_id: live.id, p_token: live.token }).then(() => {}, () => {}); await livePoll(); };
    }
    async function livePoll() {
      if (!live) return;
      const { data, error } = await sb.rpc('live_poll', { p_id: live.id, p_token: live.token, p_after: live.last || 0 });
      if (error) { if (/not found/i.test(error.message)) { live = null; liveMsgs = []; saveLive(); paint(); } return; }
      const fresh = data.messages || []; const changed = fresh.length || data.status !== live.status || data.agent !== live.agent;
      if (fresh.length) { liveMsgs.push(...fresh); live.last = fresh[fresh.length - 1].id; if (box.hidden && fresh.some(m => m.sender === 'admin')) fab.classList.add('has-new'); }
      live.status = data.status; live.agent = data.agent; saveLive();
      if (changed) paint();
      if (!['waiting', 'active'].includes(live.status)) stopPoll();
    }
    const startPoll = () => { stopPoll(); if (live && ['waiting', 'active'].includes(live.status)) pollT = setInterval(() => { if (!box.hidden || document.visibilityState === 'visible') livePoll().catch(() => {}); }, box.hidden ? 12000 : 3000); };
    const stopPoll = () => { clearInterval(pollT); pollT = null; };
    async function liveSend(q) {
      const { error } = await sb.rpc('live_send', { p_id: live.id, p_token: live.token, p_body: q.trim().slice(0, 1000) });
      if (error) toast(error.message || 'Message not sent.', { type: 'error' });
      await livePoll();
    }
    // When the live chat is over, keep it in the conversation and go back to the assistant
    function foldLive() {
      liveMsgs.filter(m => m.sender !== 'system').forEach(m => msgs.push(m.sender === 'visitor' ? { role: 'user', content: m.body } : { role: 'assistant', content: `${live.agent || 'Our team'}: ${m.body}` }));
      live = null; liveMsgs = []; saveLive(); save();
    }
    $('#chatHuman').onclick = () => { askForm = true; paint(); };
    if (live) { live.last = 0; livePoll().then(startPoll).catch(() => {}); }
    const open = o => { box.hidden = !o; if (o) fab.classList.remove('has-new'); if (live) startPoll(); fab.setAttribute('aria-expanded', String(o)); document.body.classList.toggle('chat-open', o); if (o) { pickChips(); paint(); if (matchMedia('(pointer:fine)').matches) inp.focus(); } };
    fab.onclick = () => open(box.hidden);
    $('#chatClose').onclick = () => open(false);
    chips.onclick = e => { const b = e.target.closest('button'); if (b) { chipSet = chipSet.filter(q => q !== b.textContent); ask(b.textContent); } };
    form.onsubmit = e => { e.preventDefault(); const q = inp.value; inp.value = ''; ask(q); };
    log.addEventListener('click', e => { if (e.target.closest('a[href^="/"]')) open(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) open(false); });
  }

  /* ---------- pond ripple: water surface over the hero, reacts to mouse / touch ---------- */
  function initRipple(host) {
    if (!host || reduced) return;
    const cv = document.createElement('canvas'); cv.className = 'ripple-cv'; cv.setAttribute('aria-hidden', 'true');
    const after = host.querySelector('.slides'); after ? after.after(cv) : host.prepend(cv);
    const ctx = cv.getContext('2d', { alpha: false }); if (!ctx) return;
    let W, H, cur, prev, img, running = false, visible = true, last = 0, energy = 0;
    function size() {
      const r = host.getBoundingClientRect();
      W = Math.max(60, Math.round(Math.min(240, r.width / 5))); H = Math.max(40, Math.round(W * r.height / r.width));
      cv.width = W; cv.height = H; cur = new Float32Array(W * H); prev = new Float32Array(W * H); img = ctx.createImageData(W, H);
    }
    function drop(px, py, rad, str) {
      const cx = Math.round(px * W), cy = Math.round(py * H);
      for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) {
        const d = Math.sqrt(x * x + y * y); if (d > rad) continue;
        const X = cx + x, Y = cy + y; if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1) continue;
        cur[Y * W + X] += str * (Math.cos(d / rad * Math.PI) + 1) / 2;
      }
      energy = 1; if (!running) loop();
    }
    function step() {
      let e = 0;
      for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
        const v = ((cur[i - 1] + cur[i + 1] + cur[i - W] + cur[i + W]) / 2 - prev[i]) * 0.965;
        prev[i] = v; e += v < 0 ? -v : v;
      }
      const t = cur; cur = prev; prev = t;
      const d = img.data;
      for (let i = 0, p = 0; i < W * H; i++, p += 4) {
        const sx = (cur[i - 1] || 0) - (cur[i + 1] || 0), sy = (cur[i - W] || 0) - (cur[i + W] || 0);
        let s = 128 + (sx + sy) * 0.55; s = s < 0 ? 0 : s > 255 ? 255 : s;
        d[p] = s; d[p + 1] = s; d[p + 2] = s; d[p + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return e / (W * H);
    }
    function loop() {
      running = true;
      requestAnimationFrame(function f(t) {
        if (!visible || document.hidden) { running = false; return; }
        if (t - last > 2200 + Math.random() * 1800) { last = t; drop(.1 + Math.random() * .8, .15 + Math.random() * .7, 3, 140); }
        energy = step();
        requestAnimationFrame(f);
      });
    }
    size(); addEventListener('resize', () => { clearTimeout(size.t); size.t = setTimeout(size, 200); }, { passive: true });
    let lx = -1, ly = -1;
    const pos = e => { const r = host.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    host.addEventListener('pointermove', e => {
      const [x, y] = pos(e); if (Math.abs(x - lx) * W + Math.abs(y - ly) * H < 2) return;
      lx = x; ly = y; drop(x, y, 2, e.pointerType === 'mouse' ? 110 : 160);
    }, { passive: true });
    host.addEventListener('pointerdown', e => { const [x, y] = pos(e); drop(x, y, 4, 420); }, { passive: true });
    new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !running) loop(); }).observe(host);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !running) loop(); });
    drop(.3, .55, 5, 380); setTimeout(() => drop(.62, .4, 4, 300), 600);
  }

  /* ---------- tap ripple on buttons ---------- */
  function initTapRipple() {
    if (reduced) return;
    document.addEventListener('pointerdown', e => {
      const b = e.target.closest('.btn, .chip, .chat-chips button, .ad-links button'); if (!b || b.disabled) return;
      const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2, dot = document.createElement('span');
      dot.className = 'tap-ripple'; dot.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
      if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
      b.style.overflow = 'hidden'; b.appendChild(dot); setTimeout(() => dot.remove(), 650);
    }, { passive: true });
  }

  /* ---------- moving product strips: auto-scroll, but swipe / drag / arrows work too ---------- */
  function initMarquee(m) {
    if (!m || m.dataset.mq) return; m.dataset.mq = '1';
    const track = m.querySelector('.marquee-track'); if (!track) return;
    m.classList.add('mq-js');
    const wrap = document.createElement('div'); wrap.className = 'mq-wrap' + (m.closest('.dark') ? ' on-dark' : '');
    m.parentNode.insertBefore(wrap, m); wrap.appendChild(m);
    wrap.insertAdjacentHTML('beforeend', '<button class="mq-arrow prev" type="button" aria-label="Scroll left">‹</button><button class="mq-arrow next" type="button" aria-label="Scroll right">›</button>');
    const speed = reduced ? 0 : (innerWidth < 760 ? 0.03 : 0.045); // pixels per millisecond
    const rev = m.dataset.dir === 'rev';
    let acc = 0, last = performance.now(), holdUntil = 0, hover = false, visible = true, dragging = false, moved = 0, sx = 0, ss = 0;
    const hold = (ms = 3000) => { holdUntil = performance.now() + ms; };
    const step = () => { const c = track.firstElementChild; return c ? c.getBoundingClientRect().width + 22 : 280; };
    ['wheel', 'focusin', 'keydown'].forEach(ev => m.addEventListener(ev, () => hold(3500), { passive: true }));
    m.addEventListener('scroll', () => { if (Math.abs(m.scrollLeft - acc) > 3) { acc = m.scrollLeft; hold(2500); } }, { passive: true });
    wrap.addEventListener('mouseenter', () => { hover = true; });
    wrap.addEventListener('mouseleave', () => { hover = false; dragging = false; m.classList.remove('dragging'); });
    // mouse drag (touch uses the browser's own swipe)
    m.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button !== 0) return; dragging = true; moved = 0; sx = e.clientX; ss = m.scrollLeft; });
    addEventListener('pointermove', e => { if (!dragging) return; const d = e.clientX - sx; moved = Math.max(moved, Math.abs(d)); if (moved > 6) { m.classList.add('dragging'); m.scrollLeft = ss - d; acc = m.scrollLeft; hold(2000); } });
    // phones: a short, still tap on a product always opens it, even while the strip is moving
    let tx = 0, ty = 0, tt = 0, tlink = null;
    m.addEventListener('touchstart', e => { const t = e.touches[0]; tx = t.clientX; ty = t.clientY; tt = Date.now(); tlink = e.target.closest('a[href]'); hold(3500); }, { passive: true });
    m.addEventListener('touchend', e => {
      const t = e.changedTouches[0]; if (!tlink || Date.now() - tt > 600 || Math.abs(t.clientX - tx) > 10 || Math.abs(t.clientY - ty) > 10) return;
      if (e.target.closest('button')) return;
      const href = tlink.getAttribute('href'); e.preventDefault(); location.href = href;
    });
    addEventListener('pointerup', () => { if (dragging) { dragging = false; m.classList.remove('dragging'); } });
    m.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); moved = 0; } }, true);
    m.addEventListener('dragstart', e => e.preventDefault());
    wrap.querySelector('.prev').onclick = () => { hold(4000); m.scrollBy({ left: -step() * 1.5, behavior: 'smooth' }); };
    wrap.querySelector('.next').onclick = () => { hold(4000); m.scrollBy({ left: step() * 1.5, behavior: 'smooth' }); };
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(m);
    requestAnimationFrame(function loop(t) {
      const dt = Math.min(64, t - last); last = t;
      const half = track.scrollWidth / 2;
      if (half > m.clientWidth) {
        if (rev && !acc) { acc = half; m.scrollLeft = acc; }
        if (speed && visible && !hover && !dragging && t > holdUntil && !document.hidden) { acc += (rev ? -1 : 1) * speed * dt; m.scrollLeft = acc; }
        if (m.scrollLeft >= half) { m.scrollLeft -= half; acc = m.scrollLeft; ss -= half; }
        else if (m.scrollLeft <= 1 && (rev || t < holdUntil)) { m.scrollLeft += half; acc = m.scrollLeft; ss += half; }
      }
      requestAnimationFrame(loop);
    });
  }

  /* ---------- languages: whole-page translation (cached), picker in header + menu ---------- */
  const LANGS = [['en', 'English', 'EN'], ['fr', 'Français', 'FR'], ['es', 'Español', 'ES'], ['pt', 'Português', 'PT'], ['de', 'Deutsch', 'DE'], ['it', 'Italiano', 'IT'], ['ar', 'العربية', 'AR'], ['zh-CN', '中文 (简体)', '中文'], ['hi', 'हिन्दी', 'HI'], ['ru', 'Русский', 'RU'], ['tr', 'Türkçe', 'TR'], ['sw', 'Kiswahili', 'SW'], ['yo', 'Yorùbá', 'YO'], ['ig', 'Igbo', 'IG'], ['ha', 'Hausa', 'HA']];
  let lang = 'en'; try { lang = localStorage.getItem('swo_lang') || 'en'; } catch {}
  if (!LANGS.some(l => l[0] === lang)) lang = 'en';
  function setLang(l) { try { localStorage.setItem('swo_lang', l); } catch {} location.reload(); }
  function langMenuHTML() {
    const cur = LANGS.find(l => l[0] === lang);
    return `<div class="lang-wrap" translate="no"><button class="lang-btn" id="langBtn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Language: ${cur[1]}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg><span>${cur[2]}</span></button>
      <div class="lang-pop" id="langPop" hidden>${LANGS.map(l => `<button type="button" data-lang="${l[0]}" lang="${l[0]}" aria-current="${l[0] === lang}">${l[1]}</button>`).join('')}</div></div>`;
  }
  function initI18n() {
    const btn = $('#langBtn'), pop = $('#langPop');
    if (btn) {
      btn.onclick = e => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); };
      pop.onclick = e => { const b = e.target.closest('[data-lang]'); if (b && b.dataset.lang !== lang) setLang(b.dataset.lang); else pop.hidden = true; };
      document.addEventListener('click', e => { if (!pop.hidden && !e.target.closest('.lang-wrap')) pop.hidden = true; });
    }
    const ms = $('#langSel2'); if (ms) { ms.value = lang; ms.onchange = () => setLang(ms.value); }
    // gentle suggestion on first visit if the phone/computer language is supported
    let asked = null; try { asked = localStorage.getItem('swo_lang'); } catch {}
    if (!asked && !path.startsWith('/admin')) {
      const pref = (navigator.languages || [navigator.language || 'en']).map(x => String(x)).find(Boolean) || 'en';
      const m = LANGS.find(l => l[0] !== 'en' && (pref.toLowerCase() === l[0].toLowerCase() || pref.toLowerCase().split('-')[0] === l[0].split('-')[0]));
      if (m) {
        const d = document.createElement('div'); d.className = 'lang-suggest'; d.setAttribute('translate', 'no');
        d.innerHTML = `<span>🌍 <b lang="${m[0]}">${m[1]}</b>?</span><button type="button" class="btn sm" data-y>${m[1]}</button><button type="button" class="link" data-n>English</button>`;
        document.body.appendChild(d);
        d.querySelector('[data-y]').onclick = () => setLang(m[0]);
        d.querySelector('[data-n]').onclick = () => { try { localStorage.setItem('swo_lang', 'en'); } catch {} d.remove(); };
      }
    }
    if (lang === 'en' || path.startsWith('/admin')) return;
    document.documentElement.lang = lang; if (lang === 'ar') document.documentElement.dir = 'rtl';
    const KEY = 'swo_tr_' + lang; let cache = {}; try { cache = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
    const saveCache = () => { try { const k = Object.keys(cache); if (k.length > 4000) k.slice(0, k.length - 3000).forEach(x => delete cache[x]); localStorage.setItem(KEY, JSON.stringify(cache)); } catch {} };
    const SKIP = 'script,style,noscript,textarea,code,pre,svg,[translate="no"],.notranslate';
    const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
    const hasWords = s => /\p{L}{2,}/u.test(s);
    const pending = new Set(); let timer = null, inflight = 0;
    const docTitle = { o: document.title };
    function want(s) { const k = s.trim(); if (k && hasWords(k) && k.length <= 1200 && !cache[k]) pending.add(k); return k; }
    function applyNode(n) {
      const v = n.nodeValue; if (n.__t === v) return; // our own translation
      n.__o = v; const k = v.trim(); if (!k || !hasWords(k)) return;
      if (cache[k]) { const lead = v.match(/^\s*/)[0], trail = v.match(/\s*$/)[0]; n.__t = lead + cache[k] + trail; n.nodeValue = n.__t; } else want(k);
    }
    function applyEl(el) {
      for (const a of ATTRS) {
        if (!el.hasAttribute(a)) continue; const v = el.getAttribute(a); el.__ta = el.__ta || {};
        if (el.__ta[a] === v) continue; const k = v.trim(); if (!hasWords(k)) continue;
        if (cache[k]) { el.__ta[a] = cache[k]; el.setAttribute(a, cache[k]); } else want(k);
      }
    }
    function walk(root) {
      if (!root || (root.nodeType === 1 && root.closest && root.closest(SKIP))) return;
      if (root.nodeType === 3) { if (!root.parentElement || !root.parentElement.closest(SKIP)) applyNode(root); return; }
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 ? (n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) : NodeFilter.FILTER_ACCEPT });
      if (root.nodeType === 1) applyEl(root);
      let n; while ((n = tw.nextNode())) { if (n.nodeType === 3) applyNode(n); else applyEl(n); }
    }
    function titleFix() { const t = document.title; if (t === docTitle.t) return; docTitle.o = t; const k = t.trim(); if (cache[k]) { docTitle.t = cache[k]; document.title = cache[k]; } else want(k); }
    function flush() {
      timer = null; if (!pending.size) return;
      const batch = [...pending].slice(0, 40); batch.forEach(k => pending.delete(k)); inflight++;
      document.documentElement.classList.add('translating');
      fetch('/api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang, texts: batch }) })
        .then(r => r.ok ? r.json() : null).then(j => {
          if (j && j.t) { Object.assign(cache, j.t); saveCache(); walk(document.body); titleFix(); }
        }).catch(() => {}).finally(() => { inflight--; if (!inflight && !pending.size) document.documentElement.classList.remove('translating'); if (pending.size) schedule(60); });
      if (pending.size && inflight < 3) schedule(0);
    }
    const schedule = (ms = 120) => { if (!timer) timer = setTimeout(flush, ms); };
    let started = false;
    const start = () => { if (started) return; started = true; walk(document.body); titleFix(); schedule(10); };
    if (Object.keys(cache).length > 300) start(); // this browser already has most of the language: show it right away
    else document.documentElement.classList.add('translating');
    // load every saved translation for this language in one quick request
    Promise.race([
      sb.from('translations').select('src,out').eq('lang', lang).limit(5000).then(({ data }) => { if (data && data.length) { data.forEach(r => { if (r.src && r.out) cache[r.src.trim()] = r.out; }); saveCache(); } }),
      new Promise(r => setTimeout(r, 2500))
    ]).catch(() => {}).finally(() => { if (started) { walk(document.body); titleFix(); } else start(); if (!inflight && !pending.size) document.documentElement.classList.remove('translating'); });
    new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'characterData') { if (m.target.__t !== m.target.nodeValue) walk(m.target); }
        else if (m.type === 'attributes') { if (ATTRS.includes(m.attributeName)) applyEl(m.target); }
        else m.addedNodes.forEach(walk);
      }
      titleFix(); if (pending.size) schedule();
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  // a page that sees bot behaviour marks this browser's visitor id, so the dashboard leaves it out of the counts
  const flagBot = reason => { try { const v = localStorage.getItem('swo_vid'); if (v) sb.rpc('flag_bot', { p_visitor: v, p_reason: reason }).then(() => {}, () => {}); } catch {} };
  window.SWO = { flagBot, searchProducts, COUNTRIES, countryBy, geo, rates, fmtCur, isLocalOnly, hasSizes, waNumber, CFG, sb, $, $$, esc, store, PX, DIVISIONS, photo, money, priceOf, stockOf, hasVariants, get currency() { return currency; }, setCurrency, loadProducts, indexProducts, settings, availability, art, priceHTML, cardHTML, skeletonCards, buyBlock, initMarquee, orderBtn, orderText, waLink, get waNum() { return waNum; }, cart, wish, auth, recent, toast, quickView, initReveal, initRails, on, emit, ICON, openLayer, closeLayer, reduced, isNew };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
