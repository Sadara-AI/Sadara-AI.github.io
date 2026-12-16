(function () {
    var K = 'sadara.trialUsed';
    var S = { f: ['/img/product-01.jpg', '/img/look-01.jpg'], m: ['/img/product-03.jpg', '/img/look-03.jpg'] };
    function used() { try { return localStorage.getItem(K) === '1' || document.cookie.indexOf(K + '=') > -1; } catch (e) { return false; } }
    function mark() { try { localStorage.setItem(K, '1'); } catch (e) {} try { document.cookie = K + '=1; path=/; max-age=31536000; SameSite=Lax'; } catch (e) {} }
    function e(t, c, h) { var n = document.createElement(t); if (c) { n.className = c; } if (h) { n.innerHTML = h; } return n; }
    function pair(g) {
          var s = S[g] || S.f;
          var w = e('div', null); w.style.display = 'grid'; w.style.gridTemplateColumns = '1fr 1fr'; w.style.gap = '10px';
          var a = e('div', 'plate plate--3x4'); var ia = e('img'); ia.src = s[0]; a.appendChild(ia); a.appendChild(e('div', 'plate__cap', '<span>صورتك</span><span>مسطّحة</span>'));
          var b = e('div', 'plate plate--3x4'); var ib = e('img'); ib.src = s[1]; b.appendChild(ib); b.appendChild(e('div', 'plate__cap', '<span>النتيجة</span><span>على عارض</span>'));
          w.appendChild(a); w.appendChild(b); return w;
    }
    function note(txt) { var n = e('div', 'tiny muted', txt); n.style.marginTop = '8px'; return n; }
    function row(a, b) { var r = e('div', 'row gap-12 wrapflex'); r.style.marginTop = '12px'; r.appendChild(a); r.appendChild(b); return r; }
    function hook(host, g) {
          host.innerHTML = '';
          host.appendChild(pair(g));
          host.appendChild(note('النتيجة من عيّنة جاهزة مطابقة للجنس الذي اخترته، وليست معالجة لصورتك.'));
          var h = e('div', null);
          h.style.border = '1px solid var(--ink)'; h.style.borderRadius = '14px'; h.style.padding = '18px'; h.style.background = '#fff'; h.style.marginTop = '12px';
          h.appendChild(e('span', 'tag tag--clay', 'التجربة المجانية صورة واحدة'));
          var t = e('h3', null, 'خلّصت صورتك المجانية'); t.style.marginTop = '10px'; t.style.fontSize = '1.15rem'; h.appendChild(t);
          h.appendChild(e('div', 'small muted', 'الباقة المبتدئة مجانية كل شهر: 150 رصيداً، نحو 5 صور، جودة HD، خلفيتان، وحفظ 7 أيام. أنشئ حساباً لتوليد صور منتجاتك فعلياً.'));
          var x = e('a', 'btn btn--clay', 'أنشئ حساباً مجاناً'); x.href = '/signup';
          var y = e('a', 'btn btn--ghost', 'تسجيل الدخول'); y.href = '/login';
          h.appendChild(row(x, y));
          host.appendChild(h);
    }
    function res(host, g) {
          host.innerHTML = '';
          host.appendChild(pair(g));
          host.appendChild(note('نموذج توضيحي: النتيجة من عيّنة جاهزة مطابقة للجنس، وليست معالجة لصورتك.'));
          var a = e('a', 'btn btn--clay', 'أنشئ حساباً لتوليد صورك'); a.href = '/signup';
          var b = e('button', 'btn btn--ghost', 'جرّب تاني'); b.type = 'button'; b.onclick = function () { hook(host, g); };
          host.appendChild(row(a, b));
    }
    function form(host) {
          host.innerHTML = '';
          var g = null;
          var ex = e('div', null);
          ex.style.display = 'flex'; ex.style.justifyContent = 'space-between'; ex.style.alignItems = 'center';
          ex.style.paddingBottom = '12px'; ex.style.borderBottom = '1px solid var(--line)'; ex.style.marginBottom = '14px';
          var ea = e('a', null, 'شاهد أمثلة جاهزة'); ea.href = '/gallery'; ea.style.fontWeight = '600'; ea.style.borderBottom = '1px solid currentColor';
          var es = e('span', null, 'من تشكيلات حقيقية'); es.style.fontSize = '.78rem'; es.style.color = 'var(--muted)';
          ex.appendChild(ea); ex.appendChild(es); host.appendChild(ex);
          var t = e('div', null, '<b>اختر الجنس ثم اضغط وريني النتيجة</b>'); t.style.fontFamily = 'var(--display)'; host.appendChild(t);
          var gw = e('div', null); gw.style.display = 'flex'; gw.style.gap = '8px'; gw.style.margin = '12px 0';
          var bs = []; var opts = [['m', 'ذكر'], ['f', 'أنثى']];
          opts.forEach(function (o) {
                  var b = e('button', 'chip', o[1]); b.type = 'button'; b.style.minHeight = '44px'; b.setAttribute('aria-pressed', 'false');
                  b.onclick = function () { g = o[0]; bs.forEach(function (z) { z.setAttribute('aria-pressed', z === b ? 'true' : 'false'); }); };
                  bs.push(b); gw.appendChild(b);
          });
          host.appendChild(gw);
          var run = e('button', 'btn btn--clay btn--block', 'وريني النتيجة'); run.type = 'button'; host.appendChild(run);
          host.appendChild(note('صورة واحدة مجانية، بدون حساب. النتيجة من عيّنة جاهزة حتى يتصل التوليد الحقيقي.'));
          run.onclick = function () {
                  if (!document.querySelector('.uploader__drop img')) { var d = document.querySelector('.uploader__drop'); if (d) { d.scrollIntoView({ block: 'center' }); } return; }
                  if (!g) { gw.style.outline = '2px solid var(--clay)'; setTimeout(function () { gw.style.outline = ''; }, 1400); return; }
                  mark(); res(host, g);
          };
    }
    // The demo flow lives inside the same card as the uploader, under a divider,
    // and only unfolds once a product image is actually chosen.
    function reveal(host, on) {
          var hint = document.getElementById('sd-hint');
          if (hint) { hint.style.display = on ? 'none' : ''; }
          host.style.maxHeight = on ? '640px' : '0px';
          host.style.opacity = on ? '1' : '0';
          host.style.marginTop = on ? '18px' : '0px';
          host.style.paddingTop = on ? '18px' : '0px';
    }
    function hasImage(u) { return !!u.querySelector('.uploader__drop img'); }
    function build() {
          var u = document.querySelector('.uploader');
          if (!u) { return false; }
          var host = document.getElementById('sf');
          if (!host) {
                  host = e('div'); host.id = 'sf';
                  host.style.overflow = 'hidden';
                  host.style.transition = 'max-height .28s ease, opacity .22s ease, margin .28s ease, padding .28s ease';
                  host.style.borderTop = '1px solid var(--line)';
                  reveal(host, hasImage(u));
                  u.appendChild(host);
                  var drop = u.querySelector('.uploader__drop');
                  if (drop && !document.getElementById('sd-hint')) {
                          var hint = e('div', 'small muted', 'بعد ما ترفع الصورة تختار العارض وتشوف النتيجة');
                          hint.id = 'sd-hint'; hint.style.marginTop = '10px';
                          drop.insertAdjacentElement('afterend', hint);
                  }
                  var sync = function () { reveal(host, hasImage(u)); };
                  new MutationObserver(sync).observe(u, { childList: true, subtree: true });
                  u.addEventListener('change', sync, true);
                  u.addEventListener('drop', function () { setTimeout(sync, 60); }, true);
          }
          if (host.getAttribute('data-filled') === '1') { return true; }
          host.setAttribute('data-filled', '1');
          var rowEl = u.querySelector('.uploader__row'); if (rowEl) { rowEl.style.display = 'none'; }
          if (used()) { hook(host, 'f'); } else { form(host); }
          return true;
    }
    var n = 0;
    var iv = setInterval(function () { n = n + 1; if (build() || n > 80) { clearInterval(iv); } }, 250);
})();

(function () {
    if (document.getElementById('sadara-polish')) { return; }
    var s = document.createElement('script');
    s.id = 'sadara-polish';
    s.src = '/polish.js?v=4';
    s.defer = true;
    document.body.appendChild(s);
})();
