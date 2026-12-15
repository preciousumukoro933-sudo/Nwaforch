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
      if (single) { $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b)); val[name] = b.dataset.v || b.textContent; }
      else { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); val[name] = $$('button[aria-pressed="true"]', g).map(x => x.textContent); }
      if (name === 'current_site') $('#curUrlF').hidden = b.textContent.startsWith('No');
    });
    $$('button', g).forEach(b => b.setAttribute('aria-pressed', 'false'));
  });

  /* country first: budgets are shown in US dollars with the amount in the customer's own currency */
  const USD = [[0, 100], [100, 250], [250, 500], [500, 1000], [1000, 0]];
  const sel = $('#pCountry');
  sel.insertAdjacentHTML('beforeend', SWO.COUNTRIES.map(c => `<option value="${c[1]}">${esc(c[0])}</option>`).join(''));
  const country = () => SWO.COUNTRIES.find(c => c[1] === sel.value);
  const nice = n => { const m = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1)); return Math.round(n / m) * m; };
  async function budgets() {
    const c = country(), box = $('#budget');
    if (!c) { delete val.budget; box.innerHTML = '<p class="muted tiny" style="margin:0">Choose your country in step 1 to see the budget options.</p>'; $('#budCur').textContent = ''; return; }
    const cur = c[2], r = cur === 'USD' ? null : await SWO.rates(), per = r && r.USD && r[cur] ? r[cur] / r.USD : 0; // 1 USD in local money
    const loc = n => { if (!per) return ''; try { return new Intl.NumberFormat('en', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(nice(n * per)); } catch { return cur + ' ' + nice(n * per).toLocaleString('en'); } };
    const opts = USD.map(([a, b]) => { const usd = !a ? `Under $${b}` : !b ? `Above $${a.toLocaleString('en')}` : `$${a.toLocaleString('en')} – $${b.toLocaleString('en')}`;
      const l = per ? (!a ? `under ${loc(b)}` : !b ? `above ${loc(a)}` : `${loc(a)} – ${loc(b)}`) : '';
      return { label: usd + (l ? ` (≈ ${l})` : ''), usd, l }; });
    opts.push({ label: 'Not sure yet', usd: 'Not sure yet', l: '' });
    box.innerHTML = opts.map(o => `<button type="button" data-v="${esc(o.label)}" aria-pressed="${val.budget === o.label}"><b>${esc(o.usd)}</b>${o.l ? `<small>≈ ${esc(o.l)}</small>` : ''}</button>`).join('');
    $('#budCur').textContent = cur === 'USD' ? '(in US dollars)' : per ? `(in US dollars, with ${cur})` : '(in US dollars)';
  }
  sel.onchange = () => { delete val.budget; budgets(); };
  SWO.geo().then(g => { if (!sel.value && g && SWO.COUNTRIES.some(c => c[1] === g)) { sel.value = g; budgets(); } });
  budgets();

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
    if (!country()) { err('Please choose your country at the top.'); sel.focus(); return; }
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
    const body = { service: svc, name, email, phone: $('#pPhone').value.trim(), business: $('#pBiz').value.trim(), country: country() ? country()[0] : '', budget: val.budget || '', deadline: val.deadline || '', description: desc, answers, website_url: $('#hp').value };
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
