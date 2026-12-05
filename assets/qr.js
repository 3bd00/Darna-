// أكواد الطاولات للطباعة (للمالك والأدمن)
darnaAuth('qr', function (ctx) {
  var sb = ctx.sb;
  var app = document.getElementById('app');
  if (ctx.me.role !== 'owner' && ctx.me.role !== 'admin') {
    app.innerHTML = darnaTopBar(ctx, 'qr') + '<div class="center-screen"><h1 class="serif">هاي الصفحة للمالك والأدمن</h1></div>';
    return;
  }
  var base = location.origin + location.pathname.replace(/[^/]*$/, '');
  sb.from('dining_tables').select('number,section,token').order('number').then(function (r) {
    if (r.error) { app.innerHTML = darnaTopBar(ctx, 'qr') + '<div class="center-screen">ما گدرنا نجيب الطاولات</div>'; return; }
    var cards = r.data.map(function (t) {
      var url = base + '?t=' + encodeURIComponent(t.token);
      var q = qrcode(0, 'M'); q.addData(url); q.make();
      var svg = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
      return '<div class="qr-card"><div class="qr-arch"><div class="brand" style="gap:6px">' + lampSvg(18) + '<span class="brand-name" style="font-size:24px">' + esc(DARNA.restaurantName) + '</span></div><div class="qr">' + svg + '</div>' +
        '<b style="font-size:22px">طاولة ' + t.number + '</b></div><span class="muted" style="font-size:13px">امسح الكود للمنيو ونداء الويتر</span>' +
        '<a href="' + esc(url) + '" target="_blank" rel="noopener" class="no-print" style="font-size:12px">افتح رابط الطاولة</a></div>';
    }).join('');
    app.innerHTML = darnaTopBar(ctx, 'qr') +
      '<div class="no-print" style="max-width:1100px;margin:0 auto;padding:16px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">' +
      '<div><h1 class="serif" style="font-size:28px">أكواد الطاولات</h1><p class="muted" style="margin:0;font-size:14px">اطبعها وحطها على كل طاولة. نفس الرابط تكدر تكتبه على تاك NFC.</p></div>' +
      '<button class="btn" onclick="window.print()">اطبع</button></div><div class="qr-grid">' + cards + '</div>';
  });
});
