// شاشة المطبخ: جديد ← ديتحضّر ← جاهز
darnaAuth('kitchen', function (ctx) {
  var sb = ctx.sb;
  var app = document.getElementById('app');
  var LATE = 10 * 60;
  var S = { orders: [], tables: {}, known: null };

  app.innerHTML = '<div class="kitchen"><header class="card split"><div class="brand">' + logoSvg(48) + '<div><h1>شاشة المطبخ — ' + esc(DARNA.restaurantName) + '</h1><p>تحديث مباشر للطلبات</p></div></div><div class="split"><div class="row" id="sums"></div>' + darnaMenu(ctx, 'kitchen') + '</div></header>' +
    '<div id="perm"></div><main class="cols" id="cols"></main></div>';

  function load() {
    return Promise.all([
      sb.from('dining_tables').select('id,number'),
      sb.from('orders').select('id,table_id,status,created_at,note,order_items(name,qty,note)').in('status', ['new', 'prep', 'ready']).order('created_at')
    ]).then(function (r) {
      if (r[0].error || r[1].error) { toast('مشكلة بالاتصال، دنحاول مرة ثانية', 'error'); return; }
      r[0].data.forEach(function (t) { S.tables[t.id] = t.number; });
      S.orders = r[1].data;
      var newIds = S.orders.filter(function (o) { return o.status === 'new'; }).map(function (o) { return o.id; });
      if (S.known) {
        var fresh = newIds.filter(function (id) { return S.known.indexOf(id) === -1; });
        if (fresh.length) { darnaBeep(3); darnaNotify('طلب جديد', 'طاولة ' + S.tables[S.orders.filter(function (o) { return o.id === fresh[0]; })[0].table_id], 'order-' + fresh[0]); }
      }
      S.known = newIds;
      render();
    });
  }

  var t = null;
  function soon() { clearTimeout(t); t = setTimeout(load, 300); }
  sb.channel('darna-kitchen').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, soon).subscribe();
  setInterval(load, 15000);

  function secs(ts) { return Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 1000)); }
  function clock(s) { return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }

  function render() {
    var perm = document.getElementById('perm');
    setHTML(perm, ('Notification' in window && Notification.permission === 'default')
      ? '<div class="ask">' + ms('volume_up', 26) + '<p><b>فعّل الصوت والإشعارات</b><br>حتى تنتبه للطلبات الجديدة.</p><button class="btn blue" id="enableNotif">فعّل</button></div>' : '');
    var cols = [
      { st: 'new', title: 'جديد', tone: 'red', btn: 'ابدأ التحضير', next: 'prep', cls: '' },
      { st: 'prep', title: 'ديتحضّر', tone: 'amber', btn: 'جاهز للتقديم', next: 'ready', cls: 'blue' },
      { st: 'ready', title: 'جاهز', tone: 'green', btn: 'استلمه الويتر', next: 'served', cls: 'soft' }
    ];
    cols.forEach(function (c) { c.list = S.orders.filter(function (o) { return o.status === c.st; }); });
    setHTML(document.getElementById('sums'), cols.map(function (c) { return '<span class="pill ' + c.tone + '">' + c.title + ': ' + c.list.length + '</span>'; }).join(''));
    setHTML(document.getElementById('cols'), cols.map(function (c) {
      return '<section class="col ' + c.st + '"><div class="split"><h2>' + (c.st === 'new' ? ms('notifications_active', 26) : '') + c.title + '</h2><span class="pill ' + c.tone + '">' + c.list.length + '</span></div>' +
        (c.list.length ? c.list.map(function (o) {
          return '<article class="ticket card" data-ts="' + esc(o.created_at) + '" data-st="' + o.status + '"><div class="th split"><b>طاولة ' + (S.tables[o.table_id] || '?') + ' · #' + o.id + '</b><b class="js-clock"></b></div>' +
            '<ul>' + (o.order_items || []).map(function (x) { return '<li>' + x.qty + ' × ' + esc(x.name) + (x.note ? '<small>' + esc(x.note) + '</small>' : '') + '</li>'; }).join('') + '</ul>' +
            (o.note ? '<p class="k-note">' + ms('priority_high') + '<span>ملاحظة: ' + esc(o.note) + '</span></p>' : '') +
            '<button class="btn block big ' + c.cls + '" data-next="' + c.next + '" data-id="' + o.id + '">' + c.btn + '</button></article>';
        }).join('') : '<p class="none">ماكو طلبات</p>') + '</section>';
    }).join(''));
    tick();
  }

  function tick() {
    document.querySelectorAll('.ticket').forEach(function (el) {
      var s = secs(el.getAttribute('data-ts'));
      el.querySelector('.js-clock').textContent = clock(s);
      var late = el.getAttribute('data-st') !== 'ready' && s >= LATE;
      el.classList.toggle('late', late);
    });
  }
  setInterval(tick, 1000);

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'enableNotif') { Notification.requestPermission().then(function () { darnaBeep(1); render(); }); return; }
    if (b.hasAttribute('data-next')) {
      var id = Number(b.getAttribute('data-id')), next = b.getAttribute('data-next');
      b.disabled = true;
      sb.from('orders').update({ status: next }).eq('id', id).then(function (r) {
        if (r.error) { toast('ما انحفظ، جرّب مرة ثانية', 'error'); b.disabled = false; return; }
        S.orders.forEach(function (o) { if (o.id === id) o.status = next; });
        S.orders = S.orders.filter(function (o) { return o.status !== 'served'; });
        render();
      });
    }
  });

  load();
});
