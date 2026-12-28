// أكواد الطاولات للطباعة (للمالك والأدمن)
darnaAuth('qr', function (ctx) {
  var sb = ctx.sb;
  if (!darnaMgrOnly(ctx)) return;
  var app = document.getElementById('app');
  var base = location.origin + location.pathname.replace(/[^/]*$/, '');
  sb.from('dining_tables').select('number,section,token').order('number').then(function (r) {
    if (r.error) { app.innerHTML = darnaAdmin(ctx, 'qr', '<div class="state"><span class="disc red">' + ms('wifi_off', 36) + '</span><h2>ما گدرنا نجيب الطاولات</h2><p>تأكد من الإنترنت وحدّث الصفحة.</p></div>'); return; }
    var cards = r.data.map(function (t) {
      var url = base + '?t=' + encodeURIComponent(t.token);
      var q = qrcode(0, 'M'); q.addData(url); q.make();
      var svg = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
      return '<article class="qr-card" data-sec="' + esc(t.section) + '"><b class="qr-name">' + esc(DARNA.restaurantName) + '</b><span class="pill">طاولة ' + t.number + (t.section ? ' · قسم ' + esc(t.section) : '') + '</span>' +
        '<div class="qr">' + svg + '</div><p>امسح الكود للمنيو ونداء الويتر</p>' +
        '<a href="' + esc(url) + '" target="_blank" rel="noopener" class="no-print">افتح رابط الطاولة' + ms('open_in_new', 16) + '</a></article>';
    }).join('');
    var secs = Array.from(new Set(r.data.map(function (t) { return t.section; }))).filter(Boolean).sort();
    app.innerHTML = darnaAdmin(ctx, 'qr', '<div class="split wrap no-print"><div><h2>أكواد الطاولات للطباعة</h2><p class="muted">اطبعها وحطها على كل طاولة. نفس الرابط تكدر تكتبه على تاك NFC.</p></div>' +
      '<div class="row"><button class="chip on" data-f="">الكل</button>' + secs.map(function (s) { return '<button class="chip" data-f="' + esc(s) + '">قسم ' + esc(s) + '</button>'; }).join('') +
      '<button class="btn" onclick="window.print()">' + ms('print') + 'اطبع</button></div></div><div class="qr-grid">' + cards + '</div>');
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-f]');
      if (!b) return;
      var v = b.getAttribute('data-f');
      document.querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('on', x === b); });
      document.querySelectorAll('.qr-card').forEach(function (c) { c.hidden = !!v && c.getAttribute('data-sec') !== v; });
    });
  });
});
