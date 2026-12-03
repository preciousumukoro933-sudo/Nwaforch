(function () {
  const { $, $$, sb, art, indexProducts, toast, esc, CFG } = SWO;
  const qs = new URLSearchParams(location.search);
  const raw = qs.get('next') || '/account';
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/account';
  const back = location.origin + '/login?next=' + encodeURIComponent(next);
  const note = $('#authNote');
  const say = (el, t, ok) => { el.className = 'form-msg ' + (ok ? 'ok' : 'err'); el.textContent = t; };
  const showNote = (t, err) => { note.hidden = false; note.className = 'notice' + (err ? ' err' : ''); note.textContent = t; };
  indexProducts().then(l => { const p = l.find(x => x.category.slug === 'hair' && x.images.length) || l[0]; if (p) $('#authArt').outerHTML = art(p); }).catch(() => {});
  if (qs.get('reason') === 'checkout') showNote('Please sign in to complete your order. Your cart is saved.');
  const hashErr = new URLSearchParams(location.hash.slice(1)).get('error_description') || qs.get('error_description');
  if (hashErr) showNote(/expired|invalid/i.test(hashErr) ? 'That link has expired. Enter your email for a new code.' : hashErr, true);

  SWO.auth.ready().then(s => { if (s) location.replace(next); });
  sb.auth.onAuthStateChange((ev, s) => { if (s && ev === 'SIGNED_IN') location.replace(next); });

  /* tabs */
  let mode = qs.get('mode') === 'signup' ? 'up' : 'in';
  function setMode(m) {
    mode = m; const up = m === 'up';
    $('#tabIn').setAttribute('aria-selected', !up); $('#tabUp').setAttribute('aria-selected', up);
    $('#ttl').textContent = up ? 'Create your account' : 'Welcome back';
    $('#sub').textContent = up ? 'Just your name and email. We’ll send a 6-digit code to confirm it’s you.' : 'Enter your email and we’ll send you a 6-digit code. No password needed.';
    $('#nameField').hidden = !up; $('#pwAlt').hidden = up;
    $('#gTxt').textContent = up ? 'Sign up with Google' : 'Continue with Google';
    $('#switchLine').innerHTML = up ? 'Already have an account? <button type="button" class="link" data-go="in">Sign in</button>' : 'New to Shop With Onyx? <button type="button" class="link" data-go="up">Create an account</button>';
    $('#msg').textContent = ''; showStep('email');
  }
  $('#tabIn').onclick = () => setMode('in'); $('#tabUp').onclick = () => setMode('up');
  $('#authBox').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) setMode(g.dataset.go); });
  function showStep(s) { $('#stepEmail').hidden = s !== 'email'; $('#stepCode').hidden = s !== 'code'; }
  setMode(mode);

  /* Google (shown only when enabled in Supabase) */
  fetch(CFG.supabaseUrl + '/auth/v1/settings', { headers: { apikey: CFG.supabaseKey } }).then(r => r.json()).then(s => {
    if (s && s.external && s.external.google) { $('#googleBtn').hidden = false; $('#orLine').hidden = false; }
  }).catch(() => {});
  $('#googleBtn').onclick = async () => {
    $('#googleBtn').classList.add('is-busy');
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back } });
    if (error) { $('#googleBtn').classList.remove('is-busy'); showNote('Google sign-in isn’t available right now. Please use your email.', true); }
  };

  /* email → code */
  let email = '', fullName = '', wait = 0, tick;
  function startTimer() {
    wait = 60; $('#resend').disabled = true; clearInterval(tick);
    tick = setInterval(() => { wait--; $('#timer').textContent = wait > 0 ? `in ${wait}s` : ''; if (wait <= 0) { clearInterval(tick); $('#resend').disabled = false; } }, 1000);
  }
  async function sendCode() {
    const opts = { shouldCreateUser: mode === 'up', emailRedirectTo: back };
    if (mode === 'up') opts.data = { full_name: fullName };
    return (await sb.auth.signInWithOtp({ email, options: opts })).error;
  }
  const friendly = m => /signups? not allowed|not found|user/i.test(m) && mode === 'in' ? 'We couldn’t find an account with that email. Tap “Create account” to make one.' : /rate|seconds|security purposes/i.test(m) ? 'Please wait a minute before asking for another code.' : m;
  $('#codeForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#msg');
    email = $('#email').value.trim().toLowerCase(); fullName = $('#name').value.trim();
    if (mode === 'up' && fullName.length < 2) return say(m, 'Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return say(m, 'Please enter a valid email address.');
    const b = $('#sendBtn'); b.classList.add('is-busy');
    const error = await sendCode(); b.classList.remove('is-busy');
    if (error) return say(m, friendly(error.message));
    $('#sentTo').innerHTML = `We sent a 6-digit code to <strong>${esc(email)}</strong>. It may take a minute — check spam too.`;
    showStep('code'); startTimer(); clearBoxes(); setTimeout(() => boxes[0].focus(), 50);
  };
  $('#backBtn').onclick = () => showStep('email');
  $('#resend').onclick = async () => { const err = await sendCode(); say($('#vmsg'), err ? friendly(err.message) : 'A new code is on its way.', !err); if (!err) startTimer(); };

  /* 6 code boxes */
  const boxes = $$('#otpBoxes input');
  const clearBoxes = () => boxes.forEach(b => (b.value = ''));
  const code = () => boxes.map(b => b.value).join('');
  boxes.forEach((b, i) => {
    b.addEventListener('input', () => {
      const v = b.value.replace(/\D/g, '');
      if (v.length > 1) { fill(v, i); return; }
      b.value = v; if (v && i < 5) boxes[i + 1].focus();
      if (code().length === 6) $('#verifyForm').requestSubmit();
    });
    b.addEventListener('keydown', e => { if (e.key === 'Backspace' && !b.value && i > 0) { boxes[i - 1].focus(); boxes[i - 1].value = ''; } if (e.key === 'ArrowLeft' && i > 0) boxes[i - 1].focus(); if (e.key === 'ArrowRight' && i < 5) boxes[i + 1].focus(); });
    b.addEventListener('paste', e => { e.preventDefault(); fill((e.clipboardData.getData('text') || '').replace(/\D/g, ''), 0); });
  });
  function fill(digits, from) {
    digits.slice(0, 6 - from).split('').forEach((d, k) => (boxes[from + k].value = d));
    const last = Math.min(5, from + digits.length); boxes[last].focus();
    if (code().length === 6) $('#verifyForm').requestSubmit();
  }
  let verifying = false;
  $('#verifyForm').onsubmit = async e => {
    e.preventDefault(); if (verifying) return; const m = $('#vmsg'); const token = code();
    if (token.length < 6) return say(m, 'Please enter all 6 digits.');
    verifying = true; const btn = e.target.querySelector('[type=submit]'); btn.classList.add('is-busy');
    let { error } = await sb.auth.verifyOtp({ email, token, type: 'email' });
    if (error && mode === 'up') ({ error } = await sb.auth.verifyOtp({ email, token, type: 'signup' }));
    btn.classList.remove('is-busy'); verifying = false;
    if (error) { clearBoxes(); boxes[0].focus(); return say(m, /expired|invalid/i.test(error.message) ? 'That code is wrong or has expired. Try again or resend.' : error.message); }
    toast(mode === 'up' ? 'Welcome to Shop With Onyx!' : 'Welcome back.'); location.replace(next);
  };

  /* password fallback */
  $('#pwForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#pmsg'); const em = $('#pwEmail').value.trim(), pw = $('#password').value;
    if (!/^\S+@\S+\.\S+$/.test(em) || !pw) return say(m, 'Please enter your email and password.');
    const btn = e.target.querySelector('[type=submit]'); btn.classList.add('is-busy');
    const { error } = await sb.auth.signInWithPassword({ email: em, password: pw });
    btn.classList.remove('is-busy');
    if (error) return say(m, /invalid/i.test(error.message) ? 'Email and password don’t match. Use the email code instead.' : error.message);
    location.replace(next);
  };
})();
