/* build: moved to Sadara-AI org, 2026-12-16 */
/* Sadara Studio — cloud layer: Supabase client, demo logging, admin dashboard.
   Loaded on every page. Renders /admin as a real dashboard behind auth. */
(function () {
  var SB_URL = 'https://fraobbflchzcpeidxutx.supabase.co';
  var SB_KEY = 'sb_publishable_GwsghaolH92QDjlOKotncQ_oQsVheDT';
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
    document.addEventListener('click', function (ev) {
      var p = path();
      var signup = p === '/signup';
      var login = p === '/login';
      if (!signup && !login) return;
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

    // app home: stat cards and the recent-shoots table carry data-sync hooks
    [['products', n.products], ['sessions', n.sessionCount], ['images', n.images], ['credits', n.credits]].forEach(function (kv) {
      [].slice.call(document.querySelectorAll('[data-sync="' + kv[0] + '"]')).forEach(function (el) { setLeaf(el, kv[1]); });
    });
    var shootBody = document.querySelector('tbody[data-sync="shoots"]');
    if (shootBody && !shootBody.getAttribute('data-sb-synced')) {
      shootBody.setAttribute('data-sb-synced', '1');
      var STATUS = { completed: ['مكتملة', 'tag--pine'], done: ['مكتملة', 'tag--pine'], sample: ['عيّنة', ''], processing: ['قيد المعالجة', 'tag--clay'], pending: ['قيد المعالجة', 'tag--clay'], failed: ['فشلت', 'tag--clay'] };
      shootBody.innerHTML = n.sessions.length ? n.sessions.map(function (s) {
        var d = new Date(s.created_at);
        var date = isNaN(d) ? '' : d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
        var who = s.gender === 'f' ? 'أنثى' : s.gender === 'm' ? 'ذكر' : '—';
        var st = STATUS[s.status] || [s.status || '—', ''];
        return '<tr>' +
          '<td><div class="dshoot"><span class="dshoot__thumb">' + ico('camera') + '</span>' +
            '<span class="dshoot__txt"><b>جلسة ' + esc(s.source || 'demo') + '</b><small>' + date + ' · 1 صورة</small></span></div></td>' +
          '<td class="hide-sm muted small">' + who + '</td>' +
          '<td><span class="tag dot-status ' + st[1] + '">' + esc(st[0]) + '</span></td>' +
          '<td class="hide-sm" style="text-align:end"><a href="/app/gallery" class="btn btn--ghost btn--sm">عرض التفاصيل</a></td>' +
        '</tr>';
      }).join('') : '<tr class="table__empty-row"><td colspan="4"><div class="table__empty">' + ico('camera', 'sd-empty-ico') +
        '<b>لا جلسات بعد</b><span>ابدأ أول جلسة لترى صور منتجك على عارض.</span></div></td></tr>';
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

  /* ---------- shared helpers (also used by the demo + app sync above) ---------- */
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
  /* /admin is its own module: shell, users, sessions, settings. */
  function loadAdmin() {
    var s = document.createElement('script');
    s.src = '/admin.js?v=2';
    s.defer = true;
    document.head.appendChild(s);
  }

  /* ---------- in-app navigation ----------
     The site is a single-page app: links change the URL without reloading, so
     anything that depends on the page has to follow 'sd:route', not just the first load. */
  function isAdminPath(p) { return p === '/admin'; }

  function watchRoutes() {
    if (window.__sdRoutes) return;
    window.__sdRoutes = true;
    var last = path();
    function fire() {
      var p = path();
      if (p === last) return;
      var prev = last;
      last = p;
      try { window.dispatchEvent(new CustomEvent('sd:route', { detail: { path: p, prev: prev } })); } catch (e) {}
    }
    ['pushState', 'replaceState'].forEach(function (k) {
      var orig = history[k];
      history[k] = function () {
        var r = orig.apply(this, arguments);
        setTimeout(fire, 0);
        return r;
      };
    });
    window.addEventListener('popstate', function () { setTimeout(fire, 0); });
  }

  var syncing = false;

  function onRoute(p) {
    if (p.indexOf('/app') === 0) {
      if (!syncing) { syncing = true; startAppSync(); }
      ready(function () { sb(); }); // keep the session warm on app routes
    }
  }

  function start() {
    var p = path();
    if (isAdminPath(p)) { loadAdmin(); return; }
    hookDemo();
    hookAuthForms();
    hookSignOut();
    watchRoutes();
    window.addEventListener('sd:route', function (e) {
      var d = e.detail || {};
      // The owner dashboard is its own page, not a React route: load it (or leave it) for real.
      if (isAdminPath(d.path) || isAdminPath(d.prev)) { location.reload(); return; }
      onRoute(d.path);
    });
    onRoute(p);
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
  var admin = null;
  var t = null;
  function show() {
    var link = document.getElementById('sd-owner-link');
    if (link && admin) link.style.display = '';
    return !!link;
  }
  function run() {
    clearInterval(t);
    if (location.pathname.indexOf('/app') !== 0) return;
    if (admin === null) isAdmin(function (v) { admin = v; show(); });
    var tries = 0;
    t = setInterval(function () {
      tries++;
      if (show() || tries > 80) clearInterval(t);
    }, 200);
  }
  run();
  window.addEventListener('sd:route', run);

})();
