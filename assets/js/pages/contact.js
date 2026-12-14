(function () {
  const { $, esc, sb, settings, auth } = SWO;
  settings().then(s => {
    const c = s.contact || {}; const wa = c.whatsapp ? String(c.whatsapp).replace(/\D/g, '') : '';
    const rows = [c.email && `<a href="mailto:${esc(c.email)}"><b>Email</b><span>${esc(c.email)}</span></a>`, wa && `<a href="https://wa.me/${wa}" target="_blank" rel="noopener"><b>WhatsApp</b><span>${esc(c.whatsapp)}</span></a>`, c.instagram && `<a href="${esc(c.instagram)}" target="_blank" rel="noopener"><b>Instagram</b><span>Follow us</span></a>`, c.tiktok && `<a href="${esc(c.tiktok)}" target="_blank" rel="noopener"><b>TikTok</b><span>Follow us</span></a>`, c.facebook && `<a href="${esc(c.facebook)}" target="_blank" rel="noopener"><b>Facebook</b><span>Follow us</span></a>`].filter(Boolean);
    $('#ways').innerHTML = rows.join('') || '<div><b>Message us</b><span>Use the form and we’ll reply by email.</span></div>';
  });
  const about = new URLSearchParams(location.search).get('about');
  const draft = new URLSearchParams(location.search).get('order') && sessionStorage.getItem('swo_order_text');
  if (draft) { if ($('#cTopic')) $('#cTopic').value = 'Hair & beauty products'; $('#cMsg').value = draft; }
  if (about) SWO.indexProducts().then(l => { const p = l.find(x => x.slug === about); if (!p) return; $('#cTopic').value = p.category.slug === 'books' ? 'Books' : 'Hair & beauty products'; if (!$('#cMsg').value) $('#cMsg').value = `Hello, I’d like to order ${p.name}. Please share the price, availability and delivery.`; });
  auth.ready().then(s => { if (s) { $('#cEmail').value = s.user.email || ''; $('#cName').value = (s.user.user_metadata && s.user.user_metadata.full_name) || ''; } });
  $('#cForm').onsubmit = async e => {
    e.preventDefault(); const out = $('#cOut');
    const name = $('#cName').value.trim(), email = $('#cEmail').value.trim(), message = $('#cMsg').value.trim();
    if (!name) return (out.className = 'form-msg err full', out.textContent = 'Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return (out.className = 'form-msg err full', out.textContent = 'Please enter a valid email address.');
    if (message.length < 5) return (out.className = 'form-msg err full', out.textContent = 'Please write your message.');
    const btn = e.target.querySelector('[type=submit]'); btn.classList.add('is-busy');
    const { error } = await sb.from('contact_messages').insert({ name, email, topic: $('#cTopic').value, message });
    if (!error) await fetch('/api/notify?a=message', { method: 'POST', keepalive: true }).catch(() => {});
    btn.classList.remove('is-busy');
    if (error) { out.className = 'form-msg err full'; out.textContent = 'We couldn’t send your message. Please try again.'; return; }
    e.target.reset(); out.className = 'form-msg ok full'; out.textContent = 'Thank you. Your message has been sent and we’ll reply by email.';
  };
})();
