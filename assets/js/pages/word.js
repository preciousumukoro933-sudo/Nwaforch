(function () {
  const { $, esc, sb, toast } = SWO;
  const today = new Date().toLocaleDateString('en-CA');
  const nice = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const paras = t => esc(t).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  (async () => {
    const want = new URLSearchParams(location.search).get('d');
    const { data, error } = await sb.from('daily_words').select('publish_on,title,body,reference').lte('publish_on', today).order('publish_on', { ascending: false }).limit(15);
    const list = (!error && data) || [];
    const w = (want && list.find(x => x.publish_on === want)) || list[0];
    if (!w) { $('#wBody').innerHTML = '<div class="empty"><h3>A new word is coming soon</h3><p class="muted">Check back tomorrow for a short word of encouragement.</p><a class="btn" href="/">Back to home</a></div>'; return; }
    $('#wDate').textContent = w.publish_on === today ? 'Word for today · ' + nice(w.publish_on) : nice(w.publish_on);
    $('#wTitle').textContent = w.title;
    document.title = w.title + ' | Word for Today | Shop With Onyx';
    $('#wBody').innerHTML = `<span class="word-mark" aria-hidden="true">“</span>${paras(w.body)}${w.reference ? `<p class="word-ref">${esc(w.reference)}</p>` : ''}<p class="word-sign">With love, Onyx ✨</p>`;
    $('#wShare').hidden = false;
    $('#wCopy').onclick = async () => {
      const url = location.origin + '/word?d=' + w.publish_on, text = w.title + ' · Word for today from Shop With Onyx';
      try { if (navigator.share) await navigator.share({ title: w.title, text, url }); else { await navigator.clipboard.writeText(text + '\n' + url); toast('Link copied. Share it with someone today!'); } } catch {}
    };
    const past = list.filter(x => x.publish_on !== w.publish_on).slice(0, 7);
    if (past.length) { $('#wPast').hidden = false; $('#wList').innerHTML = past.map(x => `<a class="word-item" href="/word?d=${x.publish_on}"><small>${esc(nice(x.publish_on))}</small><b>${esc(x.title)}</b><span>${esc(x.body.slice(0, 110))}${x.body.length > 110 ? '…' : ''}</span></a>`).join(''); }
  })();
})();
