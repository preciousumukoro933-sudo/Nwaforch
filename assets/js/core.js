/* ShopwithOnyx — shared storefront engine (no build step needed). */
(function () {
  'use strict';
  const CFG = {
    supabaseUrl: 'https://ajuvjnlvlefvkeygrhjr.supabase.co',
    supabaseKey: 'sb_publishable_aEJ2dGYd5kgn7yq1B_NI6Q_GIxxMdLJ',
    brand: 'ShopwithOnyx',
    lowStock: 3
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

  /* ---------- currency ---------- */
  function guessCurrency() {
    try { return /^Africa\/Lagos|^Africa\//.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? 'NGN' : 'GBP'; } catch { return 'GBP'; }
  }
  let currency = store.get('swo_currency', null) || guessCurrency();
  function setCurrency(c) { currency = c === 'NGN' ? 'NGN' : 'GBP'; store.set('swo_currency', currency); emit('currency', currency); }
  function money(n, cur = currency) {
    if (n === null || n === undefined || n === '') return '';
    return new Intl.NumberFormat(cur === 'NGN' ? 'en-NG' : 'en-GB', { style: 'currency', currency: cur, maximumFractionDigits: cur === 'NGN' ? 0 : 2 }).format(Number(n));
  }
  const priceOf = (p, cur = currency) => { const v = cur === 'NGN' ? p.price_ngn : p.price_gbp; return v === null || v === undefined ? null : Number(v); };

  /* ---------- catalogue ---------- */
  let productsPromise = null;
  const SELECT = 'id,slug,name,subtitle,short_description,description,details,sale_type,amazon_url,price_ngn,price_gbp,stock,is_featured,is_bestseller,is_placeholder,popularity,created_at,category:categories(slug,name),images:product_images(url,alt,sort)';
  function loadProducts(force) {
    if (productsPromise && !force) return productsPromise;
    const cached = !force && (() => { try { const c = JSON.parse(sessionStorage.getItem('swo_products') || 'null'); return c && Date.now() - c.t < 120000 ? c.d : null; } catch { return null; } })();
    if (cached) return (productsPromise = Promise.resolve(cached));
    productsPromise = sb.from('products').select(SELECT).eq('status', 'active').order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (error) throw error;
        const list = (data || []).map(p => ({ ...p, images: (p.images || []).sort((a, b) => a.sort - b.sort), category: p.category || { slug: '', name: '' } }));
        try { sessionStorage.setItem('swo_products', JSON.stringify({ t: Date.now(), d: list })); } catch {}
        return list;
      }).catch(e => { productsPromise = null; throw e; });
    return productsPromise;
  }
  let settingsPromise = null;
  function settings() {
    if (!settingsPromise) settingsPromise = sb.from('settings').select('key,value').then(({ data }) => Object.fromEntries((data || []).map(r => [r.key, r.value]))).catch(() => ({}));
    return settingsPromise;
  }
  const availability = p => {
    if (p.sale_type === 'amazon') return { cls: 'ext', text: p.amazon_url ? 'Available on Amazon' : 'Amazon link coming soon' };
    if (p.stock <= 0) return { cls: 'out', text: 'Out of stock' };
    if (p.stock <= CFG.lowStock) return { cls: 'low', text: `Only ${p.stock} left` };
    return { cls: '', text: 'In stock' };
  };

  /* ---------- generated artwork (until real photos are uploaded) ---------- */
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const HAIR_TONES = [['#5A1E23', '#C4A479'], ['#2B2622', '#D8C2A0'], ['#8E6A55', '#F4EEE5'], ['#3E2A2C', '#E2CFB4'], ['#B49A7E', '#3B2B22'], ['#1E1B18', '#C4A479']];
  const BOOK_TONES = { 'banking-with-god': ['#123A35', '#D9C29A'], 'becoming-whole': ['#EDE3D3', '#5A1E23'] };
  function wrapTitle(t, max) { const w = String(t).split(' '); const lines = []; let cur = ''; for (const x of w) { if ((cur + ' ' + x).trim().length > max) { lines.push(cur.trim()); cur = x; } else cur += ' ' + x; } if (cur.trim()) lines.push(cur.trim()); return lines; }
  function bookSVG(p, alt) {
    const [bg, fg] = BOOK_TONES[p.slug] || (hash(p.slug) % 2 ? ['#1E1B18', '#C4A479'] : ['#5A1E23', '#EADFCD']);
    const lines = wrapTitle(p.name.toUpperCase(), 10);
    const field = alt ? '#E9E0D3' : '#F0E9DE';
    const tx = lines.map((l, i) => `<text x="200" y="${205 + i * 46}" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif" font-size="40" font-weight="600" fill="${fg}" letter-spacing="1">${esc(l)}</text>`).join('');
    const sub = p.subtitle && p.slug === 'becoming-whole' ? wrapTitle(p.subtitle, 22).map((l, i) => `<text x="200" y="${212 + lines.length * 46 + i * 20}" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif" font-style="italic" font-size="16" fill="${fg}" opacity=".85">${esc(l)}</text>`).join('') : '';
    const rot = alt ? 'rotate(-4 200 250)' : '';
    return `<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(p.name)} cover"><rect width="400" height="500" fill="${field}"/><ellipse cx="200" cy="452" rx="120" ry="12" fill="#000" opacity=".12"/><g transform="${rot}"><rect x="85" y="58" width="230" height="380" fill="${bg}"/><rect x="85" y="58" width="9" height="380" fill="#000" opacity=".18"/><rect x="104" y="76" width="192" height="344" fill="none" stroke="${fg}" stroke-opacity=".55"/><line x1="170" y1="150" x2="230" y2="150" stroke="${fg}" stroke-opacity=".7"/>${tx}${sub}<text x="200" y="395" text-anchor="middle" font-family="Manrope,sans-serif" font-size="11" font-weight="600" letter-spacing="2.5" fill="${fg}">CHARITY NWAFOR</text></g></svg>`;
  }
  function hairSVG(p, alt) {
    const h = hash(p.slug); const [bg, fg] = HAIR_TONES[h % HAIR_TONES.length];
    let waves = '';
    for (let i = 0; i < 9; i++) {
      const y = 40 + i * 52 + (alt ? 20 : 0), a = 30 + (h >> i) % 40;
      waves += `<path d="M-20 ${y} C 90 ${y - a}, 170 ${y + a}, 260 ${y} S 400 ${y - a}, 440 ${y}" fill="none" stroke="${fg}" stroke-opacity="${.12 + i * .03}" stroke-width="1.2"/>`;
    }
    const jar = h % 2
      ? `<rect x="150" y="190" width="100" height="170" rx="6" fill="${fg}" opacity=".92"/><rect x="164" y="160" width="72" height="34" rx="3" fill="${bg}" stroke="${fg}" stroke-opacity=".6"/><line x1="170" y1="300" x2="230" y2="300" stroke="${bg}" stroke-opacity=".5"/>`
      : `<rect x="168" y="150" width="64" height="215" rx="22" fill="${fg}" opacity=".92"/><rect x="186" y="120" width="28" height="34" rx="3" fill="${bg}" stroke="${fg}" stroke-opacity=".6"/><line x1="182" y1="300" x2="218" y2="300" stroke="${bg}" stroke-opacity=".5"/>`;
    return `<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(p.name)}"><rect width="400" height="500" fill="${bg}"/>${waves}<ellipse cx="200" cy="372" rx="78" ry="9" fill="#000" opacity=".2"/><g transform="${alt ? 'translate(200 260) scale(1.25) translate(-200 -260)' : ''}">${jar}</g></svg>`;
  }
  function art(p, alt = false) {
    const img = p.images && p.images[alt ? 1 : 0];
    if (img) return `<div class="art${alt ? ' alt' : ''}"><img src="${esc(img.url)}" alt="${esc(img.alt || p.name)}" loading="lazy"></div>`;
    if (alt && p.images && p.images[0]) return '';
    const svg = p.category && p.category.slug === 'books' ? bookSVG(p, alt) : hairSVG(p, alt);
    return `<div class="art${alt ? ' alt' : ''}">${svg}</div>`;
  }
  const phLabel = p => (!p.images || !p.images.length) ? `<span class="ph-label">${p.category && p.category.slug === 'books' ? 'Cover coming soon' : 'Photo coming soon'}</span>` : '';

  /* ---------- price block ---------- */
  function priceHTML(p) {
    if (p.sale_type === 'amazon') return '<span class="muted">Sold on Amazon</span>';
    const v = priceOf(p);
    return v === null ? '<span class="muted">Price coming soon</span>' : `<span>${money(v)}</span>`;
  }

  /* ---------- product cards ---------- */
  const ICON = {
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
    bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12.5H6L5 8z"/><path d="M9 10V6.5a3 3 0 0 1 6 0V10"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c1.2-3.8 4-5.6 7.5-5.6s6.3 1.8 7.5 5.6"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.3"/><path d="M15.5 15.5l5 5"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M3 7h18M3 12h18M3 17h12"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>'
  };
  function cardHTML(p) {
    const st = availability(p);
    const badges = [p.is_bestseller ? '<span class="badge">Bestseller</span>' : '', p.is_placeholder ? '<span class="badge" style="background:var(--champagne-soft)">Placeholder</span>' : ''].join('');
    const primary = p.sale_type === 'amazon'
      ? (p.amazon_url ? `<a class="btn sm" href="${esc(p.amazon_url)}" target="_blank" rel="noopener">Buy on Amazon</a>` : `<a class="btn sm" href="/product?p=${esc(p.slug)}">View book</a>`)
      : (p.stock > 0 && priceOf(p) !== null ? `<button class="btn sm" data-add="${p.id}">Add to bag</button>` : `<button class="btn sm" disabled>${p.stock > 0 ? 'Unavailable' : 'Sold out'}</button>`);
    return `<article class="card" data-id="${p.id}">
      <div class="mwrap"><a class="media" href="/product?p=${esc(p.slug)}" aria-label="${esc(p.name)}">${art(p)}${art(p, true)}</a>
      <div class="badges">${badges}</div>
      <button class="heart${wish.has(p.id) ? ' on' : ''}" data-wish="${p.id}" aria-label="Save ${esc(p.name)}" aria-pressed="${wish.has(p.id)}">${ICON.heart}</button>
      <div class="quick">${primary}<button class="btn sm light" data-quick="${p.id}">Quick view</button></div></div>
      <div class="meta"><span class="cat">${esc(p.category.name)}</span><h3><a href="/product?p=${esc(p.slug)}">${esc(p.name)}</a></h3><div class="price">${priceHTML(p)}</div><span class="stock ${st.cls}">${esc(st.text)}</span></div>
    </article>`;
  }
  const skeletonCards = n => Array.from({ length: n }, () => '<div class="skel-card"><div class="media skel"></div><div class="skel skel-line w40"></div><div class="skel skel-line w60"></div><div class="skel skel-line w40"></div></div>').join('');
  let productIndex = new Map();
  async function indexProducts() { const l = await loadProducts(); productIndex = new Map(l.map(p => [p.id, p])); return l; }
  function bindCards(root = document) {
    root.addEventListener('click', async e => {
      const add = e.target.closest('[data-add]'), w = e.target.closest('[data-wish]'), q = e.target.closest('[data-quick]');
      if (add) { e.preventDefault(); cart.add(add.dataset.add, 1, add.closest('.card,.qv,.pdp') || add); }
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

  /* ---------- cart (stored on this device) ---------- */
  const cart = {
    items() { return store.get('swo_cart', []).filter(i => i && i.id && i.qty > 0); },
    save(items) { store.set('swo_cart', items); emit('cart', items); },
    count() { return this.items().reduce((a, i) => a + i.qty, 0); },
    async add(id, qty = 1, fromEl) {
      const p = productIndex.get(id) || (await indexProducts()).find(x => x.id === id);
      if (!p) return;
      if (p.sale_type === 'amazon') { if (p.amazon_url) window.open(p.amazon_url, '_blank', 'noopener'); return; }
      const items = this.items(); const it = items.find(i => i.id === id); const want = (it ? it.qty : 0) + qty;
      if (want > p.stock) { toast(p.stock ? `Only ${p.stock} available.` : 'This item is sold out.', { type: 'error' }); return; }
      if (it) it.qty = want; else items.push({ id, qty });
      this.save(items); flyToBag(fromEl, p);
      toast(`${p.name} added to your bag.`, { action: { label: 'View bag', href: '/cart' } });
    },
    set(id, qty) { const items = this.items().map(i => i.id === id ? { ...i, qty: Math.max(0, qty) } : i).filter(i => i.qty > 0); this.save(items); },
    remove(id) { this.save(this.items().filter(i => i.id !== id)); },
    clear() { this.save([]); }
  };
  function flyToBag(fromEl, p) {
    const target = $('#bagBtn'); if (!target || reduced || !fromEl || !fromEl.getBoundingClientRect) return;
    const a = (fromEl.querySelector && fromEl.querySelector('.media')) || fromEl; const r = a.getBoundingClientRect(), t = target.getBoundingClientRect();
    const f = document.createElement('div'); f.className = 'fly'; f.innerHTML = art(p).replace('class="art"', 'class="art" style="position:absolute;inset:0"');
    f.style.left = r.left + r.width / 2 - 28 + 'px'; f.style.top = r.top + r.height / 2 - 35 + 'px'; document.body.appendChild(f);
    requestAnimationFrame(() => { f.style.transform = `translate(${t.left + t.width / 2 - (r.left + r.width / 2)}px,${t.top + t.height / 2 - (r.top + r.height / 2)}px) scale(.25)`; f.style.opacity = '.4'; });
    setTimeout(() => f.remove(), 780);
  }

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
    emit('auth', s); paintCounts(); paintAccount();
  });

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
    async toggle(id, btn) {
      const u = auth.user(); const had = this.ids.has(id);
      had ? this.ids.delete(id) : this.ids.add(id);
      $$(`[data-wish="${id}"]`).forEach(b => { b.classList.toggle('on', !had); b.setAttribute('aria-pressed', String(!had)); if (b.classList.contains('heart-btn')) b.textContent = had ? 'Save for later' : 'Saved'; if (!had) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } });
      if (u) {
        const { error } = had ? await sb.from('wishlist_items').delete().eq('user_id', u.id).eq('product_id', id) : await sb.from('wishlist_items').insert({ user_id: u.id, product_id: id });
        if (error && !/duplicate/i.test(error.message)) { had ? this.ids.add(id) : this.ids.delete(id); toast('Could not update your saved items. Please try again.', { type: 'error' }); return; }
      } else store.set('swo_wish', [...this.ids]);
      emit('wish', this.ids);
      toast(had ? 'Removed from saved items.' : 'Saved for later.', had ? {} : { action: { label: u ? 'View saved' : 'Sign in to keep', href: u ? '/wishlist' : '/login?next=/wishlist' } });
    }
  };

  /* ---------- header / footer ---------- */
  function headerHTML() {
    const path = location.pathname.replace(/\.html$/, '');
    const qs = new URLSearchParams(location.search); const c = qs.get('c');
    const cur = (href, test) => test ? ' aria-current="page"' : '';
    return `<div class="wrap head-in">
      <nav class="primary-nav" aria-label="Main">
        <div class="has-mega"><button aria-expanded="false" aria-haspopup="true">Shop</button>
          <div class="mega" role="region" aria-label="Shop menu"><div class="wrap mega-in">
            <div><h4>Collections</h4><ul><li><a href="/shop">All products</a></li><li><a href="/shop?c=books">Books</a></li><li><a href="/shop?c=hair">Hair</a></li></ul></div>
            <div><h4>Discover</h4><ul><li><a href="/shop?sort=popular">Bestsellers</a></li><li><a href="/shop?sort=new">New in</a></li><li><a href="/consultation">Consultation</a></li></ul></div>
            <a class="mega-tile" href="/shop?c=books"><div class="art" id="megaArtA"></div><span>The Book Collection</span></a>
            <a class="mega-tile" href="/shop?c=hair"><div class="art" id="megaArtB"></div><span>The Hair Collection</span></a>
          </div></div></div>
        <a href="/shop?c=books"${cur('', path === '/shop' && c === 'books')}>Books</a>
        <a href="/shop?c=hair"${cur('', path === '/shop' && c === 'hair')}>Hair</a>
        <a href="/consultation"${cur('', path === '/consultation')}>Consultation</a>
      </nav>
      <button class="icon-btn menu-btn" id="menuBtn" aria-label="Open menu">${ICON.menu}</button>
      <a class="brand" href="/" aria-label="${CFG.brand} home">Shopwith<i>Onyx</i></a>
      <div class="head-tools">
        <label class="sr" for="curSel">Currency</label>
        <select class="cur" id="curSel"><option value="NGN">₦ NGN</option><option value="GBP">£ GBP</option></select>
        <button class="icon-btn" id="searchBtn" aria-label="Search">${ICON.search}</button>
        <a class="icon-btn hide-sm" id="acctBtn" href="/account" aria-label="Account">${ICON.user}</a>
        <a class="icon-btn hide-sm" href="/wishlist" aria-label="Saved items">${ICON.heart}<span class="count" id="wishCount"></span></a>
        <a class="icon-btn" id="bagBtn" href="/cart" aria-label="Shopping bag">${ICON.bag}<span class="count" id="bagCount"></span></a>
      </div></div>`;
  }
  function chromeHTML() {
    return `<div class="drawer-backdrop" id="backdrop"></div>
    <aside class="drawer left" id="navDrawer" aria-label="Menu" aria-hidden="true">
      <div class="drawer-head"><span class="brand" style="font-size:24px">Shopwith<i>Onyx</i></span><button class="icon-btn" data-close aria-label="Close menu">${ICON.close}</button></div>
      <nav class="drawer-body mnav"><a href="/shop">Shop all <span class="arrow">→</span></a><div class="sub"><a href="/shop?c=books">Books</a><a href="/shop?c=hair">Hair</a><a href="/shop?sort=popular">Bestsellers</a></div>
        <a href="/consultation">Consultation <span class="arrow">→</span></a><a href="/wishlist">Saved items <span class="arrow">→</span></a><a href="/account" id="mAcct">Account <span class="arrow">→</span></a></nav>
    </aside>
    <aside class="drawer right" id="bagDrawer" aria-label="Shopping bag" aria-hidden="true">
      <div class="drawer-head"><h3>Your bag</h3><button class="icon-btn" data-close aria-label="Close bag">${ICON.close}</button></div>
      <div class="drawer-body" id="miniBody"></div>
      <div class="drawer-foot" id="miniFoot"></div>
    </aside>
    <div class="search-ov" id="searchOv" role="dialog" aria-label="Search" aria-hidden="true">
      <button class="icon-btn close" data-close aria-label="Close search">${ICON.close}</button>
      <form action="/shop" role="search"><input name="q" id="searchInput" placeholder="Search the collection" autocomplete="off"><button class="icon-btn" aria-label="Search">${ICON.search}</button></form>
      <p class="search-hint">Try “Banking with God” or “hair”.</p><div class="search-results" id="searchResults"></div>
    </div>
    <div class="modal" id="qvModal" role="dialog" aria-modal="true" aria-label="Quick view"><div class="modal-box"><button class="icon-btn modal-close" data-close aria-label="Close">${ICON.close}</button><div id="qvBody"></div></div></div>`;
  }
  function footerHTML(s) {
    const c = (s && s.contact) || {};
    const contact = [c.email && `<li><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>`, c.whatsapp && `<li><a href="https://wa.me/${esc(String(c.whatsapp).replace(/\D/g, ''))}" target="_blank" rel="noopener">WhatsApp</a></li>`, c.instagram && `<li><a href="${esc(c.instagram)}" target="_blank" rel="noopener">Instagram</a></li>`, c.facebook && `<li><a href="${esc(c.facebook)}" target="_blank" rel="noopener">Facebook</a></li>`].filter(Boolean).join('') || '<li class="muted">Contact details coming soon</li>';
    return `<div class="wrap"><div class="foot-top">
      <div><div class="foot-brand">Shopwith<i>Onyx</i></div><p style="margin-top:18px;max-width:34ch">Books and hair essentials, collected with intention.</p></div>
      <div><h4>Shop</h4><ul><li><a href="/shop">All products</a></li><li><a href="/shop?c=books">Books</a></li><li><a href="/shop?c=hair">Hair</a></li><li><a href="/consultation">Consultation</a></li></ul></div>
      <div><h4>Account</h4><ul><li><a href="/account">My account</a></li><li><a href="/account#orders">Orders &amp; tracking</a></li><li><a href="/wishlist">Saved items</a></li><li><a href="/cart">Shopping bag</a></li></ul></div>
      <div><h4>Contact</h4><ul>${contact}</ul></div>
    </div>
    <div class="foot-bot"><span>© ${new Date().getFullYear()} ${CFG.brand}. All rights reserved.</span><span>Secure payments by Paystack (₦) and Stripe (£)</span></div>
    <div class="foot-word" aria-hidden="true">ShopwithOnyx</div></div>`;
  }

  function paintCounts() {
    const b = $('#bagCount'), w = $('#wishCount');
    if (b) { const n = cart.count(); if (b.dataset.n !== String(n)) { b.textContent = n || ''; b.dataset.n = n; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } }
    if (w) { const n = wish.ids.size; w.textContent = n || ''; w.dataset.n = n; }
  }
  function paintAccount() { const a = $('#acctBtn'); if (a) a.setAttribute('aria-label', auth.user() ? 'My account' : 'Sign in'); }

  function openLayer(el) { $$('.drawer.on,.search-ov.on,.modal.on').forEach(x => x !== el && closeLayer(x)); el.classList.add('on'); el.setAttribute('aria-hidden', 'false'); if (el.classList.contains('drawer')) $('#backdrop').classList.add('on'); document.body.style.overflow = 'hidden'; }
  function closeLayer(el) { el.classList.remove('on'); el.setAttribute('aria-hidden', 'true'); if (!$$('.drawer.on').length) $('#backdrop').classList.remove('on'); if (!$$('.drawer.on,.search-ov.on,.modal.on').length) document.body.style.overflow = ''; }

  async function renderMiniCart() {
    const body = $('#miniBody'), foot = $('#miniFoot'); if (!body) return;
    const items = cart.items();
    if (!items.length) { body.innerHTML = '<div class="empty" style="margin-top:24px"><h3>Your bag is empty</h3><p class="muted">Explore the collection and add something you love.</p><a class="btn sm" href="/shop">Shop now</a></div>'; foot.innerHTML = ''; return; }
    const list = await indexProducts(); let sub = 0;
    body.innerHTML = items.map(i => { const p = list.find(x => x.id === i.id); if (!p) return ''; const pr = priceOf(p) || 0; sub += pr * i.qty;
      return `<div class="mini-item"><a class="thumb" href="/product?p=${esc(p.slug)}">${art(p)}</a><div><h4>${esc(p.name)}</h4><p class="tiny">Qty ${i.qty}</p></div><strong>${money(pr * i.qty)}</strong></div>`; }).join('');
    foot.innerHTML = `<div class="row"><span>Subtotal</span><strong>${money(sub)}</strong></div><p class="tiny">Delivery is calculated at checkout.</p><a class="btn block" href="/checkout">Checkout</a><a class="btn ghost block" href="/cart">View bag</a>`;
  }

  /* ---------- quick view ---------- */
  function buyBlock(p) {
    if (p.sale_type === 'amazon') return p.amazon_url ? `<a class="btn" href="${esc(p.amazon_url)}" target="_blank" rel="noopener">Buy on Amazon <span class="arrow">↗</span></a>` : '<button class="btn" disabled>Amazon link coming soon</button>';
    if (priceOf(p) === null) return `<button class="btn" disabled>Not available in ${currency === 'NGN' ? 'naira' : 'pounds'}</button>`;
    return p.stock > 0 ? `<button class="btn" data-add="${p.id}">Add to bag</button>` : '<button class="btn" disabled>Sold out</button>';
  }
  function quickView(p) {
    const st = availability(p);
    $('#qvBody').innerHTML = `<div class="qv"><div class="media">${art(p)}${phLabel(p)}</div><div class="info">
      <span class="eyebrow">${esc(p.category.name)}</span><h2 style="font-size:44px">${esc(p.name)}</h2>${p.subtitle ? `<p class="it" style="font-family:var(--serif);font-size:20px">${esc(p.subtitle)}</p>` : ''}
      <div style="font-size:18px">${priceHTML(p)}</div><span class="stock ${st.cls}">${esc(st.text)}</span>
      <p class="muted">${esc(p.short_description || '')}</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">${buyBlock(p)}<button class="btn ghost heart-btn" data-wish="${p.id}">${wish.has(p.id) ? 'Saved' : 'Save for later'}</button></div>
      <a class="link" href="/product?p=${esc(p.slug)}" style="margin-top:auto;align-self:flex-start">Full details <span class="arrow">→</span></a></div></div>`;
    openLayer($('#qvModal'));
  }

  /* ---------- motion ---------- */
  function initReveal(root = document) {
    const els = $$('[data-reveal],.img-reveal,.split', root).filter(e => !e.classList.contains('in'));
    if (reduced || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    // clip-path hides an element from IntersectionObserver, so clipped reveals are watched through their parent
    const map = new Map();
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { (map.get(e.target) || []).forEach(x => x.classList.add('in')); map.delete(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .01 });
    els.forEach(e => {
      if (e.dataset.delay) e.style.transitionDelay = e.dataset.delay + 'ms';
      const t = e.classList.contains('img-reveal') ? e.parentElement : e;
      if (!map.has(t)) map.set(t, []); map.get(t).push(e); io.observe(t);
    });
  }
  function initParallax() {
    const els = $$('[data-parallax]'); if (reduced || !els.length) return;
    let ticking = false;
    const run = () => { const vh = innerHeight; els.forEach(el => { const r = el.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return; const sp = parseFloat(el.dataset.parallax) || .1; el.style.transform = `translate3d(0,${((r.top + r.height / 2) - vh / 2) * -sp}px,0)`; }); ticking = false; };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true }); run();
  }

  /* ---------- boot ---------- */
  function boot() {
    const ann = document.createElement('div'); ann.className = 'announce'; ann.id = 'announce'; ann.hidden = true;
    const head = document.createElement('header'); head.className = 'site-head'; head.innerHTML = headerHTML();
    document.body.prepend(head); document.body.prepend(ann);
    document.body.insertAdjacentHTML('beforeend', chromeHTML());
    const foot = document.createElement('footer'); foot.className = 'site-foot'; foot.innerHTML = footerHTML(null); document.body.appendChild(foot);
    settings().then(s => { if (s.announcement) { ann.textContent = s.announcement; ann.hidden = false; } foot.innerHTML = footerHTML(s); });

    const curSel = $('#curSel'); curSel.value = currency; curSel.onchange = () => setCurrency(curSel.value);
    const mega = $('.has-mega'); const mb = mega.querySelector('button');
    mb.onclick = () => { const o = mega.classList.toggle('open'); mb.setAttribute('aria-expanded', o); };
    mega.addEventListener('mouseleave', () => { mega.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); });
    $('#menuBtn').onclick = () => openLayer($('#navDrawer'));
    $('#searchBtn').onclick = () => { openLayer($('#searchOv')); setTimeout(() => $('#searchInput').focus(), 60); };
    $('#bagBtn').addEventListener('click', e => { if (location.pathname.replace(/\.html$/, '') === '/cart') return; e.preventDefault(); renderMiniCart(); openLayer($('#bagDrawer')); });
    $('#backdrop').onclick = () => $$('.drawer.on').forEach(closeLayer);
    document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) closeLayer(c.closest('.drawer,.search-ov,.modal')); if (e.target.classList && e.target.classList.contains('modal')) closeLayer(e.target); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.drawer.on,.search-ov.on,.modal.on').forEach(closeLayer); });
    const si = $('#searchInput');
    si.addEventListener('input', async () => {
      const q = si.value.trim().toLowerCase(); const out = $('#searchResults'); if (q.length < 2) { out.innerHTML = ''; return; }
      const l = await indexProducts().catch(() => []);
      out.innerHTML = l.filter(p => (p.name + ' ' + (p.subtitle || '') + ' ' + p.category.name).toLowerCase().includes(q)).slice(0, 6).map(p => `<a href="/product?p=${esc(p.slug)}"><span>${esc(p.name)}</span><span class="tiny">${esc(p.category.name)}</span></a>`).join('') || '<p class="muted">No matches yet.</p>';
    });
    const sh = head; const onScroll = () => sh.classList.toggle('scrolled', scrollY > 8); addEventListener('scroll', onScroll, { passive: true }); onScroll();

    indexProducts().then(l => {
      const b = l.find(p => p.category.slug === 'books'), h = l.find(p => p.category.slug === 'hair');
      if (b) $('#megaArtA').outerHTML = art(b); if (h) $('#megaArtB').outerHTML = art(h);
    }).catch(() => {});
    on('cart', () => { paintCounts(); if ($('#bagDrawer').classList.contains('on')) renderMiniCart(); });
    on('wish', paintCounts);
    on('currency', () => { if ($('#bagDrawer').classList.contains('on')) renderMiniCart(); });
    addEventListener('storage', e => { if (e.key === 'swo_cart') { emit('cart', cart.items()); } });
    paintCounts(); paintAccount();
    bindCards(document.body);
    auth.ready().then(() => { paintAccount(); });
    initReveal(); initParallax();
  }

  window.SWO = { CFG, sb, $, $$, esc, store, money, priceOf, get currency() { return currency; }, setCurrency, loadProducts, indexProducts, settings, availability, art, phLabel, priceHTML, cardHTML, skeletonCards, buyBlock, cart, wish, auth, toast, quickView, initReveal, on, emit, ICON, openLayer, closeLayer, reduced };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
