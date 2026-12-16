(function () {
  const { $, $$, esc, sb, money, auth, toast, indexProducts, cardHTML, wish, on, initReveal } = SWO;
  const TABS = [['overview', 'Overview'], ['profile', 'Profile'], ['orders', 'Orders'], ['notifications', 'Notifications'], ['saved', 'Saved items'], ['addresses', 'Addresses'], ['bookings', 'Bookings'], ['settings', 'Settings']];
  const STATUS = { new: 'Order received', confirmed: 'Confirmed', pending_payment: 'Awaiting payment', payment_failed: 'Payment failed', paid: 'Payment confirmed', processing: 'Processing', shipped: 'Shipped', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled', requested: 'Requested', confirmed: 'Confirmed', completed: 'Completed' };
  const pill = s => `<span class="pill ${esc(s)}">${esc(STATUS[s] || s)}</span>`;
  const date = d => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  let user, profile;
  const panel = $('#panel');

  function nav(cur) {
    $('#aNav').innerHTML = `<div class="hello">Hello, ${esc((profile && profile.full_name || user.email).split(' ')[0])}</div>` +
      TABS.map(([k, l]) => `<a href="#${k}"${k === cur ? ' aria-current="page"' : ''}>${l}</a>`).join('') +
      (profile && profile.is_admin ? '<a href="/admin">Store admin <span class="arrow">→</span></a>' : '') + '<button id="signOut">Sign out</button>';
    $('#mNav').innerHTML = TABS.map(([k, l]) => `<a class="chip" href="#${k}" style="display:inline-flex;align-items:center" aria-pressed="${k === cur}">${l}</a>`).join('');
    $('#signOut').onclick = async () => { await sb.auth.signOut(); location.replace('/'); };
  }
  async function route() {
    const h = location.hash.slice(1) || 'overview'; const [tab, id] = h.split('/');
    nav(tab === 'order' ? 'orders' : tab);
    panel.innerHTML = '<div class="skel" style="height:60px;width:50%"></div><div class="skel" style="height:240px;margin-top:24px"></div>';
    try { await (VIEWS[tab] || VIEWS.overview)(id); } catch (e) { panel.innerHTML = `<div class="empty"><h3>Something went wrong</h3><p class="muted">${esc(e.message || 'Please refresh the page.')}</p></div>`; }
    initReveal(panel); scrollTo({ top: 0, behavior: 'smooth' });
  }
  const orderRows = list => list.length ? `<table class="table"><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Total</th><th></th></tr></thead><tbody>${list.map(o => `<tr><td><strong>${esc(o.order_number)}</strong></td><td>${date(o.created_at)}</td><td>${pill(o.status)}</td><td>${money(o.total, o.currency)}</td><td style="text-align:right"><a class="link" href="#order/${o.id}">View</a></td></tr>`).join('')}</tbody></table>`
    : '<div class="empty"><h3>No orders yet</h3><p class="muted">When you place an order it will appear here with live tracking.</p><a class="btn sm" href="/shop">Start shopping</a></div>';

  const VIEWS = {
    async notifications() {
      const { data } = await sb.from('notifications').select('id,title,body,link,read_at,created_at').order('created_at', { ascending: false }).limit(50);
      const list = data || [];
      panel.innerHTML = `<h2>Your <em>notifications</em></h2>${list.length ? `<div class="nt-list">${list.map(n => `<a class="nt${n.read_at ? '' : ' unread'}" href="${esc(n.link || '#orders')}"><b>${esc(n.title)}</b>${n.body ? `<span>${esc(n.body)}</span>` : ''}<small>${new Date(n.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</small></a>`).join('')}</div>` : '<div class="empty"><h3>No notifications yet</h3><p class="muted">Updates about your orders will show here.</p></div>'}`;
      const unread = list.filter(n => !n.read_at).map(n => n.id);
      if (unread.length) sb.from('notifications').update({ read_at: new Date().toISOString() }).in('id', unread).then(() => {}, () => {});
    },
    async overview() {
      const [o, a] = await Promise.all([sb.from('orders').select('id,order_number,created_at,status,total,currency').order('created_at', { ascending: false }), sb.from('addresses').select('id', { count: 'exact', head: true })]);
      const orders = o.data || [];
      const { count: unreadN } = await sb.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
      panel.innerHTML = `<h2>Account <em>overview</em></h2>${unreadN ? `<a class="nt-banner" href="#notifications">🔔 You have ${unreadN} new notification${unreadN === 1 ? '' : 's'} <span class="arrow">→</span></a>` : ''}
        <div class="stat-row"><div class="stat"><b>${orders.length}</b><span>Orders</span></div><div class="stat"><b>${wish.ids.size}</b><span>Saved items</span></div><div class="stat"><b>${a.count || 0}</b><span>Saved addresses</span></div></div>
        <div class="sec-head" style="margin-bottom:18px"><h3>Recent orders</h3><a class="link" href="#orders">All orders</a></div>${orderRows(orders.slice(0, 3))}`;
    },
    async profile() {
      panel.innerHTML = `<h2>Your <em>profile</em></h2><form id="pf" class="form-grid" style="max-width:640px" novalidate>
        <div class="field full"><label for="pfName">Full name</label><input class="input" id="pfName" value="${esc(profile.full_name || '')}" maxlength="120"></div>
        <div class="field"><label for="pfEmail">Email</label><input class="input" id="pfEmail" value="${esc(user.email)}" disabled></div>
        <div class="field"><label for="pfPhone">Phone</label><input class="input" id="pfPhone" type="tel" value="${esc(profile.phone || '')}" maxlength="40"></div>
        <p class="form-msg full" id="pfMsg" role="status"></p><div><button class="btn" type="submit">Save changes</button></div></form>`;
      $('#pf').onsubmit = async e => {
        e.preventDefault(); const full_name = $('#pfName').value.trim(), phone = $('#pfPhone').value.trim();
        const { error } = await sb.from('profiles').update({ full_name, phone }).eq('id', user.id);
        if (error) { $('#pfMsg').className = 'form-msg err full'; $('#pfMsg').textContent = 'Could not save. Please try again.'; return; }
        await sb.auth.updateUser({ data: { full_name } }); profile.full_name = full_name; profile.phone = phone; toast('Profile updated.'); nav('profile');
      };
    },
    async orders() {
      const { data } = await sb.from('orders').select('id,order_number,created_at,status,total,currency').order('created_at', { ascending: false });
      panel.innerHTML = `<h2>Order <em>history</em></h2>${orderRows(data || [])}`;
    },
    async order(id) {
      const { data: o } = await sb.from('orders').select('*,items:order_items(name,image_url,unit_price,quantity,product_id),events:order_events(status,created_at)').eq('id', id).maybeSingle();
      if (!o) { panel.innerHTML = '<div class="empty"><h3>Order not found</h3><a class="link" href="#orders">Back to orders</a></div>'; return; }
      const flow = ['paid', 'processing', 'shipped', 'out_for_delivery', 'delivered'];
      const evAt = s => (o.events || []).find(e => e.status === s);
      const reached = flow.indexOf(o.status);
      let steps = `<li class="done"><div><strong>Order placed</strong><div class="tiny">${new Date(o.created_at).toLocaleString()}</div></div></li>`;
      if (o.status === 'cancelled' || o.status === 'payment_failed') steps += `<li class="done"><div><strong>${STATUS[o.status]}</strong>${evAt(o.status) ? `<div class="tiny">${new Date(evAt(o.status).created_at).toLocaleString()}</div>` : ''}</div></li>`;
      else if (o.status === 'pending_payment') steps += '<li class="todo"><div><strong>Awaiting payment</strong><div class="tiny">We’ll update this as soon as your payment is confirmed.</div></div></li>';
      else steps += flow.map((s, i) => { const done = i <= reached, ev = evAt(s); return `<li class="${done ? 'done' : 'todo'}"><div><strong>${STATUS[s]}</strong>${done && ev ? `<div class="tiny">${new Date(ev.created_at).toLocaleString()}</div>` : ''}</div></li>`; }).join('');
      const a = o.shipping_address || {};
      panel.innerHTML = `<a class="link" href="#orders">← All orders</a>
        <div class="sec-head" style="margin:20px 0 10px"><div><p class="eyebrow">Order ${esc(o.order_number)}</p><h2 style="margin:6px 0 0">Placed ${date(o.created_at)}</h2></div>${pill(o.status)}</div>
        <div class="form-grid" style="gap:40px;align-items:start">
          <div><h3>Tracking</h3><ol class="track">${steps}</ol></div>
          <div><h3>Delivery to</h3><p class="muted" style="margin-top:10px">${esc(o.full_name)}<br>${esc(a.line1 || a.address || '')}${a.line2 ? '<br>' + esc(a.line2) : ''}<br>${esc([a.city, a.state, a.postcode].filter(Boolean).join(', '))}<br>${esc(a.country || '')}</p><p class="tiny" style="margin-top:10px">${esc(o.shipping_method_name || '')}</p></div>
        </div>
        <h3 style="margin:10px 0 6px">Items</h3>
        ${(o.items || []).map(i => `<div class="co-item"><div class="thumb" style="background:var(--ivory)">${i.image_url ? `<img src="${esc(i.image_url)}" alt="" style="width:100%;height:100%;object-fit:cover">` : ''}</div><div>${esc(i.name)}<div class="tiny">Qty ${i.quantity} · ${money(i.unit_price, o.currency)}</div></div><strong>${money(i.unit_price * i.quantity, o.currency)}</strong></div>`).join('')}
        <div class="summary" style="position:static;margin-top:24px;max-width:420px"><div class="row"><span>Subtotal</span><span>${money(o.subtotal, o.currency)}</span></div><div class="row"><span>Delivery</span><span>${money(o.shipping_total, o.currency)}</span></div><div class="row total"><span>Total</span><span>${money(o.total, o.currency)}</span></div></div>`;
    },
    async saved() {
      const all = await indexProducts(); const list = all.filter(p => wish.has(p.id));
      panel.innerHTML = `<h2>Saved <em>items</em></h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${list.length ? list.map(cardHTML).join('') : '<div class="empty" style="grid-column:1/-1"><h3>Nothing saved yet</h3><p class="muted">Tap the heart on any product to save it here.</p><a class="btn sm" href="/shop">Explore</a></div>'}</div>`;
      $$('#panel .card').forEach(c => { const p = all.find(x => x.id === c.dataset.id); if (p.sale_type === 'direct' && SWO.stockOf(p) > 0 && !SWO.hasVariants(p)) { const b = document.createElement('button'); b.className = 'link'; b.style.marginTop = '8px'; b.textContent = 'Move to cart'; b.onclick = async () => { await SWO.cart.add(p.id, 1, c); await wish.toggle(p.id); VIEWS.saved(); }; c.querySelector('.meta').appendChild(b); } });
    },
    async addresses() {
      const { data } = await sb.from('addresses').select('*').order('is_default', { ascending: false }).order('created_at');
      const list = data || [];
      panel.innerHTML = `<h2>Saved <em>addresses</em></h2><div class="addr-grid">${list.map(a => `<div class="addr">${a.is_default ? '<span class="pill paid" style="justify-self:start;margin-bottom:6px">Default</span>' : ''}<strong>${esc(a.label || a.full_name)}</strong><span>${esc(a.full_name)}${a.phone ? ' · ' + esc(a.phone) : ''}</span><span class="muted">${esc(a.line1)}${a.line2 ? ', ' + esc(a.line2) : ''}<br>${esc([a.city, a.state, a.postcode].filter(Boolean).join(', '))}<br>${esc(a.country)}</span><div class="acts"><button data-edit="${a.id}">Edit</button>${a.is_default ? '' : `<button data-def="${a.id}">Make default</button>`}<button data-del="${a.id}">Delete</button></div></div>`).join('')}
        <button class="addr" id="addAddr" style="place-items:center;min-height:180px;border-style:dashed;cursor:pointer"><span style="font-family:var(--serif);font-size:24px">+ Add an address</span></button></div><div id="addrForm"></div>`;
      const form = a => {
        a = a || {};
        $('#addrForm').innerHTML = `<form id="af" class="admin-card form-grid" style="margin-top:24px" novalidate><h3 class="full">${a.id ? 'Edit' : 'New'} address</h3>
          ${[['label', 'Label (e.g. Home)', 0], ['full_name', 'Full name', 1], ['phone', 'Phone', 0], ['line1', 'Address line 1', 1], ['line2', 'Address line 2', 0], ['city', 'City', 1], ['state', 'State / county', 0], ['postcode', 'Postcode', 0], ['country', 'Country', 1]].map(([k, l, r]) => `<div class="field${k === 'line1' || k === 'line2' ? ' full' : ''}"><label for="a_${k}">${l}${r ? '' : ' (optional)'}</label><input class="input" id="a_${k}" value="${esc(a[k] || '')}" ${r ? 'required' : ''} maxlength="160"></div>`).join('')}
          <label class="check full"><input type="checkbox" id="a_def" ${a.is_default ? 'checked' : ''}> Use as my default address</label>
          <p class="form-msg err full" id="afMsg"></p><div class="full" style="display:flex;gap:12px"><button class="btn" type="submit">Save address</button><button class="btn ghost" type="button" id="afCancel">Cancel</button></div></form>`;
        $('#afCancel').onclick = () => { $('#addrForm').innerHTML = ''; };
        $('#af').onsubmit = async e => {
          e.preventDefault(); const v = {}; ['label', 'full_name', 'phone', 'line1', 'line2', 'city', 'state', 'postcode', 'country'].forEach(k => v[k] = $('#a_' + k).value.trim());
          if (!v.full_name || !v.line1 || !v.city || !v.country) { $('#afMsg').textContent = 'Please fill in the required fields.'; return; }
          v.is_default = $('#a_def').checked || !list.length; v.user_id = user.id;
          if (v.is_default) await sb.from('addresses').update({ is_default: false }).eq('user_id', user.id);
          const { error } = a.id ? await sb.from('addresses').update(v).eq('id', a.id) : await sb.from('addresses').insert(v);
          if (error) { $('#afMsg').textContent = 'Could not save the address.'; return; }
          toast('Address saved.'); VIEWS.addresses();
        };
        $('#addrForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
      $('#addAddr').onclick = () => form();
      $$('[data-edit]').forEach(b => b.onclick = () => form(list.find(x => x.id === b.dataset.edit)));
      $$('[data-def]').forEach(b => b.onclick = async () => { await sb.from('addresses').update({ is_default: false }).eq('user_id', user.id); await sb.from('addresses').update({ is_default: true }).eq('id', b.dataset.def); VIEWS.addresses(); });
      $$('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Delete this address?')) return; await sb.from('addresses').delete().eq('id', b.dataset.del); toast('Address deleted.'); VIEWS.addresses(); });
    },
    async bookings() {
      const { data } = await sb.from('bookings').select('reference,slot_start,status,created_at,service:consultation_services(name)').order('slot_start', { ascending: false });
      const l = data || [];
      panel.innerHTML = `<h2>Your <em>bookings</em></h2>${l.length ? `<table class="table"><thead><tr><th>Reference</th><th>Service</th><th>When</th><th>Status</th></tr></thead><tbody>${l.map(b => `<tr><td><strong>${esc(b.reference)}</strong></td><td>${esc(b.service ? b.service.name : '')}</td><td>${new Date(b.slot_start).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td><td>${pill(b.status)}</td></tr>`).join('')}</tbody></table>`
        : '<div class="empty"><h3>No bookings yet</h3><p class="muted">Consultations you book while signed in will appear here.</p><a class="btn sm" href="/consultation">Book a consultation</a></div>'}`;
    },
    async settings() {
      panel.innerHTML = `<h2>Account <em>settings</em></h2>
        <form id="pw" class="admin-card form-grid" style="max-width:640px" novalidate><h3 class="full">Change password</h3>
          <div class="field"><label for="pw1">New password</label><input class="input" id="pw1" type="password" autocomplete="new-password" minlength="8"></div>
          <div class="field"><label for="pw2">Confirm new password</label><input class="input" id="pw2" type="password" autocomplete="new-password" minlength="8"></div>
          <p class="form-msg full" id="pwMsg" role="status"></p><div><button class="btn" type="submit">Update password</button></div></form>
        <form id="em" class="admin-card form-grid" style="max-width:640px" novalidate><h3 class="full">Change email</h3>
          <div class="field full"><label for="em1">New email</label><input class="input" id="em1" type="email" autocomplete="email" placeholder="${esc(user.email)}"></div>
          <p class="form-msg full" id="emMsg" role="status"></p><div><button class="btn ghost" type="submit">Send confirmation</button></div></form>
        <div class="admin-card" style="max-width:640px;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap"><div><h3>Sign out</h3><p class="muted">Sign out of your account on this device.</p></div><button class="btn ghost" id="so2">Sign out</button></div>`;
      $('#pw').onsubmit = async e => { e.preventDefault(); const a = $('#pw1').value, b = $('#pw2').value, m = $('#pwMsg');
        if (a.length < 8) return (m.className = 'form-msg err full', m.textContent = 'Use at least 8 characters.'); if (a !== b) return (m.className = 'form-msg err full', m.textContent = 'The passwords don’t match.');
        const { error } = await sb.auth.updateUser({ password: a }); m.className = 'form-msg full ' + (error ? 'err' : 'ok'); m.textContent = error ? error.message : 'Password updated.'; if (!error) e.target.reset(); };
      $('#em').onsubmit = async e => { e.preventDefault(); const v = $('#em1').value.trim(), m = $('#emMsg'); if (!/^\S+@\S+\.\S+$/.test(v)) return (m.className = 'form-msg err full', m.textContent = 'Enter a valid email.');
        const { error } = await sb.auth.updateUser({ email: v }, { emailRedirectTo: location.origin + '/account' }); m.className = 'form-msg full ' + (error ? 'err' : 'ok'); m.textContent = error ? error.message : 'Check both inboxes to confirm the change.'; };
      $('#so2').onclick = async () => { await sb.auth.signOut(); location.replace('/'); };
    }
  };

  auth.ready().then(async s => {
    if (!s) { location.replace('/login?next=' + encodeURIComponent('/account' + location.hash)); return; }
    user = s.user;
    const { data } = await sb.from('profiles').select('full_name,phone,is_admin').eq('id', user.id).maybeSingle();
    profile = data || { full_name: (user.user_metadata && user.user_metadata.full_name) || '', phone: '', is_admin: false };
    addEventListener('hashchange', route); route();
    on('wish', () => { if ((location.hash || '#overview').startsWith('#saved')) VIEWS.saved(); });
  });
})();
