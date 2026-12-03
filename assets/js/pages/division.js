(function () {
  const { $, esc, sb, money, initReveal, on } = SWO;
  const division = document.querySelector('[data-division]').dataset.division;
  let list = [];
  const price = s => { const v = SWO.currency === 'NGN' ? s.price_ngn : s.price_gbp; return v === null || v === undefined ? 'Price on request' : 'From ' + money(v); };
  function render() {
    $('#offerGrid').innerHTML = list.length ? list.map((s, i) => `<article class="offer" data-reveal data-delay="${(i % 3) * 80}">
      <span class="num">${String(i + 1).padStart(2, '0')}</span><h3>${esc(s.name)}</h3><p class="muted">${esc(s.description || '')}</p>
      <div class="row"><span class="tiny">${s.duration_minutes} min · ${price(s)}</span><a class="link" href="/consultation?s=${s.id}">Book <span class="arrow">→</span></a></div></article>`).join('')
      : '<div class="empty" style="grid-column:1/-1;background:#fff"><h3>Sessions open soon</h3><p class="muted">Send us a message and we’ll get back to you.</p><a class="btn sm" href="/contact">Contact us</a></div>';
    initReveal($('#offerGrid'));
  }
  sb.from('consultation_services').select('id,name,description,duration_minutes,price_ngn,price_gbp').eq('active', true).eq('division', division).order('sort')
    .then(({ data }) => { list = data || []; render(); });
  on('currency', render);
})();
