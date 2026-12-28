// صور الأصناف. الصورة المرفوعة بقاعدة البيانات (image_url) إلها الأولوية دائماً،
// وإذا ماكو نستعمل صورة تعبيرية من assets/media.
(function () {
  'use strict';

  var DRINK_CAT = /مشروب|قهو|[شچ]اي|عص[اي]|drink|coffee|\btea|juice|beverage/i;
  var DRINK_ART = { tea: 1, cola: 1, juice: 1 };

  // أول تطابق يفوز. null = مشروب معروف بس ما عدنا صورته
  var DRINKS = [
    [/كا?بو?ت?ش|فلات|cappuc|flat ?white/i, 'cappuccino'],
    [/لات[يه]|موكا|ما?كياتو|كورتادو|latte|mocha|macchiato/i, 'latte'],
    [/[اأ]مر[يه]?كان|فلتر|americano|filter/i, 'coffee'],
    [/قهو[هة]|[اإأ]سبر|turkish|espresso/i, 'turkish'],
    [/حليب|كرك|[اأ]خضر|نعناع|ليمون|مثلج/, null],
    [/[شچ]اي|\btea/i, 'tea'],
    [/كولا|ب[يب]*سي|غازي|cola|pepsi/i, 'cola'],
    [/برتقال|orange/i, 'juice']
  ];

  // الأكلات: لازم الاسم يطابق، حتى ما نحط صورة أكلة على أكلة ثانية
  var DISHES = [
    [/كباب|kebab/i, 'kebab'],
    [/^تك[ةه](?!.*دجاج)|تك[ةه] لحم/, 'tikka'],
    [/مس[گقك]وف|masgouf/i, 'masgouf'],
    [/عدس/, 'soup'],
    [/كناف[ةه]|kunafa/i, 'kunafa']
  ];

  /** { src, stock } للصنف، أو null إذا ماكو صورة تناسبه. */
  window.dishPhoto = function (row, category) {
    if (row.image_url) return { src: row.image_url, stock: false };
    var drink = DRINK_ART[row.art] || DRINK_CAT.test(category || '');
    var hit = (drink ? DRINKS : DISHES).filter(function (d) { return d[0].test(row.name || ''); })[0];
    return hit && hit[1] ? { src: 'assets/media/' + hit[1] + '.jpg?v=7', stock: true } : null;
  };
})();
