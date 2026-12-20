/* Sadara Studio — owner dashboard (/admin).
   One module: shell (sidebar + top bar, same layout as the Studio app),
   login, overview, users (staged edits + audit), sessions and settings.
   Loaded by cloud.js on /admin only; talks to Supabase through window.SadaraCloud.
   Every number here comes from the admin_* RPCs; access is enforced server-side. */
(function () {
  var U = window.SadaraCloud;
  if (!U) return;

  var VIEWS = [
    { id: 'overview', label: 'نظرة عامة', icon: 'dashboard' },
    { id: 'users', label: 'المستخدمون', icon: 'users' },
    { id: 'sessions', label: 'الجلسات', icon: 'camera' },
    { id: 'plans', label: 'الخطط', icon: 'receipt' },
    { id: 'accounts', label: 'الحسابات', icon: 'coins' },
    { id: 'settings', label: 'الإعدادات', icon: 'settings' }
  ];

  var HDRK = 'sd.admin.hdr';
  function readHdr() { try { return JSON.parse(localStorage.getItem(HDRK) || '{}') || {}; } catch (e) { return {}; } }
  function writeHdr(patch) {
    try { localStorage.setItem(HDRK, JSON.stringify(Object.assign(readHdr(), patch))); } catch (e) { /* storage blocked */ }
  }

  var S = {
    session: null,
    // sessions page filters (kept while moving between pages)
    sf: { q: '', qRaw: '', cast: '', status: '', source: '', model: '', period: '' },
    email: (readHdr().email || ''),
    stats: null,
    latency: 0,
    view: 'overview',
    q: '',
    users: null,
    usersError: '',
    audit: [],
    pending: {},
    saving: false,
    drawer: false,
    or: null // OpenRouter balance from the admin-openrouter function; null while loading
  };
  var host = null;

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return Number(n || 0).toLocaleString('en-US'); }
  function when(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    try {
      return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + ' · ' +
        d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return d.toISOString().slice(0, 16).replace('T', ' '); }
  }
  function initials(email) {
    var s = String(email || '?').split('@')[0].replace(/[^a-zA-Z0-9؀-ۿ]/g, '');
    return (s.slice(0, 2) || '?').toUpperCase();
  }

  var P = {
    dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
    arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    logout: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    menu: '<path d="M4 12h16"/><path d="M4 6h16"/><path d="M4 18h16"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20"/>',
    monitorPhone: '<path d="M18 8V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h8"/><path d="M10 19v-3.96 3.15"/><path d="M7 19h5"/><rect width="6" height="10" x="16" y="12" rx="2"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    appWindow: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M10 4v4"/><path d="M2 8h20"/><path d="M6 4v4"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    activity: '<path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"/>',
    key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
    history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'
  };
  function ico(name, cls) {
    return '<svg class="' + (cls || 'a-ico') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  }

  function badge(text, tone) {
    return '<span class="a-badge' + (tone ? ' a-badge--' + tone : '') + '">' + esc(text) + '</span>';
  }
  var STATUS_TONE = { completed: 'ok', done: 'ok', ready: 'ok', paid: 'ok', active: 'ok', sample: '', pending: 'warn', processing: 'warn', failed: 'err', error: 'err', suspended: 'err' };
  var STATUS_LABEL = { completed: 'مكتملة', done: 'مكتملة', ready: 'جاهزة', sample: 'عيّنة', pending: 'معلّق', processing: 'قيد المعالجة', failed: 'فشلت', error: 'خطأ', paid: 'مدفوع', refunded: 'مسترد', cancelled: 'ملغى' };
  function statusBadge(s) { return badge(STATUS_LABEL[s] || s || '—', STATUS_TONE[s]); }
  var PLAN_LABEL = { free: 'مجانية', pro: 'احترافية', business: 'أعمال' };

  function empty(icon, title, sub) {
    return '<div class="a-empty">' + ico(icon, 'a-empty__ico') + '<b>' + esc(title) + '</b>' +
      (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>';
  }

  // the logo: a model framed in a camera viewfinder (same drawing as Brand() in src/components.tsx)
  var MARK = '<svg viewBox="0 0 32 32"><path class="a-mark__frame" d="M8 12V9.2C8 8.5 8.5 8 9.2 8H12M20 8h2.8c.7 0 1.2.5 1.2 1.2V12M24 20v2.8c0 .7-.5 1.2-1.2 1.2H20M12 24H9.2C8.5 24 8 23.5 8 22.8V20"/><circle class="a-mark__fig" cx="16" cy="12.3" r="2.2"/><path class="a-mark__fig" d="M13.7 15.4h4.6l2.5 6.2h-9.6z"/></svg>';

  function toast(msg, tone) {
    var wrap = document.getElementById('a-toasts');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'a-toasts';
      wrap.className = 'a-toasts';
      wrap.setAttribute('role', 'status');
      wrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(wrap);
    }
    var t = document.createElement('div');
    t.className = 'a-toast a-toast--' + (tone || 'ok');
    t.innerHTML = ico(tone === 'err' ? 'alert' : 'check') + '<span>' + esc(msg) + '</span>';
    wrap.appendChild(t);
    setTimeout(function () { t.classList.add('is-out'); }, 3200);
    setTimeout(function () { t.remove(); }, 3600);
  }

  /* ---------- mount ---------- */
  function ensureCss() {
    if (document.getElementById('adm-css')) return;
    var l = document.createElement('link');
    l.id = 'adm-css';
    l.rel = 'stylesheet';
    l.href = '/admin.css?v=7';
    document.head.appendChild(l);
  }
  function mount() {
    var root = document.getElementById('root');
    if (root) root.style.display = 'none';
    host = document.getElementById('adm');
    if (!host) {
      host = document.createElement('div');
      host.id = 'adm';
      document.body.appendChild(host);
    }
    document.title = 'لوحة الإدارة — استوديو صدارة';
    var robots = document.head.querySelector('meta[name="robots"]');
    if (robots) robots.setAttribute('content', 'noindex, nofollow');
  }

  /* ---------- login ---------- */
  function renderLogin(msg) {
    S.session = null;
    host.innerHTML =
      '<div class="a-auth">' +
        '<section class="a-auth__card">' +
          '<div class="a-auth__brand"><span class="a-mark" aria-hidden="true">' + MARK + '</span><span><small>SADARA</small><b>لوحة المالك</b></span></div>' +
          '<h1 class="a-h1">دخول الإدارة</h1>' +
          '<p class="a-muted">هذه اللوحة تقرأ بيانات حقيقية من قاعدة المشروع. الدخول بحساب المالك فقط.</p>' +
          (msg ? '<p class="a-alert" role="alert">' + ico('alert') + '<span>' + esc(msg) + '</span></p>' : '') +
          '<form id="a-login" class="a-form" novalidate>' +
            '<label class="a-field"><span>البريد</span><input class="a-input" type="email" name="email" autocomplete="username" dir="ltr" required /></label>' +
            '<label class="a-field"><span>كلمة المرور</span><input class="a-input" type="password" name="password" autocomplete="current-password" dir="ltr" required /></label>' +
            '<div data-captcha class="a-captcha"></div>' +
            '<button class="a-btn a-btn--primary a-btn--lg" type="submit">' + ico('shield') + 'تسجيل الدخول</button>' +
          '</form>' +
          '<a class="a-auth__back" href="/">' + ico('arrowLeft', 'a-ico flip') + 'العودة للموقع</a>' +
        '</section>' +
      '</div>';

    var f = host.querySelector('#a-login');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = f.email.value.trim();
      if (!email || !f.password.value) { renderLogin('اكتب البريد وكلمة المرور.'); return; }
      var btn = f.querySelector('button');
      btn.disabled = true;
      btn.innerHTML = '<span class="a-spin"></span>جارٍ الدخول...';
      var c = U.sb();
      if (!c) { renderLogin('تعذر تحميل مكتبة الاتصال. أعد تحميل الصفحة.'); return; }
      var pass = f.password.value;
      // Cloudflare Turnstile token (cloud.js): Supabase checks it once CAPTCHA is switched on
      var tok = U.captcha ? U.captcha() : Promise.resolve(undefined);
      tok.then(function (t) {
        return c.auth.signInWithPassword({ email: email, password: pass, options: { captchaToken: t } });
      })
        .then(function (r) {
          if (U.captchaReset) U.captchaReset();
          if (r.error) { renderLogin(/captcha/i.test(r.error.message || '') ? 'تعذّر التحقق الأمني من المتصفح. حدّث الصفحة ثم حاول مرة أخرى.' : r.error.message); return; }
          boot();
        })
        .catch(function () { if (U.captchaReset) U.captchaReset(); renderLogin('تعذر الاتصال.'); });
    });
    var first = f.querySelector('input');
    if (first) first.focus();
    if (U.captchaPrepare) U.captchaPrepare().catch(function () {});
  }

  /* ---------- shell ---------- */
  function sidebar() {
    var nav = VIEWS.map(function (v) {
      var on = S.view === v.id;
      var extra = '';
      if (v.id === 'users' && S.stats) extra = '<em>' + num(S.stats.users) + '</em>';
      return '<a href="#' + v.id + '" class="a-nav' + (on ? ' is-active' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' +
        ico(v.icon) + '<span>' + v.label + '</span>' + extra + '</a>';
    }).join('');
    return '' +
      '<div class="a-side__brand">' +
        '<a href="#overview" class="a-brand"><span class="a-mark" aria-hidden="true">' + MARK + '</span><span><small>SADARA</small><b>لوحة المالك</b></span></a>' +
        '<button class="a-iconbtn a-side__close" data-act="drawer-close" aria-label="إغلاق القائمة">' + ico('x') + '</button>' +
      '</div>' +
      '<div class="a-side__scroll">' +
        '<div class="a-side__label">الإدارة</div>' +
        '<nav class="a-side__nav" aria-label="الإدارة">' + nav + '</nav>' +
        '<div class="a-side__label">روابط</div>' +
        '<nav class="a-side__nav" aria-label="روابط">' +
          '<a href="/app" class="a-nav">' + ico('monitorPhone') + '<span>التطبيق</span></a>' +
          '<a href="/" class="a-nav">' + ico('arrowLeft', 'a-ico flip') + '<span>العودة للموقع</span></a>' +
        '</nav>' +
      '</div>';
  }

  function userMenu() {
    var email = (S.session && S.session.user ? S.session.user.email : '') || S.email || '';
    var who = email
      ? '<span class="a-avatar">' + esc(initials(email)) + '</span>' +
        '<span class="a-user__txt"><b>المالك</b><small dir="ltr">' + esc(email) + '</small></span>'
      : '<span class="a-avatar"></span>' +
        '<span class="a-user__txt"><span class="a-hskel a-hskel--txt"></span><span class="a-hskel a-hskel--sub"></span></span>';
    return '' +
      '<div class="a-usermenu">' +
        '<button class="a-user" data-act="user-menu" aria-haspopup="menu" aria-expanded="false" aria-controls="a-usermenu-list">' +
          who +
          ico('chevronDown', 'a-ico a-user__chev') +
        '</button>' +
        '<div class="a-menu" id="a-usermenu-list" role="menu" hidden>' +
          '<div class="a-menu__head"><span class="a-avatar">' + esc(initials(email)) + '</span>' +
            '<span><b>حساب المالك</b><small dir="ltr">' + esc(email) + '</small></span></div>' +
          '<a role="menuitem" href="#settings" class="a-menu__item">' + ico('settings') + 'الإعدادات</a>' +
          '<a role="menuitem" href="/app" class="a-menu__item">' + ico('monitorPhone') + 'التطبيق</a>' +
          '<a role="menuitem" href="/" class="a-menu__item">' + ico('arrowLeft', 'a-ico flip') + 'العودة للموقع</a>' +
          '<div class="a-menu__sep" role="separator"></div>' +
          '<button role="menuitem" class="a-menu__item a-menu__item--danger" data-act="logout">' + ico('logout') + 'تسجيل الخروج</button>' +
        '</div>' +
      '</div>';
  }

  function setMenu(open) {
    var btn = host && host.querySelector('.a-user');
    var menu = host && host.querySelector('#a-usermenu-list');
    if (!btn || !menu) return;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menu.hidden = !open;
    if (open) { var first = menu.querySelector('.a-menu__item'); if (first) first.focus(); }
  }

  function topbar() {
    var v = VIEWS.filter(function (x) { return x.id === S.view; })[0] || VIEWS[0];
    var ok = S.stats != null;
    return '' +
      '<header class="a-top">' +
        '<div class="a-top__start">' +
          '<button class="a-iconbtn a-top__burger" data-act="drawer" aria-label="فتح القائمة" aria-expanded="' + S.drawer + '">' + ico('menu') + '</button>' +
          '<nav class="a-crumbs" aria-label="مسار الصفحة"><span>الإدارة</span>' + ico('chevronLeft', 'a-ico a-crumbs__sep') + '<b>' + v.label + '</b></nav>' +
        '</div>' +
        '<div class="a-top__end">' +
          '<span class="a-health' + (ok ? '' : ' is-bad') + '" title="زمن استجابة قاعدة البيانات">' +
            '<i></i>' + (ok ? 'متصلة · <span dir="ltr">' + num(S.latency) + 'ms</span>' : 'غير متصلة') + '</span>' +
          '<button class="a-iconbtn" data-act="refresh" aria-label="تحديث البيانات" title="تحديث">' + ico('refresh') + '</button>' +
          userMenu() +
        '</div>' +
      '</header>';
  }

  function renderShell() {
    host.innerHTML =
      '<div class="a-shell' + (S.drawer ? ' is-drawer' : '') + '">' +
        '<aside class="a-side" id="a-side">' + sidebar() + '</aside>' +
        '<button class="a-scrim" data-act="drawer-close" aria-label="إغلاق القائمة" tabindex="-1"></button>' +
        '<div class="a-body">' + topbar() + '<main class="a-main" id="a-main"><div class="a-rise">' + view() + '</div>' +
          '<footer class="a-foot">استوديو صدارة · لوحة الإدارة · آخر تحديث ' + when(new Date().toISOString()) + '</footer>' +
        '</main></div>' +
        '<div id="a-modal-slot"></div>' +
      '</div>';
    wire();
    paintModal();
  }

  function view() {
    if (S.view === 'users') return viewUsers();
    if (S.view === 'plans') return viewPlans();
    if (S.view === 'accounts') return viewAccounts();
    if (S.view === 'sessions') return viewSessions();
    if (S.view === 'settings') return viewSettings();
    return viewOverview();
  }

  function pageHead(title, sub, actions) {
    return '<div class="a-pagehead"><div><h1 class="a-h1">' + title + '</h1>' +
      (sub ? '<p class="a-muted" id="a-sub">' + sub + '</p>' : '') + '</div>' +
      (actions ? '<div class="a-pagehead__actions">' + actions + '</div>' : '') + '</div>';
  }

  /* ---------- overview ---------- */
  function stat(label, value, sub, icon) {
    return '<div class="a-stat">' +
      '<div class="a-stat__top"><span class="a-stat__label">' + label + '</span><span class="a-stat__ico">' + ico(icon) + '</span></div>' +
      '<div class="a-stat__value" dir="ltr">' + value + '</div>' +
      (sub ? '<div class="a-stat__sub">' + sub + '</div>' : '') +
    '</div>';
  }

  // the studio's fashion models: sessions store the id (model_key). Keep in step with `models` in src/data.ts
  var CAST = { m1: 'ليان', m2: 'مريم', m3: 'هيا', m4: 'دانة', m5: 'نور', m6: 'فيصل', m7: 'عمر', m8: 'جنى', m9: 'يوسف', m10: 'خالد', m11: 'سارة', m12: 'أمل' };
  function castName(key) { return key ? (CAST[key] || String(key)) : ''; }
  // a model id from OpenRouter, shown by its name from the settings list when it has one
  function modelName(id) {
    var m = GEN_MODELS.filter(function (x) { return x.id === id; })[0];
    return m ? m.label.replace(/\s*\(.*\)$/, '') : String(id || '').split('/').pop();
  }
  // which model(s) made a session's images: several when the model changed between images
  function modelCell(models) {
    if (!models) return '<span class="a-dim">—</span>';
    return '<span class="a-models">' + String(models).split(', ').map(function (id) {
      return '<span class="a-code" dir="ltr" title="' + esc(id) + '">' + esc(modelName(id)) + '</span>';
    }).join('') + '</span>';
  }
  // what a session cost on OpenRouter, and per image; sessions from before costs were recorded show a dash
  function costCell(s) {
    if (s.cost_usd == null || !Number(s.priced)) return '<span class="a-dim">—</span>';
    var per = Number(s.cost_usd) / Number(s.priced);
    return '<b dir="ltr">' + usd4(s.cost_usd) + '</b>' +
      (Number(s.priced) > 1 ? '<small class="a-cell-sub" dir="ltr">' + usd4(per) + ' / صورة</small>' : '');
  }

  function sessionsTable(list, limit) {
    var rows = (list || []).slice(0, limit || 999);
    if (!rows.length) return empty('camera', 'لا جلسات بعد', 'أول تجربة من الصفحة الرئيسية تظهر هنا.');
    return '<div class="a-tablewrap"><table class="a-table">' +
      '<thead><tr><th>المستخدم</th><th>العارض</th><th>المصدر</th><th>موديل التوليد</th><th>التاريخ</th><th>الحالة</th><th class="num">الصور</th><th class="num">الرصيد</th><th class="num">التكلفة</th></tr></thead><tbody>' +
      rows.map(function (s) {
        return '<tr>' +
          '<td><span class="a-cell-user"><span class="a-avatar a-avatar--sm">' + esc(initials(s.email || 'زائر')) + '</span><b dir="ltr">' + esc(s.email || 'زائر') + '</b></span></td>' +
          '<td>' + (s.model_key ? '<b>' + esc(castName(s.model_key)) + '</b><small class="a-cell-sub">' + (s.gender === 'f' ? 'أنثى' : s.gender === 'm' ? 'ذكر' : '') + '</small>'
            : s.gender === 'f' ? 'أنثى' : s.gender === 'm' ? 'ذكر' : '<span class="a-dim">بدون اختيار</span>') + '</td>' +
          '<td><span class="a-code">' + esc(s.source || 'demo') + '</span></td>' +
          '<td>' + modelCell(s.models) + '</td>' +
          '<td class="a-dim">' + when(s.created_at) + '</td>' +
          '<td>' + statusBadge(s.status) + '</td>' +
          '<td class="num">' + (s.images == null ? '<span class="a-dim">—</span>' : num(s.images)) + '</td>' +
          '<td class="num">' + num(s.credits_spent) + '</td>' +
          '<td class="num">' + costCell(s) + '</td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ---------- OpenRouter balance ---------- */
  var OR_LOW = 5; // dollars: below this the balance shows as a warning
  function usd(n) { return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  // an image costs cents, so per-image amounts keep up to 4 decimals
  function usd4(n) { return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 }); }

  /** The balance rows of the system card. Amounts are numbers from our own function, formatted here. */
  function orRows() {
    var v = S.or;
    var head = '<li><span>رصيد OpenRouter</span>';
    if (!v) return head + '<b class="a-dim">جارٍ القراءة...</b></li>';
    if (!v.ok) {
      return head + badge(v.reason === 'no_key' ? 'المفتاح غير مضبوط' : 'تعذرت القراءة', 'warn') + '</li>';
    }
    var acc = v.account || {};
    var key = v.key || {};
    // what can still be spent: the account balance, or the key's own limit when that is lower
    var left = acc.remaining != null ? acc.remaining : null;
    if (key.remaining != null && (left === null || key.remaining < left)) left = key.remaining;
    var rows = head + (left === null ? badge('غير متاح', 'warn') : badge(usd(left), left < OR_LOW ? 'warn' : 'ok')) + '</li>';
    if (acc.total != null) {
      rows += '<li><span>المستهلك من الرصيد</span><b dir="ltr">' + usd(acc.used) + ' / ' + usd(acc.total) + '</b></li>';
    }
    if (key.limit != null) {
      rows += '<li><span>حد المفتاح</span><b dir="ltr">' + usd(key.used) + ' / ' + usd(key.limit) + '</b></li>';
    }
    if (left !== null && left < OR_LOW) {
      rows += '<li class="a-kv__note"><small class="a-muted">الرصيد منخفض: اشحن حساب OpenRouter حتى لا يتوقف التوليد.</small></li>';
    }
    return rows;
  }

  function paintOr() {
    var el = document.getElementById('a-or');
    if (el) el.innerHTML = orRows();
  }

  function loadOr() {
    var c = U.sb();
    if (!c) return;
    S.or = null;
    paintOr();
    c.functions.invoke('admin-openrouter', { body: {} }).then(function (r) {
      S.or = r.error ? { ok: false, reason: 'error' } : (r.data || { ok: false, reason: 'error' });
    }).catch(function () {
      S.or = { ok: false, reason: 'error' };
    }).then(paintOr);
  }

  function listRows(items, render, emptyHtml) {
    if (!items || !items.length) return emptyHtml;
    return '<ul class="a-list">' + items.map(render).join('') + '</ul>';
  }

  function viewOverview() {
    var st = S.stats || {};
    var settings = st.settings || {};
    var users = st.recent_users || [];
    var orders = st.recent_orders || [];

    return pageHead('نظرة عامة', 'أرقام حقيقية من قاعدة المشروع، تتحدث كلما دخل مستخدم أو جرّب الصفحة.',
        '<a href="#settings" class="a-btn a-btn--secondary">' + ico('settings') + 'الإعدادات</a>') +
      '<section class="a-stats a-stats--5">' +
        stat('المستخدمون', num(st.users), '<b class="a-up">+' + num(st.users_7d) + '</b> هذا الأسبوع', 'users') +
        stat('جلسات التصوير', num(st.sessions), '<b class="a-up">+' + num(st.sessions_7d) + '</b> هذا الأسبوع', 'camera') +
        stat('الصور المولّدة', num(st.images), num(st.products) + ' منتج', 'image') +
        stat('الرصيد المستهلك', num(st.credits_spent), num(st.credits_outstanding) + ' رصيد قائم', 'coins') +
        // what the images cost on OpenRouter, recorded per image since 2026-12-19
        stat('تكلفة التوليد', usd(st.cost_usd),
          Number(st.cost_images)
            ? '<span dir="ltr">' + usd4(Number(st.cost_usd) / Number(st.cost_images)) + '</span> للصورة · <span dir="ltr">' + usd(st.cost_usd_7d) + '</span> هذا الأسبوع'
            : 'تُسجَّل من الصور الجديدة', 'receipt') +
      '</section>' +
      '<section class="a-grid">' +
        '<div class="a-card a-span2">' +
          '<div class="a-card__head"><h2 class="a-h2">' + ico('camera') + 'أحدث الجلسات</h2><a href="#sessions" class="a-link">عرض الكل' + ico('chevronLeft', 'a-ico') + '</a></div>' +
          '<div class="a-card__flush">' + sessionsTable(st.recent_sessions, 6) + '</div>' +
        '</div>' +
        '<div class="a-card">' +
          '<div class="a-card__head"><h2 class="a-h2">' + ico('activity') + 'حالة النظام</h2></div>' +
          '<ul class="a-kv">' +
            '<li><span>قاعدة البيانات</span>' + badge('متصلة · ' + num(S.latency) + 'ms', 'ok') + '</li>' +
            '<li><span>المصادقة</span>' + badge('تعمل', 'ok') + '</li>' +
            '<li><span>الموديل</span><b class="a-code" dir="ltr">' + esc(settings.generation_model || 'غير محدد') + '</b></li>' +
            '<li><span>رصيد الترحيب</span><b dir="ltr">' + esc(settings.trial_credits || '150') + '</b></li>' +
            '<li><span>تجربة اليوم</span><b dir="ltr">' + num(Number(st.trial_used_today || 0)) + ' / ' + esc(String(settings.trial_daily_cap == null || settings.trial_daily_cap === '' ? '30' : settings.trial_daily_cap)) + '</b></li>' +
          '</ul>' +
          '<ul class="a-kv" id="a-or" aria-live="polite">' + orRows() + '</ul>' +
        '</div>' +
        '<div class="a-card">' +
          '<div class="a-card__head"><h2 class="a-h2">' + ico('users') + 'أحدث الحسابات</h2><a href="#users" class="a-link">إدارة' + ico('chevronLeft', 'a-ico') + '</a></div>' +
          listRows(users, function (u) {
            return '<li><span class="a-avatar a-avatar--sm">' + esc(initials(u.email)) + '</span>' +
              '<span class="a-list__main"><b dir="ltr">' + esc(u.email) + '</b><small>' + esc(PLAN_LABEL[u.plan] || u.plan || '') + ' · ' + esc(u.role || '') + ' · ' + when(u.created_at) + '</small></span>' +
              '<span class="a-list__num" dir="ltr">' + num(u.credits) + '</span></li>';
          }, empty('users', 'لا حسابات بعد')) +
        '</div>' +
        '<div class="a-card">' +
          '<div class="a-card__head"><h2 class="a-h2">' + ico('receipt') + 'الطلبات</h2><span class="a-muted">' + num(st.orders) + ' طلب · <span dir="ltr">$' + num(st.revenue_paid) + '</span></span></div>' +
          listRows(orders, function (o) {
            return '<li><span class="a-list__ico">' + ico('receipt') + '</span>' +
              '<span class="a-list__main"><b>' + esc(PLAN_LABEL[o.plan] || o.plan || 'طلب') + '</b><small>' + when(o.created_at) + '</small></span>' +
              statusBadge(o.status) +
              '<span class="a-list__num" dir="ltr">$' + num(o.amount_usd) + '</span></li>';
          }, empty('receipt', 'لا طلبات', 'الدفع غير موصول بعد.')) +
        '</div>' +
      '</section>';
  }

  /* ---------- sessions ---------- */
  // the filters of the sessions page; the boxes above the table add up whatever the filters leave
  var SF_EMPTY = { q: '', qRaw: '', cast: '', status: '', source: '', model: '', period: '' };
  var PERIODS = [{ id: '', label: 'كل الفترات' }, { id: '1', label: 'اليوم' }, { id: '7', label: 'آخر 7 أيام' }, { id: '30', label: 'آخر 30 يوماً' }];
  // Arabic number agreement: 1 and 2 have their own words, 3 to 10 take the plural, 11 and up the singular
  function arCount(n, one, two, few, many) {
    n = Number(n || 0);
    if (n === 1) return one;
    if (n === 2) return two;
    return num(n) + ' ' + (n % 100 >= 3 && n % 100 <= 10 ? few : many);
  }
  function arSessions(n) { return arCount(n, 'جلسة واحدة', 'جلستان', 'جلسات', 'جلسة'); }
  function arImages(n) { return arCount(n, 'صورة واحدة', 'صورتان', 'صور', 'صورة'); }
  function sessionModels(s) { return s.models ? String(s.models).split(', ') : []; }
  function filteredSessions() {
    var f = S.sf;
    var since = f.period ? Date.now() - Number(f.period) * 86400000 : 0;
    return ((S.stats || {}).recent_sessions || []).filter(function (s) {
      if (f.q && String(s.email || 'زائر').toLowerCase().indexOf(f.q) < 0) return false;
      if (f.cast && (s.model_key || '') !== f.cast) return false;
      if (f.status && (STATUS_LABEL[s.status] || s.status) !== f.status) return false;
      if (f.source && (s.source || 'demo') !== f.source) return false;
      if (f.model === '-' && sessionModels(s).length) return false;
      if (f.model && f.model !== '-' && sessionModels(s).indexOf(f.model) < 0) return false;
      if (since && new Date(s.created_at).getTime() < since) return false;
      return true;
    });
  }
  // one select per filter; its options come from the sessions themselves, so nothing offered is ever empty
  function sfSelect(key, label, all, opts) {
    return '<select class="a-select" data-sf="' + key + '" aria-label="' + label + '">' +
      '<option value="">' + all + '</option>' +
      opts.map(function (o) {
        return '<option value="' + esc(o.id) + '"' + (S.sf[key] === o.id ? ' selected' : '') + '>' + esc(o.label) + '</option>';
      }).join('') + '</select>';
  }
  function uniq(list) { return list.filter(function (x, i) { return x && list.indexOf(x) === i; }); }
  function sessionsToolbar() {
    var all = (S.stats || {}).recent_sessions || [];
    var statuses = uniq(all.map(function (s) { return STATUS_LABEL[s.status] || s.status; }));
    var sources = uniq(all.map(function (s) { return s.source || 'demo'; }));
    // every model in the settings list, even before it has made an image, then any other model the costs name
    var models = uniq(GEN_MODELS.map(function (m) { return m.id; }).concat([].concat.apply([], all.map(sessionModels))));
    // the fashion models in the order of the casting list, then any key the list does not know
    var keys = uniq(all.map(function (s) { return s.model_key; }));
    var cast = Object.keys(CAST).filter(function (k) { return keys.indexOf(k) >= 0; })
      .concat(keys.filter(function (k) { return !CAST[k]; }));
    var any = S.sf.q || S.sf.cast || S.sf.status || S.sf.source || S.sf.model || S.sf.period;
    return '<div class="a-toolbar a-toolbar--filters">' +
      '<label class="a-search">' + ico('search') + '<input id="a-sq" type="search" placeholder="ابحث بالبريد" value="' + esc(S.sf.qRaw || '') + '" aria-label="بحث بالبريد" /></label>' +
      '<div class="a-filters">' +
        sfSelect('cast', 'العارض', 'كل العارضين', cast.map(function (k) { return { id: k, label: castName(k) }; })) +
        sfSelect('status', 'الحالة', 'كل الحالات', statuses.map(function (x) { return { id: x, label: x }; })) +
        sfSelect('source', 'المصدر', 'كل المصادر', sources.map(function (x) { return { id: x, label: x }; })) +
        sfSelect('model', 'موديل التوليد', 'كل موديلات التوليد', models.map(function (x) { return { id: x, label: modelName(x) }; })
          .concat([{ id: '-', label: 'بدون تكلفة مسجّلة' }])) +
        '<select class="a-select" data-sf="period" aria-label="الفترة">' + PERIODS.map(function (p) {
          return '<option value="' + p.id + '"' + (S.sf.period === p.id ? ' selected' : '') + '>' + p.label + '</option>';
        }).join('') + '</select>' +
        (any ? '<button type="button" class="a-btn a-btn--ghost a-btn--sm" data-act="sf-clear">' + ico('x') + 'مسح</button>' : '') +
      '</div>' +
    '</div>';
  }
  function sessionsBoxes(list) {
    var done = 0, failed = 0, images = 0, credits = 0, cost = 0, priced = 0;
    list.forEach(function (s) {
      if (STATUS_TONE[s.status] === 'ok') done++;
      if (STATUS_TONE[s.status] === 'err') failed++;
      images += Number(s.images || 0);
      credits += Number(s.credits_spent || 0);
      if (s.cost_usd != null) { cost += Number(s.cost_usd); priced += Number(s.priced || 0); }
    });
    var rate = list.length ? Math.round((failed / list.length) * 100) : 0;
    return '<section class="a-stats a-stats--5">' +
      stat('الجلسات', num(list.length), num(done) + ' مكتملة · ' + num(failed) + ' فشلت', 'camera') +
      stat('الصور', num(images), list.length ? (images / list.length).toFixed(1) + ' للجلسة' : '', 'image') +
      stat('الرصيد المستهلك', num(credits), images ? Math.round(credits / images) + ' للصورة' : '', 'coins') +
      stat('التكلفة', usd(cost), priced ? '<span dir="ltr">' + usd4(cost / priced) + '</span> للصورة · ' + arImages(priced) + ' مسعّرة' : 'لا صور مسعّرة', 'receipt') +
      stat('نسبة الفشل', rate + '%', num(failed) + ' من ' + num(list.length), 'activity') +
    '</section>';
  }
  function sessionsSub(list) {
    var all = ((S.stats || {}).recent_sessions || []).length;
    return list.length === all ? 'آخر ' + arSessions(all) + ' من الصفحة الرئيسية والتطبيق.' : 'يطابق التصفية ' + num(list.length) + ' من آخر ' + arSessions(all) + '.';
  }
  function viewSessions() {
    var list = filteredSessions();
    return pageHead('الجلسات', sessionsSub(list)) +
      '<div id="a-sess-boxes">' + sessionsBoxes(list) + '</div>' +
      '<div class="a-card a-card--flush">' + sessionsToolbar() +
        '<div id="a-sess-table">' + (list.length ? sessionsTable(list) : empty('search', 'لا جلسات تطابق التصفية', 'غيّر التصفية أو امسحها.')) + '</div>' +
      '</div>';
  }
  // a filter change repaints the boxes and the table only, so the search box keeps its focus while typing
  function paintSessions(full) {
    if (full) { var m = document.querySelector('.a-main'); if (m) { m.innerHTML = view(); return; } }
    var list = filteredSessions();
    var b = document.getElementById('a-sess-boxes'); if (b) b.innerHTML = sessionsBoxes(list);
    var t = document.getElementById('a-sess-table'); if (t) t.innerHTML = list.length ? sessionsTable(list) : empty('search', 'لا جلسات تطابق التصفية', 'غيّر التصفية أو امسحها.');
    var sub = document.getElementById('a-sub'); if (sub) sub.textContent = sessionsSub(list);
  }

  /* ---------- users ---------- */
  function pendingCount() {
    var n = 0;
    Object.keys(S.pending).forEach(function (k) {
      var p = S.pending[k];
      if (p.plan || p.delta || p.status) n++;
    });
    return n;
  }

  function usersBody() {
    if (S.users === null) {
      if (S.usersError) return empty('alert', 'تعذر تحميل المستخدمين', S.usersError);
      return '<div class="a-skel">' + [1, 2, 3, 4].map(function () { return '<i></i>'; }).join('') + '</div>';
    }
    var q = S.q;
    var rows = S.users.filter(function (u) {
      if (!q) return true;
      return ((u.email || '') + ' ' + (u.full_name || '')).toLowerCase().indexOf(q) > -1;
    });
    if (!rows.length) return empty('search', 'لا مستخدمين مطابقين', 'جرّب بريداً أو اسماً آخر.');
    return '<div class="a-tablewrap"><table class="a-table a-table--users">' +
      '<thead><tr><th>المستخدم</th><th>الباقة</th><th class="num">الرصيد</th><th>الدور</th><th>التسجيل</th><th>الحالة</th><th class="end">إجراءات</th></tr></thead><tbody>' +
      rows.map(function (u) {
        var pend = S.pending[u.id] || {};
        var plan = pend.plan || u.plan;
        var credits = Number(u.credits || 0) + (pend.delta || 0);
        var status = pend.status || u.status;
        var suspended = status === 'suspended';
        var dirty = !!(pend.plan || pend.delta || pend.status);
        return '<tr data-id="' + esc(u.id) + '"' + (dirty ? ' class="is-dirty"' : '') + '>' +
          '<td><span class="a-cell-user"><span class="a-avatar a-avatar--sm">' + esc(initials(u.email)) + '</span>' +
            '<span><b>' + esc(u.full_name || '—') + '</b><small dir="ltr">' + esc(u.email || '—') + '</small></span></span></td>' +
          '<td><select class="a-select' + (pend.plan ? ' is-changed' : '') + '" data-act="plan" aria-label="الباقة">' +
            ['free', 'pro', 'business'].map(function (p) {
              return '<option value="' + p + '"' + (plan === p ? ' selected' : '') + '>' + PLAN_LABEL[p] + '</option>';
            }).join('') + '</select></td>' +
          '<td class="num"><span class="a-credits">' +
            '<button class="a-step" data-act="credits" data-delta="-50" aria-label="خصم 50 رصيد">' + ico('minus') + '</button>' +
            '<b dir="ltr">' + num(credits) + '</b>' +
            '<button class="a-step" data-act="credits" data-delta="50" aria-label="إضافة 50 رصيد">' + ico('plus') + '</button>' +
          '</span>' + (pend.delta ? '<small class="a-delta" dir="ltr">' + (pend.delta > 0 ? '+' : '') + num(pend.delta) + '</small>' : '') + '</td>' +
          '<td>' + (u.role === 'admin' ? badge('مالك', 'accent') : '<span class="a-dim">' + esc(u.role || 'user') + '</span>') + '</td>' +
          '<td class="a-dim">' + when(u.created_at) + '</td>' +
          '<td>' + badge(suspended ? 'موقوف' : 'نشط', suspended ? 'err' : 'ok') + (pend.status ? '<small class="a-delta">معلّق</small>' : '') + '</td>' +
          '<td class="end"><button class="a-btn a-btn--sm ' + (suspended ? 'a-btn--secondary' : 'a-btn--danger-ghost') + '" data-act="status" data-status="' + (suspended ? 'active' : 'suspended') + '">' +
            (suspended ? 'تنشيط' : 'إيقاف') + '</button></td>' +
        '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  function saveBar() {
    var n = pendingCount();
    return '<div class="a-savebar' + (n ? ' is-on' : '') + '" id="a-savebar">' +
      '<span>' + (n ? ico('alert') + 'تعديلات غير محفوظة على ' + n + (n === 1 ? ' مستخدم' : ' مستخدمين') : 'لا تعديلات معلّقة') + '</span>' +
      '<div><button class="a-btn a-btn--ghost" data-act="cancel"' + (n ? '' : ' disabled') + '>إلغاء</button>' +
      '<button class="a-btn a-btn--primary" data-act="save"' + (n && !S.saving ? '' : ' disabled') + '>' +
        (S.saving ? '<span class="a-spin"></span>جارٍ الحفظ...' : ico('check') + 'حفظ التغييرات') + '</button></div>' +
    '</div>';
  }

  /* the log is read by a person: every action becomes a sentence with its real numbers, never a code and JSON */
  function at(ar, en) { return (String(document.documentElement.lang || '').indexOf('en') === 0) ? en : ar }
  function planWord(id) {
    var m = { free: at('المجانية', 'Free'), starter: at('المبتدئة', 'Starter'), pro: at('الاحترافية', 'Pro'), business: at('الأعمال', 'Business') };
    return m[String(id || '')] || String(id || at('غير معروفة', 'unknown'));
  }
  function auditText(a) {
    var d = a.details && typeof a.details === 'object' ? a.details : {};
    var act = String(a.action || '');
    var has = function (k) { return Object.prototype.hasOwnProperty.call(d, k) };
    var n = function (v) { return Number(v || 0).toLocaleString('en-US') };
    var left = has('result') && d.result !== null && d.result !== undefined
      ? (at('، والرصيد بقى ', ', balance now ') + n(d.result))
      : '';
    if (act === 'add_credits' || act === 'admin_add_credits') {
      var delta = Number(d.delta || 0);
      if (delta > 0) return at('أضاف ', 'Added ') + n(delta) + at(' رصيد', ' credits') + left;
      if (delta < 0) return at('خصم ', 'Deducted ') + n(Math.abs(delta)) + at(' رصيد', ' credits') + left;
      return at('ضبط الرصيد دون تغيير', 'Adjusted credits without a change') + left;
    }
    if (act === 'set_plan' || act === 'admin_set_plan') return at('غيّر الخطة إلى ', 'Changed the plan to ') + planWord(d.plan || d.p_plan);
    if (act === 'suspend' || (act === 'set_status' && String(d.status || d.p_status) === 'suspended')) return at('أوقف الحساب', 'Suspended the account');
    if (act === 'reactivate' || act === 'activate' || (act === 'set_status' && String(d.status || d.p_status) === 'active')) return at('فعّل الحساب من جديد', 'Reactivated the account');
    if (act === 'set_status') return at('غيّر حالة الحساب إلى ', 'Changed the account status to ') + String(d.status || d.p_status || '');
    if (act === 'set_setting' || act === 'admin_set_setting') return at('غيّر إعداداً في اللوحة', 'Changed an admin setting');
    if (act === 'delete_user' || act === 'delete') return at('حذف الحساب', 'Deleted the account');
    // anything new keeps its code in small text, but never its JSON
    return at('إجراء إداري', 'Admin action') + ' · ' + act;
  }
  function auditList() {
    if (!S.audit.length) return empty('history', 'لا إجراءات بعد', 'كل تعديل على باقة أو رصيد أو حالة يُسجل هنا.');
    return '<ol class="a-audit">' + S.audit.map(function (a) {
      return '<li><i></i><div><b dir="auto">' + esc(auditText(a)) + '</b> <span dir="ltr">' + esc(a.target_email || '') + '</span>' +
        '<small>' + when(a.created_at) + ' · <span dir="ltr">' + esc(a.admin_email || '') + '</span></small></div></li>';
    }).join('') + '</ol>';
  }

  function usersSub() {
    return S.users ? num(S.users.length) + ' حساب مسجّل. التعديلات تُجمع ثم تُحفظ مرة واحدة.' : 'إدارة الباقات والرصيد وحالة الحسابات.';
  }

  function viewUsers() {
    return pageHead('المستخدمون', usersSub()) +
      '<div class="a-card a-card--flush">' +
        '<div class="a-toolbar">' +
          '<label class="a-search">' + ico('search') + '<input id="a-q" type="search" placeholder="ابحث بالاسم أو البريد" value="' + esc(S.q) + '" aria-label="بحث" /></label>' +
        '</div>' +
        '<div id="a-users">' + usersBody() + '</div>' +
        '<div id="a-savebar-host">' + saveBar() + '</div>' +
      '</div>' +
      '<div class="a-card">' +
        '<div class="a-card__head"><h2 class="a-h2">' + ico('history') + 'سجل الإجراءات</h2></div>' +
        '<div id="a-audit">' + auditList() + '</div>' +
      '</div>';
  }

  /** A stable name for a users-table control, so focus can find the same button after a repaint. */
  function controlKey(el) {
    if (!el || !el.closest || !el.closest('#a-users')) return null;
    var row = el.closest('tr[data-id]');
    var act = el.getAttribute('data-act');
    if (!row || !act) return null;
    return '#a-users tr[data-id="' + row.getAttribute('data-id') + '"] [data-act="' + act + '"]' +
      (el.getAttribute('data-delta') ? '[data-delta="' + el.getAttribute('data-delta') + '"]' : '');
  }

  function paintUsers() {
    var b = document.getElementById('a-users');
    // the table is rebuilt on every staged change: keep the sideways scroll (on a phone the credit buttons are
    // far along the row), the page position and the focused button, or the view jumps after each tap
    var wrap = b && b.querySelector('.a-tablewrap');
    var x = wrap ? wrap.scrollLeft : 0;
    var y = window.scrollY;
    var key = controlKey(document.activeElement);
    if (b) b.innerHTML = usersBody();
    var wrap2 = b && b.querySelector('.a-tablewrap');
    if (wrap2) wrap2.scrollLeft = x;
    if (key) {
      var again = document.querySelector(key);
      if (again && !again.disabled) again.focus({ preventScroll: true });
    }
    if (window.scrollY !== y) window.scrollTo(window.scrollX, y);
    var s = document.getElementById('a-savebar-host');
    if (s) s.innerHTML = saveBar();
    var a = document.getElementById('a-audit');
    if (a) a.innerHTML = auditList();
    var sub = document.getElementById('a-sub');
    if (sub) sub.textContent = usersSub();
  }

  function loadUsers() {
    var c = U.sb();
    if (!c) return;
    c.rpc('admin_list_users').then(function (r) {
      if (r.error) { S.users = null; S.usersError = r.error.message; }
      else { S.users = r.data || []; S.usersError = ''; }
      if (S.view === 'users') paintUsers();
      if (S.view === 'accounts') paintMain();
    });
    c.rpc('admin_audit_list').then(function (r) {
      S.audit = r.data || [];
      if (S.view === 'users') paintUsers();
    });
  }

  function stage(el) {
    var row = el.closest('tr');
    if (!row || !S.users) return;
    var id = row.getAttribute('data-id');
    var user = S.users.filter(function (u) { return u.id === id; })[0];
    if (!user) return;
    if (!S.pending[id]) S.pending[id] = {};
    var p = S.pending[id];
    var act = el.getAttribute('data-act');
    if (act === 'status') {
      var next = el.getAttribute('data-status');
      if (next === user.status) delete p.status; else p.status = next;
    } else if (act === 'plan') {
      if (el.value === user.plan) delete p.plan; else p.plan = el.value;
    } else {
      p.delta = (p.delta || 0) + parseInt(el.getAttribute('data-delta'), 10);
      if (!p.delta) delete p.delta;
    }
    paintUsers();
  }

  function commit() {
    var c = U.sb();
    if (!c) return;
    var ids = Object.keys(S.pending).filter(function (k) {
      var p = S.pending[k];
      return p.plan || p.delta || p.status;
    });
    if (!ids.length) return;
    S.saving = true;
    paintUsers();
    var chain = Promise.resolve();
    var failed = [];
    function call(fn, args) {
      chain = chain.then(function () {
        return c.rpc(fn, args).then(function (r) { if (r.error) failed.push(r.error.message); });
      });
    }
    ids.forEach(function (id) {
      var p = S.pending[id];
      if (p.plan) call('admin_set_plan', { p_user: id, p_plan: p.plan });
      if (p.delta) call('admin_add_credits', { p_user: id, p_delta: p.delta });
      if (p.status) call('admin_set_status', { p_user: id, p_status: p.status });
    });
    chain.catch(function (e) { failed.push(e && e.message ? e.message : 'خطأ'); }).then(function () {
      S.pending = {};
      S.saving = false;
      if (failed.length) toast('تعذر حفظ بعض التغييرات: ' + failed[0], 'err');
      else toast('تم حفظ التغييرات.');
      loadUsers();
    });
  }

  /* ---------- settings ---------- */
  function state(s, key) {
    var v = s[key];
    if (v === 'set') return badge('مضبوط', 'ok');
    if (v === 'empty' || v == null || v === '') return badge('غير مضبوط', 'warn');
    return '<span class="a-badge a-badge--val" dir="ltr">' + esc(v) + '</span>';
  }
  function field(s, key, label, type, ph, hint) {
    return '<label class="a-field"><span>' + label + ' ' + state(s, key) + '</span>' +
      '<input class="a-input" type="' + type + '" name="' + key + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') +
      // Chrome ignores autocomplete="off" on password fields and filled the site login password into the API key
      // (and the email into the field before it); "new-password" stops the fill, and the rest opt out as well
      (type === 'password' ? ' autocomplete="new-password"' : ' autocomplete="off"') +
      ' data-lpignore="true" data-1p-ignore' + (type === 'number' ? ' min="0" step="10"' : '') + ' dir="ltr" />' +
      (hint ? '<small>' + hint + '</small>' : '') +
      (type === 'password' && s[key] === 'set'
        ? '<span class="a-check"><input type="checkbox" name="' + key + '__clear" />امسح المفتاح الحالي عند الحفظ</span>'
        : '') +
      '</label>';
  }

  // image models the generate function supports; the value is the OpenRouter id
  var GEN_MODELS = [
    { id: 'google/gemini-nano-banana-3', label: 'Nano Banana 3 (Google)' },
    { id: 'bytedance-seed/seedream-5-5', label: 'Seedream 5.5 (ByteDance)' },
    { id: 'openai/gpt-image-2.6-sunburst', label: 'GPT Image 2.6 (OpenAI)' }
  ];
  function modelSelect(s, key, label, hint) {
    key = key || 'generation_model';
    label = label || 'موديل التوليد';
    var cur = s[key] || '';
    var opts = GEN_MODELS.map(function (m) {
      return '<option value="' + esc(m.id) + '"' + (m.id === cur ? ' selected' : '') + '>' + esc(m.label) + '</option>';
    });
    // an unset model stays a real choice, so the trial cannot inherit the app model by accident
    opts.unshift('<option value=""' + (cur ? '' : ' selected') + '>بدون اختيار</option>');
    // a value set earlier that is not in the list stays selectable, so saving never changes it by accident
    if (cur && !GEN_MODELS.some(function (m) { return m.id === cur })) opts.unshift('<option value="' + esc(cur) + '" selected>' + esc(cur) + '</option>');
    return '<label class="a-field"><span>' + label + '</span>' +
      '<select class="a-select a-select--wide" name="' + key + '" aria-label="' + label + '">' + opts.join('') + '</select>' +
      (hint ? '<small>' + hint + '</small>' : '') + '</label>';
  }
  // the cap only means something next to what it has already let through today
  function trialToday(s) {
    var cap = Number(String(s.trial_daily_cap == null ? '' : s.trial_daily_cap).replace(/[^0-9.-]/g, ''));
    if (!isFinite(cap)) cap = 30;
    var used = Number((S.stats && S.stats.trial_used_today) || 0);
    if (cap === 0) return 'التجربة متوقفة الآن · مستخدم اليوم ' + num(used) + ' صورة';
    return 'مستخدم اليوم ' + num(used) + ' من ' + num(cap) + ' صورة · يتجدد مع بداية اليوم بتوقيت القاهرة';
  }
  function viewSettings() {
    var s = (S.stats && S.stats.settings) || {};
    return pageHead('الإعدادات', 'المفاتيح تُحفظ في قاعدة البيانات ولا تُعاد إلى المتصفح. الحقول الفارغة لا تغيّر القيمة الحالية.') +
      '<form id="a-settings" class="a-settings" autocomplete="off">' +
        '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('sparkles') + 'التوليد</h2></div>' +
          '<div class="a-fields">' +
            modelSelect(s) +
            modelSelect(s, 'phone_model', 'موديل وضعيات الجوال', 'لوضعيات الجوال الثلاث وحدها. إن كان «بدون اختيار» تستخدم موديل التوليد مثل باقي الوضعيات.') +
            modelSelect(s, 'trial_model', 'موديل التجربة من برة', 'لتجربة الصفحة الرئيسية وحدها، منفصل عن موديل التطبيق. إن كان «بدون اختيار» تبقى التجربة مغلقة.') +
            field(s, 'trial_daily_cap', 'سقف التجربة اليومي (صورة في اليوم)', 'number', '30', 'أقصى عدد صور تجربة في اليوم لكل الموقع. 0 يعني إيقاف التجربة، والحد الأقصى 500.') +
            '<p class="a-muted a-trialcount">' + trialToday(s) + '</p>' +
            field(s, 'openrouter_api_key', 'مفتاح OpenRouter', 'password', 'sk-or-v1-...', 'يُستخدم للتوليد. اتركه فارغاً للإبقاء على المفتاح الحالي.') +
          '</div></section>' +
        '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('coins') + 'الحسابات الجديدة</h2></div>' +
          '<div class="a-fields">' +
            field(s, 'trial_credits', 'رصيد الترحيب عند إنشاء حساب', 'number', '150', 'يُمنح مرة واحدة لكل حساب جديد. هذا ليس حد التجربة من برة.') +
          '</div></section>' +
        '<div class="a-savebar is-on a-savebar--sticky"><span class="a-muted" id="a-settings-msg">احفظ لتطبيق التغييرات على كل المستخدمين.</span>' +
          '<div><button class="a-btn a-btn--primary" type="submit" disabled>' + ico('check') + 'حفظ الإعدادات</button></div></div>' +
      '</form>';
  }

  // The save button means "there are changes to save": it starts disabled, turns on the moment a field differs
  // from the value the page loaded, and goes back off when the field is put back or the settings are saved.
  function settingsDirtyWatch() {
    var sf = document.getElementById('a-settings');
    if (!sf) return;
    var btn = sf.querySelector('button[type=submit]');
    if (!btn) return;
    var keys = ['openrouter_api_key', 'generation_model', 'phone_model', 'trial_credits', 'trial_model', 'trial_daily_cap'];
    var snap = {};
    keys.forEach(function (k) { var el = sf.elements[k]; if (el) snap[k] = String(el.value == null ? '' : el.value); });
    var clear = sf.elements['openrouter_api_key__clear'];
    var clearSnap = clear ? !!clear.checked : false;
    function check() {
      var dirty = false;
      keys.forEach(function (k) {
        var el = sf.elements[k];
        if (el && String(el.value == null ? '' : el.value) !== snap[k]) dirty = true;
      });
      if (clear && !!clear.checked !== clearSnap) dirty = true;
      btn.disabled = !dirty;
      var bar = sf.querySelector('.a-savebar');
      if (bar) bar.classList.toggle('is-dirty', dirty);
    }
    sf.addEventListener('input', check);
    sf.addEventListener('change', check);
    check();
  }

  function saveSettings(sf) {
    var c = U.sb();
    if (!c) return;
    var msg = document.getElementById('a-settings-msg');
    var fields = ['openrouter_api_key', 'generation_model', 'phone_model', 'trial_credits', 'trial_model', 'trial_daily_cap'];
    var calls = [];
    var bad = '';
    fields.forEach(function (k) {
      var el = sf.elements[k];
      if (!el) return;
      // key fields are never filled from the server, so an empty one means "leave as is";
      // a key is cleared only through its own "clear" checkbox
      var clear = sf.elements[k + '__clear'];
      if (clear && clear.checked) { calls.push(c.rpc('admin_set_setting', { p_key: k, p_value: '' })); return; }
      var v = String(el.value == null ? '' : el.value).trim();
      // the model pickers save an empty value on purpose: "no model" is a real state for the trial
      if (v === '' && (k === 'trial_model' || k === 'generation_model' || k === 'phone_model')) { calls.push(c.rpc('admin_set_setting', { p_key: k, p_value: '' })); return; }
      if (v === '') return;
      if (k === 'trial_daily_cap') {
        var n = Number(v);
        if (!isFinite(n) || Math.floor(n) !== n || n < 0 || n > 500) { bad = 'سقف التجربة اليومي لازم يكون رقماً صحيحاً بين 0 و500.'; return; }
        v = String(n);
      }
      calls.push(c.rpc('admin_set_setting', { p_key: k, p_value: v }));
    });
    if (bad) { if (msg) msg.textContent = bad; toast(bad, 'err'); return; }
    var btn = sf.querySelector('button[type=submit]');
    btn.disabled = true;
    btn.innerHTML = '<span class="a-spin"></span>جارٍ الحفظ...';
    Promise.all(calls).then(function (res) {
      var err = (res || []).filter(function (r) { return r && r.error; })[0];
      if (err) throw err.error;
      toast('تم حفظ الإعدادات.');
      btn.disabled = true;
      setTimeout(function () { boot(); }, 600);
    }).catch(function (e) {
      btn.disabled = false;
      btn.innerHTML = ico('check') + 'حفظ الإعدادات';
      if (msg) msg.textContent = 'فشل الحفظ: ' + (e && e.message ? e.message : 'خطأ');
      toast('فشل حفظ الإعدادات.', 'err');
    });
  }

  /* ---------- plans ---------- */
  // The plans the studio sells, as rows in public.plans. Saving here writes the plan itself: it does not
  // touch any account's plan or credits (that is still the users page). The pricing page, billing and the
  // app sidebar read the active rows (usePlans() in src/cloud.ts), with src/data.ts only as their fallback.
  var PLAN_EMPTY = { id: '', name: '', latin: '', blurb: '', monthly: 0, yearly: 0, currency: 'USD', credits: 0, featured: false, active: true, sort: 0 };

  function paintMain() {
    var m = document.getElementById('a-main');
    if (m) m.innerHTML = '<div class="a-rise">' + view() + '</div>';
    paintModal();
  }

  // The plan form opens in a popup over the page. It lives in #a-modal-slot, outside .a-rise,
  // whose transform animation would otherwise pin a position:fixed child to the page instead of the screen.
  function paintModal() {
    var slot = document.getElementById('a-modal-slot');
    if (!slot) return;
    var open = S.view === 'plans' && !!S.planEdit;
    var wasOpen = !!slot.firstChild;
    slot.innerHTML = open
      ? '<div class="a-modal" role="dialog" aria-modal="true" aria-labelledby="a-plan-title">' +
          '<button class="a-modal__scrim" type="button" data-act="plan-cancel" aria-label="إغلاق" tabindex="-1"></button>' +
          '<div class="a-modal__box">' + planForm(S.planEdit) + '</div></div>'
      : '';
    document.body.style.overflow = open ? 'hidden' : (S.drawer ? 'hidden' : '');
    if (open && !wasOpen) {
      var f = slot.querySelector(S.planFrom && S.planFrom.indexOf('plan-edit') > -1 ? '#a-plan-form input[name="name"]' : '#a-plan-form input');
      if (f) f.focus({ preventScroll: true });
    }
    if (!open && wasOpen && S.planFrom) {
      var back = document.querySelector(S.planFrom);
      if (back) back.focus({ preventScroll: true });
      S.planFrom = '';
    }
  }

  function closePlan() { S.planEdit = null; paintModal(); }

  function loadPlans() {
    if (!U.sb()) return;
    return U.sb().rpc('admin_plans_list').then(function (r) {
      if (r.error) { S.plans = []; S.plansErr = r.error.message; }
      else { S.plans = r.data || []; S.plansErr = ''; }
      if (S.view === 'plans') paintMain();
    });
  }

  function planSubs(id) {
    var ids = (id === 'starter') ? ['starter', 'free'] : [id]; return (S.users || []).filter(function (u) { return ids.indexOf(u.plan) > -1; }).length;
  }

  function planRow(p) {
    var cur = esc(p.currency || 'USD');
    return '<tr>' +
      '<td class="a-plancell"><b>' + esc(p.name || p.id) + '</b><div class="a-cell-sub" title="' + esc((p.latin || '') + (p.blurb ? ' · ' + p.blurb : '')) + '">' + esc(p.latin || '') + (p.blurb ? ' · ' + esc(p.blurb) : '') + '</div></td>' +
      '<td><span class="a-code" dir="ltr">' + esc(p.id) + '</span></td>' +
      '<td class="num" dir="ltr">' + cur + ' ' + num(p.monthly) + '</td>' +
      '<td class="num" dir="ltr">' + cur + ' ' + num(p.yearly) + '</td>' +
      '<td class="num" dir="ltr">' + num(p.credits) + '</td>' +
      '<td class="num" dir="ltr">' + num(planSubs(p.id)) + '</td>' +
      '<td>' + (p.active ? badge('مفعّلة', 'ok') : badge('مؤرشفة')) + (p.featured ? ' ' + badge('مميّزة', 'accent') : '') + '</td>' +
      '<td class="num"><button class="a-btn a-btn--sm a-btn--ghost" data-act="plan-edit" data-id="' + esc(p.id) + '">تعديل</button></td>' +
    '</tr>';
  }

  function viewPlans() {
    var head = pageHead('الخطط',
      'الباقات التي يبيعها الاستوديو. الحفظ هنا يغيّر صفحة الأسعار وصفحة الرصيد والشريط الجانبي في التطبيق عند تحميلها التالي، ولا يغيّر باقة أي حساب ولا رصيده.',
      '<button class="a-btn a-btn--primary" data-act="plan-new">' + ico('plus') + 'خطة جديدة</button>');
    if (S.plans === null || S.plans === undefined) { loadPlans(); return head + '<div class="a-loading"><span class="a-spin a-spin--lg"></span>جارٍ التحميل...</div>'; }
    if (S.plansErr) return head + '<div class="a-alert" role="alert">' + ico('alert') + '<span>' + esc(S.plansErr) + '</span></div>';
    var list = S.plans.length
      ? '<div class="a-tablewrap"><table class="a-table"><thead><tr><th>الخطة</th><th>المعرّف</th><th>شهري</th><th>سنوي</th><th>الرصيد الشهري</th><th>المشتركون</th><th>الحالة</th><th></th></tr></thead><tbody>' +
        S.plans.map(planRow).join('') + '</tbody></table></div>'
      : empty('receipt', 'لا خطط بعد', 'أضف أول خطة، وستظهر هنا وفي أي شاشة تقرأ الخطط.');
    return head +
      '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('receipt') + 'الخطط (' + S.plans.length + ')</h2></div>' +
      '<div class="a-card__flush">' + list + '</div></section>';
  }

  function inp(key, label, type, ph, hint, val, ltr) {
    var has = val !== '' && val !== null && val !== undefined;
    return '<label class="a-field"><span>' + label + '</span>' +
      '<input class="a-input" type="' + type + '" name="' + key + '"' +
      (has ? ' value="' + esc(String(val)) + '"' : '') +
      (ph ? ' placeholder="' + esc(ph) + '"' : '') +
      (ltr ? ' dir="ltr"' : '') +
      (type === 'number' ? ' min="0" step="any"' : '') +
      ' autocomplete="off" data-lpignore="true" data-1p-ignore />' +
      (hint ? '<small>' + hint + '</small>' : '') + '</label>';
  }

  function planForm(f) {
    var editing = !!(f && f.id && (S.plans || []).some(function (x) { return x.id === f.id; }));
    var v = f || PLAN_EMPTY;
    var box = function (key, label, on) {
      return '<label class="a-check"><input type="checkbox" name="' + key + '"' + (on ? ' checked' : '') + ' /><span>' + label + '</span></label>';
    };
    return '<section class="a-card" id="a-plan-card"><div class="a-card__head"><h2 class="a-h2" id="a-plan-title">' + ico(editing ? 'settings' : 'plus') + (editing ? 'تعديل خطة' : 'خطة جديدة') + '</h2>' +
        '<button type="button" class="a-btn a-btn--sm a-btn--ghost" data-act="plan-cancel">إلغاء</button></div>' +
      '<form class="a-form a-settings" id="a-plan-form" novalidate>' +
        '<div class="a-fields">' +
          inp('id', 'المعرّف', 'text', 'pro', editing ? 'لا يمكن تغييره بعد الإنشاء.' : 'حروف إنجليزية صغيرة بلا مسافات، مثل pro أو business.', v.id, true) +
          inp('name', 'الاسم بالعربية', 'text', 'الاحترافية', '', v.name) +
          inp('latin', 'الاسم اللاتيني', 'text', 'Pro', '', v.latin) +
          inp('blurb', 'سطر الوصف', 'text', 'للمتاجر الصغيرة', '', v.blurb) +
          inp('monthly', 'السعر الشهري', 'number', '20', '', v.monthly, true) +
          inp('yearly', 'السعر السنوي', 'number', '180', 'سعر السنة كاملة. يُحسب من الشهري والخصم، أو اكتبه فيُحسب الشهري.', v.yearly, true) +
          inp('discount', 'خصم السنوي %', 'number', '25', 'لا يُحفظ: يُستنتج من السعرين، ويعيد حساب السنوي إذا غيّرته.', planDiscount(v), true) +
          inp('currency', 'العملة', 'text', 'USD', 'ثلاثة أحرف، مثل USD أو EGP أو SAR.', v.currency, true) +
          inp('credits', 'الرصيد الشهري', 'number', '1200', 'كم رصيداً يحصل عليه المشترك كل شهر.', v.credits, true) +
          inp('sort', 'الترتيب', 'number', '1', 'الأصغر يظهر أولاً.', v.sort, true) +
        '</div>' +
        '<div class="a-fields">' + box('featured', 'خطة مميّزة', v.featured) + box('active', 'مفعّلة للبيع', v.active) + '</div>' +
        '<div class="a-pagehead__actions"><button class="a-btn a-btn--primary" type="submit">' + ico('check') + 'حفظ الخطة</button>' +
          (editing ? '<button type="button" class="a-btn a-btn--danger-ghost" data-act="plan-delete" data-id="' + esc(v.id) + '">حذف</button>' : '') +
        '</div>' +
      '</form></section>';
  }

  // yearly is the price of a whole year; the discount is how far it sits below 12 monthly payments
  function round2(n) { return Math.round(n * 100) / 100; }
  function planDiscount(v) {
    var m = Number(v && v.monthly) || 0, y = Number(v && v.yearly) || 0;
    if (m <= 0) return '';
    return round2((1 - y / (m * 12)) * 100);
  }
  function planCalc(input) {
    var f = input.form, el = f.elements;
    var m = Number(el.monthly.value), y = Number(el.yearly.value), d = Number(el.discount.value) || 0;
    var k = 1 - d / 100;
    if (input.name === 'monthly' || input.name === 'discount') {
      if (el.monthly.value !== '' && m >= 0 && k >= 0) el.yearly.value = round2(m * 12 * k);
    } else if (input.name === 'yearly') {
      if (el.yearly.value !== '' && y >= 0 && k > 0) el.monthly.value = round2(y / (12 * k));
    }
  }

  function planArgs(el) {
    var g = function (k) { return el.elements[k] ? el.elements[k].value.trim() : ''; };
    return {
      p_id: g('id'), p_name: g('name'), p_latin: g('latin'), p_blurb: g('blurb'),
      p_monthly: Number(g('monthly') || 0), p_yearly: Number(g('yearly') || 0),
      p_currency: (g('currency') || 'USD').toUpperCase(),
      p_credits: Math.round(Number(g('credits') || 0)),
      // the form has no field for features yet, so an edit keeps the list the plan already has
      p_features: (S.planEdit && Array.isArray(S.planEdit.features)) ? S.planEdit.features : [],
      p_featured: !!(el.elements.featured && el.elements.featured.checked),
      p_active: !!(el.elements.active && el.elements.active.checked),
      p_sort: Math.round(Number(g('sort') || 0))
    };
  }

  function savePlan(el) {
    var btn = el.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="a-spin"></span>جارٍ الحفظ...'; }
    var a = planArgs(el);
    U.sb().rpc('admin_plan_save', a).then(function (r) {
      if (btn) { btn.disabled = false; btn.innerHTML = ico('check') + 'حفظ الخطة'; }
      if (r.error) { toast('تعذّر حفظ الخطة: ' + r.error.message, 'err'); return; }
      toast('حُفظت الخطة ' + a.p_id);
      S.planEdit = null;
      loadPlans();
    }).catch(function () {
      if (btn) { btn.disabled = false; btn.innerHTML = ico('check') + 'حفظ الخطة'; }
      toast('تعذّر حفظ الخطة.', 'err');
    });
  }

  function deletePlan(id) {
    U.sb().rpc('admin_plan_delete', { p_id: id }).then(function (r) {
      if (r.error) { toast('تعذّر حذف الخطة: ' + r.error.message, 'err'); return; }
      var d = r.data || {};
      if (!d.ok) {
        toast('الخطة عليها ' + d.subscribers + ' مشترك، فلم تُحذف. أرشفها بإيقاف «مفعّلة للبيع».', 'err');
        return;
      }
      toast('حُذفت الخطة ' + id);
      S.planEdit = null;
      loadPlans();
    });
  }

  /* ---------- accounts: one month of the studio's money, as far as it is actually recorded ---------- */
  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function monthKey(d) {
    var x = d ? new Date(d) : new Date();
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0');
  }
  function monthLabel(key) {
    var p = String(key || '').split('-');
    return (MONTHS_AR[Number(p[1] || 1) - 1] || '') + ' ' + (p[0] || '');
  }
  function money(v, cur) { return (cur || 'USD') + ' ' + num(Math.round(Number(v || 0) * 100) / 100); }

  function loadAccounts() {
    if (!U.sb()) return;
    if (!S.accMonth) S.accMonth = monthKey();
    return U.sb().rpc('admin_accounts_month', { p_month: S.accMonth + '-01' }).then(function (r) {
      if (r.error) { S.acc = null; S.accErr = r.error.message; }
      else { S.acc = r.data || {}; S.accErr = ''; }
      if (S.view === 'accounts') paintMain();
    });
  }

  // subscribers and subscription value are counted here from the same user list the plans page uses,
  // so a free account counts under المبتدئة on both screens
  function accPlanRows() {
    var plans = (S.acc && S.acc.plans) || [];
    var users = S.users || [];
    return plans.map(function (p) {
      var ids = p.id === 'starter' ? ['starter', 'free'] : [p.id];
      var n = users.filter(function (u) {
        return ids.indexOf(u.plan) > -1 && String(u.status || 'active') !== 'suspended';
      }).length;
      var monthly = Number(p.monthly || 0);
      return { id: p.id, name: p.name || p.id, monthly: monthly, currency: (p.currency || 'USD').toUpperCase(), subscribers: n, value: n * monthly };
    });
  }
  function accTotals(rows) {
    var out = [];
    rows.forEach(function (p) {
      var row = out.filter(function (x) { return x.currency === p.currency; })[0];
      if (!row) { row = { currency: p.currency, value: 0, subscribers: 0 }; out.push(row); }
      row.value += p.value; row.subscribers += p.subscribers;
    });
    return out;
  }
  function expByCurrency(list) {
    var out = [];
    (list || []).forEach(function (e) {
      var c = String(e.currency || 'USD').toUpperCase();
      var row = out.filter(function (x) { return x.currency === c; })[0];
      if (!row) { row = { currency: c, total: 0, count: 0 }; out.push(row); }
      row.total += Number(e.amount || 0); row.count += 1;
    });
    out.sort(function (a, b) { return b.total - a.total; });
    return out;
  }

  function accValueCard() {
    var rows = accPlanRows();
    var totals = accTotals(rows);
    var body = rows.length
      ? '<div class="a-tablewrap"><table class="a-table"><thead><tr><th>الخطة</th><th>المشتركون</th><th>السعر الشهري</th><th>قيمة الاشتراكات شهرياً</th></tr></thead><tbody>' +
        rows.map(function (p) {
          return '<tr><td><b>' + esc(p.name) + '</b><div class="a-cell-sub"><span class="a-code" dir="ltr">' + esc(p.id) + '</span></div></td>' +
            '<td class="num" dir="ltr">' + num(p.subscribers) + '</td>' +
            '<td class="num" dir="ltr">' + money(p.monthly, p.currency) + '</td>' +
            '<td class="num" dir="ltr">' + money(p.value, p.currency) + '</td></tr>';
        }).join('') +
        totals.map(function (t) {
          return '<tr><td><b>إجمالي قيمة الاشتراكات الحالية</b></td><td class="num" dir="ltr">' + num(t.subscribers) + '</td><td></td>' +
            '<td class="num" dir="ltr"><b>' + money(t.value, t.currency) + '</b></td></tr>';
        }).join('') +
        '</tbody></table></div>'
      : empty('receipt', 'لا خطط في الجدول', 'أضف الخطط من صفحة الخطط، وستظهر قيمتها هنا.');
    return '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('coins') + 'قيمة الاشتراكات الحالية</h2></div>' +
      '<div class="a-card__flush">' + body + '</div>' +
      '<div class="a-card__foot a-muted">قيمة الاشتراكات بسعر قائمة الخطط للحسابات القائمة الآن. ليست نقداً محصّلاً ولا مدفوعاً.</div></section>';
  }

  function accCreditsCard() {
    var spent = Number((S.acc && S.acc.credits_spent) || 0);
    return '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('activity') + 'الرصيد في ' + esc(monthLabel(S.accMonth)) + '</h2></div>' +
      '<div class="a-card__pad"><div class="a-stats">' +
        '<div class="a-stat"><div class="a-stat__top"><span class="a-stat__label">الرصيد المستهلك</span><span class="a-stat__ico">' + ico('activity') + '</span></div>' +
        '<div class="a-stat__value" dir="ltr">' + num(spent) + '</div>' +
        '<div class="a-stat__sub">وحدات رصيد استُهلكت في الشهر: مهام مكتملة ولم تُسترد.</div></div>' +
        '<div class="a-stat"><div class="a-stat__top"><span class="a-stat__label">الرصيد المبيع</span><span class="a-stat__ico">' + ico('coins') + '</span></div>' +
        '<div class="a-stat__value" dir="ltr">—</div>' +
        '<div class="a-stat__sub">غير متتبَّع: لا يوجد جدول مدفوعات يسجّل ما دُفع مقابل الرصيد.</div></div>' +
      '</div></div></section>';
  }

  function expRow(e) {
    var id = String(e.id || '');
    return '<tr><td class="num" dir="ltr">' + esc(e.spent_on || '') + '</td>' +
      '<td><b>' + esc(e.label || '') + '</b>' + (e.note ? '<div class="a-cell-sub">' + esc(e.note) + '</div>' : '') + '</td>' +
      '<td class="num" dir="ltr">' + money(e.amount, String(e.currency || 'USD').toUpperCase()) + '</td>' +
      '<td><button class="a-btn a-btn--sm a-btn--ghost" data-act="exp-edit" data-id="' + esc(id) + '">تعديل</button> ' +
      '<button class="a-btn a-btn--sm a-btn--danger-ghost" data-act="exp-delete" data-id="' + esc(id) + '">حذف</button></td></tr>';
  }

  function accExpenseCard() {
    var list = (S.acc && S.acc.expenses) || [];
    var totals = expByCurrency(list);
    var body = list.length
      ? '<div class="a-tablewrap"><table class="a-table"><thead><tr><th>التاريخ</th><th>البند</th><th>المبلغ</th><th></th></tr></thead><tbody>' +
        list.map(expRow).join('') + '</tbody></table></div>'
      : empty('receipt', 'لا مصروفات مسجّلة في هذا الشهر', 'سجّل أول مصروف، وسيظهر هنا وفي ملف CSV.');
    var totalsLine = totals.length
      ? '<div class="a-card__foot"><div class="a-fields">' + totals.map(function (t) {
          return '<div class="a-field"><span>إجمالي المصروفات</span><b dir="ltr">' + money(t.total, t.currency) + '</b><small class="a-muted">' + num(t.count) + ' بند</small></div>';
        }).join('') + '</div></div>'
      : '';
    return '<section class="a-card"><div class="a-card__head"><h2 class="a-h2">' + ico('receipt') + 'المصروفات المسجّلة</h2>' +
      '<button class="a-btn a-btn--primary a-btn--sm" data-act="exp-new">' + ico('plus') + 'مصروف جديد</button></div>' +
      '<div class="a-card__flush">' + body + '</div>' + totalsLine +
      (S.expEdit ? expForm(S.expEdit) : '') + '</section>';
  }

  function expForm(e) {
    var editing = !!(e && e.id);
    var v = e || { spent_on: (S.accMonth && S.accMonth !== monthKey() ? S.accMonth + '-01' : new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)), label: '', amount: '', currency: 'EGP', note: '' };
    return '<div class="a-card__pad"><form class="a-form a-settings" id="a-exp-form" novalidate>' +
      '<div class="a-fields">' +
        inp('spent_on', 'التاريخ', 'date', '', '', v.spent_on, true) +
        inp('label', 'البند', 'text', 'اشتراك استضافة', '', v.label) +
        inp('amount', 'المبلغ', 'number', '0', '', v.amount, true) +
        inp('currency', 'العملة', 'text', 'EGP', 'ثلاثة أحرف، مثل EGP أو USD أو SAR.', v.currency, true) +
        inp('note', 'ملاحظة', 'text', 'اختياري', '', v.note) +
      '</div>' +
      '<div class="a-pagehead__actions"><button class="a-btn a-btn--primary" type="submit">' + ico('check') + 'حفظ المصروف</button>' +
        '<button class="a-btn a-btn--ghost" type="button" data-act="exp-cancel">إلغاء</button></div>' +
    '</form></div>';
  }

  function viewAccounts() {
    var head = pageHead('الحسابات',
      'شهر واحد من حسابات الاستوديو: قيمة الاشتراكات الحالية، الرصيد المستهلك، والمصروفات المسجّلة.',
      '<input class="a-input" type="month" id="a-acc-month" value="' + esc(S.accMonth || monthKey()) + '" dir="ltr" />' +
      '<button class="a-btn a-btn--secondary" data-act="acc-csv">' + ico('receipt') + 'تنزيل CSV</button>');
    var note = '<div class="a-alert a-alert--info" role="note">' + ico('alert') +
      '<span>المقبوضات النقدية وصافي الربح غير متتبَّعين بعد: لا يوجد جدول مدفوعات ولا بيانات تسوية، والاشتراك السنوي يُحصّل مرة واحدة. تظهر هذه الأرقام عند تفعيل الدفع.</span></div>';
    if (S.users === null || S.users === undefined) loadUsers();
    if (S.acc === null || S.acc === undefined) {
      if (!S.accErr) loadAccounts();
      return head + note + '<div class="a-loading"><span class="a-spin a-spin--lg"></span>جارٍ التحميل...</div>';
    }
    if (S.accErr) return head + note + '<div class="a-alert" role="alert">' + ico('alert') + '<span>' + esc(S.accErr) + '</span></div>';
    return head + note + accValueCard() + accCreditsCard() + accExpenseCard();
  }

  function expArgs(el) {
    var g = function (k) { return el.elements[k] ? el.elements[k].value.trim() : ''; };
    return {
      p_id: (S.expEdit && S.expEdit.id) || null,
      p_spent_on: g('spent_on'),
      p_label: g('label'),
      p_amount: Number(g('amount') || 0),
      p_currency: (g('currency') || 'EGP').toUpperCase(),
      p_note: g('note') || null
    };
  }
  function saveExpense(el) {
    var btn = el.querySelector('button[type=submit]');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="a-spin"></span>جارٍ الحفظ...'; }
    var a = expArgs(el);
    U.sb().rpc('admin_expense_save', a).then(function (r) {
      if (btn) { btn.disabled = false; btn.innerHTML = ico('check') + 'حفظ المصروف'; }
      if (r.error) { toast('تعذّر حفظ المصروف: ' + r.error.message, 'err'); return; }
      toast('حُفظ المصروف');
      S.expEdit = null;
      loadAccounts();
    }).catch(function () {
      if (btn) { btn.disabled = false; btn.innerHTML = ico('check') + 'حفظ المصروف'; }
      toast('تعذّر حفظ المصروف.', 'err');
    });
  }
  function deleteExpense(id) {
    U.sb().rpc('admin_expense_delete', { p_id: id }).then(function (r) {
      if (r.error) { toast('تعذّر حذف المصروف: ' + r.error.message, 'err'); return; }
      toast('حُذف المصروف');
      S.expEdit = null;
      loadAccounts();
    });
  }

  function csvCell(v) {
    var s = String(v === null || v === undefined ? '' : v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function accountsCsv() {
    var m = S.accMonth || monthKey();
    var rows = [['month', 'section', 'plan_id', 'plan_name', 'subscribers', 'monthly_price', 'currency', 'subscription_value']];
    accPlanRows().forEach(function (p) { rows.push([m, 'plan', p.id, p.name, p.subscribers, p.monthly, p.currency, p.value]); });
    accTotals(accPlanRows()).forEach(function (t) { rows.push([m, 'plan_total', '', '', t.subscribers, '', t.currency, t.value]); });
    rows.push([m, 'credits_spent', '', '', '', '', 'credits', (S.acc && S.acc.credits_spent) || 0]);
    rows.push([]);
    rows.push(['month', 'section', 'spent_on', 'label', 'amount', 'currency', 'note']);
    ((S.acc && S.acc.expenses) || []).forEach(function (e) {
      rows.push([m, 'expense', e.spent_on, e.label, e.amount, String(e.currency || '').toUpperCase(), e.note || '']);
    });
    expByCurrency((S.acc && S.acc.expenses) || []).forEach(function (g) { rows.push([m, 'expense_total', '', '', g.total, g.currency, '']); });
    rows.push([]);
    rows.push(['note', 'cash received and net are not tracked: no payments table and no settlement data']);
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  }
  function downloadCsv(name, text) {
    var blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  /* ---------- events ---------- */
  function setDrawer(open) {
    S.drawer = !!open;
    var sh = host && host.querySelector('.a-shell');
    if (sh) sh.classList.toggle('is-drawer', !!open);
    document.body.style.overflow = open ? 'hidden' : '';
    var btn = host && host.querySelector('[data-act="drawer"]');
    if (btn) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'إغلاق القائمة' : 'فتح القائمة');
    }
  }

  function wire() {
    settingsDirtyWatch();
    var shell = host.querySelector('.a-shell');
    if (!shell || shell.__wired) return;
    shell.__wired = true;

    shell.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act]');
      if (!t || t.getAttribute('data-act') !== 'user-menu') setMenu(false);
      if (!t) {
        if (e.target.closest('.a-nav') && S.drawer) setDrawer(false);
        return;
      }
      var act = t.getAttribute('data-act');
      if (act === 'user-menu') { setMenu(t.getAttribute('aria-expanded') !== 'true'); return; }
      if (act === 'drawer') { setDrawer(!S.drawer); }
      else if (act === 'drawer-close') { setDrawer(false); }
      else if (act === 'refresh') { S.plans = null; boot(); }
      else if (act === 'logout') {
        var c = U.sb();
        if (c) c.auth.signOut();
        history.replaceState(null, '', location.pathname);
        renderLogin(null);
      }
      else if (act === 'credits' || act === 'status') stage(t);
      else if (act === 'cancel') { S.pending = {}; paintUsers(); }
      else if (act === 'sf-clear') { S.sf = Object.assign({}, SF_EMPTY); paintSessions(true); }
      else if (act === 'save') commit();
      else if (act === 'plan-new') { S.planFrom = '[data-act="plan-new"]'; S.planEdit = Object.assign({}, PLAN_EMPTY); paintModal(); }
      else if (act === 'plan-edit') {
        var pid = t.getAttribute('data-id');
        S.planFrom = '[data-act="plan-edit"][data-id="' + pid.replace(/["\\]/g, '') + '"]';
        S.planEdit = (S.plans || []).filter(function (x) { return x.id === pid; })[0] || null;
        paintModal();
      }
      else if (act === 'plan-cancel') closePlan();
      else if (act === 'plan-delete') deletePlan(t.getAttribute('data-id'));
      else if (act === 'acc-csv') downloadCsv('sadara-accounts-' + (S.accMonth || monthKey()) + '.csv', accountsCsv());
      else if (act === 'exp-new') { S.expEdit = { spent_on: (S.accMonth && S.accMonth !== monthKey() ? S.accMonth + '-01' : new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)), label: '', amount: '', currency: 'EGP', note: '' }; paintMain(); }
      else if (act === 'exp-edit') {
        var eid = t.getAttribute('data-id');
        S.expEdit = ((S.acc && S.acc.expenses) || []).filter(function (x) { return String(x.id) === String(eid); })[0] || null;
        paintMain();
      }
      else if (act === 'exp-cancel') { S.expEdit = null; paintMain(); }
      else if (act === 'exp-delete') deleteExpense(t.getAttribute('data-id'));
    });
    shell.addEventListener('change', function (e) {
      if (e.target.matches('select[data-sf]')) {
        S.sf[e.target.getAttribute('data-sf')] = e.target.value;
        // the clear button appears or goes with the first and last filter, so the toolbar is redrawn then too
        paintSessions(true);
        var again = document.querySelector('select[data-sf="' + e.target.getAttribute('data-sf') + '"]');
        if (again) again.focus({ preventScroll: true });
        return;
      }
      if (e.target.matches('select[data-act="plan"]')) stage(e.target);
      if (e.target.id === 'a-acc-month') {
        S.accMonth = e.target.value || monthKey();
        S.acc = null;
        loadAccounts();
        paintMain();
      }
    });
    shell.addEventListener('input', function (e) {
      if (e.target.form && e.target.form.getAttribute('id') === 'a-plan-form' && /^(monthly|yearly|discount)$/.test(e.target.name)) { planCalc(e.target); return; }
      if (e.target.id === 'a-sq') {
        S.sf.qRaw = e.target.value;
        S.sf.q = e.target.value.trim().toLowerCase();
        paintSessions(false);
        return;
      }
      if (e.target.id === 'a-q') {
        S.q = e.target.value.trim().toLowerCase();
        var b = document.getElementById('a-users');
        if (b) b.innerHTML = usersBody();
      }
    });
    document.addEventListener('submit', function (e) {
      if (e.target.getAttribute('id') === 'a-settings') { e.preventDefault(); saveSettings(e.target); }
      if (e.target.getAttribute('id') === 'a-plan-form') { e.preventDefault(); savePlan(e.target); }
      if (e.target.getAttribute('id') === 'a-exp-form') { e.preventDefault(); saveExpense(e.target); }
    });
  }

  function fromHash() {
    var h = (location.hash || '').replace('#', '');
    return VIEWS.some(function (v) { return v.id === h; }) ? h : 'overview';
  }

  window.addEventListener('hashchange', function () {
    if (!S.session) return;
    S.view = fromHash();
    S.drawer = false;
    S.planEdit = null;
    renderShell();
    window.scrollTo(0, 0);
    if (S.view === 'users' && S.users === null) loadUsers();
    if (S.view === 'plans' && !S.plans) loadPlans();
    if (S.view === 'accounts') loadAccounts();
  });

  window.addEventListener('beforeunload', function (e) {
    if (pendingCount()) { e.preventDefault(); e.returnValue = ''; }
  });

  document.addEventListener('click', function (e) {
    if (host && !e.target.closest('.a-usermenu')) setMenu(false);
  });

  document.addEventListener('keydown', function (e) {
    var menu = host && host.querySelector('#a-usermenu-list');
    if (menu && !menu.hidden) {
      var items = Array.prototype.slice.call(menu.querySelectorAll('.a-menu__item'));
      var i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { setMenu(false); var b = host.querySelector('.a-user'); if (b) b.focus(); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); return; }
    }
    if (e.key === 'Escape' && S.planEdit && S.view === 'plans') { closePlan(); return; }
    if (e.key === 'Escape' && S.drawer) setDrawer(false);
  });

  /* ---------- boot ---------- */
  function boot() {
    ensureCss();
    mount();
    if (!S.session) host.innerHTML = '<div class="a-loading"><span class="a-spin a-spin--lg"></span>جارٍ التحميل...</div>';
    U.ready(function () {
      var c = U.sb();
      if (!c) { renderLogin('تعذر تحميل مكتبة الاتصال. أعد تحميل الصفحة.'); return; }
      c.auth.getSession().then(function (r) {
        var session = r && r.data ? r.data.session : null;
        if (!session) { renderLogin(null); return; }
        var email = session.user && session.user.email;
        // who is an admin is decided by the server's is_admin() (profiles.role), the same check every admin_* RPC makes
        var t0 = Date.now();
        c.rpc('is_admin').then(function (a) {
          if (a.error) { renderLogin('تعذر التحقق من صلاحية الحساب. أعد تحميل الصفحة.'); return; }
          if (a.data !== true) {
            c.auth.signOut();
            renderLogin('هذا الحساب ليس حساب إدارة: ' + email);
            return;
          }
          return c.rpc('admin_stats').then(function (res) {
            if (res.error) { renderLogin('قاعدة البيانات رفضت الطلب: ' + res.error.message); return; }
            S.session = session;
            S.email = email || '';
            writeHdr({ email: S.email });
            S.stats = res.data || {};
            S.latency = Date.now() - t0;
            S.view = fromHash();
            renderShell();
            loadUsers();
            loadOr();
          });
        }).catch(function () { renderLogin('تعذر قراءة البيانات.'); });
      });
    });
  }

  boot();
})();
