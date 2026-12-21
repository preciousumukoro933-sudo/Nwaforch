(function () {
  const { $, $$, esc, art, priceHTML, priceOf, stockOf, hasVariants, availability, cardHTML, indexProducts, sb, toast, cart, wish, auth, money, initReveal, on, buyBlock, recent } = SWO;
  const slug = new URLSearchParams(location.search).get('p');
  let product = null, vid = null, size = null;
  const colourVal = () => { const c = document.getElementById('colourIn'); return c ? c.value.replace(/[<>]/g, '').trim().slice(0, 40) : ''; };

  function notFound() {
    $('#pdp').innerHTML = '<div class="empty" style="grid-column:1/-1;margin:40px 0"><h3>We couldn’t find that product</h3><p class="muted">It may have moved or is no longer available.</p><a class="btn sm" href="/shop">Back to the shop</a></div>';
    $('#crumbName').textContent = 'Not found';
  }
  const galleryItems = p => {
    const g = p.images.length ? p.images.map((im, i) => art({ ...p, images: [im] })) : [art(p)];
    if (!p.images.length && p.category.slug === 'books') g.push(art(p, true).replace('class="art alt"', 'class="art"'));
    return g;
  };
  function paintBuy() {
    const p = product, isAmz = p.sale_type === 'amazon';
    const needsPick = hasVariants(p) && !vid;
    const needsSize = !needsPick && SWO.hasSizes(p) && !size;
    const needsColour = !needsPick && !needsSize && p.ask_colour && !colourVal();
    const s = stockOf(p, vid), st = availability(p, vid);
    $('#pdpPrice').innerHTML = priceHTML(p, vid);
    if (SWO.isLocalOnly(p) && !$('#intlNote')) SWO.geo().then(c => { if (c && c !== 'NG' && !$('#intlNote')) $('#pdpPrice').insertAdjacentHTML('afterend', '<p class="intl-note" id="intlNote"><b>Ships from Nigeria.</b> Ordering from outside Nigeria? You can still order. An extra DHL delivery fee applies, and we’ll agree it with you by email before you pay.</p>'); });
    $('#pdpStock').className = 'stock ' + st.cls; $('#pdpStock').textContent = needsPick ? 'Choose a ' + (p.option_name || 'option').toLowerCase() : needsSize ? 'Choose your size' : needsColour ? 'Type the colour you want' : st.text;
    const btn = $('#addBtn'); if (!btn) return;
    const priced = priceOf(p, SWO.currency, vid) !== null || !SWO.CFG.onlinePayments;
    const ok = !needsPick && !needsSize && !needsColour && s > 0 && priced;
    btn.disabled = !ok; btn.textContent = needsPick ? `Select a ${(p.option_name || 'option').toLowerCase()}` : needsSize ? 'Select a size' : needsColour ? 'Type your colour' : s <= 0 ? 'Sold out' : !priced ? 'Unavailable in this currency' : 'Add to cart';
    const qi = $('#qty'); if (qi) { qi.max = Math.max(1, s); if (+qi.value > s && s > 0) qi.value = s; }
    const mb = $('#mbAdd'); if (mb) { mb.disabled = !ok; mb.textContent = btn.textContent; }
    const mp = $('#mbPrice'); if (mp) mp.innerHTML = isAmz ? 'Sold on Amazon' : priceHTML(p, vid);
  }
  // Search engines: page description, canonical link and product details (name, photo, price, stock)
  function seo(p) {
    const site = 'https://shopwithonyx.com', url = `${site}/product?p=${encodeURIComponent(p.slug)}`;
    const desc = (p.short_description || p.description || `${p.name} from Shop With Onyx.`).slice(0, 160);
    const setMeta = (sel, attr, val, make) => { let m = document.head.querySelector(sel); if (!m) { m = document.createElement(make[0]); Object.entries(make[1]).forEach(([k, v]) => m.setAttribute(k, v)); document.head.appendChild(m); } m.setAttribute(attr, val); };
    setMeta('meta[name="description"]', 'content', desc, ['meta', { name: 'description' }]);
    setMeta('meta[property="og:title"]', 'content', `${p.name} | Shop With Onyx`, ['meta', { property: 'og:title' }]);
    setMeta('meta[property="og:description"]', 'content', desc, ['meta', { property: 'og:description' }]);
    setMeta('link[rel="canonical"]', 'href', url, ['link', { rel: 'canonical' }]);
    setMeta('meta[property="og:url"]', 'content', url, ['meta', { property: 'og:url' }]);
    const imgs = (p.images || []).slice().sort((a, b) => a.sort - b.sort).map(i => i.url.startsWith('http') ? i.url : site + i.url);
    const data = { '@context': 'https://schema.org', '@type': p.sale_type === 'amazon' ? 'Book' : 'Product', name: p.name, description: p.description || desc, image: imgs, url, brand: { '@type': 'Brand', name: 'Shop With Onyx' } };
    if (p.category) data.category = p.category.name;
    const price = p.price_ngn !== null && p.price_ngn !== undefined ? Number(p.price_ngn) : null;
    if (p.sale_type !== 'amazon' && price) {
      const inStock = (p.variants && p.variants.length ? p.variants.some(v => v.stock > 0) : p.stock > 0);
      data.offers = { '@type': 'Offer', url, priceCurrency: 'NGN', price, availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: 'Shop With Onyx' } };
    }
    let el = document.getElementById('ldProduct'); if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ldProduct'; document.head.appendChild(el); }
    el.textContent = JSON.stringify(data);
  }
  function render(p) {
    product = p;
    document.title = `${p.name} | Shop With Onyx`;
    seo(p);
    $('#crumbCat').textContent = p.category.name; $('#crumbCat').href = p.category.slug === 'books' ? '/books' : '/shop?c=' + encodeURIComponent(p.category.slug); $('#crumbName').textContent = p.name;
    const g = galleryItems(p), isAmz = p.sale_type === 'amazon', details = Array.isArray(p.details) ? p.details : [];
    if (hasVariants(p) && !vid) { const first = p.variants.find(v => v.stock > 0); if (p.variants.length === 1 && first) vid = first.id; }
    $('#pdp').innerHTML = `
      <div class="gallery">
        <div class="thumbs" role="tablist" aria-label="Product images">${g.length > 1 ? g.map((h, i) => `<button role="tab" aria-label="Image ${i + 1}" aria-current="${i === 0}" data-i="${i}">${h}</button>`).join('') : ''}</div>
        <div class="stage" id="stage" tabindex="0" aria-label="Product image, click to zoom">${g[0]}</div>
      </div>
      <div class="pdp-info">
        <span class="eyebrow">${esc(p.category.name)}${p.release_status === 'coming_soon' ? ' · Coming soon' : ''}</span>
        <h1>${esc(p.name)}</h1>
        ${p.subtitle ? `<p class="pdp-sub">${esc(p.subtitle)}</p>` : ''}
        <div class="pdp-price" id="pdpPrice"></div>
        <span class="stock" id="pdpStock"></span>
        <p class="muted">${esc(p.short_description || '')}</p>
        ${hasVariants(p) ? `<div><span class="lbl">${esc(p.option_name || 'Option')}</span><div class="swatches" id="swatches" role="radiogroup" aria-label="${esc(p.option_name || 'Option')}" style="margin-top:10px">${p.variants.map(v => `<button type="button" role="radio" data-v="${v.id}" aria-pressed="${v.id === vid}" aria-checked="${v.id === vid}" ${v.stock <= 0 ? 'disabled' : ''}>${esc(v.label)}</button>`).join('')}</div></div>` : ''}
        ${p.ask_colour ? `<div class="colour-field"><label class="lbl" for="colourIn">Colour you want</label><input class="input" id="colourIn" maxlength="40" autocomplete="off" placeholder="e.g. ${esc((p.subtitle || 'Gold, wine, emerald').split('·')[0].trim())}"><p class="tiny muted">Type the exact colour you want. We’ll confirm it with you after you order.</p></div>` : ''}
        ${SWO.hasSizes(p) ? `<div><span class="lbl">Size</span><div class="swatches sizes" id="sizes" role="radiogroup" aria-label="Size" style="margin-top:10px">${p.sizes.map(z => `<button type="button" role="radio" aria-checked="false" aria-pressed="false" data-size="${esc(z)}">${esc(z)}</button>`).join('')}</div></div>` : ''}
        ${isAmz ? `<div class="amazon-note">${p.release_status === 'coming_soon' ? 'This book is coming soon. <b>Pre-order now</b> and you’ll be among the first to receive it when it launches. You won’t pay anything today; we’ll email you about the price and payment.' : 'This book is sold and delivered by Amazon. You’ll complete your purchase on Amazon’s website.'}</div>` : ''}
        <div class="pdp-buy">
          ${isAmz || (SWO.CFG.onlinePayments && priceOf(p, 'NGN') === null && priceOf(p, 'GBP') === null) ? buyBlock(p) : `<div class="qty" aria-label="Quantity"><button type="button" data-q="-1" aria-label="Decrease quantity">−</button><input id="qty" type="number" min="1" value="1" aria-label="Quantity"><button type="button" data-q="1" aria-label="Increase quantity">+</button></div><button class="btn" id="addBtn">Add to cart</button>`}
          <button class="btn ghost heart-btn" data-wish="${p.id}" aria-pressed="${wish.has(p.id)}">${wish.has(p.id) ? 'Saved to wishlist' : 'Add to wishlist'}</button>
        </div>
        <div class="acc">
          <details open><summary>Description</summary><div class="acc-body">${esc(p.description || p.short_description || '')}</div></details>
          ${details.length ? `<details><summary>Details</summary><div class="acc-body"><dl class="spec">${details.map(d => `<dt>${esc(d.label)}</dt><dd>${esc(d.value)}</dd>`).join('')}</dl></div></details>` : ''}
          <details><summary>${isAmz ? 'Buying on Amazon' : 'Delivery & returns'}</summary><div class="acc-body">${isAmz ? 'Pricing, delivery and returns for this book are handled by Amazon.' : priceOf(p, 'NGN') === null && priceOf(p, 'GBP') === null ? 'This item is made or sourced to order. Send us an enquiry and we’ll confirm price, length and delivery.' : 'Delivery options and charges are shown at checkout before you pay. For questions about returns, please contact us.'}</div></details>
        </div>
      </div>`;
    const stage = $('#stage');
    $$('.thumbs button').forEach(b => b.onclick = () => { $$('.thumbs button').forEach(x => x.setAttribute('aria-current', 'false')); b.setAttribute('aria-current', 'true'); stage.classList.add('swap'); setTimeout(() => { stage.innerHTML = g[+b.dataset.i]; stage.classList.remove('swap', 'zoom'); }, 200); });
    stage.onclick = () => stage.classList.toggle('zoom');
    stage.onmousemove = e => { if (!stage.classList.contains('zoom')) return; const r = stage.getBoundingClientRect(); const a = stage.querySelector('.art'); a.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; };
    stage.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stage.classList.toggle('zoom'); } };
    const ci = $('#colourIn'); if (ci) ci.oninput = paintBuy;
    $$('#sizes button').forEach(b => b.onclick = () => { size = b.dataset.size; $$('#sizes button').forEach(x => { x.setAttribute('aria-pressed', String(x === b)); x.setAttribute('aria-checked', String(x === b)); }); paintBuy(); });
    $$('#swatches button').forEach(b => b.onclick = () => { vid = b.dataset.v; $$('#swatches button').forEach(x => { x.setAttribute('aria-pressed', String(x === b)); x.setAttribute('aria-checked', String(x === b)); }); paintBuy(); });
    const qi = $('#qty');
    if (qi) {
      const clamp = v => Math.max(1, Math.min(Math.max(1, stockOf(p, vid)), v | 0 || 1));
      $$('[data-q]').forEach(b => b.onclick = () => { qi.value = clamp(+qi.value + +b.dataset.q); });
      qi.onchange = () => { qi.value = clamp(+qi.value); };
      $('#addBtn').onclick = () => cart.add(p.id, clamp(+qi.value), $('#stage'), vid, size, colourVal() || null);
    }
    const mb = $('#mobileBuy');
    mb.innerHTML = `<div style="flex:1;min-width:0"><div style="font:600 13px var(--display);letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.name)}</div><div class="tiny" id="mbPrice"></div></div>${isAmz ? (p.release_status === 'coming_soon' ? `<a class="btn sm" href="/checkout?preorder=${esc(p.slug)}">Pre-order</a>` : p.amazon_url ? `<a class="btn sm" href="${esc(p.amazon_url)}" target="_blank" rel="noopener">Buy on Amazon</a>` : '') : priceOf(p) === null && SWO.CFG.onlinePayments ? SWO.orderBtn(p, 'btn sm') : `<button class="btn sm" id="mbAdd">Add to cart</button>`}`;
    const mba = $('#mbAdd'); if (mba) mba.onclick = () => { if (hasVariants(p) && !vid) { $('#swatches').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } if (SWO.hasSizes(p) && !size) { $('#sizes').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } if (p.ask_colour && !colourVal()) { const c = $('#colourIn'); c.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => c.focus(), 400); return; } cart.add(p.id, qi ? +qi.value : 1, $('#stage'), vid, size, colourVal() || null); };
    const io = new IntersectionObserver(([e]) => mb.classList.toggle('on', !e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe($('.pdp-buy'));
    paintBuy();
  }

  async function reviews(p) {
    $('#reviewsSec').hidden = false;
    const { data } = await sb.from('reviews').select('id,name,rating,body,approved,created_at,user_id').eq('product_id', p.id).order('created_at', { ascending: false });
    const list = data || []; const ok = list.filter(r => r.approved);
    const avg = ok.length ? ok.reduce((a, r) => a + r.rating, 0) / ok.length : 0;
    $('#revSum').innerHTML = ok.length ? `<span class="stars">${'★'.repeat(Math.round(avg))}<span style="opacity:.25">${'★'.repeat(5 - Math.round(avg))}</span></span><span>${avg.toFixed(1)} · ${ok.length} review${ok.length > 1 ? 's' : ''}</span>` : '';
    $('#revList').innerHTML = list.length ? list.map(r => `<div class="rev-item"><div class="row"><span class="stars" aria-label="${r.rating} out of 5">${'★'.repeat(r.rating)}<span style="opacity:.25">${'★'.repeat(5 - r.rating)}</span></span><span class="tiny">${new Date(r.created_at).toLocaleDateString()}</span></div><p>${esc(r.body)}</p><span class="tiny"><strong>${esc(r.name)}</strong>${r.approved ? '' : ' · Awaiting approval'}</span></div>`).join('')
      : '<p class="muted">No reviews yet. Be the first to share your thoughts.</p>';
    const u = auth.user(); const wrap = $('#revFormWrap');
    if (!u) { wrap.innerHTML = `<a class="link" href="/login?next=${encodeURIComponent(location.pathname + location.search)}">Sign in to write a review</a>`; return; }
    if (list.some(r => r.user_id === u.id)) { wrap.innerHTML = '<p class="muted">Thank you for your review.</p>'; return; }
    wrap.innerHTML = `<form id="revForm" class="admin-card" style="display:grid;gap:16px;background:#fff" novalidate><h3>Write a review</h3>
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
    if (r.length) { $('#relatedSec').hidden = false; $('#related').innerHTML = r.map(cardHTML).join(''); }
    const seen = recent.ids().filter(id => id !== p.id).map(id => all.find(x => x.id === id)).filter(Boolean).slice(0, 4);
    if (seen.length) { $('#recentSec').hidden = false; $('#recentGrid').innerHTML = seen.map(cardHTML).join(''); }
    initReveal();
  }

  if (!slug) return notFound();
  indexProducts().then(all => {
    const p = all.find(x => x.slug === slug); if (!p) return notFound();
    render(p); related(p, all); recent.add(p.id); auth.ready().then(() => reviews(p));
    on('currency', paintBuy); on('auth', () => reviews(p));
  }).catch(notFound);
})();
