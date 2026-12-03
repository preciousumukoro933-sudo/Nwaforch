(function () {
  const { $, sb, art, indexProducts, toast, esc, CFG } = SWO;
  const qs = new URLSearchParams(location.search);
  const raw = qs.get('next') || '/account';
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/account';
  const note = $('#authNote');
  const say = (el, t, ok) => { el.className = 'form-msg ' + (ok ? 'ok' : 'err'); el.textContent = t; };
  indexProducts().then(l => { const p = l.find(x => x.category.slug === 'hair' && x.images.length) || l[0]; if (p) $('#authArt').outerHTML = art(p); }).catch(() => {});
  if (note && qs.get('reason') === 'checkout') { note.hidden = false; note.textContent = 'Please sign in to complete your order. Your cart is saved.'; }
  const hashErr = new URLSearchParams(location.hash.slice(1)).get('error_description') || qs.get('error_description');
  if (hashErr) { note.hidden = false; note.className = 'notice err'; note.textContent = /expired|invalid/i.test(hashErr) ? 'That sign-in link has expired. Please request a new code below.' : hashErr; }

  // Already signed in (including returning from Google or an email link) → go on.
  SWO.auth.ready().then(s => { if (s) location.replace(next); });
  sb.auth.onAuthStateChange((ev, s) => { if (s && (ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION')) location.replace(next); });

  // Show Google only when it is switched on in Supabase.
  fetch(CFG.supabaseUrl + '/auth/v1/settings', { headers: { apikey: CFG.supabaseKey } }).then(r => r.json()).then(s => {
    if (s && s.external && s.external.google) { $('#googleBtn').hidden = false; $('#orLine').hidden = false; }
  }).catch(() => {});
  $('#googleBtn').onclick = async () => {
    $('#googleBtn').classList.add('is-busy');
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/login?next=' + encodeURIComponent(next) } });
    if (error) { $('#googleBtn').classList.remove('is-busy'); note.hidden = false; note.className = 'notice err'; note.textContent = 'Google sign-in isn’t available right now. Please use your email.'; }
  };

  let email = '';
  async function sendCode(btn) {
    btn && btn.classList.add('is-busy');
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + '/login?next=' + encodeURIComponent(next) } });
    btn && btn.classList.remove('is-busy');
    return error;
  }
  $('#codeForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#msg');
    email = $('#email').value.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return say(m, 'Please enter a valid email address.');
    const error = await sendCode(e.target.querySelector('[type=submit]'));
    if (error) return say(m, /rate|seconds/i.test(error.message) ? 'Please wait a moment before requesting another code.' : error.message);
    $('#codeForm').hidden = true; $('#verifyForm').hidden = false;
    $('#sentTo').innerHTML = `We’ve sent a sign-in code to <strong>${esc(email)}</strong>. Check your inbox (and spam folder).`;
    setTimeout(() => $('#otp').focus(), 50);
  };
  $('#verifyForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#vmsg'); const token = $('#otp').value.replace(/\D/g, '');
    if (token.length < 6) return say(m, 'Please enter the code from your email.');
    const btn = e.target.querySelector('[type=submit]'); btn.classList.add('is-busy');
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
    btn.classList.remove('is-busy');
    if (error) return say(m, /expired|invalid/i.test(error.message) ? 'That code is incorrect or has expired. Request a new one.' : error.message);
    toast('Welcome to Shop With Onyx.'); location.replace(next);
  };
  $('#resend').onclick = async () => { const err = await sendCode(); say($('#vmsg'), err ? (/rate|seconds/i.test(err.message) ? 'Please wait a moment before requesting another code.' : err.message) : 'A new code is on its way.', !err); };
  $('#changeEmail').onclick = () => { $('#verifyForm').hidden = true; $('#codeForm').hidden = false; $('#email').focus(); };

  $('#pwForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#pmsg'); const em = $('#pwEmail').value.trim(), pw = $('#password').value;
    if (!/^\S+@\S+\.\S+$/.test(em) || !pw) return say(m, 'Please enter your email and password.');
    const btn = e.target.querySelector('[type=submit]'); btn.classList.add('is-busy');
    const { error } = await sb.auth.signInWithPassword({ email: em, password: pw });
    btn.classList.remove('is-busy');
    if (error) return say(m, /invalid/i.test(error.message) ? 'That email and password don’t match. Try the email code above instead.' : error.message);
    location.replace(next);
  };
})();
