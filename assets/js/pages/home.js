(function () {
  const { $, $$, esc, art, photo, cardHTML, skeletonCards, indexProducts, sb, initReveal, on, DIVISIONS, reduced, buyBlock } = SWO;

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

  /* divisions: vertical list */
  $('#divGrid').innerHTML = DIVISIONS.map((d, i) => `<a class="div-row dv-${d.key}" href="${d.href}" data-reveal data-delay="${i * 80}">
    <div class="dr-ph">${photo(d.img.replace('w=1200', 'w=700'), d.alt)}</div>
    <div class="dr-txt"><span class="dt-n">${d.n}</span><h3>${d.name}</h3><p>${d.blurb}</p><span class="dr-cta">${d.cta}</span></div>
    <span class="dr-go" aria-hidden="true">→</span></a>`).join('');

  $('#newTrack').innerHTML = skeletonCards(6); if ($('#newTrack2')) $('#newTrack2').innerHTML = skeletonCards(6);
  

  function render(list) {
    const books = list.filter(p => p.category.slug === 'books');
    const hair = list.filter(p => p.category.slug === 'hair');
    const newest = [...list].filter(p => p.category.slug !== 'books' && p.release_status !== 'coming_soon').sort((a, b) => (b.is_placeholder === false) - (a.is_placeholder === false) || new Date(b.created_at) - new Date(a.created_at)).slice(0, 28);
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
    if (sortedBooks.length) {
      const reps = Math.max(1, Math.ceil(6 / sortedBooks.length));
      const set = Array.from({ length: reps }, () => sortedBooks).flat();
      $('#bookRow').innerHTML = set.map((p, i) => bookCard(p, i >= sortedBooks.length)).join('') + set.map(p => bookCard(p, true)).join('');
      $('#bookRow').style.setProperty('--dur', Math.max(32, set.length * 7) + 's');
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
})();
