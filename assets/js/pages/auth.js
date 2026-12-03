(function () {
  const { $, sb, art, indexProducts, toast } = SWO;
  const form = $('#authForm'), mode = form.dataset.mode, msg = $('#msg');
  const qs = new URLSearchParams(location.search);
  const next = (qs.get('next') || '/account').startsWith('/') && !(qs.get('next') || '').startsWith('//') ? (qs.get('next') || '/account') : '/account';
  const err = t => { msg.className = 'form-msg err'; msg.textContent = t; };
  const ok = t => { msg.className = 'form-msg ok'; msg.textContent = t; };
  const busy = b => form.querySelector('[type=submit]').classList.toggle('is-busy', b);
  ['toSignup', 'toLogin'].forEach(id => { const a = $('#' + id); if (a && qs.get('next')) a.href += '?next=' + encodeURIComponent(next); });
  indexProducts().then(l => { const p = l.find(x => x.category.slug === 'hair') || l[0]; if (p) $('#authArt').outerHTML = art(p); }).catch(() => {});
  const note = $('#authNote');
  if (note && qs.get('verified')) { note.hidden = false; note.textContent = 'Your email is verified. You can sign in now.'; }
  if (note && qs.get('reason') === 'checkout') { note.hidden = false; note.textContent = 'Please sign in or create an account to complete your order. Your cart is saved.'; }

  if (mode === 'login') SWO.auth.ready().then(s => { if (s) location.replace(next); });
  if (mode === 'reset') {
    let ready = false;
    sb.auth.onAuthStateChange((ev, s) => { if (s) ready = true; });
    setTimeout(async () => { const { data } = await sb.auth.getSession(); if (!data.session && !ready) { note.hidden = false; note.className = 'notice err'; note.innerHTML = 'This reset link is invalid or has expired. <a href="/forgot" style="text-decoration:underline">Request a new one</a>.'; } }, 1200);
  }

  form.addEventListener('submit', async e => {
    e.preventDefault(); msg.textContent = '';
    const email = ($('#email') || {}).value?.trim(), pw = ($('#password') || {}).value;
    if ($('#email') && !/^\S+@\S+\.\S+$/.test(email)) return err('Please enter a valid email address.');
    busy(true);
    try {
      if (mode === 'login') {
        if (!pw) return err('Please enter your password.');
        const { error } = await sb.auth.signInWithPassword({ email, password: pw });
        if (error) {
          if (/confirm/i.test(error.message)) {
            err('Please verify your email first. ');
            const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.textContent = 'Resend verification email';
            b.onclick = async () => { const r = await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin + '/login?verified=1' } }); r.error ? err(r.error.message) : ok('Verification email sent. Check your inbox.'); };
            msg.appendChild(b); return;
          }
          return err(/invalid/i.test(error.message) ? 'That email and password don’t match. Please try again.' : error.message);
        }
        location.replace(next);
      }
      if (mode === 'signup') {
        const name = $('#name').value.trim();
        if (!name) return err('Please enter your name.');
        if (!pw || pw.length < 8) return err('Please choose a password of at least 8 characters.');
        const { data, error } = await sb.auth.signUp({ email, password: pw, options: { data: { full_name: name }, emailRedirectTo: location.origin + '/login?verified=1' + (next !== '/account' ? '&next=' + encodeURIComponent(next) : '') } });
        if (error) return err(/registered|exists/i.test(error.message) ? 'An account with this email already exists. Try signing in.' : error.message);
        if (data.session) { toast('Welcome to Shop With Onyx.'); location.replace(next); return; }
        form.innerHTML = `<p class="eyebrow">Almost there</p><h1>Check your <em>inbox</em></h1><p class="muted">We’ve sent a verification link to <strong>${SWO.esc(email)}</strong>. Open it to activate your account, then sign in.</p><a class="btn block" href="/login">Go to sign in</a>`;
      }
      if (mode === 'forgot') {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/reset' });
        if (error) return err(error.message);
        ok('If an account exists for that email, a reset link is on its way.');
      }
      if (mode === 'reset') {
        if (!pw || pw.length < 8) return err('Please choose a password of at least 8 characters.');
        if (pw !== $('#password2').value) return err('The passwords don’t match.');
        const { error } = await sb.auth.updateUser({ password: pw });
        if (error) return err(error.message);
        toast('Your password has been updated.'); setTimeout(() => location.replace('/account'), 900);
      }
    } finally { busy(false); }
  });
})();
