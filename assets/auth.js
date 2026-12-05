// دخول الموظفين المشترك بين صفحات الويتر والمطبخ والأكواد
window.darnaAuth = function (page, onReady) {
  var sb = darnaClient();
  var app = document.getElementById('app');
  var ROLE = { owner: 'المالك', admin: 'الأدمن', waiter: 'ويتر', kitchen: 'المطبخ', cashier: 'كاشير', store: 'المخزن والمشتريات', pending: 'بانتظار الموافقة' };
  window.ROLE_LABELS = ROLE;

  function shell(inner) {
    app.innerHTML = '<div class="auth-box"><div class="brand" style="justify-content:center">' + lampSvg(34) +
      '<span class="brand-name" style="font-size:34px">' + esc(DARNA.restaurantName) + '</span></div>' + inner + '</div>';
  }

  function showLogin(mode, msg, ok) {
    var signup = mode === 'up';
    shell('<h1 class="serif" style="font-size:28px;text-align:center">' + (signup ? 'حساب موظف جديد' : 'دخول الموظفين') + '</h1>' +
      (msg ? '<div class="' + (ok ? 'auth-ok' : 'auth-err') + '" role="alert">' + esc(msg) + '</div>' : '') +
      '<form id="authForm" novalidate>' +
      (signup ? '<div><label for="name">اسمك</label><input id="name" type="text" autocomplete="name" required></div>' : '') +
      '<div><label for="email">الإيميل</label><input id="email" type="email" dir="ltr" autocomplete="email" required></div>' +
      '<div><label for="pass">الرمز</label><input id="pass" type="password" dir="ltr" autocomplete="' + (signup ? 'new-password' : 'current-password') + '" minlength="8" required></div>' +
      '<button class="btn block" type="submit" style="min-height:52px">' + (signup ? 'سوّي الحساب' : 'دخول') + '</button></form>' +
      '<button class="linkish" id="switchMode" type="button">' + (signup ? 'عندي حساب، أريد أدخل' : 'ما عندي حساب، أريد أسوي واحد') + '</button>' +
      (signup ? '<p class="muted" style="font-size:13px;margin:0">الحساب الجديد ما يشتغل إلا بعد ما يوافق عليه المالك ويحدد دورك.</p>' : ''));
    document.getElementById('switchMode').onclick = function () { showLogin(signup ? 'in' : 'up'); };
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
    shell('<div class="center-screen" style="min-height:auto"><h1 class="serif" style="font-size:28px">هلا ' + esc(me.display_name) + '</h1>' +
      '<p class="muted">حسابك ينتظر موافقة المالك. من يوافق ويحدد دورك، حدّث الصفحة.</p>' +
      '<button class="btn ghost" id="out">طلوع</button></div>');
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

  window.darnaTopBar = function (ctx, active) {
    var isMgr = ctx.me.role === 'owner' || ctx.me.role === 'admin';
    var links = [
      { href: 'staff.html', id: 'waiter', label: 'الويتر' },
      { href: 'kitchen.html', id: 'kitchen', label: 'المطبخ' }
    ];
    if (isMgr) links.push({ href: 'qr.html', id: 'qr', label: 'أكواد الطاولات' });
    return '<header class="s-top no-print"><div class="brand">' + lampSvg(24) + '<div style="display:flex;flex-direction:column;line-height:1.25"><span class="brand-name">' + esc(DARNA.restaurantName) + '</span>' +
      '<span class="muted" style="font-size:12px">' + esc(ctx.me.display_name) + ' · ' + esc(ctx.roleLabel) + '</span></div></div>' +
      '<nav class="s-nav" aria-label="صفحات الموظفين">' + links.map(function (l) {
        return '<a href="' + l.href + '"' + (l.id === active ? ' class="on" aria-current="page"' : '') + '>' + l.label + '</a>';
      }).join('') + '<button id="signOut" type="button">طلوع</button></nav></header>';
  };

  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'signOut') {
      sb.auth.signOut().then(function () { location.reload(); });
    }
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
