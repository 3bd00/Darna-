// حسابات الموظفين الجديدة: المالك يحدد الدور والقسم ويوافق
darnaAuth('owner', function (ctx) {
  if (!darnaMgrOnly(ctx)) return;
  var sb = ctx.sb, sections = [];
  document.getElementById('app').innerHTML = darnaAdmin(ctx, 'owner',
    '<div class="split wrap"><div><h2>طلبات حسابات الموظفين الجديدة</h2><p class="muted">حدد الدور والقسم لكل موظف قبل الموافقة.</p></div><span id="count"></span></div><div id="pending"></div>');

  function options(list) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join(''); }

  function load() {
    return Promise.all([
      sb.from('staff').select('id,display_name,created_at').eq('role', 'pending').order('created_at'),
      sb.from('dining_tables').select('section')
    ]).then(function (r) {
      if (r[0].error || r[1].error) { toast('مشكلة بالاتصال، دنحاول مرة ثانية', 'error'); return; }
      sections = Array.from(new Set(r[1].data.map(function (t) { return t.section; }))).filter(Boolean).sort();
      var list = r[0].data;
      setHTML(document.getElementById('count'), list.length ? '<span class="pill amber">' + list.length + ' بانتظار الموافقة</span>' : '');
      setHTML(document.getElementById('pending'), list.length ? '<div class="cards">' + list.map(function (p) {
        return '<article class="card stack" data-id="' + p.id + '"><div class="split"><h3>' + esc(p.display_name) + '</h3><span class="pill amber">جديد</span></div>' +
          '<div><label for="r-' + p.id + '">الدور الوظيفي</label><select id="r-' + p.id + '" class="js-role">' + options(['waiter', 'kitchen', 'cashier', 'store', 'admin'].map(function (k) { return [k, ROLE_LABELS[k]]; })) + '</select></div>' +
          '<div><label for="s-' + p.id + '">القسم</label><select id="s-' + p.id + '" class="js-sec">' + options([['', 'كل الأقسام']].concat(sections.map(function (s) { return [s, 'قسم ' + s]; }))) + '</select></div>' +
          '<button class="btn block" data-approve>وافق وفعّل الحساب</button></article>';
      }).join('') + '</div>' : '<div class="state"><span class="disc green">' + ms('done_all', 36) + '</span><h2>ماكو حسابات جديدة</h2><p>من يسوي أي موظف حساب، يطلع هنا حتى توافق عليه.</p></div>');
    });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-approve]');
    if (!b) return;
    var card = b.closest('[data-id]');
    b.disabled = true;
    sb.rpc('manager_set_staff', { p_id: card.getAttribute('data-id'), p_role: card.querySelector('.js-role').value, p_section: card.querySelector('.js-sec').value || null }).then(function (r) {
      if (r.error || !r.data || !r.data.ok) { toast('ما انحفظ، جرّب مرة ثانية', 'error'); b.disabled = false; return; }
      toast('انفعّل الحساب'); load();
    });
  });

  load();
  setInterval(load, 15000);
});
