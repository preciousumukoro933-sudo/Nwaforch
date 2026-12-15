(function () {
  const { $, $$, esc, art, photo, cardHTML, skeletonCards, indexProducts, sb, initReveal, on, DIVISIONS, reduced, buyBlock } = SWO;

  /* welcome typewriter */
  (function () {
    const el = $('#tw'); if (!el) return;
    const lines = ['Welcome to Shop With Onyx', 'Books worth keeping.', 'Beauty you’ll love.', 'Advice that helps you grow.'];
    if (reduced) { el.textContent = lines[0]; return; }
    let li = 0, ci = 0, del = false;
    (function tick() {
      const t = lines[li];
      ci += del ? -1 : 1; el.textContent = t.slice(0, ci);
      let wait = del ? 35 : 75;
      if (!del && ci === t.length) { del = true; wait = li === 0 ? 3200 : 2200; }
      else if (del && ci === 0) { del = false; li = (li + 1) % lines.length; wait = 400; }
      setTimeout(tick, wait);
    })();
  })();

  /* divisions: vertical list */
  $('#divGrid').innerHTML = DIVISIONS.map((d, i) => `<a class="div-row dv-${d.key}" href="${d.href}" data-reveal data-delay="${i * 80}">
    <div class="dr-ph">${photo(d.img.replace('w=1200', 'w=700'), d.alt)}</div>
    <div class="dr-txt"><span class="dt-n">${String(i + 1).padStart(2, '0')}</span><h3>${d.name}</h3><p>${d.blurb}</p><span class="dr-cta">${d.cta}</span></div>
    <span class="dr-go" aria-hidden="true">→</span></a>`).join('');

  $('#newTrack').innerHTML = skeletonCards(6); if ($('#newTrack2')) $('#newTrack2').innerHTML = skeletonCards(6);
  

  let mix = null;
  function render(list) {
    const books = list.filter(p => p.category.slug === 'books');
    const hair = list.filter(p => p.category.slug === 'hair');
    // Moving products: a fresh mix every visit, and never the same first product as last time
    const pool = [...list].filter(p => p.category.slug !== 'books' && p.release_status !== 'coming_soon');
    if (!mix) {
      let last = ''; try { last = localStorage.getItem('swo_first_seen') || ''; } catch {}
      mix = [...pool]; for (let i = mix.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mix[i], mix[j]] = [mix[j], mix[i]]; }
      const withPhoto = mix.findIndex(p => p.id !== last && p.images && p.images.length);
      if (withPhoto > 0) mix.unshift(mix.splice(withPhoto, 1)[0]);
      try { if (mix[0]) localStorage.setItem('swo_first_seen', mix[0].id); } catch {}
    }
    const newest = mix.filter(p => pool.includes(p)).slice(0, 28);
    const rowA = newest.filter((_, i) => i % 2 === 0), rowB = newest.filter((_, i) => i % 2 === 1);
    const fill = (id, row) => { const el = $(id); if (!el) return; if (!row.length) { el.closest('.mq-wrap, .marquee').hidden = true; return; }
      const reps = Math.max(1, Math.ceil(7 / row.length)), set = Array.from({ length: reps }, () => row).flat(), loop = [...set, ...set];
      el.innerHTML = loop.map((p, i) => cardHTML(p).replace('<article class="card"', `<article class="card"${i >= row.length ? ' aria-hidden="true"' : ''}`)).join(''); };
    fill('#newTrack', rowA); fill('#newTrack2', rowB);
    const sortedBooks = books.sort((a, b) => (a.release_status === 'coming_soon') - (b.release_status === 'coming_soon') || b.popularity - a.popularity);
    const bookCard = (p, hidden) => `<article class="book"${hidden ? ' aria-hidden="true"' : ''}>
        <a class="book-cover" href="/product?p=${esc(p.slug)}"${hidden ? ' tabindex="-1"' : ''}>${art(p)}</a>
        <div class="book-info"><h3>${esc(p.name)}</h3><p class="it">${esc(p.subtitle || (p.release_status === 'coming_soon' ? 'Coming soon' : ''))}</p>
          <div class="book-acts">${buyBlock(p).replace('class="btn"', 'class="btn light sm"').replace('class="btn" disabled', 'class="btn sm" disabled')}<a class="link" href="/product?p=${esc(p.slug)}" style="color:#fff"${hidden ? ' tabindex="-1"' : ''}>Details</a></div></div>
      </article>`;
    if (sortedBooks.length) { // each book shown once, no scrolling
      $('#bookRow').innerHTML = sortedBooks.map(p => bookCard(p, false)).join('');
      $('#bookMarquee').classList.add('still');
    }
    initReveal();
  }
  indexProducts().then(l => { render(l); on('currency', () => render(l)); })
    .catch(() => { $('#newTrack').innerHTML = '<div class="empty" style="width:90vw"><h3>We couldn’t load the collection</h3><p class="muted">Please check your connection and refresh.</p></div>'; });

  $('#nlForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#nlEmail').value.trim(), msg = $('#nlMsg'), btn = e.target.querySelector('button');
    if (!/^\S+@\S+\.\S+$/.test(email)) { msg.className = 'form-msg err'; msg.textContent = 'Please enter a valid email address.'; return; }
    btn.classList.add('is-busy');
    const { error } = await sb.from('newsletter_subscribers').insert({ email: email.toLowerCase() });
    btn.classList.remove('is-busy');
    if (error && !/duplicate|unique/i.test(error.message)) { msg.className = 'form-msg err'; msg.textContent = 'Something went wrong. Please try again.'; return; }
    msg.className = 'form-msg ok'; msg.textContent = 'You’re in! We’ll be in touch.'; e.target.reset();
  });

  /* ---------- Word for today: small pop-up, once per word ---------- */
  (async () => {
    const today = new Date().toLocaleDateString('en-CA');
    const { data } = await sb.from('daily_words').select('id,publish_on,title,body').lte('publish_on', today).order('publish_on', { ascending: false }).limit(1);
    const w = data && data[0]; if (!w) return;
    const band = $('#wordBand'); if (band) { band.innerHTML = `<a class="word-band" href="/word"><span class="wb-ic" aria-hidden="true">✨</span><div><small>Word for today</small><b>${esc(w.title)}</b></div><span class="wb-go">Read →</span></a>`; band.hidden = false; }
    let seen = ''; try { seen = localStorage.getItem('swo_word_seen') || ''; } catch {}
    if (seen === w.id) return;
    await new Promise(r => setTimeout(r, 2500));
    const el = document.createElement('aside'); el.className = 'word-pop'; el.setAttribute('aria-label', 'Word for today');
    el.innerHTML = `<button class="word-x" type="button" aria-label="Close">×</button><p class="word-eye">✨ Word for today</p><b>${esc(w.title)}</b><span>${esc(w.body.slice(0, 120))}${w.body.length > 120 ? '…' : ''}</span><a class="btn sm" href="/word">Read today’s word →</a>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
    const done = () => { try { localStorage.setItem('swo_word_seen', w.id); } catch {} el.classList.remove('in'); setTimeout(() => el.remove(), 400); };
    el.querySelector('.word-x').onclick = done; el.querySelector('a').addEventListener('click', () => { try { localStorage.setItem('swo_word_seen', w.id); } catch {} });
  })();
})();
