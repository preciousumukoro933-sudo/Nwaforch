(function () {
  const { $, $$, esc, cardHTML, skeletonCards, indexProducts, priceOf, initReveal, on } = SWO;
  const qs = new URLSearchParams(location.search);
  const state = { cat: qs.get('c') || '', q: qs.get('q') || '', sort: qs.get('sort') || 'new', stock: qs.get('stock') === '1' };
  const COPY = { '': ['Shop all', 'Hair care essentials and books, brought together in one place.', 'Shop'], books: ['Books', 'Writing on faith, finance and personal growth. Sold through Amazon.', 'Books'], hair: ['Hair & wigs', 'Braids, wigs, bundles and hair care, chosen with care.', 'Hair & wigs'] };
  let all = [];
  $('#q').value = state.q; $('#sort').value = state.sort; $('#inStock').checked = state.stock;
  $('#grid').innerHTML = skeletonCards(8);

  function sync() {
    const p = new URLSearchParams();
    if (state.cat) p.set('c', state.cat); if (state.q) p.set('q', state.q); if (state.sort !== 'new') p.set('sort', state.sort); if (state.stock) p.set('stock', '1');
    history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : ''));
  }
  function render() {
    const [t, b, c] = COPY[state.cat] || COPY[''];
    $('#shopTitle').innerHTML = t; $('#shopBlurb').textContent = b; $('#crumbHere').textContent = c;
    $$('.chip').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.cat === state.cat)));
    const q = state.q.toLowerCase();
    let list = all.filter(p => (!state.cat || p.category.slug === state.cat)
      && (!q || [p.name, p.subtitle, p.short_description, p.category.name].join(' ').toLowerCase().includes(q))
      && (!state.stock || (p.sale_type === 'amazon' ? (!!p.amazon_url && p.release_status !== 'coming_soon') : SWO.stockOf(p) > 0)));
    const pv = p => { const v = priceOf(p); return v === null ? null : v; };
    const cmp = {
      new: (a, b) => new Date(b.created_at) - new Date(a.created_at),
      popular: (a, b) => (b.is_bestseller - a.is_bestseller) || (b.popularity - a.popularity),
      'price-asc': (a, b) => (pv(a) ?? Infinity) - (pv(b) ?? Infinity),
      'price-desc': (a, b) => (pv(b) ?? -Infinity) - (pv(a) ?? -Infinity)
    }[state.sort];
    list = [...list].sort(cmp);
    $('#count').textContent = `${list.length} ${list.length === 1 ? 'product' : 'products'}`;
    $('#grid').innerHTML = list.length ? list.map(cardHTML).join('')
      : `<div class="empty" style="grid-column:1/-1"><h3>Nothing matches yet</h3><p class="muted">Try a different search or clear your filters.</p><button class="btn sm ghost" id="clearF">Clear filters</button></div>`;
    $$('#grid .card').forEach((c, i) => { c.setAttribute('data-reveal', ''); c.dataset.delay = (i % 4) * 70; });
    const cl = $('#clearF'); if (cl) cl.onclick = () => { Object.assign(state, { cat: '', q: '', stock: false }); $('#q').value = ''; $('#inStock').checked = false; sync(); render(); };
    initReveal($('#grid'));
  }
  $$('.chip').forEach(b => b.onclick = () => { state.cat = b.dataset.cat; sync(); render(); });
  let t; $('#q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value.trim(); sync(); render(); }, 180); });
  $('#sort').onchange = e => { state.sort = e.target.value; sync(); render(); };
  $('#inStock').onchange = e => { state.stock = e.target.checked; sync(); render(); };
  on('currency', () => all.length && render());
  indexProducts().then(l => {
    all = l; render();
    const seen = SWO.recent.ids().map(id => l.find(x => x.id === id)).filter(Boolean).slice(0, 4);
    if (seen.length) { $('#recentSec').hidden = false; $('#recentGrid').innerHTML = seen.map(cardHTML).join(''); }
  })
    .catch(() => { $('#grid').innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>We couldn’t load the collection</h3><p class="muted">Please check your connection and refresh the page.</p></div>'; });
})();
