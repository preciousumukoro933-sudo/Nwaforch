(function () {
  if (!SWO.CFG.onlinePayments) { requestCheckout(); return; }

  /* ---------- order request (no card payment yet): saved + emailed ---------- */
  async function requestCheckout() {
    const { $, esc, sb, money, priceOf, art, cart, auth, indexProducts } = SWO;
    const root = $('#coRoot');
    const h1 = document.querySelector('.page-top h1'); if (h1) h1.textContent = 'Place your order';
    const crumb = document.querySelector('.page-top .crumbs a'); if (crumb) crumb.textContent = 'Cart';
    const preSlug = new URLSearchParams(location.search).get('preorder');
    const session = await auth.ready();
    if (!session) { location.replace('/login?next=' + encodeURIComponent('/checkout' + (preSlug ? '?preorder=' + preSlug : '')) + '&reason=checkout'); return; }
    const products = await indexProducts();
    // Pre-order of a coming-soon book: only that book, the cart is left alone
    const preP = preSlug ? products.find(p => p.slug === preSlug && p.sale_type === 'amazon' && p.release_status === 'coming_soon') : null;
    if (preSlug && !preP) { root.innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>Pre-orders for this book are closed</h3><p class="muted">It may already be available. Take a look at our books.</p><a class="btn" href="/books">See books</a></div>'; return; }
    if (preP) { if (h1) h1.textContent = 'Pre-order: ' + preP.name; if (crumb) { crumb.textContent = 'Books'; crumb.href = '/books'; } }
    const lines = preP ? [{ id: preP.id, vid: null, qty: 1, p: preP, v: null }]
      : cart.items().map(i => { const p = products.find(p => p.id === i.id); return { ...i, p, v: p && i.vid ? p.variants.find(x => x.id === i.vid) : null }; }).filter(l => l.p && l.p.sale_type === 'direct');
    if (!lines.length) { root.innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>Your cart is empty</h3><p class="muted">Add something you love, then come back here.</p><a class="btn" href="/shop">Shop now</a></div>'; return; }
    const { data: prof } = await sb.from('profiles').select('full_name,phone').eq('id', session.user.id).maybeSingle();
    const { data: addrs } = await sb.from('addresses').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(1);
    const a0 = (addrs && addrs[0]) || {};
    const meta = session.user.user_metadata || {};
    let sub = 0, unpriced = 0;
    const rows = lines.map(({ p, v, vid, qty, size, colour }) => {
      const pr = priceOf(p, SWO.currency, vid); if (pr === null) unpriced++; else sub += pr * qty;
      return `<div class="co-line"><div class="thumb">${art(p)}</div><div><b>${esc(p.name)}</b>${v ? `<small>${esc((p.option_name || 'Option') + ': ' + v.label)}</small>` : ''}${size ? `<small>${esc('Size: ' + size)}</small>` : ''}${colour ? `<small>${esc('Colour: ' + colour)}</small>` : ''}${preP ? '<small>Pre-order · coming soon</small>' : `<small>Qty ${qty}</small>`}</div><span>${preP ? 'Price by email' : pr === null ? 'Price on request' : money(pr * qty)}</span></div>`;
    }).join('');
    root.innerHTML = `
      <form id="reqForm" class="co-form" novalidate>
        <h2 class="co-h">Delivery details</h2>
        <div class="form-grid">
          <div class="field"><label for="rName">Full name</label><input class="input" id="rName" autocomplete="name" value="${esc((prof && prof.full_name) || meta.full_name || '')}" required></div>
          <div class="field"><label for="rCountry">Country</label><select class="input" id="rCountry" autocomplete="country-name">${SWO.COUNTRIES.map(c => `<option value="${c[1]}">${esc(c[0])}</option>`).join('')}</select></div>
          <div class="field"><label for="rPhone">Phone / WhatsApp</label><div class="tel-wrap"><span class="tel-code" id="rDial">+234</span><input class="input" id="rPhone" type="tel" autocomplete="tel-national" value="${esc((prof && prof.phone) || a0.phone || '')}" placeholder="Phone number" required></div></div>
          <div class="field full"><label for="rAddr">Delivery address</label><input class="input" id="rAddr" autocomplete="street-address" value="${esc([a0.line1, a0.line2].filter(Boolean).join(', '))}" placeholder="House number, street, area" required></div>
          <div class="field"><label for="rCity">City / State</label><input class="input" id="rCity" autocomplete="address-level2" value="${esc(a0.city || '')}"></div>
          <div class="field"><label for="rPost">Postal code <span class="muted" id="rPostOpt">(optional)</span></label><input class="input" id="rPost" autocomplete="postal-code" maxlength="20" value="${esc(a0.postcode || '')}" placeholder="e.g. SW1A 1AA"></div>
          ${preP ? '<div class="field"><label for="rCopies">Number of copies</label><select class="input" id="rCopies">' + [1, 2, 3, 4, 5, 10].map(n => `<option>${n}</option>`).join('') + '</select></div>' : ''}
          <div class="field full"><label for="rNotes">Notes (optional)</label><textarea class="textarea" id="rNotes" maxlength="1000" placeholder="${preP ? 'Anything we should know, e.g. it’s a gift' : 'Colour, length, delivery time or anything else we should know'}"></textarea></div>
        </div>
        ${preP ? `<div class="notice pre-notice"><b>📚 You’re pre-ordering ${esc(preP.name)}.</b> You won’t pay anything today. You’ll be among the first to receive the book when it launches, and we’ll email you about the price, delivery and payment.</div>` : ''}
        <div class="notice" id="rNotice">We’ll email you to confirm ${unpriced ? 'the prices, ' : ''}delivery cost and how to pay. You won’t be charged now.</div>
        <p class="form-msg" id="rMsg" role="alert"></p>
        <button class="btn block" type="submit" id="rBtn">${preP ? 'Place pre-order' : 'Place order'}</button>
        <p class="tiny" style="text-align:center">Signed in as ${esc(session.user.email)} · By placing an order you agree to our <a class="link" href="/terms">Terms</a>.</p>
      </form>
      <aside class="summary" aria-label="Order summary"><h3>Your order</h3>${rows}
        <div class="row total"><span>Subtotal${unpriced && sub ? ' (priced items)' : ''}</span><span>${sub ? money(sub) : 'Confirmed by email'}</span></div>
        <div class="row local-row" id="rLocal" hidden><span></span><b></b></div>
        <div class="row" id="rShip"><span>Delivery</span><span>Confirmed after you order</span></div>
        <p class="tiny" id="rRate" hidden></p>
        ${preP ? `<a class="link" href="/product?p=${esc(preP.slug)}" style="justify-self:center">Back to the book</a>` : '<a class="link" href="/cart" style="justify-self:center">Edit cart</a>'}</aside>`;
    // Country → local currency estimate + DHL note for orders outside Nigeria
    const sel = $('#rCountry'); let local = null;
    const pre = SWO.countryBy(a0.country); if (pre) sel.value = pre[1]; else { sel.value = SWO.currency === 'GBP' ? 'GB' : 'NG'; SWO.geo().then(g => { if (g && !a0.country && SWO.COUNTRIES.some(c => c[1] === g)) { sel.value = g; update(); } }); }
    const baseCur = SWO.currency === 'GBP' ? 'GBP' : 'NGN';
    // phone code and postal code follow the chosen country
    const DIAL = { NG: '234', GB: '44', US: '1', GH: '233', CA: '1', IE: '353', DE: '49', FR: '33', NL: '31', IT: '39', ES: '34', BE: '32', UG: '256', KE: '254', ZA: '27', RW: '250', TZ: '255', CM: '237', BJ: '229', TG: '228', CI: '225', SN: '221', GM: '220', SL: '232', LR: '231', EG: '20', AE: '971', SA: '966', QA: '974', IN: '91', CN: '86', AU: '61', NZ: '64', SE: '46', NO: '47', DK: '45', CH: '41' };
    const POST_REQ = new Set(['GB', 'US', 'CA', 'IE', 'DE', 'FR', 'NL', 'IT', 'ES', 'BE', 'AU', 'NZ', 'SE', 'NO', 'DK', 'CH', 'IN', 'CN', 'ZA']);
    const POST_EG = { GB: 'e.g. SW1A 1AA', US: 'e.g. 10001', CA: 'e.g. M5V 2T6', IE: 'e.g. D02 X285', NG: 'e.g. 100001', GH: 'e.g. GA-123-4567' };
    const dialOf = code => DIAL[code] ? '+' + DIAL[code] : '';
    const phoneIn = $('#rPhone'), dialEl = $('#rDial');
    { const v = phoneIn.value.trim(), d = dialOf(sel.value) || '+234'; if (v.startsWith(d)) phoneIn.value = v.slice(d.length).trim(); }
    function updateContactBits() {
      const code = sel.value, d = dialOf(code);
      dialEl.textContent = d || '+'; dialEl.hidden = !d;
      const need = POST_REQ.has(code); $('#rPost').required = need; $('#rPostOpt').hidden = need;
      $('#rPost').placeholder = POST_EG[code] || 'Postal code';
    }
    async function update() {
      updateContactBits();
      const c = SWO.COUNTRIES.find(x => x[1] === sel.value) || SWO.COUNTRIES[0], abroad = c[1] !== 'NG', cur = c[2];
      $('#rNotice').innerHTML = abroad
        ? `<b>Delivering to ${esc(c[0])}:</b> your items ship from Nigeria by <b>DHL</b>. The DHL fee depends on your address, so we’ll email you the full total (items + DHL) and how to pay before you’re charged anything.`
        : `We’ll email you to confirm ${unpriced ? 'the prices, ' : ''}delivery cost and how to pay. You won’t be charged now.`;
      $('#rNotice').hidden = !!preP && !abroad;
      $('#rShip').innerHTML = abroad ? '<span>DHL delivery</span><span>Agreed by email</span>' : '<span>Delivery</span><span>Confirmed after you order</span>';
      const box = $('#rLocal'), note = $('#rRate'); local = null;
      if (!sub || cur === baseCur) { box.hidden = true; note.hidden = true; return; }
      const r = await SWO.rates(); const perNgn = r && r[cur], gbp = r && r.GBP;
      const rate = baseCur === 'NGN' ? perNgn : (perNgn && gbp ? perNgn / gbp : 0);
      if (!(rate > 0)) { box.hidden = true; note.hidden = true; return; }
      local = { currency: cur, amount: Math.round(sub * rate * 100) / 100 };
      box.querySelector('span').textContent = `In ${cur}`; box.querySelector('b').textContent = '≈ ' + SWO.fmtCur(local.amount, cur);
      note.textContent = `Approximate, at today’s exchange rate. Your final total in ${cur} is confirmed by email.`; box.hidden = false; note.hidden = false;
    }
    sel.onchange = update; update();
    $('#reqForm').onsubmit = async e => {
      e.preventDefault(); const m = $('#rMsg'), btn = $('#rBtn');
      const rawPhone = $('#rPhone').value.trim(), dial = dialOf($('#rCountry').value);
      const fullPhone = !rawPhone || rawPhone.startsWith('+') || !dial ? rawPhone : dial + ' ' + rawPhone.replace(/^0+/, '');
      const contact = { name: $('#rName').value.trim(), phone: fullPhone, address: $('#rAddr').value.trim(), city: $('#rCity').value.trim(), postcode: $('#rPost').value.trim().toUpperCase(), country: (SWO.COUNTRIES.find(x => x[1] === $('#rCountry').value) || ['Nigeria'])[0], notes: $('#rNotes').value.trim() };
      if (contact.name.length < 2) { m.className = 'form-msg err'; m.textContent = 'Please enter your full name.'; return; }
      if (rawPhone.replace(/\D/g, '').length < 6) { m.className = 'form-msg err'; m.textContent = 'Please enter a valid phone number.'; return; }
      if (contact.address.length < 5) { m.className = 'form-msg err'; m.textContent = 'Please enter your delivery address.'; return; }
      if ($('#rPost').required && contact.postcode.length < 3) { m.className = 'form-msg err'; m.textContent = 'Please enter your postal code.'; $('#rPost').focus(); return; }
      btn.classList.add('is-busy'); btn.disabled = true; m.textContent = '';
      try {
        const { data: { session: s } } = await sb.auth.getSession();
        const r = await fetch('/api/place-order', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.access_token}` }, body: JSON.stringify({ items: preP ? [{ id: preP.id, qty: +$('#rCopies').value || 1 }] : cart.items(), contact, currency: SWO.currency, local: preP ? null : local }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'We couldn’t place your order. Please try again.');
        if (!preP) cart.clear(); location.replace('/order?n=' + encodeURIComponent(j.order_number) + '&c=' + ($('#rCountry').value === 'NG' ? 'NGN' : 'INT') + (preP ? '&pre=' + encodeURIComponent(preP.name) : ''));
      } catch (err) { m.className = 'form-msg err'; m.textContent = err.message; btn.classList.remove('is-busy'); btn.disabled = false; }
    };
  }
  const { $, $$, esc, sb, money, priceOf, art, cart, auth, indexProducts, on, toast } = SWO;
  let products = [], shipping = [], addresses = [], user = null, profile = null;
  const st = { ship: null, addr: 'new' };
  const qs = new URLSearchParams(location.search);

  function lines() { return cart.items().map(i => { const p = products.find(p => p.id === i.id); return { ...i, p, v: p && i.vid ? p.variants.find(x => x.id === i.vid) : null }; }).filter(l => l.p && (!l.vid || l.v)); }
  function totals() {
    let sub = 0, bad = []; lines().forEach(({ p, v, vid, qty }) => { const pr = priceOf(p, SWO.currency, vid); if (pr === null || qty > SWO.stockOf(p, vid)) bad.push(p.name + (v ? ` (${v.label})` : '')); else sub += pr * qty; });
    const s = shipping.find(x => x.id === st.ship); const ship = s ? Number(s.price) : 0; return { sub, ship, total: sub + ship, bad };
  }
  function field(id, label, opt = {}) { return `<div class="field${opt.full ? ' full' : ''}"><label for="${id}">${label}${opt.optional ? ' (optional)' : ''}</label><input class="input" id="${id}" ${opt.type ? `type="${opt.type}"` : ''} ${opt.ac ? `autocomplete="${opt.ac}"` : ''} value="${esc(opt.value || '')}" maxlength="${opt.max || 160}"></div>`; }

  function render() {
    const root = $('#coRoot'); const ls = lines();
    if (!ls.length) { root.innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>Your cart is empty</h3><p class="muted">Add something to your cart before checking out.</p><a class="btn" href="/shop">Shop the collection</a></div>'; return; }
    const cur = SWO.currency, opts = shipping.filter(s => s.currency === cur);
    if (!opts.find(s => s.id === st.ship)) st.ship = opts[0] ? opts[0].id : null;
    const def = addresses.find(a => a.is_default) || addresses[0];
    if (st.addr === 'new' && def && !st.touched) st.addr = def.id;
    root.innerHTML = `<form id="coForm" class="co-steps" novalidate>
      ${qs.get('cancelled') ? '<div class="notice">Payment was cancelled. Your cart is still here whenever you’re ready.</div>' : ''}
      <div class="notice">Signed in as <strong>${esc(user.email)}</strong>. Your order will appear in <a href="/account#orders" style="text-decoration:underline">My account</a> with live tracking.</div>
      <div class="co-step"><h2><span>01</span>Contact</h2><div class="form-grid">
        ${field('cName', 'Full name', { ac: 'name', value: (profile && profile.full_name) || (user.user_metadata && user.user_metadata.full_name) || '', max: 120 })}
        ${field('cEmail', 'Email', { type: 'email', ac: 'email', value: user ? user.email : '', max: 200 })}
        ${field('cPhone', 'Phone', { type: 'tel', ac: 'tel', value: (profile && profile.phone) || '', max: 40, full: true })}
      </div></div>
      <div class="co-step"><h2><span>02</span>Delivery address</h2>
        ${addresses.length ? `<div style="display:grid;gap:10px;margin-bottom:18px">${addresses.map(a => `<label class="choice"><input type="radio" name="addr" value="${a.id}" ${st.addr === a.id ? 'checked' : ''}><div class="grow"><strong>${esc(a.label || a.full_name)}</strong><div class="tiny">${esc([a.line1, a.city, a.country].filter(Boolean).join(', '))}</div></div></label>`).join('')}<label class="choice"><input type="radio" name="addr" value="new" ${st.addr === 'new' ? 'checked' : ''}><div class="grow"><strong>Use a new address</strong></div></label></div>` : ''}
        <div class="form-grid" id="newAddr" ${st.addr !== 'new' ? 'hidden' : ''}>
          ${field('aLine1', 'Address line 1', { ac: 'address-line1', full: true })}${field('aLine2', 'Address line 2', { ac: 'address-line2', full: true, optional: true })}
          ${field('aCity', 'City', { ac: 'address-level2', max: 80 })}${field('aState', 'State / county', { ac: 'address-level1', max: 80, optional: true })}
          ${field('aPost', 'Postcode', { ac: 'postal-code', max: 20, optional: true })}${field('aCountry', 'Country', { ac: 'country-name', max: 80, value: cur === 'NGN' ? 'Nigeria' : 'United Kingdom' })}
          ${user ? '<label class="check full"><input type="checkbox" id="saveAddr" checked> Save this address to my account</label>' : ''}
        </div></div>
      <div class="co-step"><h2><span>03</span>Delivery option</h2><div style="display:grid;gap:10px">
        ${opts.length ? opts.map(s => `<label class="choice"><input type="radio" name="ship" value="${s.id}" ${st.ship === s.id ? 'checked' : ''}><div class="grow"><strong>${esc(s.name)}</strong>${s.description ? `<div class="tiny">${esc(s.description)}</div>` : ''}</div><strong>${Number(s.price) ? money(s.price) : 'Free'}</strong></label>`).join('') : '<div class="notice err">Delivery isn’t available in this currency yet.</div>'}
      </div></div>
      <div class="co-step"><h2><span>04</span>Payment</h2>
        <div class="choice" style="cursor:default"><div class="grow"><strong>${cur === 'NGN' ? 'Pay with Paystack' : 'Pay with Stripe'}</strong><div class="tiny">${cur === 'NGN' ? 'Card, bank transfer or USSD, in naira.' : 'Card, Apple Pay or Google Pay, in pounds.'} You’ll be taken to a secure payment page.</div></div><span class="badge" style="background:var(--ivory)">${cur}</span></div>
        <p class="tiny" style="margin-top:10px">Want to pay in ${cur === 'NGN' ? 'pounds' : 'naira'}? Switch currency at the top of the page.</p>
      </div>
      <p class="form-msg err" id="coMsg" role="alert"></p>
    </form>
    <aside class="summary" aria-label="Order summary"><h3>Your order</h3><div id="coItems"></div><div id="coTotals"></div>
      <button class="btn block" id="payBtn" type="submit" form="coForm">Pay securely <span class="arrow">→</span></button>
      <div class="trust"><span>🔒 Encrypted payment</span><span>${cur === 'NGN' ? 'Paystack' : 'Stripe'}</span></div></aside>`;
    paintSummary();
    $$('input[name=ship]').forEach(r => r.onchange = () => { st.ship = r.value; paintSummary(); });
    $$('input[name=addr]').forEach(r => r.onchange = () => { st.addr = r.value; st.touched = true; $('#newAddr').hidden = r.value !== 'new'; });
    $('#coForm').onsubmit = submit;
  }
  function paintSummary() {
    const t = totals();
    $('#coItems').innerHTML = lines().map(({ p, v, vid, qty, size, colour }) => { const pr = priceOf(p, SWO.currency, vid); return `<div class="co-item"><div class="thumb">${art(p)}<span class="q">${qty}</span></div><div>${esc(p.name)}${v || size || colour ? `<div class="tiny">${esc([v && v.label, size && 'Size ' + size, colour && 'Colour: ' + colour].filter(Boolean).join(' · '))}</div>` : ''}</div><strong>${pr === null ? '—' : money(pr * qty)}</strong></div>`; }).join('');
    $('#coTotals').innerHTML = `<div class="row"><span>Subtotal</span><span>${money(t.sub)}</span></div><div class="row"><span>Delivery</span><span>${st.ship ? money(t.ship) : '—'}</span></div><div class="row total"><span>Total</span><span>${money(t.total)}</span></div>${t.bad.length ? `<div class="notice err">Please update your cart: ${esc(t.bad.join(', '))} ${t.bad.length > 1 ? 'aren’t' : 'isn’t'} available as selected. <a href="/cart" style="text-decoration:underline">Edit cart</a></div>` : ''}`;
    $('#payBtn').disabled = !!t.bad.length || !st.ship;
  }
  async function submit(e) {
    e.preventDefault(); const m = $('#coMsg'); m.textContent = '';
    const v = id => ($('#' + id) ? $('#' + id).value.trim() : '');
    const name = v('cName'), email = v('cEmail'), phone = v('cPhone');
    if (!name) return fail('Please enter your full name.', 'cName');
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail('Please enter a valid email address.', 'cEmail');
    let address;
    if (st.addr !== 'new') { const a = addresses.find(x => x.id === st.addr); address = { line1: a.line1, line2: a.line2, city: a.city, state: a.state, postcode: a.postcode, country: a.country }; }
    else { address = { line1: v('aLine1'), line2: v('aLine2'), city: v('aCity'), state: v('aState'), postcode: v('aPost'), country: v('aCountry') };
      if (!address.line1) return fail('Please enter your address.', 'aLine1'); if (!address.city) return fail('Please enter your city.', 'aCity'); if (!address.country) return fail('Please enter your country.', 'aCountry'); }
    if (!st.ship) return fail('Please choose a delivery option.');
    const btn = $('#payBtn'); btn.classList.add('is-busy');
    try {
      const { data } = await sb.auth.getSession();
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(data.session ? { Authorization: 'Bearer ' + data.session.access_token } : {}) },
        body: JSON.stringify({ currency: SWO.currency, items: cart.items().map(i => ({ id: i.id, vid: i.vid || null, size: i.size || null, colour: i.colour || null, qty: i.qty })), email, full_name: name, phone, address, shipping_method_id: st.ship, save_address: st.addr === 'new' && !!($('#saveAddr') && $('#saveAddr').checked) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) throw new Error(j.error || 'We couldn’t start your payment. Please try again.');
      SWO.store.set('swo_pending_order', { n: j.order_number, t: Date.now() });
      location.href = j.url;
    } catch (err) { btn.classList.remove('is-busy'); fail(err.message); }
  }
  function fail(t, focus) { const m = $('#coMsg'); m.textContent = t; if (focus && $('#' + focus)) $('#' + focus).focus(); else m.scrollIntoView({ behavior: 'smooth', block: 'center' }); }

  Promise.all([indexProducts(), sb.from('shipping_methods').select('id,name,description,currency,price,sort').eq('active', true).order('sort'), auth.ready()])
    .then(async ([l, s, sess]) => {
      products = l; shipping = s.data || [];
      if (!sess) { location.replace('/login?next=/checkout&reason=checkout'); return; }
      { user = sess.user;
        const [p, a] = await Promise.all([sb.from('profiles').select('full_name,phone').eq('id', user.id).maybeSingle(), sb.from('addresses').select('*').order('is_default', { ascending: false })]);
        profile = p.data; addresses = a.data || []; }
      render(); on('currency', render); on('cart', render);
    }).catch(() => { $('#coRoot').innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>We couldn’t load checkout</h3><p class="muted">Please refresh the page.</p></div>'; });
})();
