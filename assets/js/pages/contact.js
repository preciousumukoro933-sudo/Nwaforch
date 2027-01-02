(function () {
  const { $, $$, esc, sb, settings, auth } = SWO;
  const TOPICS = ['An order', 'Books', 'Hair & beauty products', 'Lace & fabrics', 'Speak to Onyx', 'Website or design services', 'Something else'];
  const MAIL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
  const fmtPhone = d => d.startsWith('234') && d.length === 13 ? `+234 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}` : '+' + d;
  const handle = u => { try { return '@' + new URL(u).pathname.replace(/^\/@?|\/$/g, ''); } catch { return 'Follow us'; } };
  settings().then(s => {
    const c = s.contact || {}; const wa = SWO.waNumber(c.whatsapp); const I = SWO.ICON || {};
    const card = (cls, href, icon, title, sub, cta, ext) => `<a class="cw ${cls}" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}><span class="cw-ic">${icon}</span><span class="cw-tx"><b>${title}</b><span>${esc(sub)}</span></span><span class="cw-go">${cta} <span class="arrow">→</span></span></a>`;
    const rows = [
      wa && card('wa', `https://wa.me/${wa}?text=${encodeURIComponent('Hi Shop With Onyx!')}`, I.wa || '', 'WhatsApp', fmtPhone(wa), 'Chat', true),
      c.email && card('mail', `mailto:${c.email}`, MAIL, 'Email', c.email, 'Email us', false),
      c.instagram && card('ig', c.instagram, I.ig || '', 'Instagram', handle(c.instagram), 'Follow', true),
      c.tiktok && card('tt', c.tiktok, I.tt || '', 'TikTok', handle(c.tiktok), 'Follow', true)
    ].filter(Boolean);
    $('#ways').innerHTML = rows.join('') || '<p class="muted">Use the form and we’ll reply by email.</p>';
    if (c.email) $('#cFrom').textContent = c.email;
  });
  const setTopic = t => { $('#cTopic').value = t; $$('#cTopics button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.t === t))); };
  $('#cTopics').innerHTML = TOPICS.map(t => `<button type="button" role="radio" aria-checked="false" data-t="${esc(t)}">${esc(t)}</button>`).join('');
  $$('#cTopics button').forEach(b => b.onclick = () => setTopic(b.dataset.t)); setTopic('An order');
  const qsTopic = new URLSearchParams(location.search).get('topic'); if (qsTopic && TOPICS.includes(qsTopic)) setTopic(qsTopic);
  const cnt = () => { $('#cCount').textContent = `${$('#cMsg').value.length} / 3000`; }; $('#cMsg').addEventListener('input', cnt);
  const about = new URLSearchParams(location.search).get('about');
  const draft = new URLSearchParams(location.search).get('order') && sessionStorage.getItem('swo_order_text');
  if (draft) { setTopic('An order'); $('#cMsg').value = draft; cnt(); }
  if (about) SWO.indexProducts().then(l => { const p = l.find(x => x.slug === about); if (!p) return; setTopic(p.category.slug === 'books' ? 'Books' : p.category.slug === 'fabrics' ? 'Lace & fabrics' : 'Hair & beauty products'); if (!$('#cMsg').value) $('#cMsg').value = `Hello, I’d like to order ${p.name}. Please share the price, availability and delivery.`; cnt(); });
  auth.ready().then(s => { if (s) { $('#cEmail').value = s.user.email || ''; $('#cName').value = (s.user.user_metadata && s.user.user_metadata.full_name) || ''; } });
  const T0 = Date.now();
  $('#cForm').onsubmit = async e => {
    e.preventDefault(); const out = $('#cOut');
    const name = $('#cName').value.trim(), email = $('#cEmail').value.trim(), message = $('#cMsg').value.trim();
    if (!name) return (out.className = 'form-msg err full', out.textContent = 'Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return (out.className = 'form-msg err full', out.textContent = 'Please enter a valid email address.');
    if (message.length < 5) return (out.className = 'form-msg err full', out.textContent = 'Please write your message.');
    const btn = e.target.querySelector('[type=submit]'); btn.classList.add('is-busy');
    // the hidden field only a bot fills, or a form sent within 3 seconds of opening the page
    if ((($('#cWeb') || {}).value || Date.now() - T0 < 3000) && SWO.flagBot) SWO.flagBot('contact-trap');
    const { error } = await sb.from('contact_messages').insert({ name, email, topic: $('#cTopic').value, message, hp: ($('#cWeb') || {}).value || null, t_ms: Date.now() - T0 });
    if (!error) await fetch('/api/notify?a=message', { method: 'POST', keepalive: true }).catch(() => {});
    btn.classList.remove('is-busy');
    if (error) { out.className = 'form-msg err full'; out.textContent = 'We couldn’t send your message. Please try again.'; return; }
    e.target.reset(); setTopic('An order'); cnt(); out.className = 'form-msg ok full'; out.textContent = '✓ Thank you! Your message has been sent. We’ll reply to your email soon.';
  };
})();
