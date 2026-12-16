/* build: moved to Sadara-AI org, 2026-12-16 */
/* Sadara Studio — cloud layer: Supabase client, demo logging, admin dashboard.
   Loaded on every page. Renders /admin as a real dashboard behind auth. */
(function () {
  var SB_URL = 'https://fraobbflchzcpeidxutx.supabase.co';
  var SB_KEY = 'sb_publishable_GwsghaolH92QDjlOKotncQ_oQsVheDT';
  var ADMIN_EMAILS = ['khdmatseo@gmail.com', 'a.grinta22@gmail.com'];
  var LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
  var client = null;

  function ready(cb) {
    if (window.supabase && window.supabase.createClient) return cb();
    if (window.__sbLoading) {
      window.__sbLoading.push(cb);
      return;
    }
    window.__sbLoading = [cb];
    var s = document.createElement('script');
    s.src = LIB;
    s.onload = function () {
      var q = window.__sbLoading || [];
      window.__sbLoading = null;
      q.forEach(function (f) { try { f(); } catch (e) {} });
    };
    s.onerror = function () { window.__sbLoading = null; };
    document.head.appendChild(s);
  }

  function sb() {
    if (client) return client;
    if (!window.supabase || !window.supabase.createClient) return null;
    client = window.supabase.createClient(SB_URL, SB_KEY, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
    return client;
  }

  function path() {
    var p = location.pathname.replace(/\/+$/, '');
    return p === '' ? '/' : p;
  }

  /* ---------- demo logging ---------- */
  function dataUriFromImg(img) {
    return new Promise(function (res) {
      try {
        fetch(img.src).then(function (r) { return r.blob(); }).then(function (b) {
          var fr = new FileReader();
          fr.onload = function () { res(fr.result); };
          fr.onerror = function () { res(null); };
          fr.readAsDataURL(b);
        }).catch(function () { res(null); });
      } catch (e) { res(null); }
    });
  }

  function paintReal(url) {
    var host = document.getElementById('sf');
    if (!host) return;
    var img = host.querySelector('img');
    if (!img) return;
    img.src = url;
    if (!host.querySelector('.sb-real-note')) {
      var n = document.createElement('p');
      n.className = 'tiny muted sb-real-note';
      n.style.marginTop = '8px';
      n.textContent = 'الصورة دي مولّدة من صورتك، مش عيّنة.';
      host.appendChild(n);
    }
  }

  function tryRealGeneration(c, sid) {
    c.auth.getSession().then(function (s) {
      var session = s && s.data ? s.data.session : null;
      if (!session) return;
      var img = document.querySelector('.uploader__drop img');
      var send = function (b64) {
        c.functions.invoke('generate', { body: { session_id: sid, image_b64: b64 } })
          .then(function (res) {
            var d = res.data || {};
            if (d && d.ok && d.url) paintReal(d.url);
          })
          .catch(function () {});
      };
      if (img) dataUriFromImg(img).then(function (b64) { send(b64); });
      else send(null);
    });
  }

  function logDemo(gender, model, bg, pose) {
    ready(function () {
      var c = sb();
      if (!c) return;
      try {
        c.rpc('log_demo', {
          p_gender: gender || null,
          p_model: model || null,
          p_background: bg || null,
          p_pose: pose || null
        }).then(function (r) {
          if (r.error || !r.data) return;
          try { localStorage.setItem('sadara.demo', r.data); } catch (e) {}
          tryRealGeneration(c, r.data);
        });
      } catch (e) {}
    });
  }

  function hookDemo() {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var btn = t.closest('button');
      if (!btn) return;
      var txt = (btn.textContent || '').trim();
      if (txt.indexOf('وريني النتيجة') === -1) return;
      var host = btn.closest('.card') || document;
      var pressed = host.querySelector('[aria-pressed="true"]');
      var g = pressed ? (pressed.textContent || '').trim() : null;
      setTimeout(function () { logDemo(g, null, null, null); }, 400);
    }, false);
  }

  /* ---------- real auth on the site's own forms ---------- */
  var GATE_KEY = 'sadara.session';

  function formError(form, btn, msg) {
    var host = form && form.closest ? form : (btn && btn.closest ? btn.closest('form') : null);
    if (!host) host = document.querySelector('.auth__card') || document.body;
    var el = host.querySelector('.sd-form-err');
    if (!el) {
      el = document.createElement('div');
      el.className = 'sd-form-err';
      el.style.cssText = 'margin-top:12px;padding:10px 12px;border-radius:10px;background:#F7E3DE;color:#8F3520;' +
        'font-family:IBM Plex Sans Arabic,system-ui,sans-serif;font-size:.85rem;line-height:1.7;text-align:center';
      host.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
  }

  function clearFormError() {
    var els = document.querySelectorAll('.sd-form-err');
    for (var i = 0; i < els.length; i++) { els[i].style.display = 'none'; }
  }

  function authMessage(raw) {
    var m = String(raw || '');
    if (/banned|Database error querying schema/i.test(m)) return 'هذا الحساب موقوف، تواصل مع الدعم.';
    if (/Invalid login credentials/i.test(m)) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    if (/Email not confirmed/i.test(m)) return 'لم يتم تأكيد بريدك بعد. افتح رسالة التأكيد ثم سجّل الدخول.';
    if (/User already registered/i.test(m)) return 'هذا البريد مسجّل بالفعل. سجّل الدخول بدلاً من ذلك.';
    if (/Password should be at least/i.test(m)) return 'كلمة المرور قصيرة. استخدم 6 أحرف على الأقل.';
    if (/rate limit|too many/i.test(m)) return 'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.';
    return 'تعذر إكمال الطلب. أعد المحاولة.';
  }

  function toast(msg, ok) {
    var t = document.getElementById('sb-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'sb-toast';
      t.style.cssText = 'position:fixed;inset-inline:16px;bottom:18px;z-index:9999;padding:12px 14px;border-radius:12px;' +
        'font-family:IBM Plex Sans Arabic,system-ui,sans-serif;font-size:.85rem;line-height:1.6;text-align:center;' +
        'box-shadow:0 10px 30px rgba(0,0,0,.16);transition:opacity .3s';
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.background = ok ? '#1F3A34' : '#B4462A';
    t.style.color = '#fff';
    t.style.opacity = '1';
    clearTimeout(t.__h);
    t.__h = setTimeout(function () { t.style.opacity = '0'; }, ok ? 2600 : 6000);
  }

  function field(form, sel) { return form.querySelector(sel); }

  function hookAuthForms() {
    var p = path();
    var signup = p === '/signup';
    var login = p === '/login';
    if (!signup && !login) return;

    document.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('button') : null;
      if (!btn) return;
      var t = (btn.textContent || '').trim();
      var hit = signup ? t.indexOf('ابدأ') > -1 : (t.indexOf('دخول') > -1 || t.indexOf('تسجيل') > -1);
      if (!hit) return;
      var form = btn.closest('form') || document;
      var emailEl = field(form, 'input[type=email]');
      var passEl = field(form, 'input[type=password]');
      if (!emailEl || !passEl) return;
      var email = (emailEl.value || '').trim();
      var pass = passEl.value || '';
      if (!email || !pass) return;

      ev.stopImmediatePropagation();
      ev.preventDefault();
      btn.disabled = true;
      var label = btn.textContent;
      btn.textContent = 'جارٍ...';

      ready(function () {
        var c = sb();
        if (!c) { btn.disabled = false; btn.textContent = label; toast('تعذر الاتصال بالخدمة. أعد المحاولة.'); return; }
        var nameEl = field(form, 'input[type=text]') || field(form, 'input:not([type])') || field(form, 'input[type=text i]');
        var fullName = nameEl ? (nameEl.value || '').trim() : '';
        if (signup && nameEl && !fullName) {
          btn.disabled = false; btn.textContent = label;
          toast('اكتب اسمك أو اسم متجرك أولاً.');
          return;
        }
        var op = signup
          ? c.auth.signUp({ email: email, password: pass, options: { data: { full_name: fullName } } })
          : c.auth.signInWithPassword({ email: email, password: pass });
        op.then(function (r) {
          btn.disabled = false;
          btn.textContent = label;
          if (r.error) { formError(form, btn, authMessage(r.error.message)); return; }
          clearFormError();
          if (r.data && r.data.session) {
            try { localStorage.setItem(GATE_KEY, JSON.stringify({ via: 'auth', at: Date.now() })); } catch (e) {}
            var demoId = null;
            try { demoId = localStorage.getItem('sadara.demo'); } catch (e) {}
            var go = function () { location.href = '/app'; };
            if (demoId) {
              c.rpc('claim_demo', { p_session: demoId }).then(function () {
                try { localStorage.removeItem('sadara.demo'); } catch (e) {}
                go();
              }).catch(go);
            } else { go(); }
          } else {
            toast('تم إنشاء الحساب. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.', true);
          }
        }).catch(function () {
          btn.disabled = false;
          btn.textContent = label;
          formError(form, btn, 'تعذر إكمال الطلب. أعد المحاولة.');
        });
      });
    }, true);
  }

  function hookSignOut() {
    document.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('.gate-out') : null;
      if (!b) return;
      ready(function () { var c = sb(); if (c) c.auth.signOut(); });
    }, false);
  }

  /* ---------- real numbers inside the customer app ---------- */
  var SYNCED_PATH = '';

  function planLabel(p) {
    if (p === 'pro') return 'Pro';
    if (p === 'business') return 'Business';
    return 'مجانية';
  }

  function setLeaf(el, v) {
    var t = String(v);
    if (el && el.textContent.trim() !== t) el.textContent = t;
  }

  function syncAppNumbers() {
    ready(function () {
      var c = sb();
      if (!c) return;
      c.auth.getSession().then(function (s) {
        var session = s && s.data ? s.data.session : null;
        if (!session) return;
        var uid = session.user.id;
        Promise.all([
          c.from('profiles').select('credits,plan').eq('id', uid).single(),
          c.from('sessions').select('id,status,gender,created_at', { count: 'exact' })
            .eq('user_id', uid).order('created_at', { ascending: false }).limit(5),
          c.from('images').select('id', { count: 'exact', head: true }).eq('user_id', uid),
          c.from('products').select('id', { count: 'exact', head: true }).eq('user_id', uid),
          c.from('credit_ledger').select('delta').eq('user_id', uid).lt('delta', 0)
        ]).then(function (res) {
          var profile = res[0].data || {};
          var sessions = res[1].data || [];
          var sessionCount = res[1].count || sessions.length || 0;
          var images = res[2].count || 0;
          var products = res[3].count || 0;
          var used = (res[4].data || []).reduce(function (a, r) { return a + Math.abs(Number(r.delta) || 0); }, 0);
          applyNumbers({
            credits: Number(profile.credits || 0),
            plan: profile.plan || 'free',
            sessions: sessions,
            sessionCount: sessionCount,
            images: images,
            products: products,
            used: used
          });
        }).catch(function () {});
      });
    });
  }

  function applyNumbers(n) {
    var leaves = [].slice.call(document.querySelectorAll('b, strong, .mono, div, span, td'));
    leaves.forEach(function (el) {
      if (el.children.length) return;
      var t = (el.textContent || '').trim();
      if (!/^[0-9][0-9,]*$/.test(t)) return;
      var ctx = ((el.parentElement && el.parentElement.textContent) || '').trim();
      if (ctx.indexOf('الرصيد المتبقي') > -1 || ctx.indexOf('الرصيد المتاح') > -1) {
        setLeaf(el, n.credits);
      }
    });

    leaves.forEach(function (el) {
      if (el.children.length) return;
      var t = (el.textContent || '').trim();
      if (/^من\s+[0-9]+\s+(رصيد\s+)?شهرياً/.test(t)) {
        var line = t.replace(/من\s+[0-9]+/, 'من ' + n.credits);
        if (/باقة\s+\S+/.test(line)) {
          line = line.replace(/باقة\s+\S+/, 'باقة ' + planLabel(n.plan));
        }
        el.textContent = line;
      }
      if (/^[0-9]+\s+رصيداً مستخدماً$/.test(t)) {
        el.textContent = n.used + ' رصيداً مستخدماً';
      }
      if (/^[0-9]+\s+منتجاً\s+·\s+[0-9]+\s+عارضين$/.test(t)) {
        el.textContent = n.products + ' منتجاً · 4 عارضين';
      }
    });

    // images-this-month stat
    [].slice.call(document.querySelectorAll('*')).forEach(function (el) {
      if (el.children.length) return;
      var t = (el.textContent || '').trim();
      if (t.indexOf('صور هذا الشهر') === -1) return;
      var box = el.parentElement;
      if (!box) return;
      var leaves = [].slice.call(box.querySelectorAll('*')).filter(function (x) {
        return !x.children.length && /^[0-9][0-9,]*$/.test((x.textContent || '').trim());
      });
      if (leaves.length) setLeaf(leaves[0], n.images);
    });

    // plan name inside the "الباقة الحالية" card on the overview
    if (n.plan === 'free') {
      [].slice.call(document.querySelectorAll('*')).forEach(function (el) {
        if (el.children.length) return;
        var t = (el.textContent || '').trim();
        if (t !== 'الاحترافية' && t !== 'الأعمال') return;
        var box = el;
        for (var i = 0; i < 4 && box; i++) {
          if ((box.textContent || '').indexOf('الباقة الحالية') > -1) {
            el.textContent = 'الباقة المجانية';
            return;
          }
          box = box.parentElement;
        }
      });
    }

    // sessions table
    var rows = [].slice.call(document.querySelectorAll('tr'));
    var sessionRows = rows.filter(function (tr) {
      var t = tr.textContent || '';
      return t.indexOf('مكتملة') > -1 || t.indexOf('قيد المعالجة') > -1 || t.indexOf('فاشلة') > -1;
    });
    if (sessionRows.length) {
      var tbody = sessionRows[0].parentElement;
      var cols = sessionRows[0].children.length;
      if (tbody && !tbody.getAttribute('data-sb-synced')) {
        tbody.setAttribute('data-sb-synced', '1');
        if (!n.sessions.length) {
          tbody.innerHTML = '<tr><td colspan="' + cols + '" style="padding:16px;color:#6B6357;font-size:.85rem">' +
            'لا جلسات حقيقية بعد. أول تجربة من الصفحة الرئيسية أو أول استيراد يظهر هنا.</td></tr>';
        } else {
          tbody.innerHTML = n.sessions.map(function (s) {
            var d = new Date(s.created_at);
            var date = isNaN(d) ? '' : d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
            var who = s.gender === 'f' ? 'أنثى' : s.gender === 'm' ? 'ذكر' : '—';
            return '<tr>' +
              '<td>جلسة ' + esc(s.source || 'demo') + '</td>' +
              '<td>' + who + '</td>' +
              '<td class="mono">1</td>' +
              '<td>' + date + '</td>' +
              '<td><span class="pill">' + esc(s.status) + '</span></td>' +
              '</tr>';
          }).join('');
        }
      }
    }

    // current plan card: a free account must not show a paid price
    [].slice.call(document.querySelectorAll('*')).forEach(function (el) {
      if (el.children.length) return;
      if ((el.textContent || '').trim() !== 'الباقة الحالية') return;
      var card = el;
      while (card && card !== document.body) {
        var cls = (card.className || '').toString();
        if (/(^|\s)card(\s|$)/.test(cls)) break;
        card = card.parentElement;
      }
      if (!card || card === document.body || card.getAttribute('data-sb-plan')) return;
      card.setAttribute('data-sb-plan', '1');
      if (n.plan === 'free') {
        var walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT, null);
        var node;
        while ((node = walker.nextNode())) {
          var v = node.nodeValue || '';
          if (/\$\s*[0-9]+/.test(v)) node.nodeValue = v.replace(/\$\s*[0-9]+/, '$0');
          if (/^(الاحترافية|الأعمال)\b/.test(v.trim())) {
            node.nodeValue = v.replace(/(الاحترافية|الأعمال)/, 'الباقة المجانية');
          }
        }
      }
      [].slice.call(card.querySelectorAll('*')).forEach(function (x) {
        if (x.children.length) return;
        var t = (x.textContent || '').trim();
        if (/^(Pro|Business)$/.test(t) && n.plan === 'free') x.textContent = 'مجانية';
      });
    });

    // invoices table: no payments are wired, so do not show paid rows
    var invRows = rows.filter(function (tr) { return /\$/.test(tr.textContent || ''); });
    if (invRows.length) {
      var it = invRows[0].parentElement;
      var icols = invRows[0].children.length;
      if (it && !it.getAttribute('data-sb-synced')) {
        it.setAttribute('data-sb-synced', '1');
        it.innerHTML = '<tr class="table__empty-row"><td colspan="' + icols + '">' +
          '<div class="table__empty">' + ico('folder', 'sd-empty-ico') +
            '<b>لا فواتير بعد</b>' +
            '<span>الدفع غير موصول بعد، والحساب على الباقة المجانية. أول فاتورة هتظهر هنا بعد أول اشتراك.</span>' +
          '</div></td></tr>';
      }
    }
  }

  function startAppSync() {
    var last = '';
    setInterval(function () {
      var p = path();
      if (p.indexOf('/app') !== 0) return;
      if (p !== last) { last = p; SYNCED_PATH = ''; }
      if (SYNCED_PATH === p) return;
      if (!document.querySelector('table') && !document.querySelector('.mono')) return;
      SYNCED_PATH = p;
      syncAppNumbers();
    }, 900);
  }

  /* ---------- Shopify catalog import (no app install needed) ---------- */
  function storeDomain(raw) {
    var s = String(raw || '').trim().toLowerCase();
    if (!s) return null;
    s = s.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(s)) return null;
    return s;
  }

  function importPanel() {
    if (document.getElementById('sb-import')) return;
    var host = document.getElementById('root') || document.body;
    var css = document.getElementById('sb-import-css');
    if (!css) {
      css = document.createElement('style');
      css.id = 'sb-import-css';
      css.textContent =
        '#sb-import{max-width:980px;margin:18px auto;padding:16px;border:1px solid rgba(30,27,22,.12);border-radius:16px;background:#fff;' +
        'font-family:IBM Plex Sans Arabic,system-ui,sans-serif;direction:rtl;color:#1E1B16}' +
        '#sb-import h3{font-family:Almarai,system-ui,sans-serif;font-size:1rem;margin:0 0 6px}' +
        '#sb-import p.sb-muted{font-size:.8rem;color:#6B6357;margin:0 0 12px;line-height:1.6}' +
        '#sb-import .sb-row{display:flex;gap:8px;flex-wrap:wrap}' +
        '#sb-import input{flex:1 1 240px;min-height:44px;padding:10px 12px;border-radius:10px;border:1px solid rgba(30,27,22,.18);' +
        'font-family:inherit;font-size:.85rem;direction:ltr;text-align:left}' +
        '#sb-import button{min-height:44px;padding:10px 18px;border-radius:10px;border:0;background:#B4462A;color:#fff;' +
        'font-family:inherit;font-size:.85rem;font-weight:600;cursor:pointer}' +
        '#sb-import .sb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;margin-top:12px}' +
        '#sb-import .sb-item{border:1px solid rgba(30,27,22,.1);border-radius:12px;overflow:hidden;background:#FDFCFA}' +
        '#sb-import .sb-item img{width:100%;height:110px;object-fit:cover;display:block}' +
        '#sb-import .sb-item span{display:block;padding:6px 8px;font-size:.72rem;line-height:1.4;max-height:3.6em;overflow:hidden}';
      document.head.appendChild(css);
    }
    var card = document.createElement('section');
    card.id = 'sb-import';
    card.innerHTML = '<h3>استيراد كتالوج من متجر شوبيفاي</h3>' +
      '<p class="sb-muted">الصق رابط المتجر. نقرأ كتالوج المتجر العام ونحفظ المنتجات في حسابك، بدون تركيب أي تطبيق.</p>' +
      '<div class="sb-row"><input id="sb-store" placeholder="https://store.com" inputmode="url" />' +
      '<button id="sb-go" type="button">استيراد المنتجات</button></div>' +
      '<p class="sb-muted" id="sb-msg"></p><div class="sb-grid" id="sb-list"></div>';
    host.insertBefore(card, host.firstChild || null);

    card.querySelector('#sb-go').addEventListener('click', function () {
      var msg = card.querySelector('#sb-msg');
      var list = card.querySelector('#sb-list');
      var btn = card.querySelector('#sb-go');
      var d = storeDomain(card.querySelector('#sb-store').value);
      if (!d) { msg.textContent = 'الرابط غير صحيح. مثال: https://store.com'; return; }
      btn.disabled = true;
      msg.textContent = 'جارٍ قراءة كتالوج ' + d + ' ...';
      list.innerHTML = '';
      fetch('https://' + d + '/products.json?limit=40')
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          var items = (j && j.products) || [];
          if (!items.length) { msg.textContent = 'لم نجد منتجات عامة في هذا المتجر.'; btn.disabled = false; return; }
          items.slice(0, 24).forEach(function (p) {
            var img = p.images && p.images[0] ? p.images[0].src : '';
            var el = document.createElement('div');
            el.className = 'sb-item';
            el.innerHTML = (img ? '<img src="' + img + '" alt="" loading="lazy" />' : '') + '<span>' + (p.title || '') + '</span>';
            list.appendChild(el);
          });
          msg.textContent = 'قرأنا ' + items.length + ' منتجاً من ' + d + '.';
          ready(function () {
            var c = sb();
            if (!c) return;
            c.auth.getSession().then(function (s) {
              var session = s && s.data ? s.data.session : null;
              if (!session) { msg.textContent += ' سجّل الدخول لحفظها في حسابك.'; btn.disabled = false; return; }
              var rows = items.slice(0, 24).map(function (p) {
                return {
                  user_id: session.user.id,
                  title: (p.title || 'منتج').slice(0, 200),
                  sku: p.variants && p.variants[0] ? String(p.variants[0].sku || '') : '',
                  source: 'shopify',
                  source_id: String(p.id || ''),
                  image_url: p.images && p.images[0] ? p.images[0].src : null
                };
              });
              c.from('products').insert(rows).then(function (r) {
                btn.disabled = false;
                msg.textContent = r.error ? ('تعذر الحفظ: ' + r.error.message) : ('حفظنا ' + rows.length + ' منتجاً في حسابك.');
              });
            });
          });
        })
        .catch(function (e) {
          btn.disabled = false;
          msg.textContent = 'تعذر قراءة الكتالوج (' + e.message + '). بعض المتاجر تمنع القراءة العامة.';
        });
    });
  }

  /* ---------- admin ---------- */
  var CSS = '/admin.css';
  var ROOT = null;

  function ensureCss() {
    if (document.getElementById('adm-css')) return;
    var l = document.createElement('link');
    l.id = 'adm-css';
    l.rel = 'stylesheet';
    l.href = CSS;
    document.head.appendChild(l);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function num(n) {
    var v = Number(n || 0);
    return v.toLocaleString('en-US');
  }

  function when(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    try {
      return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + ' ' +
        d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return d.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function el(html) {
    var d = document.createElement('div');
    d.innerHTML = html;
    return d.firstElementChild;
  }

  function mount() {
    var root = document.getElementById('root');
    if (root) root.style.display = 'none';
    var host = document.getElementById('adm');
    if (!host) {
      host = document.createElement('div');
      host.id = 'adm';
      document.body.appendChild(host);
    }
    return host;
  }

  function header(session, stats) {
    var who = session && session.user ? session.user.email : '';
    return '' +
      '<header class="adm-head">' +
        '<div class="adm-head__brand"><span class="adm-dot"></span> استوديو صدارة <span class="adm-tag">الإدارة</span></div>' +
        '<div class="adm-head__right">' +
          (stats ? '<span class="adm-pill">' + num(stats.sessions) + ' جلسة</span>' : '') +
          '<span class="adm-who">' + esc(who) + '</span>' +
          '<button class="adm-btn adm-btn--ghost" data-act="logout">خروج</button>' +
        '</div>' +
      '</header>';
  }

  function statCard(label, value, sub, icon) {
    return '<div class="adm-stat">' +
      '<div class="adm-stat__ico">' + icon + '</div>' +
      '<div><div class="adm-stat__label">' + label + '</div>' +
      '<div class="adm-stat__value">' + value + '</div>' +
      (sub ? '<div class="adm-stat__sub">' + sub + '</div>' : '') +
      '</div></div>';
  }

  function ico(name, cls) {
    var P = {
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
      camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
      image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
      coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
      dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
      settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
      arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
      shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
      mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
      sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
      folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>'
    };
    return '<svg class="' + (cls || 'sd-ico') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }

  var ICONS = {
    users: ico('users'),
    cam: ico('camera'),
    img: ico('image'),
    coin: ico('coins')
  };

  function renderLogin(host, msg) {
    host.innerHTML = header(null, null) +
      '<main class="adm-main adm-main--narrow">' +
        '<section class="adm-card">' +
          '<h1 class="adm-h1">دخول الإدارة</h1>' +
          '<p class="adm-muted">هذه اللوحة تقرأ بيانات حقيقية من قاعدة المشروع. الدخول بحساب المالك فقط.</p>' +
          (msg ? '<p class="adm-error">' + esc(msg) + '</p>' : '') +
          '<form id="adm-login" class="adm-form">' +
            '<label class="adm-field"><span>البريد</span><input type="email" name="email" autocomplete="username" required /></label>' +
            '<label class="adm-field"><span>كلمة المرور</span><input type="password" name="password" autocomplete="current-password" required /></label>' +
            '<button class="adm-btn adm-btn--clay" type="submit">تسجيل الدخول</button>' +
          '</form>' +
        '</section>' +
      '</main>';

    host.querySelector('#adm-login').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var btn = f.querySelector('button');
      btn.disabled = true;
      btn.textContent = 'جارٍ الدخول...';
      var c = sb();
      if (!c) { renderLogin(host, 'تعذر تحميل مكتبة الاتصال. أعد تحميل الصفحة.'); return; }
      c.auth.signInWithPassword({
        email: f.email.value.trim(),
        password: f.password.value
      }).then(function (r) {
        if (r.error) { renderLogin(host, r.error.message); return; }
        boot();
      }).catch(function () { renderLogin(host, 'تعذر الاتصال.'); });
    });
  }

  function settingsForm(stats) {
    var s = (stats && stats.settings) || {};
    function state(key) {
      var v = s[key];
      if (v === 'set') return '<span class="adm-badge adm-badge--ok">مضبوط</span>';
      if (v === 'empty' || v == null || v === '') return '<span class="adm-badge">غير مضبوط</span>';
      return '<span class="adm-badge adm-badge--val">' + esc(v) + '</span>';
    }
    return '' +
      '<section class="adm-card adm-span2">' +
        '<div class="adm-card__head"><h2 class="adm-h2">الإعدادات</h2><span class="adm-muted">المفاتيح تُحفظ في قاعدة البيانات ولا تُعاد إلى المتصفح</span></div>' +
        '<form id="adm-settings" class="adm-form">' +
          '<label class="adm-field"><span>مفتاح OpenRouter ' + state('openrouter_api_key') + '</span>' +
            '<input type="password" name="openrouter_api_key" placeholder="sk-or-v1-..." autocomplete="off" />' +
            '<small>يُستخدم للتوليد. اتركه فارغاً لمسحه.</small></label>' +
          '<label class="adm-field"><span>اسم المزوّد الثاني ' + state('secondary_api_name') + '</span>' +
            '<input type="text" name="secondary_api_name" placeholder="مثال: fal.ai أو Replicate" /></label>' +
          '<label class="adm-field"><span>مفتاح المزوّد الثاني ' + state('secondary_api_key') + '</span>' +
            '<input type="password" name="secondary_api_key" autocomplete="off" /></label>' +
          '<label class="adm-field"><span>موديل التوليد الافتراضي ' + state('generation_model') + '</span>' +
            '<input type="text" name="generation_model" placeholder="مثال: google/gemini-2.5-flash-image" /></label>' +
          '<label class="adm-field"><span>رصيد التجربة ' + state('trial_credits') + '</span>' +
            '<input type="number" name="trial_credits" min="0" step="10" /></label>' +
          '<label class="adm-field"><span>مفتاح Resend ' + state('resend_api_key') + '</span>' +
            '<input type="password" name="resend_api_key" placeholder="re_..." autocomplete="off" /></label>' +
          '<label class="adm-field"><span>مرسل البريد ' + state('email_from') + '</span>' +
            '<input type="text" name="email_from" placeholder="استوديو صدارة <hello@sadara-ai.com>" /></label>' +
          '<label class="adm-field"><span>تفعيل بريد الحساب ' + state('email_enabled') + '</span>' +
            '<input type="text" name="email_enabled" placeholder="false" /></label>' +
          '<button class="adm-btn adm-btn--clay" type="submit">حفظ الإعدادات</button>' +
          '<p class="adm-msg" id="adm-settings-msg"></p>' +
        '</form>' +
      '</section>';
  }

  function renderDash(host, session, stats, latency) {
    var st = stats || {};
    var sessions = st.recent_sessions || [];
    var users = st.recent_users || [];
    var orders = st.recent_orders || [];
    var settings = st.settings || {};

    var rows = sessions.map(function (s) {
      return '<div class="adm-row">' +
        '<div class="adm-row__main">' +
          '<b>' + esc(s.email || 'زائر') + '</b>' +
          '<span class="adm-row__meta">' + esc(s.gender === 'f' ? 'أنثى' : s.gender === 'm' ? 'ذكر' : 'بدون اختيار') +
            ' · ' + esc(s.source || 'demo') + ' · ' + when(s.created_at) + '</span>' +
        '</div>' +
        '<div class="adm-row__side">' +
          '<span class="adm-badge ' + (s.status === 'sample' ? '' : 'adm-badge--ok') + '">' + esc(s.status) + '</span>' +
          '<span class="adm-row__num">' + num(s.credits_spent) + '</span>' +
        '</div>' +
      '</div>';
    }).join('') || '<p class="adm-empty">لا جلسات بعد. أول تجربة من الصفحة الرئيسية تظهر هنا.</p>';

    var userRows = users.map(function (u) {
      return '<div class="adm-row">' +
        '<div class="adm-row__main"><b>' + esc(u.email) + '</b>' +
        '<span class="adm-row__meta">' + esc(u.plan) + ' · ' + esc(u.role) + ' · ' + when(u.created_at) + '</span></div>' +
        '<div class="adm-row__side"><span class="adm-row__num">' + num(u.credits) + '</span></div>' +
      '</div>';
    }).join('') || '<p class="adm-empty">لا حسابات بعد.</p>';

    var orderRows = orders.map(function (o) {
      return '<div class="adm-row">' +
        '<div class="adm-row__main"><b>' + esc(o.plan || 'طلب') + '</b>' +
        '<span class="adm-row__meta">' + when(o.created_at) + '</span></div>' +
        '<div class="adm-row__side"><span class="adm-badge">' + esc(o.status) + '</span>' +
        '<span class="adm-row__num">$' + num(o.amount_usd) + '</span></div>' +
      '</div>';
    }).join('') || '<p class="adm-empty">لا طلبات. الدفع غير موصول بعد.</p>';

    var keyOk = settings.openrouter_api_key === 'set';
    var secondOk = settings.secondary_api_key === 'set';

    host.innerHTML = header(session, st) +
      '<main class="adm-main">' +
        '<div class="adm-intro">' +
          '<h1 class="adm-h1">لوحة التحكم</h1>' +
          '<p class="adm-muted">أرقام حقيقية من قاعدة المشروع، تتحدث كلما دخل مستخدم أو جرّب الصفحة.</p>' +
        '</div>' +

        '<section class="adm-stats">' +
          statCard('المستخدمون', num(st.users), '+' + num(st.users_7d) + ' هذا الأسبوع', ICONS.users) +
          statCard('جلسات التصوير', num(st.sessions), '+' + num(st.sessions_7d) + ' هذا الأسبوع', ICONS.cam) +
          statCard('الصور المولّدة', num(st.images), num(st.products) + ' منتج', ICONS.img) +
          statCard('الرصيد المستهلك', num(st.credits_spent), num(st.credits_outstanding) + ' رصيد قائم', ICONS.coin) +
        '</section>' +

        '<section class="adm-grid">' +
          '<div class="adm-card adm-span2">' +
            '<div class="adm-card__head"><h2 class="adm-h2">أحدث الجلسات</h2>' +
              '<button class="adm-btn adm-btn--ghost" data-act="refresh">تحديث</button></div>' +
            rows +
          '</div>' +
          '<div class="adm-card">' +
            '<div class="adm-card__head"><h2 class="adm-h2">الحالة</h2></div>' +
            '<ul class="adm-status">' +
              '<li><span>قاعدة البيانات</span><b class="adm-ok">متصلة · ' + num(latency) + 'ms</b></li>' +
              '<li><span>المصادقة</span><b class="adm-ok">تعمل</b></li>' +
              '<li><span>مفتاح OpenRouter</span><b class="' + (keyOk ? 'adm-ok' : 'adm-warn') + '">' + (keyOk ? 'مضبوط' : 'غير مضبوط') + '</b></li>' +
              '<li><span>المزوّد الثاني</span><b class="' + (secondOk ? 'adm-ok' : 'adm-warn') + '">' + (secondOk ? 'مضبوط' : 'غير مضبوط') + '</b></li>' +
              '<li><span>الموديل</span><b>' + esc(settings.generation_model || 'غير محدد') + '</b></li>' +
              '<li><span>رصيد التجربة</span><b>' + esc(settings.trial_credits || '150') + '</b></li>' +
            '</ul>' +
          '</div>' +
          '<div class="adm-card">' +
            '<div class="adm-card__head"><h2 class="adm-h2">الحسابات</h2></div>' + userRows +
          '</div>' +
          '<div class="adm-card">' +
            '<div class="adm-card__head"><h2 class="adm-h2">الطلبات</h2>' +
              '<span class="adm-muted">' + num(st.orders) + ' طلب · $' + num(st.revenue_paid) + '</span></div>' + orderRows +
          '</div>' +
        '</section>' +
        '<section class="adm-grid">' + settingsForm(st) + '</section>' +
        '<footer class="adm-foot">استوديو صدارة · لوحة الإدارة · آخر تحديث ' + when(new Date().toISOString()) + '</footer>' +
      '</main>';

    host.querySelectorAll('[data-act="refresh"]').forEach(function (b) {
      b.addEventListener('click', function () { boot(); });
    });
    host.querySelectorAll('[data-act="logout"]').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = sb();
        if (c) c.auth.signOut();
        renderLogin(host, null);
      });
    });
    var sf = host.querySelector('#adm-settings');
    if (sf) {
      sf.addEventListener('submit', function (e) {
        e.preventDefault();
        var msg = host.querySelector('#adm-settings-msg');
        var c = sb();
        if (!c) return;
        var fields = ['openrouter_api_key', 'secondary_api_name', 'secondary_api_key', 'generation_model', 'trial_credits', 'resend_api_key', 'email_from', 'email_enabled'];
        var calls = [];
        fields.forEach(function (k) {
          var v = (sf.elements[k] || {}).value;
          if (v === undefined || v === null) return;
          if (v === '' && k !== 'openrouter_api_key' && k !== 'secondary_api_key') return;
          calls.push(c.rpc('admin_set_setting', { p_key: k, p_value: String(v) }));
        });
        msg.textContent = 'جارٍ الحفظ...';
        Promise.all(calls).then(function () {
          msg.textContent = 'تم الحفظ.';
          setTimeout(function () { boot(); }, 700);
        }).catch(function (err) {
          msg.textContent = 'فشل الحفظ: ' + (err && err.message ? err.message : 'خطأ');
        });
      });
    }
  }

  function boot() {
    ensureCss();
    var host = mount();
    host.innerHTML = '<div class="adm-loading">جارٍ التحميل...</div>';
    ready(function () {
      var c = sb();
      if (!c) { renderLogin(host, 'تعذر تحميل مكتبة الاتصال. أعد تحميل الصفحة.'); return; }
      c.auth.getSession().then(function (r) {
        var session = r && r.data ? r.data.session : null;
        if (!session) { renderLogin(host, null); return; }
        var email = session.user && session.user.email;
        if (ADMIN_EMAILS.indexOf(email) < 0) {
          renderLogin(host, 'هذا الحساب ليس حساب إدارة: ' + email);
          c.auth.signOut();
          return;
        }
        var t0 = Date.now();
        c.rpc('admin_stats').then(function (res) {
          if (res.error) { renderLogin(host, 'قاعدة البيانات رفضت الطلب: ' + res.error.message); return; }
          renderDash(host, session, res.data, Date.now() - t0);
        }).catch(function () { renderLogin(host, 'تعذر قراءة البيانات.'); });
      });
    });
  }

  function start() {
    var p = path();
    if (p === '/admin' || p === '/admin/') { boot(); return; }
    hookDemo();
    hookAuthForms();
    hookSignOut();
    if (p.indexOf('/app') === 0) startAppSync();
    if (p.indexOf('/app/products') === 0) {
      var tries = 0;
      var iv = setInterval(function () {
        tries++;
        if (document.querySelector('#root') || document.querySelector('.appbar')) { importPanel(); }
        if (document.getElementById('sb-import') || tries > 40) clearInterval(iv);
      }, 300);
    }
    // keep the session warm on app routes
    if (p.indexOf('/app') === 0) ready(function () { sb(); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  window.SadaraCloud = { sb: sb, logDemo: logDemo, ready: ready };
})();

/* ---------- user management (admin) + suspension gate ---------- */
(function () {
  var U = window.SadaraCloud;
  if (!U) return;
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function when(t) {
    if (!t) return '';
    try { return new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); } catch (e) { return ''; }
  }
  function num(n) { return String(n == null ? 0 : n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* suspended users cannot use the app */
  if (location.pathname.indexOf('/app') === 0) {
    U.ready(function () {
      var c = U.sb();
      if (!c) return;
      c.auth.getSession().then(function (r) {
        var s = r.data && r.data.session;
        if (!s) return;
        c.from('profiles').select('status').eq('id', s.user.id).maybeSingle().then(function (res) {
          var p = res.data || {};
          if (p.status === 'suspended') {
            c.auth.signOut().then(function () { location.href = '/login'; });
          }
        });
      });
    });
  }

  if (location.pathname !== '/admin' && location.pathname !== '/admin/') return;

  var state = { q: '', rows: [], audit: [], pending: {} };

  function inject() {
    var main = document.querySelector('.adm-main');
    if (!main || document.getElementById('adm-users')) return;
    var sec = document.createElement('section');
    sec.id = 'adm-users';
    sec.className = 'adm-card';
    sec.style.cssText = 'margin-top:18px;padding:18px;border:1px solid #E3DDD2;border-radius:14px;background:#fff';
    sec.innerHTML =
      '<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:12px">' +
        '<h2 style="margin:0;font-size:1.05rem">المستخدمون</h2>' +
        '<input id="adm-search" type="search" placeholder="ابحث بالاسم أو البريد" style="padding:8px 12px;border:1px solid #E3DDD2;border-radius:8px;min-width:220px;font:inherit" />' +
      '</div>' +
      '<div id="adm-users-body" style="font-size:.9rem">جارٍ التحميل...</div>' +
      '<h3 style="margin:22px 0 8px;font-size:.95rem">سجل الإجراءات</h3>' +
      '<div id="adm-audit" style="font-size:.82rem;color:#6B6357">—</div>';
    main.appendChild(sec);
    var search = sec.querySelector('#adm-search');
    search.addEventListener('input', function () { state.q = this.value.trim().toLowerCase(); paint(); });
    load();
  }

  function load() {
    var c = U.sb();
    if (!c) return;
    c.rpc('admin_list_users').then(function (r) {
      if (r.error) { document.getElementById('adm-users-body').textContent = 'تعذر تحميل المستخدمين: ' + r.error.message; return; }
      state.rows = r.data || [];
      paint();
    });
    c.rpc('admin_audit_list').then(function (r) {
      state.audit = r.data || [];
      paintAudit();
    });
  }

  function badge(status) {
    var ok = status !== 'suspended';
    return '<span style="display:inline-block;padding:2px 8px;border-radius:99px;font-size:.72rem;background:' +
      (ok ? '#E7F0E9;color:#1E3A33' : '#F7E3DE;color:#8F3520') + '">' + (ok ? 'نشط' : 'موقوف') + '</span>';
  }

  function pendingFor(id) {
    if (!state.pending[id]) state.pending[id] = {};
    return state.pending[id];
  }

  function pendingCount() {
    var n = 0;
    Object.keys(state.pending).forEach(function (k) {
      var p = state.pending[k];
      if (p.plan || p.delta || p.status) n++;
    });
    return n;
  }

  function paint() {
    var host = document.getElementById('adm-users-body');
    if (!host) return;
    var q = state.q;
    var rows = state.rows.filter(function (u) {
      if (!q) return true;
      return ((u.email || '') + ' ' + (u.full_name || '')).toLowerCase().indexOf(q) > -1;
    });
    if (!rows.length) {
      host.innerHTML = '<div class="table__empty">' + ico('users', 'sd-empty-ico') +
        '<b>لا مستخدمين مطابقين</b><span>جرّب بريداً أو اسماً آخر.</span></div>';
      return;
    }
    var th = 'padding:8px;border-bottom:1px solid #E3DDD2;text-align:start';
    host.innerHTML =
      '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;min-width:760px">' +
      '<thead><tr style="color:#6B6357;font-size:.78rem">' +
        '<th style="' + th + '">الاسم</th>' +
        '<th style="' + th + '">البريد</th>' +
        '<th style="' + th + '">الباقة</th>' +
        '<th style="' + th + '">الرصيد</th>' +
        '<th style="' + th + '">الدور</th>' +
        '<th style="' + th + '">التسجيل</th>' +
        '<th style="' + th + '">الحالة</th>' +
        '<th style="' + th + '">إجراءات</th>' +
      '</tr></thead><tbody>' +
      rows.map(function (u) {
        var suspended = u.status === 'suspended';
        var pend = state.pending[u.id] || {};
        var plan = pend.plan || u.plan;
        var credits = u.credits + (pend.delta || 0);
        var dirty = !!(pend.plan || pend.delta || pend.status);
        var td = 'padding:8px;border-bottom:1px solid #F1ECE3';
        return '<tr data-id="' + esc(u.id) + '"' + (dirty ? ' class="is-dirty" style="background:#FBF6F1"' : '') + '>' +
          '<td style="' + td + '">' + esc(u.full_name || '—') + '</td>' +
          '<td style="' + td + '">' + esc(u.email || '—') + '</td>' +
          '<td style="' + td + '"><select data-act="plan" aria-label="الباقة" style="padding:5px;border:1px solid ' +
            (pend.plan ? '#B4462A' : '#E3DDD2') + ';border-radius:6px;font:inherit;font-size:.8rem">' +
              ['free', 'pro', 'business'].map(function (p) {
                return '<option value="' + p + '"' + (plan === p ? ' selected' : '') + '>' + p + '</option>';
              }).join('') +
            '</select></td>' +
          '<td style="' + td + '"><span style="font-variant-numeric:tabular-nums">' + num(credits) + '</span>' +
            (pend.delta ? ' <b style="color:#B4462A;font-size:.78rem">(' + (pend.delta > 0 ? '+' : '') + num(pend.delta) + ')</b>' : '') +
          '</td>' +
          '<td style="' + td + '">' + esc(u.role) + '</td>' +
          '<td style="' + td + '">' + when(u.created_at) + '</td>' +
          '<td style="' + td + '">' + badge(pend.status || u.status) +
            (pend.status ? ' <b style="color:#B4462A;font-size:.75rem">(معلّق)</b>' : '') + '</td>' +
          '<td style="' + td + ';white-space:nowrap">' +
            '<button data-act="credits" data-delta="50" style="padding:5px 8px;border:1px solid #E3DDD2;border-radius:6px;background:#fff;cursor:pointer">+50</button> ' +
            '<button data-act="credits" data-delta="-50" style="padding:5px 8px;border:1px solid #E3DDD2;border-radius:6px;background:#fff;cursor:pointer">−50</button> ' +
            '<button data-act="status" data-status="' + ((pend.status || u.status) === 'suspended' ? 'active' : 'suspended') + '" style="padding:5px 8px;border:1px solid ' +
              ((pend.status || u.status) === 'suspended' ? '#1E3A33' : '#B4462A') + ';color:' + ((pend.status || u.status) === 'suspended' ? '#1E3A33' : '#B4462A') +
              ';border-radius:6px;background:#fff;cursor:pointer">' + ((pend.status || u.status) === 'suspended' ? 'تنشيط' : 'إيقاف') + '</button>' +
          '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div id="adm-savebar" style="display:flex;gap:10px;align-items:center;justify-content:flex-end;flex-wrap:wrap;' +
        'margin-top:12px;padding-top:12px;border-top:1px solid #E3DDD2">' +
        '<span style="font-size:.82rem;color:#6B6357">' + (pendingCount() ? 'تعديلات غير محفوظة: ' + pendingCount() : 'لا تعديلات معلّقة') + '</span>' +
        '<button id="adm-cancel" style="padding:8px 14px;border:1px solid #E3DDD2;border-radius:8px;background:#fff;cursor:pointer">إلغاء</button>' +
        '<button id="adm-save" ' + (pendingCount() ? '' : 'disabled ') + 'style="padding:8px 16px;border:0;border-radius:8px;' +
          'background:' + (pendingCount() ? '#B4462A' : '#D8CFC2') + ';color:#fff;cursor:' + (pendingCount() ? 'pointer' : 'default') + '">' +
          'حفظ التغييرات</button>' +
      '</div>';

    host.querySelectorAll('select[data-act="plan"]').forEach(function (el) {
      el.addEventListener('change', stage);
    });
    host.querySelectorAll('button[data-act="credits"]').forEach(function (el) {
      el.addEventListener('click', stage);
    });
    host.querySelectorAll('button[data-act="status"]').forEach(function (el) {
      el.addEventListener('click', stage);
    });
    var sv = document.getElementById('adm-save');
    if (sv) sv.addEventListener('click', commitPending);
    var cn = document.getElementById('adm-cancel');
    if (cn) cn.addEventListener('click', function () { state.pending = {}; paint(); });
  }

  function stage(ev) {
    var el = ev.currentTarget;
    var row = el.closest('tr');
    if (!row) return;
    var id = row.getAttribute('data-id');
    var user = state.rows.filter(function (u) { return u.id === id; })[0];
    if (!user) return;
    var p = pendingFor(id);
    if (el.getAttribute('data-act') === 'status') {
      var nextStatus = el.getAttribute('data-status');
      if (nextStatus === user.status) delete p.status; else p.status = nextStatus;
      paint();
      return;
    }
    if (el.getAttribute('data-act') === 'plan') {
      if (el.value === user.plan) delete p.plan; else p.plan = el.value;
    } else {
      p.delta = (p.delta || 0) + parseInt(el.getAttribute('data-delta'), 10);
      if (!p.delta) delete p.delta;
    }
    paint();
  }

  function commitPending() {
    var c = U.sb();
    if (!c) return;
    var ids = Object.keys(state.pending).filter(function (k) {
      var p = state.pending[k];
      return p.plan || p.delta || p.status;
    });
    if (!ids.length) return;
    var btn = document.getElementById('adm-save');
    if (btn) { btn.disabled = true; btn.textContent = 'جارٍ الحفظ...'; }
    var chain = Promise.resolve();
    var failed = [];
    ids.forEach(function (id) {
      var p = state.pending[id];
      if (p.plan) {
        chain = chain.then(function () {
          return c.rpc('admin_set_plan', { p_user: id, p_plan: p.plan }).then(function (r) {
            if (r.error) failed.push(r.error.message);
          });
        });
      }
      if (p.delta) {
        chain = chain.then(function () {
          return c.rpc('admin_add_credits', { p_user: id, p_delta: p.delta }).then(function (r) {
            if (r.error) failed.push(r.error.message);
          });
        });
      }
      if (p.status) {
        chain = chain.then(function () {
          return c.rpc('admin_set_status', { p_user: id, p_status: p.status }).then(function (r) {
            if (r.error) failed.push(r.error.message);
          });
        });
      }
    });
    chain.then(function () {
      state.pending = {};
      if (failed.length) alert('تعذر حفظ بعض التغييرات: ' + failed[0]);
      load();
    });
  }

  function actStatus(ev) {
    var el = ev.currentTarget;
    var row = el.closest('tr');
    if (!row) return;
    var id = row.getAttribute('data-id');
    var next = el.getAttribute('data-status');
    var c = U.sb();
    if (!c) return;
    el.disabled = true;
    c.rpc('admin_set_status', { p_user: id, p_status: next }).then(function (r) {
      el.disabled = false;
      if (r.error) { alert('تعذر تنفيذ الإجراء: ' + r.error.message); return; }
      state.pending = {};
      load();
    }).catch(function () { el.disabled = false; alert('تعذر تنفيذ الإجراء.'); });
  }

  function paintAudit() {
    var host = document.getElementById('adm-audit');
    if (!host) return;
    if (!state.audit.length) { host.textContent = 'لا إجراءات بعد.'; return; }
    host.innerHTML = state.audit.map(function (a) {
      var d = a.details ? JSON.stringify(a.details) : '';
      return '<div style="padding:6px 0;border-bottom:1px solid #F1ECE3">' +
        when(a.created_at) + ' · ' + esc(a.action) + ' · ' + esc(a.target_email || '') +
        ' <span style="color:#9A9387">' + esc(a.admin_email || '') + '</span>' +
        (d && d !== '{}' ? ' <code style="font-size:.75rem">' + esc(d) + '</code>' : '') + '</div>';
    }).join('');
  }

  var tries = 0;
  var t = setInterval(function () {
    tries++;
    if (document.querySelector('.adm-main')) { inject(); clearInterval(t); }
    else if (tries > 60) clearInterval(t);
  }, 500);
})();

/* ---------- profile name editor on /app ---------- */
(function () {
  var U = window.SadaraCloud;
  if (!U) return;
  if (location.pathname.indexOf('/app') !== 0) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function build() {
    var main = document.querySelector('.appmain');
    if (!main || document.getElementById('sd-profile')) return;
    var box = document.createElement('div');
    box.id = 'sd-profile';
    box.className = 'card';
    box.style.cssText = 'margin-bottom:18px;padding:16px';
    box.innerHTML =
      '<div style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap">' +
        '<label style="flex:1;min-width:220px;display:block">' +
          '<span style="display:block;font-size:.82rem;color:#6B6357;margin-bottom:6px">اسمك أو اسم متجرك</span>' +
          '<input id="sd-name" type="text" autocomplete="off" name="sd-profile-name" placeholder="اسمك أو اسم متجرك" style="width:100%;padding:10px 12px;border:1px solid #E3DDD2;border-radius:8px;font:inherit" />' +
        '</label>' +
        '<button id="sd-save-name" class="btn btn--clay btn--sm" style="height:42px">حفظ الاسم</button>' +
        '<span id="sd-name-msg" style="font-size:.8rem;color:#6B6357"></span>' +
      '</div>';
    main.insertBefore(box, main.firstChild);

    U.ready(function () {
      var c = U.sb();
      if (!c) return;
      c.auth.getSession().then(function (r) {
        var s = r.data && r.data.session;
        if (!s) return;
        c.from('profiles').select('full_name').eq('id', s.user.id).maybeSingle().then(function (res) {
          var el = document.getElementById('sd-name');
          if (el) el.value = (res.data && res.data.full_name) || '';
        });
      });
      document.getElementById('sd-save-name').addEventListener('click', function () {
        var btn = this;
        var val = (document.getElementById('sd-name').value || '').trim();
        var msg = document.getElementById('sd-name-msg');
        if (!val) { msg.textContent = 'اكتب الاسم أولاً.'; return; }
        btn.disabled = true;
        c.rpc('set_my_name', { p_name: val }).then(function (res) {
          btn.disabled = false;
          msg.textContent = res.error ? ('تعذر الحفظ: ' + res.error.message) : 'تم حفظ الاسم.';
        }).catch(function () { btn.disabled = false; msg.textContent = 'تعذر الحفظ.'; });
      });
    });
  }

  var tries = 0;
  var t = setInterval(function () {
    tries++;
    if (document.querySelector('.appmain')) { build(); clearInterval(t); }
    else if (tries > 80) clearInterval(t);
  }, 400);
})();

/* ---------- owner panel sidebar + admin shortcut in the app ---------- */
(function () {
  var U = window.SadaraCloud;
  if (!U) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ico(name) {
    var P = {
      users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
      camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
      dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
      settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
      arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>'
    };
    return '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }

  function isAdmin(cb) {
    U.ready(function () {
      var c = U.sb();
      if (!c) return;
      c.auth.getSession().then(function (r) {
        var s = r.data && r.data.session;
        if (!s) return;
        c.from('profiles').select('role').eq('id', s.user.id).maybeSingle().then(function (res) {
          cb(!!(res.data && res.data.role === 'admin'));
        });
      });
    });
  }

  /* show "لوحة المالك" in the app sidebar for admins only */
  if (location.pathname.indexOf('/app') === 0) {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      var link = document.getElementById('sd-owner-link');
      if (link) {
        clearInterval(t);
        isAdmin(function (admin) { if (admin) link.style.display = ''; });
      } else if (tries > 80) clearInterval(t);
    }, 400);
    return;
  }

  /* owner panel: own sidebar */
  if (location.pathname !== '/admin' && location.pathname !== '/admin/') return;

  function scrollToEl(el) {
    if (!el) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function findCard(text) {
    var cards = Array.prototype.slice.call(document.querySelectorAll('.adm-card, section'));
    for (var i = 0; i < cards.length; i++) {
      if ((cards[i].textContent || '').indexOf(text) > -1) return cards[i];
    }
    return null;
  }

  function buildSide() {
    if (document.getElementById('adm-side')) return;
    var side = document.createElement('aside');
    side.id = 'adm-side';
    side.style.cssText = 'position:fixed;inset-inline-start:0;top:0;bottom:0;width:210px;background:#fff;' +
      'border-inline-end:1px solid #E3DDD2;padding:20px 14px;z-index:80;display:flex;flex-direction:column;gap:4px;' +
      'font-family:IBM Plex Sans Arabic,system-ui,sans-serif';
    side.innerHTML =
      '<div style="font-weight:800;font-size:.95rem;margin-bottom:14px;padding-inline-start:8px">لوحة المالك</div>' +
      '<button data-nav="top" class="adm-side__i">' + ico('dashboard') + 'لوحة التحكم</button>' +
      '<button data-nav="accounts" class="adm-side__i">' + ico('users') + 'الحسابات</button>' +
      '<button data-nav="sessions" class="adm-side__i">' + ico('camera') + 'الجلسات</button>' +
      '<button data-nav="settings" class="adm-side__i">' + ico('settings') + 'الإعدادات</button>' +
      '<div style="flex:1"></div>' +
      '<a href="/app" class="adm-side__i">' + ico('arrowLeft') + 'التطبيق</a>' +
      '<a href="/" class="adm-side__i">' + ico('arrowLeft') + 'العودة للموقع</a>';
    document.body.appendChild(side);
    document.body.style.paddingInlineStart = '210px';

    var st = document.createElement('style');
    st.textContent = '#adm-side .adm-side__i{display:flex;align-items:center;gap:9px;width:100%;text-align:start;padding:9px 10px;border:0;' +
      'background:none;border-radius:8px;font:inherit;font-size:.88rem;color:#35312A;cursor:pointer;text-decoration:none}' +
      '#adm-side .adm-side__i:hover{background:#F7F4EF}' +
      '@media(max-width:760px){#adm-side{position:static;width:auto;flex-direction:row;flex-wrap:wrap;gap:6px;' +
      'border:0;border-bottom:1px solid #E3DDD2}body{padding-inline-start:0 !important}}';
    document.head.appendChild(st);

    side.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-nav]');
      if (!b) return;
      var k = b.getAttribute('data-nav');
      if (k === 'top') scrollToEl(null);
      if (k === 'accounts') scrollToEl(document.getElementById('adm-users'));
      if (k === 'sessions') scrollToEl(findCard('أحدث الجلسات'));
      if (k === 'settings') scrollToEl(findCard('حفظ الإعدادات'));
    });
  }

  var n = 0;
  var timer = setInterval(function () {
    n++;
    if (document.querySelector('.adm-main')) { buildSide(); clearInterval(timer); }
    else if (n > 80) clearInterval(timer);
  }, 400);
})();
