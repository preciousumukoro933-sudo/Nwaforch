(function () {
  const { $, esc, art, cardHTML, skeletonCards, indexProducts, sb, initReveal, money, on, toast } = SWO;
  $('#bestGrid').innerHTML = skeletonCards(4);
  $('#marqueeTrack').innerHTML = skeletonCards(6);

  function render(list) {
    const books = list.filter(p => p.category.slug === 'books');
    const hair = list.filter(p => p.category.slug === 'hair');
    const byPop = [...list].sort((a, b) => (b.is_bestseller - a.is_bestseller) || (b.popularity - a.popularity));
    const set = (id, p) => { const el = $('#' + id); if (el && p) el.outerHTML = art(p).replace('class="art"', `class="art" id="${id}"`); };
    set('heroArtA', books[0]); set('heroArtB', hair[0] || books[1]);
    set('colBooks', books[1] || books[0]); set('colHair', hair[1] || hair[0]);
    set('hairPromoArt', hair[2] || hair[0]);

    $('#bestGrid').innerHTML = byPop.slice(0, 4).map(cardHTML).join('');
    $('#bestGrid').querySelectorAll('.card').forEach((c, i) => { c.setAttribute('data-reveal', ''); c.dataset.delay = i * 90; });

    const loop = [...list, ...list];
    $('#marqueeTrack').innerHTML = loop.map((p, i) => cardHTML(p).replace('<article class="card"', `<article class="card"${i >= list.length ? ' aria-hidden="true"' : ''}`)).join('');
    $('#marqueeTrack').style.setProperty('--dur', Math.max(30, list.length * 7) + 's');

    $('#bookFeature').innerHTML = books.map((p, i) => `
      <article class="bf" data-reveal>
        <a class="bf-cover img-reveal" href="/product?p=${esc(p.slug)}">${art(p)}</a>
        <div class="bf-text">
          <span class="eyebrow">${String(i + 1).padStart(2, '0')} — ${p.is_bestseller ? 'New release' : 'Book'}</span>
          <h3>${esc(p.name)}</h3>${p.subtitle ? `<p class="bf-sub">${esc(p.subtitle)}</p>` : ''}
          <p class="muted">${esc(p.short_description || '')}</p>
          <div class="bf-acts">${p.amazon_url ? `<a class="btn light" href="${esc(p.amazon_url)}" target="_blank" rel="noopener">Buy on Amazon <span class="arrow">↗</span></a>` : '<span class="badge" style="background:var(--line-dark);color:var(--champagne-soft)">Amazon link coming soon</span>'}<a class="link" href="/product?p=${esc(p.slug)}" style="color:var(--paper)">Read more <span class="arrow">→</span></a></div>
        </div>
      </article>`).join('');
    initReveal();
  }
  function rerenderPrices(list) { $('#bestGrid').innerHTML && render(list); }

  indexProducts().then(list => { render(list); on('currency', () => rerenderPrices(list)); on('wish', () => {}); })
    .catch(() => { $('#bestGrid').innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>We couldn’t load the collection</h3><p class="muted">Please check your connection and refresh.</p></div>'; $('#marqueeTrack').innerHTML = ''; });

  sb.from('reviews').select('name,rating,body,created_at,product:products(name,slug)').eq('approved', true).order('created_at', { ascending: false }).limit(6)
    .then(({ data }) => {
      const r = data || [];
      $('#reviews').innerHTML = r.length ? r.map((x, i) => `<figure class="rev" data-reveal data-delay="${i * 80}"><div class="stars" aria-label="${x.rating} out of 5">${'★'.repeat(x.rating)}<span style="opacity:.25">${'★'.repeat(5 - x.rating)}</span></div><blockquote>“${esc(x.body)}”</blockquote><figcaption><strong>${esc(x.name)}</strong>${x.product ? ` · <a href="/product?p=${esc(x.product.slug)}">${esc(x.product.name)}</a>` : ''}</figcaption></figure>`).join('')
        : '<div class="empty" style="grid-column:1/-1"><h3>Reviews are on their way</h3><p class="muted">Customer reviews will appear here as they are shared.</p><a class="link" href="/shop">Shop the collection <span class="arrow">→</span></a></div>';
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
    msg.className = 'form-msg ok'; msg.textContent = 'You’re on the list. Thank you.'; e.target.reset();
  });
})();
