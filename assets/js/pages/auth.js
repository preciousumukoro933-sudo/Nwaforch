(function () {
  const { $, $$, sb, toast, esc, CFG } = SWO;
  const qs = new URLSearchParams(location.search);
  const raw = qs.get('next') || '/account';
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/account';
  const here = p => location.origin + '/login?' + p + '&next=' + encodeURIComponent(next);
  const note = $('#authNote');
  const say = (el, t, ok) => { el.className = 'form-msg ' + (ok ? 'ok' : 'err'); el.textContent = t; };
  const showNote = (t, err) => { note.hidden = !t; note.className = 'notice' + (err ? ' err' : ''); note.textContent = t || ''; };
  const validEmail = e => /^\S+@\S+\.\S+$/.test(e);
  const busy = (form, on) => form.querySelector('[type=submit]').classList.toggle('is-busy', on);

  const hash = new URLSearchParams(location.hash.slice(1));
  let recovering = hash.get('type') === 'recovery';
  let flowActive = false;
  if (qs.get('reason') === 'checkout') showNote('Please sign in to complete your order. Your cart is saved.');
  const hErr = hash.get('error_description') || qs.get('error_description');
  if (hErr) showNote(/expired|invalid/i.test(hErr) ? 'That link has expired. Please request a new code.' : hErr, true);

  /* steps */
  function show(step) {
    $$('.step').forEach(s => (s.hidden = s.id !== step));
    const tab = step === 'stepUp' || step === 'stepVerify' ? 'up' : 'in';
    $('#tabs').hidden = step === 'stepForgot' || step === 'stepReset';
    $('#tabIn').setAttribute('aria-selected', tab === 'in'); $('#tabUp').setAttribute('aria-selected', tab === 'up');
    const f = $('#' + step + ' input:not([hidden])'); if (f && matchMedia('(pointer:fine)').matches) setTimeout(() => f.focus(), 30);
  }
  const go = { in: 'stepIn', up: 'stepUp', forgot: 'stepForgot' };
  $('#tabIn').onclick = () => show('stepIn'); $('#tabUp').onclick = () => show('stepUp');
  $('#toForgot').onclick = () => { $('#fgEmail').value = $('#inEmail').value; show('stepForgot'); };
  $('#authBox').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { showNote(''); show(go[g.dataset.go]); } });
  show(recovering ? 'stepReset' : go[{ signup: 'up', forgot: 'forgot' }[qs.get('mode')] || 'in']);

  /* already signed in → continue (unless resetting a password) */
  SWO.auth.ready().then(s => { if (s && !recovering) location.replace(next); });
  sb.auth.onAuthStateChange((ev, s) => {
    if (ev === 'PASSWORD_RECOVERY') { recovering = true; $('#rsCode').hidden = true; $('#rsResendLine').hidden = true; $('#resetTo').textContent = 'Choose a new password for your account.'; show('stepReset'); }
    else if (ev === 'SIGNED_IN' && s && !recovering && !flowActive) location.replace(next);
  });

  /* show/hide password */
  $$('.pw-eye').forEach(b => b.onclick = () => { const i = b.previousElementSibling; const sh = i.type === 'password'; i.type = sh ? 'text' : 'password'; b.textContent = sh ? 'Hide' : 'Show'; b.setAttribute('aria-label', sh ? 'Hide password' : 'Show password'); });

  /* Google, shown only when switched on in Supabase */
  fetch(CFG.supabaseUrl + '/auth/v1/settings', { headers: { apikey: CFG.supabaseKey } }).then(r => r.json()).then(s => {
    if (s && s.external && s.external.google) $$('.gBtn,.or').forEach(el => (el.hidden = false));
  }).catch(() => {});
  $$('.gBtn').forEach(b => b.onclick = async () => {
    b.classList.add('is-busy');
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/login?next=' + encodeURIComponent(next) } });
    if (error) { b.classList.remove('is-busy'); showNote('Google sign-in isn’t available right now. Please use your email.', true); }
  });

  /* code boxes */
  function codeBoxes(wrap, onFull) {
    const boxes = $$('input', wrap);
    const fill = (d, from) => { d.slice(0, 6 - from).split('').forEach((c, k) => (boxes[from + k].value = c)); boxes[Math.min(5, from + d.length)].focus(); if (val().length === 6) onFull(); };
    const val = () => boxes.map(b => b.value).join('');
    boxes.forEach((b, i) => {
      b.addEventListener('input', () => { const v = b.value.replace(/\D/g, ''); if (v.length > 1) return fill(v, i); b.value = v; if (v && i < 5) boxes[i + 1].focus(); if (val().length === 6) onFull(); });
      b.addEventListener('keydown', e => { if (e.key === 'Backspace' && !b.value && i > 0) { boxes[i - 1].value = ''; boxes[i - 1].focus(); } });
      b.addEventListener('paste', e => { e.preventDefault(); fill((e.clipboardData.getData('text') || '').replace(/\D/g, ''), 0); });
    });
    return { val, clear: () => { boxes.forEach(b => (b.value = '')); boxes[0].focus(); } };
  }
  function cooldown(btn) {
    let w = 60; const t = btn.parentElement.querySelector('.timer'); btn.disabled = true;
    const id = setInterval(() => { w--; t.textContent = w > 0 ? `in ${w}s` : ''; if (w <= 0) { clearInterval(id); btn.disabled = false; } }, 1000);
  }
  const rateMsg = m => /rate|seconds|security purposes/i.test(m) ? 'Please wait a minute before asking for another code.' : m;

  /* ---- sign in ---- */
  let email = '';
  $('#inForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#inMsg'); const em = $('#inEmail').value.trim().toLowerCase(), pw = $('#inPw').value;
    if (!validEmail(em)) return say(m, 'Please enter a valid email address.');
    if (!pw) return say(m, 'Please enter your password.');
    busy(e.target, true); const { error } = await sb.auth.signInWithPassword({ email: em, password: pw }); busy(e.target, false);
    if (!error) { toast('Welcome back.'); return location.replace(next); }
    if (/not confirmed/i.test(error.message)) { email = em; await sb.auth.resend({ type: 'signup', email }); return openVerify('Your email isn’t verified yet. We’ve sent a new code to'); }
    say(m, /invalid/i.test(error.message) ? 'Incorrect email or password.' : error.message);
  };

  /* ---- create account ---- */
  $('#upForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#upMsg');
    const name = $('#upName').value.trim(), em = $('#upEmail').value.trim().toLowerCase(), pw = $('#upPw').value;
    if (name.length < 2) return say(m, 'Please enter your full name.');
    if (!validEmail(em)) return say(m, 'Please enter a valid email address.');
    if (pw.length < 8) return say(m, 'Password must be at least 8 characters.');
    flowActive = true; busy(e.target, true);
    const { data, error } = await sb.auth.signUp({ email: em, password: pw, options: { data: { full_name: name }, emailRedirectTo: location.origin + '/login?next=' + encodeURIComponent(next) } });
    busy(e.target, false);
    if (error) { flowActive = false; return say(m, /already|registered/i.test(error.message) ? 'An account with this email already exists. Please sign in.' : rateMsg(error.message)); }
    if (data.user && Array.isArray(data.user.identities) && !data.user.identities.length) { flowActive = false; return say(m, 'An account with this email already exists. Please sign in.'); }
    if (data.session) { toast('Welcome to Shop With Onyx!'); return location.replace(next); }
    email = em; openVerify('We sent a 6-digit code to');
  };
  function openVerify(lead) { $('#verifyTo').innerHTML = `${lead} <strong>${esc(email)}</strong>. Enter it below to verify your email.`; show('stepVerify'); vBoxes.clear(); cooldown($('#resendV')); }
  const vBoxes = codeBoxes($('#stepVerify .otp-boxes'), () => $('#verifyForm').requestSubmit());
  let vBusy = false;
  $('#verifyForm').onsubmit = async e => {
    e.preventDefault(); if (vBusy) return; const m = $('#vMsg'); const token = vBoxes.val();
    if (token.length < 6) return say(m, 'Please enter all 6 digits.');
    vBusy = true; flowActive = true; busy(e.target, true);
    const { error } = await sb.auth.verifyOtp({ email, token, type: 'signup' });
    busy(e.target, false); vBusy = false;
    if (error) { flowActive = false; vBoxes.clear(); return say(m, /expired|invalid/i.test(error.message) ? 'That code is wrong or has expired. Try again or resend.' : error.message); }
    toast('Email verified. Welcome to Shop With Onyx!'); location.replace(next);
  };
  $('#resendV').onclick = async () => { const { error } = await sb.auth.resend({ type: 'signup', email }); say($('#vMsg'), error ? rateMsg(error.message) : 'A new code is on its way.', !error); if (!error) cooldown($('#resendV')); };

  /* ---- forgot / reset password ---- */
  $('#fgForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#fgMsg'); const em = $('#fgEmail').value.trim().toLowerCase();
    if (!validEmail(em)) return say(m, 'Please enter a valid email address.');
    busy(e.target, true); const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: here('mode=forgot') }); busy(e.target, false);
    if (error) return say(m, rateMsg(error.message));
    email = em; $('#rsCode').hidden = false; $('#rsResendLine').hidden = false;
    $('#resetTo').innerHTML = `If an account exists for <strong>${esc(em)}</strong>, we’ve sent a 6-digit code. Enter it with your new password.`;
    show('stepReset'); rBoxes.clear(); cooldown($('#resendR'));
  };
  const rBoxes = codeBoxes($('#rsCode .otp-boxes'), () => $('#rsPw').focus());
  $('#rsForm').onsubmit = async e => {
    e.preventDefault(); const m = $('#rsMsg'); const pw = $('#rsPw').value;
    if (!recovering && rBoxes.val().length < 6) return say(m, 'Please enter the 6-digit code from your email.');
    if (pw.length < 8) return say(m, 'Password must be at least 8 characters.');
    flowActive = true; busy(e.target, true);
    if (!recovering) {
      const { error } = await sb.auth.verifyOtp({ email, token: rBoxes.val(), type: 'recovery' });
      if (error) { busy(e.target, false); flowActive = false; rBoxes.clear(); return say(m, /expired|invalid/i.test(error.message) ? 'That code is wrong or has expired.' : error.message); }
    }
    const { error } = await sb.auth.updateUser({ password: pw });
    busy(e.target, false);
    if (error) { flowActive = false; return say(m, /different|same/i.test(error.message) ? 'Please choose a password you haven’t used before.' : error.message); }
    toast('Password updated. You’re signed in.'); location.replace(next);
  };
  $('#resendR').onclick = async () => { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: here('mode=forgot') }); say($('#rsMsg'), error ? rateMsg(error.message) : 'A new code is on its way.', !error); if (!error) cooldown($('#resendR')); };
})();
