(function () {
  const { $, esc, sb } = SWO;
  const t = new URLSearchParams(location.search).get('t') || '';
  const root = $('#qtRoot');
  const SVC = { website: 'Website', design: 'Graphic design', both: 'Website + graphic design' };
  const money = (n, c) => ({ GBP: '£', EUR: '€' }[c] || '₦') + Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });
  const fail = msg => { root.innerHTML = `<div class="empty"><h3>We couldn’t open this quote</h3><p class="muted">${esc(msg)}</p><a class="btn sm" href="/contact">Contact us</a></div>`; };
  function paint(q) {
    const accepted = !!q.accepted_at;
    root.innerHTML = `<div class="qt-card">
      <div class="qt-head"><div><p class="eyebrow">Quote ${esc(q.reference)}</p><h1>${accepted ? 'Quote accepted' : 'Your quote'}</h1><p class="muted">For ${esc(q.name)}${q.business ? ` · ${esc(q.business)}` : ''}</p></div>${accepted ? '<span class="pill accepted">Accepted</span>' : ''}</div>
      <div class="qt-price"><span>Price</span><b>${money(q.amount, q.currency)}</b></div>
      <div class="pr-list">
        <div class="pr-row"><span>Service</span><b>${esc(SVC[q.service] || q.service)}</b></div>
        ${q.timeline ? `<div class="pr-row"><span>Timeline</span><b>${esc(q.timeline)}</b></div>` : ''}
        ${q.details ? `<div class="pr-row"><span>What’s included</span><b style="white-space:pre-wrap">${esc(q.details)}</b></div>` : ''}
        <div class="pr-row"><span>Sent</span><b>${new Date(q.sent_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</b></div>
      </div>
      ${accepted ? `<div class="notice" style="margin-top:18px">Thank you! You accepted this quote on ${new Date(q.accepted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. We’ll email you the payment details and start date.</div>`
        : `<p class="tiny" style="margin-top:18px">By accepting, you agree to the price and scope above and our <a class="link" href="/terms#projects">Terms</a>. We’ll then send payment details and the start date. Want changes? Just reply to the quote email instead.</p>
           <p class="form-msg" id="qMsg" role="alert"></p><button class="btn block" id="qAccept">Accept quote</button>`}
    </div>`;
    const b = $('#qAccept'); if (!b) return;
    b.onclick = async () => {
      b.classList.add('is-busy'); b.disabled = true;
      const { data, error } = await sb.rpc('accept_quote', { p_token: t });
      if (error || !data) { b.classList.remove('is-busy'); b.disabled = false; $('#qMsg').className = 'form-msg err'; $('#qMsg').textContent = (error && error.message) || 'Something went wrong. Please try again.'; return; }
      fetch('/api/notify?a=quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: t }) }).catch(() => {});
      paint(data); scrollTo({ top: 0, behavior: 'smooth' });
    };
  }
  if (t.length < 24) return fail('This link looks incomplete. Please open the link from your quote email again.');
  sb.rpc('get_quote', { p_token: t }).then(({ data, error }) => { if (error || !data) fail('This quote link is not valid or has expired.'); else paint(data); });
})();
