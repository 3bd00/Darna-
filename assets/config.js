// Public connection settings. The publishable key is meant to be public:
// what each visitor can read or write is enforced by the database rules (RLS).
window.DARNA = {
  supabaseUrl: 'https://qiwvwjwczzrvgdhenvlc.supabase.co',
  supabaseKey: 'sb_publishable_ORfg1zzNRjpcXtIwdjsKAA_HyWPunoD',
  restaurantName: 'دارنا',
  escalateAfterSec: 30
};

window.darnaClient = function () {
  if (!window.__darnaSb) {
    window.__darnaSb = window.supabase.createClient(window.DARNA.supabaseUrl, window.DARNA.supabaseKey, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
  }
  return window.__darnaSb;
};

window.esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
  });
};

window.fmtPrice = function (p) {
  if (p == null) return '';
  return Number(p).toLocaleString('en-US') + ' د.ع';
};

window.CALL_LABELS = { waiter: 'ويتر', water: 'ماي', bill: 'الحساب', clean: 'تنظيف الطاولة' };
window.CALL_ICONS = { waiter: 'support_agent', water: 'water_drop', bill: 'receipt_long', clean: 'cleaning_services' };
window.STATUS_LABELS = { new: 'استلمنا طلبك', prep: 'ديتحضّر', ready: 'جاهز', served: 'وصلك', cancelled: 'انلغى' };

window.logoSvg = function (size) {
  return '<svg class="logo" width="' + size + '" height="' + size + '" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="14" fill="#9C351E"/><path d="M11 31V20a9 9 0 0 1 18 0v11" fill="none" stroke="#FBF5EE" stroke-width="2.8" stroke-linecap="round"/><circle cx="20" cy="18" r="2.5" fill="#F0A93B"/></svg>';
};

window.ms = function (name, size) {
  return '<svg class="ms" width="' + (size || 22) + '" height="' + (size || 22) + '" viewBox="0 -960 960 960" aria-hidden="true"><path d="' + ICONS[name] + '"/></svg>';
};

// يبدّل محتوى العنصر بس إذا تغيّر، حتى ما تنقطع ضغطة الإصبع بنص التحديث
window.setHTML = function (el, html) {
  if (!el) return;
  if (el.__html !== html) { el.__html = html; el.innerHTML = html; }
};

window.toast = function (msg, kind) {
  var el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.className = 'toast show' + (kind === 'error' ? ' error' : '');
  el.textContent = msg;
  clearTimeout(window.__toastT);
  window.__toastT = setTimeout(function () { el.className = 'toast'; }, 3200);
};
