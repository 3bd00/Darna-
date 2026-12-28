// صفحة الزبون: المنيو، السلة، نداء الويتر، متابعة الطلب
(function () {
  var sb = darnaClient();
  var params = new URLSearchParams(location.search);
  var token = (params.get('t') || '').trim();
  var app = document.getElementById('app');

  var S = {
    cats: [], items: [], layout: 'show', cat: 'all', pick: null,
    cart: {}, note: '', state: null, sending: false, calling: false,
    seenCallStatus: {}, seenOrderStatus: {}, sheet: null, loaded: false, badToken: false
  };
  try { S.layout = localStorage.getItem('darna.layout2') || 'show'; } catch (e) { /* storage blocked */ }

  var I = {
    show: 'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 9h1.5a2.5 2.5 0 0 1 0 5H16M8 2v2.5M12 2v2.5',
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    reels: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM10 9l5 3-5 3z',
    sections: 'M3 12V8a3 3 0 0 1 6 0v4zM15 12V8a3 3 0 0 1 6 0v4zM3 17h18M3 21h12',
    list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0',
    bag: 'M5 7h14l-1.2 13H6.2L5 7zM9 7V5a3 3 0 0 1 6 0v2',
    arrow: 'M19 12H5M11 18l-6-6 6-6',
    spark: 'M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z',
    flame: 'M12 2c2.5 3.5 6 6 6 11a6 6 0 0 1-12 0c0-2.6 1.3-4.2 2.6-5.3 0 2.3 1.2 3.6 2.4 3.6 0-3.6-1.2-6 1-9.3z',
    check: 'M5 12l5 5L20 7',
    info: 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18M12 8h.01M11 12h1v5h1',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6',
    up: 'M6 15l6-6 6 6'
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

  function visual(it) {
    return dishVisual(it) + (it.available ? '' : '<div class="soldout">خلص هسه</div>');
  }

  function fxLine(it) {
    return it.fx ? '<span class="m-fx">' + icon(I.spark, 11, 0).replace('fill="none"', 'fill="currentColor"') + esc(it.fx) + '</span>' : '';
  }

  // ---------- menu layouts ----------
  function visibleItems() {
    return S.items.filter(function (it) {
      if (S.cat === 'all') return true;
      var c = S.cats.filter(function (x) { return x.slug === S.cat; })[0];
      return c && it.category_id === c.id;
    });
  }

  function gridCard(it, i) {
    return '<div class="card m-card rise" style="animation-delay:' + (i * 0.05).toFixed(2) + 's">' +
      '<div class="arch">' + visual(it) + '<div class="tags">' + tags(it) + '</div></div>' +
      '<div class="m-body"><div class="m-name">' + esc(it.name) + '</div>' +
      '<div class="m-desc">' + esc(it.description) + '</div>' + fxLine(it) +
      '<div class="m-row"><span class="m-price">' + fmtPrice(it.price) + '</span>' + addButton(it) + '</div></div></div>';
  }

  function listRow(it, i) {
    return '<div class="m-li rise" style="animation-delay:' + (i * 0.04).toFixed(2) + 's">' +
      '<div class="arch">' + visual(it) + '</div>' +
      '<div class="info"><div style="display:flex;align-items:center;gap:6px"><span class="m-name">' + esc(it.name) + '</span>' + tags(it) + '</div>' +
      '<span class="m-desc">' + esc(it.description) + '</span><span class="m-price">' + fmtPrice(it.price) + '</span></div>' +
      addButton(it) + '</div>';
  }

  function reelCard(it, i) {
    return '<div class="m-reel"><div class="card">' +
      '<div class="arch">' + visual(it) + '<span class="fx">' + esc(it.fx ? 'أنميشن: ' + it.fx : '') + '</span><div class="tags">' + tags(it) + '</div></div>' +
      '<h2>' + esc(it.name) + '</h2><p class="muted" style="margin:0;font-size:14px;line-height:1.6">' + esc(it.description) + '</p>' +
      '<div class="m-row" style="margin-top:8px"><span class="m-price" style="font-size:16px">' + fmtPrice(it.price) + '</span>' + addButton(it, true) + '</div>' +
      (i === 0 ? '<div class="muted" style="display:flex;justify-content:center;gap:4px;font-size:12px;margin-top:6px">' + icon(I.up, 14, 2.4) + 'اسحب لفوك للوجبة الجاية</div>' : '') +
      '</div></div>';
  }

  // ---------- show layout: names beside a live stage ----------
  var show = null; // { stage, listKey }

  function closeShow() {
    if (!show) return;
    show.stage.destroy();
    show = null;
  }

  function showName(it) {
    var n = S.cart[it.id] || 0, on = it.id === S.pick;
    return '<button type="button" class="s-name' + (on ? ' on' : '') + (it.available ? '' : ' out') + '" role="radio" aria-checked="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-pick="' + it.id + '">' +
      '<span class="nm">' + esc(it.name) + '</span>' +
      '<span class="sub">' + (it.available ? fmtPrice(it.price) || esc(it.description) : 'خلص هسه') + '</span>' +
      (n ? '<b class="s-count">' + n + '</b>' : '') + '</button>';
  }

  function renderShow(box, list) {
    if (!show || !box.querySelector('.s-wrap')) {
      closeShow();
      box.innerHTML = '<div class="s-wrap"><div class="s-side"><div class="s-stage" id="stage"></div><div class="s-info" id="pickInfo" aria-live="polite"></div></div>' +
        '<div class="s-names" id="names" role="radiogroup" aria-label="أصناف المنيو"></div></div>';
      show = { stage: DarnaStage.create(document.getElementById('stage')), listKey: '' };
    }
    if (!list.length) {
      S.pick = null;
    } else if (!list.some(function (x) { return x.id === S.pick; })) {
      S.pick = (list.filter(function (x) { return x.available; })[0] || list[0]).id;
    }
    var h = '';
    S.cats.forEach(function (c) {
      var its = list.filter(function (x) { return x.category_id === c.id; });
      if (!its.length) return;
      h += (S.cat === 'all' ? '<h2>' + esc(c.name) + '</h2>' : '') + '<div class="s-group">' + its.map(showName).join('') + '</div>';
    });
    var key = list.map(function (x) { return x.id; }).join();
    var names = document.getElementById('names');
    if (show.listKey !== key) {
      show.listKey = key;
      names.innerHTML = '<i class="s-pill"></i><div id="nameList"></div>';
    }
    setHTML(document.getElementById('nameList'), h || '<p class="muted">ماكو أصناف بهذا القسم هسه.</p>');
    renderPick();
  }

  // يحدّث الاختيار بدون ما يعيد رسم الأسماء، حتى يبقى التركيز والحركة
  function renderPick() {
    var it = itemById(S.pick);
    if (!show) return;
    document.querySelectorAll('[data-pick]').forEach(function (b) {
      var on = Number(b.getAttribute('data-pick')) === S.pick;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on);
      b.tabIndex = on ? 0 : -1;
    });
    movePill();
    var info = document.getElementById('pickInfo');
    if (!it) { setHTML(info, ''); return; }
    var cat = S.cats.filter(function (c) { return c.id === it.category_id; })[0] || {};
    show.stage.show(it.id, DarnaStage.recipeFor(it, cat.name + ' ' + cat.slug));
    setHTML(info, '<div class="tx"><div class="hd"><h2>' + esc(it.name) + '</h2>' + tags(it) + '</div>' +
      (it.description ? '<p>' + esc(it.description) + '</p>' : '') + '<span class="m-price">' + fmtPrice(it.price) + '</span></div>' +
      (it.available ? addButton(it, true) : '<span class="tag hot">خلص هسه</span>'));
  }

  function movePill() {
    var pill = document.querySelector('.s-pill'), on = document.querySelector('.s-name.on');
    if (!pill) return;
    pill.style.opacity = on ? 1 : 0;
    if (!on) return;
    var a = pill.parentNode.getBoundingClientRect(), b = on.getBoundingClientRect();
    pill.style.transform = 'translate(' + (b.left - a.left) + 'px,' + (b.top - a.top) + 'px)';
    pill.style.width = b.width + 'px';
    pill.style.height = b.height + 'px';
  }
  window.addEventListener('resize', movePill);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(movePill);

  function pickByKey(e) {
    var btns = Array.prototype.slice.call(document.querySelectorAll('[data-pick]'));
    var i = btns.indexOf(e.target.closest('[data-pick]')), n = -1;
    if (i < 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') n = (i + 1) % btns.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') n = (i - 1 + btns.length) % btns.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = btns.length - 1;
    if (n < 0) return;
    e.preventDefault();
    S.pick = Number(btns[n].getAttribute('data-pick'));
    renderPick();
    btns[n].focus();
  }

  function renderMenu() {
    var box = document.getElementById('menu');
    var chips = document.getElementById('chips');
    if (!box) return;
    chips.classList.toggle('hidden', S.layout === 'sections');
    chips.innerHTML = [{ slug: 'all', name: 'الكل' }].concat(S.cats).map(function (c) {
      return '<button class="chip' + (S.cat === c.slug ? ' on' : '') + '" data-cat="' + esc(c.slug) + '">' + esc(c.name) + '</button>';
    }).join('');
    document.querySelectorAll('[data-layout]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-layout') === S.layout); });

    var list = visibleItems();
    if (!S.loaded) { box.innerHTML = '<div class="center-screen muted">دنحمّل المنيو…</div>'; return; }
    if (S.layout === 'show') { renderShow(box, list); return; }
    closeShow();
    if (S.layout === 'list') {
      box.innerHTML = '<div class="m-list">' + list.map(listRow).join('') + '</div>';
    } else if (S.layout === 'reels') {
      box.innerHTML = '<div class="m-reels hs">' + list.map(reelCard).join('') + '</div>';
    } else if (S.layout === 'sections') {
      var stories = S.cats.map(function (c) {
        var first = S.items.filter(function (x) { return x.category_id === c.id; })[0];
        return '<a class="m-story" href="#sec-' + esc(c.slug) + '"><span class="ring"><span class="in">' + (first ? dishVisual(first) : '') + '</span></span>' + esc(c.name) + '</a>';
      }).join('');
      var secs = S.cats.map(function (c) {
        var its = S.items.filter(function (x) { return x.category_id === c.id; });
        return '<section id="sec-' + esc(c.slug) + '" style="display:flex;flex-direction:column;gap:10px">' +
          '<div class="m-sec-head"><h2>' + esc(c.name) + '</h2><span class="muted" style="font-size:12px">' + plural(its.length) + '</span></div>' +
          '<div class="m-row-scroll hs">' + its.map(gridCard).join('') + '</div></section>';
      }).join('');
      box.innerHTML = '<div class="m-sections"><div class="m-stories hs">' + stories + '</div>' + secs + '</div>';
    } else {
      box.innerHTML = '<div class="m-grid">' + list.map(gridCard).join('') + '</div>';
    }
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
      h += '<button class="orders-pill" data-open="orders">' + icon(I.receipt, 18, 2, '#8A5530') + 'طلباتي' + (active ? ' · ' + active + ' قيد التحضير' : '') + '</button>';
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
        var color = k === 'water' ? '#2E6E9E' : k === 'clean' ? '#3F6B4A' : k === 'bill' ? '#2E4766' : '#8A5530';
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
      var b = btn.querySelector('.badge');
      if (b) b.textContent = S.cart[id]; else { b = document.createElement('span'); b.className = 'badge'; b.textContent = S.cart[id]; btn.appendChild(b); }
    }
    if (S.layout === 'show') {
      var nb = document.querySelector('[data-pick="' + id + '"]');
      if (nb) {
        var c = nb.querySelector('.s-count');
        if (!c) { c = document.createElement('b'); nb.appendChild(c); }
        c.textContent = S.cart[id]; c.className = 's-count'; void c.offsetWidth; c.className = 's-count pop';
      }
    }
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
    if (t.hasAttribute('data-layout')) {
      S.layout = t.getAttribute('data-layout');
      try { localStorage.setItem('darna.layout2', S.layout); } catch (err) { /* ignore */ }
      renderMenu();
      if (S.layout === 'reels') document.getElementById('menu').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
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
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.sheet) closeSheet(); else pickByKey(e); });

  // ---------- shell ----------
  function render() {
    if (S.badToken) {
      closeShow();
      app.innerHTML = '<div class="center-screen">' + lampSvg(40) + '<h1 class="serif" style="font-size:30px">الكود مو صحيح</h1><p class="muted">امسح الكود اللي على طاولتك مرة ثانية، أو اسأل الويتر.</p></div>';
      return;
    }
    app.innerHTML =
      '<header class="g-head"><div class="brand">' + lampSvg(28) + '<div style="display:flex;flex-direction:column"><span class="brand-name">' + esc(DARNA.restaurantName) + '</span><span class="g-status" id="status"></span></div></div>' +
      (token ? '<button class="call-btn" id="callBtn" disabled>' + icon(I.bell, 20, 2, '#8A5530') + 'نادي الويتر</button>' : '') + '</header>' +
      '<div class="lattice"></div>' +
      '<div class="g-notice hidden" id="notice"></div><div class="g-calls" id="calls"></div>' +
      '<h1 class="g-title">شتشتهي اليوم؟</h1>' +
      '<div class="seg g-seg" role="group" aria-label="طريقة العرض">' +
      '<button data-layout="show">' + icon(I.show, 16, 2.2) + 'عرض</button>' +
      '<button data-layout="grid">' + icon(I.grid, 16, 2.2) + 'شبكة</button>' +
      '<button data-layout="reels">' + icon(I.reels, 16, 2.2) + 'ريلز</button>' +
      '<button data-layout="sections">' + icon(I.sections, 16, 2.2) + 'أقسام</button>' +
      '<button data-layout="list">' + icon(I.list, 16, 2.2) + 'قائمة</button></div>' +
      '<div class="g-chips hs" id="chips"></div><main id="menu"></main>' +
      '<div class="g-bottom" id="bottom"></div><div id="sheet"></div>';
    renderHeader(); renderCalls(); renderMenu(); renderBottom();
  }

  render();
  loadMenu().then(function () { renderMenu(); }).catch(function () {
    document.getElementById('menu').innerHTML = '<div class="center-screen muted">ما گدرنا نحمّل المنيو. تأكد من الإنترنت وحدّث الصفحة.</div>';
  });
  if (token) { poll().then(startPolling); }
  setInterval(function () { if (S.state) renderCalls(); }, 5000);
})();
