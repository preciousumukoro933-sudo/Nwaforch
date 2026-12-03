(function () {
  const { $, photo, DIVISIONS, initReveal } = SWO;
  $('#divGrid').innerHTML = DIVISIONS.map((d, i) => `<a class="div-tile" href="${d.href}" data-reveal data-delay="${i * 90}"><div class="dt-ph">${photo(d.img, d.alt)}</div><div class="dt-cap"><span class="dt-n">${d.n}</span><h3>${d.name}</h3><p>${d.blurb}</p><span class="link">Explore <span class="arrow">→</span></span></div></a>`).join('');
  initReveal();
})();
