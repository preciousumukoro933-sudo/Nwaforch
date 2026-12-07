(function () {
  const { $, esc, money } = SWO;
  const STATUS = { new: 'Order received', confirmed: 'Confirmed', pending_payment: 'Awaiting payment', payment_failed: 'Payment failed', paid: 'Payment confirmed', processing: 'Processing', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled' };
  const qs = new URLSearchParams(location.search); if (qs.get('n')) $('#tNo').value = qs.get('n');
  $('#tForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#tMsg'); m.textContent = '';
    const order_number = $('#tNo').value.trim().toUpperCase(), email = $('#tEmail').value.trim();
    if (!order_number || !/^\S+@\S+\.\S+$/.test(email)) { m.textContent = 'Please enter your order number and email.'; return; }
    const btn = e.target.querySelector('[type=submit]'); btn.classList.add('is-busy');
    const r = await fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order_number, email }) }).catch(() => null);
    const j = r ? await r.json().catch(() => ({})) : {}; btn.classList.remove('is-busy');
    if (!r || !r.ok || !j.order) { m.textContent = j.error || 'Tracking is unavailable right now. Please try again.'; $('#tOut').innerHTML = ''; return; }
    const o = j.order, flow = ['paid', 'processing', 'shipped', 'out_for_delivery', 'delivered'], reached = flow.indexOf(o.status), ev = s => (o.events || []).find(x => x.status === s);
    let steps = `<li class="done"><div><strong>Order placed</strong><div class="tiny">${new Date(o.created_at).toLocaleString()}</div></div></li>`;
    if (['cancelled', 'payment_failed'].includes(o.status)) steps += `<li class="done"><div><strong>${STATUS[o.status]}</strong></div></li>`;
    else if (o.status === 'pending_payment') steps += '<li class="todo"><div><strong>Awaiting payment</strong></div></li>';
    else steps += flow.map((s, i) => `<li class="${i <= reached ? 'done' : 'todo'}"><div><strong>${STATUS[s]}</strong>${i <= reached && ev(s) ? `<div class="tiny">${new Date(ev(s).created_at).toLocaleString()}</div>` : ''}</div></li>`).join('');
    $('#tOut').innerHTML = `<div class="summary" style="position:static"><div class="row"><h3>${esc(o.order_number)}</h3><span class="pill ${esc(o.status)}">${esc(STATUS[o.status] || o.status)}</span></div>
      <ol class="track">${steps}</ol>
      ${(o.items || []).map(i => `<div class="row tiny"><span>${esc(i.name)} × ${i.quantity}</span></div>`).join('')}
      <div class="row total"><span>Total</span><span>${money(o.total, o.currency)}</span></div>${o.shipping_method_name ? `<p class="tiny">${esc(o.shipping_method_name)}</p>` : ''}</div>`;
  };
})();
