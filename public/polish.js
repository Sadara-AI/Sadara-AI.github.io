(function () {
    function q(s, r) { return (r || document).querySelector(s); }
    function all(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
    function txt(el, v) { if (el && el.textContent !== v) { el.textContent = v; } }
    function cta(el) {
          if (!el) { return; }
          if (el.closest && el.closest('.uploader')) { return; }
          if (el.tagName === 'A' && el.getAttribute('href') === '/signup') { txt(el, 'ابدأ مجاناً'); }
          if (el.tagName === 'A' && el.getAttribute('href') === '/login') { txt(el, 'تسجيل الدخول'); }
    }
    function landing() {
          var hero = q('.hero__sub');
          txt(hero, 'ارفع صورة منتج واحدة، واختر العارض والخلفية. النتيجة صورة كتالوج جاهزة للنشر، بنفس قصّة المنتج ونسيجه.');
          all('.marquee span').forEach(function (s) { if (s.textContent.indexOf('بدون يوم تصوير') > -1) { s.textContent = 'صور كتالوج جاهزة للنشر'; } });
          all('.card h3, .card p, .step b, .step div').forEach(function (el) {
                  if (el.textContent.indexOf('بدون يوم تصوير') > -1 && el.closest('.hero') === null) { el.textContent = el.textContent.replace('بدون يوم تصوير', 'في نفس اليوم'); }
          });
          var main = q('main');
          if (main && main.children.length > 8 && main.getAttribute('data-sd-order') !== '1') {
                  main.setAttribute('data-sd-order', '1');
                  var kids = [].slice.call(main.children);
                  var order = [0, 1, 2, 3, 4, 8, 7, 5, 6, 9];
                  order.forEach(function (i) { if (kids[i]) { main.appendChild(kids[i]); } });
          }
          all('a').forEach(cta);
    }
    function pricing() {
          var plans = all('.plan');
          if (!plans.length) { return; }
          var lines = ['للتجربة: 150 رصيداً شهرياً، نحو 5 صور بجودة HD.', 'الأكثر اختياراً: 1200 رصيداً شهرياً، نحو 40 صورة بدقة 2K.', 'للكتالوجات الكبيرة: 3000 رصيد شهرياً، نحو 100 صورة بدقة 4K.'];
          plans.forEach(function (p, i) {
                  var blurb = p.querySelector('.small.muted');
                  if (blurb) { txt(blurb, lines[i] || blurb.textContent); }
                  var price = p.querySelector('.plan__price');
                  if (blurb && price && blurb.parentNode === price.parentNode) { p.insertBefore(blurb, price); }
          });
          all('.plan a, .plan button').forEach(cta);
          all('.section a, .section button').forEach(cta);
    }
    function run() {
          var path = location.pathname;
          if (path === '/' || path === '') { landing(); }
          if (path.indexOf('/pricing') === 0) { pricing(); }
          all('a').forEach(cta);
    }
    // Run until the page is mounted, then stop. Every step is idempotent, so a
    // late tick is a no-op instead of a reflow.
    var n = 0;
    var iv = setInterval(function () { n = n + 1; run(); if (n > 20) { clearInterval(iv); } }, 300);
    document.addEventListener('DOMContentLoaded', function () { run(); setTimeout(run, 0); });
})();
