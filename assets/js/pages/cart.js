(function () {
  const { $, $$, esc, art, priceOf, money, cart, wish, indexProducts, sb, on, toast, currency: _c } = SWO;
  let products = [], shipping = [];
  const cur = () => SWO.currency;
  async function loadShipping() { const { data } = await sb.from('shipping_methods').select('id,name,description,currency,price,sort').eq('active', true).order('sort'); shipping = data || []; }

  function render() {
    const root = $('#cartRoot'); const items = cart.items();
    const lines = items.map(i => { const p = products.find(p => p.id === i.id); const v = p && i.vid ? p.variants.find(x => x.id === i.vid) : null; return { ...i, p, v, key: cart.keyOf(i) }; })
      .filter(l => l.p && (!l.vid || l.v) && (l.vid || !SWO.hasVariants(l.p)));
    if (lines.length !== items.length) cart.save(lines.map(({ id, vid, qty }) => ({ id, vid, qty })));
    if (!lines.length) {
      root.innerHTML = `<div class="empty" style="grid-column:1/-1"><h3>Your cart is empty</h3><p class="muted">Explore the collection and add something you love.</p><a class="btn" href="/shop">Continue shopping</a></div>`; return;
    }
    let sub = 0, missing = [], over = [];
    const rows = lines.map(({ p, v, vid, qty, key, size, colour }) => {
      const pr = priceOf(p, SWO.currency, vid), max = SWO.stockOf(p, vid), label = p.name + (v || size || colour ? ` (${[v && v.label, size && 'Size ' + size, colour && 'Colour: ' + colour].filter(Boolean).join(', ')})` : '');
      if (pr === null) missing.push(label); else sub += pr * qty;
      if (qty > max) over.push(label);
      return `<div class="line" data-key="${esc(key)}" data-id="${p.id}" data-vid="${vid || ''}">
        <a class="thumb" href="/product?p=${esc(p.slug)}">${art(p)}</a>
        <div><span class="eyebrow">${esc(p.category.name)}</span><h3><a href="/product?p=${esc(p.slug)}">${esc(p.name)}</a></h3>
          <p class="tiny">${v ? esc((p.option_name || 'Option') + ': ' + v.label) + ' · ' : ''}${size ? esc('Size: ' + size) + ' · ' : ''}${colour ? esc('Colour: ' + colour) + ' · ' : ''}${pr === null ? (SWO.CFG.onlinePayments ? 'Not available in this currency' : 'Price on request') : money(pr) + ' each'}${qty > max ? ` · <span style="color:var(--bad)">Only ${max} available</span>` : ''}</p>
          <div style="display:flex;gap:16px"><button class="rm" data-rm>Remove</button><button class="rm" data-save>Save for later</button></div></div>
        <div class="qcell"><div class="qty"><button data-d="-1" aria-label="Decrease quantity">−</button><input type="number" value="${qty}" min="1" max="${max}" aria-label="Quantity for ${esc(label)}"><button data-d="1" aria-label="Increase quantity">+</button></div></div>
        <div class="lt">${pr === null ? '—' : money(pr * qty)}</div></div>`;
    }).join('');
    const ship = SWO.CFG.onlinePayments ? shipping.filter(s => s.currency === cur()).sort((a, b) => a.price - b.price)[0] : null;
    const shipAmt = ship ? Number(ship.price) : 0;
    const blocked = missing.length || over.length;
    root.innerHTML = `<div>
        <div class="cart-head"><span>Product</span><span>Quantity</span><span style="text-align:right">Total</span></div>
        ${rows}
        <div class="amz-line" style="margin-top:28px"><div><strong style="font-family:var(--serif);font-size:20px;font-weight:500">Looking for the books?</strong><p class="tiny">Our books are sold through Amazon, so they aren’t added to this cart.</p></div><a class="link" href="/shop?c=books">View books <span class="arrow">→</span></a></div>
      </div>
      <aside class="summary" aria-label="Order summary">
        <h3>Summary</h3>
        <div class="row"><span>Subtotal</span><span>${money(sub)}</span></div>
        <div class="row"><span>Delivery${ship ? ` <span class="tiny">(${esc(ship.name)})</span>` : ''}</span><span>${ship ? money(shipAmt) : (SWO.CFG.onlinePayments ? 'At checkout' : 'Confirmed by email')}</span></div>
        <p class="tiny">${ship && ship.description ? esc(ship.description) + '. ' : ''}${SWO.CFG.onlinePayments ? 'You can choose your delivery option at checkout.' : ''}</p>
        <div class="row total"><span>Estimated total</span><span>${money(sub + shipAmt)}</span></div>
        ${missing.length && SWO.CFG.onlinePayments ? `<div class="notice err">${esc(missing.join(', '))} ${missing.length > 1 ? 'aren’t' : 'isn’t'} available in ${cur() === 'NGN' ? 'naira' : 'pounds'}. Switch currency or remove ${missing.length > 1 ? 'them' : 'it'}.</div>` : ''}
        ${over.length ? `<div class="notice err">Please reduce the quantity of ${esc(over.join(', '))}.</div>` : ''}
        ${SWO.CFG.onlinePayments ? `<a class="btn block${blocked ? '" aria-disabled="true" style="opacity:.5;pointer-events:none' : ''}" href="/checkout">Checkout <span class="arrow">→</span></a>` : `<a class="btn block${over.length ? '" aria-disabled="true" style="opacity:.5;pointer-events:none' : ''}" href="/checkout">Continue to order <span class="arrow">→</span></a><p class="tiny" style="text-align:center">You won’t pay now. We’ll email you to confirm delivery and payment.</p>`}
        <a class="link" href="/shop" style="justify-self:center">Continue shopping</a>
        <div class="trust">${SWO.CFG.onlinePayments ? `<span>Secure payment</span><span>${cur() === 'NGN' ? 'Paystack' : 'Stripe'}</span>` : '<span>Confirmed by email</span>'}<span>Prices in ${cur()}</span></div>
      </aside>`;
    const wo = $('#waOrder');
    if (wo) wo.onclick = () => {
      const text = SWO.orderText(lines.map(({ p, v, vid, qty, size, colour }) => { const pr = priceOf(p, SWO.currency, vid); return `• ${qty} × ${p.name}${v ? ` (${v.label})` : ''}${size ? ` (Size ${size})` : ''}${colour ? ` (Colour: ${colour})` : ''}${pr === null ? '' : ` — ${money(pr * qty)}`}`; }).concat(sub ? [`Subtotal: ${money(sub)}`] : []));
      if (SWO.waNum) window.open(SWO.waLink(text), '_blank', 'noopener');
      else { sessionStorage.setItem('swo_order_text', text); location.href = '/contact?order=1'; }
    };
    $$('.line').forEach(line => {
      const id = line.dataset.id, key = line.dataset.key, vid = line.dataset.vid || null, p = products.find(x => x.id === id), inp = line.querySelector('input');
      const setQ = v => { v = Math.max(1, Math.min(SWO.stockOf(p, vid) || 1, v | 0 || 1)); cart.set(key, v); };
      line.querySelectorAll('[data-d]').forEach(b => b.onclick = () => setQ(+inp.value + +b.dataset.d));
      inp.onchange = () => setQ(+inp.value);
      line.querySelector('[data-rm]').onclick = () => { line.classList.add('leaving'); setTimeout(() => { cart.remove(key); toast(`${p.name} removed.`); }, 300); };
      line.querySelector('[data-save]').onclick = async () => { if (!wish.has(id)) await wish.toggle(id); line.classList.add('leaving'); setTimeout(() => cart.remove(key), 300); };
    });
  }
  Promise.all([indexProducts(), loadShipping()]).then(([l]) => { products = l; render(); on('cart', render); on('currency', render); })
    .catch(() => { $('#cartRoot').innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>We couldn’t load your bag</h3><p class="muted">Please refresh the page.</p></div>'; });
})();
