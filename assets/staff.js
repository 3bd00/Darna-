// شاشة الويتر: النداءات الحية، الطلبات الجاهزة، فتح وتسكير الطاولات
darnaAuth('waiter', function (ctx) {
  var sb = ctx.sb;
  var app = document.getElementById('app');
  var LIMIT = DARNA.escalateAfterSec;
  var isMgr = ctx.me.role === 'owner' || ctx.me.role === 'admin';
  var S = {
    section: 'all', tables: [], sessions: [], calls: [], orders: [], pending: 0, tab: 'calls',
    knownOpenCalls: null, knownReady: null, table: null, busy: false
  };
  var TABS = [['calls', 'النداءات', 'notifications_active'], ['ready', 'جاهز من المطبخ', 'room_service'], ['tables', 'الطاولات', 'table_restaurant']];

  app.innerHTML = '<header class="top"><div class="in split"><div id="title"></div>' + darnaMenu(ctx, 'waiter') + '</div><div class="in chips" role="group" aria-label="القسم" id="secs"></div></header>' +
    '<main class="in stack waiter"><div id="perm"></div><div id="pend"></div><div id="body"></div></main><nav class="tabbar" aria-label="تنقل الويتر" id="tabs"></nav>';

  // ---------- data ----------
  function load() {
    var since = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    var jobs = [
      sb.from('dining_tables').select('id,number,section').order('number'),
      sb.from('table_sessions').select('id,table_id,opened_at').is('closed_at', null),
      sb.from('service_calls').select('id,table_id,kind,status,created_at,acked_at').in('status', ['open', 'ack']).gte('created_at', since).order('created_at'),
      sb.from('orders').select('id,table_id,status,created_at,note,order_items(name,qty)').in('status', ['new', 'prep', 'ready']).order('created_at')
    ];
    if (isMgr) jobs.push(sb.from('staff').select('id').eq('role', 'pending'));
    return Promise.all(jobs).then(function (r) {
      for (var i = 0; i < r.length; i++) if (r[i].error) { toast('مشكلة بالاتصال، دنحاول مرة ثانية', 'error'); return; }
      S.tables = r[0].data; S.sessions = r[1].data; S.calls = r[2].data; S.orders = r[3].data;
      if (isMgr) S.pending = r[4].data.length;
      detectNew();
      render();
    });
  }

  function detectNew() {
    var openIds = S.calls.filter(function (c) { return c.status === 'open'; }).map(function (c) { return c.id; });
    var readyIds = S.orders.filter(function (o) { return o.status === 'ready'; }).map(function (o) { return o.id; });
    if (S.knownOpenCalls) {
      var fresh = S.calls.filter(function (c) { return c.status === 'open' && S.knownOpenCalls.indexOf(c.id) === -1 && inSection(c.table_id); });
      if (fresh.length) {
        var c = fresh[fresh.length - 1];
        darnaBeep(2);
        darnaNotify('طاولة ' + tableNum(c.table_id) + ' · ' + CALL_LABELS[c.kind], 'نداء جديد بدارنا', 'call-' + c.id);
      }
      var freshReady = S.orders.filter(function (o) { return o.status === 'ready' && S.knownReady.indexOf(o.id) === -1 && inSection(o.table_id); });
      if (freshReady.length) {
        darnaBeep(1);
        darnaNotify('طاولة ' + tableNum(freshReady[0].table_id) + ' · طلب جاهز', 'استلمه من المطبخ', 'ready-' + freshReady[0].id);
      }
    }
    S.knownOpenCalls = openIds; S.knownReady = readyIds;
  }

  var refreshT = null;
  function refreshSoon() { clearTimeout(refreshT); refreshT = setTimeout(load, 300); }
  sb.channel('darna-staff')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'service_calls' }, refreshSoon)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, refreshSoon)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'table_sessions' }, refreshSoon)
    .subscribe();
  setInterval(load, 15000);

  // ---------- helpers ----------
  function tableById(id) { for (var i = 0; i < S.tables.length; i++) if (S.tables[i].id === id) return S.tables[i]; return null; }
  function tableNum(id) { var t = tableById(id); return t ? t.number : '?'; }
  function inSection(tableId) { if (S.section === 'all') return true; var t = tableById(tableId); return t && t.section === S.section; }
  function secs(ts) { return Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 1000)); }
  function clock(s) { return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }
  function hasSession(id) { return S.sessions.some(function (s) { return s.table_id === id; }); }
  function secName(id) { var t = tableById(id); return t && t.section ? 'قسم ' + esc(t.section) : ''; }
  function itemsList(o) { return '<ul class="items">' + (o.order_items || []).map(function (x) { return '<li>' + x.qty + ' × ' + esc(x.name) + '</li>'; }).join('') + '</ul>'; }
  function empty(ic, title, text) { return '<div class="state"><span class="disc green">' + ms(ic, 36) + '</span><h2>' + title + '</h2><p>' + text + '</p></div>'; }

  // ---------- render ----------
  function callCard(c, inTable) {
    var acked = c.status === 'ack';
    return '<article class="card stack call' + (acked ? ' acked' : '') + '" data-ts="' + esc(c.created_at) + '"' + (acked ? '' : ' data-open') + '>' +
      '<div class="split"><span class="row"><span class="pill js-time"></span><span class="late-note">تنبّه المشرف</span></span><b class="muted">' + secName(c.table_id) + '</b></div>' +
      '<div class="split"><div>' + (inTable ? '' : '<h2 class="num">طاولة ' + tableNum(c.table_id) + '</h2>') + '<p class="kind">' + ms(CALL_ICONS[c.kind], 24) + CALL_LABELS[c.kind] + '</p></div>' +
      (acked ? '<span class="pill green">' + ms('check', 16) + 'استلمته</span>' : '<button class="btn big" data-ack="' + c.id + '" aria-label="استلمت نداء طاولة ' + tableNum(c.table_id) + '">استلمت</button>') + '</div></article>';
  }

  function render() {
    var t = S.table && S.tables.filter(function (x) { return x.number === S.table; })[0];
    var calls = S.calls.filter(function (c) { return inSection(c.table_id) && (c.status === 'open' || secs(c.acked_at || c.created_at) < 600); });
    calls.sort(function (a, b) { return (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || new Date(a.created_at) - new Date(b.created_at); });
    var openCount = calls.filter(function (c) { return c.status === 'open'; }).length;
    var ready = S.orders.filter(function (o) { return o.status === 'ready' && inSection(o.table_id); });

    setHTML(document.getElementById('title'), t
      ? '<div class="brand"><button class="round" data-back aria-label="رجوع للطاولات">' + ms('arrow_forward', 24) + '</button><div><h1>طاولة ' + t.number + '</h1><p>' + secName(t.id) + '</p></div></div>'
      : '<h1>' + TABS.filter(function (x) { return x[0] === S.tab; })[0][1] + '</h1><p class="muted">' + esc(ctx.me.display_name) + ' · ' + esc(ctx.roleLabel) + '</p>');
    var sections = ['all'].concat(Array.from(new Set(S.tables.map(function (x) { return x.section; }))).filter(Boolean).sort());
    var secs_ = document.getElementById('secs');
    secs_.hidden = !!t;
    setHTML(secs_, sections.map(function (s) {
      return '<button class="chip' + (S.section === s ? ' on' : '') + '" data-sec="' + esc(s) + '" aria-pressed="' + (S.section === s) + '">' + (s === 'all' ? 'الكل' : 'قسم ' + esc(s)) + '</button>';
    }).join(''));
    setHTML(document.getElementById('tabs'), TABS.map(function (x) {
      var n = x[0] === 'calls' ? openCount : x[0] === 'ready' ? ready.length : 0;
      return '<button data-tab="' + x[0] + '"' + (S.tab === x[0] ? ' aria-current="page"' : '') + '><span>' + ms(x[2], 26) + (n ? '<b>' + n + '</b>' : '') + '</span>' + x[1] + '</button>';
    }).join(''));
    setHTML(document.getElementById('perm'), 'Notification' in window && Notification.permission === 'default'
      ? '<div class="ask">' + ms('volume_up', 26) + '<p><b>فعّل الصوت والإشعارات</b><br>حتى توصلك النداءات على التلفون والساعة.</p><button class="btn blue" id="enableNotif">فعّل</button></div>' : '');
    setHTML(document.getElementById('pend'), S.pending && !t ? '<a class="ask blue" href="owner.html">' + ms('group_add', 26) + '<p><b>' + (S.pending === 1 ? 'حساب ينتظر' : S.pending === 2 ? 'حسابين ينتظرون' : S.pending + ' حسابات تنتظر') + ' موافقتك</b></p><span class="btn blue">راجعها</span></a>' : '');

    var h;
    if (t) h = tableDetail(t);
    else if (S.tab === 'calls') h = calls.length ? '<div class="cards">' + calls.map(function (c) { return callCard(c); }).join('') + '</div>' : empty('done_all', 'ماكو نداءات هسه', 'يوصلك تنبيه أول ما ينادي أي زبون.');
    else if (S.tab === 'ready') h = ready.length ? '<div class="cards">' + ready.map(function (o) {
      return '<article class="card stack"><div class="split"><span class="row"><h2 class="num">طاولة ' + tableNum(o.table_id) + '</h2><span class="pill">' + secName(o.table_id) + '</span></span><span class="pill green">طلب #' + o.id + '</span></div>' + itemsList(o) +
        '<button class="btn block" data-serve="' + o.id + '">' + ms('done_all') + 'قدّمته</button></article>';
    }).join('') + '</div>' : empty('room_service', 'ماكو طلبات جاهزة', 'من يخلّص المطبخ أي طلب، يطلع هنا.');
    else h = '<div class="tables">' + S.tables.filter(function (x) { return inSection(x.id); }).map(function (x) {
      var open = hasSession(x.id), tc = S.calls.filter(function (c) { return c.table_id === x.id && c.status === 'open'; });
      var n = S.orders.filter(function (o) { return o.table_id === x.id; }).length;
      var st = tc.some(function (c) { return c.kind === 'bill'; }) ? ['bill', 'تطلب الحساب', 'solid'] : tc.length ? ['ring', 'عدها نداء', 'amber'] : open ? ['', 'مفتوحة', 'green'] : ['closed', 'مسكّرة', ''];
      return '<button class="card tbl ' + st[0] + '" data-table="' + x.number + '"><b class="num">طاولة ' + x.number + '</b><span class="pill ' + st[2] + '">' + st[1] + '</span><span class="muted">' + secName(x.id) + (n ? ' · ' + (n === 1 ? 'طلب واحد' : n === 2 ? 'طلبين' : n + ' طلبات') : '') + '</span></button>';
    }).join('') + '</div>';
    setHTML(document.getElementById('body'), h);
    tick();
  }

  function tableDetail(t) {
    var open = hasSession(t.id), orders = S.orders.filter(function (o) { return o.table_id === t.id; });
    var calls = S.calls.filter(function (c) { return c.table_id === t.id && c.status === 'open'; });
    var tone = { new: 'blue', prep: 'amber', ready: 'green' }, label = { new: 'جديد', prep: 'ديتحضّر', ready: 'جاهز' };
    var dis = S.busy ? ' disabled' : '';
    return '<div class="stack detail">' + calls.map(function (c) { return callCard(c, true); }).join('') + (open
      ? '<div class="split"><h2>الطلبات المفتوحة</h2><span class="pill green">مفتوحة</span></div>' +
        (orders.map(function (o) { return '<article class="card stack"><div class="split"><h3>طلب #' + o.id + '</h3><span class="pill ' + tone[o.status] + '">' + label[o.status] + '</span></div>' + itemsList(o) + (o.note ? '<p class="k-note">' + esc(o.note) + '</p>' : '') + '</article>'; }).join('') || '<p class="note-line">' + ms('info') + 'ماكو طلبات مفتوحة</p>') +
        '<section class="foot stack"><p class="muted">سكّر الطاولة بعد ما يدفعون. الزباين يكدرون ينادون ويطلبون ماي لعشر دقايق بعدها.</p><button class="btn red block big" data-close-table="' + t.number + '"' + dis + '>' + ms('lock') + 'سكّر الطاولة</button></section>'
      : '<div class="state"><span class="disc">' + ms('table_restaurant', 36) + '</span><h2>الطاولة مسكّرة</h2><p>افتحها من يكعدون الزباين. بعدها يكدرون يطلبون وينادون من التلفون.</p><button class="btn block big" data-open-table="' + t.number + '"' + dis + '>' + ms('lock_open') + 'افتح الطاولة</button></div>') + '</div>';
  }

  function tick() {
    document.querySelectorAll('.call').forEach(function (el) {
      var s = secs(el.getAttribute('data-ts')), late = el.hasAttribute('data-open') && s >= LIMIT;
      el.classList.toggle('late', late);
      var p = el.querySelector('.js-time');
      p.textContent = (late ? 'متأخر · ' : 'صارله ') + clock(s);
      p.className = 'pill js-time ' + (late ? 'solid' : el.hasAttribute('data-open') ? 'amber' : '');
    });
  }
  setInterval(tick, 1000);

  // ---------- actions ----------
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-tab')) { S.tab = b.getAttribute('data-tab'); S.table = null; render(); scrollTo(0, 0); return; }
    if (b.id === 'enableNotif') {
      Notification.requestPermission().then(function () { darnaBeep(1); render(); });
      return;
    }
    if (b.hasAttribute('data-sec')) { S.section = b.getAttribute('data-sec'); render(); return; }
    if (b.hasAttribute('data-ack')) {
      var id = Number(b.getAttribute('data-ack'));
      b.disabled = true;
      sb.from('service_calls').update({ status: 'ack', acked_at: new Date().toISOString(), acked_by: ctx.user.id }).eq('id', id).then(function (r) {
        if (r.error) { toast('ما انحفظ، جرّب مرة ثانية', 'error'); b.disabled = false; return; }
        S.calls.forEach(function (c) { if (c.id === id) { c.status = 'ack'; c.acked_at = new Date().toISOString(); } });
        render(); toast('الزبون شاف إنك جاي');
      });
      return;
    }
    if (b.hasAttribute('data-serve')) {
      var oid = Number(b.getAttribute('data-serve'));
      b.disabled = true;
      sb.from('orders').update({ status: 'served' }).eq('id', oid).then(function (r) {
        if (r.error) { toast('ما انحفظ، جرّب مرة ثانية', 'error'); b.disabled = false; return; }
        S.orders = S.orders.filter(function (o) { return o.id !== oid; }); render();
      });
      return;
    }
    if (b.hasAttribute('data-table')) { S.table = Number(b.getAttribute('data-table')); render(); scrollTo(0, 0); return; }
    if (b.hasAttribute('data-back')) { S.table = null; render(); return; }
    if (b.hasAttribute('data-open-table') || b.hasAttribute('data-close-table')) {
      var opening = b.hasAttribute('data-open-table');
      var num = Number(b.getAttribute(opening ? 'data-open-table' : 'data-close-table'));
      S.busy = true; render();
      sb.rpc(opening ? 'staff_open_table' : 'staff_close_table', { p_number: num }).then(function (r) {
        S.busy = false;
        if (r.error || !r.data || !r.data.ok) { toast('ما صار، جرّب مرة ثانية', 'error'); render(); return; }
        toast(opening ? 'انفتحت طاولة ' + num : 'انسكرت طاولة ' + num);
        S.table = null; load();
      });
      return;
    }
  });

  if (ctx.me.section) S.section = ctx.me.section;
  load();
});
