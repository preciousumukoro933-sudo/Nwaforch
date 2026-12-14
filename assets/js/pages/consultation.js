(function () {
  const { $, $$, esc, sb, money, auth, toast, on } = SWO;
  const st = { svc: null, date: null, slot: null, month: new Date(), services: [], days: new Set() };
  st.month.setDate(1);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  $('#tzNote').textContent = `Times are shown in your local time (${tz}).`;
  const fmtDate = d => d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtTime = d => d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  function price(s) { const v = SWO.currency === 'NGN' ? s.price_ngn : s.price_gbp; return v === null || v === undefined ? 'Price on request' : money(v); }
  const pre = new URLSearchParams(location.search).get('s'); if (pre) st.svc = pre;
  const DIV = { school: 'Consultation', services: 'Consultation' };
  function renderServices() {
    $('#svcList').innerHTML = st.services.length ? st.services.map((s, i) => `<label class="svc"><input type="radio" name="svc" value="${s.id}" ${st.svc === s.id || (!st.svc && i === 0) ? 'checked' : ''}>
      <div><span class="eyebrow">${esc(DIV[s.division] || '')}</span><h3 style="margin-top:4px">${esc(s.name)}</h3><p class="muted">${esc(s.description || '')}</p></div>
      <div style="text-align:right"><strong>${price(s)}</strong><div class="tiny">${s.duration_minutes} minutes</div></div></label>`).join('')
      : '<div class="empty"><h3>Bookings open soon</h3><p class="muted">Consultation services will be listed here shortly.</p></div>';
    if ((!st.svc || !st.services.find(x => x.id === st.svc)) && st.services[0]) st.svc = st.services[0].id;
    $$('input[name=svc]').forEach(r => { r.checked = r.value === st.svc; });
    $$('input[name=svc]').forEach(r => r.onchange = () => { st.svc = r.value; st.slot = null; if (st.date) loadSlots(); summary(); });
  }
  function renderCal() {
    const m = st.month, today = new Date(); today.setHours(0, 0, 0, 0);
    const max = new Date(today); max.setDate(max.getDate() + 60);
    $('#calTitle').textContent = m.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    const first = (m.getDay() + 6) % 7, days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    let h = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => `<span class="dow">${d}</span>`).join('') + '<span></span>'.repeat(first);
    for (let d = 1; d <= days; d++) {
      const dt = new Date(m.getFullYear(), m.getMonth(), d); const ok = dt > today && dt <= max && st.days.has(dt.getDay());
      h += `<button type="button" data-d="${iso(dt)}" ${ok ? '' : 'disabled'} aria-pressed="${st.date === iso(dt)}" aria-label="${fmtDate(dt)}">${d}</button>`;
    }
    $('#calGrid').innerHTML = h;
    $$('#calGrid button:not([disabled])').forEach(b => b.onclick = () => { st.date = b.dataset.d; st.slot = null; renderCal(); loadSlots(); summary(); });
    const now = new Date(); $('#calPrev').disabled = m.getFullYear() === now.getFullYear() && m.getMonth() === now.getMonth();
  }
  async function loadSlots() {
    if (!st.svc || !st.date) return;
    $('#slotTitle').textContent = fmtDate(new Date(st.date + 'T12:00'));
    $('#slots').innerHTML = '<div class="skel" style="height:44px"></div>'.repeat(6);
    const { data, error } = await sb.rpc('available_slots', { p_service: st.svc, p_date: st.date });
    if (error) { $('#slots').innerHTML = '<p class="muted" style="grid-column:1/-1">We couldn’t load times. Please try again.</p>'; return; }
    const list = (data || []).map(x => typeof x === 'string' ? x : x.available_slots);
    $('#slots').innerHTML = list.length ? list.map(s => `<button type="button" data-s="${esc(s)}" aria-pressed="${st.slot === s}">${fmtTime(new Date(s))}</button>`).join('') : '<p class="muted" style="grid-column:1/-1">No times left on this day. Please choose another date.</p>';
    $$('#slots button').forEach(b => b.onclick = () => { st.slot = b.dataset.s; $$('#slots button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); summary(); });
  }
  function summary() {
    const s = st.services.find(x => x.id === st.svc);
    $('#bSummary').innerHTML = s && st.slot ? `<strong>${esc(s.name)}</strong> · ${fmtDate(new Date(st.slot))} at ${fmtTime(new Date(st.slot))} · ${price(s)}` : 'Choose a service, date and time above.';
  }
  $('#calPrev').onclick = () => { st.month.setMonth(st.month.getMonth() - 1); renderCal(); };
  $('#calNext').onclick = () => { st.month.setMonth(st.month.getMonth() + 1); renderCal(); };

  $('#bookForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#bMsg'); m.textContent = '';
    const name = $('#bName').value.trim(), email = $('#bEmail').value.trim();
    if (!st.svc || !st.slot) return (m.className = 'form-msg err', m.textContent = 'Please choose a date and time first.');
    if (!name) return (m.className = 'form-msg err', m.textContent = 'Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return (m.className = 'form-msg err', m.textContent = 'Please enter a valid email address.');
    $('#bBtn').classList.add('is-busy');
    const { data, error } = await sb.rpc('book_consultation', { p_service: st.svc, p_slot: st.slot, p_name: name, p_email: email, p_phone: $('#bPhone').value.trim(), p_notes: $('#bNotes').value.trim() });
    $('#bBtn').classList.remove('is-busy');
    if (error) { m.className = 'form-msg err'; m.textContent = /no longer available/i.test(error.message) ? 'Sorry, that time was just taken. Please pick another.' : (error.message || 'We couldn’t send your request. Please try again.'); loadSlots(); return; }
    $('#bBtn').classList.add('is-busy');
    await fetch('/api/notify?a=booking', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference: data }) }).catch(() => {});
    const s = st.services.find(x => x.id === st.svc);
    $('#bookRoot').innerHTML = `<div class="confirm-box" data-reveal>
      <p class="eyebrow">Request received</p><h2>Thank you, ${esc(name.split(' ')[0])}.</h2>
      <p class="lede">Your consultation request has been received. The team will review it and confirm your appointment.</p>
      <dl class="spec" style="margin:10px 0"><dt>Reference</dt><dd><strong>${esc(data)}</strong></dd><dt>Service</dt><dd>${esc(s.name)}</dd><dt>When</dt><dd>${fmtDate(new Date(st.slot))}, ${fmtTime(new Date(st.slot))}</dd><dt>Email</dt><dd>${esc(email)}</dd></dl>
      <div style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">${auth.user() ? '<a class="btn" href="/account#bookings">View in my account</a>' : '<a class="btn" href="/login?mode=signup">Create an account</a>'}<a class="link" href="/shop">Continue shopping</a></div></div>`;
    SWO.initReveal(); scrollTo({ top: $('#bookRoot').offsetTop - 120, behavior: 'smooth' });
  };

  Promise.all([
    sb.from('consultation_services').select('id,name,description,duration_minutes,price_ngn,price_gbp,division').eq('active', true).order('sort'),
    sb.from('availability').select('weekday'),
    auth.ready()
  ]).then(([s, a]) => {
    st.services = s.data || []; st.days = new Set((a.data || []).map(x => x.weekday));
    renderServices(); renderCal(); summary();
    const u = auth.user(); if (u) { $('#bEmail').value = u.email || ''; $('#bName').value = (u.user_metadata && u.user_metadata.full_name) || ''; }
  });
  on('currency', () => { renderServices(); summary(); });
})();
