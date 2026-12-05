// شاشة الويتر: النداءات الحية، الطلبات الجاهزة، فتح وتسكير الطاولات، وموافقة الحسابات للمدير
darnaAuth('waiter', function (ctx) {
  var sb = ctx.sb;
  var app = document.getElementById('app');
  var LIMIT = DARNA.escalateAfterSec;
  var isMgr = ctx.me.role === 'owner' || ctx.me.role === 'admin';
  var S = {
    section: 'all', tables: [], sessions: [], calls: [], orders: [], pending: [],
    knownOpenCalls: null, knownReady: null, sheet: null, busy: false
  };
  var I = {
    check: 'M5 12l5 5L20 7',
    plate: 'M3 17h18M5 17a7 7 0 0 1 14 0M12 8V6M10 6h4',
    bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0'
  };

  app.innerHTML = darnaTopBar(ctx, 'waiter') +
    '<div class="s-wrap">' +
    '<div id="perm"></div>' +
    '<div class="seg" role="group" aria-label="القسم" id="secSeg" style="max-width:360px"></div>' +
    '<section class="s-sec"><h2>النداءات <span class="count" id="callCount">0</span></h2><div id="calls"></div></section>' +
    '<section class="s-sec"><h2>جاهز من المطبخ <span class="count calm" id="readyCount">0</span></h2><div id="ready"></div></section>' +
    '<section class="s-sec"><h2>الطاولات</h2><div class="tables" id="tables"></div>' +
    '<div class="legend"><span><i style="background:#DCE3EC"></i>مفتوحة</span><span><i style="background:#F3D5CC"></i>بيها نداء</span><span><i style="background:#F6E3B4"></i>طالبين الحساب</span><span><i style="background:#EFE6D8"></i>مسكّرة</span></div>' +
    '<p class="muted" style="font-size:13px;margin:8px 0 0">اضغط على الطاولة حتى تفتحها من يكعدون الزباين، أو تسكّرها بعد الحساب.</p></section>' +
    (isMgr ? '<section class="s-sec"><h2>حسابات تنتظر موافقتك <span class="count calm" id="pendCount">0</span></h2><div id="pending"></div></section>' : '') +
    '</div><div id="sheet"></div>';

  // ---------- data ----------
  function load() {
    var since = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
    var jobs = [
      sb.from('dining_tables').select('id,number,section').order('number'),
      sb.from('table_sessions').select('id,table_id,opened_at').is('closed_at', null),
      sb.from('service_calls').select('id,table_id,kind,status,created_at,acked_at').in('status', ['open', 'ack']).gte('created_at', since).order('created_at'),
      sb.from('orders').select('id,table_id,status,created_at,note,order_items(name,qty)').in('status', ['new', 'prep', 'ready']).order('created_at')
    ];
    if (isMgr) jobs.push(sb.from('staff').select('id,display_name,role,created_at').eq('role', 'pending').order('created_at'));
    return Promise.all(jobs).then(function (r) {
      for (var i = 0; i < r.length; i++) if (r[i].error) { toast('مشكلة بالاتصال، دنحاول مرة ثانية', 'error'); return; }
      S.tables = r[0].data; S.sessions = r[1].data; S.calls = r[2].data; S.orders = r[3].data;
      if (isMgr) S.pending = r[4].data;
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
  function agoText(s) { return s < 5 ? 'هسه' : s < 60 ? 'قبل ' + s + ' ثانية' : 'قبل ' + Math.floor(s / 60) + ' دقيقة'; }

  // ---------- render ----------
  function render() {
    var sections = ['all'].concat(Array.from(new Set(S.tables.map(function (t) { return t.section; }))).sort());
    document.getElementById('secSeg').innerHTML = sections.map(function (s) {
      return '<button data-sec="' + esc(s) + '" class="' + (S.section === s ? 'on' : '') + '">' + (s === 'all' ? 'كل الأقسام' : 'قسم ' + esc(s)) + '</button>';
    }).join('');

    var perm = document.getElementById('perm');
    if ('Notification' in window && Notification.permission === 'default') {
      perm.innerHTML = '<div class="alert-bar"><span>فعّل الإشعارات والصوت حتى توصلك النداءات على التلفون والساعة.</span><button class="btn small" id="enableNotif">فعّل</button></div>';
    } else { perm.innerHTML = ''; }

    var calls = S.calls.filter(function (c) { return inSection(c.table_id) && (c.status === 'open' || secs(c.acked_at || c.created_at) < 600); });
    calls.sort(function (a, b) { return (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || new Date(a.created_at) - new Date(b.created_at); });
    var openCount = calls.filter(function (c) { return c.status === 'open'; }).length;
    document.getElementById('callCount').textContent = openCount;
    document.getElementById('callCount').className = 'count' + (openCount ? '' : ' calm');
    document.getElementById('calls').innerHTML = calls.length ? '<div class="cards">' + calls.map(function (c) {
      var acked = c.status === 'ack';
      return '<div class="card call-card rise' + (acked ? ' acked' : '') + '" data-call-card="' + c.id + '" data-ts="' + esc(c.created_at) + '">' +
        '<div class="row"><span class="tnum"><small>طاولة</small><b>' + tableNum(c.table_id) + '</b></span>' +
        '<span class="what"><b>' + icon(CALL_ICONS[c.kind], 18, 2, c.kind === 'water' ? '#2E6E9E' : '#8A5530') + CALL_LABELS[c.kind] + '</b><span class="muted js-ago" style="font-size:12px">' + agoText(secs(c.created_at)) + '</span></span>' +
        (acked ? '<span class="muted" style="font-size:13px;font-weight:700;display:flex;align-items:center;gap:4px">' + icon(I.check, 16, 2.6, '#3F6B4A') + 'انستلم</span>'
               : '<button class="btn small" data-ack="' + c.id + '">استلمت</button>') + '</div>' +
        (acked ? '' : '<div><div class="esc-bar"><i></i></div><span class="esc-note"></span></div>') + '</div>';
    }).join('') + '</div>' : '<div class="empty">ماكو نداءات هسه</div>';

    var ready = S.orders.filter(function (o) { return o.status === 'ready' && inSection(o.table_id); });
    document.getElementById('readyCount').textContent = ready.length;
    document.getElementById('ready').innerHTML = ready.length ? '<div class="cards">' + ready.map(function (o) {
      var items = (o.order_items || []).map(function (x) { return x.qty + '× ' + esc(x.name); }).join(' · ');
      return '<div class="ready-card rise">' + icon(I.plate, 26, 1.8, '#2F5A3A') + '<span class="what"><b>طاولة ' + tableNum(o.table_id) + ' · #' + o.id + '</b><span style="font-size:13px;color:#3E4F40">' + items + '</span></span>' +
        '<button class="btn small sage" data-serve="' + o.id + '">قدّمته</button></div>';
    }).join('') + '</div>' : '<div class="empty">ماكو طلبات جاهزة</div>';

    document.getElementById('tables').innerHTML = S.tables.filter(function (t) { return inSection(t.id); }).map(function (t) {
      var open = S.sessions.some(function (s) { return s.table_id === t.id; });
      var tc = S.calls.filter(function (c) { return c.table_id === t.id && c.status === 'open'; });
      var cls = !open ? 'closed' : tc.some(function (c) { return c.kind === 'bill'; }) ? 'bill' : tc.length ? 'call' : 'open';
      var label = { closed: 'مسكّرة', open: 'مفتوحة', call: 'نداء', bill: 'الحساب' }[cls];
      return '<button class="tbl ' + cls + '" data-table="' + t.number + '" aria-label="طاولة ' + t.number + ': ' + label + '"><b>' + t.number + '</b><span>' + label + '</span></button>';
    }).join('');

    if (isMgr) {
      document.getElementById('pendCount').textContent = S.pending.length;
      document.getElementById('pending').innerHTML = S.pending.length ? '<div class="cards">' + S.pending.map(function (p) {
        return '<div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px"><b>' + esc(p.display_name) + '</b>' +
          '<div style="display:flex;gap:8px"><select aria-label="الدور" data-role-for="' + p.id + '" style="flex:1">' +
          ['waiter', 'kitchen', 'cashier', 'store', 'admin'].map(function (r) { return '<option value="' + r + '">' + ROLE_LABELS[r] + '</option>'; }).join('') +
          '</select><input type="text" aria-label="القسم" placeholder="القسم (A أو B)" data-sec-for="' + p.id + '" style="width:130px"></div>' +
          '<button class="btn small" data-approve="' + p.id + '">وافق وفعّل الحساب</button></div>';
      }).join('') + '</div>' : '<div class="empty">ماكو حسابات جديدة</div>';
    }
    tick();
    if (S.sheet) renderSheet();
  }

  function tick() {
    document.querySelectorAll('[data-call-card]').forEach(function (el) {
      var s = secs(el.getAttribute('data-ts'));
      var ago = el.querySelector('.js-ago'); if (ago) ago.textContent = agoText(s);
      var bar = el.querySelector('.esc-bar i'); var note = el.querySelector('.esc-note');
      if (!bar) return;
      var left = LIMIT - s, hot = left <= 10;
      bar.style.width = Math.min(100, s / LIMIT * 100) + '%';
      bar.className = hot ? 'hot' : '';
      note.className = 'esc-note' + (hot ? ' hot' : '');
      note.textContent = left > 0 ? 'إذا ما استلمته، يتنبّه المشرف بعد ' + left + ' ثانية' : 'تأخّر النداء ' + (s - LIMIT) + ' ثانية — المشرف يشوفه';
      el.classList.toggle('late', left <= 0);
    });
  }
  setInterval(tick, 1000);

  function renderSheet() {
    var host = document.getElementById('sheet');
    if (!S.sheet) { host.innerHTML = ''; return; }
    var t = S.tables.filter(function (x) { return x.number === S.sheet; })[0];
    if (!t) { host.innerHTML = ''; return; }
    var open = S.sessions.some(function (s) { return s.table_id === t.id; });
    var orders = S.orders.filter(function (o) { return o.table_id === t.id; });
    var body = '<h2 class="serif" style="font-size:26px">طاولة ' + t.number + '</h2><p class="muted" style="margin:2px 0 14px">قسم ' + esc(t.section) + ' · ' + (open ? 'مفتوحة' : 'مسكّرة') + '</p>';
    if (open) {
      body += orders.length ? orders.map(function (o) {
        return '<div class="c-line" style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #EFE6D8"><span>#' + o.id + ' · ' + (o.order_items || []).map(function (x) { return x.qty + '× ' + esc(x.name); }).join(' · ') + '</span><b>' + STATUS_LABELS[o.status] + '</b></div>';
      }).join('') : '<div class="empty" style="margin-bottom:10px">ماكو طلبات مفتوحة</div>';
      body += '<p class="muted" style="font-size:13px">سكّر الطاولة بعد ما يدفعون. الزباين يكدرون ينادون ويطلبون ماي لعشر دقايق بعدها.</p>' +
        '<button class="btn danger block" data-close-table="' + t.number + '"' + (S.busy ? ' disabled' : '') + '>سكّر الطاولة</button>';
    } else {
      body += '<p class="muted" style="font-size:14px">افتحها من يكعدون الزباين. بعدها يكدرون يطلبون وينادون من التلفون.</p>' +
        '<button class="btn block" data-open-table="' + t.number + '"' + (S.busy ? ' disabled' : '') + ' style="min-height:54px">افتح الطاولة</button>';
    }
    body += '<button class="btn ghost block" data-x style="margin-top:8px">رجوع</button>';
    host.innerHTML = '<div class="overlay" data-backdrop><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + body + '</div></div>';
  }

  // ---------- actions ----------
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button, [data-backdrop]');
    if (!b) return;
    if (b.hasAttribute('data-backdrop')) { if (e.target === b) { S.sheet = null; renderSheet(); } return; }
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
    if (b.hasAttribute('data-table')) { S.sheet = Number(b.getAttribute('data-table')); renderSheet(); return; }
    if (b.hasAttribute('data-x')) { S.sheet = null; renderSheet(); return; }
    if (b.hasAttribute('data-open-table') || b.hasAttribute('data-close-table')) {
      var opening = b.hasAttribute('data-open-table');
      var num = Number(b.getAttribute(opening ? 'data-open-table' : 'data-close-table'));
      S.busy = true; renderSheet();
      sb.rpc(opening ? 'staff_open_table' : 'staff_close_table', { p_number: num }).then(function (r) {
        S.busy = false;
        if (r.error || !r.data || !r.data.ok) { toast('ما صار، جرّب مرة ثانية', 'error'); renderSheet(); return; }
        toast(opening ? 'انفتحت طاولة ' + num : 'انسكرت طاولة ' + num);
        S.sheet = null; load();
      });
      return;
    }
    if (b.hasAttribute('data-approve')) {
      var pid = b.getAttribute('data-approve');
      var role = document.querySelector('[data-role-for="' + pid + '"]').value;
      var sec = (document.querySelector('[data-sec-for="' + pid + '"]').value || '').trim() || null;
      b.disabled = true;
      sb.rpc('manager_set_staff', { p_id: pid, p_role: role, p_section: sec }).then(function (r) {
        if (r.error || !r.data || !r.data.ok) { toast('ما انحفظ', 'error'); b.disabled = false; return; }
        toast('انفعّل الحساب'); load();
      });
    }
  });

  if (ctx.me.section) S.section = ctx.me.section;
  load();
});
