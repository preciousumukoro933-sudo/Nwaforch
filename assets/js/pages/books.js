(function () {
  const { $, esc, art, buyBlock, indexProducts, initReveal, wish } = SWO;
  indexProducts().then(list => {
    const books = list.filter(p => p.category.slug === 'books').sort((a, b) => (a.release_status === 'coming_soon') - (b.release_status === 'coming_soon') || b.popularity - a.popularity);
    $('#pubList').innerHTML = books.length ? books.map(p => `
      <article class="pub" data-reveal>
        <a class="pub-cover img-reveal" href="/product?p=${esc(p.slug)}">${art(p)}</a>
        <div class="pub-txt">
          <span class="eyebrow">${p.release_status === 'coming_soon' ? 'Coming soon · Pre-order now' : 'Available on Amazon'}</span>
          <h2>${esc(p.name)}</h2>${p.subtitle ? `<p class="it">${esc(p.subtitle)}</p>` : ''}
          <p class="lede">${esc(p.short_description || '')}</p>
          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">${buyBlock(p)}<a class="btn ghost" href="/product?p=${esc(p.slug)}">Read more</a><button class="btn ghost heart-btn" data-wish="${p.id}">${wish.has(p.id) ? 'Saved to wishlist' : 'Add to wishlist'}</button></div>
        </div>
      </article>`).join('') : '<div class="empty"><h3>Books coming soon</h3></div>';
    initReveal();
  }).catch(() => { $('#pubList').innerHTML = '<div class="empty"><h3>We couldn’t load the books</h3><p class="muted">Please refresh the page.</p></div>'; });
})();
