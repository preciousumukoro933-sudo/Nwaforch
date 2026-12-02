(function () {
  const { $, $$, esc, art, phLabel, priceHTML, priceOf, availability, cardHTML, indexProducts, sb, toast, cart, wish, auth, money, initReveal, on, buyBlock, currency } = SWO;
  const slug = new URLSearchParams(location.search).get('p');
  let product = null, qty = 1;

  function notFound() {
    $('#pdp').innerHTML = '<div class="empty" style="grid-column:1/-1;margin:40px 0"><h3>We couldn’t find that product</h3><p class="muted">It may have moved or is no longer available.</p><a class="btn sm" href="/shop">Back to the shop</a></div>';
    $('#crumbName').textContent = 'Not found';
  }
  function galleryItems(p) {
    if (p.images.length) return p.images.map(i => `<div class="art"><img src="${esc(i.url)}" alt="${esc(i.alt || p.name)}"></div>`);
    return [art(p), art(p, true).replace('class="art alt"', 'class="art"')];
  }
  function render(p) {
    product = p;
    document.title = `${p.name} | ShopwithOnyx`;
    $('#crumbCat').textContent = p.category.name; $('#crumbCat').href = '/shop?c=' + encodeURIComponent(p.category.slug); $('#crumbName').textContent = p.name;
    const st = availability(p), g = galleryItems(p), isAmz = p.sale_type === 'amazon';
    const canBuy = !isAmz && p.stock > 0 && priceOf(p) !== null;
    const details = Array.isArray(p.details) ? p.details : [];
    $('#pdp').innerHTML = `
      <div class="gallery">
        <div class="thumbs" role="tablist" aria-label="Product images">${g.map((h, i) => `<button role="tab" aria-label="Image ${i + 1}" aria-current="${i === 0}" data-i="${i}">${h}</button>`).join('')}</div>
        <div class="stage" id="stage" tabindex="0" aria-label="Product image, click to zoom">${g[0]}${phLabel(p)}</div>
      </div>
      <div class="pdp-info">
        <span class="eyebrow">${esc(p.category.name)}${p.is_placeholder ? ' · <span class="badge" style="background:var(--champagne-soft)">Placeholder</span>' : ''}</span>
        <h1>${esc(p.name)}</h1>
        ${p.subtitle ? `<p class="pdp-sub">${esc(p.subtitle)}</p>` : ''}
        <div class="pdp-price" id="pdpPrice">${priceHTML(p)}</div>
        <span class="stock ${st.cls}">${esc(st.text)}</span>
        <p class="muted">${esc(p.short_description || '')}</p>
        ${isAmz ? `<div class="amazon-note">This book is sold and delivered by Amazon. You’ll complete your purchase on Amazon’s website.</div>` : ''}
        <div class="pdp-buy">
          ${canBuy ? `<div class="qty" aria-label="Quantity"><button type="button" data-q="-1" aria-label="Decrease quantity">−</button><input id="qty" type="number" min="1" max="${p.stock}" value="1" aria-label="Quantity"><button type="button" data-q="1" aria-label="Increase quantity">+</button></div>` : ''}
          ${isAmz ? buyBlock(p) : canBuy ? `<button class="btn" id="addBtn">Add to bag</button>` : buyBlock(p)}
          <button class="btn ghost" id="wishBtn" aria-pressed="${wish.has(p.id)}">${wish.has(p.id) ? 'Saved' : 'Save for later'}</button>
        </div>
        <div class="acc">
          <details open><summary>Description</summary><div class="acc-body">${esc(p.description || p.short_description || '')}</div></details>
          ${details.length ? `<details><summary>Details</summary><div class="acc-body"><dl class="spec">${details.map(d => `<dt>${esc(d.label)}</dt><dd>${esc(d.value)}</dd>`).join('')}</dl></div></details>` : ''}
          <details><summary>${isAmz ? 'Buying on Amazon' : 'Delivery'}</summary><div class="acc-body">${isAmz ? 'Pricing, delivery and returns for this book are handled by Amazon.' : 'Delivery options and charges are shown at checkout before you pay.'}</div></details>
        </div>
      </div>`;
    // gallery
    const stage = $('#stage');
    $$('.thumbs button').forEach(b => b.onclick = () => {
      $$('.thumbs button').forEach(x => x.setAttribute('aria-current', 'false')); b.setAttribute('aria-current', 'true');
      stage.classList.add('swap'); setTimeout(() => { stage.innerHTML = g[+b.dataset.i] + phLabel(p); stage.classList.remove('swap', 'zoom'); }, 200);
    });
    stage.onclick = () => stage.classList.toggle('zoom');
    stage.onmousemove = e => { if (!stage.classList.contains('zoom')) return; const r = stage.getBoundingClientRect(); const a = stage.querySelector('.art'); a.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; };
    stage.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stage.classList.toggle('zoom'); } };
    // qty
    const qi = $('#qty');
    if (qi) {
      const clamp = v => Math.max(1, Math.min(p.stock, v | 0 || 1));
      $$('[data-q]').forEach(b => b.onclick = () => { qi.value = clamp(+qi.value + +b.dataset.q); });
      qi.onchange = () => { qi.value = clamp(+qi.value); };
      $('#addBtn').onclick = () => cart.add(p.id, clamp(+qi.value), $('#stage'));
    }
    $('#wishBtn').onclick = async () => { await wish.toggle(p.id, $('#wishBtn')); paintWish(); };
    // mobile buy bar
    const mb = $('#mobileBuy');
    mb.innerHTML = `<div style="flex:1"><div style="font-family:var(--serif);font-size:20px;line-height:1">${esc(p.name)}</div><div class="tiny">${isAmz ? 'Sold on Amazon' : (priceOf(p) !== null ? money(priceOf(p)) : '')}</div></div>${isAmz ? (p.amazon_url ? `<a class="btn sm" href="${esc(p.amazon_url)}" target="_blank" rel="noopener">Buy on Amazon</a>` : '') : canBuy ? `<button class="btn sm" id="mbAdd">Add to bag</button>` : ''}`;
    const mba = $('#mbAdd'); if (mba) mba.onclick = () => cart.add(p.id, qi ? +qi.value : 1, $('#stage'));
    const io = new IntersectionObserver(([e]) => mb.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe($('.pdp-buy'));
  }
  function paintWish() { const b = $('#wishBtn'); if (b && product) { b.textContent = wish.has(product.id) ? 'Saved' : 'Save for later'; b.setAttribute('aria-pressed', wish.has(product.id)); } }

  async function reviews(p) {
    $('#reviewsSec').hidden = false;
    const { data } = await sb.from('reviews').select('id,name,rating,body,approved,created_at,user_id').eq('product_id', p.id).order('created_at', { ascending: false });
    const list = data || []; const ok = list.filter(r => r.approved);
    const avg = ok.length ? ok.reduce((a, r) => a + r.rating, 0) / ok.length : 0;
    $('#revSum').innerHTML = ok.length ? `<span class="stars">${'★'.repeat(Math.round(avg))}<span style="opacity:.25">${'★'.repeat(5 - Math.round(avg))}</span></span><span>${avg.toFixed(1)} · ${ok.length} review${ok.length > 1 ? 's' : ''}</span>` : '';
    $('#revList').innerHTML = list.length ? list.map(r => `<div class="rev-item"><div class="row"><span class="stars" aria-label="${r.rating} out of 5">${'★'.repeat(r.rating)}<span style="opacity:.25">${'★'.repeat(5 - r.rating)}</span></span><span class="tiny">${new Date(r.created_at).toLocaleDateString()}</span></div><p style="font-family:var(--serif);font-size:21px;line-height:1.4">${esc(r.body)}</p><span class="tiny"><strong>${esc(r.name)}</strong>${r.approved ? '' : ' · Awaiting approval'}</span></div>`).join('')
      : '<p class="muted">No reviews yet. Be the first to share your thoughts.</p>';
    const u = auth.user(); const wrap = $('#revFormWrap');
    if (!u) { wrap.innerHTML = `<p class="muted"><a class="link" href="/login?next=${encodeURIComponent(location.pathname + location.search)}">Sign in to write a review</a></p>`; return; }
    if (list.some(r => r.user_id === u.id)) { wrap.innerHTML = '<p class="muted">Thank you for your review.</p>'; return; }
    wrap.innerHTML = `<form id="revForm" class="admin-card" style="display:grid;gap:16px" novalidate><h3>Write a review</h3>
      <div><span class="lbl">Your rating</span><div class="rating-pick" id="pick">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-r="${n}" aria-label="${n} star${n > 1 ? 's' : ''}">★</button>`).join('')}</div></div>
      <div class="field"><label for="rvName">Name shown</label><input class="input" id="rvName" maxlength="60" value="${esc((u.user_metadata && u.user_metadata.full_name) || '')}"></div>
      <div class="field"><label for="rvBody">Your review</label><textarea class="textarea" id="rvBody" maxlength="2000"></textarea></div>
      <p class="form-msg" id="rvMsg" role="status"></p><div><button class="btn" type="submit">Submit review</button></div><p class="tiny">Reviews appear once they’ve been approved.</p></form>`;
    let rating = 0;
    $$('#pick button').forEach(b => b.onclick = () => { rating = +b.dataset.r; $$('#pick button').forEach(x => x.classList.toggle('on', +x.dataset.r <= rating)); });
    $('#revForm').onsubmit = async e => {
      e.preventDefault(); const m = $('#rvMsg'); const name = $('#rvName').value.trim(), body = $('#rvBody').value.trim();
      if (!rating) return (m.className = 'form-msg err', m.textContent = 'Please choose a star rating.');
      if (!name) return (m.className = 'form-msg err', m.textContent = 'Please add the name to show with your review.');
      if (body.length < 10) return (m.className = 'form-msg err', m.textContent = 'Please write at least a sentence.');
      const btn = e.target.querySelector('[type=submit]'); btn.classList.add('is-busy');
      const { error } = await sb.from('reviews').insert({ product_id: p.id, user_id: u.id, name, rating, body });
      btn.classList.remove('is-busy');
      if (error) { m.className = 'form-msg err'; m.textContent = 'We couldn’t submit your review. Please try again.'; return; }
      toast('Thank you. Your review will appear once approved.'); reviews(p);
    };
  }
  function related(p, all) {
    const r = all.filter(x => x.id !== p.id && x.category.slug === p.category.slug).concat(all.filter(x => x.category.slug !== p.category.slug)).slice(0, 4);
    if (!r.length) return; $('#relatedSec').hidden = false; $('#related').innerHTML = r.map(cardHTML).join(''); initReveal($('#related'));
  }

  if (!slug) return notFound();
  indexProducts().then(all => {
    const p = all.find(x => x.slug === slug); if (!p) return notFound();
    render(p); related(p, all); auth.ready().then(() => reviews(p));
    on('currency', () => render(p)); on('wish', paintWish); on('auth', () => reviews(p));
  }).catch(notFound);
})();
