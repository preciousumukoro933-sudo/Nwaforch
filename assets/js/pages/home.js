(function () {
  const { $, $$, esc, art, photo, cardHTML, skeletonCards, indexProducts, sb, initReveal, initRails, on, DIVISIONS, reduced, buyBlock } = SWO;

  /* hero slider */
  const slides = $$('.slide'), dots = $$('.dots button'); let cur = 0, timer = null;
  function go(i) {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => { s.classList.toggle('is-on', k === cur); s.setAttribute('aria-hidden', String(k !== cur)); const img = s.querySelector('img'); if (k === cur && img.loading === 'lazy') img.loading = 'eager'; });
    dots.forEach((d, k) => { d.setAttribute('aria-selected', String(k === cur)); d.classList.remove('run'); if (k === cur && !reduced) { void d.offsetWidth; d.classList.add('run'); } });
    $('#slideNo').textContent = String(cur + 1).padStart(2, '0');
  }
  function play() { if (reduced) return; clearInterval(timer); timer = setInterval(() => go(cur + 1), 6500); }
  dots.forEach(d => d.onclick = () => { go(+d.dataset.go); play(); });
  const hero = $('.hero'); hero.addEventListener('mouseenter', () => { clearInterval(timer); dots[cur].classList.add('paused'); }); hero.addEventListener('mouseleave', () => { dots[cur].classList.remove('paused'); play(); });
  let sx = null; hero.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  hero.addEventListener('touchend', e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) { go(cur + (dx < 0 ? 1 : -1)); play(); } sx = null; });
  go(0); play();

  /* divisions */
  $('#divGrid').innerHTML = DIVISIONS.map((d, i) => `<a class="div-tile" href="${d.href}" data-reveal data-delay="${i * 90}">
    <div class="dt-ph">${photo(d.img, d.alt)}</div>
    <div class="dt-cap"><span class="dt-n">${d.n}</span><h3>${d.name}</h3><p>${d.blurb}</p><span class="link">Explore <span class="arrow">→</span></span></div></a>`).join('');

  $('#newRail').innerHTML = skeletonCards(5);
  $('#hairGrid').innerHTML = skeletonCards(4);

  function render(list) {
    const books = list.filter(p => p.category.slug === 'books');
    const direct = list.filter(p => p.sale_type === 'direct');
    const hair = list.filter(p => p.category.slug === 'hair');
    const newest = [...direct].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 8);
    $('#newRail').innerHTML = newest.map(cardHTML).join('');
    $('#hairGrid').innerHTML = [...hair].sort((a, b) => (b.is_featured - a.is_featured) || (b.popularity - a.popularity)).slice(0, 4).map(cardHTML).join('');
    const best = [...list].filter(p => p.is_bestseller).sort((a, b) => b.popularity - a.popularity);
    const loop = [...best, ...best];
    $('#bestTrack').innerHTML = loop.map((p, i) => cardHTML(p).replace('<article class="card"', `<article class="card"${i >= best.length ? ' aria-hidden="true"' : ''}`)).join('');
    $('#bestTrack').style.setProperty('--dur', Math.max(28, best.length * 8) + 's');
    $('#bookRow').innerHTML = books.sort((a, b) => (a.release_status === 'coming_soon') - (b.release_status === 'coming_soon') || b.popularity - a.popularity).map((p, i) => `
      <article class="book" data-reveal data-delay="${i * 100}">
        <a class="book-cover" href="/product?p=${esc(p.slug)}">${art(p)}</a>
        <div class="book-info"><h3>${esc(p.name)}</h3>${p.subtitle ? `<p class="it">${esc(p.subtitle)}</p>` : ''}<p class="muted">${esc(p.short_description || '')}</p>
          <div class="book-acts">${buyBlock(p).replace('class="btn"', 'class="btn light sm"').replace('class="btn" disabled', 'class="btn sm outline-light" disabled')}<a class="link" href="/product?p=${esc(p.slug)}" style="color:#fff">Details</a></div></div>
      </article>`).join('');
    initReveal(); initRails();
  }
  indexProducts().then(l => { render(l); on('currency', () => render(l)); })
    .catch(() => { $('#newRail').innerHTML = '<div class="empty" style="width:100%"><h3>We couldn’t load the collection</h3><p class="muted">Please check your connection and refresh.</p></div>'; $('#hairGrid').innerHTML = ''; });

  sb.from('reviews').select('name,rating,body,created_at,product:products(name,slug)').eq('approved', true).order('created_at', { ascending: false }).limit(6)
    .then(({ data }) => {
      const r = data || [];
      $('#reviews').innerHTML = r.length ? r.map((x, i) => `<figure class="rev" data-reveal data-delay="${i * 80}"><div class="stars" aria-label="${x.rating} out of 5">${'★'.repeat(x.rating)}<span style="opacity:.25">${'★'.repeat(5 - x.rating)}</span></div><blockquote>“${esc(x.body)}”</blockquote><figcaption><b>${esc(x.name)}</b>${x.product ? `<a href="/product?p=${esc(x.product.slug)}">${esc(x.product.name)}</a>` : ''}</figcaption></figure>`).join('')
        : '<div class="empty" style="grid-column:1/-1;background:#fff"><h3>Reviews are on their way</h3><p class="muted">Customer reviews will appear here as they are shared.</p><a class="link" href="/shop">Shop the collection</a></div>';
      initReveal();
    });

  $('#nlForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#nlEmail').value.trim(), msg = $('#nlMsg'), btn = e.target.querySelector('button');
    if (!/^\S+@\S+\.\S+$/.test(email)) { msg.className = 'form-msg err'; msg.textContent = 'Please enter a valid email address.'; return; }
    btn.classList.add('is-busy');
    const { error } = await sb.from('newsletter_subscribers').insert({ email: email.toLowerCase() });
    btn.classList.remove('is-busy');
    if (error && !/duplicate|unique/i.test(error.message)) { msg.className = 'form-msg err'; msg.textContent = 'Something went wrong. Please try again.'; return; }
    msg.className = 'form-msg ok'; msg.textContent = 'Welcome to the Onyx circle.'; e.target.reset();
  });
})();
