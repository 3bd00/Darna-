// لقطات وصور الأصناف. صورة الصنف المرفوعة بقاعدة البيانات إلها الأولوية دائماً،
// وإذا ماكو صورة نستعمل لقطة تعبيرية من assets/media (المصادر بالـ README).
(function () {
  'use strict';

  // اللقطة: still = صورة، clip = فيديو، loop = يعيد (الصب ينعرض مرة وحدة ويوكف على الكوب المليان)
  var CLIPS = {
    tea: {}, coffee: {}, turkish: {}, cappuccino: {}, latte: {}, juice: {},
    cola: { loop: true }, tikka: { loop: true }
  };

  var DRINK_CAT = /مشروب|قهو|شاي|عص[اي]|drink|coffee|\btea|juice|beverage/i;
  var DRINK_ART = { tea: 1, cola: 1, juice: 1 };

  // المشروبات تنعرف من الاسم؛ أول تطابق يفوز. null = مشروب معروف بس ما عدنا لقطته
  var DRINKS = [
    [/كا?بو?ت?ش|فلات|cappuc|flat ?white/i, 'cappuccino'],
    [/لات[يه]|موكا|ما?كياتو|كورتادو|latte|mocha|macchiato/i, 'latte'],
    [/[اأ]مر[يه]?كان|فلتر|americano|filter/i, 'coffee'],
    [/قهو[هة]|[اإأ]سبر|turkish|espresso/i, 'turkish'],
    [/حليب|كرك|[اأ]خضر|نعناع|ليمون|مثلج/, null],
    [/شاي|\btea/i, 'tea'],
    [/كولا|ب[يب]*سي|cola|pepsi/i, 'cola'],
    [/برتقال|orange/i, 'juice']
  ];

  /** Returns { still, clip, loop, stock } for a menu row, or null when there is nothing real to show. */
  window.dishMedia = function (row, category) {
    if (row.image_url) return { still: row.image_url, clip: null, loop: false, stock: false };
    var key = null;
    if (DRINK_ART[row.art] || DRINK_CAT.test(category || '')) {
      for (var i = 0; i < DRINKS.length; i++) {
        if (DRINKS[i][0].test(row.name || '')) { key = DRINKS[i][1]; break; }
      }
    } else if (row.art === 'tikka' && /تك[ةه]|شيش|دجاج/.test(row.name || '')) {
      key = 'tikka';
    }
    if (!key) return null;
    return { still: 'assets/media/' + key + '.jpg', clip: 'assets/media/' + key + '.mp4', loop: !!CLIPS[key].loop, stock: true };
  };

  var stillOnly = window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !!(navigator.connection && navigator.connection.saveData);

  /** Cross-fading screen: each shot is a still, with its clip fading in once it really plays. */
  window.createScreen = function (host) {
    var shown = null;
    return {
      show: function (key, media, alt) {
        if (shown === key) return;
        shown = key;
        var old = Array.prototype.slice.call(host.children);
        var shot = document.createElement('div');
        shot.className = 'shot' + (media ? '' : ' empty');
        if (media) {
          var img = document.createElement('img');
          img.alt = alt;
          img.src = media.still;
          shot.appendChild(img);
          if (media.clip && !stillOnly) {
            var v = document.createElement('video');
            v.muted = true;
            v.playsInline = true;
            v.setAttribute('playsinline', '');
            v.setAttribute('aria-hidden', 'true');
            v.loop = media.loop;
            v.preload = 'auto';
            v.src = media.clip;
            v.addEventListener('playing', function () { v.classList.add('on'); });
            shot.appendChild(v);
            var p = v.play();
            if (p) p.catch(function () { /* autoplay refused: the still stays */ });
          }
        }
        host.appendChild(shot);
        void shot.offsetWidth;
        shot.classList.add('in');
        setTimeout(function () {
          old.forEach(function (o) {
            var ov = o.querySelector('video');
            if (ov) { ov.pause(); ov.removeAttribute('src'); ov.load(); }
            o.remove();
          });
        }, 700);
      }
    };
  };
})();
