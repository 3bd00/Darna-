// صفحة الزبون: المنيو، السلة، نداء الويتر، متابعة الطلب
(function () {
  var sb = darnaClient();
  var params = new URLSearchParams(location.search);
  var token = (params.get('t') || '').trim();
  var app = document.getElementById('app');

  var S = {
    cats: [], items: [], cat: 'all', dish: null,
    cart: {}, note: '', state: null, sending: false, calling: false,
    seenCallStatus: {}, seenOrderStatus: {}, view: null, loaded: false, failed: false, badToken: false
  };

  // ---------- data ----------
  function loadMenu() {
    return Promise.all([
      sb.from('menu_categories').select('id,slug,name,sort').order('sort'),
      sb.from('menu_items').select('id,category_id,slug,name,description,price,art,fx,tag,image_url,available,sort').order('sort')
    ]).then(function (r) {
      if (r[0].error || r[1].error) throw (r[0].error || r[1].error);
      S.cats = r[0].data; S.items = r[1].data; S.loaded = true; S.failed = false;
    });
  }

  function poll() {
    if (!token) return Promise.resolve();
    return sb.rpc('guest_state', { p_token: token }).then(function (r) {
      if (r.error) return;
      var st = r.data;
      if (!st || !st.ok) { S.badToken = true; clearInterval(timer); render(); return; }
      announceChanges(S.state, st);
      S.state = st;
      renderHeader(); renderNotice(); renderBottom();
      if (S.view === 'orders' || S.view === 'call') renderView();
    });
  }

  function announceChanges(prev, next) {
    (next.calls || []).forEach(function (c) {
      var before = S.seenCallStatus[c.id];
      if (before === 'open' && c.status === 'ack') toast('الويتر استلم نداءك وجاي');
      S.seenCallStatus[c.id] = c.status;
    });
    (next.orders || []).forEach(function (o) {
      var before = S.seenOrderStatus[o.id];
      if (before && before !== o.status) {
        if (o.status === 'prep') toast('المطبخ بدأ يحضّر طلبك');
        if (o.status === 'ready') toast('طلبك جاهز وجاي لطاولتك');
      }
      S.seenOrderStatus[o.id] = o.status;
    });
    if (prev && prev.open && !next.open) toast('انسكر الحساب. شكراً لزيارتكم دارنا');
  }

  var timer = null;
  function startPolling() {
    clearInterval(timer);
    timer = setInterval(poll, 4000);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || S.badToken || !token) { clearInterval(timer); } else { poll(); startPolling(); }
  });

  // ---------- helpers ----------
  function isOpen() { return !!(S.state && S.state.open); }
  function isGrace() { return !!(S.state && S.state.grace); }
  function cartCount() { return Object.keys(S.cart).reduce(function (a, k) { return a + S.cart[k]; }, 0); }
  function itemById(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }
  function ago(ts) {
    var s = Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 1000));
    if (s < 60) return 'هسه';
    var m = Math.floor(s / 60);
    return m === 1 ? 'قبل دقيقة' : m === 2 ? 'قبل دقيقتين' : 'قبل ' + m + (m <= 10 ? ' دقايق' : ' دقيقة');
  }

  function catOf(it) { return S.cats.filter(function (c) { return c.id === it.category_id; })[0] || { name: '', slug: '' }; }
  function photoOf(it) { var c = catOf(it); return dishPhoto(it, c.name + ' ' + c.slug); }
  function photo(it, eager) {
    var m = photoOf(it);
    return m ? '<img src="' + esc(m.src) + '" alt=""' + (eager ? '' : ' loading="lazy"') + '>' : '<span class="no-photo">' + ms('restaurant', 30) + '</span>';
  }
  function tag(it) {
    if (!it.available) return '<span class="pill red">خلص هسه</span>';
    if (!it.tag) return '';
    var tone = { 'حار': 'red', 'جديد': 'green', 'عرض اليوم': 'blue' }[it.tag] || 'amber';
    return '<span class="pill ' + tone + '">' + (it.tag === 'حار' ? ms('local_fire_department', 14) : '') + esc(it.tag) + '</span>';
  }
  function addButton(it, cls) {
    if (!it.available) return '<button class="btn ' + (cls || '') + '" disabled>خلص هسه</button>';
    return '<button class="btn ' + (cls || '') + '" data-add="' + it.id + '" aria-label="أضف ' + esc(it.name) + ' للطلب">' + addLabel(it.id) + '</button>';
  }
  function addLabel(id) {
    var n = S.cart[id];
    return ms('add', 20) + '<span>أضف للطلب</span>' + (n ? '<b class="n">' + n + '</b>' : '');
  }
  function priceTag(it) { return it.price == null ? '' : '<span class="price">' + fmtPrice(it.price) + '</span>'; }

  // ---------- menu ----------
  function featured() {
    var ok = S.items.filter(function (it) { return it.available && photoOf(it); });
    return ok.filter(function (it) { return it.tag === 'عرض اليوم'; })[0] || ok[0] || null;
  }

  function heroCard(it) {
    return '<article class="hero card"><button type="button" class="open" data-dish="' + it.id + '" aria-label="تفاصيل ' + esc(it.name) + '"></button>' +
      '<div class="pic">' + photo(it, true) + (it.tag ? tag(it) : '') + '</div>' +
      '<div class="body"><div class="split"><h2>' + esc(it.name) + '</h2>' + priceTag(it) + '</div>' +
      (it.description ? '<p class="muted">' + esc(it.description) + '</p>' : '') + addButton(it, 'block') + '</div></article>';
  }

  function dishCard(it) {
    return '<article class="dish card' + (it.available ? '' : ' out') + '"><button type="button" class="open" data-dish="' + it.id + '" aria-label="تفاصيل ' + esc(it.name) + '"></button>' +
      '<div class="pic">' + photo(it) + '</div><div class="body">' + tag(it) + '<h3>' + esc(it.name) + '</h3>' +
      (it.description ? '<p class="muted">' + esc(it.description) + '</p>' : '') +
      '<div class="split">' + priceTag(it) + addButton(it) + '</div></div></article>';
  }

  function renderMenu() {
    var list = document.getElementById('menu');
    if (!list) return;
    if (S.failed) {
      setHTML(list, '<div class="state"><span class="disc red">' + ms('wifi_off', 36) + '</span><h2>انقطع الاتصال</h2><p>ما گدرنا نحمّل المنيو. تأكد من الإنترنت وجرّب مرة ثانية.</p><button class="btn block" data-retry>جرّب مرة ثانية</button></div>');
      return;
    }
    if (!S.loaded) { setHTML(list, '<p class="sr" role="status">دنحمّل المنيو…</p><div class="sk tall"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div>'); return; }
    setHTML(document.getElementById('chips'), [{ slug: 'all', name: 'الكل' }].concat(S.cats).map(function (c) {
      var on = S.cat === c.slug;
      return '<button class="chip' + (on ? ' on' : '') + '" data-cat="' + esc(c.slug) + '" aria-pressed="' + on + '">' + esc(c.name) + '</button>';
    }).join(''));
    var all = S.cat === 'all', hero = all ? featured() : null;
    var h = S.cats.filter(function (c) { return all || c.slug === S.cat; }).map(function (c) {
      var its = S.items.filter(function (x) { return x.category_id === c.id; });
      // الصنف المميز طالع فوك، فما نعيده إلا إذا هو الوحيد بقسمه
      if (hero && its.length > 1) its = its.filter(function (x) { return x !== hero; });
      return its.length ? '<section><h2>' + esc(c.name) + '</h2><div class="dishes">' + its.map(dishCard).join('') + '</div></section>' : '';
    }).join('');
    setHTML(list, (hero ? heroCard(hero) : '') + (h || '<p class="none muted">ماكو أصناف بهذا القسم هسه.</p>') +
      (S.items.some(function (it) { var m = photoOf(it); return m && m.stock; }) ? '<p class="fine muted">الصور تعبيرية، والتقديم ممكن يختلف.</p>' : ''));
  }

  // عدّاد السلة على الأزرار، بدون إعادة رسم القائمة حتى يبقى التركيز ومكان التمرير
  function syncCart() {
    document.querySelectorAll('[data-add]').forEach(function (b) { setHTML(b, addLabel(Number(b.getAttribute('data-add')))); });
    renderBottom();
  }

  // ---------- header, notices, bottom ----------
  function statusPill() {
    var st = S.state;
    if (!token || !st) return '';
    return st.open ? '<span class="pill green">مفتوحة</span>' : st.grace ? '<span class="pill amber">انسكر الحساب</span>' : '<span class="pill">مسكّرة</span>';
  }
  function tableLine() { return !token ? 'تصفّح المنيو' : S.state ? 'طاولة ' + S.state.table : 'لحظة…'; }

  function renderHeader() {
    setHTML(document.getElementById('status'), statusPill());
    setHTML(document.getElementById('table'), tableLine());
    var b = document.getElementById('callBtn');
    if (b) b.disabled = !(isOpen() || isGrace());
  }

  function lastCall() {
    return ((S.state && S.state.calls) || []).filter(function (c) { return c.status !== 'done'; })
      .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); })[0];
  }

  function callCard(c) {
    var ack = c.status === 'ack';
    return '<div class="call-state' + (ack ? ' ack' : '') + '"><span class="disc">' + ms(ack ? 'directions_walk' : 'schedule', 26) + '</span>' +
      '<div><h3>' + (ack ? 'الويتر استلم نداءك وجاي' : 'وصل نداءك للويتر') + '</h3><p class="muted">طلبك: ' + CALL_LABELS[c.kind] + ' · ' + ago(c.created_at) + '</p></div></div>';
  }

  function renderNotice() {
    var h = '', st = S.state;
    if (!token) {
      h = '<div class="note-line">' + ms('qr_code_2', 26) + '<span>امسح الكود اللي على طاولتك حتى تكدر تطلب وتنادي الويتر.</span></div>';
    } else if (st && st.grace) {
      h = '<div class="state"><span class="disc green">' + ms('receipt_long', 36) + '</span><h2>بالعافية! انسكر الحساب</h2><p>شكراً لزيارتكم دارنا. إذا احتاجيتوا ماي أو الويتر، تكدرون تنادون لعشر دقايق.</p>' +
        '<div class="two"><button class="btn sky" data-call="water">' + ms('water_drop') + 'اطلب ماي</button><button class="btn" data-call="waiter">' + ms('support_agent') + 'نادي الويتر</button></div></div>';
    } else if (st && !st.open) {
      h = '<div class="note-line">' + ms('lock_clock', 26) + '<span><b>الطاولة بعدها ما انفتحت.</b> تصفّح المنيو براحتك، وبس يفتحها الويتر تكدر تطلب من هنا.</span></div>';
    }
    var c = lastCall();
    if (c) h += '<div class="card">' + callCard(c) + '</div>';
    setHTML(document.getElementById('notice'), h);
  }

  function cartTotal() {
    var t = 0;
    for (var k in S.cart) { var it = itemById(Number(k)); if (!it || it.price == null) return null; t += it.price * S.cart[k]; }
    return t;
  }

  function renderBottom() {
    var n = cartCount(), orders = (S.state && S.state.orders) || [], total = cartTotal();
    var h = '';
    if (n) h += '<button class="btn cart" data-go="cart"><span class="split"><b class="n">' + n + '</b>سلتك</span><span>' + (total ? fmtPrice(total) : 'راجع وأرسل') + '</span></button>';
    if (orders.length) h += '<button class="btn soft' + (n ? '' : ' wide') + '" data-go="orders">' + ms('receipt_long') + 'طلباتي</button>';
    setHTML(document.getElementById('bottom'), h && '<div class="bar">' + h + '</div>');
  }

  // ---------- views: كل شاشة تنفتح فوك المنيو، وزر الرجوع بالتلفون يسدها ----------
  var opener = null;
  function go(name) {
    if (!S.view) { opener = document.activeElement; history.pushState({ darna: 1 }, ''); }
    S.view = name; renderView();
    var f = document.querySelector('#view [data-close]');
    if (f) f.focus({ preventScroll: true });
  }
  function closeView() { if (S.view) history.back(); }
  window.addEventListener('popstate', function () {
    keepNote(); S.view = null; renderView();
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  });
  if (history.state && history.state.darna) history.replaceState(null, '');
  function keepNote() { var n = document.getElementById('note'); if (n) S.note = n.value; }

  function page(title, extra, body, foot) {
    return '<div class="view" role="dialog" aria-modal="true" aria-label="' + title + '"><div class="in"><header class="split"><div class="brand">' +
      '<button class="round" data-close aria-label="رجوع للمنيو">' + ms('arrow_forward', 24) + '</button><div><h1>' + title + '</h1><p>' + tableLine() + ' · ' + esc(DARNA.restaurantName) + '</p></div></div>' + extra + '</header>' +
      '<main class="stack">' + body + '</main>' + (foot ? '<footer class="stack">' + foot + '</footer>' : '') + '</div></div>';
  }

  function dishView(it) {
    var m = photoOf(it);
    return '<div class="scrim" data-backdrop><div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(it.name) + '"><div class="pic">' + photo(it, true) +
      '<button class="round" data-close aria-label="إغلاق">' + ms('close', 24) + '</button>' + (m && m.stock ? '<span class="pill">صورة تعبيرية</span>' : '') + '</div>' +
      '<div class="body">' + tag(it) + '<div class="split"><h1>' + esc(it.name) + '</h1>' + priceTag(it) + '</div>' + (it.description ? '<p class="muted">' + esc(it.description) + '</p>' : '') + addButton(it, 'block') + '</div></div></div>';
  }

  function callView() {
    var open = isOpen(), grace = isGrace(), c = lastCall();
    return page('شتحتاج؟', statusPill(), '<div class="calls">' + ['waiter', 'water', 'bill', 'clean'].map(function (k) {
      var ok = (open || (grace && (k === 'waiter' || k === 'water'))) && !S.calling;
      return '<button class="card ' + k + '" data-call="' + k + '"' + (ok ? '' : ' disabled') + '><span class="disc">' + ms(CALL_ICONS[k], 32) + '</span>' + CALL_LABELS[k] + '</button>';
    }).join('') + '</div>' + (c ? '<section class="card stack" aria-live="polite">' + callCard(c) + '</section>' : '') +
      '<p class="note-line">' + ms('schedule') + 'إذا ما رد الويتر خلال ' + DARNA.escalateAfterSec + ' ثانية، يتنبّه المشرف.</p>',
      '<p class="note-line">' + ms('info') + 'حتى بعد تسكير الحساب، تكدر تطلب ماي أو تنادي الويتر لعشر دقايق.</p>');
  }

  function cartView() {
    var total = cartTotal(), ids = Object.keys(S.cart).map(Number);
    if (!ids.length) return page('سلتك', '', '<div class="state"><span class="disc">' + ms('restaurant', 36) + '</span><h2>سلتك فارغة</h2><button class="btn block" data-close>رجوع للمنيو</button></div>');
    return page('سلتك', '<button class="link" data-close>أضف بعد</button>', ids.map(function (id) {
      var it = itemById(id); if (!it) return '';
      return '<article class="line card"><div class="pic">' + photo(it) + '</div><div class="body"><h3>' + esc(it.name) + '</h3>' + priceTag(it) + '</div>' +
        '<div class="qty"><button data-inc="' + id + '" aria-label="زيد ' + esc(it.name) + '">' + ms('add', 20) + '</button><b>' + S.cart[id] + '</b><button data-dec="' + id + '" aria-label="نقّص ' + esc(it.name) + '">' + ms('remove', 20) + '</button></div></article>';
    }).join('') + '<section class="card"><label for="note">ملاحظة للمطبخ</label><textarea id="note" maxlength="200" placeholder="مثلاً: بدون بصل">' + esc(S.note) + '</textarea></section>' +
      (total ? '<section class="total split"><span class="muted">المجموع الكلي</span><b>' + fmtPrice(total) + '</b></section>' : ''),
      (isOpen() ? '' : '<p class="note-line">' + ms('info') + (token ? 'الطاولة مسكّرة هسه. اطلب من الويتر يفتحها حتى تكدر ترسل.' : 'امسح الكود اللي على طاولتك حتى تكدر ترسل الطلب.') + '</p>') +
      '<button class="btn block big" data-send' + (isOpen() && !S.sending ? '' : ' disabled') + '>' + ms('send') + (S.sending ? 'دنرسل…' : 'أرسل الطلب للمطبخ') + '</button>');
  }

  function ordersView() {
    var order = ['new', 'prep', 'ready', 'served'], icons = ['check', 'skillet', 'room_service', 'done_all'], tone = { new: 'blue', prep: 'amber', ready: 'green', served: 'green' };
    return page('طلباتي', '<button class="btn sky" data-go="call"' + (isOpen() || isGrace() ? '' : ' disabled') + '>' + ms('notifications_active') + 'نادي الويتر</button>',
      ((S.state && S.state.orders) || []).slice().reverse().map(function (o) {
        var idx = order.indexOf(o.status);
        return '<article class="card stack"><div class="split"><div><h2>طلب #' + o.id + '</h2><p class="muted">' + ago(o.created_at) + '</p></div><span class="pill ' + (tone[o.status] || '') + '">' + (STATUS_LABELS[o.status] || '') + '</span></div>' +
          (idx < 0 ? '' : '<ol class="steps">' + order.map(function (s, i) {
            var c = i < idx || o.status === 'served' ? 'done' : i === idx ? 'now' : '';
            return '<li class="' + c + '"' + (i === idx ? ' aria-current="step"' : '') + '><i>' + ms(c === 'done' ? 'check' : icons[i], 20) + '</i>' + STATUS_LABELS[s] + '</li>';
          }).join('') + '</ol>') +
          '<ul class="items">' + (o.items || []).map(function (x) { return '<li>' + x.qty + ' × ' + esc(x.name) + '</li>'; }).join('') + '</ul></article>';
      }).join('') || '<div class="state"><h2>ما عندك طلبات بعد</h2></div>');
  }

  function renderView() {
    var host = document.getElementById('view'), it = itemById(S.dish);
    if (!host) return;
    document.body.classList.toggle('locked', !!S.view);
    setHTML(host, S.view === 'dish' && it ? dishView(it) : S.view === 'call' ? callView() : S.view === 'cart' ? cartView() : S.view === 'orders' ? ordersView() : '');
  }

  // ---------- actions ----------
  function add(id) {
    var it = itemById(id);
    if (!it || !it.available) return;
    S.cart[id] = (S.cart[id] || 0) + 1;
    syncCart();
    if (S.view === 'dish') { closeView(); toast('انضاف ' + it.name + ' للسلة'); }
  }

  function send() {
    keepNote();
    var items = Object.keys(S.cart).map(function (k) { return { id: Number(k), qty: S.cart[k] }; });
    if (!items.length) return;
    S.sending = true; renderView();
    sb.rpc('guest_order', { p_token: token, p_items: items, p_note: S.note || '' }).then(function (r) {
      S.sending = false;
      if (r.error) {
        toast(/item_unavailable/.test(r.error.message || '') ? 'صنف من طلبك خلص هسه، شيله وجرب مرة ثانية' : 'ما وصل الطلب، جرّب مرة ثانية', 'error');
        renderView(); return;
      }
      var d = r.data || {};
      if (!d.ok) {
        var m = { table_closed: 'الطاولة مسكّرة، اطلب من الويتر يفتحها', too_fast: 'لحظة، توك باعث طلب', bad_items: 'السلة فارغة', bad_token: 'الكود مو صحيح' };
        toast(m[d.error] || 'ما وصل الطلب، جرّب مرة ثانية', 'error'); renderView(); return;
      }
      S.cart = {}; S.note = '';
      toast('وصل طلبك للمطبخ');
      syncCart();
      poll().then(function () { go('orders'); });
    });
  }

  function call(kind) {
    S.calling = true; renderView();
    sb.rpc('guest_call', { p_token: token, p_kind: kind }).then(function (r) {
      S.calling = false;
      var d = (r && r.data) || {};
      if (r.error || !d.ok) {
        var m = { table_closed: 'الطاولة مسكّرة هسه', too_many: 'وصلت نداءات هواية، الويتر جاي', bad_kind: 'صار خطأ' };
        toast(m[d.error] || 'ما وصل النداء، جرّب مرة ثانية', 'error'); renderView(); return;
      }
      toast(d.duplicate ? 'نداءك واصل من قبل، الويتر جاي' : 'وصل نداءك للويتر');
      poll();
    });
  }

  document.addEventListener('click', function (e) {
    if (e.target.hasAttribute('data-backdrop')) { closeView(); return; }
    var t = e.target.closest('button');
    if (!t) return;
    var a = function (n) { return t.getAttribute('data-' + n); };
    if (a('add')) add(Number(a('add')));
    else if (a('dish')) { S.dish = Number(a('dish')); go('dish'); }
    else if (a('cat')) { S.cat = a('cat'); renderMenu(); scrollTo(0, 0); }
    else if (a('go')) go(a('go'));
    else if (t.hasAttribute('data-close')) closeView();
    else if (a('call')) { if (!S.calling) call(a('call')); }
    else if (t.hasAttribute('data-send')) send();
    else if (t.hasAttribute('data-retry')) { S.failed = false; renderMenu(); start(); }
    else if (a('inc') || a('dec')) {
      keepNote();
      var id = Number(a('inc') || a('dec')), key = a('inc') ? 'inc' : 'dec';
      S.cart[id] = (S.cart[id] || 0) + (key === 'inc' ? 1 : -1);
      if (S.cart[id] <= 0) delete S.cart[id];
      renderView(); syncCart();
      var again = document.querySelector('[data-' + key + '="' + id + '"]');
      if (again) again.focus({ preventScroll: true });
    }
  });
  document.addEventListener('keydown', function (e) {
    if (!S.view) return;
    if (e.key === 'Escape') { closeView(); return; }
    if (e.key !== 'Tab') return;
    var f = document.querySelectorAll('#view button:not(:disabled), #view textarea');
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });

  // ---------- shell ----------
  function render() {
    if (S.badToken) {
      app.innerHTML = '<div class="alone"><div class="state"><span class="disc red">' + ms('qr_code_2', 36) + '</span><h1>الكود مو صحيح</h1><p>امسح الكود اللي على طاولتك مرة ثانية، أو اسأل أقرب ويتر.</p><a class="btn block" href="./">تصفّح المنيو بدون طاولة</a></div></div>';
      return;
    }
    app.innerHTML = '<header class="g-top"><div class="in"><div class="split"><div class="brand">' + logoSvg(46) + '<div><div class="name"><h1>' + esc(DARNA.restaurantName) + '</h1><span id="status" role="status"></span></div><p id="table"></p></div></div>' +
      (token ? '<button class="btn sky" id="callBtn" data-go="call" disabled>' + ms('notifications_active') + 'نادي الويتر</button>' : '') + '</div>' +
      '<nav class="chips" id="chips" aria-label="أقسام المنيو"></nav></div></header>' +
      '<div class="g-page"><div class="stack" id="notice" aria-live="polite"></div><main id="menu"></main></div><div id="bottom"></div><div id="view"></div>';
    renderHeader(); renderNotice(); renderMenu(); renderBottom();
  }

  function start() {
    loadMenu().catch(function () { S.failed = true; }).then(function () { if (!S.badToken) { renderMenu(); renderBottom(); } });
  }

  render();
  start();
  if (token) { poll().then(function () { if (!S.badToken) startPolling(); }); }
  setInterval(function () { if (S.state && !S.badToken) { renderNotice(); if (S.view === 'orders' || S.view === 'call') renderView(); } }, 5000);
})();
