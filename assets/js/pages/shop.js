(function () {
  const { $, $$, esc, cardHTML, skeletonCards, indexProducts, priceOf, initReveal, on } = SWO;
  const qs = new URLSearchParams(location.search);
  const state = { cat: qs.get('c') || '', q: qs.get('q') || '', sort: qs.get('sort') || 'new', stock: qs.get('stock') === '1' };
  const COPY = {
    '': ['Shop all', 'Hair, beaded lace, bags, shoes and books, all in one place.', 'Shop'],
    books: ['Books', 'Writing on faith, finance and personal growth. Sold through Amazon.', 'Books'],
    hair: ['Wigs &amp; hair', 'Wigs, braids and braiding hair in lots of colours and textures.', 'Wigs & hair'],
    'hair-care': ['Hair care', 'Treatments and care for healthy, happy hair.', 'Hair care'],
    fabrics: ['Lace &amp; fabrics', 'Hand-beaded stone and crystal lace for weddings, owambe and special occasions. Price on request.', 'Lace & fabrics'],
    bags: ['Bags', 'Handbags, totes and shoulder bags for every day and every occasion.', 'Bags'],
    shoes: ['Shoes &amp; slides', 'Comfortable, stylish footwear.', 'Shoes & slides'],
    jewellery: ['Jewellery', 'Earrings, bracelets and pretty finishing touches.', 'Jewellery']
  };
  const ORDER = ['books', 'hair', 'hair-care', 'fabrics', 'bags', 'shoes', 'jewellery'];
  function chips(list) {
    const cats = {}; list.forEach(p => { cats[p.category.slug] = p.category.name; });
    const keys = Object.keys(cats).sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
    $('#catChips').innerHTML = `<button class="chip" data-cat="">All</button>` + keys.map(k => `<button class="chip" data-cat="${esc(k)}">${esc(cats[k])}</button>`).join('');
    $$('#catChips .chip').forEach(b => b.onclick = () => { state.cat = b.dataset.cat; sync(); render(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
  }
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
    const q = state.q.trim();
    const found = q ? SWO.searchProducts(all, q) : all;
    let list = found.filter(p => (!state.cat || p.category.slug === state.cat)
      && (!state.stock || (p.sale_type === 'amazon' ? (!!p.amazon_url && p.release_status !== 'coming_soon') : SWO.stockOf(p) > 0)));
    const pv = p => { const v = priceOf(p); return v === null ? null : v; };
    const cmp = {
      new: (a, b) => new Date(b.created_at) - new Date(a.created_at),
      popular: (a, b) => (b.is_bestseller - a.is_bestseller) || (b.popularity - a.popularity),
      'price-asc': (a, b) => (pv(a) ?? Infinity) - (pv(b) ?? Infinity),
      'price-desc': (a, b) => (pv(b) ?? -Infinity) - (pv(a) ?? -Infinity)
    }[state.sort];
    if (!(q && state.sort === 'new')) list = [...list].sort(cmp); // with a search, the best matches come first
    $('#count').textContent = found.partial && list.length ? `No exact match for “${q}”. Showing the closest ${list.length}` : `${list.length} ${list.length === 1 ? 'product' : 'products'}`;
    $('#grid').innerHTML = list.length ? list.map(cardHTML).join('')
      : `<div class="empty" style="grid-column:1/-1"><h3>Nothing matches yet</h3><p class="muted">Try a colour or a type, like “black shoes”, “brown bags” or “wigs”, or clear your filters.</p><button class="btn sm ghost" id="clearF">Clear filters</button></div>`;
    $$('#grid .card').forEach((c, i) => { c.setAttribute('data-reveal', ''); c.dataset.delay = (i % 4) * 70; });
    const cl = $('#clearF'); if (cl) cl.onclick = () => { Object.assign(state, { cat: '', q: '', stock: false }); $('#q').value = ''; $('#inStock').checked = false; sync(); render(); };
    initReveal($('#grid'));
  }
  let t; $('#q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value.trim(); sync(); render(); }, 180); });
  $('#sort').onchange = e => { state.sort = e.target.value; sync(); render(); };
  $('#inStock').onchange = e => { state.stock = e.target.checked; sync(); render(); };
  on('currency', () => all.length && render());
  indexProducts().then(l => {
    all = l; chips(l); render();
    const seen = SWO.recent.ids().map(id => l.find(x => x.id === id)).filter(Boolean).slice(0, 4);
    if (seen.length) { $('#recentSec').hidden = false; $('#recentGrid').innerHTML = seen.map(cardHTML).join(''); }
  })
    .catch(() => { $('#grid').innerHTML = '<div class="empty" style="grid-column:1/-1"><h3>We couldn’t load the collection</h3><p class="muted">Please check your connection and refresh the page.</p></div>'; });
})();
