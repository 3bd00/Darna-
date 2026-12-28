// صفحة الزبون: المنيو، السلة، نداء الويتر، متابعة الطلب
(function () {
  var sb = darnaClient();
  var params = new URLSearchParams(location.search);
  var token = (params.get('t') || '').trim();
  var app = document.getElementById('app');

  var S = {
    cats: [], items: [], cat: 'all', pick: null,
    cart: {}, note: '', state: null, sending: false, calling: false,
    seenCallStatus: {}, seenOrderStatus: {}, sheet: null, loaded: false, badToken: false
  };

  var I = {
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
    bag: 'M5 7h14l-1.2 13H6.2L5 7zM9 7V5a3 3 0 0 1 6 0v2',
    arrow: 'M19 12H5M11 18l-6-6 6-6',
    flame: 'M12 2c2.5 3.5 6 6 6 11a6 6 0 0 1-12 0c0-2.6 1.3-4.2 2.6-5.3 0 2.3 1.2 3.6 2.4 3.6 0-3.6-1.2-6 1-9.3z',
    check: 'M5 12l5 5L20 7',
    info: 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18M12 8h.01M11 12h1v5h1',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6'
  };

  // ---------- data ----------
  function loadMenu() {
    return Promise.all([
      sb.from('menu_categories').select('id,slug,name,sort').order('sort'),
      sb.from('menu_items').select('id,category_id,slug,name,description,price,art,fx,tag,image_url,available,sort').order('sort')
    ]).then(function (r) {
      if (r[0].error || r[1].error) throw (r[0].error || r[1].error);
      S.cats = r[0].data; S.items = r[1].data; S.loaded = true;
    });
  }

  function poll() {
    if (!token) return Promise.resolve();
    return sb.rpc('guest_state', { p_token: token }).then(function (r) {
      if (r.error) return;
      var st = r.data;
      if (!st || !st.ok) { S.badToken = true; render(); return; }
      announceChanges(S.state, st);
      S.state = st;
      renderHeader(); renderCalls(); renderBottom();
      if (S.sheet === 'orders') renderSheet();
      if (S.sheet === 'call') renderSheet();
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
    if (document.hidden) { clearInterval(timer); } else { poll(); startPolling(); }
  });

  // ---------- helpers ----------
  function isOpen() { return !!(S.state && S.state.open); }
  function isGrace() { return !!(S.state && S.state.grace); }
  function cartCount() { return Object.keys(S.cart).reduce(function (a, k) { return a + S.cart[k]; }, 0); }
  function itemById(id) { for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i]; return null; }
  function plural(n) { return n === 1 ? 'صنف واحد' : n === 2 ? 'صنفين' : n <= 10 ? n + ' أصناف' : n + ' صنف'; }
  function ago(ts) {
    var s = Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 1000));
    if (s < 60) return 'هسه';
    var m = Math.floor(s / 60);
    return m === 1 ? 'قبل دقيقة' : m === 2 ? 'قبل دقيقتين' : 'قبل ' + m + ' دقايق';
  }

  function tags(it) {
    var h = '';
    if (it.tag === 'حار') h += '<span class="tag hot">' + icon(I.flame, 11, 0, 'none').replace('fill="none"', 'fill="currentColor"') + 'حار</span>';
    else if (it.tag) h += '<span class="tag">' + esc(it.tag) + '</span>';
    return h;
  }

  function addButton(it, big) {
    var count = S.cart[it.id] || 0;
    var dis = !it.available ? ' disabled' : '';
    var badge = count ? '<span class="badge">' + count + '</span>' : '';
    if (big) {
      return '<button class="btn" data-add="' + it.id + '"' + dis + ' style="position:relative">' + icon(I.plus, 18, 2.6) + 'أضف للطلب' + badge + '</button>';
    }
    return '<button class="icon-btn" data-add="' + it.id + '" aria-label="أضف ' + esc(it.name) + '"' + dis + '>' + icon(I.plus, 20, 2.6) + badge + '</button>';
  }

  function catOf(it) { return S.cats.filter(function (c) { return c.id === it.category_id; })[0] || { name: '', slug: '' }; }
  function mediaOf(it) { var c = catOf(it); return dishMedia(it, c.name + ' ' + c.slug); }

  // ---------- menu: one big real shot, dishes under it ----------
  var screen = null;

  function visibleItems() {
    return S.items.filter(function (it) { return S.cat === 'all' || catOf(it).slug === S.cat; });
  }

  function row(it) {
    var on = it.id === S.pick, m = mediaOf(it);
    return '<div class="d-row' + (on ? ' on' : '') + (it.available ? '' : ' out') + '" data-row="' + it.id + '">' +
      '<button type="button" class="d-pick" data-pick="' + it.id + '" aria-pressed="' + on + '">' +
      '<span class="d-thumb">' + (m ? '<img src="' + esc(m.still) + '" alt="" loading="lazy">' : '') + '</span>' +
      '<span class="d-txt"><span class="nm">' + esc(it.name) + '</span>' +
      (it.description ? '<span class="ds">' + esc(it.description) + '</span>' : '') +
      '<span class="pr">' + (it.available ? fmtPrice(it.price) : 'خلص هسه') + '</span></span></button>' +
      (it.available ? addButton(it) : '') + '</div>';
  }

  function renderMenu() {
    var list = document.getElementById('menu'), chips = document.getElementById('chips');
    if (!list) return;
    if (!S.loaded) { setHTML(list, '<p class="d-msg">دنحمّل المنيو…</p>'); return; }
    var items = visibleItems();
    if (items.length && !items.some(function (x) { return x.id === S.pick; })) {
      // نبدي بصنف متوفر وعنده لقطة، حتى الشاشة تفتح على شي حقيقي
      var ok = items.filter(function (x) { return x.available; });
      S.pick = (ok.filter(mediaOf)[0] || ok[0] || items[0]).id;
    }
    setHTML(chips, [{ slug: 'all', name: 'الكل' }].concat(S.cats).map(function (c) {
      var on = S.cat === c.slug;
      return '<button class="chip' + (on ? ' on' : '') + '" data-cat="' + esc(c.slug) + '" aria-pressed="' + on + '">' + esc(c.name) + '</button>';
    }).join(''));
    var h = S.cats.map(function (c) {
      var its = items.filter(function (x) { return x.category_id === c.id; });
      if (!its.length) return '';
      return '<section>' + (S.cat === 'all' ? '<h2>' + esc(c.name) + '</h2>' : '') + its.map(row).join('') + '</section>';
    }).join('');
    list.innerHTML = h || '<p class="d-msg">ماكو أصناف بهذا القسم هسه.</p>';
    list.__html = null;
    renderPick();
  }

  // يحدّث الاختيار بدون إعادة رسم القائمة، حتى يبقى التركيز ومكان التمرير
  function renderPick() {
    var it = itemById(S.pick);
    document.querySelectorAll('[data-row]').forEach(function (r) {
      var on = Number(r.getAttribute('data-row')) === S.pick;
      r.classList.toggle('on', on);
      r.querySelector('.d-pick').setAttribute('aria-pressed', on);
    });
    if (!it || !screen) return;
    var m = mediaOf(it);
    screen.show(it.id, m, it.name);
    setHTML(document.getElementById('pickInfo'),
      '<div class="h-tx" aria-live="polite"><div class="h-tags">' + tags(it) + (m && m.stock ? '<span class="h-stock">لقطة تعبيرية</span>' : '') + '</div>' +
      '<h1>' + esc(it.name) + '</h1>' + (it.description ? '<p>' + esc(it.description) + '</p>' : '') +
      '<span class="h-price">' + fmtPrice(it.price) + '</span></div>' +
      (it.available ? addButton(it, true) : '<span class="tag hot">خلص هسه</span>'));
  }

  // ---------- header, notices, calls, bottom ----------
  function renderHeader() {
    var el = document.getElementById('status');
    var notice = document.getElementById('notice');
    if (!el) return;
    if (!token) {
      setHTML(el, '<span class="dot"></span>تصفّح المنيو');
      setHTML(notice, icon(I.info, 18, 2) + '<span>امسح الكود اللي على طاولتك حتى تكدر تطلب وتنادي الويتر.</span>');
      notice.classList.remove('hidden');
      return;
    }
    var st = S.state;
    if (!st) { setHTML(el, '<span class="dot"></span>…'); return; }
    if (st.open) {
      setHTML(el, '<span class="dot on"></span>طاولة ' + st.table + ' · مفتوحة');
      notice.classList.add('hidden');
    } else if (st.grace) {
      setHTML(el, '<span class="dot warn"></span>طاولة ' + st.table + ' · انسكر الحساب');
      setHTML(notice, icon(I.info, 18, 2) + '<span>انسكر الحساب. تكدرون تنادون الويتر أو تطلبون ماي لدقايق قليلة.</span>');
      notice.classList.remove('hidden');
    } else {
      setHTML(el, '<span class="dot"></span>طاولة ' + st.table + ' · مسكّرة');
      setHTML(notice, icon(I.info, 18, 2) + '<span>الطاولة بعدها ما انفتحت. الويتر يفتحها من تكعدون، وبعدها تكدرون تطلبون وتنادون من هنا.</span>');
      notice.classList.remove('hidden');
    }
    document.getElementById('callBtn').disabled = !(st.open || st.grace);
  }

  function renderCalls() {
    var box = document.getElementById('calls');
    if (!box) return;
    var calls = (S.state && S.state.calls || []).filter(function (c) { return c.status !== 'done'; }).slice(0, 3);
    setHTML(box, calls.map(function (c) {
      var ack = c.status === 'ack';
      return '<div class="g-call' + (ack ? ' ack' : '') + '">' + icon(ack ? I.check : CALL_ICONS[c.kind], 18, 2) +
        '<span>' + (ack ? 'الويتر استلم: ' : 'نداء: ') + CALL_LABELS[c.kind] + '</span>' +
        '<span class="time">' + (ack ? 'جاي لطاولتك' : ago(c.created_at)) + '</span></div>';
    }).join(''));
  }

  function renderBottom() {
    var box = document.getElementById('bottom');
    if (!box) return;
    var n = cartCount();
    var orders = (S.state && S.state.orders) || [];
    var active = orders.filter(function (o) { return o.status !== 'served'; }).length;
    var h = '';
    if (orders.length) {
      h += '<button class="orders-pill" data-open="orders">' + icon(I.receipt, 18, 2) + 'طلباتي' + (active ? ' · ' + active + ' قيد التحضير' : '') + '</button>';
    }
    var changed = n !== S.lastCount;
    S.lastCount = n;
    if (n) {
      h += '<button class="cart-bar" data-open="cart"><span style="display:flex;align-items:center;gap:12px"><span class="cnt" id="cartCnt">' + icon(I.bag, 22, 2.2) + '<b>' + n + '</b></span>سلتك · ' + plural(n) + '</span>' +
        '<span style="display:flex;align-items:center;gap:6px">' + (isOpen() ? 'راجع وأرسل' : 'راجع السلة') + icon(I.arrow, 18, 2.4) + '</span></button>';
    }
    setHTML(box, h);
    var cnt = document.getElementById('cartCnt');
    if (cnt && changed) { cnt.classList.remove('bump'); void cnt.offsetWidth; cnt.classList.add('bump'); }
  }

  // ---------- sheets ----------
  function openSheet(name) { S.sheet = name; renderSheet(); }
  function closeSheet() { S.sheet = null; setHTML(document.getElementById('sheet'), ''); }

  function renderSheet() {
    var host = document.getElementById('sheet');
    if (!S.sheet) { setHTML(host, ''); return; }
    var body = '';
    if (S.sheet === 'call') {
      var open = isOpen(), grace = isGrace();
      var opts = ['waiter', 'water', 'bill', 'clean'].map(function (k) {
        var ok = open || (grace && (k === 'waiter' || k === 'water'));
        var color = 'var(--gold)';
        return '<button class="opt" data-call="' + k + '"' + (ok && !S.calling ? '' : ' disabled') + '>' + icon(CALL_ICONS[k], 24, 2, color) + CALL_LABELS[k] + '</button>';
      }).join('');
      body = '<h2 class="serif" style="font-size:24px">شتحتاج؟</h2>' +
        '<p class="muted" style="margin:2px 0 14px;font-size:13px">النداء يوصل للويتر المسؤول عن طاولتكم.</p>' +
        '<div class="opt-grid">' + opts + '</div>' +
        '<button class="btn ghost block" data-close style="margin-top:12px">إلغاء</button>';
    } else if (S.sheet === 'cart') {
      var ids = Object.keys(S.cart).map(Number);
      var total = 0, allPriced = true;
      var lines = ids.map(function (id) {
        var it = itemById(id); if (!it) return '';
        if (it.price == null) allPriced = false; else total += it.price * S.cart[id];
        return '<div class="c-line"><span class="nm">' + esc(it.name) + '</span>' +
          '<span class="qty"><button data-dec="' + id + '" aria-label="نقّص">−</button><span>' + S.cart[id] + '</span><button data-inc="' + id + '" aria-label="زيد">+</button></span></div>';
      }).join('');
      var closedMsg = isOpen() ? '' : '<div class="g-notice" style="margin:12px 0 0">' + icon(I.info, 18, 2) + '<span>' + (token ? 'الطاولة مسكّرة هسه. اطلب من الويتر يفتحها حتى تكدر ترسل.' : 'امسح الكود اللي على طاولتك حتى تكدر ترسل الطلب.') + '</span></div>';
      body = '<h2 class="serif" style="font-size:24px">سلتك</h2>' + lines +
        (allPriced && ids.length ? '<div style="display:flex;justify-content:space-between;padding:12px 0;font-size:17px;font-weight:800"><span>المجموع</span><span>' + fmtPrice(total) + '</span></div>' : '') +
        '<label for="note" style="margin-top:12px">ملاحظة للمطبخ (اختياري)</label><textarea id="note" maxlength="200" placeholder="مثلاً: بدون بصل">' + esc(S.note) + '</textarea>' +
        closedMsg +
        '<button class="btn block" data-send style="margin-top:14px;min-height:54px;font-size:16px"' + (isOpen() && !S.sending ? '' : ' disabled') + '>' + (S.sending ? 'دنرسل…' : 'أرسل الطلب للمطبخ') + '</button>' +
        '<button class="btn ghost block" data-close style="margin-top:8px">رجوع للمنيو</button>';
    } else if (S.sheet === 'orders') {
      var orders = ((S.state && S.state.orders) || []).slice().reverse();
      var stepsOrder = ['new', 'prep', 'ready', 'served'];
      body = '<h2 class="serif" style="font-size:24px;margin-bottom:12px">طلباتي</h2>' + orders.map(function (o) {
        var idx = stepsOrder.indexOf(o.status);
        var steps = stepsOrder.map(function (s, i) {
          var cls = i < idx || o.status === 'served' ? 'done' : i === idx ? 'now' : '';
          var mark = cls === 'done' ? icon(I.check, 14, 3) : '';
          return (i ? '<span class="bar' + (i <= idx ? ' done' : '') + '"></span>' : '') +
            '<span class="s ' + cls + '"><i class="' + (cls === 'now' ? 'pulse' : '') + '">' + mark + '</i>' + STATUS_LABELS[s] + '</span>';
        }).join('');
        var items = (o.items || []).map(function (x) { return x.qty + '× ' + esc(x.name); }).join(' · ');
        return '<div class="o-card"><div style="display:flex;justify-content:space-between;font-weight:800"><span>طلب #' + o.id + '</span><span class="muted" style="font-weight:500;font-size:12px">' + ago(o.created_at) + '</span></div>' +
          '<div style="font-size:14px">' + items + '</div><div class="steps">' + steps + '</div></div>';
      }).join('') + '<button class="btn ghost block" data-close>رجوع للمنيو</button>';
    }
    setHTML(host, '<div class="overlay" data-backdrop><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + body + '</div></div>');
  }

  // ---------- actions ----------
  function add(id, btn) {
    var it = itemById(id);
    if (!it || !it.available) return;
    S.cart[id] = (S.cart[id] || 0) + 1;
    if (btn) {
      var p = document.createElement('span');
      p.className = 'plus1'; p.textContent = '+1'; p.dir = 'ltr';
      btn.appendChild(p);
      setTimeout(function () { p.remove(); }, 900);
    }
    document.querySelectorAll('[data-add="' + id + '"]').forEach(function (x) {
      var b = x.querySelector('.badge');
      if (!b) { b = document.createElement('span'); b.className = 'badge'; x.appendChild(b); }
      b.textContent = S.cart[id];
    });
    var info = document.getElementById('pickInfo');
    if (info) info.__html = null; // عدّاد السلة تغيّر خارج setHTML
    renderBottom();
  }

  function send() {
    var note = document.getElementById('note');
    if (note) S.note = note.value;
    var items = Object.keys(S.cart).map(function (k) { return { id: Number(k), qty: S.cart[k] }; });
    if (!items.length) return;
    S.sending = true; renderSheet();
    sb.rpc('guest_order', { p_token: token, p_items: items, p_note: S.note || '' }).then(function (r) {
      S.sending = false;
      if (r.error) {
        toast(/item_unavailable/.test(r.error.message || '') ? 'صنف من طلبك خلص هسه، شيله وجرب مرة ثانية' : 'ما وصل الطلب، جرّب مرة ثانية', 'error');
        renderSheet(); return;
      }
      var d = r.data || {};
      if (!d.ok) {
        var m = { table_closed: 'الطاولة مسكّرة، اطلب من الويتر يفتحها', too_fast: 'لحظة، توك باعث طلب', bad_items: 'السلة فارغة', bad_token: 'الكود مو صحيح' };
        toast(m[d.error] || 'ما وصل الطلب، جرّب مرة ثانية', 'error'); renderSheet(); return;
      }
      S.cart = {}; S.note = '';
      toast('وصل طلبك للمطبخ');
      poll().then(function () { openSheet('orders'); renderMenu(); renderBottom(); });
    });
  }

  function call(kind) {
    S.calling = true; renderSheet();
    sb.rpc('guest_call', { p_token: token, p_kind: kind }).then(function (r) {
      S.calling = false;
      var d = (r && r.data) || {};
      if (r.error || !d.ok) {
        var m = { table_closed: 'الطاولة مسكّرة هسه', too_many: 'وصلت نداءات هواية، الويتر جاي', bad_kind: 'صار خطأ' };
        toast(m[d.error] || 'ما وصل النداء، جرّب مرة ثانية', 'error'); renderSheet(); return;
      }
      closeSheet();
      toast(d.duplicate ? 'نداءك واصل من قبل، الويتر جاي' : 'وصل نداءك للويتر');
      poll();
    });
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('button, a, [data-backdrop]');
    if (!t) return;
    if (t.hasAttribute('data-backdrop') && e.target === t) { closeSheet(); return; }
    if (t.hasAttribute('data-pick')) { S.pick = Number(t.getAttribute('data-pick')); renderPick(); return; }
    if (t.hasAttribute('data-add')) { add(Number(t.getAttribute('data-add')), t); return; }
    if (t.hasAttribute('data-cat')) { S.cat = t.getAttribute('data-cat'); renderMenu(); return; }
    if (t.hasAttribute('data-open')) { openSheet(t.getAttribute('data-open')); return; }
    if (t.id === 'callBtn') { openSheet('call'); return; }
    if (t.hasAttribute('data-close')) {
      var n = document.getElementById('note'); if (n) S.note = n.value;
      closeSheet(); renderMenu(); return;
    }
    if (t.hasAttribute('data-call')) { call(t.getAttribute('data-call')); return; }
    if (t.hasAttribute('data-send')) { send(); return; }
    if (t.hasAttribute('data-inc') || t.hasAttribute('data-dec')) {
      var nn = document.getElementById('note'); if (nn) S.note = nn.value;
      var id = Number(t.getAttribute('data-inc') || t.getAttribute('data-dec'));
      S.cart[id] = (S.cart[id] || 0) + (t.hasAttribute('data-inc') ? 1 : -1);
      if (S.cart[id] <= 0) delete S.cart[id];
      if (!cartCount()) { closeSheet(); renderMenu(); } else renderSheet();
      renderBottom();
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.sheet) closeSheet(); });

  // ---------- shell ----------
  function render() {
    if (S.badToken) {
      app.innerHTML = '<div class="center-screen"><h1 class="serif" style="font-size:30px">الكود مو صحيح</h1><p class="muted">امسح الكود اللي على طاولتك مرة ثانية، أو اسأل الويتر.</p></div>';
      return;
    }
    app.innerHTML =
      '<div class="hero"><div class="screen" id="screen"></div>' +
      '<header class="h-top"><div><span class="brand-name">' + esc(DARNA.restaurantName) + '</span><span class="g-status" id="status"></span></div>' +
      (token ? '<button class="call-btn" id="callBtn" disabled>' + icon(I.bell, 20, 2) + 'نادي الويتر</button>' : '') + '</header>' +
      '<div class="h-info" id="pickInfo"></div></div>' +
      '<div class="page"><nav class="g-chips hs" id="chips" aria-label="أقسام المنيو"></nav>' +
      '<div class="g-notice hidden" id="notice"></div><div class="g-calls" id="calls"></div>' +
      '<main id="menu"></main></div>' +
      '<div class="g-bottom" id="bottom"></div><div id="sheet"></div>';
    screen = createScreen(document.getElementById('screen'));
    renderHeader(); renderCalls(); renderMenu(); renderBottom();
  }

  render();
  loadMenu().then(function () { renderMenu(); }).catch(function () {
    document.getElementById('menu').innerHTML = '<div class="d-msg">ما گدرنا نحمّل المنيو. تأكد من الإنترنت وحدّث الصفحة.</div>';
  });
  if (token) { poll().then(startPolling); }
  setInterval(function () { if (S.state) renderCalls(); }, 5000);
})();
