(function () {
  if (!SWO.CFG.onlinePayments) { location.replace("/cart"); return; }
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
    $('#coItems').innerHTML = lines().map(({ p, v, vid, qty }) => { const pr = priceOf(p, SWO.currency, vid); return `<div class="co-item"><div class="thumb">${art(p)}<span class="q">${qty}</span></div><div>${esc(p.name)}${v ? `<div class="tiny">${esc(v.label)}</div>` : ''}</div><strong>${pr === null ? '—' : money(pr * qty)}</strong></div>`; }).join('');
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
        body: JSON.stringify({ currency: SWO.currency, items: cart.items().map(i => ({ id: i.id, vid: i.vid || null, qty: i.qty })), email, full_name: name, phone, address, shipping_method_id: st.ship, save_address: st.addr === 'new' && !!($('#saveAddr') && $('#saveAddr').checked) }) });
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
