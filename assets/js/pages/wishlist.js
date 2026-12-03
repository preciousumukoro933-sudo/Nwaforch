(function () {
  const { $, $$, esc, indexProducts, cardHTML, skeletonCards, wish, cart, auth, on, initReveal } = SWO;
  $('#wl').innerHTML = skeletonCards(4);
  let all = [];
  function render() {
    const u = auth.user();
    $('#wlNote').innerHTML = u ? 'Your wishlist is saved to your account.' : 'Saved on this device. <a class="link" href="/login?next=/wishlist">Sign in</a> to keep your wishlist in your account.';
    const list = all.filter(p => wish.has(p.id));
    $('#wl').innerHTML = list.length ? list.map(p => cardHTML(p).replace('<div class="meta">', `<div class="meta">`) + '').join('')
      : '<div class="empty" style="grid-column:1/-1"><h3>Your wishlist is empty</h3><p class="muted">Tap the heart on any product to add it to your wishlist.</p><a class="btn sm" href="/shop">Explore the collection</a></div>';
    $$('#wl .card').forEach(c => {
      const p = all.find(x => x.id === c.dataset.id);
      const bar = document.createElement('div'); bar.style.cssText = 'display:flex;gap:16px;margin-top:10px';
      if (p.sale_type === 'direct' && SWO.stockOf(p) > 0) bar.innerHTML = SWO.hasVariants(p) ? `<a class="link" href="/product?p=${esc(p.slug)}">Choose ${esc((p.option_name || 'option').toLowerCase())}</a>` : '<button class="link" data-move>Move to cart</button>';
      bar.innerHTML += '<button class="link" data-remove style="color:var(--stone)">Remove</button>';
      c.querySelector('.meta').appendChild(bar);
      const mv = bar.querySelector('[data-move]'); if (mv) mv.onclick = async () => { await cart.add(p.id, 1, c); await wish.toggle(p.id); };
      bar.querySelector('[data-remove]').onclick = () => wish.toggle(p.id);
    });
    initReveal($('#wl'));
  }
  Promise.all([indexProducts(), auth.ready()]).then(([l]) => { all = l; render(); on('wish', render); on('auth', render); on('currency', render); })
    .catch(() => { $('#wl').innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>We couldn’t load your saved items</h3></div>'; });
})();
