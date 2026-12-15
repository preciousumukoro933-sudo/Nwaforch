(function () {
  const { $, esc, money, cart, auth } = SWO;
  const qs = new URLSearchParams(location.search);
  const provider = qs.get('provider'), reference = qs.get('reference') || qs.get('trxref') || qs.get('session_id');
  const root = $('#orderRoot');
  if (qs.get('n')) {
    root.innerHTML = `<div style="text-align:center;display:grid;gap:18px;justify-items:center">
      <div class="ok-badge" aria-hidden="true">✓</div>
      <p class="eyebrow">${qs.get('pre') ? 'Pre-order' : 'Order'} ${esc(qs.get('n'))}</p><h1>${qs.get('pre') ? 'You’re on the list! 📚' : 'Thank you for your order!'}</h1>
      <p class="lede" style="max-width:52ch">${qs.get('pre') ? `Your pre-order for <b>${esc(qs.get('pre'))}</b> is in. You’ll be among the first to receive it when it launches. We’ve emailed you a confirmation, and we’ll be in touch about the price and payment.` : 'We’ve received it and sent a confirmation to your email. We’ll contact you soon to confirm delivery and payment.'}</p>
      <div id="waBox"></div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center"><a class="btn" href="/account#orders">View my orders</a><a class="btn ghost" href="/shop">Keep shopping</a></div></div>`;
    // Nigeria (naira) orders: offer a quick WhatsApp chat, once a WhatsApp number is set in Admin -> Site settings
    if (qs.get('c') === 'NGN') SWO.settings().then(st => {
      const wa = SWO.waNumber((st.contact || {}).whatsapp); if (!wa) return;
      const msg = `Hi Shop With Onyx! I just placed order ${qs.get('n')} on your website.`;
      $('#waBox').innerHTML = `<a class="wa-btn" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z"/></svg>Message us on WhatsApp</a><p class="tiny muted" style="margin-top:8px">Quick questions about delivery or payment? Chat with us.</p>`;
    });
    return;
  }
  if (!provider || !reference) { root.innerHTML = '<div class="empty"><h3>No order to show</h3><p class="muted">Your orders are listed in your account.</p><a class="btn sm" href="/account#orders">My orders</a></div>'; return; }
  let tries = 0;
  async function check() {
    tries++;
    const r = await fetch('/api/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider, reference }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {};
    const o = j.order;
    if (!o) { root.innerHTML = `<div class="empty"><h3>We couldn’t load this order</h3><p class="muted">${esc(j.error || 'Please refresh the page in a moment.')}</p><button class="btn sm" onclick="location.reload()">Try again</button></div>`; return; }
    if (o.status === 'pending_payment' && tries < 6) { setTimeout(check, 2500); return; }
    const paid = !['pending_payment', 'payment_failed', 'cancelled'].includes(o.status);
    if (paid) { cart.clear(); SWO.store.set('swo_pending_order', null); }
    root.innerHTML = paid ? `
      <p class="eyebrow">Order ${esc(o.order_number)}</p><h1 style="margin:14px 0 18px">Thank you for your <em>order.</em></h1>
      <p class="lede">Your payment is confirmed. A summary is below, and you can track the order from your account.</p>
      <div class="summary" style="position:static;margin:36px 0">
        ${o.items.map(i => `<div class="row"><span>${esc(i.name)} × ${i.quantity}</span><span>${money(i.unit_price * i.quantity, o.currency)}</span></div>`).join('')}
        <div class="row"><span>Delivery</span><span>${money(o.shipping_total, o.currency)}</span></div>
        <div class="row total"><span>Total paid</span><span>${money(o.total, o.currency)}</span></div>
      </div>
      <div style="display:flex;gap:24px;align-items:center;flex-wrap:wrap">${auth.user() ? '<a class="btn" href="/account#orders">Track my order</a>' : '<a class="btn" href="/signup">Create an account to track orders</a>'}<a class="link" href="/shop">Continue shopping</a></div>`
      : o.status === 'pending_payment'
        ? `<div class="empty"><h3>Still waiting for confirmation</h3><p class="muted">Your payment provider hasn’t confirmed this payment yet. If you completed payment, this page will update shortly.</p><button class="btn sm" onclick="location.reload()">Check again</button></div>`
        : `<div class="empty"><h3>Payment wasn’t completed</h3><p class="muted">Order ${esc(o.order_number)} wasn’t paid, so you haven’t been charged. Your bag is still saved.</p><a class="btn sm" href="/checkout">Try again</a></div>`;
  }
  auth.ready().then(check);
})();
