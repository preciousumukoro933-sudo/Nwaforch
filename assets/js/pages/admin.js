(function () {
  const { $, $$, esc, sb, money, auth, toast } = SWO;
  const P = $('#adPanel');
  const IC = {
    projects: '<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="2"/>',
    prices: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    live: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
    overview: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
    products: '<path d="M6 7h12l1 13H5zM9 7V5a3 3 0 0 1 6 0v2"/>',
    orders: '<path d="M4 4h16v16H4zM8 9h8M8 13h8M8 17h5"/>',
    bookings: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    messages: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    reviews: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    consult: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    delivery: '<path d="M3 7h11v10H3zM14 10h4l3 3v4h-7M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>',
    words: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/><path d="M9 8h7M9 12h5"/>',
    subscribers: '<path d="M4 4h16v16H4z"/><path d="m4 6 8 6 8-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
  };
  const TABS = [['overview', 'Overview'], ['live', 'Live chats'], ['orders', 'Orders'], ['projects', 'Project requests'], ['bookings', 'Consultations'], ['products', 'Products'], ['prices', 'Quick prices & stock'], ['messages', 'Messages'], ['words', 'Word for today'], ['consult', 'Consultation types'], ['reviews', 'Reviews'], ['delivery', 'Delivery rates'], ['subscribers', 'Newsletter'], ['settings', 'Site settings']];
  let badges = {}, liveTimer = null;
  const ORDER_ST = ['new', 'confirmed', 'pending_payment', 'payment_failed', 'paid', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];
  const LABEL = { new: 'New order', confirmed: 'Confirmed', in_discussion: 'In discussion', quoted: 'Quote sent', accepted: 'Accepted', in_progress: 'In progress', completed: 'Completed', declined: 'Declined', pending_payment: 'Awaiting payment', payment_failed: 'Payment failed', paid: 'Paid', processing: 'Processing', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', requested: 'Requested', confirmed: 'Confirmed', completed: 'Completed' };
  const pill = s => `<span class="pill ${esc(s)}">${esc(LABEL[s] || s)}</span>`;
  const PLABEL = s => s === 'new' ? 'New request' : (LABEL[s] || s);
  const ppill = s => `<span class="pill ${esc(s)}">${esc(PLABEL(s))}</span>`;
  const num = v => v === '' || v === null || v === undefined ? null : Number(v);
  const errOut = e => { toast(e.message || 'Something went wrong.', { type: 'error' }); };
  let cats = [];
  const invalidate = () => { try { ['swo_products', 'swo_products2', 'swo_products3'].forEach(k => { sessionStorage.removeItem(k); localStorage.removeItem(k); }); } catch {} };

  function nav(cur) {
    $('#adNav').innerHTML = `<div class="ad-brand"><img src="/assets/img/brand/mark.png?v=6" alt="" width="34" height="34"><div><b>Onyx Admin</b><small>Shop With Onyx</small></div></div>
      <div class="ad-alerts" id="adAlerts">${alertsHTML}</div>
      <button type="button" class="ad-toggle" aria-expanded="false"><span>${esc((TABS.find(x => x[0] === cur) || TABS[0])[1])}</span><small>${Object.values(badges).some(Boolean) ? '<i></i>' : ''}Menu</small><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="ad-links">${TABS.map(([k, l]) => `<button data-t="${k}" aria-current="${k === cur}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k] || ''}</svg><span>${l}</span>${badges[k] ? `<em>${badges[k]}</em>` : ''}</button>`).join('')}</div>
      <a class="ad-store" href="/" target="_blank" rel="noopener">View website ↗</a>`;
    alertsBox();
    $$('#adNav [data-t]').forEach(b => b.onclick = () => { $('#adNav').classList.remove('open'); if (location.hash.slice(1) === b.dataset.t) route(); else location.hash = b.dataset.t; });
    const tg = $('#adNav .ad-toggle'); tg.onclick = () => { const o = $('#adNav').classList.toggle('open'); tg.setAttribute('aria-expanded', String(o)); };
  }
  async function route() { clearInterval(liveTimer); const [t, id] = (location.hash.slice(1) || 'overview').split('/'); nav(t); scrollTo(0, 0); P.innerHTML = '<div class="skel" style="height:300px"></div>'; try { await (V[t] || V.overview)(id); } catch (e) { P.innerHTML = `<div class="empty"><h3>Couldn’t load this section</h3><p class="muted">${esc(e.message)}</p></div>`; } }

  const PAGE = { '/': 'Home', '/shop': 'Shop', '/books': 'Books', '/learn': 'Business School', '/services': 'Services', '/consultation': 'Book a consultation', '/about': 'About us', '/contact': 'Contact us', '/cart': 'Cart', '/checkout': 'Checkout', '/account': 'My account', '/login': 'Sign in', '/wishlist': 'Wishlist', '/track': 'Track order', '/terms': 'Terms', '/privacy': 'Privacy' };
  const pageName = p => { if (!p) return '—'; if (p.startsWith('/product')) { const s = new URLSearchParams(p.split('?')[1] || '').get('p'); return s ? s.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Product'; } return PAGE[p] || p; };
  const ago = t => { const s = Math.max(0, (Date.now() - new Date(t)) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  const n = v => Number(v || 0).toLocaleString('en-GB');
  const SVC = { website: 'Website', design: 'Graphic design', both: 'Website + design' };
  const PROJ_ST = ['new', 'in_discussion', 'quoted', 'accepted', 'in_progress', 'completed', 'declined'];
  const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
  function chart(days) {
    const W = 900, H = 230, pad = 24, max = Math.max(4, ...days.map(d => d.visitors)), bw = (W - pad * 2) / days.length;
    const bars = days.map((d, i) => { const h = (d.visitors / max) * (H - 50); const x = pad + i * bw + bw * .18, y = H - 26 - h;
      return `<g><rect x="${x}" y="${y}" width="${bw * .64}" height="${Math.max(h, 2)}" rx="5" fill="url(#gb)"><title>${new Date(d.day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}: ${d.visitors} visitors, ${d.views} page views, ${d.signups} new accounts</title></rect>
        ${d.signups ? `<circle cx="${x + bw * .32}" cy="${y - 10}" r="5" fill="#FFB627"><title>${d.signups} new accounts</title></circle>` : ''}
        ${i % 2 === days.length % 2 ? '' : `<text x="${x + bw * .32}" y="${H - 8}" text-anchor="middle">${new Date(d.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</text>`}</g>`; }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="ad-chart" role="img" aria-label="Visitors over the last ${days.length} days"><defs><linearGradient id="gb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8355E"/><stop offset="1" stop-color="#C8175D"/></linearGradient></defs>
      <line x1="${pad}" x2="${W - pad}" y1="${H - 26}" y2="${H - 26}" stroke="#F2E1E7"/>${bars}</svg>`;
  }
  async function loadBadges() {
    const { data } = await sb.rpc('admin_stats', { p_days: 7 });
    const { count } = await sb.from('live_chats').select('id', { count: 'exact', head: true }).eq('status', 'waiting');
    if (data) { badges = { live: count || 0, orders: data.orders_open, projects: data.projects_open, bookings: data.bookings_open, messages: data.messages_open }; }
    return data;
  }

  const V = {
    async overview() {
      const draw = async first => {
        const { data: s, error } = await sb.rpc('admin_stats', { p_days: 14 });
        if (error) throw error;
        badges = { ...badges, orders: s.orders_open, projects: s.projects_open, bookings: s.bookings_open, messages: s.messages_open };
        if (location.hash.slice(1) && location.hash.slice(1) !== 'overview') return;
        nav('overview');
        const guestsNow = s.active_now - s.active_members_now;
        const dev = s.devices || {}, devTot = Object.values(dev).reduce((a, b) => a + b, 0) || 1;
        const todo = [['orders', 'Open orders', s.orders_open, 'to process'], ['projects', 'Project requests', s.projects_open, 'to price'], ['bookings', 'Consultations', s.bookings_open, 'to confirm'], ['messages', 'Unread messages', s.messages_open, 'to reply']];
        P.innerHTML = `
        <div class="ad-top"><div><p class="eyebrow">${greet()} 👋</p><h1>Overview</h1></div><span class="ad-updated"><i></i>Live · updated ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span></div>

        <section class="ad-live">
          <div class="ad-live-main"><span class="pulse"></span><div><b>${n(s.active_now)}</b><p>${s.active_now === 1 ? 'person is' : 'people are'} on the website right now</p></div></div>
          <div class="ad-live-split"><div><b>${n(s.active_members_now)}</b><span>Signed-in members</span></div><div><b>${n(guestsNow)}</b><span>Guests (no account)</span></div></div>
          <ul class="ad-live-list">${s.active_list.length ? s.active_list.map(v => `<li><span class="av ${v.member ? 'm' : ''}">${v.member ? esc((v.name || '?')[0].toUpperCase()) : '👤'}</span><div><b>${v.member ? esc(v.name || 'Member') : 'Guest'}</b><small>Viewing ${esc(pageName(v.path))} · ${esc(v.device || '')}${v.city || v.country ? ` · ${esc([v.city, v.country].filter(Boolean).join(', '))}` : ''}</small></div><time>${ago(v.last_seen)}</time></li>`).join('') : '<li class="muted">No one is browsing right now. This updates automatically.</li>'}</ul>
        </section>

        <div class="ad-stats">
          <div class="ad-stat"><span>Visitors today</span><b>${n(s.today_visitors)}</b><small>Unique people · ${n(s.today_views)} page views</small></div>
          <div class="ad-stat"><span>Visitors this week</span><b>${n(s.week_visitors)}</b><small>Unique people, last 7 days</small></div>
          <div class="ad-stat c2"><span>Members</span><b>${n(s.members_total)}</b><small>People with an account · +${n(s.members_new_7d)} this week</small></div>
          <div class="ad-stat c3"><span>Guests</span><b>${n(s.guests_total)}</b><small>Visited without an account</small></div>
          <div class="ad-stat c4"><span>AI chats</span><b>${n(s.chats_7d)}</b><small>Questions this week</small></div>
        </div>

        <div class="ad-todo">${todo.map(([k, l, v, sub]) => `<a href="#${k}" class="${v ? 'hot' : ''}"><b>${n(v)}</b><span>${l}</span><small>${v ? sub : 'All done ✓'}</small></a>`).join('')}</div>

        <div class="ad-grid">
          <section class="ad-card"><header><h3>Latest orders</h3><a class="link" href="#orders">All orders</a></header>${s.recent_orders.length ? `<ul class="ad-people">${s.recent_orders.map(o => `<li><span class="av m">🛍</span><div><b>${esc(o.n)}</b><small>${esc(o.name || '')} · ${esc(LABEL[o.status] || o.status)}</small></div><time>${ago(o.at)}</time></li>`).join('')}</ul>` : '<p class="muted">No orders yet. New orders also arrive by email.</p>'}</section>
          <section class="ad-card"><header><h3>Latest project requests</h3><a class="link" href="#projects">All requests</a></header>${s.recent_projects.length ? `<ul class="ad-people">${s.recent_projects.map(p => `<li><span class="av m">🎨</span><div><b>${esc(p.name)}</b><small>${esc(p.ref)} · ${esc(SVC[p.service] || p.service)} · ${esc(PLABEL(p.status))}</small></div><time>${ago(p.at)}</time></li>`).join('')}</ul>` : '<p class="muted">No requests yet. They also arrive by email.</p>'}</section>
          <section class="ad-card wide"><header><h3>Visitors, last 14 days</h3><span class="legend"><i class="b"></i>Visitors <i class="y"></i>New accounts</span></header>${chart(s.daily)}</section>
          <section class="ad-card"><header><h3>Most viewed pages</h3><small>Last 7 days</small></header>${s.top_pages.length ? `<ol class="ad-rank">${s.top_pages.map(p => `<li><span>${esc(pageName(p.path))}</span><b>${n(p.views)}</b></li>`).join('')}</ol>` : '<p class="muted">No visits yet.</p>'}</section>
          <section class="ad-card"><header><h3>Visitors by country</h3><small>Last 30 days</small></header>${(s.countries || []).length ? (() => { const tot = s.countries.reduce((t, c) => t + c.n, 0) || 1; const nm = cc => { try { return cc === '??' ? 'Unknown' : new Intl.DisplayNames(['en'], { type: 'region' }).of(cc); } catch { return cc; } }; const fl = cc => cc.length === 2 && cc !== '??' ? String.fromCodePoint(...[...cc.toUpperCase()].map(ch => 127397 + ch.charCodeAt(0))) : '🌍'; return s.countries.map(c => `<div class="ad-bar"><span>${fl(c.cc)} ${esc(nm(c.cc))}</span><i><em style="width:${Math.round(c.n / tot * 100)}%"></em></i><b>${n(c.n)}</b></div>`).join(''); })() : '<p class="muted">No data yet.</p>'}</section>
          <section class="ad-card"><header><h3>Devices</h3><small>Last 30 days</small></header>${['mobile', 'desktop', 'tablet'].map(k => `<div class="ad-bar"><span>${k[0].toUpperCase() + k.slice(1)}</span><i><em style="width:${Math.round((dev[k] || 0) / devTot * 100)}%"></em></i><b>${Math.round((dev[k] || 0) / devTot * 100)}%</b></div>`).join('')}</section>
          <section class="ad-card"><header><h3>New members</h3><small>${n(s.members_new_today)} today</small></header>${s.recent_members.length ? `<ul class="ad-people">${s.recent_members.map(m => `<li><span class="av m">${esc((m.name || '?')[0].toUpperCase())}</span><div><b>${esc(m.name || 'Member')}</b><small>${esc(m.email || '')}</small></div><time>${ago(m.created_at)}</time></li>`).join('')}</ul>` : '<p class="muted">No accounts yet.</p>'}</section>
          <section class="ad-card"><header><h3>What people ask the AI</h3><small>Latest questions</small></header>${s.recent_questions.length ? `<ul class="ad-qs">${s.recent_questions.map(q => `<li><p>“${esc(q.q)}”</p><time>${ago(q.at)}</time></li>`).join('')}</ul>` : '<p class="muted">No questions yet. They’ll show here so you can see what customers want to know.</p>'}</section>
        </div>`;
      };
      await draw(true);
      liveTimer = setInterval(() => { if (document.visibilityState === 'visible') draw(false).catch(() => {}); }, 15000);
    },
    async products() {
      const { data, error } = await sb.from('products').select('id,slug,name,status,sale_type,price_ngn,price_gbp,stock,is_featured,is_bestseller,is_placeholder,category:categories(name)').order('created_at', { ascending: false });
      if (error) throw error;
      P.innerHTML = `<div class="sec-head" style="margin-bottom:20px"><h2>Products</h2><button class="btn sm" id="newP">+ New product</button></div>
        <div class="admin-card" style="overflow-x:auto"><table class="table"><thead><tr><th>Product</th><th>Category</th><th>₦ price</th><th>£ price</th><th>Stock</th><th>Status</th><th></th></tr></thead><tbody>
        ${data.map(p => `<tr><td><strong>${esc(p.name)}</strong>${p.is_placeholder ? ' <span class="pill requested">Sample</span>' : ''}${p.is_featured ? ' <span class="pill">Featured</span>' : ''}${p.is_bestseller ? ' <span class="pill">Bestseller</span>' : ''}</td><td>${esc(p.category ? p.category.name : '')}</td>
          <td>${p.sale_type === 'amazon' ? 'Amazon' : (p.price_ngn ?? '—')}</td><td>${p.sale_type === 'amazon' ? 'Amazon' : (p.price_gbp ?? '—')}</td><td>${p.sale_type === 'amazon' ? '—' : `<span style="color:${p.stock <= 3 ? 'var(--bad)' : 'inherit'}">${p.stock}</span>`}</td><td>${p.status === 'active' ? '<span class="pill paid">Live</span>' : '<span class="pill">Draft</span>'}</td>
          <td style="text-align:right"><a class="link" href="#product/${p.id}">Edit</a></td></tr>`).join('')}</tbody></table></div>`;
      $('#newP').onclick = () => { location.hash = 'product/new'; };
    },
    async product(id) {
      const isNew = id === 'new';
      let p = { variants: [], option_name: '', release_status: 'available', name: '', slug: '', subtitle: '', short_description: '', description: '', details: [], sale_type: 'direct', amazon_url: '', price_ngn: '', price_gbp: '', stock: 0, ask_colour: false, track_stock: true, is_featured: false, is_bestseller: false, is_placeholder: false, popularity: 0, status: 'draft', category_id: cats[0] && cats[0].id, images: [] };
      if (!isNew) { const { data, error } = await sb.from('products').select('*,images:product_images(id,url,alt,sort),variants:product_variants(id,label,price_ngn,price_gbp,stock,sort)').eq('id', id).single(); if (error) throw error; p = data; p.images.sort((a, b) => a.sort - b.sort); p.variants.sort((a, b) => a.sort - b.sort); }
      const f = (k, l, t = 'text', extra = '') => `<div class="field"><label for="f_${k}">${l}</label><input class="input" id="f_${k}" type="${t}" value="${esc(p[k] ?? '')}" ${extra}></div>`;
      P.innerHTML = `<a class="link" href="#products">← Products</a><h2 style="margin:18px 0 20px">${isNew ? 'New product' : esc(p.name)}</h2>
        <form id="pf" class="admin-card form-grid" novalidate>
          ${f('name', 'Name', 'text', 'required maxlength="160"')}${f('slug', 'URL name (e.g. silk-hair-oil)', 'text', 'maxlength="80" pattern="[a-z0-9-]+"')}
          <div class="field"><label for="f_category_id">Category</label><select class="select" id="f_category_id">${cats.map(c => `<option value="${c.id}" ${c.id === p.category_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="f_sale_type">How it’s sold</label><select class="select" id="f_sale_type"><option value="direct" ${p.sale_type === 'direct' ? 'selected' : ''}>Sold here (cart & checkout)</option><option value="amazon" ${p.sale_type === 'amazon' ? 'selected' : ''}>Sold on Amazon (link out)</option></select></div>
          <div class="field" data-amz><label for="f_release_status">Release</label><select class="select" id="f_release_status"><option value="available" ${p.release_status !== 'coming_soon' ? 'selected' : ''}>Available</option><option value="coming_soon" ${p.release_status === 'coming_soon' ? 'selected' : ''}>Coming soon</option></select></div>
          <div class="field" data-direct-f><label for="f_option_name">Option name (e.g. Size) — leave blank if none</label><input class="input" id="f_option_name" value="${esc(p.option_name || '')}" maxlength="40"></div>
          <div class="field full" data-amz><label for="f_amazon_url">Amazon product link</label><input class="input" id="f_amazon_url" type="url" value="${esc(p.amazon_url || '')}" placeholder="https://www.amazon.com/..."></div>
          <div data-direct style="display:contents">${f('price_ngn', 'Price in naira (₦)', 'number', 'min="0" step="1"')}${f('price_gbp', 'Price in pounds (£)', 'number', 'min="0" step="0.01"')}${f('stock', 'Stock quantity', 'number', 'min="0" step="1"')}</div>
          ${f('popularity', 'Popularity (higher shows first)', 'number', 'step="1"')}
          <div class="field full"><label for="f_subtitle">Subtitle</label><input class="input" id="f_subtitle" value="${esc(p.subtitle || '')}" maxlength="200"></div>
          <div class="field full"><label for="f_short_description">Short description (cards & quick view)</label><textarea class="textarea" id="f_short_description" style="min-height:80px" maxlength="400">${esc(p.short_description || '')}</textarea></div>
          <div class="field full"><label for="f_description">Full description</label><textarea class="textarea" id="f_description" style="min-height:180px">${esc(p.description || '')}</textarea></div>
          <div class="field full"><label for="f_details">Details (one per line, as Label: Value)</label><textarea class="textarea" id="f_details" style="min-height:100px">${esc((p.details || []).map(d => `${d.label}: ${d.value}`).join('\n'))}</textarea></div>
          <div class="full" style="display:flex;gap:24px;flex-wrap:wrap">
            <label class="check"><input type="checkbox" id="f_is_featured" ${p.is_featured ? 'checked' : ''}> Featured on homepage</label>
            <label class="check"><input type="checkbox" id="f_is_bestseller" ${p.is_bestseller ? 'checked' : ''}> Bestseller</label>
            <label class="check"><input type="checkbox" id="f_is_placeholder" ${p.is_placeholder ? 'checked' : ''}> Sample product (replace before launch)</label>
            <label class="check"><input type="checkbox" id="f_status" ${p.status === 'active' ? 'checked' : ''}> Live on the store</label>
          </div>
          <div class="full" data-direct-f style="display:flex;gap:24px;flex-wrap:wrap;padding:14px 16px;border:1px solid var(--line);border-radius:14px">
            <label class="check"><input type="checkbox" id="f_por" ${!isNew && p.price_ngn === null && p.price_gbp === null ? 'checked' : ''}> Price on request (no price shown)</label>
            <label class="check"><input type="checkbox" id="f_ask_colour" ${p.ask_colour ? 'checked' : ''}> Customer types the colour they want</label>
            <label class="check"><input type="checkbox" id="f_no_stock" ${p.track_stock === false ? 'checked' : ''}> Don’t track stock (always available)</label>
          </div>
          <div class="full" style="display:flex;gap:12px;flex-wrap:wrap"><button class="btn" type="submit">Save product</button>${isNew ? '' : '<button class="btn ghost" type="button" id="delP">Delete</button>'}${!isNew && p.status === 'active' ? `<a class="link" href="/product?p=${esc(p.slug)}" target="_blank" style="align-self:center">View on store ↗</a>` : ''}</div>
        </form>
        ${isNew ? '<p class="muted">Save the product first, then add photos.</p>' : `<div class="admin-card"><h3 style="margin-bottom:14px">Photos</h3><div class="img-strip" id="imgs">${p.images.map(i => `<figure><img src="${esc(i.url)}" alt=""><button type="button" data-delimg="${i.id}" aria-label="Remove photo">×</button></figure>`).join('') || '<p class="muted">No photos yet. Generated artwork is shown until you add some.</p>'}</div>
          <label class="btn sm ghost" style="margin-top:16px;cursor:pointer">Upload photos<input type="file" id="up" accept="image/*" multiple hidden></label><p class="tiny" style="margin-top:8px">Square or portrait photos look best. The first photo is the main image.</p></div>
        ${p.sale_type === 'direct' ? `<div class="admin-card"><h3>Options ${p.option_name ? '(' + esc(p.option_name) + ')' : ''}</h3><p class="tiny" style="margin:6px 0 14px">Add options such as sizes. When a product has options, each option has its own price and stock, and customers must choose one.</p>
          <table class="table"><thead><tr><th>Label</th><th>₦ price</th><th>£ price</th><th>Stock</th><th></th></tr></thead><tbody id="vrows">${p.variants.map(v => `<tr data-vid="${v.id}"><td><input class="input" data-k="label" value="${esc(v.label)}"></td><td><input class="input" data-k="price_ngn" type="number" min="0" value="${v.price_ngn ?? ''}"></td><td><input class="input" data-k="price_gbp" type="number" min="0" step="0.01" value="${v.price_gbp ?? ''}"></td><td><input class="input" data-k="stock" type="number" min="0" value="${v.stock}" style="width:90px"></td><td class="admin-row-actions"><button class="btn sm" data-vsave>Save</button><button class="btn sm ghost" data-vdel>Delete</button></td></tr>`).join('')}</tbody></table>
          <button class="btn sm ghost" id="vadd" style="margin-top:14px">+ Add option</button></div>` : ''}`}`;
      const toggle = () => { const amz = $('#f_sale_type').value === 'amazon'; $$('[data-amz]').forEach(x => x.hidden = !amz); $$('[data-direct] .field,[data-direct-f]').forEach(x => x.hidden = amz); };
      $('#f_sale_type').onchange = toggle; toggle();
      $('#f_name').oninput = () => { if (isNew && !$('#f_slug').dataset.touched) $('#f_slug').value = $('#f_name').value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
      $('#f_slug').oninput = e => { e.target.dataset.touched = 1; };
      $('#pf').onsubmit = async e => {
        e.preventDefault();
        const g = k => $('#f_' + k).value.trim();
        const row = { option_name: g('option_name') || null, release_status: g('release_status'), name: g('name'), slug: g('slug'), category_id: g('category_id'), sale_type: g('sale_type'), amazon_url: g('amazon_url') || null, subtitle: g('subtitle') || null, short_description: g('short_description') || null, description: g('description') || null,
          details: g('details').split('\n').map(l => l.split(':')).filter(x => x.length > 1 && x[0].trim()).map(([a, ...b]) => ({ label: a.trim(), value: b.join(':').trim() })),
          price_ngn: num(g('price_ngn')), price_gbp: num(g('price_gbp')), stock: Math.max(0, parseInt(g('stock') || '0', 10)), popularity: parseInt(g('popularity') || '0', 10),
          ask_colour: $('#f_ask_colour').checked, track_stock: !$('#f_no_stock').checked, is_featured: $('#f_is_featured').checked, is_bestseller: $('#f_is_bestseller').checked, is_placeholder: $('#f_is_placeholder').checked, status: $('#f_status').checked ? 'active' : 'draft' };
        if (!row.name || !/^[a-z0-9-]+$/.test(row.slug)) return toast('Add a name and a URL name using lowercase letters, numbers and dashes.', { type: 'error' });
        if ($('#f_por').checked) { row.price_ngn = null; row.price_gbp = null; }
        else if (row.sale_type === 'direct' && row.status === 'active' && row.price_ngn === null && row.price_gbp === null) return toast('Add at least one price, or tick “Price on request”, before making it live.', { type: 'error' });
        const q = isNew ? sb.from('products').insert(row).select('id').single() : sb.from('products').update(row).eq('id', id).select('id').single();
        const { data, error } = await q; if (error) return errOut(error);
        invalidate(); toast('Product saved.'); if (isNew) location.hash = 'product/' + data.id; else V.product(id);
      };
      const del = $('#delP'); if (del) del.onclick = async () => { if (!confirm('Delete this product? Past orders keep their details.')) return; const { error } = await sb.from('products').delete().eq('id', id); if (error) return errOut(error); invalidate(); toast('Product deleted.'); location.hash = 'products'; };
      const up = $('#up');
      if (up) up.onchange = async () => {
        const files = [...up.files]; let sort = p.images.length;
        for (const file of files) {
          if (file.size > 6 * 1024 * 1024) { toast(`${file.name} is over 6 MB.`, { type: 'error' }); continue; }
          const path = `${id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
          const { error } = await sb.storage.from('product-images').upload(path, file, { cacheControl: '31536000', upsert: false });
          if (error) { errOut(error); continue; }
          const url = sb.storage.from('product-images').getPublicUrl(path).data.publicUrl;
          await sb.from('product_images').insert({ product_id: id, url, alt: p.name, sort: sort++ });
        }
        invalidate(); toast('Photos uploaded.'); V.product(id);
      };
      $$('#vrows tr').forEach(tr => {
        const g = k => tr.querySelector(`[data-k=${k}]`).value.trim();
        tr.querySelector('[data-vsave]').onclick = async () => { if (!g('label')) return toast('Add a label.', { type: 'error' }); const { error } = await sb.from('product_variants').update({ label: g('label'), price_ngn: num(g('price_ngn')), price_gbp: num(g('price_gbp')), stock: Math.max(0, parseInt(g('stock') || '0', 10)) }).eq('id', tr.dataset.vid); if (error) return errOut(error); invalidate(); toast('Option saved.'); };
        tr.querySelector('[data-vdel]').onclick = async () => { if (!confirm('Delete this option?')) return; const { error } = await sb.from('product_variants').delete().eq('id', tr.dataset.vid); if (error) return errOut(error); invalidate(); V.product(id); };
      });
      const va = $('#vadd'); if (va) va.onclick = async () => { const { error } = await sb.from('product_variants').insert({ product_id: id, label: 'New option', price_ngn: p.price_ngn, price_gbp: p.price_gbp, stock: 0, sort: p.variants.length }); if (error) return errOut(error); invalidate(); V.product(id); };
      $$('[data-delimg]').forEach(b => b.onclick = async () => { const { error } = await sb.from('product_images').delete().eq('id', b.dataset.delimg); if (error) return errOut(error); invalidate(); V.product(id); });
    },
    async orders(filter) {
      let q = sb.from('orders').select('id,order_number,created_at,full_name,email,status,total,currency,is_preorder').order('created_at', { ascending: false }).limit(200);
      if (filter) q = q.eq('status', filter);
      const { data, error } = await q; if (error) throw error;
      P.innerHTML = `<div class="sec-head" style="margin-bottom:20px"><h2>Orders</h2><select class="select" id="of" style="width:auto"><option value="">All statuses</option>${ORDER_ST.map(s => `<option value="${s}" ${s === filter ? 'selected' : ''}>${LABEL[s]}</option>`).join('')}</select></div>
        <div class="admin-card" style="overflow-x:auto">${data.length ? `<table class="table"><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Status</th><th>Total</th><th></th></tr></thead><tbody>${data.map(o => `<tr><td><strong>${esc(o.order_number)}</strong>${o.is_preorder ? ' <span class="pre-tag">Pre-order</span>' : ''}</td><td>${new Date(o.created_at).toLocaleDateString()}</td><td>${esc(o.full_name)}<div class="tiny">${esc(o.email)}</div></td><td>${pill(o.status)}</td><td>${money(o.total, o.currency)}</td><td style="text-align:right"><a class="link" href="#order/${o.id}">Open</a></td></tr>`).join('')}</tbody></table>` : '<p class="muted">No orders yet.</p>'}</div>`;
      $('#of').onchange = e => { location.hash = 'orders' + (e.target.value ? '/' + e.target.value : ''); };
    },
    async order(id) {
      const { data: o, error } = await sb.from('orders').select('*,items:order_items(name,quantity,unit_price,variant_label),events:order_events(status,note,created_at)').eq('id', id).single(); if (error) throw error;
      const a = o.shipping_address || {};
      const cur = o.currency, sym = cur === 'GBP' ? '£' : '₦';
      const unpriced = o.items.some(i => i.unit_price === null);
      const wa = String(o.phone || '').replace(/\D/g, '');
      const NEXT = { new: 'confirmed', confirmed: 'shipped', pending_payment: 'paid', paid: 'processing', processing: 'shipped', shipped: 'out_for_delivery', out_for_delivery: 'delivered' };
      P.innerHTML = `<a class="link" href="#orders">← Orders</a><div class="sec-head" style="margin:18px 0 20px"><div><h2>${esc(o.order_number)}${o.is_preorder ? ' <span class="pre-tag">📚 Pre-order</span>' : ''}</h2><p class="muted">${new Date(o.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p></div>${pill(o.status)}</div>
        <div class="form-grid" style="align-items:start">
          <div class="admin-card"><h3>Customer</h3><div class="pr-list">
            <div class="pr-row"><span>Name</span><b>${esc(o.full_name || '')}</b></div><div class="pr-row"><span>Email</span><b>${esc(o.email || '')}</b></div><div class="pr-row"><span>Phone</span><b>${esc(o.phone || '')}</b></div>
            <div class="pr-row"><span>Deliver to</span><b>${esc([a.address, a.line1, a.line2, a.city, a.state, a.postcode, a.country].filter(Boolean).join(', '))}</b></div>${o.notes ? `<div class="pr-row"><span>Notes</span><b>${esc(o.notes)}</b></div>` : ''}</div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><a class="btn sm" href="mailto:${esc(o.email)}?subject=${encodeURIComponent('Your order ' + o.order_number)}">Email</a>${wa ? `<a class="btn sm ghost" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div></div>
          <div class="admin-card"><h3>Update order &amp; email customer</h3>
            <label class="tiny" for="os">New status</label><select class="select" id="os" style="margin:6px 0 12px">${ORDER_ST.map(x => `<option value="${x}" ${x === (NEXT[o.status] || o.status) ? 'selected' : ''}>${LABEL[x]}</option>`).join('')}</select>
            <div class="form-grid" style="gap:10px">
              <div class="field"><label class="tiny" for="oSub">Items total (${sym})</label><input class="input" id="oSub" type="number" min="0" step="any" value="${o.subtotal ?? ''}"></div>
              <div class="field"><label class="tiny" for="oShip">Delivery fee (${sym})</label><input class="input" id="oShip" type="number" min="0" step="any" value="${o.shipping_total || ''}" placeholder="0"></div>
            </div>
            <p class="tiny" style="margin:8px 0">Order total: <b id="oTot"></b>${unpriced ? ' · <span style="color:var(--berry)">Some items were “price on request”. Put the agreed items total above.</span>' : ''}</p>
            <label class="tiny" for="oMsg">Message to the customer (optional)</label><textarea class="textarea" id="oMsg" rows="3" style="margin-top:6px" placeholder="e.g. Your order will be delivered by Friday."></textarea>
            <label class="check-inline" style="margin:10px 0"><input type="checkbox" id="oPay"> Include payment instructions (from Site settings)</label>
            <label class="check-inline" style="margin:0 0 12px"><input type="checkbox" id="oMail" checked> Email the customer about this update</label>
            <div class="fu-box"><b>Automatic follow-ups</b><p class="tiny">${o.status !== 'new' ? 'Off: this order is no longer “New”.' : o.customer_replied_at ? 'Stopped: customer replied.' : o.followups_off ? 'Turned off for this order.' : o.followup_count >= 2 ? 'Both follow-ups have been sent.' : o.followup_count === 1 ? 'First follow-up sent. A last reminder goes out 3 days later if nothing changes.' : 'If this order stays “New”, a friendly follow-up email goes out after 2 days, and a last reminder after 5 days.'}</p>
              ${o.status === 'new' && !o.customer_replied_at ? `<label class="check-inline"><input type="checkbox" id="oReplied"> Customer replied (stop follow-ups)</label>` : ''}
              ${o.status === 'new' && !o.customer_replied_at && !o.followups_off ? `<label class="check-inline"><input type="checkbox" id="oFuOff"> Don’t send follow-ups for this order</label>` : ''}</div>
            <button class="btn sm" id="osSave">Save update</button></div>
        </div>
        <div class="form-grid" style="align-items:start">
          <div class="admin-card"><h3>Items</h3>${o.items.map(i => `<div class="row" style="padding:10px 0;border-bottom:1px solid var(--line)"><span>${esc(i.name)} × ${i.quantity}</span><span>${i.unit_price === null ? 'Price on request' : money(i.unit_price * i.quantity, cur)}</span></div>`).join('')}</div>
          <div class="admin-card"><h3>History</h3><ul style="list-style:none;margin-top:10px;display:grid;gap:8px;padding:0">${(o.events || []).sort((x, y) => new Date(x.created_at) - new Date(y.created_at)).map(e => `<li class="tiny"><b>${esc(LABEL[e.status] || e.status)}</b> · ${new Date(e.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}${e.note ? `<br>${esc(e.note)}` : ''}</li>`).join('') || '<li class="tiny muted">No history yet.</li>'}</ul></div>
        </div>`;
      const tot = () => { const t = (Number($('#oSub').value) || 0) + (Number($('#oShip').value) || 0); $('#oTot').textContent = money(t, cur); return t; };
      $('#oSub').oninput = tot; $('#oShip').oninput = tot; tot();
      const syncPay = () => { $('#oPay').checked = $('#os').value === 'confirmed'; }; $('#os').onchange = syncPay; syncPay();
      $('#osSave').onclick = async () => {
        const btn = $('#osSave'); btn.classList.add('is-busy');
        const status = $('#os').value, sub = $('#oSub').value === '' ? null : Number($('#oSub').value), ship = Number($('#oShip').value) || 0, msg = $('#oMsg').value.trim();
        const fu = {}; if ($('#oReplied') && $('#oReplied').checked) fu.customer_replied_at = new Date().toISOString(); if ($('#oFuOff') && $('#oFuOff').checked) fu.followups_off = true;
        const { error } = await sb.from('orders').update({ status, subtotal: sub, shipping_total: ship, total: (sub || 0) + ship, updated_at: new Date().toISOString(), ...fu }).eq('id', id);
        if (error) { btn.classList.remove('is-busy'); return errOut(error); }
        await sb.from('order_events').insert({ order_id: id, status, note: msg || null }).then(() => {}, () => {});
        let note = 'Order updated.';
        if ($('#oMail').checked) {
          const { data: { session } } = await sb.auth.getSession();
          const r = await fetch('/api/admin-mail?a=order', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ order_id: id, message: msg, include_payment: $('#oPay').checked }) }).catch(() => null);
          const j = r ? await r.json().catch(() => ({})) : {};
          note = r && r.ok && j.emailed ? 'Order updated and customer emailed.' : `Order updated, but the email wasn’t sent${j.error ? `: ${j.error}` : ' (check the email settings in Vercel)'}.`;
        }
        toast(note); badges = {}; await loadBadges().catch(() => {}); V.order(id);
      };
    },
    async prices() {
      const { data, error } = await sb.from('products').select('id,name,price_ngn,price_gbp,stock,status,option_name,category:categories(name,sort),variants:product_variants(id,label,price_ngn,price_gbp,stock,sort)').eq('sale_type', 'direct').order('name'); if (error) throw error;
      const list = data.filter(p => p.status === 'active').sort((a, b) => ((a.category || {}).sort || 0) - ((b.category || {}).sort || 0) || a.name.localeCompare(b.name));
      const v = x => x === null || x === undefined ? '' : x;
      const missing = p => p.price_ngn === null && p.price_gbp === null && !(p.variants || []).some(x => x.price_ngn !== null || x.price_gbp !== null);
      P.innerHTML = `<div class="sec-head" style="margin-bottom:12px"><div><h2>Quick prices &amp; stock</h2><p class="muted">Type prices and stock for many products at once, then press Save. Leave a colour’s price empty to use the main price.</p></div></div>
        <div class="qp-tools"><input class="input" id="qpQ" placeholder="Search products"><label class="check-inline"><input type="checkbox" id="qpMiss"> Only products without a price (${list.filter(missing).length})</label></div>
        <div class="admin-card qp-card"><table class="table qp"><thead><tr><th>Product</th><th>Price ₦</th><th>Price £</th><th>Stock</th></tr></thead><tbody>
        ${list.map(p => { const vs = (p.variants || []).sort((a, b) => a.sort - b.sort); return `
          <tr class="qp-p" data-pid="${p.id}" data-miss="${missing(p)}" data-name="${esc(p.name.toLowerCase())}"><td><b>${esc(p.name)}</b><div class="tiny">${esc((p.category || {}).name || '')}${vs.length ? ` · ${vs.length} ${esc((p.option_name || 'option').toLowerCase())}s` : ''}</div></td>
            <td><input class="input" type="number" min="0" step="any" data-t="p" data-id="${p.id}" data-k="price_ngn" value="${v(p.price_ngn)}" data-o="${v(p.price_ngn)}" placeholder="—"></td>
            <td><input class="input" type="number" min="0" step="any" data-t="p" data-id="${p.id}" data-k="price_gbp" value="${v(p.price_gbp)}" data-o="${v(p.price_gbp)}" placeholder="—"></td>
            <td>${vs.length ? `<span class="tiny" data-sum="${p.id}">${vs.reduce((t, x) => t + (x.stock || 0), 0)} total</span>` : `<input class="input" type="number" min="0" step="1" data-t="p" data-id="${p.id}" data-k="stock" value="${v(p.stock)}" data-o="${v(p.stock)}">`}</td></tr>
          ${vs.map(x => `<tr class="qp-v" data-parent="${p.id}"><td>↳ ${esc(x.label)}</td>
            <td><input class="input" type="number" min="0" step="any" data-t="v" data-pid="${p.id}" data-id="${x.id}" data-k="price_ngn" value="${v(x.price_ngn)}" data-o="${v(x.price_ngn)}" placeholder="same"></td>
            <td><input class="input" type="number" min="0" step="any" data-t="v" data-pid="${p.id}" data-id="${x.id}" data-k="price_gbp" value="${v(x.price_gbp)}" data-o="${v(x.price_gbp)}" placeholder="same"></td>
            <td><input class="input" type="number" min="0" step="1" data-t="v" data-pid="${p.id}" data-id="${x.id}" data-k="stock" value="${v(x.stock)}" data-o="${v(x.stock)}"></td></tr>`).join('')}`; }).join('')}
        </tbody></table></div>
        <div class="qp-bar" id="qpBar" hidden><span id="qpN"></span><button class="btn sm ghost" id="qpUndo">Undo</button><button class="btn sm" id="qpSave">Save changes</button></div>`;
      const inputs = $$('.qp input[data-t]');
      const changed = () => inputs.filter(i => i.value !== i.dataset.o);
      const upd = () => { const n = changed().length; $('#qpBar').hidden = !n; $('#qpN').textContent = `${n} change${n === 1 ? '' : 's'} not saved`; inputs.forEach(i => i.classList.toggle('dirty', i.value !== i.dataset.o)); };
      inputs.forEach(i => i.addEventListener('input', upd));
      const filter = () => { const q = $('#qpQ').value.trim().toLowerCase(), m = $('#qpMiss').checked;
        $$('.qp-p').forEach(r => { const show = (!q || r.dataset.name.includes(q)) && (!m || r.dataset.miss === 'true'); r.hidden = !show; $$(`.qp-v[data-parent="${r.dataset.pid}"]`).forEach(x => (x.hidden = !show)); }); };
      $('#qpQ').oninput = filter; $('#qpMiss').onchange = filter;
      $('#qpUndo').onclick = () => { inputs.forEach(i => (i.value = i.dataset.o)); upd(); };
      $('#qpSave').onclick = async () => {
        const btn = $('#qpSave'); btn.classList.add('is-busy');
        const num = (i, int) => i.value === '' ? (i.dataset.k === 'stock' ? 0 : null) : (int ? Math.max(0, Math.round(Number(i.value))) : Math.max(0, Number(i.value)));
        const P1 = {}, V1 = {}, touched = new Set();
        changed().forEach(i => { const bag = i.dataset.t === 'p' ? P1 : V1; (bag[i.dataset.id] = bag[i.dataset.id] || {})[i.dataset.k] = num(i, i.dataset.k === 'stock'); if (i.dataset.t === 'v') touched.add(i.dataset.pid); });
        const jobs = [...Object.entries(P1).map(([id, f]) => sb.from('products').update(f).eq('id', id)), ...Object.entries(V1).map(([id, f]) => sb.from('product_variants').update(f).eq('id', id))];
        const res = await Promise.all(jobs); const bad = res.find(r => r.error);
        for (const pid of touched) { const total = $$(`input[data-t="v"][data-pid="${pid}"][data-k="stock"]`).reduce((t, i) => t + (Number(i.value) || 0), 0); await sb.from('products').update({ stock: total }).eq('id', pid); }
        btn.classList.remove('is-busy');
        if (bad) return errOut(bad.error);
        invalidate && invalidate(); toast(`Saved ${jobs.length} product${jobs.length === 1 ? '' : 's'}/colour${jobs.length === 1 ? '' : 's'}.`); V.prices();
      };
    },
    async projects(filter) {
      let q = sb.from('project_requests').select('id,reference,created_at,name,email,service,budget,deadline,status,quote_amount,quote_currency').order('created_at', { ascending: false }).limit(200);
      if (filter) q = q.eq('status', filter);
      const { data, error } = await q; if (error) throw error;
      P.innerHTML = `<div class="sec-head" style="margin-bottom:20px"><h2>Project requests</h2><select class="select" id="pf" style="width:auto"><option value="">All statuses</option>${PROJ_ST.map(x => `<option value="${x}" ${x === filter ? 'selected' : ''}>${PLABEL(x)}</option>`).join('')}</select></div>
        <div class="admin-card" style="overflow-x:auto">${data.length ? `<table class="table"><thead><tr><th>Request</th><th>Date</th><th>Client</th><th>Service</th><th>Budget</th><th>Status</th><th></th></tr></thead><tbody>${data.map(p => `<tr><td><strong>${esc(p.reference)}</strong></td><td>${new Date(p.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</td><td>${esc(p.name)}<br><span class="tiny">${esc(p.email)}</span></td><td>${esc(SVC[p.service])}</td><td>${esc(p.budget || '—')}</td><td>${ppill(p.status)}</td><td><a class="link" href="#project/${p.id}">Open</a></td></tr>`).join('')}</tbody></table>` : '<p class="muted">No project requests yet. When someone fills the Start a project form, it shows here and arrives by email.</p>'}</div>`;
      $('#pf').onchange = e => { location.hash = 'projects' + (e.target.value ? '/' + e.target.value : ''); };
    },
    async project(id) {
      const { data: p, error } = await sb.from('project_requests').select('*').eq('id', id).single(); if (error) throw error;
      const A = p.answers || {};
      const QL = { site_type: 'Type of website', current_site: 'Current website', current_url: 'Current website link', pages: 'Pages', features: 'Features', domain: 'Domain name', branding: 'Logo & brand colours', content: 'Content ready', examples: 'Websites they like', design_items: 'Designs needed', design_count: 'How many', design_use: 'Print or online', design_style: 'Style', heard: 'Found us through' };
      const row = (k, v) => v ? `<div class="pr-row"><span>${esc(k)}</span><b>${Array.isArray(v) ? v.map(esc).join(', ') : esc(v).replace(/\n/g, '<br>')}</b></div>` : '';
      const wa = String(p.phone || '').replace(/\D/g, '');
      P.innerHTML = `<a class="link" href="#projects">← Project requests</a><div class="sec-head" style="margin:18px 0 20px"><div><h2>${esc(p.name)}${p.business ? ` · ${esc(p.business)}` : ''}</h2><p class="muted">${esc(p.reference)} · ${esc(SVC[p.service])} · ${new Date(p.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p></div>${ppill(p.status)}</div>
        <div class="form-grid" style="align-items:start">
          <div class="admin-card"><h3>Client</h3><div class="pr-list">${row('Email', p.email)}${row('Phone / WhatsApp', p.phone)}${row('Country', p.country)}${row('Budget', p.budget)}${row('Needed by', p.deadline)}</div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px"><a class="btn sm" href="mailto:${esc(p.email)}?subject=${encodeURIComponent('Your project request ' + p.reference)}">Reply by email</a>${wa ? `<a class="btn sm ghost" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div></div>
          <div class="admin-card"><h3>Status &amp; quote</h3>
            <label class="tiny" for="ps">Status</label><select class="select" id="ps" style="margin:6px 0 12px">${PROJ_ST.map(x => `<option value="${x}" ${x === p.status ? 'selected' : ''}>${PLABEL(x)}</option>`).join('')}</select>
            <label class="tiny" for="pq">Agreed price</label><div style="display:flex;gap:8px;margin:6px 0 12px"><select class="select" id="pc" style="width:110px">${['NGN', 'GBP', 'EUR'].map(c => `<option ${c === (p.quote_currency || (p.country && /united kingdom|uk|england|scotland|wales/i.test(p.country) ? 'GBP' : 'NGN')) ? 'selected' : ''}>${c}</option>`).join('')}</select><input class="input" id="pq" type="number" min="0" step="any" value="${p.quote_amount ?? ''}" placeholder="e.g. 250000"></div>
            <label class="tiny" for="pt">Timeline (shown to the client)</label><input class="input" id="pt" style="margin:6px 0 12px" value="${esc(p.quote_timeline || '')}" placeholder="e.g. 2 weeks after you accept">
            <label class="tiny" for="pd">What’s included (shown to the client)</label><textarea class="textarea" id="pd" rows="4" style="margin:6px 0 12px" placeholder="e.g. 5-page business website, contact form, WhatsApp button, 1 round of changes">${esc(p.quote_details || '')}</textarea>
            ${p.quote_sent_at ? `<div class="notice" style="margin-bottom:12px">Quote sent ${new Date(p.quote_sent_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}${p.quote_accepted_at ? ` · <b>Accepted ${new Date(p.quote_accepted_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</b>` : ' · waiting for the client'}${p.quote_token ? ` · <a class="link" href="/quote?t=${esc(p.quote_token)}" target="_blank" rel="noopener">View quote page</a>` : ''}</div>` : ''}
            <label class="tiny" for="pn">Private notes (only admins see these)</label><textarea class="textarea" id="pn" rows="4" style="margin-top:6px">${esc(p.admin_notes || '')}</textarea>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn sm ghost" id="pSave">Save</button><button class="btn sm" id="pSend">${p.quote_sent_at ? 'Send updated quote' : 'Send quote to client'}</button></div></div>
        </div>
        <div class="admin-card"><h3>Their answers</h3><div class="pr-list">${Object.keys(QL).map(k => row(QL[k], A[k])).join('') || '<p class="muted">No extra answers.</p>'}</div>
          <h3 style="margin-top:20px">About the project</h3><p style="margin-top:8px;white-space:pre-wrap">${esc(p.description || '')}</p></div>`;
      $('#pSave').onclick = async () => {
        const amt = $('#pq').value === '' ? null : Number($('#pq').value);
        const { error } = await sb.from('project_requests').update({ status: $('#ps').value, quote_amount: amt, quote_currency: amt === null ? null : $('#pc').value, quote_timeline: $('#pt').value.trim() || null, quote_details: $('#pd').value.trim() || null, admin_notes: $('#pn').value.trim() || null, updated_at: new Date().toISOString() }).eq('id', id);
        if (error) return errOut(error); toast('Saved.'); badges = {}; await loadBadges().catch(() => {}); V.project(id);
      };
      $('#pSend').onclick = async () => {
        const amt = $('#pq').value === '' ? null : Number($('#pq').value);
        if (amt === null || !(amt > 0)) return toast('Please enter the agreed price first.', { type: 'error' });
        const btn = $('#pSend'); btn.classList.add('is-busy');
        const token = p.quote_token || (crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 8));
        const { error } = await sb.from('project_requests').update({ quote_amount: amt, quote_currency: $('#pc').value, quote_timeline: $('#pt').value.trim() || null, quote_details: $('#pd').value.trim() || null, admin_notes: $('#pn').value.trim() || null, quote_token: token, quote_sent_at: new Date().toISOString(), quote_accepted_at: null, status: 'quoted', updated_at: new Date().toISOString() }).eq('id', id);
        if (error) { btn.classList.remove('is-busy'); return errOut(error); }
        const { data: { session } } = await sb.auth.getSession();
        const r = await fetch('/api/admin-mail?a=quote', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ project_id: id }) }).catch(() => null);
        const j = r ? await r.json().catch(() => ({})) : {};
        btn.classList.remove('is-busy');
        toast(r && r.ok && j.emailed ? 'Quote sent to the client.' : `Quote saved, but the email wasn’t sent${j.error ? `: ${j.error}` : ' (check the email settings in Vercel)'}. You can share the quote link instead.`);
        badges = {}; await loadBadges().catch(() => {}); V.project(id);
      };
    },
    async bookings() {
      const { data, error } = await sb.from('bookings').select('id,reference,name,email,phone,notes,slot_start,status,service:consultation_services(name)').order('slot_start', { ascending: true }); if (error) throw error;
      P.innerHTML = `<h2 style="margin-bottom:20px">Bookings</h2><div class="admin-card" style="overflow-x:auto">${data.length ? `<table class="table"><thead><tr><th>When</th><th>Client</th><th>Service</th><th>Notes</th><th>Status</th></tr></thead><tbody>${data.map(b => `<tr><td><strong>${new Date(b.slot_start).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</strong><div class="tiny">${esc(b.reference)}</div></td><td>${esc(b.name)}<div class="tiny">${esc(b.email)} ${esc(b.phone || '')}</div></td><td>${esc(b.service ? b.service.name : '')}</td><td class="tiny" style="max-width:260px">${esc(b.notes || '')}</td><td><select class="select" data-bk="${b.id}" style="width:auto">${['requested', 'confirmed', 'completed', 'cancelled'].map(s => `<option value="${s}" ${s === b.status ? 'selected' : ''}>${LABEL[s]}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table>` : '<p class="muted">No bookings yet.</p>'}</div>`;
      $$('[data-bk]').forEach(s => s.onchange = async () => { const { error } = await sb.from('bookings').update({ status: s.value }).eq('id', s.dataset.bk); error ? errOut(error) : toast('Booking updated.'); });
    },
    async reviews() {
      const { data, error } = await sb.from('reviews').select('id,name,rating,body,approved,created_at,product:products(name)').order('approved').order('created_at', { ascending: false }); if (error) throw error;
      P.innerHTML = `<h2 style="margin-bottom:20px">Reviews</h2>${data.length ? data.map(r => `<div class="admin-card"><div class="row"><div><strong>${esc(r.name)}</strong> on ${esc(r.product ? r.product.name : '')} <span class="stars">${'★'.repeat(r.rating)}</span></div>${r.approved ? '<span class="pill paid">Approved</span>' : '<span class="pill requested">Waiting</span>'}</div><p style="margin:12px 0">${esc(r.body)}</p><div class="admin-row-actions">${r.approved ? `<button class="btn sm ghost" data-hide="${r.id}">Hide</button>` : `<button class="btn sm" data-ok="${r.id}">Approve</button>`}<button class="btn sm ghost" data-del="${r.id}">Delete</button></div></div>`).join('') : '<div class="admin-card"><p class="muted">No reviews yet.</p></div>'}`;
      $$('[data-ok]').forEach(b => b.onclick = async () => { await sb.from('reviews').update({ approved: true }).eq('id', b.dataset.ok); V.reviews(); });
      $$('[data-hide]').forEach(b => b.onclick = async () => { await sb.from('reviews').update({ approved: false }).eq('id', b.dataset.hide); V.reviews(); });
      $$('[data-del]').forEach(b => b.onclick = async () => { if (confirm('Delete this review?')) { await sb.from('reviews').delete().eq('id', b.dataset.del); V.reviews(); } });
    },
    async delivery() {
      const { data, error } = await sb.from('shipping_methods').select('*').order('currency').order('sort'); if (error) throw error;
      P.innerHTML = `<div class="sec-head" style="margin-bottom:20px"><h2>Delivery rates</h2><button class="btn sm" id="addS">+ Add rate</button></div><div class="admin-card" style="overflow-x:auto"><table class="table"><thead><tr><th>Name</th><th>Description</th><th>Currency</th><th>Price</th><th>On</th><th></th></tr></thead><tbody>${data.map(s => `<tr data-s="${s.id}"><td><input class="input" data-k="name" value="${esc(s.name)}"></td><td><input class="input" data-k="description" value="${esc(s.description || '')}"></td><td>${s.currency}</td><td><input class="input" data-k="price" type="number" step="0.01" min="0" value="${s.price}" style="width:110px"></td><td><input type="checkbox" data-k="active" ${s.active ? 'checked' : ''}></td><td><button class="btn sm" data-save>Save</button></td></tr>`).join('')}</tbody></table></div>`;
      $$('[data-s]').forEach(tr => tr.querySelector('[data-save]').onclick = async () => { const g = k => tr.querySelector(`[data-k=${k}]`); const { error } = await sb.from('shipping_methods').update({ name: g('name').value.trim(), description: g('description').value.trim(), price: Number(g('price').value || 0), active: g('active').checked }).eq('id', tr.dataset.s); error ? errOut(error) : toast('Delivery rate saved.'); });
      $('#addS').onclick = async () => { const cur = prompt('Currency for the new rate: NGN or GBP', 'NGN'); if (!['NGN', 'GBP'].includes((cur || '').toUpperCase())) return; await sb.from('shipping_methods').insert({ name: 'New delivery option', currency: cur.toUpperCase(), price: 0, active: false, sort: 9 }); V.delivery(); };
    },
    async consult() {
      const [{ data: sv }, { data: av }] = await Promise.all([sb.from('consultation_services').select('*').order('sort'), sb.from('availability').select('*').order('weekday').order('start_time')]);
      const D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      P.innerHTML = `<div class="sec-head" style="margin-bottom:20px"><h2>Consultation</h2><button class="btn sm" id="addSv">+ Add service</button></div>
        ${sv.map(s => `<form class="admin-card form-grid" data-sv="${s.id}"><div class="field"><label>Name</label><input class="input" data-k="name" value="${esc(s.name)}"></div><div class="field"><label>Division</label><select class="select" data-k="division"><option value="school" ${s.division === 'school' ? 'selected' : ''}>Business School (Learn)</option><option value="services" ${s.division === 'services' ? 'selected' : ''}>Services</option></select></div><div class="field"><label>Length (minutes)</label><input class="input" data-k="duration_minutes" type="number" min="15" step="15" value="${s.duration_minutes}"></div><div class="field full"><label>Description</label><textarea class="textarea" data-k="description" style="min-height:80px">${esc(s.description || '')}</textarea></div><div class="field"><label>Price ₦ (blank = price on request)</label><input class="input" data-k="price_ngn" type="number" min="0" value="${s.price_ngn ?? ''}"></div><div class="field"><label>Price £ (blank = price on request)</label><input class="input" data-k="price_gbp" type="number" min="0" step="0.01" value="${s.price_gbp ?? ''}"></div><div class="full" style="display:flex;gap:20px;flex-wrap:wrap;align-items:center"><label class="check"><input type="checkbox" data-k="active" ${s.active ? 'checked' : ''}> Bookable</label><label class="check"><input type="checkbox" data-k="is_placeholder" ${s.is_placeholder ? 'checked' : ''}> Details still to confirm</label><button class="btn sm" type="submit">Save service</button></div></form>`).join('')}
        <div class="admin-card"><h3>Weekly availability</h3><p class="tiny" style="margin:6px 0 14px">Times are in UK time (Europe/London). Customers see them in their own time zone.</p>
          <table class="table"><tbody>${av.map(a => `<tr><td>${D[a.weekday]}</td><td>${a.start_time.slice(0, 5)} – ${a.end_time.slice(0, 5)}</td><td style="text-align:right"><button class="link" data-delav="${a.id}">Remove</button></td></tr>`).join('')}</tbody></table>
          <form id="avf" style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;align-items:end"><select class="select" id="avd" style="width:auto">${D.map((d, i) => `<option value="${i}">${d}</option>`).join('')}</select><input class="input" id="avs" type="time" value="10:00" style="width:auto"><input class="input" id="ave" type="time" value="16:00" style="width:auto"><button class="btn sm" type="submit">Add hours</button></form></div>`;
      $$('[data-sv]').forEach(f => f.onsubmit = async e => { e.preventDefault(); const g = k => f.querySelector(`[data-k=${k}]`); const { error } = await sb.from('consultation_services').update({ name: g('name').value.trim(), description: g('description').value.trim(), duration_minutes: parseInt(g('duration_minutes').value, 10) || 60, price_ngn: num(g('price_ngn').value), price_gbp: num(g('price_gbp').value), division: g('division').value, active: g('active').checked, is_placeholder: g('is_placeholder').checked }).eq('id', f.dataset.sv); error ? errOut(error) : toast('Service saved.'); });
      $('#addSv').onclick = async () => { await sb.from('consultation_services').insert({ name: 'New service', duration_minutes: 60, division: 'services', active: false, sort: 9 }); V.consult(); };
      $$('[data-delav]').forEach(b => b.onclick = async () => { await sb.from('availability').delete().eq('id', b.dataset.delav); V.consult(); });
      $('#avf').onsubmit = async e => { e.preventDefault(); if ($('#avs').value >= $('#ave').value) return toast('End time must be after start time.', { type: 'error' }); const { error } = await sb.from('availability').insert({ weekday: +$('#avd').value, start_time: $('#avs').value, end_time: $('#ave').value }); error ? errOut(error) : V.consult(); };
    },
    async settings() {
      const { data } = await sb.from('settings').select('key,value'); const s = Object.fromEntries((data || []).map(r => [r.key, r.value])); const c = s.contact || {};
      const { data: pv } = await sb.from('private_settings').select('key,value'); const ps = Object.fromEntries((pv || []).map(r => [r.key, r.value]));
      P.innerHTML = `<h2 style="margin-bottom:20px">Site settings</h2><form id="sf" class="admin-card form-grid">
        <div class="field full"><label for="s_ann">Announcement bar (leave blank to hide)</label><input class="input" id="s_ann" value="${esc(s.announcement || '')}" maxlength="160"></div>
        <div class="field"><label for="s_email">Contact email</label><input class="input" id="s_email" type="email" value="${esc(c.email || '')}"></div>
        <div class="field"><label for="s_wa">WhatsApp number (with country code)</label><input class="input" id="s_wa" value="${esc(c.whatsapp || '')}" placeholder="+234…"></div>
        <div class="field"><label for="s_ig">Instagram link</label><input class="input" id="s_ig" type="url" value="${esc(c.instagram || '')}"></div>
        <div class="field"><label for="s_fb">Facebook link</label><input class="input" id="s_fb" type="url" value="${esc(c.facebook || '')}"></div>
        <div class="field"><label for="s_tt">TikTok link</label><input class="input" id="s_tt" type="url" value="${esc(c.tiktok || '')}"></div>
        <div class="field full"><label for="s_pay">Payment instructions (added to order confirmation emails)</label><textarea class="textarea" id="s_pay" rows="4" placeholder="e.g. Bank: … · Account name: … · Account number: … · Please send proof of payment to …">${esc(typeof ps.payment_instructions === 'string' ? ps.payment_instructions : '')}</textarea><small class="muted">Customers only see this inside their own order emails.</small></div>
        <div class="field full"><label for="s_fu1">Follow-up email after 2 days (if the order is still “New”)</label><textarea class="textarea" id="s_fu1" rows="3">${esc((s.followup_messages || {}).first || '')}</textarea></div>
        <div class="field full"><label for="s_fu2">Last reminder after 5 days</label><textarea class="textarea" id="s_fu2" rows="3">${esc((s.followup_messages || {}).last || '')}</textarea><small class="muted">Write {order} where the order number should go, and {name} for the customer’s first name. Emails start with “Hi [name],”.</small></div>
        <div class="full"><button class="btn" type="submit">Save settings</button></div></form>
        <div class="admin-card"><h3>Categories</h3>${cats.map(k => `<form class="form-grid" data-cat="${k.id}" style="margin-top:14px"><div class="field"><label>Name</label><input class="input" data-k="name" value="${esc(k.name)}"></div><div class="field"><label>Short description</label><input class="input" data-k="blurb" value="${esc(k.blurb || '')}"></div><div><button class="btn sm ghost" type="submit">Save</button></div></form>`).join('')}</div>`;
      $('#sf').onsubmit = async e => { e.preventDefault();
        const rows = [{ key: 'announcement', value: $('#s_ann').value.trim() }, { key: 'contact', value: { email: $('#s_email').value.trim(), whatsapp: $('#s_wa').value.trim(), instagram: $('#s_ig').value.trim(), facebook: $('#s_fb').value.trim(), tiktok: $('#s_tt').value.trim() } }];
        if ($('#s_fu1').value.trim() && $('#s_fu2').value.trim()) rows.push({ key: 'followup_messages', value: { first: $('#s_fu1').value.trim(), last: $('#s_fu2').value.trim() } });
        const { error } = await sb.from('settings').upsert(rows); if (error) return errOut(error);
        const { error: e2 } = await sb.from('private_settings').upsert({ key: 'payment_instructions', value: $('#s_pay').value.trim(), updated_at: new Date().toISOString() }); e2 ? errOut(e2) : toast('Settings saved.'); };
      $$('[data-cat]').forEach(f => f.onsubmit = async e => { e.preventDefault(); const { error } = await sb.from('categories').update({ name: f.querySelector('[data-k=name]').value.trim(), blurb: f.querySelector('[data-k=blurb]').value.trim() }).eq('id', f.dataset.cat); if (error) return errOut(error); invalidate(); toast('Category saved.'); });
    },
    async messages() {
      const { data, error } = await sb.from('contact_messages').select('*').order('handled').order('created_at', { ascending: false }); if (error) throw error;
      P.innerHTML = `<h2 style="margin-bottom:20px">Messages</h2>${data.length ? data.map(m => `<div class="admin-card"><div class="row"><div><strong>${esc(m.name)}</strong> · <a href="mailto:${esc(m.email)}" style="text-decoration:underline">${esc(m.email)}</a><div class="tiny">${esc(m.topic || '')} · ${new Date(m.created_at).toLocaleString()}</div></div>${m.handled ? '<span class="pill paid">Done</span>' : '<span class="pill requested">New</span>'}</div><p style="margin:12px 0;white-space:pre-line">${esc(m.message)}</p><div class="admin-row-actions"><a class="btn sm" href="mailto:${esc(m.email)}?subject=${encodeURIComponent('Re: your message to Shop With Onyx')}">Reply by email</a><button class="btn sm ghost" data-done="${m.id}" data-v="${!m.handled}">${m.handled ? 'Mark as new' : 'Mark as done'}</button></div></div>`).join('') : '<div class="admin-card"><p class="muted">No messages yet.</p></div>'}`;
      $$('[data-done]').forEach(b => b.onclick = async () => { await sb.from('contact_messages').update({ handled: b.dataset.v === 'true' }).eq('id', b.dataset.done); V.messages(); });
    },
    async words(startArg) {
      const iso = d => d.toLocaleDateString('en-CA');
      const start = /^\d{4}-\d{2}-\d{2}$/.test(startArg || '') ? new Date(startArg + 'T12:00:00') : new Date();
      const days = [...Array(7)].map((_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return iso(d); });
      const today = iso(new Date());
      const [{ data: week, error }, { data: past }] = await Promise.all([
        sb.from('daily_words').select('*').gte('publish_on', days[0]).lte('publish_on', days[6]),
        sb.from('daily_words').select('publish_on,title').lt('publish_on', days[0]).order('publish_on', { ascending: false }).limit(10)]);
      if (error) throw error;
      const by = Object.fromEntries((week || []).map(w => [w.publish_on, w]));
      const day = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long' });
      const date = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      const shift = k => { const d = new Date(days[0] + 'T12:00:00'); d.setDate(d.getDate() + k); return iso(d); };
      const done = () => days.filter(d => by[d]).length;
      const row = d => { const w = by[d] || {};
        return `<div class="wd${by[d] ? ' saved' : ''}" data-d="${d}">
          <button type="button" class="wd-head" aria-expanded="false"><span class="wd-date"><b>${esc(day(d))}</b><small>${esc(date(d))}</small></span>
            <span class="wd-sum">${d === today ? '<em>Today</em>' : ''}<span class="wd-prev">${by[d] ? esc(w.title) : '<i>No word yet. Tap to write.</i>'}</span></span>
            <span class="wd-st">${by[d] ? '✓ Saved' : 'Empty'}</span></button>
          <div class="wd-body" hidden>
            <label class="lbl">Title<input class="input" name="t" maxlength="120" placeholder="e.g. You are enough" value="${esc(w.title || '')}"></label>
            <label class="lbl">Message<textarea class="textarea" name="b" maxlength="4000" rows="5" placeholder="Write a short word of encouragement…">${esc(w.body || '')}</textarea></label>
            <label class="lbl">Bible verse or source <span class="muted">(optional)</span><input class="input" name="r" maxlength="120" placeholder="e.g. Matthew 11:28" value="${esc(w.reference || '')}"></label>
            <div class="wd-acts"><button type="button" class="btn sm" data-save>Save ${esc(day(d))}</button>${by[d] ? '<button type="button" class="btn sm ghost" data-del>Remove</button>' : ''}</div>
          </div></div>`; };
      P.innerHTML = `<div class="sec-head" style="margin-bottom:8px"><h2>Word for today</h2><a class="btn sm ghost" href="/word" target="_blank" rel="noopener">View on website ↗</a></div>
        <ol class="wd-steps"><li>Tap a day</li><li>Write a title and message</li><li>Tap <b>Save</b>. The next empty day opens for you.</li></ol>
        <p class="muted" style="margin:0 0 16px">The website changes the word by itself every day. If a day is empty, the last word stays up.</p>
        <div class="wk-nav"><a class="btn sm ghost" href="#words/${shift(-7)}" aria-label="Previous week">←</a><div><b>${esc(date(days[0]))} – ${esc(date(days[6]))}</b><small id="wkDone">${done()} of 7 days ready</small></div><a class="btn sm ghost" href="#words/${shift(7)}" aria-label="Next week">→</a></div>
        <div class="wd-list">${days.map(row).join('')}</div>
        ${past && past.length ? `<h3 style="margin:34px 0 12px">Earlier words</h3><div class="wk-past">${past.map(x => `<a href="/word?d=${x.publish_on}" target="_blank" rel="noopener"><small>${esc(day(x.publish_on))}, ${esc(date(x.publish_on))}</small><b>${esc(x.title)}</b></a>`).join('')}</div>` : ''}`;
      const open = el => { $$('.wd').forEach(x => { const o = x === el; x.classList.toggle('open', o); x.querySelector('.wd-body').hidden = !o; x.querySelector('.wd-head').setAttribute('aria-expanded', String(o)); }); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); const t = el.querySelector('[name=t]'); if (!t.value) setTimeout(() => t.focus(), 250); } };
      $$('.wd').forEach(el => {
        const d = el.dataset.d;
        el.querySelector('.wd-head').onclick = () => open(el.classList.contains('open') ? null : el);
        el.querySelector('[data-save]').onclick = async e => {
          const t = el.querySelector('[name=t]').value.trim(), b = el.querySelector('[name=b]').value.trim(), r = el.querySelector('[name=r]').value.trim();
          if (t.length < 2) { toast('Please add a title.', { type: 'error' }); el.querySelector('[name=t]').focus(); return; }
          if (b.length < 5) { toast('Please write the message.', { type: 'error' }); el.querySelector('[name=b]').focus(); return; }
          const btn = e.currentTarget; btn.classList.add('is-busy'); btn.disabled = true;
          const { error } = await sb.from('daily_words').upsert({ publish_on: d, title: t, body: b, reference: r || null, updated_at: new Date().toISOString() }, { onConflict: 'publish_on' });
          btn.classList.remove('is-busy'); btn.disabled = false;
          if (error) return errOut(error);
          by[d] = { publish_on: d, title: t, body: b, reference: r };
          el.classList.add('saved'); el.querySelector('.wd-prev').textContent = t; el.querySelector('.wd-st').textContent = '✓ Saved'; $('#wkDone').textContent = `${done()} of 7 days ready`;
          if (!el.querySelector('[data-del]')) { el.querySelector('.wd-acts').insertAdjacentHTML('beforeend', '<button type="button" class="btn sm ghost" data-del>Remove</button>'); bindDel(el); }
          const next = $$('.wd').find(x => !by[x.dataset.d]);
          toast(next ? `Saved! Now ${day(next.dataset.d)}.` : 'Saved! The whole week is ready 🎉'); open(next || null);
        };
        bindDel(el);
      });
      function bindDel(el) { const b = el.querySelector('[data-del]'); if (!b) return; b.onclick = async () => {
        const d = el.dataset.d; const { error } = await sb.from('daily_words').delete().eq('publish_on', d); if (error) return errOut(error);
        delete by[d]; toast('Removed.'); route(); }; }
      open($$('.wd').find(x => x.dataset.d === today && !by[today]) || $$('.wd').find(x => !by[x.dataset.d]) || null);
    },
    async subscribers() {
      const { data, error } = await sb.from('newsletter_subscribers').select('email,created_at').order('created_at', { ascending: false }); if (error) throw error;
      P.innerHTML = `<div class="sec-head" style="margin-bottom:20px"><h2>Newsletter</h2>${data.length ? '<button class="btn sm ghost" id="csv">Download CSV</button>' : ''}</div><div class="admin-card">${data.length ? `<table class="table"><tbody>${data.map(s => `<tr><td>${esc(s.email)}</td><td class="tiny">${new Date(s.created_at).toLocaleDateString()}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No subscribers yet.</p>'}</div>`;
      const b = $('#csv'); if (b) b.onclick = () => { const blob = new Blob(['email,subscribed\n' + data.map(s => `${s.email},${s.created_at}`).join('\n')], { type: 'text/csv' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'subscribers.csv'; a.click(); };
    }
  };

  /* ---------- Live chats with customers ---------- */
  const LST = { waiting: 'Waiting', active: 'Live now', missed: 'Missed', closed: 'Ended' };
  const lpill = s => `<span class="pill lc-${esc(s)}">${esc(LST[s] || s)}</span>`;
  V.live = async function (id) {
    if (id) return liveChat(id);
    const draw = async () => {
      const { data, error } = await sb.from('live_chats').select('id,name,contact,status,accepted_name,created_at').order('created_at', { ascending: false }).limit(60);
      if (error) throw error;
      if (location.hash.replace('#', '') !== 'live') return;
      const rank = { waiting: 0, active: 1, missed: 2, closed: 3 };
      data.sort((a, b) => rank[a.status] - rank[b.status] || new Date(b.created_at) - new Date(a.created_at));
      P.innerHTML = `<div class="sec-head" style="margin-bottom:18px"><div><h2>Live chats</h2><p class="muted">When a customer asks to talk to a person, it shows here. You count as <b>online</b> while this dashboard is open.</p></div></div>
        <div class="admin-card">${data.length ? `<ul class="lc-list">${data.map(c => `<li><a href="#live/${c.id}"><span class="av m">${esc((c.name || '?')[0].toUpperCase())}</span><div><b>${esc(c.name)}</b><small>${esc(c.contact)}${c.accepted_name ? ' · with ' + esc(c.accepted_name) : ''}</small></div><span class="lc-side">${lpill(c.status)}<time>${ago(c.created_at)}</time></span></a></li>`).join('')}</ul>` : '<p class="muted">No chat requests yet. Turn on alerts so your phone tells you when someone asks for a person.</p>'}</div>`;
    };
    await draw(); liveTimer = setInterval(() => draw().catch(() => {}), 5000);
  };
  async function liveChat(id) {
    let last = 0;
    const { data: chat, error } = await sb.from('live_chats').select('*').eq('id', id).single(); if (error) throw error;
    const s0 = await auth.ready(); const me = s0 && s0.user && s0.user.id;
    const first = esc(String(chat.name).split(' ')[0]);
    P.innerHTML = `<a class="link" href="#live">← Live chats</a>
      <div class="sec-head" style="margin:14px 0"><div><h2>${esc(chat.name)}</h2><p class="muted">${esc(chat.contact)} · started ${ago(chat.created_at)}${chat.page ? ' · on ' + esc(pageName(chat.page)) : ''}</p></div><span id="lcSt">${lpill(chat.status)}</span></div>
      ${(chat.transcript || []).length ? `<details class="admin-card lc-tr"><summary>What ${first} asked the assistant first</summary>${chat.transcript.map(m => `<p class="tiny"><b>${m.role === 'user' ? first : 'Assistant'}:</b> ${esc(m.content)}</p>`).join('')}</details>` : ''}
      <div class="admin-card lc-box"><div class="lc-log" id="lcLog"></div><div id="lcAct"></div></div>`;
    const log = $('#lcLog'), act = $('#lcAct');
    const reach = () => { const v = String(chat.contact); if (/@/.test(v)) return `<a class="btn sm ghost" href="mailto:${esc(v)}">Email ${first}</a>`; let d = v.replace(/\D/g, ''); if (d.startsWith('0') && d.length === 11) d = '234' + d.slice(1); return `<a class="btn sm ghost" href="tel:+${esc(d)}">Call</a><a class="btn sm ghost" href="https://wa.me/${esc(d)}" target="_blank" rel="noopener">WhatsApp</a>`; };
    function actions() {
      const st = chat.status;
      if (st === 'waiting' || st === 'missed') act.innerHTML = `<div class="lc-acts">${st === 'missed' ? `<p class="tiny muted">${first} asked while no one was online and may have left. You can still contact them directly.</p>` : ''}<button class="btn" id="lcAcc">${st === 'missed' ? 'Join anyway' : 'Accept chat'}</button>${reach()}</div>`;
      else if (st === 'active') act.innerHTML = chat.accepted_by === me ? `<form class="lc-form" id="lcF"><input id="lcIn" placeholder="Type your reply…" maxlength="2000" autocomplete="off"><button class="btn sm">Send</button></form><div class="lc-acts"><button class="btn sm ghost" id="lcEnd">End chat</button>${reach()}</div>` : `<div class="lc-acts"><p class="tiny muted">${esc(chat.accepted_name || 'Another admin')} is handling this chat.</p></div>`;
      else act.innerHTML = `<div class="lc-acts"><p class="tiny muted">This chat has ended.</p>${reach()}</div>`;
      const acc = $('#lcAcc'); if (acc) acc.onclick = async () => { acc.disabled = true; const { data, error } = await sb.rpc('live_accept', { p_id: id }); if (error) { acc.disabled = false; return errOut(error); } if (!data.ok) toast(`${data.agent || 'Another admin'} already took this chat.`); await tick(); };
      const f = $('#lcF'); if (f) { f.onsubmit = async e => { e.preventDefault(); const i = $('#lcIn'), v = i.value.trim(); if (!v) return; i.value = ''; const { error } = await sb.rpc('live_reply', { p_id: id, p_body: v }); if (error) errOut(error); await tick(); i.focus(); }; if (matchMedia('(pointer:fine)').matches) $('#lcIn').focus(); }
      const end = $('#lcEnd'); if (end) end.onclick = async () => { if (!confirm('End this chat?')) return; await sb.rpc('live_close', { p_id: id }); await tick(); };
    }
    const bubble = m => m.sender === 'system' ? `<div class="msg sys">${esc(m.body)}</div>` : `<div class="msg ${m.sender === 'admin' ? 'me' : 'bot'}">${esc(m.body)}<time>${new Date(m.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time></div>`;
    async function tick() {
      const [{ data: ms }, { data: cc }] = await Promise.all([
        sb.from('live_messages').select('id,sender,body,created_at').eq('chat_id', id).gt('id', last).order('id'),
        sb.from('live_chats').select('status,accepted_by,accepted_name').eq('id', id).single()]);
      if (location.hash.replace('#', '') !== 'live/' + id) return;
      if (ms && ms.length) { const near = log.scrollHeight - log.scrollTop - log.clientHeight < 120; log.insertAdjacentHTML('beforeend', ms.map(bubble).join('')); last = ms[ms.length - 1].id; if (near) log.scrollTop = log.scrollHeight; }
      if (cc && (cc.status !== chat.status || cc.accepted_by !== chat.accepted_by)) { Object.assign(chat, cc); $('#lcSt').innerHTML = lpill(chat.status); actions(); }
    }
    actions(); await tick(); log.scrollTop = log.scrollHeight; liveTimer = setInterval(() => tick().catch(() => {}), 2500);
  }

  /* ---------- Phone alerts (web push) + online status ---------- */
  const VAPID = 'BK2zq3jyaE5VksKJz0E0TK2HZmGdY0e25Qcw5fzjkEt38-hEePcDHdbaST0nIvgMgLwh_Dar0wJB55liZE86KqI';
  let alertsHTML = '';
  const b64 = x => { const p = '='.repeat((4 - x.length % 4) % 4); const r = atob((x + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  async function alertState() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return isIOS && !standalone ? 'ios' : 'none';
    if (Notification.permission === 'denied') return 'denied';
    const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
    if (sub && Notification.permission === 'granted') { const j = sub.toJSON(); sb.rpc('push_save', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent.slice(0, 200) }).then(() => {}, () => {}); return 'on'; }
    return 'off';
  }
  const ALERT_T = {
    on: '<b>🔔 Alerts are on</b><small>This device pops up for every new order, request, message and chat.</small><div><button type="button" class="btn sm ghost" data-a="test">Send test</button><button type="button" class="btn sm ghost" data-a="off">Turn off</button></div>',
    off: '<b>🔕 Alerts are off</b><small>Get a pop-up on this device for every new order and chat, even when the phone is locked.</small><div><button type="button" class="btn sm" data-a="on">Turn on alerts</button></div>',
    ios: '<b>🔔 Alerts on iPhone</b><small>Tap <b>Share</b> → <b>Add to Home Screen</b>. Open Onyx from your home screen, sign in to Admin and turn on alerts here.</small>',
    denied: '<b>🔕 Alerts are blocked</b><small>Allow notifications for this site in your browser or phone settings, then reload this page.</small>',
    none: '<b>Alerts not available</b><small>This browser can’t show alerts. Use Chrome on Android, or the home-screen app on iPhone.</small>'
  };
  let alertsChecked = false;
  async function alertsBox() {
    const el = $('#adAlerts'); if (!el) return;
    if (!alertsChecked) { alertsChecked = true; alertsHTML = ALERT_T[await alertState().catch(() => 'none')] || ALERT_T.none; }
    el.innerHTML = alertsHTML; el.classList.toggle('need', alertsHTML !== ALERT_T.on);
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => { b.disabled = true; try {
      const reg = await navigator.serviceWorker.ready;
      if (b.dataset.a === 'on') {
        if (await Notification.requestPermission() !== 'granted') { alertsChecked = false; return alertsBox(); }
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) }); const j = sub.toJSON();
        const { error } = await sb.rpc('push_save', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_ua: navigator.userAgent.slice(0, 200) }); if (error) throw error;
        toast('Alerts are on for this device 🔔 Tap “Send test” to try it.');
      } else if (b.dataset.a === 'off') {
        const sub = await reg.pushManager.getSubscription(); if (sub) { await sb.rpc('push_remove', { p_endpoint: sub.endpoint }); await sub.unsubscribe(); }
        toast('Alerts turned off on this device.');
      } else {
        const { error } = await sb.rpc('push_test'); if (error) throw error;
        await fetch('/api/notify?a=push', { method: 'POST' }); toast('Test sent! It should pop up in a few seconds.');
      }
    } catch (e) { errOut(e); } alertsChecked = false; alertsBox(); });
  }
  const heartbeat = () => { if (document.visibilityState === 'visible') sb.rpc('admin_heartbeat').then(() => {}, () => {}); };
  // A new chat request while the dashboard is open: update the badge and show a toast
  let seenWaiting = null;
  async function watchChats() {
    const { data } = await sb.from('live_chats').select('id,name').eq('status', 'waiting');
    if (!data) return; const ids = data.map(c => c.id);
    if (seenWaiting) { const nw = data.filter(c => !seenWaiting.includes(c.id)); if (nw.length && !location.hash.startsWith('#live')) toast(`💬 ${nw[0].name} wants to talk to you. Open Live chats.`); }
    seenWaiting = ids;
    if ((badges.live || 0) !== ids.length) { badges.live = ids.length; const t = (location.hash.slice(1) || 'overview').split('/')[0]; const open = $('#adNav').classList.contains('open'); nav(t); if (open) $('#adNav').classList.add('open'); }
  }

  auth.ready().then(async s => {
    if (!s) { location.replace('/login?next=/admin'); return; }
    const { data: prof } = await sb.from('profiles').select('is_admin').eq('id', s.user.id).maybeSingle();
    if (!prof || !prof.is_admin) { P.innerHTML = '<div class="empty"><h3>No access</h3><p class="muted">This area is for store administrators only.</p><a class="btn sm" href="/">Back to the store</a></div>'; return; }
    const { data: c } = await sb.from('categories').select('*').order('sort'); cats = c || [];
    $('#adNav').hidden = false; document.body.classList.add('is-admin'); await loadBadges().catch(() => {}); addEventListener('hashchange', route); route();
    heartbeat(); setInterval(heartbeat, 30000); document.addEventListener('visibilitychange', heartbeat);
    watchChats().catch(() => {}); setInterval(() => watchChats().catch(() => {}), 10000);
  });
})();
