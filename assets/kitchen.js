// شاشة المطبخ: جديد ← ديتحضّر ← جاهز
darnaAuth('kitchen', function (ctx) {
  var sb = ctx.sb;
  var app = document.getElementById('app');
  var LATE = 10 * 60;
  var S = { orders: [], tables: {}, known: null };
  document.body.classList.add('kitchen-body');

  app.innerHTML = darnaTopBar(ctx, 'kitchen') +
    '<div id="perm" style="padding:14px 14px 0"></div><div class="k-cols" id="cols"></div>';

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
    perm.innerHTML = ('Notification' in window && Notification.permission === 'default')
      ? '<div class="alert-bar"><span>فعّل الصوت والإشعارات حتى تنتبه للطلبات الجديدة.</span><button class="btn small" id="enableNotif">فعّل</button></div>' : '';
    var cols = [
      { st: 'new', title: 'جديد', color: '#E7B14A', btn: 'ابدأ التحضير', next: 'prep', cls: '' },
      { st: 'prep', title: 'ديتحضّر', color: '#8FA6C4', btn: 'جاهز', next: 'ready', cls: 'sage' },
      { st: 'ready', title: 'جاهز', color: '#7FC08F', btn: 'استلمه الويتر', next: 'served', cls: 'ghost' }
    ];
    document.getElementById('cols').innerHTML = cols.map(function (c) {
      var list = S.orders.filter(function (o) { return o.status === c.st; });
      return '<section class="k-col"><header style="border-bottom-color:' + c.color + '"><h2>' + c.title + '</h2><span class="count" style="background:' + c.color + ';color:#2B1D14">' + list.length + '</span></header><div class="list">' +
        (list.length ? list.map(function (o) {
          var items = (o.order_items || []).map(function (x) {
            return '<li><span class="q">' + x.qty + '×</span>' + esc(x.name) + (x.note ? '<span style="font-size:13px;color:#B4472B">' + esc(x.note) + '</span>' : '') + '</li>';
          }).join('');
          return '<article class="ticket rise" data-ts="' + esc(o.created_at) + '" data-st="' + o.status + '"><div class="th' + (o.status === 'ready' ? ' ready' : '') + '"><b style="font-size:19px">طاولة ' + (S.tables[o.table_id] || '?') + ' <span style="font-size:13px;opacity:.8">#' + o.id + '</span></b>' +
            '<b class="js-clock" style="font-size:18px;font-variant-numeric:tabular-nums"></b></div><ul>' + items + '</ul>' +
            (o.note ? '<div class="note">' + esc(o.note) + '</div>' : '') +
            '<div class="tf"><button class="btn block ' + c.cls + '" data-next="' + c.next + '" data-id="' + o.id + '"' + (c.cls === 'ghost' ? ' style="color:#2B1D14"' : '') + '>' + c.btn + '</button></div></article>';
        }).join('') : '<div class="k-empty">ماكو طلبات</div>') + '</div></section>';
    }).join('');
    tick();
  }

  function tick() {
    document.querySelectorAll('.ticket').forEach(function (el) {
      var s = secs(el.getAttribute('data-ts'));
      el.querySelector('.js-clock').textContent = clock(s);
      var late = el.getAttribute('data-st') !== 'ready' && s >= LATE;
      var th = el.querySelector('.th');
      th.classList.toggle('late', late);
      el.querySelector('.js-clock').classList.toggle('blink', late);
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
