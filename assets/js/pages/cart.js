(function () {
  const { $, $$, esc, art, priceOf, money, cart, wish, indexProducts, sb, on, toast, currency: _c } = SWO;
  let products = [], shipping = [];
  const cur = () => SWO.currency;
  async function loadShipping() { const { data } = await sb.from('shipping_methods').select('id,name,description,currency,price,sort').eq('active', true).order('sort'); shipping = data || []; }

  function render() {
    const root = $('#cartRoot'); const items = cart.items();
    const lines = items.map(i => ({ ...i, p: products.find(p => p.id === i.id) })).filter(l => l.p);
    if (lines.length !== items.length) cart.save(lines.map(({ id, qty }) => ({ id, qty })));
    if (!lines.length) {
      root.innerHTML = `<div class="empty" style="grid-column:1/-1"><h3>Your bag is empty</h3><p class="muted">Explore the collection and add something you love.</p><a class="btn" href="/shop">Continue shopping</a></div>`; return;
    }
    let sub = 0, missing = [], over = [];
    const rows = lines.map(({ p, qty }) => {
      const pr = priceOf(p); if (pr === null) missing.push(p.name); else sub += pr * qty;
      if (qty > p.stock) over.push(p.name);
      return `<div class="line" data-id="${p.id}">
        <a class="thumb" href="/product?p=${esc(p.slug)}">${art(p)}</a>
        <div><span class="eyebrow">${esc(p.category.name)}</span><h3><a href="/product?p=${esc(p.slug)}">${esc(p.name)}</a></h3>
          <p class="tiny">${pr === null ? 'Not available in this currency' : money(pr) + ' each'}${qty > p.stock ? ` · <span style="color:var(--bad)">Only ${p.stock} available</span>` : ''}</p>
          <div style="display:flex;gap:16px"><button class="rm" data-rm>Remove</button><button class="rm" data-save>Save for later</button></div></div>
        <div class="qcell"><div class="qty"><button data-d="-1" aria-label="Decrease quantity">−</button><input type="number" value="${qty}" min="1" max="${p.stock}" aria-label="Quantity for ${esc(p.name)}"><button data-d="1" aria-label="Increase quantity">+</button></div></div>
        <div class="lt">${pr === null ? '—' : money(pr * qty)}</div></div>`;
    }).join('');
    const ship = shipping.filter(s => s.currency === cur()).sort((a, b) => a.price - b.price)[0];
    const shipAmt = ship ? Number(ship.price) : 0;
    const blocked = missing.length || over.length;
    root.innerHTML = `<div>
        <div class="cart-head"><span>Product</span><span>Quantity</span><span style="text-align:right">Total</span></div>
        ${rows}
        <div class="amz-line" style="margin-top:28px"><div><strong style="font-family:var(--serif);font-size:20px;font-weight:500">Looking for the books?</strong><p class="tiny">Our books are sold through Amazon, so they aren’t added to this bag.</p></div><a class="link" href="/shop?c=books">View books <span class="arrow">→</span></a></div>
      </div>
      <aside class="summary" aria-label="Order summary">
        <h3>Summary</h3>
        <div class="row"><span>Subtotal</span><span>${money(sub)}</span></div>
        <div class="row"><span>Delivery${ship ? ` <span class="tiny">(${esc(ship.name)})</span>` : ''}</span><span>${ship ? money(shipAmt) : 'At checkout'}</span></div>
        <p class="tiny">${ship && ship.description ? esc(ship.description) + '. ' : ''}You can choose your delivery option at checkout.</p>
        <div class="row total"><span>Estimated total</span><span>${money(sub + shipAmt)}</span></div>
        ${missing.length ? `<div class="notice err">${esc(missing.join(', '))} ${missing.length > 1 ? 'aren’t' : 'isn’t'} available in ${cur() === 'NGN' ? 'naira' : 'pounds'}. Switch currency or remove ${missing.length > 1 ? 'them' : 'it'}.</div>` : ''}
        ${over.length ? `<div class="notice err">Please reduce the quantity of ${esc(over.join(', '))}.</div>` : ''}
        <a class="btn block${blocked ? '" aria-disabled="true" style="opacity:.5;pointer-events:none' : ''}" href="/checkout">Checkout <span class="arrow">→</span></a>
        <a class="link" href="/shop" style="justify-self:center">Continue shopping</a>
        <div class="trust"><span>Secure payment</span><span>${cur() === 'NGN' ? 'Paystack' : 'Stripe'}</span><span>Prices in ${cur()}</span></div>
      </aside>`;
    $$('.line').forEach(line => {
      const id = line.dataset.id, p = products.find(x => x.id === id), inp = line.querySelector('input');
      const setQ = v => { v = Math.max(1, Math.min(p.stock || 1, v | 0 || 1)); cart.set(id, v); };
      line.querySelectorAll('[data-d]').forEach(b => b.onclick = () => setQ(+inp.value + +b.dataset.d));
      inp.onchange = () => setQ(+inp.value);
      line.querySelector('[data-rm]').onclick = () => { line.classList.add('leaving'); setTimeout(() => { cart.remove(id); toast(`${p.name} removed.`); }, 300); };
      line.querySelector('[data-save]').onclick = async () => { if (!wish.has(id)) await wish.toggle(id); line.classList.add('leaving'); setTimeout(() => cart.remove(id), 300); };
    });
  }
  Promise.all([indexProducts(), loadShipping()]).then(([l]) => { products = l; render(); on('cart', render); on('currency', render); })
    .catch(() => { $('#cartRoot').innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>We couldn’t load your bag</h3><p class="muted">Please refresh the page.</p></div>'; });
})();
