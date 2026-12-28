// دخول الموظفين المشترك بين صفحات الويتر والمطبخ والأكواد
window.darnaAuth = function (page, onReady) {
  var sb = darnaClient();
  var app = document.getElementById('app');
  var ROLE = { owner: 'المالك', admin: 'الأدمن', waiter: 'ويتر', kitchen: 'المطبخ', cashier: 'كاشير', store: 'المخزن والمشتريات', pending: 'بانتظار الموافقة' };
  window.ROLE_LABELS = ROLE;

  function shell(title, sub, inner) {
    app.innerHTML = '<div class="auth">' + '<header>' + logoSvg(68) + '<h1>' + title + '</h1><p class="muted">' + sub + '</p></header>' + inner + '</div>';
  }

  function showLogin(mode, msg, ok) {
    var signup = mode === 'up', keep = {};
    ['name', 'email'].forEach(function (k) { var el = document.getElementById(k); keep[k] = el ? el.value : ''; });
    shell(esc(DARNA.restaurantName) + ' — بوابة الموظفين', 'سجّل دخولك أو سوّي حساب موظف جديد',
      '<div class="tabs" role="group" aria-label="نوع الدخول"><button type="button" data-mode="in" aria-pressed="' + !signup + '">دخول الموظفين</button><button type="button" data-mode="up" aria-pressed="' + signup + '">حساب موظف جديد</button></div>' +
      '<form id="authForm" class="card stack" novalidate>' +
      (msg ? '<div class="msg ' + (ok ? 'ok' : 'err') + '" role="alert">' + esc(msg) + '</div>' : '') +
      (signup ? '<div><label for="name">اسمك</label><input id="name" type="text" autocomplete="name" required value="' + esc(keep.name) + '"></div>' : '') +
      '<div><label for="email">الإيميل</label><input id="email" type="email" dir="ltr" autocomplete="email" required value="' + esc(keep.email) + '"></div>' +
      '<div><label for="pass">الرمز</label><input id="pass" type="password" dir="ltr" autocomplete="' + (signup ? 'new-password' : 'current-password') + '" minlength="8" required></div>' +
      '<button class="btn block" type="submit">' + (signup ? 'سوّي الحساب' : 'دخول') + '</button>' +
      (signup ? '<p class="muted small">الحساب الجديد ما يشتغل إلا بعد ما يوافق عليه المالك ويحدد دورك.</p>' : '') + '</form>');
    document.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { showLogin(b.getAttribute('data-mode')); }; });
    document.getElementById('authForm').onsubmit = function (e) {
      e.preventDefault();
      var email = document.getElementById('email').value.trim();
      var pass = document.getElementById('pass').value;
      var btn = e.target.querySelector('button[type=submit]');
      if (!email || pass.length < 8) { showLogin(mode, 'اكتب الإيميل، والرمز لازم يكون 8 حروف أو أكثر'); return; }
      btn.disabled = true; btn.textContent = 'لحظة…';
      if (signup) {
        var name = document.getElementById('name').value.trim();
        sb.auth.signUp({ email: email, password: pass, options: { data: { name: name } } }).then(function (r) {
          if (r.error) { showLogin('up', /registered|exists/i.test(r.error.message) ? 'هذا الإيميل عنده حساب من قبل' : 'ما انسوى الحساب: ' + r.error.message); return; }
          if (r.data && r.data.session) { check(); return; }
          showLogin('in', 'انسوى حسابك. من يوافق عليه المالك، تكدر تدخل.', true);
        });
      } else {
        sb.auth.signInWithPassword({ email: email, password: pass }).then(function (r) {
          if (r.error) {
            var m = /confirm/i.test(r.error.message) ? 'حسابك بعده ما تفعّل. خلي المالك يوافق عليه.' : /invalid/i.test(r.error.message) ? 'الإيميل أو الرمز غلط' : r.error.message;
            showLogin('in', m); return;
          }
          check();
        });
      }
    };
  }

  function showPending(me) {
    shell('هلا ' + esc(me.display_name), esc(DARNA.restaurantName) + ' — بوابة الموظفين', '<div class="state"><span class="disc amber">' + ms('hourglass_top', 38) + '</span><h2>بانتظار الموافقة</h2>' +
      '<p>وصل طلبك. من يوافق المالك ويحدد دورك، حدّث الصفحة وتدخل.</p>' +
      '<button class="btn block" onclick="location.reload()">حدّث الصفحة</button><button class="btn soft block" id="out">طلوع</button></div>');
    document.getElementById('out').onclick = function () { sb.auth.signOut().then(function () { showLogin('in'); }); };
  }

  function check() {
    sb.auth.getSession().then(function (res) {
      var session = res.data && res.data.session;
      if (!session) { showLogin('in'); return; }
      sb.from('staff').select('id,display_name,role,section').eq('id', session.user.id).maybeSingle().then(function (r) {
        if (r.error || !r.data) { showLogin('in', 'ما لگينا حسابك بالموظفين'); return; }
        if (r.data.role === 'pending') { showPending(r.data); return; }
        onReady({ sb: sb, user: session.user, me: r.data, roleLabel: ROLE[r.data.role] || r.data.role });
      });
    });
  }

  // قائمة التنقل بين صفحات الموظفين
  window.darnaMenu = function (ctx, active) {
    var links = [['staff.html', 'waiter', 'الويتر', 'room_service'], ['kitchen.html', 'kitchen', 'المطبخ', 'skillet']];
    if (ctx.me.role === 'owner' || ctx.me.role === 'admin') links.push(['owner.html', 'owner', 'حسابات الموظفين', 'group_add'], ['qr.html', 'qr', 'أكواد الطاولات', 'qr_code_2']);
    return '<details class="menu no-print"><summary class="round" aria-label="القائمة">' + ms('menu', 24) + '</summary><nav class="card" aria-label="صفحات الموظفين"><p class="muted">' + esc(ctx.me.display_name) + ' · ' + esc(ctx.roleLabel) + '</p>' +
      links.map(function (l) { return '<a href="' + l[0] + '"' + (l[1] === active ? ' aria-current="page"' : '') + '>' + ms(l[3]) + l[2] + '</a>'; }).join('') +
      '<button id="signOut" type="button">' + ms('lock') + 'طلوع</button></nav></details>';
  };

  // ترويسة صفحات الإدارة
  window.darnaAdmin = function (ctx, active, body) {
    return '<header class="top no-print"><div class="in wide split"><div class="brand">' + logoSvg(46) + '<div><h1>إدارة ' + esc(DARNA.restaurantName) + '</h1><p>لوحة المالك والأدمن</p></div></div>' + darnaMenu(ctx, active) + '</div>' +
      '<nav class="in wide chips" aria-label="الإدارة"><a class="chip' + (active === 'owner' ? ' on' : '') + '" href="owner.html">' + ms('group_add') + 'حسابات الموظفين</a><a class="chip' + (active === 'qr' ? ' on' : '') + '" href="qr.html">' + ms('qr_code_2') + 'أكواد الطاولات</a></nav></header><main class="in wide stack">' + body + '</main>';
  };
  window.darnaMgrOnly = function (ctx) {
    if (ctx.me.role === 'owner' || ctx.me.role === 'admin') return true;
    app.innerHTML = '<div class="auth"><div class="state"><span class="disc amber">' + ms('lock', 36) + '</span><h1>هاي الصفحة للمالك والأدمن</h1><a class="btn block" href="staff.html">روح لصفحة الويتر</a></div></div>';
    return false;
  };

  document.addEventListener('click', function (e) {
    if (e.target.closest('#signOut')) sb.auth.signOut().then(function () { location.reload(); });
    var m = document.querySelector('details.menu[open]');
    if (m && !m.contains(e.target)) m.open = false;
  });

  check();
};

// صوت تنبيه بسيط (يشتغل بعد أول ضغطة على الصفحة)
window.darnaBeep = (function () {
  var ctx = null;
  function unlock() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }
  document.addEventListener('pointerdown', unlock, { once: false });
  return function (times) {
    if (!ctx) return;
    var n = times || 2;
    for (var i = 0; i < n; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.35);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + i * 0.35 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.35 + 0.25);
      o.connect(g); g.connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.35); o.stop(ctx.currentTime + i * 0.35 + 0.3);
    }
  };
})();

// إشعار على التلفون (وينعكس على الساعة) ما دامت الصفحة مفتوحة
window.darnaNotify = function (title, body, tag) {
  if (navigator.vibrate) { try { navigator.vibrate([200, 100, 200]); } catch (e) { /* ignore */ } }
  if (!('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker) return;
  navigator.serviceWorker.getRegistration().then(function (reg) {
    if (reg) reg.showNotification(title, { body: body, tag: tag, renotify: true, vibrate: [200, 100, 200], lang: 'ar', dir: 'rtl' });
  });
};
if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(function () { /* optional */ }); }
