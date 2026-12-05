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
window.CALL_ICONS = {
  water: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z',
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6',
  clean: 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8z',
  waiter: 'M12 3a4 4 0 1 1 0 8a4 4 0 1 1 0-8zM4 21c0-4 4-6 8-6s8 2 8 6'
};
window.STATUS_LABELS = { new: 'استلمنا طلبك', prep: 'ديتحضّر', ready: 'جاهز', served: 'وصلك', cancelled: 'انلغى' };

window.lampSvg = function (size) {
  var w = size || 28, h = Math.round(w * 1.4);
  return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 30 42" aria-hidden="true"><line x1="15" y1="0" x2="15" y2="10" stroke="#5E3A22" stroke-width="1.5"/><ellipse class="glow" cx="15" cy="33" rx="10" ry="5" fill="#F2C35B"/><path d="M3 31Q3 12 15 10Q27 12 27 31Z" fill="#D2B48C"/><path d="M11 14h8M8 18h14M6 22h18M4.5 26h21" stroke="#A98257" stroke-width="1"/><path d="M9 31L10 12.5M15 31V10M21 31L20 12.5" stroke="#A98257" stroke-width=".8" opacity=".7"/></svg>';
};

window.icon = function (d, size, stroke, color) {
  return '<svg width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="' + (color || 'currentColor') + '" stroke-width="' + (stroke || 2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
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
