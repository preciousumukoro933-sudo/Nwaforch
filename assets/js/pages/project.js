(function () {
  const { $, $$, esc, sb, auth } = SWO;
  const form = $('#pjForm'), qs = new URLSearchParams(location.search);
  const val = {};

  /* pill groups: single or multiple choice */
  $$('.pj-pills').forEach(g => {
    const name = g.dataset.name, single = g.hasAttribute('data-single');
    g.setAttribute('role', single ? 'radiogroup' : 'group');
    g.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (single) { $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b)); val[name] = b.textContent; }
      else { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); val[name] = $$('button[aria-pressed="true"]', g).map(x => x.textContent); }
      if (name === 'current_site') $('#curUrlF').hidden = b.textContent.startsWith('No');
    });
    $$('button', g).forEach(b => b.setAttribute('aria-pressed', 'false'));
  });

  /* budget options follow the visitor's currency */
  function budgets() {
    const gbp = SWO.currency === 'GBP';
    const opts = gbp ? ['Under £150', '£150 – £400', '£400 – £800', '£800 – £1,500', 'Above £1,500', 'Not sure yet'] : ['Under ₦100,000', '₦100,000 – ₦250,000', '₦250,000 – ₦500,000', '₦500,000 – ₦1,000,000', 'Above ₦1,000,000', 'Not sure yet'];
    $('#budget').innerHTML = opts.map(o => `<button type="button" aria-pressed="${val.budget === o}">${o}</button>`).join('');
    $('#budCur').textContent = gbp ? '(in pounds)' : '(in naira)';
    if (!$('#pCountry').value) $('#pCountry').value = gbp ? 'United Kingdom' : 'Nigeria';
  }
  budgets(); SWO.on && SWO.on('currency', () => { delete val.budget; budgets(); });

  /* show the right steps */
  function show(svc) {
    const web = svc === 'website' || svc === 'both', des = svc === 'design' || svc === 'both';
    $('[data-step="web"]').hidden = !web; $('[data-step="design"]').hidden = !des;
    $('[data-step="brand"]').hidden = false; $('[data-step="you"]').hidden = false;
    let n = 2; if (web) n++; $('#dNum').textContent = web ? 3 : 2; if (des) n++;
    $('#bNum').textContent = n; $('#yNum').textContent = n + 1;
  }
  $$('input[name="service"]').forEach(r => r.addEventListener('change', () => { show(r.value); setTimeout(() => (($('[data-step="web"]').hidden ? $('[data-step="design"]') : $('[data-step="web"]'))).scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }));
  const pre = { website: 'website', design: 'design', both: 'both' }[qs.get('s')];
  if (pre) { $(`input[name="service"][value="${pre}"]`).checked = true; show(pre); }

  /* prefill from account */
  auth.ready().then(s => { if (!s) return; $('#pEmail').value = s.user.email || ''; const m = s.user.user_metadata || {}; if (m.full_name) $('#pName').value = m.full_name; });

  form.onsubmit = async e => {
    e.preventDefault();
    const msg = $('#pjMsg'), btn = $('#pjBtn'); const err = t => { msg.className = 'form-msg err'; msg.textContent = t; };
    const svc = (form.querySelector('input[name="service"]:checked') || {}).value;
    if (!svc) { err('Please choose what you need at the top.'); $('[data-step="1"]').scrollIntoView({ behavior: 'smooth' }); return; }
    const name = $('#pName').value.trim(), email = $('#pEmail').value.trim(), desc = $('#desc').value.trim();
    if (desc.length < 10) { err('Please tell us a little about your project.'); $('#desc').focus(); return; }
    if (name.length < 2) { err('Please enter your name.'); $('#pName').focus(); return; }
    if (!/^\S+@\S+\.\S+$/.test(email)) { err('Please enter a valid email address.'); $('#pEmail').focus(); return; }
    const answers = {};
    const keep = svc === 'website' ? ['site_type', 'current_site', 'pages', 'features', 'domain', 'content'] : svc === 'design' ? ['design_items', 'design_count', 'design_use'] : ['site_type', 'current_site', 'pages', 'features', 'domain', 'content', 'design_items', 'design_count', 'design_use'];
    keep.concat(['branding']).forEach(k => { if (val[k] && (!Array.isArray(val[k]) || val[k].length)) answers[k] = val[k]; });
    if (!$('#curUrlF').hidden && $('#curUrl').value.trim()) answers.current_url = $('#curUrl').value.trim();
    if ($('#examples').value.trim() && svc !== 'design') answers.examples = $('#examples').value.trim();
    if ($('#dStyle').value.trim() && svc !== 'website') answers.design_style = $('#dStyle').value.trim();
    if ($('#pHeard').value) answers.heard = $('#pHeard').value;
    const body = { service: svc, name, email, phone: $('#pPhone').value.trim(), business: $('#pBiz').value.trim(), country: $('#pCountry').value.trim(), budget: val.budget || '', deadline: val.deadline || '', description: desc, answers, website_url: $('#hp').value };
    btn.classList.add('is-busy'); btn.disabled = true; msg.textContent = '';
    try {
      const { data: { session } } = await sb.auth.getSession();
      const r = await fetch('/api/project-request', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}) }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'We couldn’t send your request. Please try again.');
      $('.pj-wrap').hidden = true; const d = $('#pjDone'); d.hidden = false;
      d.innerHTML = `<div class="ok-badge" aria-hidden="true">✓</div><p class="eyebrow">Reference ${esc(j.reference)}</p><h2>Thank you, ${esc(name.split(' ')[0])}!</h2>
        <p class="lede" style="max-width:54ch">We’ve received your request and sent a copy to <b>${esc(email)}</b>. We’ll review it and reply by email with any questions and a price.</p>
        <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center"><a class="btn" href="/">Back to home</a><a class="btn ghost" href="/shop">Visit our store</a></div>`;
      scrollTo({ top: 0, behavior: 'smooth' });
    } catch (x) { err(x.message); btn.classList.remove('is-busy'); btn.disabled = false; }
  };
})();
