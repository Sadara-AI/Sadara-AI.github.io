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

  /* English lives under /en (src/i18n.tsx). path() drops the prefix so route checks work in both languages;
     L() picks the text and lp() keeps the visitor's language on redirects. */
  function isEn() { return /^\/en(\/|$)/.test(location.pathname); }
  function L(ar, en) { return isEn() ? en : ar; }
  function lp(p) { return isEn() ? (p === '/' ? '/en' : '/en' + p) : p; }

  function path() {
    var p = location.pathname.replace(/\/+$/, '').replace(/^\/en(?=\/|$)/, '');
    return p === '' ? '/' : p;
  }

  /* ---------- demo logging ---------- */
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
          // the landing try box shows a studio sample; it never starts a real (charged) generation
          try { localStorage.setItem('sadara.demo', r.data); } catch (e) {}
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
      if (txt.indexOf('اعرض النتيجة') === -1 && txt.indexOf('Show me the result') === -1) return;
      var host = btn.closest('.card') || document;
      var pressed = host.querySelector('[aria-pressed="true"]');
      // the chip carries m/f; the log keeps the Arabic words it always stored, whatever the page language
      var code = pressed ? pressed.getAttribute('data-gender') : null;
      var g = code === 'm' ? 'ذكر' : code === 'f' ? 'أنثى' : (pressed ? (pressed.textContent || '').trim() : null);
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
    if (/banned|Database error querying schema/i.test(m)) return L('هذا الحساب موقوف، تواصل مع الدعم.', 'This account is suspended. Please contact support.');
    if (/captcha/i.test(m)) return L('تعذّر التحقق الأمني من المتصفح. حدّث الصفحة ثم حاول مرة أخرى.', 'The browser security check failed. Refresh the page, then try again.');
    // never say which part was wrong: that would tell a stranger which emails have accounts
    if (/Invalid login credentials/i.test(m)) return L('البريد الإلكتروني أو كلمة المرور غير صحيحة. إن أنشأت حسابك عبر Google فاستخدم «المتابعة عبر Google».', 'The email or password is incorrect. If you created your account with Google, use "Continue with Google".');
    if (/Email not confirmed/i.test(m)) return L('لم يتم تأكيد بريدك بعد. افتح رسالة التأكيد ثم سجّل الدخول.', 'Your email is not confirmed yet. Open the confirmation email, then sign in.');
    if (/User already registered/i.test(m)) return L('هذا البريد مسجّل بالفعل. سجّل الدخول بدلاً من ذلك.', 'This email is already registered. Sign in instead.');
    if (/Password should be at least/i.test(m)) return L('كلمة المرور قصيرة. استخدم 6 أحرف على الأقل.', 'The password is too short. Use at least 6 characters.');
    if (/rate limit|too many/i.test(m)) return L('محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة.', 'Too many attempts. Wait a moment, then try again.');
    return L('تعذر إكمال الطلب. أعد المحاولة.', 'The request could not be completed. Please try again.');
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

  /* ---------- Cloudflare Turnstile (bot check on every password sign-in and sign-up) ----------
     The site key is public. The secret lives only in Supabase (Authentication > Attack Protection), which
     verifies each token, so nothing here can be bypassed by editing this file. Tokens are single-use:
     captchaReset() after every request that sent one. If the script is blocked, requests go without a token
     and Supabase decides (it refuses them once CAPTCHA is switched on). */
  var TS_KEY = '0x4AAAAAAGzWM_SlGStEqePQ'; // Cloudflare widget "Sadara Studio auth" (studio.sadara-ai.com, localhost)
  var TS_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  var ts = { id: null, host: null, token: null, loading: null };
  function tsLoad() {
    if (window.turnstile) return Promise.resolve();
    if (!ts.loading) {
      ts.loading = new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = TS_SRC; s.async = true;
        s.onload = function () { res(); };
        s.onerror = function () { ts.loading = null; rej(new Error('turnstile')); };
        document.head.appendChild(s);
      });
    }
    return ts.loading;
  }
  function tsHost() {
    // a form can offer a spot ([data-captcha]); otherwise a small box at the bottom of the screen,
    // which stays empty unless Cloudflare asks for a click
    var el = document.querySelector('[data-captcha]');
    if (el) return el;
    el = document.getElementById('sd-captcha');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sd-captcha';
      el.style.cssText = 'position:fixed;inset-inline:0;bottom:16px;z-index:9998;display:flex;justify-content:center;pointer-events:none';
      document.body.appendChild(el);
    }
    return el;
  }
  function captchaPrepare() {
    return tsLoad().then(function () {
      var h = tsHost();
      if (ts.id && ts.host === h && document.body.contains(h)) return;
      if (ts.id) { try { window.turnstile.remove(ts.id); } catch (e) {} }
      ts.token = null; ts.host = h;
      var box = document.createElement('div');
      box.style.pointerEvents = 'auto';
      h.appendChild(box);
      ts.id = window.turnstile.render(box, {
        sitekey: TS_KEY,
        appearance: 'interaction-only',
        language: isEn() ? 'en' : 'ar',
        callback: function (t) { ts.token = t; },
        'expired-callback': function () { ts.token = null; },
        'error-callback': function () { ts.token = null; }
      });
    });
  }
  /** Resolves with a fresh token, waiting up to 10s while Cloudflare issues one; undefined if it never does. */
  function captchaToken() {
    return captchaPrepare().then(function () {
      return new Promise(function (resolve) {
        var started = Date.now();
        (function poll() {
          var t = ts.token;
          if (!t && ts.id && window.turnstile) { try { t = window.turnstile.getResponse(ts.id) || null; } catch (e) {} }
          if (t || Date.now() - started > 10000) return resolve(t || undefined);
          setTimeout(poll, 250);
        })();
      });
    }, function () { return undefined; });
  }
  function captchaReset() {
    ts.token = null;
    if (ts.id && window.turnstile) { try { window.turnstile.reset(ts.id); } catch (e) {} }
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
      var hit = signup ? (t.indexOf('ابدأ') > -1 || t.indexOf('Start') > -1) : (t.indexOf('دخول') > -1 || t.indexOf('تسجيل') > -1 || t.indexOf('Sign in') > -1);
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
      btn.textContent = L('جارٍ...', 'Working...');

      ready(function () {
        var c = sb();
        if (!c) { btn.disabled = false; btn.textContent = label; toast(L('تعذر الاتصال بالخدمة. أعد المحاولة.', 'Could not reach the service. Please try again.')); return; }
        var nameEl = field(form, 'input[type=text]') || field(form, 'input:not([type])') || field(form, 'input[type=text i]');
        var fullName = nameEl ? (nameEl.value || '').trim() : '';
        if (signup && nameEl && !fullName) {
          btn.disabled = false; btn.textContent = label;
          toast(L('اكتب اسمك أو اسم متجرك أولاً.', 'Enter your name or your store name first.'));
          return;
        }
        var op = captchaToken().then(function (tok) {
          return signup
            ? c.auth.signUp({ email: email, password: pass, options: { data: { full_name: fullName }, captchaToken: tok } })
            : c.auth.signInWithPassword({ email: email, password: pass, options: { captchaToken: tok } });
        });
        op.then(function (r) {
          captchaReset();
          btn.disabled = false;
          btn.textContent = label;
          if (r.error) { formError(form, btn, authMessage(r.error.message)); return; }
          // with email confirmation on, a sign-up for an existing email "succeeds" with no identities and sends nothing
          if (signup && r.data && r.data.user && Array.isArray(r.data.user.identities) && r.data.user.identities.length === 0) {
            formError(form, btn, L('هذا البريد مسجّل لدينا بالفعل. سجّل الدخول بدلاً من إنشاء حساب جديد، وإن أنشأته عبر Google فاستخدم «المتابعة عبر Google».', 'This email already has an account. Sign in instead, and if you created it with Google, use "Continue with Google".'));
            return;
          }
          clearFormError();
          if (r.data && r.data.session) {
            try { localStorage.setItem(GATE_KEY, JSON.stringify({ via: 'auth', at: Date.now() })); } catch (e) {}
            var demoId = null;
            try { demoId = localStorage.getItem('sadara.demo'); } catch (e) {}
            var go = function () { location.href = lp('/app'); };
            if (demoId) {
              c.rpc('claim_demo', { p_session: demoId }).then(function () {
                try { localStorage.removeItem('sadara.demo'); } catch (e) {}
                go();
              }).catch(go);
            } else { go(); }
          } else {
            toast(L('تم إنشاء الحساب. افتح رسالة التأكيد في بريدك ثم سجّل الدخول.', 'Account created. Open the confirmation email, then sign in.'), true);
          }
        }).catch(function () {
          captchaReset();
          btn.disabled = false;
          btn.textContent = label;
          formError(form, btn, L('تعذر إكمال الطلب. أعد المحاولة.', 'The request could not be completed. Please try again.'));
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
      if (ctx.indexOf('الرصيد المتبقي') > -1 || ctx.indexOf('الرصيد المتاح') > -1 || ctx.indexOf('Credits left') > -1 || ctx.indexOf('Available credits') > -1) {
        setLeaf(el, n.credits);
      }
    });

    leaves.forEach(function (el) {
      if (el.children.length) return;
      var t = (el.textContent || '').trim();
      if (/^[0-9]+\s+منتجاً\s+·\s+[0-9]+\s+عارضين$/.test(t)) {
        el.textContent = n.products + ' منتجاً · 4 عارضين';
      } else if (/^[0-9]+\s+products?\s+·\s+[0-9]+\s+models$/.test(t)) {
        el.textContent = n.products + (n.products === 1 ? ' product' : ' products') + ' · 4 models';
      }
    });

    // images-this-month stat
    [].slice.call(document.querySelectorAll('*')).forEach(function (el) {
      if (el.children.length) return;
      var t = (el.textContent || '').trim();
      if (t.indexOf('صور هذا الشهر') === -1 && t.indexOf('Images this month') === -1) return;
      var box = el.parentElement;
      if (!box) return;
      var leaves = [].slice.call(box.querySelectorAll('*')).filter(function (x) {
        return !x.children.length && /^[0-9][0-9,]*$/.test((x.textContent || '').trim());
      });
      if (leaves.length) setLeaf(leaves[0], n.images);
    });

    // app home: stat cards and the recent-shoots table carry data-sync hooks
    [['products', n.products], ['sessions', n.sessionCount], ['images', n.images], ['credits', n.credits]].forEach(function (kv) {
      [].slice.call(document.querySelectorAll('[data-sync="' + kv[0] + '"]')).forEach(function (el) { setLeaf(el, kv[1]); });
    });
    var shootBody = document.querySelector('tbody[data-sync="shoots"]');
    if (shootBody && !shootBody.getAttribute('data-sb-synced')) {
      shootBody.setAttribute('data-sb-synced', '1');
      var STATUS = { completed: [L('مكتملة', 'Completed'), 'tag--pine'], done: [L('مكتملة', 'Completed'), 'tag--pine'], sample: [L('عيّنة', 'Sample'), ''], processing: [L('قيد المعالجة', 'Processing'), 'tag--clay'], pending: [L('قيد المعالجة', 'Processing'), 'tag--clay'], failed: [L('فشلت', 'Failed'), 'tag--clay'] };
      shootBody.innerHTML = n.sessions.length ? n.sessions.map(function (s) {
        var d = new Date(s.created_at);
        var date = isNaN(d) ? '' : d.toLocaleDateString(isEn() ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'short' });
        var who = s.gender === 'f' ? L('أنثى', 'Female') : s.gender === 'm' ? L('ذكر', 'Male') : '—';
        var st = STATUS[s.status] || [s.status || '—', ''];
        return '<tr>' +
          '<td><div class="dshoot"><span class="dshoot__thumb">' + ico('camera') + '</span>' +
            '<span class="dshoot__txt"><b>' + L('جلسة ', 'Session ') + esc(s.source || 'demo') + '</b><small>' + date + L(' · 1 صورة', ' · 1 image') + '</small></span></div></td>' +
          '<td class="hide-sm muted small">' + who + '</td>' +
          '<td><span class="tag dot-status ' + st[1] + '">' + esc(st[0]) + '</span></td>' +
          '<td class="hide-sm" style="text-align:end"><a href="' + lp('/app/gallery') + '" class="btn btn--ghost btn--sm">' + L('عرض التفاصيل', 'View details') + '</a></td>' +
        '</tr>';
      }).join('') : '<tr class="table__empty-row"><td colspan="4"><div class="table__empty">' + ico('camera', 'sd-empty-ico') +
        '<b>' + L('لا جلسات بعد', 'No sessions yet') + '</b><span>' + L('ابدأ أول جلسة لترى صور منتجك على عارض.', 'Start your first session to see your product on a model.') + '</span></div></td></tr>';
    }

    // sessions table
    var rows = [].slice.call(document.querySelectorAll('tr'));
    var sessionRows = rows.filter(function (tr) {
      var t = tr.textContent || '';
      return t.indexOf('مكتملة') > -1 || t.indexOf('قيد المعالجة') > -1 || t.indexOf('فاشلة') > -1 ||
        t.indexOf('Completed') > -1 || t.indexOf('Processing') > -1 || t.indexOf('Failed') > -1;
    });
    if (sessionRows.length) {
      var tbody = sessionRows[0].parentElement;
      var cols = sessionRows[0].children.length;
      if (tbody && !tbody.getAttribute('data-sb-synced')) {
        tbody.setAttribute('data-sb-synced', '1');
        if (!n.sessions.length) {
          tbody.innerHTML = '<tr><td colspan="' + cols + '" style="padding:16px;color:#6B6357;font-size:.85rem">' +
            L('لا جلسات حقيقية بعد. أول تجربة من الصفحة الرئيسية أو أول استيراد يظهر هنا.', 'No real sessions yet. Your first try from the home page or your first import shows up here.') + '</td></tr>';
        } else {
          tbody.innerHTML = n.sessions.map(function (s) {
            var d = new Date(s.created_at);
            var date = isNaN(d) ? '' : d.toLocaleDateString(isEn() ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'short' });
            var who = s.gender === 'f' ? L('أنثى', 'Female') : s.gender === 'm' ? L('ذكر', 'Male') : '—';
            return '<tr>' +
              '<td>' + L('جلسة ', 'Session ') + esc(s.source || 'demo') + '</td>' +
              '<td>' + who + '</td>' +
              '<td class="mono">1</td>' +
              '<td>' + date + '</td>' +
              '<td><span class="pill">' + esc(s.status) + '</span></td>' +
              '</tr>';
          }).join('');
        }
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
    s.src = '/admin.js?v=11';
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

  /* ---------- links from auth emails (sign-in link, confirm sign-up, recovery, invite) ----------
     Supabase sends the visitor back with #access_token=... (or #error=...), ?code=... or ?token_hash=...&type=...
     Nothing else loads the library on the public pages, so without this the token was never read: the visitor
     stayed signed out and the token stayed in the address bar. */
  function authLinkInUrl() {
    var h = location.hash || '', q = location.search || '';
    if (/[#&]sd_google=/.test(h)) return 'google';
    if (/[#&](access_token|error|error_code|error_description)=/.test(h)) return 'hash';
    if (/[?&]error_description=/.test(q)) return 'qerr';
    if (/[?&]token_hash=/.test(q)) return 'otp';
    if (/[?&]code=/.test(q)) return 'code';
    return '';
  }
  function cleanUrl(to) {
    // the token must never linger in the address bar, history or a shared link
    try { history.replaceState(null, '', to || location.pathname); } catch (e) {}
  }
  function goSpa(to) {
    cleanUrl(to);
    // React Router follows popstate, so this changes page without a reload (and keeps the toast on screen)
    try { window.dispatchEvent(new PopStateEvent('popstate')); } catch (e) {}
  }
  function handleAuthLink() {
    var kind = authLinkInUrl();
    if (!kind) return false;
    var h = new URLSearchParams((location.hash || '').replace(/^#/, ''));
    var q = new URLSearchParams(location.search || '');
    var type = h.get('type') || q.get('type') || '';
    var code = h.get('error_code') || q.get('error_code') || '';
    var failed = function () {
      goSpa(lp('/login'));
      toast(/otp_expired|expired/i.test(code)
        ? L('رابط الدخول منتهي الصلاحية أو استُخدم من قبل. سجّل الدخول بكلمة المرور، أو اطلب رابطاً جديداً.',
          'This sign-in link has expired or was already used. Sign in with your password, or ask for a new link.')
        : L('لم يكتمل تسجيل الدخول. حاول مرة أخرى.', 'Sign-in was not completed. Please try again.'), false);
    };
    if (kind === 'qerr' || (kind === 'hash' && (h.get('error') || h.get('error_code')))) { failed(); return true; }
    var idToken = '', nonce = '';
    if (kind === 'google') {
      // Google's ID token from /auth/google/callback (functions/): take it out of the address bar at once
      idToken = h.get('sd_google') || '';
      try { nonce = sessionStorage.getItem('sadara.gnonce') || ''; sessionStorage.removeItem('sadara.gnonce'); } catch (e) {}
      cleanUrl(location.pathname);
      if (!idToken || !nonce) { failed(); return true; }
    }
    ready(function () {
      var c = sb();
      if (!c) { failed(); return; }
      var done = function (session) {
        if (!session) { failed(); return; }
        try { localStorage.setItem(GATE_KEY, JSON.stringify({ via: 'link', at: Date.now() })); } catch (e) {}
        // a recovery link signs the visitor in so they can set a new password; there is no separate reset page
        var to = type === 'recovery' ? lp('/app/settings') + '#password' : lp('/app');
        // the password form may skip "current password" only for this tab's recovery sign-in
        if (type === 'recovery') { try { sessionStorage.setItem('sadara.recovery', String(Date.now())); } catch (e) {} }
        cleanUrl(location.pathname);
        location.replace(to);
      };
      if (kind === 'google') {
        // Supabase checks the token's audience, its signature and that it carries sha256(nonce)
        captchaToken().then(function (tok) {
          return c.auth.signInWithIdToken({ provider: 'google', token: idToken, nonce: nonce, options: { captchaToken: tok } });
        }).then(function (r) {
          captchaReset();
          done(r && !r.error && r.data ? r.data.session : null);
        }, function () { captchaReset(); failed(); });
        return;
      }
      if (kind === 'otp') {
        c.auth.verifyOtp({ token_hash: q.get('token_hash'), type: type || 'magiclink' })
          .then(function (r) { done(r && r.data ? r.data.session : null); }, failed);
        return;
      }
      // #access_token and ?code are read by the client itself when it is created (detectSessionInUrl);
      // getSession waits for that to finish
      c.auth.getSession().then(function (r) { done(r && r.data ? r.data.session : null); }, failed);
    });
    return true;
  }

  function start() {
    handleAuthLink();
    var warm = function (p) { if (p === '/login' || p === '/signup') setTimeout(function () { captchaPrepare().catch(function () {}); }, 300); };
    warm(path());
    window.addEventListener('sd:route', function (e) { warm((e.detail || {}).path); });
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

  window.SadaraCloud = { sb: sb, logDemo: logDemo, ready: ready, captcha: captchaToken, captchaReset: captchaReset, captchaPrepare: captchaPrepare };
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
  var EN = /^\/en(\/|$)/.test(location.pathname);
  if (/^(\/en)?\/app(\/|$)/.test(location.pathname)) {
    U.ready(function () {
      var c = U.sb();
      if (!c) return;
      c.auth.getSession().then(function (r) {
        var s = r.data && r.data.session;
        if (!s) return;
        c.from('profiles').select('status').eq('id', s.user.id).maybeSingle().then(function (res) {
          var p = res.data || {};
          if (p.status === 'suspended') {
            c.auth.signOut().then(function () { location.href = EN ? '/en/login' : '/login'; });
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
    if (!/^(\/en)?\/app(\/|$)/.test(location.pathname)) return;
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
